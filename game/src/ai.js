// Pocket Derby — ai.js
// The brains of the nine players the user does not control: teammates who
// spread out and call for the ball, opponents who press, mark and track back,
// goalkeepers who hold their line and dive at shots, and the choices behind
// a pass and a shot. The user-controlled player is never moved here.

import {
  GOAL, PITCH, PITCH_CENTRE, PLAYER_RADIUS, SPEED,
} from './config.js';
import {
  clamp, distance, goalkeeperOf, kickBall, movePlayerToward,
  nearestPlayer, teamPlayers,
} from './physics.js';

// Which way a team attacks: home shoots right, away shoots left.
export function attackDirection(team) {
  return team === 0 ? 1 : -1;
}

export function ownGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

export function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
}

// A home anchor shifted toward the ball: the shape breathes with play.
function shiftedAnchor(player, ball, pull) {
  return {
    x: clamp(player.homeX + (ball.x - PITCH_CENTRE.x) * pull, PITCH.x + 40, PITCH.x + PITCH.width - 40),
    y: clamp(player.homeY + (ball.y - PITCH_CENTRE.y) * pull * 0.5, PITCH.y + 40, PITCH.y + PITCH.height - 40),
  };
}

// Pick the teammate a pass should find: the one best lined up with the
// chosen direction, weighted toward open space and against a crowded lane.
export function bestPassTarget(players, passer, dirX, dirY, clickX, clickY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teamPlayers(players, passer.team)) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 30) continue;
    let score = 0;
    if (clickX !== undefined) {
      // A mouse pass: favour the teammate nearest the click point.
      score = -distance(mate.x, mate.y, clickX, clickY) + 120;
    } else {
      // A keyboard pass: favour alignment with the facing / move direction.
      const align = (dx / d) * dirX + (dy / d) * dirY;
      score = align * 220 - d * 0.12;
    }
    // Prefer a receiver with space around them.
    let nearestFoe = Infinity;
    for (const foe of teamPlayers(players, 1 - passer.team)) {
      nearestFoe = Math.min(nearestFoe, distance(mate.x, mate.y, foe.x, foe.y));
    }
    score += Math.min(nearestFoe, 120) * 0.35;
    // A forward run beats a backwards pass.
    score += (mate.x - passer.x) * attackDirection(passer.team) * 0.08;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Launch a pass from passer to receiver, leading the receiver's run.
export function executePass(game, passer, receiver) {
  const ball = game.ball;
  if (!receiver || ball.owner !== passer) return false;
  const flight = distance(passer.x, passer.y, receiver.x, receiver.y) / 540;
  const tx = receiver.x + receiver.vx * flight;
  const ty = receiver.y + receiver.vy * flight;
  kickBall(ball, passer.x, passer.y, tx, ty, 540, 46);
  passer.kickCooldown = 0.35;
  game.audio.kick(0.35);
  return true;
}

// A shot at the opposing goal: aim inside the mouth, away from the keeper.
export function executeShot(game, shooter, power) {
  const ball = game.ball;
  if (ball.owner !== shooter) return false;
  const goalX = attackGoalX(shooter.team);
  const keeper = goalkeeperOf(game.players, 1 - shooter.team);
  const dir = attackDirection(shooter.team);
  // Aim for the far corner from the keeper, jittered by the shooter's line.
  const farSide = keeper.y > PITCH_CENTRE.y ? -1 : 1;
  const aimY = clamp(
    PITCH_CENTRE.y + farSide * (GOAL.halfWidth - 18) + shooter.fy * 26,
    PITCH_CENTRE.y - GOAL.halfWidth + 10,
    PITCH_CENTRE.y + GOAL.halfWidth - 10,
  );
  const speed = 520 + power * 480;
  const lift = 60 + power * 210;
  kickBall(ball, shooter.x, shooter.y, goalX + dir * 30, aimY, speed, lift);
  shooter.kickCooldown = 0.45;
  game.audio.kick(0.5 + power * 0.5);
  return true;
}

// ---------------------------------------------------------------- teammates

