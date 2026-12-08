// Pocket Derby — main.js
// The game loop and the state machine: title → playing → goal → half-time →
// playing → full-time. It owns the match state, picks the controlled player,
// turns key presses into passes and shots, and hands drawing to render.js.

import { createAudio } from './audio.js';
import {
  GOAL_CELEBRATION, HALF_SECONDS, HALF_TIME_BREAK, MATCH_SECONDS,
  PITCH, PLAYER_RADIUS,
} from './config.js';
import { createInput, endFrame, keyDown, keyPressed, moveDirection, takeClick } from './input.js';
import {
  bestPassTarget, executePass, executeShot, updateGoalkeepers,
  updateOpponents, updateTeammates,
} from './ai.js';
import {
  clamp, createBall, createPlayers, distance, giveBallTo, mulberry32,
  nearestPlayer, separatePlayers, sprintSpeed, tickPlayerTimers,
  tryTrapBall, updateBall, updateTackles,
} from './physics.js';
import { crowdColours, renderGame } from './render.js';
import { applyShotScene, burstConfetti } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---------------------------------------------------------------- the match

function buildCrowd(rng) {
  const crowd = [];
  const dots = (x0, x1, y0, y1, step) => {
    for (let x = x0; x < x1; x += step) {
      for (let y = y0; y < y1; y += step) {
        if (rng() < 0.18) continue;
        crowd.push({
          x: x + (rng() - 0.5) * 8,
          y: y + (rng() - 0.5) * 8,
          size: 3 + rng() * 2.5,
          colour: crowdColours()[Math.floor(rng() * crowdColours().length)],
          phase: rng() * Math.PI * 2,
        });
      }
    }
  };
  dots(14, 1266, 12, 96, 15); // top stand
  dots(14, 1266, 634, 710, 15); // bottom stand
  dots(12, 88, 130, 600, 15); // left stand
  dots(1192, 1268, 130, 600, 15); // right stand
  return crowd;
}

function createGame() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || 20261207;
  const game = {
    canvas,
    ctx,
    state: 'title', // title | playing | goal | halftime | fulltime
    paused: false,
    frozen: false, // a ?shot= scene: drawn, never advanced
    shotMode: null,
    elapsed: 0, // real seconds of match play
    half: 1,
    score: [0, 0],
    players: createPlayers(),
    ball: createBall(),
    controlled: null,
    charging: false,
    shotCharge: 0,
    goalTimer: 0,
    halfTimer: 0,
    goalScorer: null,
    confetti: [],
    crowdExcite: 0.12,
    visualTime: 0,
    rng: mulberry32(seed),
    audio: createAudio(),
    input: createInput(canvas),
  };
  game.crowd = buildCrowd(game.rng);
  return game;
}

const game = createGame();
// A handle for automated play-testing in the browser; not part of the game.
window.__pocketDerby = game;

// The ball starts at the feet of the kicking team's forward.
function resetKickoff(kickingTeam) {
  game.players = createPlayers();
  game.ball = createBall();
  const forward = game.players.find((p) => p.team === kickingTeam && p.role === 'FW');
  giveBallTo(game.ball, forward);
  setControlled(nearestPlayer(game.players, game.ball.x, game.ball.y, 0, 'GK'));
  game.charging = false;
  game.shotCharge = 0;
}

function setControlled(player) {
  if (game.controlled === player) return;
  if (game.controlled) game.controlled.controlled = false;
  game.controlled = player;
  if (player) player.controlled = true;
}

// The user drives the home outfield player nearest the ball, switching as
// play moves — unless a shot is being charged, which locks the carrier in.
function autoSwitchControlled() {
  if (game.charging || !game.ball) return;
  const carrier = game.ball.owner;
  if (carrier && carrier.team === 0 && carrier.role !== 'GK') {
    setControlled(carrier);
    return;
  }
  const nearest = nearestPlayer(game.players, game.ball.x, game.ball.y, 0, 'GK');
  if (!nearest) return;
  if (game.controlled === nearest) return;
  const currentGap = game.controlled ? distance(game.controlled.x, game.controlled.y, game.ball.x, game.ball.y) : Infinity;
  const nearestGap = distance(nearest.x, nearest.y, game.ball.x, game.ball.y);
  if (nearestGap < currentGap - 24 || currentGap > 260) setControlled(nearest);
}

function onGoal(scoringTeam) {
  game.score[scoringTeam] += 1;
  game.goalScorer = scoringTeam;
  game.state = 'goal';
  game.goalTimer = GOAL_CELEBRATION;
  game.crowdExcite = 1;
  game.charging = false;
  game.shotCharge = 0;
  burstConfetti(game, 170);
  game.audio.cheer();
  game.audio.whistle(1);
}

function startMatch() {
  game.score = [0, 0];
  game.elapsed = 0;
  game.half = 1;
  game.state = 'playing';
  resetKickoff(0);
  game.audio.whistle(1);
}

// ---------------------------------------------------------------- the frame

function updateConfetti(dt) {
  for (const piece of game.confetti) {
    piece.x += piece.vx * dt + Math.sin(game.visualTime * 3 + piece.rot) * 14 * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.vr * dt;
  }
  game.confetti = game.confetti.filter((p) => p.y < PITCH.y + PITCH.height + 60);
  game.crowdExcite = Math.max(0.1, game.crowdExcite - dt * 0.12);
}

