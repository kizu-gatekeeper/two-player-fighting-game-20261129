// The match: two fighters, rounds, the clock, ember balls, sparks and the
// floating damage numbers. It owns the rules; the fighters only move.
// step() advances one fixed step and returns what happened as bit flags.

import {
  ARENA, BLOCK_CHIP, BLOCK_STUN, EMBER_BALL, HITSTOP_HEAVY, HITSTOP_LIGHT,
  MAX_HP, MAX_METER, MOVES, ROUNDS_TO_WIN, ROUND_SECONDS, STEP,
} from './tune.js';
import {
  POSE_DOWN, POSE_WIN, attackBox, makeFighter, placeFighter, stepFighter, takeHit,
} from './fighter.js';
import { FIGHTERS } from './tune.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export const EV_HIT = 1;
export const EV_BLOCKED = 2;
export const EV_KO = 4;
export const EV_ROUND = 8;
export const EV_MATCH = 16;
export const EV_EMBER = 32;

const INTRO_SECONDS = 1.6;
const ROUND_END_SECONDS = 2.4;
const MATCH_END_SECONDS = 3.2;
const SPAWN_GAP = 340;

export function makeMatch() {
  const fighters = [
    makeFighter(FIGHTERS[0], ARENA.width / 2 - SPAWN_GAP, 1),
    makeFighter(FIGHTERS[1], ARENA.width / 2 + SPAWN_GAP - 62, -1),
  ];
  return {
    fighters,
    mode: 'versus',
    round: 1,
    timer: ROUND_SECONDS,
    phase: PHASE_INTRO,
    phaseTime: 0,
    banner: 'ROUND 1',
    projectiles: [],
    sparks: [],
    floats: [],
    hitstop: 0,
    shake: 0,
    time: 0,
    winner: null,
    roundWinner: null,
  };
}

export function startMatch(match, mode) {
  match.mode = mode;
  match.round = 1;
  match.timer = ROUND_SECONDS;
  match.winner = null;
  match.roundWinner = null;
  match.projectiles = [];
  match.sparks = [];
  match.floats = [];
  match.hitstop = 0;
  match.shake = 0;
  for (const fighter of match.fighters) fighter.roundsWon = 0;
  beginRound(match);
}

function beginRound(match) {
  placeFighter(match.fighters[0], ARENA.width / 2 - SPAWN_GAP, 1);
  placeFighter(match.fighters[1], ARENA.width / 2 + SPAWN_GAP - 62, -1);
  match.timer = ROUND_SECONDS;
  match.phase = PHASE_INTRO;
  match.phaseTime = 0;
  match.banner = `ROUND ${match.round}`;
  match.projectiles = [];
  match.roundWinner = null;
}

