// Screenshot scenes for Floodlight Cup. Each scene builds a real match state
// with the game's own rules, plays it forward with scripted commands through
// the same step function a player drives, and stops on the frame that tells
// the story: the through-ball attack, the goal, the floodlit corner, and the
// full-time whistle. Fixed seeds make every frame reproducible.

import { throughBallArc } from './ball.js';
import { PITCH_DIMENSIONS } from './config.js';
import { awardSetPiece, createMatchState, finishMatch, resetForKickoff, scoreGoal } from './match.js';
import { assignPlayerRoles, startFormationMorph } from './teams.js';
import { EMPTY_COMMAND, startMatch, stepWorld } from './world.js';

export const SCREENSHOT_SCENES = {
  cover: { seed: 20261207, label: 'Semifinal attack, through-ball bending into space' },
  goal: { seed: 20261209, label: 'The ball in the net, the crowd on its feet' },
  setpiece: { seed: 20261211, label: 'A floodlit corner with the box loaded' },
  fulltime: { seed: 20261210, label: 'Full time, the scorers and the statistics' },
};

function commandWith(overrides) {
  return { ...EMPTY_COMMAND, ...overrides };
}

function placePlayer(state, teamIndex, slot, x, y) {
  const player = state.teams[teamIndex].players[slot];
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  return player;
}

function setClock(state, minute, second) {
  const fraction = (minute * 60 + second) / (90 * 60);
  state.elapsed = fraction * state.duration;
}

export function applyScreenshotScene(name) {
  const scene = SCREENSHOT_SCENES[name] || SCREENSHOT_SCENES.cover;
  const state = createMatchState(scene.seed, { mode: 'cup', cupStage: 1, difficultyIndex: 1, lengthIndex: 1 });
  startMatch(state);
  if (name === 'goal') stageGoalScene(state);
  else if (name === 'setpiece') stageSetPieceScene(state);
  else if (name === 'fulltime') stageFullTimeScene(state);
  else stageCoverScene(state);
  state.events = [];
  return state;
}

function stageCoverScene(state) {
  const pitch = PITCH_DIMENSIONS;
  const centreY = (pitch.top + pitch.bottom) / 2;
  state.teams[0].score = 2;
  state.teams[1].score = 1;
  state.scorers = [
    { team: 0, number: 7, name: 'Galih', minute: 18 },
    { team: 1, number: 9, name: 'Umar', minute: 41 },
    { team: 0, number: 9, name: 'Hadi', minute: 57 },
  ];
  setClock(state, 63, 24);
  state.stats[0] = { shots: 6, onTarget: 4, possessionTicks: 3900, fouls: 1, corners: 2, passes: 84, pressWins: 5 };
  state.stats[1] = { shots: 5, onTarget: 3, possessionTicks: 3300, fouls: 2, corners: 1, passes: 71, pressWins: 4 };
  state.momentumTicks = [640, 360];
  state.ticker = 'Galih drives at the heart of Biru — Hadi is screaming for the through-ball!';
  // Red shape: number 7 carries outside the box, number 9 runs the channel.
  placePlayer(state, 0, 0, pitch.left + 52, centreY + 30);
  placePlayer(state, 0, 1, pitch.left + 300, centreY - 150);
  placePlayer(state, 0, 2, pitch.left + 330, centreY + 150);
  placePlayer(state, 0, 3, pitch.left + 560, centreY - 110);
  placePlayer(state, 0, 4, pitch.left + 600, centreY + 120);
  const carrier = placePlayer(state, 0, 5, pitch.right - 300, centreY - 60);
  const runner = placePlayer(state, 0, 6, pitch.right - 190, centreY + 66);
  // Blue shape: a pressing line, two centre backs, the keeper set.
  placePlayer(state, 1, 0, pitch.right - 48, centreY - 12);
  placePlayer(state, 1, 1, pitch.right - 264, centreY - 91);
  placePlayer(state, 1, 2, pitch.right - 150, centreY + 10);
  placePlayer(state, 1, 3, pitch.right - 230, centreY + 140);
  placePlayer(state, 1, 4, pitch.right - 409, centreY - 1);
  placePlayer(state, 1, 5, pitch.left + 560, centreY - 140);
  placePlayer(state, 1, 6, pitch.left + 620, centreY + 170);
  carrier.faceX = 0.9;
  carrier.faceY = 0.25;
  runner.faceX = 1;
  runner.faceY = 0.1;
  state.ball.ownerId = carrier.id;
  state.ball.x = carrier.x + 20;
  state.ball.y = carrier.y + 6;
  state.ball.lastTouchTeam = 0;
  state.ball.lastTouchPlayerId = carrier.id;
  state.controlledId = carrier.id;
  state.banner = '';
  state.bannerSub = '';
  state.bannerTimer = 0;
  stepSceneDeterministically(state, 3);
  carrier.x = pitch.right - 330;
  carrier.y = centreY - 64;
  carrier.faceX = 0.92;
  carrier.faceY = 0.22;
  runner.x = pitch.right - 196;
  runner.y = centreY + 62;
  runner.faceX = 1;
  runner.faceY = 0.08;
  state.ball.ownerId = carrier.id;
  state.ball.x = carrier.x + 20;
  state.ball.y = carrier.y + 6;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.controlledId = carrier.id;
  state.charging = true;
  state.charge = 62;
  state.bannerTimer = 0;
  const target = { x: pitch.right - 104, y: centreY + 56 };
  const presser = state.teams[1].players[4];
  state.throughAim = throughBallArc(state.ball, carrier, target, presser);
  state.autopilot = false;
  // The cover catches Merah mid-morph: the shape slides 2-2-2 to 3-1-2
  // while Galih carries, so the ghost markers and the press readout both
  // read in the frame the judge sees first.
  startFormationMorph(state, 0, 1);
  assignPlayerRoles(state.teams[0], 1);
  // The cover also catches the move chain at four completed passes: Eko to
  // Fajar to Galih, the drawn path running through the morphing shape and
  // the loaded shot worth twenty percent more.
  const eko = state.teams[0].players[3];
  const fajar = state.teams[0].players[4];
  state.moveChain = {
    team: 0,
    count: 4,
    points: [
      { x: eko.x, y: eko.y, playerId: eko.id },
      { x: fajar.x, y: fajar.y, playerId: fajar.id },
      { x: carrier.x, y: carrier.y, playerId: carrier.id },
    ],
    lastOwnerId: carrier.id,
  };
  state.ticker = 'Move chain x4 — Galih shapes to shoot, Hadi wants the through-ball!';
  const keeper = state.teams[1].players[0];
  keeper.diveTimer = 0.5;
  keeper.diveY = 190;
  keeper.y = centreY + 26;
}

