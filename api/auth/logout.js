'use strict';

const { assertSameOrigin, clearSessionCookie, deleteSession, requireMethod, reportFailure, sendJson } = require('../../lib/accounts');

module.exports = async function logout(req, res) {
  if (!requireMethod(req, res, 'POST')) return;
  try {
    assertSameOrigin(req);
    clearSessionCookie(res);
    await deleteSession(req);
    sendJson(res, 200, { ok: true });
  } catch (error) {
    reportFailure(res, error, 'Account logout');
  }
};
