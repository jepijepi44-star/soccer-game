// main.js — boots Senja Derby, runs the loop, wires input and sound.
// Query params (for screenshots and tests):
//   ?shot=start  title screen        ?shot=play  mid-match, 1-0, ball in the box
//   ?shot=end    full-time, 3-2 win  ?autoplay=1 AI plays both sides
//   ?speed=N     clock/game speed multiplier (autoplay testing)
//   ?seed=N      match RNG seed

import { CANVAS_HEIGHT, CANVAS_WIDTH, GOAL_HALF, PITCH } from './config.js';
import { clockText, createMatch, pitchCenterY, resultText, stepMatch } from './sim.js';
import { attachInput, clearEdges, createInput } from './input.js';
import { renderGame } from './render.js';
import {
  isMuted,
  playClick,
  playFullTime,
  playGoal,
  playKick,
  playWhistle,
  toggleMute,
  unlockAudio,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const errorEl = document.getElementById('errors');
const params = new URLSearchParams(window.location.search);
const speed = Math.max(1, Math.min(16, Number(params.get('speed')) || 1));
const autoplay = params.get('autoplay') === '1';
const seed = Number(params.get('seed')) || 20261208;

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

let state = createMatch(seed);
const input = createInput();
input.autoHome = autoplay;
input.autoAway = autoplay;

let lastTime = performance.now();
let lastPhase = state.phase;
let lastScore = 0;
let lastBallSpeed = 0;

window.addEventListener('error', (e) => {
  if (errorEl) errorEl.textContent = `ERROR: ${e.message}`;
});

function startMatch() {
  if (state.frozen) {
    // A frozen screenshot scene unfreezes into live play.
    state.frozen = false;
    unlockAudio();
    playClick();
    return;
  }
  if (state.phase === 'title') {
    state.phase = 'playing';
    unlockAudio();
    playWhistle(1);
    playClick();
  }
}

function restartMatch() {
  const keepSeed = state.seed + 1;
  state = createMatch(keepSeed);
  input.autoHome = autoplay;
  input.autoAway = autoplay;
  lastPhase = state.phase;
  lastScore = 0;
  if (autoplay) state.phase = 'playing';
}

attachInput(input, (action) => {
  unlockAudio();
  if (action === 'start') startMatch();
  if (action === 'restart') restartMatch();
  if (action === 'pause' && (state.phase === 'playing' || state.paused)) {
    state.paused = !state.paused;
    playClick();
  }
  if (action === 'mute') toggleMute();
});
canvas.addEventListener('pointerdown', () => {
  unlockAudio();
  startMatch();
});

function applyShotPreset() {
  const shot = params.get('shot');
  if (!shot) return;
  if (shot === 'start') {
    state.phase = 'title';
  } else if (shot === 'play') {
    state.phase = 'playing';
    // Frozen tableau for the screenshot: the scene holds exactly as
    // composed until the player presses Enter / clicks to play on.
    state.frozen = true;
    state.elapsed = 67;
    state.timeLeft = 53;
    state.scoreHome = 1;
    state.scoreAway = 0;
    state.shotsHome = 4;
    state.shotsAway = 2;
    state.passesHome = 9;
    state.passesAway = 7;
    // Ball at the edge of the away box, striker closing in, keeper set.
    state.ball.x = PITCH.x + PITCH.w - 210;
    state.ball.y = pitchCenterY() - 40;
    state.ball.vx = 120;
    state.ball.vy = 30;
    const striker = state.players.find((p) => p.team === 'home' && p.slot === 4);
    striker.x = state.ball.x - 70;
    striker.y = state.ball.y + 26;
    const winger = state.players.find((p) => p.team === 'home' && p.slot === 3);
    winger.x = state.ball.x - 150;
    winger.y = state.ball.y - 90;
    const defender = state.players.find((p) => p.team === 'away' && p.slot === 1);
    defender.x = state.ball.x + 60;
    defender.y = state.ball.y - 50;
    const keeper = state.players.find((p) => p.team === 'away' && p.slot === 0);
    keeper.x = PITCH.x + PITCH.w - 30;
    keeper.y = pitchCenterY() - 20;
  } else if (shot === 'end') {
    state.phase = 'fulltime';
    state.timeLeft = 0;
    state.elapsed = 120;
    state.scoreHome = 3;
    state.scoreAway = 2;
    state.shotsHome = 11;
    state.shotsAway = 8;
    state.passesHome = 24;
    state.passesAway = 19;
  }
}

applyShotPreset();
if (autoplay) state.phase = 'playing';

function syncStatus() {
  const phase = state.paused ? 'paused' : state.phase;
  statusEl.textContent =
    `phase=${phase} score=${state.scoreHome}-${state.scoreAway} ` +
    `clock=${clockText(state.timeLeft)} result=${state.phase === 'fulltime' ? resultText(state) : '-'} ` +
    `shots=${state.shotsHome}-${state.shotsAway} passes=${state.passesHome}-${state.passesAway}`;
}

function frame(now) {
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const dt = rawDt * speed;

  // Sound hooks on state changes.
  const scoreNow = state.scoreHome + state.scoreAway;
  if (scoreNow > lastScore) playGoal();
  lastScore = scoreNow;
  if (state.phase === 'fulltime' && lastPhase !== 'fulltime') playFullTime();
  if (state.phase === 'playing' && lastPhase === 'title') playWhistle(1);
  lastPhase = state.phase;

  // A hard kick sound when the ball suddenly accelerates (shot / clearance).
  const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
  if (ballSpeed - lastBallSpeed > 240) playKick(ballSpeed > 480);
  lastBallSpeed = ballSpeed;

  // Substep so slow frames (or a speed multiplier) never let the ball
  // tunnel through a keeper: no step is longer than 1/60s of game time.
  if (!state.frozen) {
    let acc = dt;
    while (acc > 0) {
      const h = Math.min(1 / 60, acc);
      stepMatch(state, input, h);
      acc -= h;
    }
  }
  clearEdges(input);
  renderGame(ctx, state, now / 1000);
  syncStatus();
  requestAnimationFrame(frame);
}

// Debug / test handle: lets a headless run read the live match state.
window.__soccer = {
  get state() {
    return state;
  },
  start: startMatch,
  restart: restartMatch,
};

syncStatus();
requestAnimationFrame(frame);