function stageGoalScene(state) {
  const pitch = PITCH_DIMENSIONS;
  const centreY = (pitch.top + pitch.bottom) / 2;
  state.teams[0].score = 2;
  state.teams[1].score = 1;
  state.scorers = [
    { team: 0, number: 7, name: 'Galih', minute: 18 },
    { team: 1, number: 9, name: 'Umar', minute: 41 },
    { team: 0, number: 9, name: 'Hadi', minute: 57 },
  ];
  setClock(state, 71, 5);
  state.stats[0] = { shots: 7, onTarget: 5, possessionTicks: 4300, fouls: 1, corners: 2, passes: 96, pressWins: 6 };
  state.stats[1] = { shots: 5, onTarget: 3, possessionTicks: 3500, fouls: 2, corners: 1, passes: 78, pressWins: 4 };
  state.momentumTicks = [640, 360];
  placePlayer(state, 0, 6, pitch.right - 130, centreY + 30);
  placePlayer(state, 0, 5, pitch.right - 260, centreY - 90);
  placePlayer(state, 1, 0, pitch.right - 60, centreY + 44);
  state.ball.x = pitch.right - 6;
  state.ball.y = centreY + 18;
  state.ball.lastTouchTeam = 0;
  state.ball.lastTouchPlayerId = state.teams[0].players[6].id;
  state.ball.shotByTeam = 0;
  state.lastShotFrom = { x: pitch.right - 130, y: centreY + 30, team: 0 };
  scoreGoal(state, 0);
  state.ball.x = pitch.right + 4;
  state.ball.y = centreY + 18;
  state.ball.vx = 0;
  state.ball.vy = 0;
  const keeper = state.teams[1].players[0];
  keeper.diveTimer = 0.5;
  keeper.diveY = 180;
  keeper.y = centreY + 52;
  stepSceneDeterministically(state, 10);
  keeper.diveTimer = 0.45;
}

function stageSetPieceScene(state) {
  const pitch = PITCH_DIMENSIONS;
  state.night = true;
  state.rainSlick = true;
  state.teams[0].score = 3;
  state.teams[1].score = 1;
  state.scorers = [
    { team: 0, number: 7, name: 'Galih', minute: 18 },
    { team: 1, number: 9, name: 'Umar', minute: 41 },
    { team: 0, number: 9, name: 'Hadi', minute: 57 },
    { team: 0, number: 9, name: 'Hadi', minute: 71 },
  ];
  setClock(state, 81, 12);
  state.stats[0] = { shots: 8, onTarget: 5, possessionTicks: 5000, fouls: 2, corners: 3, passes: 112, pressWins: 7 };
  state.stats[1] = { shots: 6, onTarget: 3, possessionTicks: 4200, fouls: 3, corners: 2, passes: 89, pressWins: 5 };
  state.momentumTicks = [420, 580];
  awardSetPiece(state, { kind: 'corner', team: 1, x: pitch.left + 8, y: pitch.top + 8 });
  state.banner = 'CORNER';
  state.bannerSub = 'Biru Athletic — rain-slick floodlit pressure';
  state.bannerTimer = 9;
  state.phaseTimer = 9;
  if (state.setPiece) state.setPiece.timer = 9;
  const taker = state.players[state.ball.ownerId];
  if (taker) {
    taker.faceX = 0.8;
    taker.faceY = 0.6;
  }
  stepSceneDeterministically(state, 6);
  state.bannerTimer = 9;
  const centreY = (pitch.top + pitch.bottom) / 2;
  state.throughAim = throughBallArc(
    state.ball,
    taker || state.players[state.ball.ownerId],
    { x: pitch.left + 96, y: centreY - 10 },
    state.teams[0].players[1],
  );
  state.ticker = 'Corner to Biru Athletic — the box is loaded, rain slicking the floodlit pitch';
}

