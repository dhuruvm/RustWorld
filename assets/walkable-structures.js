(function (root, factory) {
  const structures = factory();
  if (typeof module === 'object' && module.exports) module.exports = structures;
  if (root) root.GreylineWalkableStructures = structures;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const KINDS = ['liminal', 'stairwell', 'atrium', 'switchyard', 'archive', 'catwalk', 'observatory'];
  const PERIOD = 16;
  const START = 10;
  const HALF_SIZE = 8.2;
  const PLAYER_CLEARANCE = 0.85;
  const STAIR_COUNT = 4;
  const STAIR_RISE = 0.28;
  const STAIR_TREAD = 0.9;

  function hash(value) {
    const text = String(value);
    let result = 1779033703 ^ text.length;
    for (let i = 0; i < text.length; i++) {
      result = Math.imul(result ^ text.charCodeAt(i), 3432918353);
      result = result << 13 | result >>> 19;
    }
    return result >>> 0;
  }

  function kindAt(seed, sequence) {
    const block = Math.floor(sequence / KINDS.length);
    function orderFor(index) {
      const order = KINDS.slice();
      for (let position = order.length - 1; position > 0; position--) {
        const swap = hash(seed + ':structure-order:' + index + ':' + position) % (position + 1);
        [order[position], order[swap]] = [order[swap], order[position]];
      }
      return order;
    }

    const order = orderFor(block);
    if (block > 0) {
      const previous = orderFor(block - 1);
      if (order[0] === previous[previous.length - 1]) [order[0], order[1]] = [order[1], order[0]];
    }
    return order[sequence % KINDS.length];
  }

  function planFor(seed, index) {
    if (!Number.isInteger(index) || index < 0) {
      throw new RangeError('Structure platform index must be a non-negative integer.');
    }

    const seedText = String(seed);
    const phase = START + hash(seedText) % 7;
    if (index < phase) return null;

    const sequence = Math.floor((index - phase) / PERIOD);
    const offset = sequence === 0 ? 0 : hash(seedText + ':structure-spacing:' + sequence) % 5;
    if (index !== phase + sequence * PERIOD + offset) return null;

    return {
      kind: kindAt(seedText, sequence),
      variant: hash(seedText + ':structure:' + index) & 7,
      halfWidth: HALF_SIZE,
      halfDepth: HALF_SIZE,
      phase
    };
  }

  function snapHeading(heading) {
    if (!Number.isFinite(heading)) throw new RangeError('Structure heading must be finite.');
    return Math.round(heading / (Math.PI / 2)) * (Math.PI / 2);
  }

  function corridorLayout(plan, halfWidth, halfDepth, entry, exit) {
    if (!plan || !KINDS.includes(plan.kind) ||
      ![halfWidth, halfDepth, entry && entry.x, entry && entry.z, exit && exit.x, exit && exit.z].every(Number.isFinite) ||
      halfWidth <= 0 || halfDepth <= 0) {
      throw new RangeError('A structure plan and finite platform route are required.');
    }

    const dx = exit.x - entry.x, dz = exit.z - entry.z;
    if (Math.hypot(dx, dz) < 1e-4) throw new RangeError('Structure route must have a direction.');

    const axis = Math.abs(dx) >= Math.abs(dz) ? 'x' : 'z';
    const crossAxis = axis === 'x' ? 'z' : 'x';
    const crossHalf = axis === 'x' ? halfDepth : halfWidth;
    const maxRouteOffset = Math.max(Math.abs(entry[crossAxis]), Math.abs(exit[crossAxis]));
    const wallOffset = Math.max(2.7, maxRouteOffset + PLAYER_CLEARANCE);
    if (wallOffset > crossHalf - 2.2) return null;

    const lengthHalf = axis === 'x' ? halfWidth : halfDepth;
    const doorways = [[-3.8, -1.3], [2.5, 5.0]];

    return {
      axis,
      crossAxis,
      crossHalf,
      wallOffset,
      roomDepth: crossHalf - wallOffset - 0.35,
      side: plan.variant & 1 ? 1 : -1,
      halfLength: Math.min(lengthHalf - 0.55, 7.4),
      roomHalfLength: plan.kind === 'liminal' ? 5.4 : plan.kind === 'archive' ? 3.6 : 2.35,
      wallHeight: 2.8,
      ceilingHeight: 3.05,
      stairCount: STAIR_COUNT,
      stairRise: STAIR_RISE,
      stairTread: STAIR_TREAD,
      stairStart: plan.variant & 2 ? -3.2 : -2.2,
      doorways
    };
  }

  return { KINDS, PERIOD, planFor, snapHeading, corridorLayout };
});
