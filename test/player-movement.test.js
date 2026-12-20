'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const Movement = require('../assets/movement-physics');
const gameSource = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const closeTo = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('air control accelerates along a perpendicular wish direction', () => {
  assert.ok(Movement.AIR_ACCELERATION > 0);
  const before = Math.hypot(9.4, 0);
  const next = Movement.airControlVelocity(9.4, 0, 0, 1, 9.4, 3, Movement.AIR_ACCELERATION, 1 / 60);
  assert.ok(Math.hypot(next.vx, next.vz) > before);
  assert.ok(Math.hypot(next.vx, next.vz) < 17);
});

test('capped air acceleration adds speed from a perpendicular wish direction', () => {
  const before = Math.hypot(9.4, 0);
  const next = Movement.accelerateWish(9.4, 0, 0, 1, 9.4, 2.6, 5.5, 1 / 60);
  assert.ok(Math.hypot(next.vx, next.vz) > before);
  assert.ok(Math.hypot(next.vx, next.vz) < 17);
  closeTo(next.vx, 9.4);
  assert.ok(next.vz > 0);
});

test('controlled air strafing builds speed over a jump without exceeding the air cap', () => {
  let vx = 9.4, vz = 0, yaw = Math.PI / 2;
  const dt = 1 / 60, turnRate = 2.5;
  for (let i = 0; i < 44; i++) {
    yaw += turnRate * dt;
    const wishX = Math.cos(yaw), wishZ = -Math.sin(yaw);
    ({ vx, vz } = Movement.airControlVelocity(vx, vz, wishX, wishZ, 9.4, 3, Movement.AIR_ACCELERATION, dt));
    ({ vx, vz } = Movement.limitSpeed2D(vx, vz, 17));
  }
  const speed = Math.hypot(vx, vz);
  assert.ok(speed > 14.3, `expected controlled strafe to build speed, got ${speed}`);
  assert.ok(speed <= 17);
});

test('acceleration does not add speed when velocity already exceeds the wish projection', () => {
  const next = Movement.accelerateWish(10, 0, 1, 0, 9.4, 2.6, 5.5, 1 / 60);
  assert.deepEqual(next, { vx: 10, vz: 0 });
});

test('air steering countersteers gradually and does not drain momentum without input', () => {
  const noInput = Movement.airControlVelocity(9, 0, 0, 0, 9.4, 2.6, Movement.AIR_ACCELERATION, 1 / 60);
  assert.deepEqual(noInput, { vx: 9, vz: 0 });

  const counterSteer = Movement.airControlVelocity(9, 0, -1, 0, 9.4, 2.6, Movement.AIR_ACCELERATION, 1 / 60);
  closeTo(counterSteer.vx, 9 - Movement.AIR_ACCELERATION * 9.4 / 60);
  assert.equal(counterSteer.vz, 0);
});

test('the game connects view-relative air input to the bounded air-acceleration model', () => {
  assert.match(gameSource, /airMaxSpd = \(sprinting \? sprintTarget : T\.walk\) \* controlScale/);
  assert.match(gameSource, /Movement\.airControlVelocity\(P\.vx, P\.vz, wx, wz, wishSpeed, T\.airWishCap, T\.accelA, dt\)/);
  assert.match(gameSource, /airCap: 17/);
  assert.doesNotMatch(gameSource, /cameraTurnRate|airTurnVelocity/);
});

test('zero air acceleration adds no velocity from air input', () => {
  const noAcceleration = Movement.airControlVelocity(9, 0, 0, 1, 9.4, 2.6, 0, 1 / 60);
  assert.deepEqual(noAcceleration, { vx: 9, vz: 0 });
});

test('raw ground input reaches its target immediately and preserves run speed on turns', () => {
  assert.deepEqual(Movement.rawGroundVelocity(0, 0, 0, 1, 9.4), { vx: 0, vz: 9.4 });
  assert.deepEqual(Movement.rawGroundVelocity(0, 12, 1, 0, 9.4), { vx: 12, vz: 0 });
});

test('raw ground input scales with analog magnitude without adding an acceleration ramp', () => {
  const next = Movement.rawGroundVelocity(12, 0, 0, 0.5, 9.4);
  assert.deepEqual(next, { vx: 0, vz: 6 });
});

test('speedrun sprint speed increases smoothly, deterministically and to a fixed cap', () => {
  const speedAt = elapsed => Movement.progressiveSprintSpeed(9.4, 1.6, elapsed, 90);
  closeTo(speedAt(0), 9.4);
  closeTo(speedAt(45), 10.2);
  closeTo(speedAt(90), 11);
  closeTo(speedAt(120), 11);

  const firstStep = speedAt(.1) - speedAt(0);
  const middleStep = speedAt(45.1) - speedAt(45);
  const lastStep = speedAt(90) - speedAt(89.9);
  assert.ok(firstStep > 0 && firstStep < middleStep);
  assert.ok(lastStep > 0 && lastStep < middleStep);
  for (let elapsed = 1; elapsed <= 120; elapsed++) {
    assert.ok(speedAt(elapsed) >= speedAt(elapsed - 1));
  }
  closeTo(Movement.rawGroundVelocity(0, 0, 0, 1, speedAt(45)).vz, 10.2);
  assert.throws(() => Movement.progressiveSprintSpeed(9.4, 1.6, -1, 90), RangeError);
});

