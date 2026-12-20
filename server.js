'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { WebSocket, WebSocketServer } = require('ws');

const SHARED_SEED = 'GREYLINE-ONE';
const SHARED_ROOM = SHARED_SEED;
const MAX_PLAYERS_PER_ROOM = 32;
const MAX_MESSAGES_PER_SECOND = 100;
const MIN_STATE_INTERVAL_MS = 45;
const MODES = new Set(['ground', 'air', 'slide', 'wall', 'mantle']);
const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png'
};

function normalizeName(value) {
  if (typeof value !== 'string') return null;
  const name = value.trim().replace(/\s+/g, ' ');
  return /^[A-Za-z0-9 _-]{1,16}$/.test(name) ? name : null;
}

function normalizeRoom(value) {
  if (typeof value !== 'string') return null;
  const room = value.trim();
  return /^[A-Za-z0-9_-]{1,20}$/.test(room) ? room.toUpperCase() : null;
}

function validateState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { x, y, z, yaw, speed, mode } = value;
  if (![x, y, z, yaw, speed].every(Number.isFinite)) return null;
  if (Math.abs(x) > 100000 || Math.abs(y) > 100000 || Math.abs(z) > 100000) return null;
  if (Math.abs(yaw) > 100000 || speed < 0 || speed > 60 || !MODES.has(mode)) return null;
  return { x, y, z, yaw, speed, mode };
}

function parseAllowedOrigins(value) {
  const entries = Array.isArray(value) ? value : String(value || '').split(',');
  return new Set(entries.map(entry => {
    const origin = typeof entry === 'string' ? entry.trim() : '';
    if (!origin) return null;
    let parsed;
    try { parsed = new URL(origin); }
    catch (error) { throw new TypeError('ALLOWED_ORIGINS must contain valid HTTP(S) origins.'); }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) {
      throw new TypeError('ALLOWED_ORIGINS must contain valid HTTP(S) origins without paths.');
    }
    return parsed.origin;
  }).filter(Boolean));
}

