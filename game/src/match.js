// Match flow for Floodlight Cup: the state one match lives in, the clock that
// turns real seconds into a 90-minute reading, goals and kickoff resets, the
// set pieces the referee awards, the cup progression from quarterfinal to
// final, and the statistics the full-time screen reports.

import { createBall } from './ball.js';
import { CUP_STAGES, MATCH_LENGTHS, PITCH_DIMENSIONS } from './config.js';
import { createMoveChain } from './movechain.js';
import { startShootout } from './shootout.js';
import { createTeamFormation } from './teams.js';
import { forkRandomStream } from './random.js';

export function createMatchState(seed, options) {
  const opts = options || {};
  const teams = [
    createTeamFormation(0, opts.formationIndex || 0),
    createTeamFormation(1, opts.opponentFormationIndex === undefined ? 1 : opts.opponentFormationIndex),
  ];
  const state = {
    seed,
    random: forkRandomStream(seed, 1),
    cosmeticRandom: forkRandomStream(seed, 2),
    teams,
    players: [...teams[0].players, ...teams[1].players],
    ball: createBall(),
    phase: 'menu',
    phaseTimer: 0,
    elapsed: 0,
    duration: MATCH_LENGTHS[opts.lengthIndex === undefined ? 1 : opts.lengthIndex].seconds,
    lengthIndex: opts.lengthIndex === undefined ? 1 : opts.lengthIndex,
    difficultyIndex: opts.difficultyIndex === undefined ? 1 : opts.difficultyIndex,
    mode: opts.mode || 'cup',
    cupStage: opts.cupStage || 0,
    cupWon: false,
    controlledId: 9,
    charge: 0,
    charging: false,
    throughAim: null,
    banner: '',
    bannerSub: '',
    bannerTimer: 0,
    setPiece: null,
    kickoffTeam: 0,
    lastScorer: null,
    possessionGrace: 0,
    graceTeam: -1,
    crowdExcitement: 0,
    confetti: [],
    events: [],
    stats: [
      { shots: 0, onTarget: 0, possessionTicks: 0, fouls: 0, corners: 0, passes: 0, pressWins: 0 },
      { shots: 0, onTarget: 0, possessionTicks: 0, fouls: 0, corners: 0, passes: 0, pressWins: 0 },
    ],
    touchGrid: new Array(24).fill(0),
    scorers: [],
    moveChain: createMoveChain(),
    keeperSaves: [0, 0],
    shotMap: [],
    lastShotFrom: null,
    shootout: null,
    rainSlick: (opts.cupStage || 0) === 2,
    night: (opts.cupStage || 0) === 2,
    tick: 0,
    ticker: 'Kickoff — Merah attacks right, shape the move and play the through-ball',
    momentumTicks: [0, 0],
    formationMorph: null,
  };
  resetForKickoff(state, 0);
  state.phase = 'menu';
  return state;
}

export function matchClock(state) {
  const fraction = Math.min(1, state.elapsed / state.duration);
  const totalSeconds = Math.floor(fraction * 90 * 60);
  const minute = Math.floor(totalSeconds / 60);
  const second = totalSeconds % 60;
  return {
    minute,
    second,
    text: `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`,
    minuteLabel: `${minute}'`,
    halfLabel: minute >= 45 ? '2ND HALF' : '1ST HALF',
  };
}

// The defensive line of the team without the ball: the x of its deepest
// outfield defender, drawn on the pitch so the space behind it reads at a
// glance. There is no offside whistle in Floodlight Cup; the line is the
// tactical reference the through-ball is played beyond.
export function defensiveLineX(state, defendingTeamIndex) {
  const team = state.teams[defendingTeamIndex];
  const outfield = team.players.filter((player) => player.role !== 'GK');
  if (team.identity.attacksRight) {
    return Math.min(...outfield.map((player) => player.x));
  }
  return Math.max(...outfield.map((player) => player.x));
}

export function cupProgression(state) {
  return {
    stageIndex: state.cupStage,
    stageName: state.mode === 'cup' ? CUP_STAGES[state.cupStage] : 'FRIENDLY',
    isFinal: state.mode === 'cup' && state.cupStage === 2,
    stages: CUP_STAGES,
  };
}

