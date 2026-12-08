// sim.js — the pure match simulation for Senja Derby.
// No DOM, no canvas, no audio: Node can import this file and play a whole
// match headlessly, which is how the entry is tested end to end.

import {
  AI_SPEED,
  BALL_RADIUS,
  FORMATION,
  GK_SPEED,
  GOAL_BANNER_SECONDS,
  GOAL_HALF,
  MATCH_SECONDS,
  PITCH,
  PLAYER_NUMBERS,
  PLAYER_RADIUS,
  SPRINT_SPEED,
  TEAMS,
  WALK_SPEED,
} from './config.js';
import { decideTeam } from './ai.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePlayer(teamId, slot, x, y) {
  return {
    team: teamId,
    slot,
    role: FORMATION[slot].role,
    num: PLAYER_NUMBERS[slot],
    x,
    y,
    vx: 0,
    vy: 0,
    shootCd: 0,
    passCd: 0,
    kickCd: 0,
  };
}

function formationSpot(team, slot, ballX) {
  const f = FORMATION[slot];
  const dir = TEAMS[team].attacks; // home attacks right (+1), away attacks left (-1)
  // Formation x is measured from the team's own goal, so flip for away.
  const fx = dir === 1 ? f.x : 1 - f.x;
  // The whole shape leans toward the ball a little.
  const lean = ((ballX - (PITCH.x + PITCH.w / 2)) / PITCH.w) * 0.16;
  const x = PITCH.x + (fx + lean) * PITCH.w;
  const y = PITCH.y + f.y * PITCH.h;
  return { x, y };
}

export function createMatch(seed = 20261208) {
  const rng = mulberry32(seed);
  const players = [];
  for (const team of ['home', 'away']) {
    for (let slot = 0; slot < 5; slot++) {
      const s = formationSpot(team, slot, PITCH.x + PITCH.w / 2);
      players.push(makePlayer(team, slot, s.x, s.y));
    }
  }
  return {
    seed,
    rng,
    phase: 'title', // title | playing | goal | fulltime
    paused: false,
    timeLeft: MATCH_SECONDS,
    elapsed: 0,
    scoreHome: 0,
    scoreAway: 0,
    shotsHome: 0,
    shotsAway: 0,
    passesHome: 0,
    passesAway: 0,
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0 },
    controlledSlot: 4, // the striker starts under the player's thumb
    kickoffTeam: 'home',
    goalBanner: 0,
    lastGoal: null, // 'home' | 'away'
    goalFlash: 0,
    particles: [],
    crowdExcite: 0,
    // set by the renderer / audio layer, read by tests
    events: [],
  };
}

export function goalCenterX(team) {
  // The goal the team attacks: home attacks right, away attacks left.
  return TEAMS[team].attacks === 1 ? PITCH.x + PITCH.w : PITCH.x;
}

export function pitchCenterY() {
  return PITCH.y + PITCH.h / 2;
}

function resetKickoff(state, team) {
  for (const p of state.players) {
    const s = formationSpot(p.team, p.slot, PITCH.x + PITCH.w / 2);
    p.x = s.x;
    p.y = s.y;
    p.vx = 0;
    p.vy = 0;
  }
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = pitchCenterY();
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.kickoffTeam = team;
  state.controlledSlot = 4;
}

function burst(state, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = 60 + state.rng() * 260;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 0.7 + state.rng() * 0.7,
      max: 1.4,
      color,
      size: 3 + state.rng() * 4,
    });
  }
}

function scoreGoal(state, team) {
  if (team === 'home') state.scoreHome += 1;
  else state.scoreAway += 1;
  state.lastGoal = team;
  state.phase = 'goal';
  state.goalBanner = GOAL_BANNER_SECONDS;
  state.goalFlash = 1;
  state.crowdExcite = 1;
  const gx = goalCenterX(team);
  burst(state, gx, pitchCenterY(), TEAMS[team].jersey, 90);
  burst(state, gx, pitchCenterY(), '#ffd166', 60);
  state.events.push({ type: 'goal', team, home: state.scoreHome, away: state.scoreAway });
}