function updatePlaying(dt) {
  const input = game.input;
  game.elapsed += dt;

  // Half-time and full-time arrive on the clock.
  if (game.elapsed >= MATCH_SECONDS) {
    game.elapsed = MATCH_SECONDS;
    game.state = 'fulltime';
    game.audio.whistle(3);
    game.crowdExcite = 0.7;
    return;
  }
  if (game.half === 1 && game.elapsed >= HALF_SECONDS) {
    game.half = 2;
    game.state = 'halftime';
    game.halfTimer = HALF_TIME_BREAK;
    game.audio.whistle(2);
    return;
  }

  autoSwitchControlled();
  const controlled = game.controlled;

  // --- the controlled player: run, sprint, pass, shoot -------------------
  const dir = moveDirection(input);
  const wantsSprint = keyDown(input, 'ShiftLeft', 'ShiftRight');
  if (controlled) {
    const carrying = game.ball.owner === controlled;
    const speed = sprintSpeed(controlled, wantsSprint, carrying, dt);
    if (dir) {
      controlled.x += dir.x * speed * dt;
      controlled.y += dir.y * speed * dt;
      controlled.fx = dir.x;
      controlled.fy = dir.y;
      controlled.vx = dir.x * speed;
      controlled.vy = dir.y * speed;
    } else {
      controlled.vx = 0;
      controlled.vy = 0;
    }
    // Keep the runner on the pitch.
    controlled.x = clamp(controlled.x, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.width - PLAYER_RADIUS);
    controlled.y = clamp(controlled.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.height - PLAYER_RADIUS);

    // Space: tap to pass, hold to charge a shot, release to strike.
    if (keyPressed(input, 'Space') && carrying && controlled.kickCooldown <= 0) {
      game.charging = true;
      game.shotCharge = 0;
    }
    if (game.charging && carrying) {
      game.shotCharge = Math.min(1, game.shotCharge + dt / 0.9);
    }
    if (!keyDown(input, 'Space') && game.charging) {
      game.charging = false;
      if (game.shotCharge < 0.18) {
        const aim = dir || { x: controlled.fx, y: controlled.fy };
        executePass(game, controlled, bestPassTarget(game.players, controlled, aim.x, aim.y));
      } else {
        executeShot(game, controlled, game.shotCharge);
      }
      game.shotCharge = 0;
    }
    if (!carrying) {
      game.charging = false;
      game.shotCharge = 0;
    }

    // Mouse click: pass toward the click point.
    const click = takeClick(input);
    if (click && carrying && controlled.kickCooldown <= 0) {
      executePass(game, controlled, bestPassTarget(game.players, controlled, 0, 0, click.x, click.y));
    }
  }

  // --- everyone else -------------------------------------------------------
  updateTeammates(game, dt);
  updateOpponents(game, dt);
  updateGoalkeepers(game, dt);

  // --- the ball ------------------------------------------------------------
  const goal = updateBall(game.ball, dt);
  if (goal === 'home') {
    onGoal(0);
    return;
  }
  if (goal === 'away') {
    onGoal(1);
    return;
  }
  tryTrapBall(game.ball, game.players);
  updateTackles(game.ball, game.players, dt);

  // Keep everyone on the grass and tick the per-player timers.
  separatePlayers(game.players, game.ball.owner);
  for (const p of game.players) {
    if (p !== game.controlled) {
      p.x = clamp(p.x, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.width - PLAYER_RADIUS);
      p.y = clamp(p.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.height - PLAYER_RADIUS);
    }
  }
  tickPlayerTimers(game.players, dt);
}

function update(dt) {
  game.visualTime += dt;
  updateConfetti(dt);
  if (game.frozen) return;

  const input = game.input;

  // Any key is a user gesture: let the synthesised sounds start from here.
  if (input.pressed.size > 0) game.audio.unlock();

  if (keyPressed(input, 'KeyP') && (game.state === 'playing' || game.paused)) {
    game.paused = !game.paused;
  }

  if (game.state === 'title') {
    if (keyPressed(input, 'Enter', 'NumpadEnter') || takeClick(input)) {
      game.audio.unlock();
      game.audio.click();
      startMatch();
    }
    return;
  }

  if (game.state === 'fulltime') {
    if (keyPressed(input, 'KeyR')) {
      game.audio.click();
      startMatch();
    }
    return;
  }

  if (game.state === 'halftime') {
    game.halfTimer -= dt;
    if (game.halfTimer <= 0) {
      resetKickoff(1); // the Herons kick off the second half
      game.state = 'playing';
      game.audio.whistle(1);
    }
    return;
  }

  if (game.state === 'goal') {
    game.goalTimer -= dt;
    // The ball rolls gently into the net while the crowd celebrates.
    if (!game.ball.owner) {
      game.ball.x += game.ball.vx * dt;
      game.ball.y += game.ball.vy * dt;
      game.ball.vx *= Math.exp(-2 * dt);
      game.ball.vy *= Math.exp(-2 * dt);
    }
    if (game.goalTimer <= 0) {
      resetKickoff(1 - game.goalScorer); // the side that conceded restarts
      game.state = 'playing';
    }
    return;
  }

  if (game.state === 'playing' && !game.paused) {
    updatePlaying(dt);
  }
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
  lastTime = now;
  update(dt);
  renderGame(ctx, game);
  endFrame(game.input);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- kick-off

resetKickoff(0);

// A deterministic scene for screenshots, if the page asked for one.
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam === 'start' || shotParam === 'play' || shotParam === 'goal' || shotParam === 'end') {
  applyShotScene(game, shotParam);
}

requestAnimationFrame(frame);
