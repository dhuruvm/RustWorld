import { initBotId } from 'botid/client/core';

initBotId({
  protect: [
    { path: '/api/auth/register', method: 'POST', advancedOptions: { checkLevel: 'basic' } },
    { path: '/api/auth/login', method: 'POST', advancedOptions: { checkLevel: 'basic' } }
  ]
});