// The four home players the user is not driving: hold a spread shape when
// their team has the ball, with the best-placed one making a run ahead of it.
export function updateTeammates(game, dt) {
  const ball = game.ball;
  const homeHasBall = ball.owner && ball.owner.team === 0;
  for (const p of teamPlayers(game.players, 0)) {
    if (p.controlled || p.role === 'GK') continue;
    let target;
    if (homeHasBall && ball.owner !== p) {
      target = shiftedAnchor(p, ball, 0.28);
      // The midfielder pushes up as the spare runner when the ball is wide.
      if (p.role === 'MF' && Math.abs(ball.y - PITCH_CENTRE.y) > 90) {
        target = {
          x: clamp(ball.x + attackDirection(0) * 130, PITCH.x + 60, PITCH.x + PITCH.width - 60),
          y: clamp(PITCH_CENTRE.y - Math.sign(ball.y - PITCH_CENTRE.y) * 130, PITCH.y + 60, PITCH.y + PITCH.height - 60),
        };
      }
      // A forward drifts into the space behind the defence.
      if (p.role === 'FW') {
        target = {
          x: clamp(ball.x + 190, PITCH.x + 60, PITCH.x + PITCH.width - 80),
          y: clamp(PITCH_CENTRE.y + (ball.y > PITCH_CENTRE.y ? -110 : 110), PITCH.y + 60, PITCH.y + PITCH.height - 60),
        };
      }
      movePlayerToward(p, target.x, target.y, SPEED.outfield * 0.82, dt);
    } else if (!ball.owner) {
      // Loose ball: the nearest outfield teammate hunts it, the rest hold.
      const nearest = nearestPlayer(teamPlayers(game.players, 0), ball.x, ball.y, 0, 'GK');
      if (nearest === p) {
        movePlayerToward(p, ball.x, ball.y, SPEED.outfield, dt, 14);
      } else {
        const anchor = shiftedAnchor(p, ball, 0.15);
        movePlayerToward(p, anchor.x, anchor.y, SPEED.outfield * 0.7, dt);
      }
    } else {
      // Defending: drop between the ball and our own goal.
      const anchor = shiftedAnchor(p, ball, 0.35);
      const guardX = anchor.x * 0.55 + PITCH.x * 0.45;
      movePlayerToward(p, guardX, anchor.y, SPEED.outfield * 0.85, dt);
    }
  }
}

// ---------------------------------------------------------------- opponents

// The away side: the nearest two press the carrier, the rest mark and track
// back; with the ball they dribble at goal and shoot when they are close.
export function updateOpponents(game, dt) {
  const ball = game.ball;
  const awayHasBall = ball.owner && ball.owner.team === 1;
  const carrier = awayHasBall ? ball.owner : null;

  for (const p of teamPlayers(game.players, 1)) {
    if (p.role === 'GK') continue;

    if (carrier === p) {
      // Dribble at the home goal, veering away from the nearest defender.
      const goalX = attackGoalX(1);
      let aimY = PITCH_CENTRE.y;
      const presser = nearestPlayer(teamPlayers(game.players, 0), p.x, p.y, 0);
      if (presser && distance(presser.x, presser.y, p.x, p.y) < 70) {
        aimY = p.y + (p.y > PITCH_CENTRE.y ? -90 : 90);
      }
      movePlayerToward(p, goalX + 40, clamp(aimY, PITCH.y + 40, PITCH.y + PITCH.height - 40), SPEED.carrier, dt);
      // Shoot once inside range, or slip a pass when the press closes in.
      const goalDistance = distance(p.x, p.y, goalX, PITCH_CENTRE.y);
      if (goalDistance < 250 && p.kickCooldown <= 0 && Math.abs(p.y - PITCH_CENTRE.y) < 150) {
        executeShot(game, p, 0.55 + game.rng() * 0.3);
      } else if (presser && distance(presser.x, presser.y, p.x, p.y) < 34 && p.kickCooldown <= 0 && game.rng() < 0.5) {
        const mate = bestPassTarget(game.players, p, -1, 0);
        executePass(game, p, mate);
      }
      continue;
    }

    if (awayHasBall) {
      // Support the carrier: push up into the space ahead of the ball.
      const anchor = shiftedAnchor(p, ball, 0.3);
      movePlayerToward(p, clamp(anchor.x + 60, PITCH.x + 60, PITCH.x + PITCH.width - 60), anchor.y, SPEED.outfield * 0.8, dt);
      continue;
    }

    if (!ball.owner) {
      const nearest = nearestPlayer(teamPlayers(game.players, 1), ball.x, ball.y, 1, 'GK');
      if (nearest === p) {
        movePlayerToward(p, ball.x, ball.y, SPEED.outfield, dt, 14);
      } else {
        const anchor = shiftedAnchor(p, ball, 0.15);
        movePlayerToward(p, anchor.x, anchor.y, SPEED.outfield * 0.7, dt);
      }
      continue;
    }

    // Home has the ball: press it, or mark and track back.
    const pressers = teamPlayers(game.players, 1)
      .filter((q) => q.role !== 'GK')
      .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
    if (pressers[0] === p || pressers[1] === p) {
      const speed = pressers[0] === p ? SPEED.sprint * 0.92 : SPEED.outfield;
      // Ring the carrier just inside tackling distance instead of piling on.
      movePlayerToward(p, ball.x, ball.y, speed, dt, 12);
    } else {
      const anchor = shiftedAnchor(p, ball, 0.35);
      const guardX = anchor.x * 0.55 + (PITCH.x + PITCH.width) * 0.45;
      movePlayerToward(p, guardX, anchor.y, SPEED.outfield * 0.85, dt);
    }
  }
}

