(function (root, factory) {
  const movement = factory();
  if (typeof module === 'object' && module.exports) module.exports = movement;
  if (root) root.GreylineMovement = movement;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const AIR_ACCELERATION = 6.5;

  function accelerateWish(vx, vz, wishX, wishZ, rawWishSpeed, wishSpeedCap, acceleration, dt) {
    const wishLength = Math.hypot(wishX, wishZ);
    if (wishLength < 1e-8 || rawWishSpeed <= 0 || wishSpeedCap <= 0 || acceleration <= 0 || dt <= 0) return { vx, vz };

    const dirX = wishX / wishLength, dirZ = wishZ / wishLength;
    const wishSpeed = Math.min(rawWishSpeed, wishSpeedCap);
    const addSpeed = wishSpeed - (vx * dirX + vz * dirZ);
    if (addSpeed <= 0) return { vx, vz };

    const step = Math.min(addSpeed, acceleration * dt * rawWishSpeed);
    return { vx: vx + dirX * step, vz: vz + dirZ * step };
  }

  function airControlVelocity(vx, vz, wishX, wishZ, rawWishSpeed, wishSpeedCap, acceleration, dt) {
    return accelerateWish(vx, vz, wishX, wishZ, rawWishSpeed, wishSpeedCap, acceleration, dt);
  }

  function rawGroundVelocity(vx, vz, wishX, wishZ, targetSpeed) {
    const wishMagnitude = Math.min(1, Math.hypot(wishX, wishZ));
    if (wishMagnitude < 1e-8 || targetSpeed <= 0) return { vx, vz };

    const speed = Math.max(Math.hypot(vx, vz), targetSpeed) * wishMagnitude;
    return {
      vx: wishX / wishMagnitude * speed,
      vz: wishZ / wishMagnitude * speed
    };
  }

  function progressiveSprintSpeed(baseSpeed, maximumBonus, elapsed, rampDuration) {
    if (![baseSpeed, maximumBonus, elapsed, rampDuration].every(Number.isFinite) ||
      baseSpeed < 0 || maximumBonus < 0 || elapsed < 0 || rampDuration <= 0) {
      throw new RangeError('Sprint progression inputs must be finite and non-negative with a positive duration.');
    }
    const progress = Math.max(0, Math.min(1, elapsed / rampDuration));
    const eased = progress * progress * (3 - 2 * progress);
    return baseSpeed + maximumBonus * eased;
  }

  function frictionFactor(rate, dt) {
    return Math.exp(-Math.max(0, rate) * Math.max(0, dt));
  }

  function applyFriction2D(vx, vz, rate, dt) {
    const factor = frictionFactor(rate, dt);
    let nextX = vx * factor, nextZ = vz * factor;
    if (Math.hypot(nextX, nextZ) < 0.02) nextX = nextZ = 0;
    return { vx: nextX, vz: nextZ };
  }

  function wallSpeedAfterFriction(speed, target, rate, dt) {
    return target + (speed - target) * frictionFactor(rate, dt);
  }

  function wallEntrySpeed(speed, minimumSpeed, entryBoost, maximumSpeed) {
    return Math.min(maximumSpeed, Math.max(speed, minimumSpeed) + entryBoost);
  }

  function wallRunSpeedTarget(baseSpeed, entrySpeed, ramp, elapsed, maximumSpeed) {
    return Math.min(maximumSpeed, Math.max(baseSpeed, entrySpeed) + Math.max(0, ramp) * Math.max(0, elapsed));
  }

  function mantleExitSpeed(entrySpeed, minimumSpeed, maximumSpeed) {
    return Math.min(maximumSpeed, Math.max(minimumSpeed, entrySpeed));
  }

  function wallStickPosition(x, z, bounds, normalX, normalZ, halfExtent, gap) {
    if (normalX !== 0) {
      const side = Math.sign(normalX);
      return { x: (side > 0 ? bounds.x1 : bounds.x0) + side * (halfExtent + gap), z };
    }
    if (normalZ !== 0) {
      const side = Math.sign(normalZ);
      return { x, z: (side > 0 ? bounds.z1 : bounds.z0) + side * (halfExtent + gap) };
    }
    throw new RangeError('Wall normal must point along an axis.');
  }

  function limitSpeed2D(vx, vz, limit) {
    const speed = Math.hypot(vx, vz);
    if (speed <= limit || speed === 0) return { vx, vz };
    const scale = limit / speed;
    return { vx: vx * scale, vz: vz * scale };
  }

  function wallJump2D(tangentX, tangentZ, normalX, normalZ, wallSpeed, forwardInput, alongImpulse, outwardImpulse) {
    const alongSpeed = wallSpeed + alongImpulse * Math.max(0, Math.min(1, forwardInput));
    return {
      vx: tangentX * alongSpeed + normalX * outwardImpulse,
      vz: tangentZ * alongSpeed + normalZ * outwardImpulse
    };
  }

  function fixedStepPlan(accumulator, elapsed, step, maxSteps) {
    if (!Number.isFinite(accumulator) || !Number.isFinite(elapsed) || !Number.isFinite(step) || step <= 0 || !Number.isInteger(maxSteps) || maxSteps < 1) {
      throw new RangeError('Fixed-step inputs must be finite and maxSteps must be a positive integer.');
    }
    const available = Math.min(Math.max(0, accumulator) + Math.max(0, elapsed), step * maxSteps);
    const steps = Math.min(maxSteps, Math.floor((available + step * 1e-9) / step));
    return { steps, accumulator: Math.max(0, available - steps * step) };
  }

  return {
    AIR_ACCELERATION,
    accelerateWish, airControlVelocity,
    rawGroundVelocity, progressiveSprintSpeed, frictionFactor, applyFriction2D, wallSpeedAfterFriction,
    wallEntrySpeed, wallRunSpeedTarget, mantleExitSpeed, wallStickPosition,
    limitSpeed2D, wallJump2D, fixedStepPlan
  };
});
