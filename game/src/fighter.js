// One fighter: body, state and the moves it can do. No drawing and no
// match rules here — the match decides hits; this file only moves a body
// through its states and reports what its fists are doing right now.

import {
  ARENA, BODY, GRAVITY, JUMP_SPEED, MAX_HP, MAX_METER, MOVES, WALK_SPEED,
} from './tune.js';

export const POSE_IDLE = 'idle';
export const POSE_WALK = 'walk';
export const POSE_JUMP = 'jump';
export const POSE_BLOCK = 'block';
export const POSE_ATTACK = 'attack';
export const POSE_HURT = 'hurt';
export const POSE_DOWN = 'down';
export const POSE_WIN = 'win';

/** A fresh fighter standing at `x`, facing `facing` (1 = right, -1 = left). */
export function makeFighter(def, x, facing) {
  return {
    def,
    x,
    y: 0,
    vx: 0,
    vy: 0,
    facing,
    width: BODY.width,
    height: BODY.height,
    hp: MAX_HP,
    meter: 0,
    roundsWon: 0,
    pose: POSE_IDLE,
    poseTime: 0,
    stunEnd: 0,
    attack: null,
    attackTime: 0,
    attackLanded: false,
    emberThrown: false,
    onGround: true,
    walkPhase: 0,
  };
}

export function placeFighter(fighter, x, facing) {
  fighter.x = x;
  fighter.y = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.hp = MAX_HP;
  fighter.meter = 0;
  fighter.pose = POSE_IDLE;
  fighter.poseTime = 0;
  fighter.stunEnd = 0;
  fighter.attack = null;
  fighter.attackTime = 0;
  fighter.attackLanded = false;
  fighter.emberThrown = false;
  fighter.onGround = true;
}

export function isBusy(fighter) {
  return fighter.pose === POSE_ATTACK || fighter.pose === POSE_HURT || fighter.pose === POSE_DOWN;
}

/** The attack's reach box while its active frames are out, else null. */
export function attackBox(fighter) {
  if (fighter.pose !== POSE_ATTACK || fighter.attack === null) return null;
  const move = MOVES[fighter.attack];
  if (fighter.attackTime < move.startup || fighter.attackTime >= move.startup + move.active) return null;
  const front = fighter.facing === 1 ? fighter.x + fighter.width : fighter.x - move.reach;
  return {
    x: front,
    y: ARENA.floorY + fighter.y - fighter.height + 42,
    width: move.reach,
    height: 64,
  };
}

export function startAttack(fighter, name) {
  fighter.attack = name;
  fighter.attackTime = 0;
  fighter.attackLanded = false;
  fighter.emberThrown = false;
  fighter.pose = POSE_ATTACK;
  fighter.poseTime = 0;
  fighter.vx = 0;
}

/**
 * Apply a hit. A grounded blocker facing the hit takes chip damage and a
 * short block stun; anyone else takes the full damage, a hurt pose and the
 * push. Returns 'blocked' or 'hit'.
 */
export function takeHit(fighter, damage, push, stun, chip, fromX) {
  const dir = fighter.x + fighter.width / 2 < fromX ? -1 : 1;
  const blocking = fighter.pose === POSE_BLOCK && fighter.onGround;
  if (blocking) {
    fighter.hp = Math.max(0, fighter.hp - chip);
    fighter.pose = POSE_BLOCK;
    fighter.poseTime = 0;
    fighter.stunEnd = stun;
    fighter.vx = push * 0.35 * dir;
    return 'blocked';
  }
  fighter.hp = Math.max(0, fighter.hp - damage);
  fighter.attack = null;
  fighter.vx = push * dir;
  if (fighter.hp <= 0) {
    fighter.pose = POSE_DOWN;
    fighter.poseTime = 0;
  } else {
    fighter.pose = POSE_HURT;
    fighter.poseTime = 0;
    fighter.stunEnd = stun;
  }
  return 'hit';
}

/** One fixed step of movement and pose timers. `input` is the held/pressed controls. */
export function stepFighter(fighter, input, dt, floorY) {
  fighter.poseTime += dt;
  const move = MOVES[fighter.attack];

  if (fighter.pose === POSE_DOWN || fighter.pose === POSE_WIN) {
    fighter.vx = 0;
  } else if (fighter.pose === POSE_ATTACK) {
    fighter.attackTime += dt;
    if (move && fighter.attackTime >= move.startup + move.active + move.recover) {
      fighter.attack = null;
      fighter.pose = POSE_IDLE;
      fighter.poseTime = 0;
    }
  } else if (fighter.pose === POSE_HURT || fighter.pose === POSE_BLOCK) {
    // A hurt or block-stunned fighter waits out the stun; a blocker who is
    // free to act again drops the guard when the key is released.
    if (fighter.pose === POSE_BLOCK && fighter.poseTime >= fighter.stunEnd && !input.block) {
      fighter.pose = POSE_IDLE;
      fighter.poseTime = 0;
    }
  } else if (input.block && fighter.onGround) {
    fighter.pose = POSE_BLOCK;
    fighter.vx = 0;
  } else {
    if (input.jump && fighter.onGround) {
      fighter.vy = -JUMP_SPEED;
      fighter.onGround = false;
      fighter.pose = POSE_JUMP;
      fighter.poseTime = 0;
    } else if (input.punch && fighter.onGround) {
      startAttack(fighter, 'jab');
    } else if (input.kick && fighter.onGround) {
      startAttack(fighter, 'kick');
    } else if (input.special && fighter.onGround && fighter.meter >= 50) {
      fighter.meter -= 50;
      startAttack(fighter, 'ember');
    } else if (fighter.onGround) {
      if (input.move !== 0) {
        fighter.pose = POSE_WALK;
        fighter.walkPhase += dt * 11;
        fighter.vx = input.move * WALK_SPEED;
      } else {
        fighter.pose = POSE_IDLE;
        fighter.vx = 0;
      }
    } else {
      fighter.pose = POSE_JUMP;
      if (input.move !== 0) fighter.vx = input.move * WALK_SPEED * 0.85;
    }
  }

  // Hurt ends when its stun timer runs out; the match stores the end in stunEnd.
  if (fighter.pose === POSE_HURT && fighter.poseTime >= fighter.stunEnd) {
    fighter.pose = POSE_IDLE;
    fighter.poseTime = 0;
    fighter.vx = 0;
  }

  fighter.vy += GRAVITY * dt;
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;
  if (fighter.y >= 0) {
    fighter.y = 0;
    fighter.vy = 0;
    fighter.onGround = true;
    if (fighter.pose === POSE_JUMP) {
      fighter.pose = POSE_IDLE;
      fighter.poseTime = 0;
    }
  }
  const minX = 24;
  const maxX = 1280 - 24 - fighter.width;
  if (fighter.x < minX) fighter.x = minX;
  if (fighter.x > maxX) fighter.x = maxX;
}
