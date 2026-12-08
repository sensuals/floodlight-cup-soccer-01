// Penalty shootouts for drawn cup ties in Floodlight Cup: five kicks each
// from the spot, the keeper guessing a side, sudden death when the five
// rounds cannot split them. A drawn knockout tie is settled here, never by
// replaying the whole match.

import { PITCH_DIMENSIONS } from './config.js';

const KICKS_EACH = 5;
const KICK_SECONDS = 1.15;

export function startShootout(state) {
  state.phase = 'shootout';
  state.phaseTimer = 0;
  state.shootout = {
    kicks: [],
    taken: [0, 0],
    scored: [0, 0],
    turn: 0,
    timer: 0.8,
    decided: false,
    winner: -1,
    current: null,
  };
  state.banner = 'PENALTY SHOOTOUT';
  state.bannerSub = 'Five kicks each — the cup tie rides on the spot';
  state.bannerTimer = 999;
  state.ticker = 'Level at full time — penalties decide the cup tie';
  state.events.push({ kind: 'whistle' });
  arrangeShootoutPositions(state);
}

export function shootoutTaker(state, teamIndex, kickIndex) {
  const takers = state.teams[teamIndex].players
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => b.number - a.number);
  return takers[kickIndex % takers.length];
}

export function shootoutDecided(shootout) {
  const [redTaken, blueTaken] = shootout.taken;
  const [red, blue] = shootout.scored;
  const redLeft = Math.max(0, KICKS_EACH - redTaken);
  const blueLeft = Math.max(0, KICKS_EACH - blueTaken);
  if (redTaken >= KICKS_EACH && blueTaken >= KICKS_EACH) {
    return redTaken === blueTaken && red !== blue;
  }
  if (red > blue + blueLeft) return true;
  if (blue > red + redLeft) return true;
  return false;
}

export function stepShootout(state, dt) {
  const shootout = state.shootout;
  if (!shootout || shootout.decided) return;
  shootout.timer -= dt;
  if (shootout.timer > 0) return;
  const team = shootout.turn;
  const taker = shootoutTaker(state, team, shootout.taken[team]);
  const keeper = state.teams[1 - team].players[0];
  const outcome = takeShootoutKick(state, taker, keeper);
  shootout.taken[team] += 1;
  if (outcome === 'scored') shootout.scored[team] += 1;
  shootout.kicks.push({ team, number: taker.number, name: taker.name, outcome });
  shootout.current = { team, name: taker.name, outcome };
  const words = outcome === 'scored' ? 'scores' : outcome === 'saved' ? 'is saved' : 'misses';
  state.banner = `PENS ${shootout.scored[0]}-${shootout.scored[1]}`;
  state.bannerSub = `No.${taker.number} ${taker.name} ${words}`;
  state.ticker = `Penalty ${shootout.taken[0] + shootout.taken[1]}: ${taker.name} ${words} — pens ${shootout.scored[0]}-${shootout.scored[1]}`;
  state.events.push({ kind: outcome === 'scored' ? 'shot' : 'whistle' });
  if (shootoutDecided(shootout)) {
    shootout.decided = true;
    shootout.winner = shootout.scored[0] > shootout.scored[1] ? 0 : 1;
    return;
  }
  shootout.turn = 1 - shootout.turn;
  shootout.timer = KICK_SECONDS;
  arrangeShootoutPositions(state);
}

// One kick from the spot: the taker picks a corner, the keeper picks a
// side, and the same seeded stream that runs the match settles it.
export function takeShootoutKick(state, taker, keeper) {
  const aimSide = state.random() < 0.5 ? -1 : 1;
  const diveSide = state.random() < 0.5 ? -1 : 1;
  const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  const goalX = taker.team === 0 ? PITCH_DIMENSIONS.right : PITCH_DIMENSIONS.left;
  const spotX = taker.team === 0 ? PITCH_DIMENSIONS.right - 150 : PITCH_DIMENSIONS.left + 150;
  taker.x = spotX;
  taker.y = centreY;
  taker.faceX = taker.team === 0 ? 1 : -1;
  taker.faceY = 0;
  keeper.x = goalX + (keeper.team === 0 ? 34 : -34);
  keeper.y = centreY + diveSide * 30;
  keeper.diveTimer = 0.55;
  keeper.diveY = diveSide * 160;
  state.ball.ownerId = -1;
  state.ball.x = goalX + (taker.team === 0 ? 4 : -4);
  state.ball.y = centreY + aimSide * (PITCH_DIMENSIONS.goalMouthHalf - 14);
  state.ball.z = 8;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.lastTouchTeam = taker.team;
  state.ball.lastTouchPlayerId = taker.id;
  if (state.random() < 0.08) {
    state.ball.y = centreY + aimSide * (PITCH_DIMENSIONS.goalMouthHalf + 26);
    return 'missed';
  }
  if (diveSide === aimSide && state.random() < 0.62) {
    state.ball.x = goalX + (keeper.team === 0 ? 52 : -52);
    state.ball.y = keeper.y;
    state.keeperSaves[keeper.team] += 1;
    return 'saved';
  }
  return 'scored';
}

export function arrangeShootoutPositions(state) {
  const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  const centreX = (PITCH_DIMENSIONS.left + PITCH_DIMENSIONS.right) / 2;
  const shootout = state.shootout;
  const taker = shootoutTaker(state, shootout.turn, shootout.taken[shootout.turn]);
  const keeper = state.teams[1 - shootout.turn].players[0];
  const spotX = taker.team === 0 ? PITCH_DIMENSIONS.right - 150 : PITCH_DIMENSIONS.left + 150;
  taker.x = spotX - (taker.team === 0 ? 18 : -18);
  taker.y = centreY;
  taker.faceX = taker.team === 0 ? 1 : -1;
  taker.faceY = 0;
  keeper.x = (keeper.team === 0 ? PITCH_DIMENSIONS.left + 34 : PITCH_DIMENSIONS.right - 34);
  keeper.y = centreY;
  keeper.diveTimer = 0;
  state.ball.ownerId = -1;
  state.ball.x = spotX;
  state.ball.y = centreY;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  for (const player of state.players) {
    if (player.id === taker.id || player.id === keeper.id) continue;
    player.x = centreX + (player.team === 0 ? -30 : 30);
    player.y = centreY - 150 + player.slot * 48;
    player.vx = 0;
    player.vy = 0;
  }
  state.controlledId = taker.team === 0 ? taker.id : state.controlledId;
}

export function shootoutSummary(state) {
  const shootout = state.shootout;
  if (!shootout) return '';
  const marks = shootout.kicks.map((kick) => `${kick.name} ${kick.outcome === 'scored' ? '✓' : '✗'}`);
  return `PENS ${shootout.scored[0]}-${shootout.scored[1]}  ${marks.join('  ')}`;
}
