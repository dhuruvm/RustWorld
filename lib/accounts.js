'use strict';

const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { neon } = require('@neondatabase/serverless');

const scrypt = promisify(crypto.scrypt);
const SESSION_COOKIE = 'greyline_session';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const MAX_BODY_BYTES = 96 * 1024;
const PASSWORD_OPTIONS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const TRUSTED_ORIGINS = new Set([
  'https://rusttworld.vercel.app',
  'https://rustworld.duckdns.org'
]);
let sql;

class AccountError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function getDatabase() {
  if (!process.env.DATABASE_URL) throw new AccountError(503, 'database_unavailable');
  if (!sql) sql = neon(process.env.DATABASE_URL);
  return sql;
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Vary', 'Cookie');
  res.end(JSON.stringify(body));
}

function requireMethod(req, res, method) {
  if (req.method === method) return true;
  res.setHeader('Allow', method);
  sendJson(res, 405, { error: 'method_not_allowed' });
  return false;
}

function assertSameOrigin(req) {
  const originHeader = req.headers.origin;
  if (!originHeader) {
    if (req.headers['sec-fetch-site'] === 'same-origin') return;
    throw new AccountError(403, 'origin_rejected');
  }

  let origin;
  try { origin = new URL(originHeader).origin; }
  catch (error) { throw new AccountError(403, 'origin_rejected'); }

  const host = String(req.headers.host || '').toLowerCase();
  let trusted = TRUSTED_ORIGINS.has(origin);
  for (const candidate of String(process.env.TRUSTED_ORIGINS || '').split(',')) {
    if (candidate.trim() === origin) trusted = true;
  }
  if (!trusted && origin.toLowerCase() !== ('https://' + host) && origin.toLowerCase() !== ('http://' + host)) {
    throw new AccountError(403, 'origin_rejected');
  }
}

async function verifyHuman(req) {
  const { checkBotId } = await import('botid/server');
  const result = await checkBotId({
    advancedOptions: {
      checkLevel: 'basic',
      extraAllowedHosts: ['rustworld.duckdns.org'],
      headers: req.headers
    }
  });
  if (result.isBot || !result.isHuman) throw new AccountError(403, 'bot_rejected');
}

function readJsonBody(req) {
  if (req.body !== undefined) {
    let raw;
    try { raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body); }
    catch (error) { return Promise.reject(new AccountError(400, 'invalid_json')); }
    if (Buffer.byteLength(raw || '') > MAX_BODY_BYTES) return Promise.reject(new AccountError(413, 'request_too_large'));
    if (typeof req.body === 'string') {
      try { return Promise.resolve(JSON.parse(req.body)); }
      catch (error) { return Promise.reject(new AccountError(400, 'invalid_json')); }
    }
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return Promise.reject(new AccountError(400, 'invalid_json'));
    }
    return Promise.resolve(req.body);
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new AccountError(413, 'request_too_large'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > MAX_BODY_BYTES) return;
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Expected an object.');
        resolve(body);
      } catch (error) { reject(new AccountError(400, 'invalid_json')); }
    });
    req.on('error', () => reject(new AccountError(400, 'invalid_json')));
  });
}

function normalizeProfile(body) {
  const username = typeof body.username === 'string' ? body.username.trim().replace(/\s+/g, ' ') : '';
  if (!/^[A-Za-z0-9 _-]{1,16}$/.test(username)) throw new AccountError(400, 'invalid_username');

  const tag = typeof body.tag === 'string' && body.tag.trim()
    ? body.tag.trim().replace(/\s+/g, ' ')
    : 'GREYLINE RUNNER';
  if (!/^[A-Za-z0-9 _-]{1,18}$/.test(tag)) throw new AccountError(400, 'invalid_tag');

  const seed = body.seed;
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 4294967295) throw new AccountError(400, 'invalid_portrait');

  const portrait = body.pfp == null || body.pfp === '' ? null : body.pfp;
  if (portrait !== null && (typeof portrait !== 'string' || portrait.length > 65536 ||
    !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(portrait))) {
    throw new AccountError(400, 'invalid_portrait');
  }
  return { username, usernameKey: username.toLowerCase(), tag, seed, portrait };
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new AccountError(400, 'invalid_password');
  }
  return password;
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, 64, PASSWORD_OPTIONS);
  return 'scrypt$32768$8$1$' + salt.toString('base64url') + '$' + Buffer.from(derived).toString('base64url');
}

async function verifyPassword(password, storedHash) {
  const parts = typeof storedHash === 'string' ? storedHash.split('$') : [];
  const validFormat = parts.length === 6 && parts[0] === 'scrypt' && parts[1] === '32768' &&
    parts[2] === '8' && parts[3] === '1';
  const salt = validFormat ? Buffer.from(parts[4], 'base64url') : Buffer.alloc(16);
  const expected = validFormat ? Buffer.from(parts[5], 'base64url') : Buffer.alloc(64);
  if (salt.length !== 16 || expected.length !== 64) return false;
  const actual = Buffer.from(await scrypt(password, salt, 64, PASSWORD_OPTIONS));
  return crypto.timingSafeEqual(actual, expected) && validFormat;
}

