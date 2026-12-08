// Pocket Derby — shots.js
// The deterministic scenes behind `?shot=`: start, play, goal and end.
// Each one builds a complete match scene — pitch, goals, both teams, ball,
// scoreboard and clock — frozen in place, so a screenshot of any of them
// shows the whole game at a glance. Also home to the goal confetti, which
// the live game borrows when a real goal goes in.

import { PITCH, PITCH_CENTRE } from './config.js';
import { createBall, createPlayers, giveBallTo, nearestPlayer } from './physics.js';

const CONFETTI_COLOURS = ['#f2a71b', '#12a594', '#ffffff', '#e5484d', '#ffd94d', '#8fb8e8'];

// Throw `count` pieces of confetti across the top of the pitch.
export function burstConfetti(game, count) {
  for (let i = 0; i < count; i++) {
    game.confetti.push({
      x: PITCH.x + game.rng() * PITCH.width,
      y: PITCH.y - 20 - game.rng() * 160,
      vx: (game.rng() - 0.5) * 60,
      vy: 120 + game.rng() * 160,
      size: 6 + game.rng() * 7,
      colour: CONFETTI_COLOURS[Math.floor(game.rng() * CONFETTI_COLOURS.length)],
      rot: game.rng() * Math.PI * 2,
      vr: (game.rng() - 0.5) * 8,
    });
  }
}

// Scatter already-fallen confetti through the air: a celebration caught
// mid-flight, for the goal screenshot.
function midFlightConfetti(game, count) {
  for (let i = 0; i < count; i++) {
    game.confetti.push({
      x: PITCH.x + game.rng() * PITCH.width,
      y: PITCH.y + game.rng() * 420,
      vx: (game.rng() - 0.5) * 60,
      vy: 120 + game.rng() * 160,
      size: 6 + game.rng() * 7,
      colour: CONFETTI_COLOURS[Math.floor(game.rng() * CONFETTI_COLOURS.length)],
      rot: game.rng() * Math.PI * 2,
      vr: (game.rng() - 0.5) * 8,
    });
  }
}

function placePlayer(game, team, role, x, y) {
  const p = game.players.find((q) => q.team === team && q.role === role && !q.placed);
  if (!p) return null;
  p.x = x;
  p.y = y;
  p.placed = true;
  return p;
}

function placeAll(game, spots) {
  for (const p of game.players) p.placed = false;
  for (const [team, role, x, y] of spots) placePlayer(game, team, role, x, y);
  // Anyone not placed explicitly falls back to their formation anchor.
  for (const p of game.players) {
    if (!p.placed) {
      p.x = p.homeX;
      p.y = p.homeY;
    }
    p.vx = 0;
    p.vy = 0;
  }
}

// Kick-off shape: both teams on their marks, the ball in the middle.
function kickoffShape(game, kickingTeam) {
  game.players = createPlayers();
  game.ball = createBall();
  const forward = game.players.find((p) => p.team === kickingTeam && p.role === 'FW');
  giveBallTo(game.ball, forward);
  game.controlled = nearestPlayer(game.players, game.ball.x, game.ball.y, 0, 'GK');
  game.controlled.controlled = true;
}

// Freeze the match in a chosen scene. The render loop keeps drawing (so
// the crowd still bounces and the confetti still falls) but no play advances.
export function applyShotScene(game, shot) {
  game.shotMode = shot;
  game.frozen = true;
  game.confetti = [];
  game.crowdExcite = 0.12;
  game.charging = false;
  game.shotCharge = 0;

  if (shot === 'start') {
    game.state = 'title';
    game.score = [0, 0];
    game.elapsed = 0;
    game.half = 1;
    kickoffShape(game, 0);
    return;
  }

  if (shot === 'play') {
    // Mid-match, 1–0 to the Foxes, 34:12 on the clock: the forward has just
    // struck a shot at the right-hand goal, the ball flying through open
    // space with a visible trail — no longer lost near the centre circle.
    game.state = 'playing';
    game.score = [1, 0];
    game.elapsed = 45.6; // 45.6 real seconds = 34:12 of match time
    game.half = 1;
    game.players = createPlayers();
    game.ball = createBall();
    placeAll(game, [
      [0, 'GK', 150, 360],
      [0, 'DF', 360, 240],
      [0, 'DF', 350, 480],
      [0, 'MF', 620, 330],
      [0, 'FW', 830, 300],
      [1, 'GK', 1120, 360],
      [1, 'DF', 900, 280],
      [1, 'DF', 880, 450],
      [1, 'MF', 700, 420],
      [1, 'FW', 560, 250],
    ]);
    const midfielder = game.players.find((p) => p.team === 0 && p.role === 'MF');
    game.controlled = midfielder;
    midfielder.controlled = true;
    midfielder.fx = 1;
    midfielder.fy = -0.2;
    game.ball.owner = null;
    game.ball.x = 920;
    game.ball.y = 320;
    game.ball.z = 10;
    game.ball.vx = 650;
    game.ball.vy = -40;
    game.ball.vz = 20;
    game.ball.speed = Math.hypot(game.ball.vx, game.ball.vy);
    game.crowdExcite = 0.4;
    return;
  }

  if (shot === 'goal') {
    // The Foxes have just made it 2–0: the ball is in the net, the crowd
    // is on its feet and the confetti is falling.
    game.state = 'goal';
    game.score = [2, 0];
    game.elapsed = 78.4; // 58:48 on the clock
    game.half = 2;
    game.goalScorer = 0;
    game.goalTimer = 1.8;
    game.players = createPlayers();
    game.ball = createBall();
    placeAll(game, [
      [0, 'GK', 150, 360],
      [0, 'DF', 420, 250],
      [0, 'DF', 430, 470],
      [0, 'MF', 700, 330],
      [0, 'FW', 1110, 335],
      [1, 'GK', 1130, 400],
      [1, 'DF', 950, 280],
      [1, 'DF', 940, 450],
      [1, 'MF', 760, 430],
      [1, 'FW', 600, 260],
    ]);
    const scorer = game.players.find((p) => p.team === 0 && p.role === 'FW');
    scorer.fx = 1;
    scorer.fy = 0;
    game.controlled = scorer;
    scorer.controlled = true;
    game.ball.owner = null;
    game.ball.x = PITCH.x + PITCH.width + 12;
    game.ball.y = PITCH_CENTRE.y - 8;
    game.ball.z = 0;
    game.ball.vx = 0;
    game.ball.vy = 0;
    game.ball.speed = 0;
    game.crowdExcite = 1;
    midFlightConfetti(game, 150);
    return;
  }

  if (shot === 'end') {
    // Full time: the Foxes take the derby 3–1.
    game.state = 'fulltime';
    game.score = [3, 1];
    game.elapsed = 120; // 90:00 on the clock
    game.half = 2;
    kickoffShape(game, 0);
    game.crowdExcite = 0.3;
    return;
  }
}
