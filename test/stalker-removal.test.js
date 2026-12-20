'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const projectRoot = path.resolve(__dirname, '..');

test('the Stalker pursuer and its embedded model are absent', () => {
  const html = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /stalker|pacer|\bpc\b|caught\(|scary\(|scare\(|stalkStep|IT IS RIGHT BEHIND YOU|IT IS CLOSE/i);

  const modelSource = fs.readFileSync(path.join(projectRoot, 'models', 'models.js'), 'utf8');
  const assignment = modelSource.indexOf('=');
  const terminator = modelSource.lastIndexOf(';');
  assert.ok(assignment >= 0 && terminator > assignment, 'embedded model bundle has a valid assignment');
  const models = JSON.parse(modelSource.slice(assignment + 1, terminator));
  assert.equal(Object.hasOwn(models, 'stalker'), false);
});
