// A simple fighting-game brain: walk into range, strike when close, guard
// sometimes, throw an ember when the meter is full. It drives the CPU
// opponent and both fighters in the screenshot scenes, so the same seed
// always plays the same match.

import { ARENA, MOVES } from './tune.js';

function blankInput() {
  return { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
}

/**
 * One step of input for `me` against `foe`. `brain` is the bot's memory
 * (created by makeBrain) and `rng` its seeded dice.
 */
export function makeBrain() {
  return { cool: 0, plan: 'close', planTime: 0, jumpCool: 0 };
}

export function botInput(me, foe, brain, rng, dt) {
  const input = blankInput();
  brain.cool -= dt;
  brain.planTime -= dt;
  brain.jumpCool -= dt;
  if (brain.planTime <= 0) {
    brain.planTime = 0.35 + rng() * 0.5;
    const roll = rng();
    brain.plan = roll < 0.72 ? 'close' : roll < 0.86 ? 'guard' : 'retreat';
  }

  const myCentre = me.x + me.width / 2;
  const foeCentre = foe.x + foe.width / 2;
  const gap = foeCentre - myCentre;
  const distance = Math.abs(gap);
  const toward = gap > 0 ? 1 : -1;
  const foeAttacking = foe.pose === 'attack';
  const foeClose = distance < 150;

  if (brain.plan === 'guard' && foeAttacking && foeClose) {
    input.block = true;
    if (brain.cool <= 0 && rng() < 0.25) {
      input.punch = true;
      brain.cool = 0.5;
    }
    return input;
  }
  if (brain.plan === 'retreat') {
    // Back off only while the foe is breathing down your neck; at range,
    // step back in — a retreat that never ends stalls the whole round.
    if (distance < 240) {
      input.move = -toward;
    } else {
      input.move = toward;
      if (distance > 420 && brain.jumpCool <= 0 && rng() < 0.1) {
        input.jump = true;
        brain.jumpCool = 1.4;
      }
    }
    return input;
  }

  if (distance > MOVES.kick.reach + 8) {
    input.move = toward;
    if (me.meter >= 50 && distance > 300 && brain.cool <= 0 && rng() < 0.3) {
      input.special = true;
      brain.cool = 0.9;
    }
  } else if (brain.cool <= 0) {
    const roll = rng();
    if (roll < 0.42) input.punch = true;
    else if (roll < 0.75) input.kick = true;
    else if (roll < 0.85 && me.meter >= 50) input.special = true;
    else if (roll < 0.93) input.block = true;
    else if (brain.jumpCool <= 0) {
      input.jump = true;
      brain.jumpCool = 1.6;
    }
    brain.cool = 0.22 + rng() * 0.35;
  } else if (foeAttacking && foeClose && rng() < 0.3) {
    input.block = true;
  }

  // Never walk off the stage edge.
  if (input.move === -1 && me.x <= 30) input.move = 0;
  if (input.move === 1 && me.x >= ARENA.width - 30 - me.width) input.move = 0;
  return input;
}