export function resetForKickoff(state, teamToKickOff) {
  for (const team of state.teams) {
    for (const player of team.players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.lungeTimer = 0;
      player.slideTimer = 0;
      player.diveTimer = 0;
      player.holdTimer = 0;
    }
  }
  const centreX = (PITCH_DIMENSIONS.left + PITCH_DIMENSIONS.right) / 2;
  const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  state.ball.x = centreX;
  state.ball.y = centreY;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.throughTarget = null;
  state.ball.shotByTeam = -1;
  const taker = state.teams[teamToKickOff].players.find((player) => player.role === 'FWD');
  taker.x = centreX + (teamToKickOff === 0 ? -16 : 16);
  taker.y = centreY;
  state.ball.ownerId = taker.id;
  state.ball.lastTouchTeam = teamToKickOff;
  state.ball.lastTouchPlayerId = taker.id;
  state.kickoffTeam = teamToKickOff;
  state.charge = 0;
  state.charging = false;
  state.throughAim = null;
  state.controlledId = teamToKickOff === 0 ? taker.id : nearestOutfieldToBall(state, 0).id;
}

export function nearestOutfieldToBall(state, teamIndex) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of state.teams[teamIndex].players) {
    if (player.role === 'GK') continue;
    const distance = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

export function scoreGoal(state, scoringTeam) {
  const team = state.teams[scoringTeam];
  team.score += 1;
  const scorerId = state.ball.lastTouchPlayerId;
  const scorer = state.players.find((player) => player.id === scorerId) || team.players[6];
  const clock = matchClock(state);
  state.scorers.push({ team: scoringTeam, number: scorer.number, name: scorer.name, minute: clock.minute });
  state.lastScorer = { team: scoringTeam, number: scorer.number, name: scorer.name, minute: clock.minute };
  state.phase = 'goal';
  state.phaseTimer = 2.6;
  state.banner = `GOAL! ${team.identity.short} ${state.teams[0].score}-${state.teams[1].score}`;
  state.bannerSub = `No.${scorer.number} ${scorer.name}  ${clock.minute}'`;
  state.bannerTimer = 2.6;
  state.crowdExcitement = 1;
  state.ticker = `GOAL! No.${scorer.number} ${scorer.name} scores at ${clock.minute}' — the crowd is on its feet`;
  state.events.push({ kind: 'goal', team: scoringTeam });
  markShotGoal(state);
  spawnConfetti(state, scoringTeam);
  state.ball.ownerId = -1;
  state.ball.vx *= 0.2;
  state.ball.vy *= 0.2;
}

export function spawnConfetti(state, teamIndex) {
  const goalX = teamIndex === 0 ? PITCH_DIMENSIONS.right : PITCH_DIMENSIONS.left;
  const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  const colours = teamIndex === 0 ? ['#e63b2e', '#ffd23e', '#f4f1e8'] : ['#2e6fe6', '#9b5de5', '#f4f1e8'];
  for (let i = 0; i < 70; i += 1) {
    state.confetti.push({
      x: goalX + (state.cosmeticRandom() - 0.5) * 60,
      y: centreY + (state.cosmeticRandom() - 0.5) * 160,
      vx: (state.cosmeticRandom() - 0.5) * 130,
      vy: -60 - state.cosmeticRandom() * 160,
      life: 1.6 + state.cosmeticRandom(),
      colour: colours[i % colours.length],
      size: 4 + state.cosmeticRandom() * 5,
      spin: state.cosmeticRandom() * 6.28,
    });
  }
}

export function awardSetPiece(state, award) {
  state.setPiece = { ...award, timer: 1.5, taken: false };
  state.phase = 'setpiece';
  state.phaseTimer = 1.5;
  const labels = { corner: 'CORNER', throw: 'THROW-IN', goalkick: 'GOAL KICK', freekick: 'FREE KICK' };
  state.banner = labels[award.kind] || 'SET PIECE';
  state.bannerSub = state.teams[award.team].identity.name;
  state.bannerTimer = 1.5;
  if (award.kind === 'corner') state.stats[award.team].corners += 1;
  const tickerLines = {
    corner: `Corner to ${state.teams[award.team].identity.name} — the box is loaded, watch the near post`,
    throw: `Throw-in to ${state.teams[award.team].identity.name} — keep the shape and play out`,
    goalkick: `Goal kick — ${state.teams[award.team].identity.name} reset and build again`,
    freekick: `Free kick to ${state.teams[award.team].identity.name} — the slide tackle was late`,
  };
  state.ticker = tickerLines[award.kind] || state.ticker;
  placeBallForSetPiece(state, award);
  state.events.push({ kind: 'whistle' });
}

export function awardCornerKick(state, teamIndex, atTop) {
  const attackingRight = state.teams[teamIndex].identity.attacksRight;
  awardSetPiece(state, {
    kind: 'corner',
    team: teamIndex,
    x: attackingRight ? PITCH_DIMENSIONS.right - 8 : PITCH_DIMENSIONS.left + 8,
    y: atTop ? PITCH_DIMENSIONS.top + 8 : PITCH_DIMENSIONS.bottom - 8,
  });
}

export function awardFreeKick(state, teamIndex, x, y) {
  state.stats[1 - teamIndex].fouls += 1;
  awardSetPiece(state, { kind: 'freekick', team: teamIndex, x, y });
}

export function placeBallForSetPiece(state, award) {
  state.ball.x = award.x;
  state.ball.y = award.y;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.shotByTeam = -1;
  state.ball.throughTarget = null;
  const taker = chooseSetPieceTaker(state, award);
  taker.x = award.x + (award.team === 0 ? -14 : 14);
  taker.y = award.y;
  taker.vx = 0;
  taker.vy = 0;
  state.ball.ownerId = taker.id;
  state.ball.lastTouchTeam = award.team;
  state.ball.lastTouchPlayerId = taker.id;
  if (award.team === 0) state.controlledId = taker.id;
  arrangeSetPiecePositions(state, award);
}

function chooseSetPieceTaker(state, award) {
  const team = state.teams[award.team];
  if (award.kind === 'goalkick') return team.players[0];
  let best = null;
  let bestDistance = Infinity;
  for (const player of team.players) {
    if (player.role === 'GK') continue;
    const distance = Math.hypot(player.x - award.x, player.y - award.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

function arrangeSetPiecePositions(state, award) {
  if (award.kind !== 'corner' && award.kind !== 'freekick') return;
  const defendingTeam = 1 - award.team;
  const goalX = defendingTeam === 0 ? PITCH_DIMENSIONS.left : PITCH_DIMENSIONS.right;
  const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  const inward = defendingTeam === 0 ? 1 : -1;
  const spots = [
    [58, -102], [58, 102], [104, -48], [104, 48], [142, 0], [192, -118],
  ];
  let spotIndex = 0;
  for (const player of state.teams[defendingTeam].players) {
    if (player.role === 'GK') continue;
    const spot = spots[spotIndex % spots.length];
    player.x = goalX + inward * spot[0];
    player.y = centreY + spot[1];
    spotIndex += 1;
  }
  spotIndex = 0;
  const attackers = state.teams[award.team].players.filter(
    (player) => player.role !== 'GK' && player.id !== state.ball.ownerId,
  );
  attackers.forEach((player, index) => {
    if (index === attackers.length - 1) {
      // One attacker stays near halfway, ready for the counter.
      player.x = (PITCH_DIMENSIONS.left + PITCH_DIMENSIONS.right) / 2;
      player.y = centreY + 90;
      return;
    }
    const spot = spots[(spotIndex + 2) % spots.length];
    player.x = goalX + inward * (spot[0] + 38);
    player.y = centreY + spot[1] * 0.88;
    spotIndex += 1;
  });
}

export function computeMatchStats(state) {
  const totalPossession = Math.max(1, state.stats[0].possessionTicks + state.stats[1].possessionTicks);
  return state.stats.map((row) => ({
    shots: row.shots,
    onTarget: row.onTarget,
    possession: Math.round((row.possessionTicks / totalPossession) * 100),
    fouls: row.fouls,
    corners: row.corners,
    passes: row.passes || 0,
    pressWins: row.pressWins || 0,
  }));
}

// The touch heatmap: a 6x4 grid over the pitch counting where the ball
// lived while a side held it, drawn on the full-time report.
export function recordTouchHeat(state) {
  if (state.ball.ownerId < 0) return;
  const pitch = PITCH_DIMENSIONS;
  const col = Math.min(5, Math.max(0, Math.floor(((state.ball.x - pitch.left) / (pitch.right - pitch.left)) * 6)));
  const row = Math.min(3, Math.max(0, Math.floor(((state.ball.y - pitch.top) / (pitch.bottom - pitch.top)) * 4)));
  state.touchGrid[row * 6 + col] += 1;
}

export function touchHeatmapCells(state) {
  const peak = Math.max(1, ...state.touchGrid);
  return state.touchGrid.map((value) => value / peak);
}

// A press win: a tackle won in the opponent's half, where the press traps
// the carrier instead of merely containing him.
export function recordPressWin(state, tackler) {
  const centreX = (PITCH_DIMENSIONS.left + PITCH_DIMENSIONS.right) / 2;
  const inOpponentHalf = tackler.team === 0 ? tackler.x > centreX : tackler.x < centreX;
  if (inOpponentHalf) {
    state.stats[tackler.team].pressWins += 1;
    tackler.pressWins = (tackler.pressWins || 0) + 1;
  }
}

// Every shot leaves a mark: where it was struck from, whether it troubled
// the keeper, and the trail origin the goal replay draws back to.
export function recordShot(state, shooter, onTarget) {
  state.shotMap.push({ team: shooter.team, x: shooter.x, y: shooter.y, onTarget: Boolean(onTarget), goal: false });
  state.lastShotFrom = { x: shooter.x, y: shooter.y, team: shooter.team };
}

export function markShotGoal(state) {
  for (let i = state.shotMap.length - 1; i >= 0; i -= 1) {
    if (!state.shotMap[i].goal) {
      state.shotMap[i].goal = true;
      state.shotMap[i].onTarget = true;
      return;
    }
  }
}

// Match ratings out of ten for every player: goals weigh most, then the
// work that shaped the game — passes in the chain, press wins, keeper
// saves — with a small lift for the winning side.
export function computePlayerRatings(state) {
  const result = fullTimeResult(state);
  const goals = new Map();
  for (const scorer of state.scorers) {
    const key = `${scorer.team}-${scorer.number}`;
    goals.set(key, (goals.get(key) || 0) + 1);
  }
  return state.players.map((player) => {
    const scored = goals.get(`${player.team}-${player.number}`) || 0;
    let rating = 6.0 + scored * 1.1;
    rating += Math.min(0.6, (player.passes || 0) * 0.02);
    rating += Math.min(0.6, (player.pressWins || 0) * 0.15);
    if (player.role === 'GK') rating += Math.min(0.8, (state.keeperSaves[player.team] || 0) * 0.2);
    if (player.team === result.winner) rating += 0.3;
    return {
      team: player.team,
      number: player.number,
      name: player.name,
      role: player.role,
      goals: scored,
      rating: Math.max(5.5, Math.min(9.9, rating)).toFixed(1),
    };
  }).sort((a, b) => Number(b.rating) - Number(a.rating) || b.goals - a.goals);
}

export function topPlayerRatings(state, count) {
  return computePlayerRatings(state).slice(0, count || 3);
}

export function fullTimeResult(state) {
  const red = state.teams[0].score;
  const blue = state.teams[1].score;
  const pens = state.shootout && state.shootout.decided ? state.shootout : null;
  const winner = pens ? pens.winner : red > blue ? 0 : blue > red ? 1 : -1;
  let headline;
  if (pens) headline = `${red}-${blue} — ${winner === 0 ? 'MERAH' : 'BIRU'} WIN ${pens.scored[0]}-${pens.scored[1]} ON PENS`;
  else if (winner === 0) headline = `FULL TIME — MERAH WIN ${red}-${blue}`;
  else if (winner === 1) headline = `FULL TIME — BIRU WIN ${blue}-${red}`;
  else headline = `FULL TIME — DRAW ${red}-${blue}`;
  let cupLine = '';
  if (state.mode === 'cup') {
    if (winner === 0 && state.cupStage < 2) cupLine = `TO THE ${CUP_STAGES[state.cupStage + 1]}`;
    else if (winner === 0) cupLine = 'CUP CHAMPIONS — TROPHY LIFTED';
    else if (winner === 1) cupLine = 'KNOCKED OUT OF THE CUP';
    else cupLine = 'DRAW — PLAY IT AGAIN';
  }
  return { winner, headline, cupLine, stats: computeMatchStats(state) };
}

// Player of the match: the highest-rated player of the game, from the same
// ratings table the full-time report prints.
export function playerOfTheMatch(state) {
  const best = topPlayerRatings(state, 1)[0];
  return { ...best, label: `PLAYER OF THE MATCH — No.${best.number} ${best.name} ${best.rating}` };
}

// The cup bracket as the full-time screen shows it: stages already won,
// the stage just played, and the one still to come.
export function cupBracket(state) {
  return CUP_STAGES.map((stage, index) => ({
    stage,
    state: index < state.cupStage ? 'won' : index === state.cupStage ? 'played' : 'next',
  }));
}

export function finishMatch(state) {
  // A drawn cup tie goes to the spot before any full-time screen: the
  // shootout settles who lifts the tie, then this runs again for real.
  const drawn = state.teams[0].score === state.teams[1].score;
  if (state.mode === 'cup' && drawn && !(state.shootout && state.shootout.decided)) {
    startShootout(state);
    return;
  }
  state.phase = 'fulltime';
  state.phaseTimer = 0;
  const result = fullTimeResult(state);
  state.banner = result.headline;
  state.bannerSub = result.cupLine;
  state.bannerTimer = 999;
  state.events.push({ kind: 'fulltime', winner: result.winner });
  if (result.winner === 0 && state.mode === 'cup' && state.cupStage === 2) {
    state.cupWon = true;
    spawnConfetti(state, 0);
    state.crowdExcitement = 1;
  }
}
