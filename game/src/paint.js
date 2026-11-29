// Drawing only: the match state and the current screen in, pixels out.
// The 1280x720 arena is scaled to fit the window and centred. Fighters are
// drawn from simple shapes — gi, belt, headband, fists — in each fighter's
// own colours, posed by what the match says they are doing.

import { ARENA, FONT, MAX_HP, MAX_METER, PALETTE } from './tune.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './match.js';
import { POSE_ATTACK, POSE_BLOCK, POSE_DOWN, POSE_HURT, POSE_JUMP, POSE_WALK, POSE_WIN } from './fighter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / ARENA.width, height / ARENA.height);
    view.x = (width - ARENA.width * view.scale) / 2;
    view.y = (height - ARENA.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function bar(x, y, width, height, ratio, fill, back) {
    ctx.fillStyle = back;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, width * clamp01(ratio), height);
  }

  function drawSky(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, ARENA.floorY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, ARENA.width, ARENA.floorY);
    // Low sun with a warm halo.
    const sunX = 640;
    const sunY = 430;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
    halo.addColorStop(0, 'rgba(255, 210, 122, 0.85)');
    halo.addColorStop(1, 'rgba(255, 210, 122, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 190, sunY - 190, 380, 380);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
    ctx.fill();
    // Two mountain ridges.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(180, 420);
    ctx.lineTo(360, 540);
    ctx.lineTo(560, 400);
    ctx.lineTo(760, 545);
    ctx.lineTo(980, 415);
    ctx.lineTo(1180, 545);
    ctx.lineTo(1280, 480);
    ctx.lineTo(1280, ARENA.floorY);
    ctx.lineTo(0, ARENA.floorY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, 600);
    ctx.lineTo(140, 500);
    ctx.lineTo(320, 590);
    ctx.lineTo(520, 495);
    ctx.lineTo(720, 595);
    ctx.lineTo(940, 505);
    ctx.lineTo(1140, 590);
    ctx.lineTo(1280, 540);
    ctx.lineTo(1280, ARENA.floorY);
    ctx.lineTo(0, ARENA.floorY);
    ctx.closePath();
    ctx.fill();
    // Torches on posts at both ends, flames flickering with time.
    for (const postX of [86, 1194]) {
      ctx.fillStyle = '#1c1426';
      ctx.fillRect(postX - 5, 470, 10, 148);
      const flick = 1 + 0.16 * Math.sin(time * 9 + postX);
      const flame = ctx.createRadialGradient(postX, 452, 2, postX, 452, 34 * flick);
      flame.addColorStop(0, '#ffe9a8');
      flame.addColorStop(0.5, '#ff8a3c');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.arc(postX, 452, 34 * flick, 0, Math.PI * 2);
      ctx.fill();
    }
    void time;
  }

  function drawFloor() {
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(0, ARENA.floorY, ARENA.width, ARENA.height - ARENA.floorY);
    ctx.fillStyle = PALETTE.floorLine;
    ctx.fillRect(0, ARENA.floorY, ARENA.width, 4);
    ctx.fillStyle = 'rgba(255, 210, 122, 0.14)';
    ctx.fillRect(0, ARENA.floorY + 4, ARENA.width, 2);
    // Wood planks.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 80; x < ARENA.width; x += 160) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.floorY + 6);
      ctx.lineTo(x, ARENA.height);
      ctx.stroke();
    }
    // Centre circle of the duelling ring.
    ctx.strokeStyle = 'rgba(255, 210, 122, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(640, ARENA.floorY + 52, 300, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  function limb(fromX, fromY, toX, toY, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
  }

  function drawFighter(fighter, time) {
    const def = fighter.def;
    const feetX = fighter.x + fighter.width / 2;
    const feetY = ARENA.floorY + fighter.y;
    ctx.save();
    ctx.translate(feetX, feetY);
    ctx.scale(fighter.facing, 1);
    const bob = fighter.pose === 'idle' ? Math.sin(time * 2.4 + fighter.x) * 2 : 0;
    const hipY = -58 + bob * 0.3;
    const shoulderY = -112 + bob;

    if (fighter.pose === POSE_DOWN) {
      // Lying flat, head toward the side it fell from.
      ctx.rotate(0.06);
      ctx.fillStyle = def.dark;
      ctx.fillRect(-62, -22, 124, 22);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(58, -12, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.accent;
      ctx.fillRect(40, -26, 22, 5);
      ctx.restore();
      return;
    }

    const crouch = fighter.pose === POSE_BLOCK ? 10 : 0;
    const lean = fighter.pose === POSE_HURT ? -12 : fighter.pose === POSE_WIN ? 6 : 0;
    const topY = shoulderY + crouch;
    // Legs.
    const step = fighter.pose === POSE_WALK ? Math.sin(fighter.walkPhase) * 14 : 0;
    const frontFoot = fighter.pose === POSE_JUMP ? 16 : 26 + step;
    const backFoot = fighter.pose === POSE_JUMP ? -14 : -22 - step;
    limb(-6, hipY, frontFoot, -2, 13, def.dark);
    limb(6, hipY, backFoot, -2, 13, def.dark);
    // Torso (gi) and belt.
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(-24, hipY + 4);
    ctx.lineTo(-20, topY + 6);
    ctx.lineTo(20, topY + 6);
    ctx.lineTo(24, hipY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-25, hipY - 2, 50, 9);
    // Head with headband.
    const headX = lean;
    const headY = topY - 26;
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(headX, headY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(headX, headY - 4, 17, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(headX - 17, headY - 10, 34, 6);
    // Headband tails fluttering behind.
    const flutter = Math.sin(time * 6 + fighter.x * 0.05) * 5;
    limb(headX - 15, headY - 7, headX - 34, headY - 2 + flutter, 4, def.accent);
    limb(headX - 15, headY - 4, headX - 30, headY + 10 + flutter, 4, def.color);
    // Eyes.
    ctx.fillStyle = '#1c1426';
    ctx.fillRect(headX + 6, headY - 3, 4, 5);
    // Arms by pose.
    const guardY = topY + 26;
    if (fighter.pose === POSE_ATTACK && fighter.attack === 'jab') {
      limb(10, guardY, 58, guardY - 4, 11, def.color);
      ctx.fillStyle = '#f2c89b';
      ctx.beginPath();
      ctx.arc(60, guardY - 4, 9, 0, Math.PI * 2);
      ctx.fill();
      limb(-8, guardY, -2, guardY + 14, 11, def.dark);
    } else if (fighter.pose === POSE_ATTACK && fighter.attack === 'kick') {
      limb(-6, hipY, 62, -34, 13, def.dark);
      ctx.fillStyle = '#f2c89b';
      ctx.beginPath();
      ctx.arc(64, -34, 9, 0, Math.PI * 2);
      ctx.fill();
      limb(10, guardY, 22, guardY + 12, 11, def.color);
      limb(-8, guardY, -4, guardY + 16, 11, def.dark);
    } else if (fighter.pose === POSE_ATTACK && fighter.attack === 'ember') {
      const glow = ctx.createRadialGradient(40, guardY, 2, 40, guardY, 30);
      glow.addColorStop(0, def.ball);
      glow.addColorStop(1, 'rgba(255, 138, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(40, guardY, 30, 0, Math.PI * 2);
      ctx.fill();
      limb(8, guardY, 38, guardY - 2, 11, def.color);
      limb(-8, guardY, 30, guardY + 10, 11, def.dark);
    } else if (fighter.pose === POSE_BLOCK) {
      limb(8, guardY, 26, guardY - 16, 11, def.color);
      limb(-8, guardY, 24, guardY + 2, 11, def.dark);
      ctx.strokeStyle = 'rgba(143, 227, 255, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(30, guardY - 8, 22, -1.2, 1.2);
      ctx.stroke();
    } else if (fighter.pose === POSE_HURT) {
      limb(10, guardY, 26, guardY + 18, 11, def.color);
      limb(-8, guardY, -18, guardY + 20, 11, def.dark);
    } else if (fighter.pose === POSE_WIN) {
      limb(10, guardY, 26, guardY - 34, 11, def.color);
      limb(-8, guardY, -4, guardY + 14, 11, def.dark);
    } else {
      limb(10, guardY, 26, guardY + 12, 11, def.color);
      limb(-8, guardY, 22, guardY + 16, 11, def.dark);
    }
    ctx.restore();
  }

  function drawEmber(ball) {
    const glow = ctx.createRadialGradient(ball.x, ball.y, 2, ball.x, ball.y, 34);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, ball.color);
    glow.addColorStop(1, 'rgba(255, 138, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ball.color;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 15, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSparks(match) {
    for (const spark of match.sparks) {
      const ratio = spark.life / spark.max;
      ctx.strokeStyle = spark.color;
      ctx.globalAlpha = ratio;
      ctx.lineWidth = 4;
      const r = spark.size * (1.6 - ratio * 0.6);
      ctx.beginPath();
      for (let arm = 0; arm < 4; arm += 1) {
        const angle = (arm * Math.PI) / 2 + 0.5;
        ctx.moveTo(spark.x, spark.y);
        ctx.lineTo(spark.x + Math.cos(angle) * r, spark.y + Math.sin(angle) * r);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawFloats(match) {
    for (const item of match.floats) {
      ctx.globalAlpha = Math.min(1, item.life / 0.4);
      text(item.text, item.x, item.y, 30, item.color, 'center', 800);
      ctx.globalAlpha = 1;
    }
  }

  function drawHud(match) {
    const [first, second] = match.fighters;
    // Health bars.
    bar(36, 26, 480, 26, first.hp / MAX_HP, first.hp <= 25 ? PALETTE.hpLow : PALETTE.hpFull, 'rgba(0,0,0,0.55)');
    bar(764, 26, 480, 26, second.hp / MAX_HP, second.hp <= 25 ? PALETTE.hpLow : PALETTE.hpFull, 'rgba(0,0,0,0.55)');
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 26, 480, 26);
    ctx.strokeRect(764, 26, 480, 26);
    text(first.def.name, 36, 78, 24, first.def.accent, 'left', 800);
    text(second.def.name, 1244, 78, 24, second.def.accent, 'right', 800);
    // Round pips.
    for (let pip = 0; pip < 2; pip += 1) {
      ctx.fillStyle = pip < first.roundsWon ? PALETTE.gold : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(56 + pip * 26, 92, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pip < second.roundsWon ? PALETTE.gold : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(1224 - pip * 26, 92, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(640, 52, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(640, 52, 34, 0, Math.PI * 2);
    ctx.stroke();
    text(String(Math.ceil(match.timer)), 640, 62, 30, match.timer <= 10 ? '#ff6b5e' : PALETTE.text, 'center', 800);
    // Meter bars, bottom corners.
    bar(36, 676, 320, 12, first.meter / MAX_METER, PALETTE.meter, 'rgba(0,0,0,0.55)');
    bar(924, 676, 320, 12, second.meter / MAX_METER, PALETTE.meter, 'rgba(0,0,0,0.55)');
    text('EMBER', 36, 668, 15, PALETTE.muted, 'left', 700);
    text('EMBER', 1244, 668, 15, PALETTE.muted, 'right', 700);
    if (first.meter >= 50) text('READY — H', 360, 692, 15, PALETTE.gold, 'left', 800);
    if (second.meter >= 50) text('READY — /', 920, 692, 15, PALETTE.gold, 'right', 800);
  }

  function drawBanner(match) {
    let label = null;
    if (match.phase === PHASE_INTRO) {
      label = match.banner;
    } else if (match.phase === PHASE_FIGHT && match.phaseTime < 0.8) {
      label = 'FIGHT!';
    } else if (match.phase === PHASE_ROUND_END) {
      label = match.banner;
    } else if (match.phase === PHASE_MATCH_END) {
      label = match.banner;
    }
    if (label === null) return;
    const pop = Math.min(1, match.phaseTime / 0.18);
    const size = (label === 'FIGHT!' || label === 'K.O.!' ? 110 : 84) * (0.7 + 0.3 * pop);
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    text(label, 640, 330, Math.round(size), label === 'K.O.!' ? '#ff5340' : PALETTE.text, 'center', 900);
    ctx.restore();
    if (match.phase === PHASE_MATCH_END && match.winner !== null) {
      text(
        `${match.winner.def.name} takes the match ${match.winner.roundsWon} — ${match.fighters[1 - match.fighters.indexOf(match.winner)].roundsWon}`,
        640, 392, 28, PALETTE.gold, 'center', 700,
      );
    }
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (ARENA.width - width) / 2;
    const y = (ARENA.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    text(title, 640, y + 72, 52, PALETTE.text, 'center', 900);
    lines.forEach((line, index) => {
      text(line, 640, y + 118 + index * 34, 22, PALETTE.muted, 'center');
    });
    text(prompt, 640, y + height - 34, 22, PALETTE.gold, 'center', 700);
  }

  function drawTitle(match, time) {
    const [first, second] = match.fighters;
    text('EMBER CLASH', 640, 168, 92, PALETTE.text, 'center', 900);
    text('a two-player duel at sunset  ·  first to 2 rounds', 640, 208, 24, PALETTE.gold, 'center', 700);
    // Fighter cards.
    for (const [index, fighter] of match.fighters.entries()) {
      const cardX = index === 0 ? 210 : 830;
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(cardX, 260, 240, 150);
      ctx.strokeStyle = fighter.def.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(cardX, 260, 240, 150);
      text(`P${index + 1} — ${fighter.def.name}`, cardX + 120, 306, 30, fighter.def.accent, 'center', 800);
      text(fighter.def.title, cardX + 120, 338, 19, PALETTE.muted, 'center');
      text(index === 0 ? 'A D move · W jump' : '← → move · ↑ jump', cardX + 120, 372, 17, PALETTE.text, 'center');
      text(index === 0 ? 'F jab · G kick · H ember' : ', jab · . kick · / ember', cardX + 120, 396, 17, PALETTE.text, 'center');
    }
    text('SPACE — two players on one keyboard', 640, 470, 24, PALETTE.text, 'center', 700);
    text('C — fight the CPU   ·   P — pause   ·   M — mute', 640, 504, 22, PALETTE.muted, 'center');
    text('S / ↓ to guard — a guarded hit only chips 1 HP', 640, 538, 20, PALETTE.muted, 'center');
    void first;
    void second;
    void time;
  }

  function draw(match, screen, ui) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = match.shake > 0 ? Math.sin(match.time * 71) * match.shake : 0;
    const shakeY = match.shake > 0 ? Math.cos(match.time * 83) * match.shake * 0.6 : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky(ui.time);
    drawFloor();
    for (const fighter of match.fighters) drawFighter(fighter, ui.time);
    for (const ball of match.projectiles) drawEmber(ball);
    drawSparks(match);
    drawFloats(match);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(13, 10, 20, 0.45)';
      ctx.fillRect(0, 0, ARENA.width, ARENA.height);
      drawTitle(match, ui.time);
      return;
    }
    drawHud(match);
    if (screen !== SCREEN_OVER) drawBanner(match);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The embers wait for you.'], 'P — resume');
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(13, 10, 20, 0.45)';
      ctx.fillRect(0, 0, ARENA.width, ARENA.height);
      const winner = match.winner;
      if (winner !== null) {
        drawPanel(
          `${winner.def.name} WINS`,
          [`${winner.def.title} takes the match.`, `${winner.roundsWon} rounds to ${match.fighters[1 - match.fighters.indexOf(winner)].roundsWon}.`],
          'SPACE — rematch    ·    T — title screen',
        );
      }
    }
    if (ui.muted) text('MUTED', 1244, 640, 16, PALETTE.muted, 'right', 700);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
