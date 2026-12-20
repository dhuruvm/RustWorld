(function (root, factory) {
  const progression = factory();
  if (typeof module === 'object' && module.exports) module.exports = progression;
  if (root) root.GreylineProgressionSave = progression;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = 1;
  const MAX_PLATFORM = 1000000;
  const MAX_DESTROYED_BUILDINGS = 512;

  function createDefault(seed, generatorVersion) {
    if (typeof seed !== 'string' || !seed || seed.length > 64 ||
      !Number.isSafeInteger(generatorVersion) || generatorVersion < 1) {
      throw new RangeError('Progress save requires a seed and positive generator version.');
    }
    return {
      version: VERSION,
      seed,
      generatorVersion,
      checkpoint: { platform: 0, seed, generatorVersion },
      destroyedBuildingPlatforms: [],
      stats: {
        totalPlaySeconds: 0,
        totalDistanceMeters: 0,
        bestDistanceMeters: 0,
        runsStarted: 0,
        runsCompleted: 0,
        totalFalls: 0,
        structuresDestroyed: 0
      }
    };
  }

  function finiteNumber(value, name, maximum) {
    if (!Number.isFinite(value) || value < 0 || value > maximum) {
      throw new RangeError('Invalid progress value: ' + name + '.');
    }
    return value;
  }

  function count(value, name, maximum) {
    if (!Number.isSafeInteger(value) || value < 0 || value > maximum) {
      throw new RangeError('Invalid progress count: ' + name + '.');
    }
    return value;
  }

  function validate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new TypeError('Progress save must be an object.');
    }
    if (!Number.isInteger(data.version)) throw new TypeError('Progress save has no valid version.');
    if (data.version > VERSION) {
      const error = new Error('This save was created by a newer version of Greyline.');
      error.code = 'newer_save';
      throw error;
    }
    if (data.version !== VERSION) throw new TypeError('Unsupported progress save version.');
    if (typeof data.seed !== 'string' || !data.seed || data.seed.length > 64 ||
      !Number.isSafeInteger(data.generatorVersion) || data.generatorVersion < 1) {
      throw new TypeError('Progress save has invalid generation data.');
    }
    const checkpoint = data.checkpoint;
    if (!checkpoint || typeof checkpoint !== 'object' || Array.isArray(checkpoint) ||
      typeof checkpoint.seed !== 'string' || !checkpoint.seed ||
      !Number.isSafeInteger(checkpoint.generatorVersion) || checkpoint.generatorVersion < 1) {
      throw new TypeError('Progress save has an invalid checkpoint.');
    }
    const stats = data.stats;
    if (!stats || typeof stats !== 'object' || Array.isArray(stats)) {
      throw new TypeError('Progress save has invalid statistics.');
    }
    if (!Array.isArray(data.destroyedBuildingPlatforms) ||
      data.destroyedBuildingPlatforms.length > MAX_DESTROYED_BUILDINGS) {
      throw new TypeError('Progress save has an invalid world damage list.');
    }

    return {
      version: VERSION,
      seed: data.seed,
      generatorVersion: data.generatorVersion,
      checkpoint: {
        platform: count(checkpoint.platform, 'checkpoint.platform', MAX_PLATFORM),
        seed: checkpoint.seed,
        generatorVersion: checkpoint.generatorVersion
      },
      destroyedBuildingPlatforms: Array.from(new Set(data.destroyedBuildingPlatforms.map((platform, index) =>
        count(platform, 'destroyedBuildingPlatforms[' + index + ']', MAX_PLATFORM)))).slice(-MAX_DESTROYED_BUILDINGS),
      stats: {
        totalPlaySeconds: finiteNumber(stats.totalPlaySeconds, 'totalPlaySeconds', 1e12),
        totalDistanceMeters: finiteNumber(stats.totalDistanceMeters, 'totalDistanceMeters', 1e12),
        bestDistanceMeters: finiteNumber(stats.bestDistanceMeters, 'bestDistanceMeters', MAX_PLATFORM * 1000),
        runsStarted: count(stats.runsStarted, 'runsStarted', 1e9),
        runsCompleted: count(stats.runsCompleted, 'runsCompleted', 1e9),
        totalFalls: count(stats.totalFalls, 'totalFalls', 1e9),
        structuresDestroyed: count(stats.structuresDestroyed, 'structuresDestroyed', 1e9)
      }
    };
  }

  function decode(raw) {
    let data;
    try { data = JSON.parse(raw); }
    catch (error) { throw new TypeError('Progress save is not valid JSON.'); }
    return validate(data);
  }

  function load(storage, key, seed, generatorVersion) {
    const empty = createDefault(seed, generatorVersion);
    const primary = storage.getItem(key);
    const backup = storage.getItem(key + '.bak');
    if (!primary && !backup) return { data: empty, source: 'empty', warning: '', readOnly: false };

    if (primary) {
      try { return { data: decode(primary), source: 'primary', warning: '', readOnly: false }; }
      catch (error) {
        if (error.code === 'newer_save') return { data: empty, source: 'newer', warning: error.message, readOnly: true };
        if (backup) {
          try {
            return {
              data: decode(backup),
              source: 'backup',
              warning: 'The latest local save could not be read; recovered the previous checkpoint.',
              readOnly: false
            };
          } catch (backupError) {
            if (backupError.code === 'newer_save') return { data: empty, source: 'newer', warning: backupError.message, readOnly: true };
          }
        }
        return {
          data: empty,
          source: 'invalid',
          warning: 'Local progress could not be read. A new save will replace it after you continue.',
          readOnly: false
        };
      }
    }

    try {
      return {
        data: decode(backup),
        source: 'backup',
        warning: 'The latest local save is missing; recovered the previous checkpoint.',
        readOnly: false
      };
    } catch (error) {
      return {
        data: empty,
        source: 'invalid',
        warning: error.code === 'newer_save'
          ? error.message
          : 'Local progress could not be read. A new save will replace it after you continue.',
        readOnly: error.code === 'newer_save'
      };
    }
  }

  function migrateGeneratorVersion(data, seed, generatorVersion) {
    const normalized = validate(data);
    if (typeof seed !== 'string' || !seed || seed.length > 64 ||
      !Number.isSafeInteger(generatorVersion) || generatorVersion < normalized.generatorVersion) {
      throw new RangeError('Generator migration must target the same or a newer valid course version.');
    }
    if (normalized.seed !== seed) throw new RangeError('Generator migration cannot change the saved course seed.');
    if (normalized.generatorVersion === generatorVersion) return normalized;
    return {
      ...normalized,
      generatorVersion,
      checkpoint: { platform: 0, seed, generatorVersion }
    };
  }

  function save(storage, key, data) {
    const normalized = validate(data);
    const serialized = JSON.stringify(normalized);
    const temporaryKey = key + '.tmp';
    const previous = storage.getItem(key);
    let previousIsValid = false;
    if (previous) {
      try { decode(previous); previousIsValid = true; }
      catch (error) { if (error.code === 'newer_save') throw error; }
    }

    storage.setItem(temporaryKey, serialized);
    if (storage.getItem(temporaryKey) !== serialized) {
      throw new Error('Local progress could not be verified after writing.');
    }
    if (previousIsValid) storage.setItem(key + '.bak', previous);
    storage.setItem(key, serialized);
    if (storage.getItem(key) !== serialized) throw new Error('Local progress could not be verified after saving.');
    storage.removeItem(temporaryKey);
    return normalized;
  }

  return { VERSION, createDefault, validate, load, migrateGeneratorVersion, save };
});
