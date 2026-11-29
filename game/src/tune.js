// Every tuning number for Ember Clash in one place. The arena is a fixed
// 1280x720 logical stage; the painter scales it to the window, so no rule
// below depends on the screen size.

export const ARENA = { width: 1280, height: 720, floorY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const GRAVITY = 2600;
export const WALK_SPEED = 270;
export const JUMP_SPEED = 980;
export const AIR_DRIFT = 200;

export const BODY = { width: 62, height: 148 };

export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;

/** Attack data: startup/active/recovery in seconds, reach in pixels. */
export const MOVES = {
  jab:   { startup: 0.07, active: 0.06, recover: 0.12, reach: 96,  damage: 7,  push: 170, stun: 0.26, meter: 8 },
  kick:  { startup: 0.13, active: 0.07, recover: 0.22, reach: 126, damage: 12, push: 330, stun: 0.38, meter: 12 },
  ember: { startup: 0.20, active: 0.02, recover: 0.30, reach: 0,   damage: 14, push: 260, stun: 0.34, meter: 0 },
};

export const EMBER_BALL = { speed: 640, radius: 16, damage: 14, push: 260, stun: 0.34, meter: 0 };
export const BLOCK_CHIP = 1;
export const BLOCK_STUN = 0.16;
export const HITSTOP_LIGHT = 0.045;
export const HITSTOP_HEAVY = 0.09;

export const FIGHTERS = [
  {
    id: 'bara',
    name: 'BARA',
    title: 'the Ember Monk',
    color: '#e8492f',
    dark: '#8f1f10',
    accent: '#ffb347',
    glow: '#ff7a3c',
    ball: '#ff8a3c',
  },
  {
    id: 'bayu',
    name: 'BAYU',
    title: 'the Storm Blade',
    color: '#2f9de8',
    dark: '#144a75',
    accent: '#8fe3ff',
    glow: '#5cc8ff',
    ball: '#7fd4ff',
  },
];

export const PALETTE = {
  backdrop: '#0d0a14',
  skyTop: '#2a1740',
  skyMid: '#7a2d3f',
  skyLow: '#e8734a',
  sun: '#ffd27a',
  mountainFar: '#4a2a52',
  mountainNear: '#33203e',
  floor: '#241a2e',
  floorLine: '#3a2a4a',
  panel: 'rgba(12, 8, 20, 0.82)',
  text: '#f5efe4',
  muted: '#b8a8c8',
  gold: '#ffd27a',
  hpFull: '#7ddc5a',
  hpLow: '#e8492f',
  meter: '#ffb347',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