function bodyBox(fighter) {
  return {
    x: fighter.x,
    y: ARENA.floorY - fighter.height + fighter.y,
    width: fighter.width,
    height: fighter.height,
  };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function addSpark(match, x, y, color, big) {
  match.sparks.push({ x, y, color, life: big ? 0.32 : 0.2, max: big ? 0.32 : 0.2, size: big ? 26 : 15 });
}

function addFloat(match, x, y, text, color) {
  match.floats.push({ x, y, text, color, life: 0.8 });
}

function landStrike(match, attacker, defender, move, kind) {
  const fromX = attacker.x + attacker.width / 2;
  const result = takeHit(defender, move.damage, move.push, move.stun, BLOCK_CHIP, fromX);
  const box = bodyBox(defender);
  const cx = box.x + box.width / 2;
  const cy = box.y + 52;
  if (result === 'blocked') {
    addSpark(match, cx, cy, '#8fe3ff', false);
    match.hitstop = Math.max(match.hitstop, HITSTOP_LIGHT);
    return EV_BLOCKED;
  }
  attacker.meter = Math.min(MAX_METER, attacker.meter + move.meter);
  defender.meter = Math.min(MAX_METER, defender.meter + move.meter / 2);
  addSpark(match, cx, cy, attacker.def.glow, move.damage >= 10);
  addFloat(match, cx, cy - 26, `-${move.damage}`, '#ffffff');
  match.hitstop = Math.max(match.hitstop, move.damage >= 10 ? HITSTOP_HEAVY : HITSTOP_LIGHT);
  match.shake = Math.max(match.shake, move.damage >= 10 ? 7 : 3);
  if (defender.hp <= 0) return EV_HIT | EV_KO;
  return EV_HIT;
}

function resolveStrikes(match) {
  let events = 0;
  const [first, second] = match.fighters;
  for (const [attacker, defender] of [[first, second], [second, first]]) {
    if (attacker.attack === null || attacker.attackLanded) continue;
    if (attacker.attack === 'ember') {
      if (!attacker.emberThrown && attacker.attackTime >= MOVES.ember.startup) {
        attacker.emberThrown = true;
        const front = attacker.facing === 1 ? attacker.x + attacker.width : attacker.x;
        match.projectiles.push({
          x: front,
          y: ARENA.floorY - 96,
          vx: attacker.facing * EMBER_BALL.speed,
          owner: attacker,
          color: attacker.def.ball,
        });
        events |= EV_EMBER;
      }
      continue;
    }
    const box = attackBox(attacker);
    if (box === null) continue;
    if (!overlaps(box, bodyBox(defender))) continue;
    attacker.attackLanded = true;
    events |= landStrike(match, attacker, defender, MOVES[attacker.attack], 'strike');
  }
  return events;
}

function resolveEmbers(match) {
  let events = 0;
  for (const ball of match.projectiles) {
    ball.x += ball.vx * STEP;
    if (ball.x < -40 || ball.x > ARENA.width + 40) {
      ball.dead = true;
      continue;
    }
    for (const defender of match.fighters) {
      if (defender === ball.owner || defender.hp <= 0) continue;
      const box = bodyBox(defender);
      if (ball.x + EMBER_BALL.radius < box.x || ball.x - EMBER_BALL.radius > box.x + box.width) continue;
      if (ball.y < box.y || ball.y > box.y + box.height) continue;
      ball.dead = true;
      events |= landStrike(match, ball.owner, defender, EMBER_BALL, 'ember');
      break;
    }
  }
  match.projectiles = match.projectiles.filter((ball) => !ball.dead);
  return events;
}

function faceEachOther(match) {
  const [first, second] = match.fighters;
  if (first.pose === POSE_DOWN || second.pose === POSE_DOWN) return;
  const dir = second.x >= first.x ? 1 : -1;
  first.facing = dir;
  second.facing = -dir;
}

function pushApart(match) {
  const [first, second] = match.fighters;
  const overlap = (first.x + first.width) - second.x;
  const left = first.x < second.x ? first : second;
  const right = left === first ? second : first;
  if (overlap > 0 && first.y === 0 && second.y === 0) {
    const shift = overlap / 2;
    left.x = Math.max(24, left.x - shift);
    right.x = Math.min(ARENA.width - 24 - right.width, right.x + shift);
  }
}

function endRound(match, winnerIndex, byKo) {
  match.phase = PHASE_ROUND_END;
  match.phaseTime = 0;
  if (winnerIndex !== null) {
    const winner = match.fighters[winnerIndex];
    const loser = match.fighters[1 - winnerIndex];
    match.roundWinner = winner;
    winner.roundsWon += 1;
    winner.pose = POSE_WIN;
    winner.poseTime = 0;
    if (byKo) {
      loser.pose = POSE_DOWN;
      loser.poseTime = 0;
    }
    match.banner = byKo ? 'K.O.!' : `${winner.def.name} WINS!`;
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      match.winner = winner;
      match.banner = `${winner.def.name} WINS!`;
    }
  } else {
    match.banner = 'DRAW';
  }
}

/** One fixed step. Inputs are the two players' controls for this step. */
export function stepMatch(match, inputA, inputB, dt) {
  let events = 0;
  match.time += dt;
  match.phaseTime += dt;

  for (const spark of match.sparks) spark.life -= dt;
  match.sparks = match.sparks.filter((spark) => spark.life > 0);
  for (const text of match.floats) {
    text.life -= dt;
    text.y -= 34 * dt;
  }
  match.floats = match.floats.filter((text) => text.life > 0);
  if (match.shake > 0) match.shake = Math.max(0, match.shake - 30 * dt);

  if (match.hitstop > 0) {
    match.hitstop -= dt;
    return 0;
  }

  if (match.phase === PHASE_INTRO) {
    if (match.phaseTime >= INTRO_SECONDS) {
      match.phase = PHASE_FIGHT;
      match.phaseTime = 0;
      match.banner = 'FIGHT!';
    }
    return 0;
  }
  if (match.phase === PHASE_ROUND_END) {
    if (match.phaseTime >= ROUND_END_SECONDS) {
      if (match.winner !== null) {
        match.phase = PHASE_MATCH_END;
        match.phaseTime = 0;
      } else {
        match.round += 1;
        beginRound(match);
      }
    }
    return 0;
  }
  if (match.phase === PHASE_MATCH_END) return 0;

  faceEachOther(match);
  stepFighter(match.fighters[0], inputA, dt, ARENA.floorY);
  stepFighter(match.fighters[1], inputB, dt, ARENA.floorY);
  pushApart(match);
  events |= resolveStrikes(match);
  events |= resolveEmbers(match);

  match.timer -= dt;
  const [first, second] = match.fighters;
  if (first.hp <= 0 || second.hp <= 0) {
    const winnerIndex = first.hp <= 0 ? 1 : 0;
    endRound(match, winnerIndex, true);
    events |= EV_KO | EV_ROUND;
    if (match.winner !== null) events |= EV_MATCH;
    return events;
  }
  if (match.timer <= 0) {
    match.timer = 0;
    if (first.hp === second.hp) {
      endRound(match, null, false);
    } else {
      endRound(match, first.hp > second.hp ? 0 : 1, false);
    }
    events |= EV_ROUND;
    if (match.winner !== null) events |= EV_MATCH;
    return events;
  }
  return events;
}
