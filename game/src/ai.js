// ai.js — decisions for one team in Senja Derby.
// Pure functions over the match state: no DOM, no canvas.
// decideTeam(state, team, driver) returns, per slot, {tx, ty, shoot, pass, sprint}.
// driver is 'human' for the player's team (the human steers the controlled
// player; the AI only places the other four) or null for full AI control.

import {
  BALL_RADIUS,
  FORMATION,
  GOAL_HALF,
  PITCH,
  PLAYER_RADIUS,
  TEAMS,
} from './config.js';
import { goalCenterX, pitchCenterY } from './sim.js';

function formationSpot(team, slot, ballX) {
  const f = FORMATION[slot];
  const dir = TEAMS[team].attacks;
  const fx = dir === 1 ? f.x : 1 - f.x;
  const lean = ((ballX - (PITCH.x + PITCH.w / 2)) / PITCH.w) * 0.16;
  return {
    x: PITCH.x + (fx + lean) * PITCH.w,
    y: PITCH.y + f.y * PITCH.h,
  };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function decideTeam(state, team, driver) {
  const ball = state.ball;
  const mine = state.players.filter((p) => p.team === team);
  const theirs = state.players.filter((p) => p.team !== team);
  const plan = {};

  // Who on each side is closest to the ball?
  const myNearest = mine
    .filter((p) => p.role !== 'gk')
    .reduce((a, b) => (dist(a, ball) < dist(b, ball) ? a : b));
  const theirNearest = theirs
    .filter((p) => p.role !== 'gk')
    .reduce((a, b) => (dist(a, ball) < dist(b, ball) ? a : b));
  const iHaveIt =
    dist(myNearest, ball) < PLAYER_RADIUS + BALL_RADIUS + 16 &&
    dist(myNearest, ball) <= dist(theirNearest, ball) + 10;

  const attackGoalX = goalCenterX(team);
  const ownGoalX = goalCenterX(team === 'home' ? 'away' : 'home');
  const cy = pitchCenterY();

  for (const p of mine) {
    if (driver === 'human' && p.slot === state.controlledSlot) {
      plan[p.slot] = null; // the human steers this one
      continue;
    }
    if (p.role === 'gk') {
      // Guard the line: track the ball's height, rush out only for a loose
      // ball — never charge into the ball carrier's feet.
      const ballClose = Math.abs(ball.x - ownGoalX) < 170 && Math.abs(ball.y - cy) < 150;
      const nearestOutfielder = Math.min(
        ...state.players.filter((q) => q.role !== 'gk').map((q) => dist(q, ball)),
      );
      const ballLoose = nearestOutfielder > 42;
      const gx = ownGoalX + TEAMS[team].attacks * 26; // a step inside the pitch
      if (ballClose && ballLoose) {
        plan[p.slot] = { tx: ball.x, ty: ball.y, shoot: false, pass: false, sprint: true };
      } else {
        const ty = cy + (ball.y - cy) * 0.18;
        plan[p.slot] = { tx: gx, ty, shoot: false, pass: false, sprint: false };
      }
      continue;
    }

    const home = formationSpot(team, p.slot, ball.x);
    const dBall = dist(p, ball);

    if (iHaveIt && p === myNearest) {
      // I have the ball: dribble upfield, shoot when close, pass if crowded.
      const goalDist = Math.hypot(attackGoalX - ball.x, cy - ball.y);
      const nearestFoe = Math.min(...theirs.map((t) => dist(t, ball)));
      // Shoot only with a lane: a defender on top of the ball smothers it.
      const hasLane = nearestFoe > 40 || goalDist < 200;
      if (goalDist < 380 && hasLane && p.shootCd <= 0) {
        plan[p.slot] = { tx: attackGoalX, ty: cy, shoot: true, pass: false, sprint: false };
      } else if (nearestFoe < 46 && p.passCd <= 0) {
        plan[p.slot] = { tx: attackGoalX, ty: cy, shoot: false, pass: true, sprint: false };
      } else {
        // Dribble toward goal, veering away from the nearest opponent.
        const foe = theirs.reduce((a, b) => (dist(a, ball) < dist(b, ball) ? a : b));
        let ty = ball.y + (ball.y < cy ? -70 : 70) * 0.3;
        if (Math.abs(foe.y - ball.y) < 60) ty = ball.y + (foe.y > ball.y ? -90 : 90);
        plan[p.slot] = { tx: attackGoalX, ty, shoot: false, pass: false, sprint: goalDist > 380 };
      }
    } else if (iHaveIt) {
      // Support: push upfield into space, stay goal-side of the ball.
      const dir = TEAMS[team].attacks;
      plan[p.slot] = {
        tx: Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40, home.x + dir * 70)),
        ty: home.y,
        shoot: false, pass: false, sprint: false,
      };
    } else if (p === myNearest) {
      // Press the ball carrier.
      plan[p.slot] = { tx: ball.x, ty: ball.y, shoot: false, pass: false, sprint: dBall > 90 };
    } else {
      // Hold shape between the ball and our own goal.
      const dir = TEAMS[team].attacks;
      plan[p.slot] = {
        tx: Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40, home.x - dir * 40)),
        ty: home.y + (ball.y - cy) * 0.25,
        shoot: false, pass: false, sprint: false,
      };
    }
  }
  return plan;
}
