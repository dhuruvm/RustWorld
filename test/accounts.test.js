'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { normalizeProfile, validatePassword, hashPassword, verifyPassword } = require('../lib/accounts');

test('normalizes and validates a persistent account profile', () => {
  assert.deepEqual(normalizeProfile({
    username: '  Rust  Runner ',
    tag: ' Fast   One ',
    seed: 4294967295,
    pfp: null
  }), {
    username: 'Rust Runner',
    usernameKey: 'rust runner',
    tag: 'Fast One',
    seed: 4294967295,
    portrait: null
  });
  assert.throws(() => normalizeProfile({ username: '!invalid', seed: 1 }), { code: 'invalid_username' });
  assert.throws(() => normalizeProfile({ username: 'Valid', seed: 0 }), { code: 'invalid_portrait' });
  assert.throws(() => normalizeProfile({
    username: 'Valid',
    seed: 1,
    pfp: 'data:image/svg+xml;base64,PHN2Zz4='
  }), { code: 'invalid_portrait' });
});

test('requires strong account passwords and verifies stored scrypt hashes', async () => {
  assert.throws(() => validatePassword('short'), { code: 'invalid_password' });
  assert.equal(validatePassword('a-secure-passphrase'), 'a-secure-passphrase');
  const hash = await hashPassword('a-secure-passphrase');
  assert.match(hash, /^scrypt\$32768\$8\$1\$/);
  assert.equal(await verifyPassword('a-secure-passphrase', hash), true);
  assert.equal(await verifyPassword('a-different-passphrase', hash), false);
  assert.equal(await verifyPassword('a-secure-passphrase', null), false);
});