function createGameServer(options) {
  const config = options || {};
  const staticRoot = path.resolve(config.staticRoot || __dirname);
  const host = config.host || process.env.HOST || '127.0.0.1';
  const port = config.port === undefined ? Number(process.env.PORT || 8080) : Number(config.port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new RangeError('PORT must be an integer from 0 to 65535.');
  const allowedOrigins = parseAllowedOrigins(config.allowedOrigins === undefined ? process.env.ALLOWED_ORIGINS : config.allowedOrigins);
  const websocketPaths = new Set(config.websocketPaths || ['/multiplayer']);
  const authenticate = typeof config.authenticate === 'function' ? config.authenticate : null;

  const rooms = new Map();
  const server = http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-cache');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
      return;
    }

    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch (error) { res.writeHead(400).end('Invalid URL'); return; }
    if (pathname.indexOf('\\') !== -1) { res.writeHead(400).end('Invalid path'); return; }
    if (pathname === '/') pathname = '/index.html';
    if (pathname.split('/').some(segment => segment.startsWith('.'))) {
      res.writeHead(404).end('Not found');
      return;
    }
    const target = path.resolve(staticRoot, '.' + pathname.replace(/\//g, path.sep));
    const relative = path.relative(staticRoot, target);
    if (path.isAbsolute(relative) || relative === '..' || relative.startsWith('..' + path.sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }

    fs.stat(target, (error, stat) => {
      if (error || !stat.isFile()) { res.writeHead(404).end('Not found'); return; }
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': CONTENT_TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream'
      });
      if (req.method === 'HEAD') { res.end(); return; }
      const stream = fs.createReadStream(target);
      stream.on('error', streamError => { console.error('Static file read failed:', streamError.message); res.destroy(streamError); });
      stream.pipe(res);
    });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  function send(socket, value) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(value));
  }
  function playerRecord(client) {
    return { id: client.id, name: client.name, state: client.state };
  }
  function broadcastPlayers(room) {
    const players = Array.from(room.values(), playerRecord);
    for (const client of room.values()) send(client.socket, { type: 'players', players });
  }
  function detach(client) {
    if (!client.room) return;
    const roomId = client.room, room = rooms.get(roomId);
    client.room = null;
    if (!room) return;
    room.delete(client.id);
    if (room.size === 0) rooms.delete(roomId);
    else broadcastPlayers(room);
  }

  server.on('upgrade', async (req, socket, head) => {
    let url;
    try { url = new URL(req.url, 'http://localhost'); }
    catch (error) { socket.destroy(); return; }
    if (!websocketPaths.has(url.pathname)) { socket.destroy(); return; }
    if (req.headers.origin) {
      try {
        const origin = new URL(req.headers.origin);
        if (origin.host !== req.headers.host && !allowedOrigins.has(origin.origin)) {
          socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
          socket.destroy();
          return;
        }
      } catch (error) { socket.destroy(); return; }
    }
    if (authenticate) {
      try {
        req.greylineAccount = await authenticate(req);
      } catch (error) {
        console.error('Runner authentication failed:', error && (error.code || error.name) || 'unknown error');
        socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      if (!req.greylineAccount) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
    }
    wss.handleUpgrade(req, socket, head, clientSocket => wss.emit('connection', clientSocket, req));
  });

  wss.on('connection', (socket, req) => {
    const now = Date.now();
    const client = {
      id: crypto.randomUUID(),
      name: '',
      account: req.greylineAccount || null,
      lastAuthCheck: now,
      authCheck: null,
      room: null,
      socket,
      state: { x: 0, y: 0, z: 3, yaw: 0, speed: 0, mode: 'ground' },
      lastStateAt: 0,
      rateWindow: now,
      rateCount: 0
    };

    async function ensureAuthenticated() {
      if (!authenticate || Date.now() - client.lastAuthCheck < 60000) return true;
      if (!client.authCheck) {
        client.authCheck = Promise.resolve().then(() => authenticate(req)).then(account => {
          if (!account) {
            socket.close(1008, 'Session expired');
            return false;
          }
          client.account = account;
          client.name = normalizeName(account.name) || '';
          client.lastAuthCheck = Date.now();
          return true;
        }).catch(error => {
          console.error('Runner session revalidation failed:', error && (error.code || error.name) || 'unknown error');
          socket.close(1011, 'Authentication unavailable');
          return false;
        }).finally(() => { client.authCheck = null; });
      }
      return client.authCheck;
    }

    socket.on('message', async (buffer, isBinary) => {
      const tick = Date.now();
      if (tick - client.rateWindow >= 1000) { client.rateWindow = tick; client.rateCount = 0; }
      client.rateCount++;
      if (client.rateCount > MAX_MESSAGES_PER_SECOND) { socket.close(1008, 'Message rate exceeded'); return; }
      if (isBinary) { socket.close(1003, 'Text messages only'); return; }

      let message;
      try { message = JSON.parse(buffer.toString('utf8')); }
      catch (error) { socket.close(1007, 'Invalid JSON'); return; }
      if (!message || typeof message !== 'object' || Array.isArray(message) || typeof message.type !== 'string') {
        send(socket, { type: 'error', message: 'Invalid message.' });
        return;
      }

      if (authenticate && !await ensureAuthenticated()) return;

      if (message.type === 'join') {
        const name = normalizeName(client.account ? client.account.name : message.name), roomId = SHARED_ROOM;
        if (!name) { send(socket, { type: 'error', message: 'Use a valid runner name.' }); return; }
        let room = rooms.get(roomId);
        if (room && !room.has(client.id) && room.size >= MAX_PLAYERS_PER_ROOM) {
          send(socket, { type: 'error', message: 'Room is full.' });
          return;
        }
        detach(client);
        room = rooms.get(roomId);
        if (!room) { room = new Map(); rooms.set(roomId, room); }
        client.name = name;
        client.room = roomId;
        room.set(client.id, client);
        send(socket, { type: 'welcome', id: client.id, room: roomId, seed: SHARED_SEED, players: Array.from(room.values(), playerRecord) });
        broadcastPlayers(room);
        return;
      }

      if (message.type === 'state') {
        if (!client.room) { send(socket, { type: 'error', message: 'Join a room before sending runner state.' }); return; }
        if (tick - client.lastStateAt < MIN_STATE_INTERVAL_MS) return;
        const state = validateState(message);
        if (!state) { send(socket, { type: 'error', message: 'Invalid runner state.' }); return; }
        client.lastStateAt = tick;
        client.state = state;
        const room = rooms.get(client.room);
        if (room) for (const peer of room.values()) if (peer.id !== client.id) send(peer.socket, { type: 'state', player: playerRecord(client) });
        return;
      }

      if (message.type === 'attack') {
        if (!client.room) { send(socket, { type: 'error', message: 'Join a room before using an artifact.' }); return; }
        const values = [message.x, message.y, message.z];
        if (!values.every(Number.isFinite) || values.some(v => Math.abs(v) > 100000)) {
          send(socket, { type: 'error', message: 'Invalid artifact position.' }); return;
        }
        const room = rooms.get(client.room);
        if (room) for (const peer of room.values()) if (peer.id !== client.id)
          send(peer.socket, { type: 'attack', from: client.id, x: message.x, y: message.y, z: message.z });
        return;
      }

      send(socket, { type: 'error', message: 'Unknown message type.' });
    });
    socket.on('close', () => detach(client));
    socket.on('error', error => console.warn('Runner socket error:', error.message));
  });
  wss.on('error', error => console.error('WebSocket server error:', error));

  return { server, wss, rooms, host, port };
}

if (require.main === module) {
  const app = createGameServer();
  app.server.listen(app.port, app.host, () => {
    console.log('Greyline server listening on http://' + app.host + ':' + app.server.address().port);
  });
  process.on('SIGINT', () => app.server.close(() => process.exit(0)));
}

module.exports = { createGameServer, normalizeName, normalizeRoom, validateState };
