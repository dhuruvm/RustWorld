'use strict';

const {
  AccountError,
  assertSameOrigin,
  clearLoginAttempts,
  createSession,
  findAccount,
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
} = require('../../lib/accounts');

module.exports = async function login(req, res) {
  if (!requireMethod(req, res, 'POST')) return;
  try {
    assertSameOrigin(req);
    await verifyHuman(req);
    const body = await readJsonBody(req);
    if (typeof body.username !== 'string') throw new AccountError(400, 'invalid_username');
    const username = body.username.trim().replace(/\s+/g, ' ');
    if (!/^[A-Za-z0-9 _-]{1,16}$/.test(username)) throw new AccountError(400, 'invalid_username');
    const password = validatePassword(body.password);
    const usernameKey = username.toLowerCase();
    const attempts = await recordLoginAttempt(usernameKey);
    if (attempts > 8) throw new AccountError(429, 'rate_limited');

    const account = await findAccount(usernameKey);
    const matches = await verifyPassword(password, account && account.password_hash);
    if (!account || !matches) throw new AccountError(401, 'invalid_credentials');

    await clearLoginAttempts(usernameKey);
    await touchLogin(account.id);
    const token = await createSession(account.id);
    setSessionCookie(res, token);
    sendJson(res, 200, { user: profileFromRow(account), humanVerified: true });
  } catch (error) {
    reportFailure(res, error, 'Account login');
  }
};