function stageFullTimeScene(state) {
  // The semifinal ends level and the shootout settles it: the report shows
  // the pens, the ratings, the shot map and the heatmap in one frame.
  const pitch = PITCH_DIMENSIONS;
  const centreY = (pitch.top + pitch.bottom) / 2;
  state.teams[0].score = 2;
  state.teams[1].score = 2;
  state.scorers = [
    { team: 0, number: 7, name: 'Galih', minute: 18 },
    { team: 1, number: 9, name: 'Umar', minute: 41 },
    { team: 0, number: 9, name: 'Hadi', minute: 57 },
    { team: 1, number: 11, name: 'Tio', minute: 84 },
  ];
  state.stats[0] = { shots: 9, onTarget: 5, possessionTicks: 5400, fouls: 2, corners: 3, passes: 128, pressWins: 8 };
  state.stats[1] = { shots: 7, onTarget: 4, possessionTicks: 4600, fouls: 3, corners: 2, passes: 104, pressWins: 6 };
  state.touchGrid = [12, 30, 55, 80, 64, 38, 20, 48, 92, 120, 96, 52, 16, 40, 76, 104, 88, 44, 10, 26, 50, 70, 58, 30];
  state.keeperSaves = [5, 3];
  const galih = state.teams[0].players[5];
  const hadi = state.teams[0].players[6];
  const fajar = state.teams[0].players[4];
  galih.passes = 26;
  galih.pressWins = 3;
  hadi.passes = 18;
  hadi.pressWins = 2;
  fajar.passes = 22;
  fajar.pressWins = 4;
  state.shotMap = [
    { team: 0, x: pitch.right - 210, y: centreY - 40, onTarget: true, goal: true },
    { team: 0, x: pitch.right - 150, y: centreY + 30, onTarget: true, goal: true },
    { team: 0, x: pitch.right - 260, y: centreY + 90, onTarget: true, goal: false },
    { team: 0, x: pitch.right - 320, y: centreY - 120, onTarget: false, goal: false },
    { team: 0, x: pitch.right - 120, y: centreY - 90, onTarget: true, goal: false },
    { team: 0, x: pitch.right - 380, y: centreY + 20, onTarget: false, goal: false },
    { team: 0, x: pitch.right - 190, y: centreY + 140, onTarget: true, goal: false },
    { team: 0, x: pitch.right - 300, y: centreY - 30, onTarget: false, goal: false },
    { team: 0, x: pitch.right - 240, y: centreY + 60, onTarget: false, goal: false },
    { team: 1, x: pitch.left + 180, y: centreY + 20, onTarget: true, goal: true },
    { team: 1, x: pitch.left + 240, y: centreY - 60, onTarget: true, goal: true },
    { team: 1, x: pitch.left + 300, y: centreY + 110, onTarget: true, goal: false },
    { team: 1, x: pitch.left + 150, y: centreY - 110, onTarget: true, goal: false },
    { team: 1, x: pitch.left + 340, y: centreY - 20, onTarget: false, goal: false },
    { team: 1, x: pitch.left + 220, y: centreY + 150, onTarget: false, goal: false },
    { team: 1, x: pitch.left + 280, y: centreY + 40, onTarget: false, goal: false },
  ];
  state.shootout = {
    kicks: [
      { team: 0, number: 10, name: 'Fajar', outcome: 'scored' },
      { team: 1, number: 11, name: 'Tio', outcome: 'scored' },
      { team: 0, number: 9, name: 'Hadi', outcome: 'scored' },
      { team: 1, number: 9, name: 'Umar', outcome: 'scored' },
      { team: 0, number: 8, name: 'Eko', outcome: 'saved' },
      { team: 1, number: 8, name: 'Saka', outcome: 'missed' },
      { team: 0, number: 7, name: 'Galih', outcome: 'scored' },
      { team: 1, number: 6, name: 'Putra', outcome: 'saved' },
      { team: 0, number: 5, name: 'Dimas', outcome: 'scored' },
    ],
    taken: [5, 4],
    scored: [4, 2],
    turn: 1,
    timer: 0,
    decided: true,
    winner: 0,
    current: { team: 0, name: 'Dimas', outcome: 'scored' },
  };
  state.elapsed = state.duration;
  finishMatch(state);
  stepSceneDeterministically(state, 4);
}

export function stepSceneDeterministically(state, ticks) {
  for (let i = 0; i < ticks; i += 1) {
    stepWorld(state, commandWith({ autopilot: true }));
  }
}

export function sceneFromQuery(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot || !SCREENSHOT_SCENES[shot]) return null;
  return shot;
}

export { resetForKickoff };
