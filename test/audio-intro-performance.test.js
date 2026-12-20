'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('all referenced CC0 audio samples and pack licenses are present', () => {
  const paths = [...html.matchAll(/['"](assets\/audio\/[^'"]+\.ogg)['"]/g)].map(match => match[1]);
  assert.ok(paths.length > 0, 'expected game audio sample paths');
  for (const assetPath of paths) {
    assert.ok(fs.statSync(path.join(root, ...assetPath.split('/'))).size > 0, 'missing or empty audio file: ' + assetPath);
  }
  for (const pack of ['kenney-impact-sounds', 'kenney-sci-fi-sounds', 'kenney-interface-sounds']) {
    const license = fs.readFileSync(path.join(root, 'assets', 'audio', pack, 'License.txt'), 'utf8');
    assert.match(license, /Creative Commons Zero, CC0/);
  }
});

test('processed relay voice asset is packaged and decoded for Web Audio playback', () => {
  const asset = fs.readFileSync(path.join(root, 'assets', 'audio', 'relay-voice-glitch.ogg'));
  assert.equal(asset.toString('ascii', 0, 4), 'OggS');
  assert.ok(asset.length > 10000, 'expected a complete processed voice recording');
  assert.match(html, /fetch\('assets\/audio\/relay-voice-glitch\.ogg'\)/);
  assert.match(html, /ctx\.decodeAudioData\(data\)/);
  assert.match(html, /source\.connect\(voiceBus\)/);
});

test('relay briefing uses timed captions, recorded voice, fallback, replay, and a one-time first-run gate', () => {
  assert.match(html, /id="briefingText" aria-live="polite"/);
  assert.match(html, /window\.speechSynthesis\.speak\(utterance\)/);
  assert.match(html, /if \(buffer && A\.playBriefingVoice\(\)\) syncVoiceBriefing\(playbackId\)/);
  assert.match(html, /briefingLineIndex = -1;\s*advanceBriefing\(\)/);
  assert.match(html, /start: 6\.85/);
  assert.match(html, /start: 12\.88/);
  assert.match(html, /id="briefingReplay"/);
  assert.match(html, /localStorage\.getItem\('greyline-briefing-seen'\)/);
  assert.match(html, /id="briefingBegin"/);
});

test('destruction debris keeps source materials and updates instanced shards', () => {
  const spawn = html.match(/function spawnTitanDebris[\s\S]*?\nfunction updateTitanDebris/);
  assert.ok(spawn, 'expected the Titan debris spawning and update functions');
  assert.match(spawn[0], /new THREE\.InstancedMesh\(titanShardGeometry, debrisMaterialFrom\(source\) \|\| matSide, count\)/);
  assert.match(spawn[0], /mesh\.setMatrixAt/);
  assert.doesNotMatch(spawn[0], /new THREE\.Mesh\(titanShardGeometry/);
  assert.doesNotMatch(spawn[0], /setColorAt/);
  assert.match(html, /if \(source\.length === 6\) return source;/);
  assert.match(html, /cloneDebrisMaterial\(debrisMaterialFrom\(building\.parts\) \|\| matSide\)/);
  assert.match(html, /spawnTitanDebris\(building\.center\.x, building\.baseY, building\.center\.z, building\.size, calm \? 24 : 82, debrisMaterial\)/);
  assert.match(html, /source && source\.parts/);
  assert.match(html, /calm \? 24 : 64,\s*titanAI\.model/);
});

test('bombardment targets visible scenery, announces impacts, and batches textured shards', () => {
  const targets = html.match(/function visibleBombardmentTargets\(\) \{[\s\S]*?\n\}/);
  const impact = html.match(/function createBombardmentImpact\([\s\S]*?\n\}/);
  const update = html.match(/function updateBombardment\(dt\) \{[\s\S]*?\n\}/);
  assert.ok(targets && impact && update, 'expected bombardment targeting and effect functions');
  assert.match(targets[0], /target\.distance > 18 && target\.distance < Math\.min\(scene\.fog\.far \* \.8, 72\)/);
  assert.match(targets[0], /Math\.abs\(target\.bearing\) < horizontalFov \* \.5 - \.16/);
  assert.match(html, /duration: 1\.25/);
  assert.match(html, /toast\('SKYLINE STRIKE INBOUND'\)/);
  assert.match(impact[0], /new THREE\.InstancedMesh\(debrisGeo, debrisMaterial, 24\)/);
  assert.match(impact[0], /blastShardMatrix\.compose/);
  assert.doesNotMatch(impact[0], /new THREE\.Mesh\(debrisGeo/);
  assert.match(update[0], /visibleBombardmentTargets\(\)\.slice\(0, 1\)/);
  assert.match(update[0], /effect\.elapsed \/ 1\.4/);
});

test('debris material selection preserves face maps and finds textured model materials', () => {
  const helper = html.match(/function debrisMaterialFrom\(source\) \{[\s\S]*?\n\}/);
  assert.ok(helper, 'expected a source-material selection helper');
  const debrisMaterialFrom = vm.runInNewContext('(' + helper[0] + ')');
  const faces = Array.from({ length: 6 }, (_, index) => ({ isMaterial: true, map: { index } }));
  assert.equal(debrisMaterialFrom([{ m: { material: faces } }]), faces);

  const modelMaterial = { isMaterial: true, map: { name: 'model-texture' } };
  const model = { traverse(visit) { visit({ isMesh: true, material: modelMaterial }); } };
  assert.equal(debrisMaterialFrom(model), modelMaterial);
});

test('mobile controls use a fixed stick, responsive action targets, and pointer cleanup', () => {
  assert.match(html, /body\.touch\.game-running #knobBase/);
  assert.match(html, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html, /min-height:54px/);
  assert.match(html, /const magnitude = Math\.min\(1, length \/ radius\), deadzone = \.14/);
  assert.match(html, /window\.addEventListener\('orientationchange', resetTouchPointers\)/);
  assert.match(html, /document\.addEventListener\('visibilitychange', \(\) => \{ if \(document\.hidden\) resetTouchPointers\(\); \}\)/);
  assert.match(html, /body\.classList\.add\('game-running'\)/);
  assert.match(html, /body\.classList\.remove\('game-running'\)/);
});
