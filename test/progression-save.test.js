'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Progression = require('../assets/progression-save');

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

test('checkpoint, generated seed, world damage and cumulative statistics survive a save round-trip', () => {
  const storage = new MemoryStorage();
  const progress = Progression.createDefault('GREYLINE-ONE', 1);
  progress.checkpoint = { platform: 20, seed: 'GREYLINE-ONE', generatorVersion: 1 };
  progress.destroyedBuildingPlatforms = [12, 16];
  progress.stats.totalPlaySeconds = 3723.5;
  progress.stats.totalDistanceMeters = 8942.25;
  progress.stats.runsStarted = 4;
  progress.stats.structuresDestroyed = 2;
  Progression.save(storage, 'greyline-progress-test', progress);

  const loaded = Progression.load(storage, 'greyline-progress-test', 'GREYLINE-ONE', 1);
  assert.equal(loaded.source, 'primary');
  assert.equal(loaded.data.checkpoint.platform, 20);
  assert.deepEqual(loaded.data.destroyedBuildingPlatforms, [12, 16]);
  assert.equal(loaded.data.stats.totalPlaySeconds, 3723.5);
  assert.equal(loaded.data.stats.totalDistanceMeters, 8942.25);
  assert.equal(loaded.data.stats.runsStarted, 4);
  assert.equal(loaded.data.stats.structuresDestroyed, 2);
});

test('corrupt primary save recovers from the last valid backup', () => {
  const storage = new MemoryStorage(), key = 'greyline-progress-test';
  const progress = Progression.createDefault('GREYLINE-ONE', 1);
  progress.checkpoint.platform = 10;
  Progression.save(storage, key, progress);
  progress.checkpoint.platform = 20;
  Progression.save(storage, key, progress);
  storage.setItem(key, '{corrupt');

  const loaded = Progression.load(storage, key, 'GREYLINE-ONE', 1);
  assert.equal(loaded.source, 'backup');
  assert.equal(loaded.data.checkpoint.platform, 10);
  assert.match(loaded.warning, /recovered the previous checkpoint/i);
});

test('a save from a newer schema is not overwritten', () => {
  const storage = new MemoryStorage(), key = 'greyline-progress-test';
  storage.setItem(key, JSON.stringify({ version: Progression.VERSION + 1 }));

  const loaded = Progression.load(storage, key, 'GREYLINE-ONE', 1);
  assert.equal(loaded.readOnly, true);
  assert.equal(loaded.source, 'newer');
  assert.match(loaded.warning, /newer version/i);
  assert.throws(() => Progression.save(storage, key, Progression.createDefault('GREYLINE-ONE', 1)), /newer version/i);
});

test('course generator migration resets only the incompatible checkpoint and keeps career data', () => {
  const progress = Progression.createDefault('GREYLINE-ONE', 2);
  progress.checkpoint.platform = 30;
  progress.checkpoint.generatorVersion = 2;
  progress.destroyedBuildingPlatforms = [12, 16];
  progress.stats.totalPlaySeconds = 3723.5;
  progress.stats.bestDistanceMeters = 8942.25;
  const migrated = Progression.migrateGeneratorVersion(progress, 'GREYLINE-ONE', 3);

  assert.equal(migrated.generatorVersion, 3);
  assert.deepEqual(migrated.checkpoint, { platform: 0, seed: 'GREYLINE-ONE', generatorVersion: 3 });
  assert.deepEqual(migrated.destroyedBuildingPlatforms, [12, 16]);
  assert.equal(migrated.stats.totalPlaySeconds, 3723.5);
  assert.equal(migrated.stats.bestDistanceMeters, 8942.25);
  assert.throws(() => Progression.migrateGeneratorVersion(progress, 'OTHER-SEED', 2), /seed/i);
  assert.throws(() => Progression.migrateGeneratorVersion(migrated, 'GREYLINE-ONE', 2), /newer valid course version/i);
});

test('invalid checkpoint and unbounded counters are rejected', () => {
  const progress = Progression.createDefault('GREYLINE-ONE', 1);
  progress.checkpoint.platform = -1;
  assert.throws(() => Progression.validate(progress), /checkpoint\.platform/i);

  progress.checkpoint.platform = 10;
  progress.stats.totalFalls = Number.MAX_SAFE_INTEGER;
  assert.throws(() => Progression.validate(progress), /totalFalls/i);
});
