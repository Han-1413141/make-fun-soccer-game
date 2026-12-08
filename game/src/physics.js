// Pocket Derby — physics.js
// The ball, the players and how they move: dribbling, kicking, trapping,
// bouncing off the pitch bounds, and deciding when the ball crossed the line.
// Pure movement math — no drawing and no input handling here.

import {
  BALL, BALL_RADIUS, FORMATION_HOME, GOAL, PITCH, PITCH_CENTRE, PLAYER_RADIUS,
  POSSESSION_GRACE, SPEED, STAMINA, TACKLE_RADIUS, TACKLE_TIME,
} from './config.js';

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// A small seeded generator so the crowd and the deterministic screenshots
// look the same on every load for the same seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- players

export function createPlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < FORMATION_HOME.length; i++) {
      const anchor = FORMATION_HOME[i];
      const x = team === 0 ? anchor.x : PITCH_CENTRE.x * 2 - anchor.x;
      players.push({
        team,
        role: anchor.role,
        number: i + 1,
        x,
        y: anchor.y,
        homeX: x,
        homeY: anchor.y,
        vx: 0,
        vy: 0,
        // Facing: home players look right, away players look left.
        fx: team === 0 ? 1 : -1,
        fy: 0,
        stamina: STAMINA.max,
        sprinting: false,
        // Steal progress against the current ball carrier.
        stealTimer: 0,
        // Seconds until this player may lose the ball to a tackle.
        grace: 0,
        // Seconds until this player may kick again (stops pass spam).
        kickCooldown: 0,
        controlled: false,
      });
    }
  }
  return players;
}

export function teamPlayers(players, team) {
  return players.filter((p) => p.team === team);
}

export function goalkeeperOf(players, team) {
  return players.find((p) => p.team === team && p.role === 'GK');
}

export function nearestPlayer(players, x, y, team, excludeRole) {
  let best = null;
  let bestDistance = Infinity;
  for (const p of players) {
    if (team !== undefined && p.team !== team) continue;
    if (excludeRole && p.role === excludeRole) continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = p;
    }
  }
  return best;
}

// Walk a player toward a point at a given speed. Sets facing and velocity.
// `stopAt` halts the player that far from the target, so pressers and hunters
// ring the ball instead of piling onto the exact spot.
export function movePlayerToward(player, tx, ty, speed, dt, stopAt = 0) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d <= Math.max(2, stopAt)) {
    player.vx = 0;
    player.vy = 0;
    return true;
  }
  const step = Math.min(d, speed * dt);
  player.vx = (dx / d) * speed;
  player.vy = (dy / d) * speed;
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  player.fx = dx / d;
  player.fy = dy / d;
  return d - step < 2;
}

// Keep a player inside the pitch (goalkeepers may step a little into the net).
export function clampPlayerToPitch(player) {
  const margin = PLAYER_RADIUS + 2;
  player.x = clamp(player.x, PITCH.x + margin, PITCH.x + PITCH.width - margin);
  player.y = clamp(player.y, PITCH.y + margin, PITCH.y + PITCH.height - margin);
}

// Push overlapping players apart so the pack never collapses into one dot.
// The ball carrier barely gives way: a mob of pressers must not pin them.
export function separatePlayers(players, carrier) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        // The carrier gives way only a quarter as much as anyone else.
        const wa = a === carrier ? 0.25 : 1;
        const wb = b === carrier ? 0.25 : 1;
        a.x -= nx * push * wa;
        a.y -= ny * push * wa;
        b.x += nx * push * wb;
        b.y += ny * push * wb;
      }
    }
  }
}

// Sprinting costs stamina; jogging regrows it. Returns the speed to use.
export function sprintSpeed(player, wantsSprint, carrying, dt) {
  const base = carrying ? SPEED.carrier : SPEED.outfield;
  const top = carrying ? SPEED.carrierSprint : SPEED.sprint;
  player.sprinting = false;
  if (wantsSprint && player.stamina > STAMINA.exhaustedAt) {
    player.stamina = Math.max(0, player.stamina - STAMINA.drain * dt);
    player.sprinting = true;
    return top;
  }
  player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
  return base;
}

// ---------------------------------------------------------------- the ball