test('speed caps preserve direction and set the requested maximum', () => {
  const next = Movement.limitSpeed2D(12, 16, 17);
  closeTo(Math.hypot(next.vx, next.vz), 17);
  closeTo(next.vx / next.vz, 12 / 16);
});

test('exponential friction is independent of how elapsed time is partitioned', () => {
  let atThirty = { vx: 10, vz: -3 }, atOneFortyFour = { vx: 10, vz: -3 };
  for (let i = 0; i < 30; i++) atThirty = Movement.applyFriction2D(atThirty.vx, atThirty.vz, 9, 1 / 30);
  for (let i = 0; i < 144; i++) atOneFortyFour = Movement.applyFriction2D(atOneFortyFour.vx, atOneFortyFour.vz, 9, 1 / 144);
  closeTo(atThirty.vx, atOneFortyFour.vx, 1e-8);
  closeTo(atThirty.vz, atOneFortyFour.vz, 1e-8);
});

test('wall-run friction approaches its target consistently over equal time', () => {
  let atThirty = 15, atOneFortyFour = 15;
  for (let i = 0; i < 30; i++) atThirty = Movement.wallSpeedAfterFriction(atThirty, 8.2, 1.4, 1 / 30);
  for (let i = 0; i < 144; i++) atOneFortyFour = Movement.wallSpeedAfterFriction(atOneFortyFour, 8.2, 1.4, 1 / 144);
  closeTo(atThirty, atOneFortyFour, 1e-8);
  assert.ok(atThirty > 8.2 && atThirty < 15);
});

test('wall entry adds a small capped speed boost', () => {
  closeTo(Movement.wallEntrySpeed(7, 7, 0.6, 17), 7.6);
  closeTo(Movement.wallEntrySpeed(16.8, 7, 0.6, 17), 17);
});

test('wall-run target ramps speed smoothly without lowering entry speed', () => {
  const targets = [0, .5, 1, 2.6].map(time => Movement.wallRunSpeedTarget(8.2, 7.6, 1, time, 17));
  closeTo(targets[0], 8.2);
  closeTo(targets[1], 8.7);
  closeTo(targets[2], 9.2);
  closeTo(targets[3], 10.8);
  assert.ok(Movement.wallRunSpeedTarget(8.2, 16, 1, .5, 17) >= 16);
  assert.equal(Movement.wallRunSpeedTarget(8.2, 16, 1, 3, 17), 17);

  let speed = 7.6;
  for (let i = 1; i <= 60; i++) {
    const target = Movement.wallRunSpeedTarget(8.2, 7.6, 1, i / 60, 17);
    speed = Movement.wallSpeedAfterFriction(speed, target, 1.4, 1 / 60);
  }
  assert.ok(speed > 8.4);
});

test('mantle position transitions preserve entry momentum within movement limits', () => {
  closeTo(Movement.mantleExitSpeed(12, 4, 17), 12);
  closeTo(Movement.mantleExitSpeed(2, 4, 17), 4);
  closeTo(Movement.mantleExitSpeed(19, 4, 17), 17);
});

test('wall adhesion places the runner just outside either axis-aligned wall face', () => {
  assert.deepEqual(Movement.wallStickPosition(0, 3, { x0: 4, x1: 5, z0: 2, z1: 4 }, -1, 0, 0.3, 0.04), { x: 3.66, z: 3 });
  assert.deepEqual(Movement.wallStickPosition(3, 0, { x0: 2, x1: 4, z0: 4, z1: 5 }, 0, 1, 0.3, 0.04), { x: 3, z: 5.34 });
});

test('wall-jump impulse is component-based and input adds along-wall impulse', () => {
  const neutral = Movement.wallJump2D(0, 1, 1, 0, 8, 0, 1.2, 4.2);
  const alongWall = Movement.wallJump2D(0, 1, 1, 0, 8, 1, 1.2, 4.2);
  closeTo(neutral.vx, 4.2);
  closeTo(neutral.vz, 8);
  closeTo(alongWall.vx, 4.2);
  closeTo(alongWall.vz, 9.2);
  const faster = Movement.wallJump2D(0, 1, 1, 0, 16, 1, 1.2, 4.2);
  closeTo(faster.vz - 16, alongWall.vz - 8);
});

test('fixed-step planning simulates one second consistently at common render rates', () => {
  for (const renderRate of [30, 60, 144]) {
    let accumulator = 0, totalSteps = 0;
    for (let frame = 0; frame < renderRate; frame++) {
      const plan = Movement.fixedStepPlan(accumulator, 1 / renderRate, 1 / 60, 3);
      accumulator = plan.accumulator;
      totalSteps += plan.steps;
    }
    assert.equal(totalSteps, 60, `${renderRate} FPS`);
    closeTo(accumulator, 0);
  }
});
