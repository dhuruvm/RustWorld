'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const projectRoot = path.resolve(__dirname, '..');
const requiredAnimations = ['Idle', 'Walk', 'Attack', 'Hit', 'Destroy'];
const requiredTitans = {
  ash_sawblade: 'ASH DISTRICT',
  furnace_juggernaut: 'RUST EXCHANGE',
  void_obelisk: 'TAPE UNDERCITY',
  relay_warden: 'WHITE RELAY'
};

function readGlbJson(filePath) {
  const buffer = fs.readFileSync(filePath);
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF', filePath);
  assert.equal(buffer.readUInt32LE(4), 2, filePath);
  assert.equal(buffer.readUInt32LE(8), buffer.length, filePath);
  const jsonLength = buffer.readUInt32LE(12);
  assert.equal(buffer.readUInt32LE(16), 0x4e4f534a, filePath);
  return JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength).trim());
}

test('Titan manifest maps each biome to a rigged, textured GLB with all required clips', () => {
  const manifestPath = path.join(projectRoot, 'newmodel', 'titans', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const entries = new Map(manifest.titans.map(entry => [entry.id, entry]));

  assert.deepEqual(Array.from(entries.keys()).sort(), Object.keys(requiredTitans).sort());
  for (const [id, biome] of Object.entries(requiredTitans)) {
    const entry = entries.get(id);
    assert.equal(entry.biome, biome, id);
    assert.deepEqual(entry.animations, requiredAnimations, id);

    const glbPath = path.join(projectRoot, 'newmodel', 'titans', id, id + '.glb');
    const gltf = readGlbJson(glbPath);
    assert.ok(Array.isArray(gltf.skins) && gltf.skins.length > 0, id + ' has a skin');
    assert.deepEqual(gltf.animations.map(animation => animation.name).sort(), requiredAnimations.slice().sort(), id);
    assert.ok(gltf.materials.some(material => material.pbrMetallicRoughness && material.pbrMetallicRoughness.baseColorTexture), id + ' has albedo');
    assert.ok(gltf.materials.some(material => material.emissiveTexture), id + ' has emissive texture');
  }
});
