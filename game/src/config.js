// config.js — constants for Senja Derby, an original arcade soccer game.
// All art is drawn on canvas; all sound is synthesized in code. No network.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch lives inside the stands; the playable field is this rectangle.
export const PITCH = {
  x: 90,
  y: 96,
  w: 1100,
  h: 528,
};

export const GOAL_HALF = 62; // half-height of the goal mouth, in px
export const GOAL_DEPTH = 26;
export const MATCH_SECONDS = 120; // a 2:00 match
export const GOAL_BANNER_SECONDS = 2.6;

export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 9;
export const WALK_SPEED = 235;
export const SPRINT_SPEED = 310;
export const GK_SPEED = 165;
export const AI_SPEED = 222;

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Merah Senja',
    short: 'SENJA',
    jersey: '#e5484d',
    jerseyDark: '#a92c30',
    shorts: '#f5f0e6',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#f1c27d'],
    attacks: 1, // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'Biru Langit',
    short: 'LANGIT',
    jersey: '#3a86ff',
    jerseyDark: '#2456b8',
    shorts: '#101820',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#f1c27d'],
    attacks: -1, // attacks the left-hand goal
  },
};

// Outfield formation slots, as fractions of the pitch (x from own goal).
// Index 0 is the goalkeeper; 1..4 are outfielders.
export const FORMATION = [
  { x: 0.04, y: 0.5, role: 'gk' },
  { x: 0.24, y: 0.22, role: 'df' },
  { x: 0.24, y: 0.78, role: 'df' },
  { x: 0.5, y: 0.38, role: 'mf' },
  { x: 0.55, y: 0.62, role: 'fw' },
];

export const PLAYER_NUMBERS = [1, 4, 3, 8, 9];

export const BOARDS = ['SENJA COLA', 'DERBY SENJA', 'MAKE.FUN', 'KICK OFF', 'SEPAK BOLA'];