export function createBall() {
  return {
    x: PITCH_CENTRE.x,
    y: PITCH_CENTRE.y,
    z: 0, // height above the pitch, in pixels
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null while it travels
    speed: 0,
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// Launch the ball from a player toward a point, with an optional lift.
export function kickBall(ball, fromX, fromY, targetX, targetY, speed, lift) {
  const dx = targetX - fromX;
  const dy = targetY - fromY;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.x = fromX + (dx / d) * (PLAYER_RADIUS + BALL_RADIUS + 1);
  ball.y = fromY + (dy / d) * (PLAYER_RADIUS + BALL_RADIUS + 1);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift || 0;
  ball.speed = speed;
}

// Give the ball to a player: it rides just ahead of them while they dribble.
export function giveBallTo(ball, player) {
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.speed = 0;
  player.grace = POSSESSION_GRACE;
}

function ballWithinGoalMouth(y) {
  return Math.abs(y - PITCH_CENTRE.y) <= GOAL.halfWidth;
}

// Step the free ball one frame. Returns 'home' or 'away' when a goal is
// scored (the team that scored), or null. A ball below the crossbar that
// crosses the line inside the mouth is a goal; anything else bounces.
export function updateBall(ball, dt) {
  if (ball.owner) {
    const p = ball.owner;
    ball.x = p.x + p.fx * (PLAYER_RADIUS + BALL_RADIUS - 2);
    ball.y = p.y + p.fy * (PLAYER_RADIUS + BALL_RADIUS - 2);
    ball.z = 0;
    ball.speed = Math.hypot(p.vx, p.vy);
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 420 * dt; // gravity pulls a lifted ball down
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < 0) ball.vz = 0;
  }
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.speed = ballSpeed(ball);
  if (ball.speed < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
    ball.speed = 0;
  }

  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;

  // Left goal line: the home goal.
  if (ball.x - BALL_RADIUS <= left) {
    if (ballWithinGoalMouth(ball.y) && ball.z < GOAL.crossbar) return 'away';
    ball.x = left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  // Right goal line: the away goal.
  if (ball.x + BALL_RADIUS >= right) {
    if (ballWithinGoalMouth(ball.y) && ball.z < GOAL.crossbar) return 'home';
    ball.x = right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL_RADIUS <= top) {
    ball.y = top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_RADIUS >= bottom) {
    ball.y = bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

// A loose ball is trapped by the first player close enough while it is slow
// and low. Goalkeepers also smother fast shots aimed at their goal.
export function tryTrapBall(ball, players) {
  if (ball.owner || ball.z > 26) return null;
  for (const p of players) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (p.role === 'GK') {
      // Smother radius keeps the same ~3 px margin past edge-to-edge
      // contact as before the ball grew (PLAYER_RADIUS + BALL_RADIUS + 3).
      if (d < 27 && ball.speed < 950) {
        giveBallTo(ball, p);
        return p;
      }
      continue;
    }
    if (d < BALL.trapRadius && ball.speed < BALL.trapSpeed) {
      giveBallTo(ball, p);
      return p;
    }
  }
  return null;
}

// Tackles: any opponent glued to the carrier for TACKLE_TIME wins the ball.
// Returns the new owner, or null.
export function updateTackles(ball, players, dt) {
  const carrier = ball.owner;
  if (!carrier) return null;
  if (carrier.grace > 0) return null;
  for (const p of players) {
    if (p.team === carrier.team) continue;
    if (distance(p.x, p.y, carrier.x, carrier.y) < TACKLE_RADIUS) {
      p.stealTimer += dt;
      if (p.stealTimer >= TACKLE_TIME) {
        p.stealTimer = 0;
        giveBallTo(ball, p);
        // The ball pops loose in front of the tackler, so play flows on.
        ball.owner = null;
        ball.x = p.x + p.fx * (PLAYER_RADIUS + 2);
        ball.y = p.y + p.fy * (PLAYER_RADIUS + 2);
        ball.vx = p.fx * 90;
        ball.vy = p.fy * 90;
        ball.speed = 90;
        return p;
      }
    } else {
      p.stealTimer = Math.max(0, p.stealTimer - dt * 2);
    }
  }
  return null;
}

// Count down per-player timers.
export function tickPlayerTimers(players, dt) {
  for (const p of players) {
    if (p.grace > 0) p.grace -= dt;
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
  }
}
