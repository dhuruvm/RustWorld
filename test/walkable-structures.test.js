'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Structures = require('../assets/walkable-structures');

test('structure plans are stable, varied and cover all archetypes across 200 seeds', () => {
  const signatures = new Set();
  const kinds = new Set();
  const variants = new Set();
  const spacings = new Set();
  let structureCount = 0;

  for (let seed = 0; seed < 200; seed++) {
    const plan = [];
    for (let index = 0; index <= 112; index++) {
      const current = Structures.planFor('seed-' + seed, index);
      assert.deepEqual(current, Structures.planFor('seed-' + seed, index));
      if (!current) continue;
      structureCount++;
      kinds.add(current.kind);
      variants.add(current.variant);
      if (plan.length) spacings.add(index - plan[plan.length - 1][0]);
      plan.push([index, current.kind, current.variant]);
    }
    signatures.add(JSON.stringify(plan));
  }

  assert.equal(kinds.size, 7);
  assert.equal(Structures.KINDS.length, 7);
  assert.equal(variants.size, 8);
  assert.ok(structureCount >= 1200);
  assert.ok(signatures.size >= 180);
  assert.ok(spacings.size >= 6);
  assert.ok(Array.from(spacings).every(spacing => spacing >= 12 && spacing <= 20));
});

test('shared course shuffles a full archetype set without adjacent repeats', () => {
  const plans = [];
  for (let index = 0; index <= 260; index++) {
    const plan = Structures.planFor('GREYLINE-ONE', index);
    if (plan) plans.push(plan);
  }
  const kinds = plans.map(plan => plan.kind);

  assert.equal(new Set(kinds.slice(0, Structures.KINDS.length)).size, Structures.KINDS.length);
  assert.ok(kinds.every((kind, index) => index === 0 || kind !== kinds[index - 1]));
  assert.notDeepEqual(kinds.slice(0, 7), kinds.slice(7, 14));
});

test('all generated archetypes keep a clear lane and accessible side openings', () => {
  for (let seed = 0; seed < 200; seed++) {
    for (let index = 0; index <= 112; index++) {
      const plan = Structures.planFor('seed-' + seed, index);
      if (!plan) continue;

      const entry = index % 2
        ? { x: -0.5, z: -7.5 }
        : { x: -7.5, z: 0.5 };
      const exit = index % 2
        ? { x: 0.5, z: 7.5 }
        : { x: 7.5, z: -0.5 };
      const layout = Structures.corridorLayout(plan, plan.halfWidth, plan.halfDepth, entry, exit);

      assert.ok(layout, `${plan.kind} route should fit on its generated platform`);
      assert.ok(layout.wallOffset - Math.max(Math.abs(entry[layout.crossAxis]), Math.abs(exit[layout.crossAxis])) >= 0.85);
      assert.ok(layout.roomDepth >= 2.2);
      assert.ok(layout.doorways.every(([start, end]) => end - start >= 2.3));
      assert.equal(layout.doorways.length, 2);
      assert.ok(layout.stairRise <= 0.36);
      assert.equal(layout.stairCount * layout.stairRise, 1.12);
    }
  }
});

test('structure planner rejects invalid indexes and degenerate routes', () => {
  assert.throws(() => Structures.planFor('seed', -1), RangeError);
  let plan = null;
  for (let index = 0; index <= 40 && !plan; index++) plan = Structures.planFor('seed', index);
  assert.ok(plan);
  assert.throws(() => Structures.corridorLayout(plan, 8, 8, { x: 0, z: 0 }, { x: 0, z: 0 }), RangeError);
  assert.throws(() => Structures.snapHeading(Infinity), RangeError);
});

test('structure routes align to cardinal axes without changing other course headings', () => {
  for (let heading = -Math.PI * 4; heading <= Math.PI * 4; heading += .07) {
    const aligned = Structures.snapHeading(heading);
    assert.ok(Math.abs(aligned - heading) <= Math.PI / 4 + 1e-10);
  }
});
