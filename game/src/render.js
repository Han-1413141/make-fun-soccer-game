// Pocket Derby — render.js
// Everything the eye sees: the stands and the crowd, the marked pitch, the
// goals and nets, the two kits, a ball that lifts off the grass with its
// shadow underneath, the scoreboard, and the title, goal, half-time and
// full-time screens. Drawing only — no game logic lives here.

import { BALL_RADIUS, GOAL, PITCH, PITCH_CENTRE, PLAYER_RADIUS, TEAMS, VIEW } from './config.js';

const CROWD_COLOURS = ['#e8b4b8', '#f2d492', '#a8d8c8', '#c5b3e6', '#f6f6f6', '#e07856', '#8fb8e8', '#d8e8a8'];

// Match seconds shown on the clock: 120 real seconds stand for 90 minutes.
export function clockText(elapsed) {
  const total = Math.floor(elapsed * 45);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function halfLabel(half) {
  return half === 1 ? '1ST HALF' : '2ND HALF';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------- the ground

function drawStands(ctx, game) {
  // The bowl around the pitch.
  ctx.fillStyle = '#1d3a24';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Advertising boards between the stands and the touchlines.
  ctx.fillStyle = '#12261a';
  ctx.fillRect(PITCH.x - 12, PITCH.y - 16, PITCH.width + 24, 12);
  ctx.fillRect(PITCH.x - 12, PITCH.y + PITCH.height + 4, PITCH.width + 24, 12);
  ctx.fillStyle = '#f2f2f2';
  ctx.font = 'bold 9px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POCKET DERBY  •  AMBER FOXES  •  TEAL HERONS  •  FIVE-A-SIDE', PITCH_CENTRE.x, PITCH.y - 10);
  ctx.fillText('POCKET DERBY  •  AMBER FOXES  •  TEAL HERONS  •  FIVE-A-SIDE', PITCH_CENTRE.x, PITCH.y + PITCH.height + 10);

  // The crowd: one dot per fan, jumping higher as the excitement rises.
  const excite = game.crowdExcite;
  for (const fan of game.crowd) {
    const jump = excite > 0.03 ? Math.abs(Math.sin(game.visualTime * 9 + fan.phase)) * excite * 7 : 0;
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  const stripeWidth = PITCH.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da454' : '#35984d';
    ctx.fillRect(PITCH.x + i * stripeWidth, PITCH.y, stripeWidth + 1, PITCH.height);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;

  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTRE.x, PITCH.y);
  ctx.lineTo(PITCH_CENTRE.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE.x, PITCH_CENTRE.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE.x, PITCH_CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes, six-yard boxes, spots and corner arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const boxW = 150;
    const boxH = 270;
    const sixW = 64;
    const sixH = 160;
    const boxX = left ? PITCH.x : PITCH.x + PITCH.width - boxW;
    const sixX = left ? PITCH.x : PITCH.x + PITCH.width - sixW;
    ctx.strokeRect(boxX, PITCH_CENTRE.y - boxH / 2, boxW, boxH);
    ctx.strokeRect(sixX, PITCH_CENTRE.y - sixH / 2, sixW, sixH);
    const spotX = left ? PITCH.x + 104 : PITCH.x + PITCH.width - 104;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc outside the box.
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTRE.y, 52, left ? -0.93 : Math.PI - 0.93, left ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
      const cx = left ? PITCH.x : PITCH.x + PITCH.width;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, left ? 0 : Math.PI / 2, left ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const left = side === 0;
    const mouthTop = PITCH_CENTRE.y - GOAL.halfWidth;
    const netX = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    const lineX = left ? PITCH.x : PITCH.x + PITCH.width;
    // Net, drawn outside the pitch. The fill is deliberately strong so the
    // bright crowd dots behind the net (dense on the right-hand stand) are
    // washed out and the grid reads at a glance.
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.fillRect(Math.min(netX, lineX), mouthTop, GOAL.depth, GOAL.halfWidth * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      const y = mouthTop + (GOAL.halfWidth * 2 * i) / 5;
      ctx.beginPath();
      ctx.moveTo(Math.min(netX, lineX), y);
      ctx.lineTo(Math.max(netX, lineX), y);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const x = Math.min(netX, lineX) + (GOAL.depth * i) / 3;
      ctx.beginPath();
      ctx.moveTo(x, mouthTop);
      ctx.lineTo(x, mouthTop + GOAL.halfWidth * 2);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(lineX, mouthTop);
    ctx.lineTo(netX, mouthTop);
    ctx.lineTo(netX, mouthTop + GOAL.halfWidth * 2);
    ctx.lineTo(lineX, mouthTop + GOAL.halfWidth * 2);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- the players

function drawPlayer(ctx, game, p) {
  const team = TEAMS[p.team];
  const kit = p.role === 'GK' ? team.gkColour : team.colour;
  const trim = p.role === 'GK' ? team.gkTrim : team.trim;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled player: a gold ring and a stamina bar underneath.
  if (p.controlled) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 6 + Math.sin(game.visualTime * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    const barW = 40;
    const barX = p.x - barW / 2;
    const barY = p.y + PLAYER_RADIUS + 9;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 8);
    ctx.fillStyle = p.stamina > 30 ? '#7ee081' : '#ff5d5d';
    ctx.fillRect(barX, barY, barW * (p.stamina / 100), 6);
  }

  // Kit: a circle with a trim ring, a shirt number and a facing tick.
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.fx * (PLAYER_RADIUS + 3), p.y + p.fy * (PLAYER_RADIUS + 3));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);

  // Shot-power meter while the controlled player winds up a shot.
  if (p.controlled && game.charging) {
    const w = 46;
    const h = 7;
    const x = p.x - w / 2;
    const y = p.y - PLAYER_RADIUS - 18;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 3);
    ctx.fill();
    const power = game.shotCharge;
    ctx.fillStyle = power < 0.5 ? '#ffd94d' : power < 0.8 ? '#ff9a3d' : '#ff5d5d';
    ctx.fillRect(x, y, w * power, h);
  }
}