function shootBall(state, player, power) {
  // Aim at the far corner from the opposing keeper, with a little error.
  const gk = state.players.find((p) => p.team !== player.team && p.role === 'gk');
  const cy = pitchCenterY();
  const side = gk && gk.y > cy ? -1 : 1;
  const tx = goalCenterX(player.team);
  const ty = cy + side * GOAL_HALF * 0.8 + (state.rng() - 0.5) * 22;
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  state.ball.vx = Math.cos(ang) * power;
  state.ball.vy = Math.sin(ang) * power;
  // The shot leaves the foot cleanly: outfielders cannot smother it in the
  // first instants (the keeper can still save it).
  state.ball.grace = 0.35;
  player.shootCd = 0.9;
  if (player.team === 'home') state.shotsHome += 1;
  else state.shotsAway += 1;
  state.events.push({ type: 'shot', team: player.team });
}

function passBall(state, player) {
  // Find the teammate furthest upfield with a clear-ish lane.
  const mates = state.players.filter(
    (p) => p.team === player.team && p.slot !== player.slot && p.role !== 'gk',
  );
  if (!mates.length) return;
  const dir = TEAMS[player.team].attacks;
  mates.sort((a, b) => dir * (b.x - a.x));
  const target = mates[0];
  const dx = target.x - state.ball.x;
  const dy = target.y - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const power = Math.min(520, 240 + d * 0.9);
  state.ball.vx = (dx / d) * power;
  state.ball.vy = (dy / d) * power;
  player.passCd = 0.8;
  if (player.team === 'home') state.passesHome += 1;
  else state.passesAway += 1;
  state.events.push({ type: 'pass', team: player.team });
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const s = Math.min(speed, (d / dt) * 0.6);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
}

function clampToPitch(p) {
  p.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.w - PLAYER_RADIUS, p.x));
  p.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.h - PLAYER_RADIUS, p.y));
}

function nearestToBall(state, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team || p.role === 'gk') continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

