// Pocket Derby — config.js
// Every tunable number for the game lives here: the pitch, the teams, the
// match length and the speeds. Nothing in here touches the DOM or the canvas.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the stands. Its centre is the canvas centre (640, 360).
export const PITCH = { x: 100, y: 120, width: 1080, height: 480 };
export const PITCH_CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

// A goal mouth is 140 px wide on the goal line; the net is 30 px deep.
// A ball only counts as a goal while it is below the crossbar height.
export const GOAL = { halfWidth: 70, depth: 30, crossbar: 55 };

// Two halves of 60 real seconds. The clock shows match minutes: 120 real
// seconds stand for a 90-minute match, so half-time lands on 45:00.
export const HALF_SECONDS = 60;
export const MATCH_SECONDS = 120;
export const MATCH_MINUTES = 90;

// Original teams, invented for this game. Home attacks the right-hand goal.
export const TEAMS = [
  { name: 'Amber Foxes', short: 'FOX', colour: '#f2a71b', trim: '#8a5200', gkColour: '#e5484d', gkTrim: '#7a1020' },
  { name: 'Teal Herons', short: 'HER', colour: '#12a594', trim: '#07463e', gkColour: '#f5d90a', gkTrim: '#8a7600' },
];

// Five-a-side shape: goalkeeper, two defenders, one midfielder, one forward.
// Anchors are given for the home side (attacking right); the away side is
// the mirror image across the pitch centre line.
export const FORMATION_HOME = [
  { role: 'GK', x: 150, y: 360 },
  { role: 'DF', x: 330, y: 250 },
  { role: 'DF', x: 330, y: 470 },
  { role: 'MF', x: 560, y: 360 },
  { role: 'FW', x: 760, y: 360 },
];

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 11;

// Movement speeds in pixels per second.
export const SPEED = {
  outfield: 178,
  sprint: 258,
  carrier: 158,
  carrierSprint: 232,
  goalkeeper: 165,
  dive: 420,
};

// Stamina: 0..100. Sprinting drains it; standing or jogging regrows it.
export const STAMINA = { max: 100, drain: 34, regen: 22, exhaustedAt: 12 };

// The ball: rolling friction and the speed under which a player can trap it.
// trapRadius keeps the same trapping feel as before the ball grew: the ball
// is trapped once its edge overlaps the player's edge by ~5 px
// (PLAYER_RADIUS + BALL_RADIUS - 5).
export const BALL = { friction: 1.35, stopSpeed: 12, trapSpeed: 420, trapRadius: 19 };

// How long a presser must stay glued to the carrier to win the ball.
export const TACKLE_RADIUS = 14;
export const TACKLE_TIME = 0.4;
// Brief immunity after gaining the ball so a steal cannot chain instantly.
export const POSSESSION_GRACE = 0.8;

// Goal celebration length, in seconds, before the next kick-off.
export const GOAL_CELEBRATION = 3.5;
export const HALF_TIME_BREAK = 3.0;
