(function (root, factory) {
  const effects = factory();
  if (typeof module === 'object' && module.exports) module.exports = effects;
  if (root) root.GreylineCinematics = effects;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function pointOnArc(start, target, progress, lift) {
    if (![start.x, start.y, start.z, target.x, target.y, target.z, progress, lift].every(Number.isFinite)) {
      throw new RangeError('Cinematic path inputs must be finite.');
    }
    const t = Math.max(0, Math.min(1, progress));
    const arc = 4 * lift * t * (1 - t);
    return {
      x: start.x + (target.x - start.x) * t,
      y: start.y + (target.y - start.y) * t + arc,
      z: start.z + (target.z - start.z) * t
    };
  }

  function distanceFalloff(distance, radius, maximum) {
    if (![distance, radius, maximum].every(Number.isFinite) || distance < 0 || radius <= 0 || maximum < 0) {
      throw new RangeError('Cinematic shake inputs must be finite and non-negative.');
    }
    const t = Math.max(0, Math.min(1, distance / radius));
    const smooth = t * t * (3 - 2 * t);
    return maximum * (1 - smooth) * (1 - smooth);
  }

  function buildingFacePoint(cx, cz, width, depth, towardX, towardZ, y) {
    if (![cx, cz, width, depth, towardX, towardZ, y].every(Number.isFinite) || width <= 0 || depth <= 0 || Math.hypot(towardX, towardZ) < 1e-8) {
      throw new RangeError('Building impact inputs must be finite and describe a face.');
    }
    if (Math.abs(towardX) >= Math.abs(towardZ)) {
      return { x: cx - Math.sign(towardX) * (width * .5 + .18), y, z: cz };
    }
    return { x: cx, y, z: cz - Math.sign(towardZ) * (depth * .5 + .18) };
  }

  function safeBridgeHalfWidth(platformHalfWidth) {
    if (!Number.isFinite(platformHalfWidth) || platformHalfWidth <= 0) {
      throw new RangeError('Bridge half-width must be finite and positive.');
    }
    return Math.min(platformHalfWidth, 1.65);
  }

  function rotatedBridgeBounds(cx, cz, halfWidth, halfLength, yaw) {
    if (![cx, cz, halfWidth, halfLength, yaw].every(Number.isFinite) || halfWidth <= 0 || halfLength <= 0) {
      throw new RangeError('Bridge bounds must be finite and have positive dimensions.');
    }
    const extentX = Math.abs(Math.cos(yaw)) * halfWidth + Math.abs(Math.sin(yaw)) * halfLength;
    const extentZ = Math.abs(Math.sin(yaw)) * halfWidth + Math.abs(Math.cos(yaw)) * halfLength;
    return { x0: cx - extentX, x1: cx + extentX, z0: cz - extentZ, z1: cz + extentZ };
  }

  function titanEventKind(eventCount) {
    if (!Number.isInteger(eventCount) || eventCount < 0) {
      throw new RangeError('Titan event count must be a non-negative integer.');
    }
    return eventCount % 3 === 2 ? 'platform' : 'building';
  }

  return { pointOnArc, distanceFalloff, buildingFacePoint, safeBridgeHalfWidth, rotatedBridgeBounds, titanEventKind };
});
