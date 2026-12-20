'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Cinematics = require('../assets/cinematic-effects');

test('missile path starts and ends at the selected scenery target with a high arc', () => {
  const start = { x: -20, y: 45, z: 8 }, target = { x: 4, y: 5, z: -6 };
  assert.deepEqual(Cinematics.pointOnArc(start, target, 0, 3.5), start);
  assert.deepEqual(Cinematics.pointOnArc(start, target, 1, 3.5), target);
  const midpoint = Cinematics.pointOnArc(start, target, .5, 3.5);
  assert.equal(midpoint.x, -8);
  assert.equal(midpoint.z, 1);
  assert.equal(midpoint.y, 28.5);
});

test('cinematic camera shake falls smoothly with distance and reaches zero outside range', () => {
  const near = Cinematics.distanceFalloff(0, 110, .9);
  const mid = Cinematics.distanceFalloff(55, 110, .9);
  const far = Cinematics.distanceFalloff(110, 110, .9);
  assert.equal(near, .9);
  assert.ok(mid > 0 && mid < near);
  assert.equal(far, 0);
  assert.ok(Cinematics.distanceFalloff(40, 110, .3) < Cinematics.distanceFalloff(40, 110, .9));
});

test('building impacts land just outside the face nearest the course', () => {
  assert.deepEqual(Cinematics.buildingFacePoint(10, 20, 8, 12, 1, .2, 30), { x: 5.82, y: 30, z: 20 });
  assert.deepEqual(Cinematics.buildingFacePoint(10, 20, 8, 12, .2, -1, 30), { x: 10, y: 30, z: 26.18 });
});

test('Titan key events target buildings often and platforms occasionally', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(Cinematics.titanEventKind), [
    'building', 'building', 'platform', 'building', 'building', 'platform'
  ]);
  assert.equal(Cinematics.safeBridgeHalfWidth(7), 1.65);
  assert.equal(Cinematics.safeBridgeHalfWidth(1.2), 1.2);
  assert.deepEqual(Cinematics.rotatedBridgeBounds(3, -2, 1.5, 4, 0), {
    x0: 1.5, x1: 4.5, z0: -6, z1: 2
  });
});

test('cinematic math rejects invalid inputs instead of producing NaNs', () => {
  assert.throws(() => Cinematics.pointOnArc({ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }, NaN, 1), RangeError);
  assert.throws(() => Cinematics.distanceFalloff(1, 0, 1), RangeError);
  assert.throws(() => Cinematics.buildingFacePoint(0, 0, 0, 1, 1, 0, 1), RangeError);
  assert.throws(() => Cinematics.safeBridgeHalfWidth(0), RangeError);
  assert.throws(() => Cinematics.rotatedBridgeBounds(0, 0, 1, 0, 0), RangeError);
  assert.throws(() => Cinematics.titanEventKind(-1), RangeError);
});
