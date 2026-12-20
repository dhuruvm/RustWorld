'use strict';

const {
  assertSameOrigin,
  createAccount,
  createSession,
  hashPassword,
  normalizeProfile,
  readJsonBody,
  reportFailure,
  requireMethod,
  sendJson,
  setSessionCookie,
  validatePassword,
  verifyHuman
} = require('../../lib/accounts');

module.exports = async function register(req, res) {
  if (!requireMethod(req, res, 'POST')) return;
  try {
    assertSameOrigin(req);
    await verifyHuman(req);
    const body = await readJsonBody(req);
    const profile = normalizeProfile(body);
    const passwordHash = await hashPassword(validatePassword(body.password));
    const user = await createAccount(profile, passwordHash);
    const token = await createSession(user.id);
    setSessionCookie(res, token);
    sendJson(res, 201, { user, humanVerified: true });
  } catch (error) {
    if (error && error.code === '23505') {
      sendJson(res, 409, { error: 'username_taken' });
      return;
    }
    reportFailure(res, error, 'Account registration');
  }
};
