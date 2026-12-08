// Floodlight Cup match constants: the pitch geometry every other file measures
// against, the 7v7 formation tables both teams line up in, the three difficulty
// levels, and the match lengths the menu offers. One tick is 1/60 s everywhere.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const PITCH_DIMENSIONS = {
  left: 76,
  right: 1204,
  top: 118,
  bottom: 664,
  goalMouthHalf: 78,
  goalDepth: 30,
  crossbarHeight: 44,
  penaltyDepth: 158,
  penaltyHalfWidth: 168,
  sixYardDepth: 62,
  sixYardHalfWidth: 96,
  centreCircleRadius: 82,
  penaltySpotDepth: 108,
};

export const PITCH_CENTRE = {
  x: (PITCH_DIMENSIONS.left + PITCH_DIMENSIONS.right) / 2,
  y: (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2,
};

export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 9;

// Formation homes are normalised: x runs from a team's own goal (0) to the
// goal it attacks (1), y runs top (0) to bottom (1) of the pitch.
export const FORMATIONS_7V7 = [
  {
    name: '2-2-2',
    roles: ['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD', 'FWD'],
    homes: [
      [0.045, 0.5], [0.21, 0.29], [0.21, 0.71],
      [0.44, 0.31], [0.44, 0.69], [0.67, 0.37], [0.67, 0.63],
    ],
  },
  {
    name: '3-1-2',
    roles: ['GK', 'DEF', 'DEF', 'DEF', 'MID', 'FWD', 'FWD'],
    homes: [
      [0.045, 0.5], [0.2, 0.2], [0.17, 0.5], [0.2, 0.8],
      [0.45, 0.5], [0.67, 0.34], [0.67, 0.66],
    ],
  },
  {
    name: '2-3-1',
    roles: ['GK', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'FWD'],
    homes: [
      [0.045, 0.5], [0.21, 0.3], [0.21, 0.7],
      [0.42, 0.2], [0.45, 0.5], [0.42, 0.8], [0.69, 0.5],
    ],
  },
];

export const TEAM_IDENTITIES = [
  {
    short: 'MERAH',
    scoreName: 'MERAH',
    name: 'Merah Rovers',
    kit: '#e63b2e',
    kitDark: '#a8231a',
    shorts: '#f4f1e8',
    keeperKit: '#ffd23e',
    numbers: [1, 4, 5, 8, 10, 7, 9],
    names: ['Raka', 'Bimo', 'Dimas', 'Eko', 'Fajar', 'Galih', 'Hadi'],
    attacksRight: true,
  },
  {
    short: 'BIRU',
    scoreName: 'BIRU',
    name: 'Biru Athletic',
    kit: '#2e6fe6',
    kitDark: '#1c4aa3',
    shorts: '#16233f',
    keeperKit: '#ff9f2e',
    numbers: [1, 3, 6, 4, 8, 11, 9],
    names: ['Nara', 'Oka', 'Putra', 'Rian', 'Saka', 'Tio', 'Umar'],
    attacksRight: false,
  },
];

// Difficulty tunes the blue team and both goalkeepers: how fast they run, how
// quickly the keeper reacts, how much aim error their passes and shots carry,
// and how hard the nearest defender presses the ball.
export const DIFFICULTY_LEVELS = [
  { name: 'ROOKIE', speedScale: 0.86, keeperReaction: 0.34, aimError: 0.16, pressRange: 150, decideEvery: 0.34 },
  { name: 'PRO', speedScale: 0.97, keeperReaction: 0.24, aimError: 0.09, pressRange: 210, decideEvery: 0.24 },
  { name: 'LEGEND', speedScale: 1.06, keeperReaction: 0.16, aimError: 0.045, pressRange: 270, decideEvery: 0.17 },
];

export const MATCH_LENGTHS = [
  { label: '2 MIN', seconds: 120 },
  { label: '3 MIN', seconds: 180 },
  { label: '5 MIN', seconds: 300 },
];

export const CUP_STAGES = ['QUARTERFINAL', 'SEMIFINAL', 'CUP FINAL'];

export const BALL_PHYSICS = {
  frictionPerSecond: 0.62,
  airDragPerSecond: 0.9,
  gravity: 520,
  bounceKeep: 0.42,
  postBounceKeep: 0.68,
  dribbleAhead: 21,
  sprintKnockAhead: 34,
};

export const PLAYER_PHYSICS = {
  baseSpeed: 196,
  sprintSpeed: 282,
  acceleration: 1400,
  keeperSpeed: 238,
  staminaDrainPerSecond: 0.16,
  staminaRegenPerSecond: 0.07,
};