// ---------------------------------------------------------------- the ball

// A filled regular pentagon, the classic soccer-ball patch.
function drawPentagon(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * 2 * Math.PI) / 5;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBall(ctx, game) {
  const ball = game.ball;
  // The shadow stays on the grass and shrinks as the ball climbs.
  const heightFactor = Math.max(0, 1 - ball.z / 260);
  ctx.fillStyle = `rgba(0,0,0,${0.45 * heightFactor})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y, 12 * heightFactor + 3, 5 * heightFactor + 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // A fading trail while the ball moves — visible from a jog, not only on
  // full-power shots, so a moving ball reads at speed.
  if (ball.speed > 180) {
    const trail = Math.min(4, Math.floor(ball.speed / 220));
    for (let i = 1; i <= trail; i++) {
      const t = i * 12;
      ctx.fillStyle = `rgba(255,255,255,${0.36 - i * 0.08})`;
      ctx.beginPath();
      ctx.arc(ball.x - (ball.vx / ball.speed) * t, ball.y - ball.z - (ball.vy / ball.speed) * t, 7 - i, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The ball itself, bigger and higher off the ground the more it rises.
  const r = BALL_RADIUS + ball.z * 0.035;
  const bx = ball.x;
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  // Black pentagon patches, clipped to the ball so the rim patches read as
  // the classic truncated-icosahedron pattern.
  ctx.save();
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#1a1a1a';
  drawPentagon(ctx, bx, by, r * 0.45, -Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / 5;
    drawPentagon(ctx, bx + Math.cos(a) * r * 0.98, by + Math.sin(a) * r * 0.98, r * 0.34, a);
  }
  ctx.restore();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.stroke();
}

// ---------------------------------------------------------------- the crowd's joy

function drawConfetti(ctx, game) {
  for (const piece of game.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- the scoreboard

function drawScoreboard(ctx, game) {
  const w = 560;
  const h = 64;
  const x = VIEW.width / 2 - w / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(10,20,14,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillStyle = TEAMS[0].colour;
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[0].name.toUpperCase(), x + 188, y + 24);
  ctx.fillStyle = TEAMS[1].colour;
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[1].name.toUpperCase(), x + w - 188, y + 24);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${game.score[0]}  –  ${game.score[1]}`, VIEW.width / 2, y + 24);

  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillStyle = '#ffd94d';
  const status = game.state === 'fulltime' ? 'FULL TIME'
    : game.state === 'halftime' ? 'HALF TIME'
    : game.state === 'goal' ? 'GOAL!' : halfLabel(game.half);
  ctx.fillText(`${clockText(game.elapsed)}   •   ${status}`, VIEW.width / 2, y + 50);
}

