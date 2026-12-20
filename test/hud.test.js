const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('gameplay HUD does not include the Titan status panel', () => {
  assert.doesNotMatch(html, /id="titanStatus"|id="titanName"|id="titanHp"/);
  assert.doesNotMatch(html, /function updateTitanHud/);
});
