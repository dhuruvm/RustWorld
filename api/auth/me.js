'use strict';

const { getSession, requireMethod, sendJson, reportFailure } = require('../../lib/accounts');

module.exports = async function currentAccount(req, res) {
  if (!requireMethod(req, res, 'GET')) return;
  try {
    const user = await getSession(req);
    if (!user) {
      sendJson(res, 401, { error: 'not_authenticated' });
      return;
    }
    sendJson(res, 200, { user });
  } catch (error) {
    reportFailure(res, error, 'Account session lookup');
  }
};
