'use strict';

const path = require('node:path');
const { createGameServer } = require('../server');
const { getSession } = require('../lib/accounts');

const app = createGameServer({
  staticRoot: path.join(__dirname, '_not_public'),
  host: '0.0.0.0',
  websocketPaths: ['/multiplayer', '/api/multiplayer'],
  allowedOrigins: ['https://rusttworld.vercel.app', 'https://rustworld.duckdns.org'],
  authenticate: getSession
});

app.server.wss = app.wss;

module.exports = app.server;