// ---------------------------------------------------------------- goalkeepers

// A keeper holds the line between the ball and the goal, shuffles with the
// ball's height on the pitch, and dives at a fast ball heading for the goal.
export function updateGoalkeepers(game, dt) {
  const ball = game.ball;
  for (let team = 0; team < 2; team++) {
    const keeper = goalkeeperOf(game.players, team);
    if (!keeper) continue;
    if (ball.owner === keeper) {
      // A keeper who smothered the ball clears it upfield after a beat.
      keeper.holdTime = (keeper.holdTime || 0) + dt;
      if (keeper.holdTime > 0.8) {
        keeper.holdTime = 0;
        const mate = teamPlayers(game.players, team).find((p) => p.role === 'MF')
          || nearestPlayer(teamPlayers(game.players, team), keeper.x, keeper.y, team, 'GK');
        const target = mate || { x: PITCH_CENTRE.x, y: PITCH_CENTRE.y };
        kickBall(ball, keeper.x, keeper.y, target.x, target.y, 560, 120);
        keeper.kickCooldown = 0.35;
        game.audio.kick(0.5);
      }
      continue;
    }
    keeper.holdTime = 0;
    const goalX = ownGoalX(team);
    const lineX = goalX + (team === 0 ? 26 : -26);
    // Stand a step off the line, tracking the ball's line across the pitch.
    const trackY = clamp(
      PITCH_CENTRE.y + (ball.y - PITCH_CENTRE.y) * 0.42,
      PITCH_CENTRE.y - GOAL.halfWidth + 6,
      PITCH_CENTRE.y + GOAL.halfWidth - 6,
    );
    let speed = SPEED.goalkeeper;
    let targetX = lineX;
    let targetY = trackY;
    // A fast ball flying at the goal: dive for its line.
    if (!ball.owner && ball.speed > 380) {
      const toGoal = team === 0 ? ball.vx < 0 : ball.vx > 0;
      const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
      if (toGoal && timeToLine < 0.6) {
        const interceptY = ball.y + ball.vy * timeToLine;
        if (Math.abs(interceptY - PITCH_CENTRE.y) < GOAL.halfWidth + 40) {
          targetY = clamp(interceptY, PITCH_CENTRE.y - GOAL.halfWidth - 10, PITCH_CENTRE.y + GOAL.halfWidth + 10);
          targetX = lineX + (team === 0 ? 14 : -14);
          speed = SPEED.dive;
        }
      }
    }
    movePlayerToward(keeper, targetX, targetY, speed, dt);
  }
}
