// A small seeded random number generator (xorshift32): the same seed gives
// the same match, which is what makes the screenshot scenes repeatable.

export function makeRng(seed) {
  let state = (seed | 0) || 0x9e3779b9;
  return function rng() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) / 4294967296);
  };
}

/** An integer in [0, max) from a rng function. */
export function rngInt(rng, max) {
  return Math.floor(rng() * max);
}

/** Pick one entry of an array with a rng function. */
export function rngPick(rng, entries) {
  return entries[Math.floor(rng() * entries.length)];
}
