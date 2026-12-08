// render.js — all painted art for Senja Derby (canvas only, no images).
// The pitch, the stands, the crowd, the players, the ball, the scoreboard
// and every overlay are drawn here from the match state.

import {
  BALL_RADIUS,
  BOARDS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GOAL_DEPTH,
  GOAL_HALF,
  PITCH,
  PLAYER_RADIUS,
  TEAMS,
} from './config.js';
import { clockText, pitchCenterY, resultText } from './sim.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#3d405b', '#e5e5e5', '#ffb703', '#8ecae6'];
const crowd = [];
{
  const rng = mulberry32(777);
  // Top and bottom stands.
  for (let i = 0; i < 520; i++) {
    const top = rng() < 0.5;
    crowd.push({
      x: 40 + rng() * (CANVAS_WIDTH - 80),
      y: top ? 10 + rng() * 76 : CANVAS_HEIGHT - 86 + rng() * 76,
      c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
      ph: rng() * Math.PI * 2,
      s: 3 + rng() * 2.5,
    });
  }
  // Left and right stands.
  for (let i = 0; i < 130; i++) {
    const left = rng() < 0.5;
    crowd.push({
      x: left ? 10 + rng() * 66 : CANVAS_WIDTH - 76 + rng() * 66,
      y: 110 + rng() * (CANVAS_HEIGHT - 220),
      c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
      ph: rng() * Math.PI * 2,
      s: 3 + rng() * 2.5,
    });
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, state, time) {
  ctx.fillStyle = '#14261a';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const excite = state.crowdExcite;
  for (const d of crowd) {
    const bob = Math.sin(time * 2 + d.ph) * 1.2 + (excite > 0 ? Math.abs(Math.sin(time * 9 + d.ph)) * 4 * excite : 0);
    ctx.fillStyle = d.c;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(d.x, d.y + bob, d.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBoards(ctx) {
  const boards = BOARDS;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Top and bottom boards along the pitch.
  for (let i = 0; i < boards.length; i++) {
    const w = PITCH.w / boards.length;
    for (const [y, flip] of [[PITCH.y - 14, false], [PITCH.y + PITCH.h + 14, true]]) {
      const x = PITCH.x + w * i + w / 2;
      ctx.fillStyle = i % 2 === 0 ? '#f5f0e6' : '#ffd166';
      rr(ctx, PITCH.x + w * i + 3, y - 10, w - 6, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#14261a';
      ctx.fillText(boards[i], x, y + (flip ? 1 : 0));
    }
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.x + (PITCH.w / 10) * i, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, pitchCenterY(), 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, pitchCenterY(), 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 92, 150, PITCH.h - 184);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), pitchCenterY() - 104, 62, 208);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, pitchCenterY(), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs (quarter-circles inside the pitch).
  const cornerAngles = [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2, 0],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, (Math.PI * 3) / 2],
  ];
  for (const [cx, cy, a0, a1] of cornerAngles) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = pitchCenterY();
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL_DEPTH), cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const gx = x0 + dir * ((GOAL_DEPTH / 4) * i);
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL_HALF);
      ctx.lineTo(gx, cy + GOAL_HALF);
      ctx.stroke();
    }
    for (let i = 0; i <= 6; i++) {
      const gy = cy - GOAL_HALF + ((GOAL_HALF * 2) / 6) * i;
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x0 + dir * GOAL_DEPTH), gy);
      ctx.lineTo(Math.max(x0, x0 + dir * GOAL_DEPTH), gy);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x0 - 3, cy - GOAL_HALF - 3, 6, 6);
    ctx.fillRect(x0 - 3, cy + GOAL_HALF - 3, 6, 6);
    ctx.fillRect(x0 - 2, cy - GOAL_HALF, 4, GOAL_HALF * 2);
  }
}

