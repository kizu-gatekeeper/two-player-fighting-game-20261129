// Boot and the one loop: inputs are read every frame, the match advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and
// the painter draws what is there. The game moves between four screens:
// title, fight, paused and match over.
//
// ?seed=N fixes the bots' dice. ?shot=title|fight|ko|result (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './tune.js';
import { makeRng } from './rng.js';
import { EV_BLOCKED, EV_HIT, EV_KO, EV_MATCH, EV_ROUND, makeMatch, startMatch, stepMatch } from './match.js';
import { ACTION_CONFIRM, ACTION_CPU, ACTION_MUTE, ACTION_PAUSE, createControls } from './controls.js';
import { SCREEN_FIGHT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_TITLE, createPainter } from './paint.js';
import { makeSound } from './sound.js';
import { botInput, makeBrain } from './bot.js';
import { stageScene } from './stage.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = makeMatch();
const painter = createPainter(canvas);
const sound = makeSound();
const rng = makeRng(seed);

function runShot(name) {
  const scene = stageScene(name, match, seed);
  let painted = 0;
  function paint() {
    painter.draw(match, scene.screen, { time: match.time + 1, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const controls = createControls();
  const brains = [makeBrain(), makeBrain()];
  let screen = SCREEN_TITLE;
  let mode = 'versus';
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function beginFight(nextMode) {
    mode = nextMode;
    brains[0] = makeBrain();
    brains[1] = makeBrain();
    startMatch(match, mode);
    accumulator = 0;
    screen = SCREEN_FIGHT;
    sound.unlock();
    sound.bell();
    announce(mode === 'cpu' ? 'Fight! You are Bara, against Bayu the CPU.' : 'Fight! Player 1 is Bara, player 2 is Bayu.');
  }

  function handleActions() {
    const actions = controls.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CPU && screen === SCREEN_TITLE) {
      sound.ui();
      beginFight('cpu');
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) {
      sound.ui();
      beginFight('versus');
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) {
      sound.ui();
      beginFight(mode);
    } else if (actions & ACTION_PAUSE && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_FIGHT;
      announce('Fight!');
    }
  }

  function playSounds(events) {
    if (events & EV_KO) sound.ko();
    else if (events & EV_HIT) sound.jab();
    else if (events & EV_BLOCKED) sound.block();
    if (events & EV_ROUND) sound.bell();
    if (events & EV_MATCH) sound.ko();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_FIGHT) {
      while (accumulator >= STEP) {
        const pads = controls.takePads();
        const inputA = pads[0];
        const inputB = mode === 'cpu'
          ? botInput(match.fighters[1], match.fighters[0], brains[1], rng, STEP)
          : pads[1];
        const events = stepMatch(match, inputA, inputB, STEP);
        playSounds(events);
        if (events & EV_MATCH) {
          screen = SCREEN_OVER;
          announce(`${match.winner.def.name} wins the match. Press Space for a rematch.`);
        }
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    painter.draw(match, screen, { time: now / 1000, muted: sound.isMuted() });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Space for two players, C to fight the CPU.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
