'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const WebSocket = require('ws');
const { createGameServer, normalizeName, normalizeRoom, validateState } = require('../server');

function connect(url, options) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url, options);
    socket.once('open', () => resolve(socket));
    socket.once('error', reject);
  });
}

function rejectedStatus(url, origin) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url, { origin });
    const timeout = setTimeout(() => reject(new Error('Timed out waiting for rejected WebSocket handshake.')), 2000);
    socket.once('unexpected-response', (request, response) => {
      clearTimeout(timeout);
      response.resume();
      resolve(response.statusCode);
    });
    socket.on('error', () => {});
  });
}

function nextMessage(socket, predicate) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { socket.off('message', onMessage); reject(new Error('Timed out waiting for a WebSocket message.')); }, 2000);
    function onMessage(buffer) {
      const message = JSON.parse(buffer.toString('utf8'));
      if (!predicate(message)) return;
      clearTimeout(timeout); socket.off('message', onMessage); resolve(message);
    }
    socket.on('message', onMessage);
  });
}

test('normalizes and validates names and room codes', () => {
  assert.equal(normalizeName('  Fast  Runner '), 'Fast Runner');
  assert.equal(normalizeName('!invalid'), null);
  assert.equal(normalizeName('x'.repeat(17)), null);
  assert.equal(normalizeRoom('greyline-one'), 'GREYLINE-ONE');
  assert.equal(normalizeRoom('bad room'), null);
});

test('accepts finite bounded runner states and rejects malformed snapshots', () => {
  assert.deepEqual(validateState({ x: 3, y: 1, z: -7, yaw: 2, speed: 12, mode: 'air' }), {
    x: 3, y: 1, z: -7, yaw: 2, speed: 12, mode: 'air'
  });
  assert.equal(validateState({ x: Infinity, y: 0, z: 0, yaw: 0, speed: 0, mode: 'ground' }), null);
  assert.equal(validateState({ x: 0, y: 0, z: 0, yaw: 0, speed: 61, mode: 'ground' }), null);
  assert.equal(validateState({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, mode: 'teleport' }), null);
});

test('uses HOST for LAN server binding', () => {
  const previousHost = process.env.HOST;
  process.env.HOST = '0.0.0.0';
  try {
    assert.equal(createGameServer({ port: 0 }).host, '0.0.0.0');
  } finally {
    if (previousHost === undefined) delete process.env.HOST;
    else process.env.HOST = previousHost;
  }
});

test('allows the configured Vercel origin and rejects other cross-origin sockets', async t => {
  const app = createGameServer({
    host: '127.0.0.1',
    port: 0,
    allowedOrigins: ['https://rusttworld.vercel.app']
  });
  await new Promise((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen(0, '127.0.0.1', resolve);
  });
  const url = 'ws://127.0.0.1:' + app.server.address().port + '/multiplayer';
  t.after(async () => {
    for (const socket of app.wss.clients) socket.terminate();
    await new Promise(resolve => app.wss.close(resolve));
    await new Promise(resolve => app.server.close(resolve));
  });

  const trusted = await connect(url, { origin: 'https://rusttworld.vercel.app' });
  trusted.close();
  assert.equal(await rejectedStatus(url, 'https://untrusted.example'), 403);
});

test('requires a valid account session on the Vercel WebSocket function', async t => {
  const server = require('../api/multiplayer');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(async () => {
    for (const client of server.wss.clients) client.terminate();
    await new Promise(resolve => server.wss.close(resolve));
    await new Promise(resolve => server.close(resolve));
  });
  const url = 'ws://127.0.0.1:' + server.address().port + '/api/multiplayer';
  assert.equal(await rejectedStatus(url, 'https://rusttworld.vercel.app'), 401);
});

test('uses the database account name for authenticated WebSocket joins', async t => {
  const app = createGameServer({
    host: '127.0.0.1',
    port: 0,
    authenticate: async req => req.headers.cookie === 'greyline_session=valid' ? { name: 'SavedRunner' } : null
  });
  await new Promise((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen(0, '127.0.0.1', resolve);
  });
  const url = 'ws://127.0.0.1:' + app.server.address().port + '/multiplayer';
  t.after(async () => {
    for (const client of app.wss.clients) client.terminate();
    await new Promise(resolve => app.wss.close(resolve));
    await new Promise(resolve => app.server.close(resolve));
  });

  assert.equal(await rejectedStatus(url), 401);
  const socket = await connect(url, { headers: { Cookie: 'greyline_session=valid' } });
  const welcomePromise = nextMessage(socket, message => message.type === 'welcome');
  socket.send(JSON.stringify({ type: 'join', name: 'ForgedName' }));
  const welcome = await welcomePromise;
  assert.equal(welcome.players[0].name, 'SavedRunner');
  socket.close();
});