function profileFromRow(row) {
  return {
    id: row.id,
    name: row.username,
    tag: row.tag,
    seed: Number(row.portrait_seed),
    pfp: row.portrait_data
  };
}

async function createAccount(profile, passwordHash) {
  const database = getDatabase();
  const rows = await database`
    INSERT INTO greyline_users
      (id, username, username_key, tag, portrait_seed, portrait_data, password_hash, bot_verified_at)
    VALUES
      (${crypto.randomUUID()}, ${profile.username}, ${profile.usernameKey}, ${profile.tag},
       ${profile.seed}, ${profile.portrait}, ${passwordHash}, now())
    RETURNING id, username, tag, portrait_seed, portrait_data
  `;
  return profileFromRow(rows[0]);
}

async function findAccount(username) {
  const database = getDatabase();
  const rows = await database`
    SELECT id, username, tag, portrait_seed, portrait_data, password_hash
    FROM greyline_users
    WHERE username_key = ${username.toLowerCase()}
    LIMIT 1
  `;
  return rows[0] || null;
}

async function createSession(userId) {
  const database = getDatabase();
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await database`DELETE FROM greyline_sessions WHERE expires_at < now()`;
  await database`
    INSERT INTO greyline_sessions (token_hash, user_id, expires_at)
    VALUES (${tokenHash}, ${userId}, now() + interval '30 days')
  `;
  return token;
}

function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie',
    SESSION_COOKIE + '=' + token + '; Path=/; Max-Age=' + SESSION_TTL_SECONDS + '; HttpOnly; Secure; SameSite=Strict');
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie',
    SESSION_COOKIE + '=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Strict');
}

function sessionToken(req) {
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader !== 'string') return null;
  const entry = cookieHeader.split(';').map(value => value.trim()).find(value => value.startsWith(SESSION_COOKIE + '='));
  if (!entry) return null;
  const token = entry.slice(SESSION_COOKIE.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

async function getSession(req) {
  const token = sessionToken(req);
  if (!token) return null;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const database = getDatabase();
  const rows = await database`
    SELECT u.id, u.username, u.tag, u.portrait_seed, u.portrait_data
    FROM greyline_sessions s
    JOIN greyline_users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash} AND s.expires_at > now()
    LIMIT 1
  `;
  return rows[0] ? profileFromRow(rows[0]) : null;
}

async function deleteSession(req) {
  const token = sessionToken(req);
  if (!token) return;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await getDatabase()`DELETE FROM greyline_sessions WHERE token_hash = ${tokenHash}`;
}

function usernameHash(usernameKey) {
  return crypto.createHash('sha256').update(usernameKey).digest('hex');
}

async function recordLoginAttempt(usernameKey) {
  const database = getDatabase();
  const hash = usernameHash(usernameKey);
  await database`DELETE FROM greyline_login_limits WHERE window_started_at < now() - interval '1 day'`;
  const rows = await database`
    INSERT INTO greyline_login_limits (username_hash, window_started_at, attempts)
    VALUES (${hash}, now(), 1)
    ON CONFLICT (username_hash) DO UPDATE SET
      window_started_at = CASE
        WHEN greyline_login_limits.window_started_at < now() - interval '15 minutes' THEN now()
        ELSE greyline_login_limits.window_started_at
      END,
      attempts = CASE
        WHEN greyline_login_limits.window_started_at < now() - interval '15 minutes' THEN 1
        ELSE greyline_login_limits.attempts + 1
      END
    RETURNING attempts
  `;
  return Number(rows[0].attempts);
}

async function clearLoginAttempts(usernameKey) {
  const hash = usernameHash(usernameKey);
  await getDatabase()`DELETE FROM greyline_login_limits WHERE username_hash = ${hash}`;
}

async function touchLogin(userId) {
  await getDatabase()`UPDATE greyline_users SET last_login_at = now() WHERE id = ${userId}`;
}

function reportFailure(res, error, operation) {
  if (error instanceof AccountError) {
    sendJson(res, error.status, { error: error.code });
    return;
  }
  console.error(operation + ' failed:', error && (error.code || error.name) || 'unknown error');
  sendJson(res, 500, { error: 'server_error' });
}

module.exports = {
  AccountError,
  assertSameOrigin,
  clearLoginAttempts,
  clearSessionCookie,
  createAccount,
  createSession,
  deleteSession,
  findAccount,
  getSession,
  hashPassword,
  normalizeProfile,
  profileFromRow,
  readJsonBody,
  recordLoginAttempt,
  reportFailure,
  requireMethod,
  sendJson,
  setSessionCookie,
  touchLogin,
  validatePassword,
  verifyHuman,
  verifyPassword
};
