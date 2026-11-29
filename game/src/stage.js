// The screenshot scenes behind ?shot=fight|title|ko|result. Each one plays
// the real rules forward from a fresh match, steered by the bot on both
// sides, so the frame is what a short match really looks like and the same
// seed always gives the same frame.

import { STEP } from './tune.js';
import { makeRng } from './rng.js';
import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END, makeMatch, startMatch, stepMatch } from './match.js';
import { botInput, makeBrain } from './bot.js';
import { SCREEN_FIGHT, SCREEN_OVER, SCREEN_TITLE } from './paint.js';

const FIGHT_SECONDS = 9;
const MAX_SIM_SECONDS = 420;

/** Step both bots for `seconds` (or until `stop` says to stop). Returns steps run. */
function spar(match, brains, rng, seconds, stop) {
  const limit = Math.floor(seconds / STEP);
  for (let step = 0; step < limit; step += 1) {
    const [first, second] = match.fighters;
    const inA = botInput(first, second, brains[0], rng, STEP);
    const inB = botInput(second, first, brains[1], rng, STEP);
    stepMatch(match, inA, inB, STEP);
    if (stop !== undefined && stop(match)) return step + 1;
  }
  return limit;
}

/**
 * Set `match` to the named scene and return the screen to draw over it.
 * Unknown names stage the title.
 */
export function stageScene(name, match, seed) {
  const rng = makeRng(seed);
  const brains = [makeBrain(), makeBrain()];
  startMatch(match, 'cpu');
  if (name === 'title') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'fight') {
    spar(match, brains, rng, FIGHT_SECONDS);
    return { screen: SCREEN_FIGHT };
  }
  if (name === 'ko') {
    spar(match, brains, rng, MAX_SIM_SECONDS, (m) => m.phase === PHASE_ROUND_END
      && (m.fighters[0].hp <= 0 || m.fighters[1].hp <= 0));
    return { screen: SCREEN_FIGHT };
  }
  if (name === 'result') {
    spar(match, brains, rng, MAX_SIM_SECONDS, (m) => m.phase === PHASE_MATCH_END);
    return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_TITLE };
}