test('serves the shared seed and relays named runner state in one room', async t => {
  const app = createGameServer({ host: '127.0.0.1', port: 0, staticRoot: __dirname + '/..' });
  await new Promise((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen(0, '127.0.0.1', resolve);
  });
  const port = app.server.address().port;
  t.after(async () => {
    for (const socket of app.wss.clients) socket.terminate();
    await new Promise(resolve => app.wss.close(resolve));
    await new Promise(resolve => app.server.close(resolve));
  });

  const page = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:' + port + '/', response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, contentType: response.headers['content-type'], body }));
    }).on('error', reject);
  });
  assert.equal(page.status, 200);
  assert.match(page.contentType, /text\/html/);
  assert.match(page.body, /GREYLINE/);

  for (const hiddenPath of ['/.env.example', '/.env']) {
    const hiddenFile = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:' + port + hiddenPath, response => {
        response.resume();
        response.on('end', () => resolve(response.statusCode));
      }).on('error', reject);
    });
    assert.equal(hiddenFile, 404);
  }

  for (const assetPath of [
    '/newmodel/titans/manifest.json',
    '/newmodel/titans/ash_sawblade/ash_sawblade.glb',
    '/newmodel/titans/furnace_juggernaut/furnace_juggernaut.glb',
    '/newmodel/titans/void_obelisk/void_obelisk.glb',
    '/newmodel/titans/relay_warden/relay_warden.glb'
  ]) {
    const asset = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:' + port + assetPath, response => {
        const chunks = [];
        response.on('data', chunk => chunks.push(chunk));
        response.on('end', () => resolve({
          status: response.statusCode,
          contentType: response.headers['content-type'],
          body: Buffer.concat(chunks)
        }));
      }).on('error', reject);
    });
    assert.equal(asset.status, 200, assetPath);
    assert.match(asset.contentType, assetPath.endsWith('.glb') ? /model\/gltf-binary/ : /application\/json/);
    if (assetPath.endsWith('.glb')) assert.equal(asset.body.toString('ascii', 0, 4), 'glTF', assetPath);
  }

  const url = 'ws://127.0.0.1:' + port + '/multiplayer';
  const alice = await connect(url), bob = await connect(url), charlie = await connect(url);
  t.after(() => { alice.close(); bob.close(); charlie.close(); });
  const aliceWelcomePromise = nextMessage(alice, message => message.type === 'welcome');
  alice.send(JSON.stringify({ type: 'join', name: 'Alice', room: 'race-a' }));
  const aliceWelcome = await aliceWelcomePromise;
  assert.equal(aliceWelcome.room, 'GREYLINE-ONE');
  assert.equal(aliceWelcome.seed, 'GREYLINE-ONE');
  const bobWelcomePromise = nextMessage(bob, message => message.type === 'welcome');
  const aliceRosterPromise = nextMessage(alice, message => message.type === 'players' && message.players.some(player => player.name === 'Bob'));
  bob.send(JSON.stringify({ type: 'join', name: 'Bob', room: 'RACE-A' }));
  const bobWelcome = await bobWelcomePromise;
  await aliceRosterPromise;
  assert.equal(bobWelcome.room, aliceWelcome.room);
  assert.equal(bobWelcome.seed, aliceWelcome.seed);
  assert.equal(bobWelcome.players.some(player => player.id === aliceWelcome.id), true);

  const charlieWelcomePromise = nextMessage(charlie, message => message.type === 'welcome');
  const bobRosterPromise = nextMessage(bob, message => message.type === 'players' && message.players.some(player => player.name === 'Charlie'));
  charlie.send(JSON.stringify({ type: 'join', name: 'Charlie', room: 'other-room' }));
  const charlieWelcome = await charlieWelcomePromise;
  await bobRosterPromise;
  assert.equal(charlieWelcome.room, 'GREYLINE-ONE');
  assert.equal(charlieWelcome.seed, 'GREYLINE-ONE');

  const bobStatePromise = nextMessage(bob, message => message.type === 'state' && message.player.id === aliceWelcome.id);
  alice.send(JSON.stringify({ type: 'state', x: 4, y: 2, z: -8, yaw: 1.2, speed: 11, mode: 'air' }));
  const update = await bobStatePromise;
  assert.deepEqual(update.player.state, { x: 4, y: 2, z: -8, yaw: 1.2, speed: 11, mode: 'air' });
  const bobAttackPromise = nextMessage(bob, message => message.type === 'attack' && message.from === aliceWelcome.id);
  alice.send(JSON.stringify({ type: 'attack', x: 4, y: 2, z: -8 }));
  const attack = await bobAttackPromise;
  assert.deepEqual({ x: attack.x, y: attack.y, z: attack.z }, { x: 4, y: 2, z: -8 });
  assert.equal(app.rooms.size, 1);
  assert.equal(app.rooms.get('GREYLINE-ONE').size, 3);
});

test('caps the shared room at 32 connected runners', async t => {
  const app = createGameServer({ host: '127.0.0.1', port: 0 });
  await new Promise((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen(0, '127.0.0.1', resolve);
  });
  const url = 'ws://127.0.0.1:' + app.server.address().port + '/multiplayer';
  t.after(async () => {
    for (const socket of app.wss.clients) socket.terminate();
    await new Promise(resolve => app.wss.close(resolve));
    await new Promise(resolve => app.server.close(resolve));
  });
  const clients = await Promise.all(Array.from({ length: 33 }, () => connect(url)));

  const welcomePromises = clients.slice(0, 32).map(socket => nextMessage(socket, message => message.type === 'welcome'));
  clients.slice(0, 32).forEach((socket, index) => socket.send(JSON.stringify({ type: 'join', name: 'Runner' + index })));
  await Promise.all(welcomePromises);
  const fullRoomPromise = nextMessage(clients[32], message => message.type === 'error');
  clients[32].send(JSON.stringify({ type: 'join', name: 'Runner32' }));

  assert.equal((await fullRoomPromise).message, 'Room is full.');
  assert.equal(app.rooms.get('GREYLINE-ONE').size, 32);
});