function drawHints(ctx, game) {
  const text = 'Move: WASD / Arrows    •    Sprint: Shift (drains stamina)    •    Pass: tap Space or click    •    Shoot: hold Space, release to strike    •    Pause: P';
  ctx.font = '13px Arial, sans-serif';
  const w = ctx.measureText(text).width + 28;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height - 24;
  ctx.fillStyle = 'rgba(10,20,14,0.72)';
  roundRect(ctx, x, y, w, 20, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, y + 10);
}

// ---------------------------------------------------------------- overlays

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(6,14,9,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function overlayTitle(ctx, text, y, size, colour) {
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, VIEW.width / 2, y);
}

function drawTitleScreen(ctx, game) {
  dimScreen(ctx, 0.62);
  // Compact title block: it sits above the centre circle (which spans
  // y 298–422) and the instructions sit below it, so the kick-off ball and
  // the circle stay visible on the cover screenshot.
  overlayTitle(ctx, 'POCKET DERBY', 158, 56, '#f2a71b');
  overlayTitle(ctx, 'five-a-side football under the lights', 200, 20, '#ffffff');
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('AMBER FOXES  vs  TEAL HERONS', VIEW.width / 2, 246);
  ctx.font = '16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const lines = [
    'Move with WASD or the arrow keys — you control the Fox nearest the ball.',
    'Hold Shift to sprint. Sprinting drains the stamina bar under your player.',
    'Tap Space to pass to the best-placed teammate, or click anywhere to pass there.',
    'Hold Space to charge a shot — the harder you strike, the higher the ball flies.',
    'Two halves of 60 seconds. Most goals when the whistle blows wins.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 470 + i * 26));
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('Press Enter to kick off', VIEW.width / 2, 648);
}

function drawGoalBanner(ctx, game) {
  const scorer = TEAMS[game.goalScorer ?? 0];
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.fillStyle = 'rgba(10,20,14,0.82)';
  roundRect(ctx, -330, -74, 660, 148, 16);
  ctx.fill();
  ctx.strokeStyle = scorer.colour;
  ctx.lineWidth = 4;
  roundRect(ctx, -330, -74, 660, 148, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillStyle = scorer.colour;
  ctx.fillText('GOAL!', 0, -26);
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${scorer.name} score — ${game.score[0]} : ${game.score[1]}`, 0, 34);
  ctx.restore();
}

function drawHalfTime(ctx, game) {
  dimScreen(ctx, 0.55);
  overlayTitle(ctx, 'HALF TIME', 300, 60, '#ffffff');
  overlayTitle(ctx, `${TEAMS[0].name} ${game.score[0]}  –  ${game.score[1]} ${TEAMS[1].name}`, 380, 30, '#ffd94d');
  overlayTitle(ctx, 'Second half kicks off shortly…', 440, 20, 'rgba(255,255,255,0.85)');
}

function drawFullTime(ctx, game) {
  dimScreen(ctx, 0.66);
  overlayTitle(ctx, 'FULL TIME', 220, 64, '#ffffff');
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`${TEAMS[0].name}  ${game.score[0]}  –  ${game.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 310);
  const winner = game.score[0] > game.score[1] ? TEAMS[0].name
    : game.score[1] > game.score[0] ? TEAMS[1].name : null;
  overlayTitle(ctx, winner ? `${winner} win the derby!` : 'Honours even — a derby draw.', 372, 26, '#ffffff');
  overlayTitle(ctx, 'Press R to play again', 470, 26, '#ffd94d');
}

function drawPaused(ctx) {
  dimScreen(ctx, 0.5);
  overlayTitle(ctx, 'PAUSED', 330, 56, '#ffffff');
  overlayTitle(ctx, 'Press P to resume', 400, 22, '#ffd94d');
}

// ---------------------------------------------------------------- the frame

export function renderGame(ctx, game) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawStands(ctx, game);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of game.players) drawPlayer(ctx, game, p);
  drawBall(ctx, game);
  drawConfetti(ctx, game);
  drawScoreboard(ctx, game);
  if (game.state === 'playing' || game.state === 'goal') drawHints(ctx, game);

  if (game.state === 'title') drawTitleScreen(ctx, game);
  else if (game.state === 'goal') drawGoalBanner(ctx, game);
  else if (game.state === 'halftime') drawHalfTime(ctx, game);
  else if (game.state === 'fulltime') drawFullTime(ctx, game);
  if (game.paused && game.state === 'playing') drawPaused(ctx);
}

export function crowdColours() {
  return CROWD_COLOURS;
}