function drawPlayer(ctx, p, state, time) {
  const team = TEAMS[p.team];
  const isControlled =
    state.phase === 'playing' && p.team === 'home' && p.slot === state.controlledSlot;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + PLAYER_RADIUS - 3, PLAYER_RADIUS * 0.95, PLAYER_RADIUS * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled ring.
  if (isControlled) {
    const pulse = 1 + Math.sin(time * 6) * 0.08;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (PLAYER_RADIUS + 7) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    // Little marker above.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 24);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 24);
    ctx.closePath();
    ctx.fill();
  }
  // Body: jersey circle with darker trim.
  ctx.fillStyle = p.role === 'gk' ? '#ffd60a' : team.jersey;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.role === 'gk' ? '#b89b00' : team.jerseyDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Head (skin tone by slot, deterministic).
  const skin = team.skin[p.slot % team.skin.length];
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 8);
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Trail.
  if (Math.hypot(b.vx, b.vy) > 120) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.06, b.y - b.vy * 0.06);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + BALL_RADIUS - 2, BALL_RADIUS * 0.9, BALL_RADIUS * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 5.5, b.y + Math.sin(a) * 5.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, state) {
  const w = 560;
  const h = 52;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(10,20,14,0.88)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.jersey;
  ctx.fillText('SENJA', x + 132, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.jersey;
  ctx.fillText('LANGIT', x + w - 208, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.scoreHome}  -  ${state.scoreAway}`, x + w / 2 - 20, y + h / 2 - 1);
  // Clock inside the bar, at its right end.
  const clock = state.phase === 'fulltime' ? 'FT' : clockText(state.timeLeft);
  ctx.fillStyle = state.timeLeft <= 15 && state.phase === 'playing' ? '#ff8080' : '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(clock, x + w - 44, y + h / 2);
}

function drawHint(ctx, text) {
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(10,20,14,0.75)';
  rr(ctx, (CANVAS_WIDTH - w) / 2, CANVAS_HEIGHT - 34, w, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#e8f0e4';
  ctx.fillText(text, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 20);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,18,12,0.88)';
  rr(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function renderGame(ctx, state, time) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawStands(ctx, state, time);
  drawBoards(ctx);
  drawPitch(ctx);
  drawGoals(ctx);

  // Players, sorted so the ball is drawn after the lower players.
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, state, time);
  drawBall(ctx, state);
  drawParticles(ctx, state);
  drawScoreboard(ctx, state);

  if (state.phase === 'title') {
    ctx.fillStyle = 'rgba(6,14,10,0.62)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    panel(ctx, 290, 150, 700, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('SENJA DERBY', CANVAS_WIDTH / 2, 232);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Merah Senja  vs  Biru Langit', CANVAS_WIDTH / 2, 282);
    ctx.fillStyle = '#cfe3c8';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Laga 2 menit di bawah lampu stadion. Cetak gol lebih banyak', CANVAS_WIDTH / 2, 326);
    ctx.fillText('dari Biru Langit sebelum peluit panjang berbunyi.', CANVAS_WIDTH / 2, 352);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('Tekan ENTER untuk kick-off', CANVAS_WIDTH / 2, 408);
    ctx.fillStyle = '#cfe3c8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Gerak: WASD / panah      Tembak: Spasi      Umpan: X      Sprint: Shift', CANVAS_WIDTH / 2, 458);
    ctx.fillText('Jeda: P      Suara: M      Ulang: R', CANVAS_WIDTH / 2, 486);
  } else if (state.phase === 'goal') {
    const team = TEAMS[state.lastGoal];
    const pop = 1 + Math.max(0, state.goalBanner - 2.2) * 0.25;
    ctx.save();
    ctx.translate(CANVAS_WIDTH / 2, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.fillStyle = team.jersey;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText('GOOOL!', 0, 0);
    ctx.fillText('GOOOL!', 0, 0);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${team.name} mencetak gol!   ${state.scoreHome} - ${state.scoreAway}`, CANVAS_WIDTH / 2, 356);
  } else if (state.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(6,14,10,0.6)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    panel(ctx, 330, 140, 620, 420);
    ctx.textAlign = 'center';
    const result = resultText(state);
    ctx.fillStyle = result === 'MENANG' ? '#ffd166' : result === 'KALAH' ? '#e5484d' : '#ffffff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText(result === 'MENANG' ? 'MENANG!' : result === 'KALAH' ? 'KALAH' : 'SERI', CANVAS_WIDTH / 2, 218);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(`Merah Senja  ${state.scoreHome} - ${state.scoreAway}  Biru Langit`, CANVAS_WIDTH / 2, 284);
    ctx.fillStyle = '#cfe3c8';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(
      `Tembakan: ${state.shotsHome} - ${state.shotsAway}      Umpan: ${state.passesHome} - ${state.passesAway}`,
      CANVAS_WIDTH / 2,
      340,
    );
    ctx.fillText(
      result === 'MENANG'
        ? 'Kemenangan derby di bawah lampu senja. Para suporter bersorak!'
        : result === 'KALAH'
          ? 'Biru Langit menang kali ini. Balas dendam di laga berikutnya.'
          : 'Tidak ada yang kalah malam ini — derby berakhir imbang.',
      CANVAS_WIDTH / 2,
      382,
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('Tekan R untuk main lagi', CANVAS_WIDTH / 2, 448);
    ctx.fillStyle = '#cfe3c8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Skor akhir tersimpan di papan skor di atas.', CANVAS_WIDTH / 2, 500);
  } else if (state.phase === 'playing') {
    if (state.paused) {
      ctx.fillStyle = 'rgba(6,14,10,0.55)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText('JEDA', CANVAS_WIDTH / 2, 330);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Tekan P untuk melanjutkan', CANVAS_WIDTH / 2, 378);
    } else {
      drawHint(ctx, 'WASD / panah: gerak    Spasi: tembak    X: umpan    Shift: sprint    P: jeda');
    }
  }
}