export function stepMatch(state, input, dt) {
  // input: {up,down,left,right,shoot,pass,sprint, autoHome, autoAway}
  // shoot / pass are edge flags: the caller sets them for one step only.
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  state.goalFlash = Math.max(0, state.goalFlash - dt * 0.8);
  state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.25);

  if (state.phase === 'goal') {
    state.goalBanner -= dt;
    // Ball rests in the net, players celebrate by drifting to the spot.
    state.ball.vx *= 0.9;
    state.ball.vy *= 0.9;
    state.ball.x += state.ball.vx * dt;
    state.ball.y += state.ball.vy * dt;
    if (state.goalBanner <= 0) {
      resetKickoff(state, state.lastGoal === 'home' ? 'away' : 'home');
      state.phase = 'playing';
      state.events.push({ type: 'kickoff', team: state.kickoffTeam });
    }
    return;
  }
  if (state.phase !== 'playing' || state.paused) return;

  state.timeLeft -= dt;
  state.elapsed += dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.phase = 'fulltime';
    state.events.push({
      type: 'fulltime',
      home: state.scoreHome,
      away: state.scoreAway,
    });
    return;
  }

  const ball = state.ball;
  const homeNear = nearestToBall(state, 'home');
  const awayNear = nearestToBall(state, 'away');

  // The human controls the home player nearest the ball (auto-switch).
  if (!input.autoHome && homeNear.player) {
    state.controlledSlot = homeNear.player.slot;
  }

  const homePlan = decideTeam(state, 'home', input.autoHome ? null : 'human');
  const awayPlan = decideTeam(state, 'away', null);

  for (const p of state.players) {
    p.shootCd = Math.max(0, p.shootCd - dt);
    p.passCd = Math.max(0, p.passCd - dt);
    p.kickCd = Math.max(0, p.kickCd - dt);
    const plan = p.team === 'home' ? homePlan : awayPlan;
    const act = plan[p.slot];

    if (p.team === 'home' && !input.autoHome && p.slot === state.controlledSlot) {
      // Human control.
      const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      const mag = Math.hypot(ix, iy) || 1;
      const speed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
      p.vx = (ix / mag) * (ix || iy ? speed : 0);
      p.vy = (iy / mag) * (ix || iy ? speed : 0);
      const near = Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER_RADIUS + BALL_RADIUS + 14;
      if (input.shoot && near && p.shootCd <= 0) {
        shootBall(state, p, 760);
      } else if (input.pass && near && p.passCd <= 0) {
        passBall(state, p);
      }
    } else {
      // AI control (teammates, opponents, goalkeepers, or autoplay).
      if (!act) continue;
      const speed = p.role === 'gk' ? GK_SPEED : (act.sprint ? SPRINT_SPEED : AI_SPEED);
      moveToward(p, act.tx, act.ty, speed, dt);
      const near = Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER_RADIUS + BALL_RADIUS + 14;
      if (near && p.kickCd <= 0) {
        if (act.shoot && p.shootCd <= 0) {
          shootBall(state, p, 760);
          p.kickCd = 0.4;
        } else if (act.pass && p.passCd <= 0) {
          passBall(state, p);
          p.kickCd = 0.4;
        }
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p);
  }

  // Keep players from stacking on each other.
  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i];
      const b = state.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  // Ball physics: friction, then wall bounces (goal mouths stay open).
  const cy = pitchCenterY();
  ball.grace = Math.max(0, (ball.grace || 0) - dt);
  ball.vx *= Math.pow(0.35, dt); // rolling friction
  ball.vy *= Math.pow(0.35, dt);
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const inMouth = Math.abs(ball.y - cy) < GOAL_HALF;
  if (ball.x - BALL_RADIUS <= PITCH.x) {
    if (inMouth && ball.vx < 0) {
      // The ball's centre has crossed the line inside the mouth: goal.
      if (ball.x < PITCH.x - 4) scoreGoal(state, 'away');
    } else {
      ball.x = PITCH.x + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.x + BALL_RADIUS >= PITCH.x + PITCH.w) {
    if (inMouth && ball.vx > 0) {
      if (ball.x > PITCH.x + PITCH.w + 4) scoreGoal(state, 'home');
    } else {
      ball.x = PITCH.x + PITCH.w - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.y - BALL_RADIUS <= PITCH.y) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_RADIUS >= PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }

  // Player-ball contact: dribble a slow ball, deflect a fast one.
  // During a shot's grace window, outfielders cannot touch the ball.
  for (const p of state.players) {
    if ((ball.grace || 0) > 0 && p.role !== 'gk') continue;
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER_RADIUS + BALL_RADIUS;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const playerSpeed = Math.hypot(p.vx, p.vy);
      if (ballSpeed < 260) {
        // Dribble: the ball sticks to the player's feet.
        ball.x = p.x + nx * min;
        ball.y = p.y + ny * min;
        ball.vx = p.vx * 1.12 + nx * 26;
        ball.vy = p.vy * 1.12 + ny * 26;
      } else {
        // Deflect and push the ball out of the player.
        ball.x = p.x + nx * min;
        ball.y = p.y + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 1.15 * dot * nx;
          ball.vy -= 1.15 * dot * ny;
        }
        ball.vx += p.vx * 0.25;
        ball.vy += p.vy * 0.25;
      }
      if (playerSpeed > 200 && state.rng() < 0.12) {
        state.particles.push({
          x: p.x, y: p.y + PLAYER_RADIUS - 2,
          vx: (state.rng() - 0.5) * 40, vy: -20 - state.rng() * 30,
          life: 0.35, max: 0.35, color: '#d8e8c8', size: 2 + state.rng() * 2,
        });
      }
    }
  }
}

export function resultText(state) {
  if (state.scoreHome > state.scoreAway) return 'MENANG';
  if (state.scoreHome < state.scoreAway) return 'KALAH';
  return 'SERI';
}

export function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
