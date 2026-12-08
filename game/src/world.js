// The match world of Floodlight Cup: one fixed step reads the player's
// command, runs both teams' intelligence, moves the ball and the bodies,
// settles tackles, goals and set pieces, and advances the clock until the
// final whistle. The renderer only ever reads this state.

import { keeperHandlesBall, tackleDecision, throughBallTarget, updateTeamAI, choosePassTarget } from './ai.js';
import { dribbleBall, kickBall, throughBallArc, updateBallPhysics } from './ball.js';
import { DIFFICULTY_LEVELS, PITCH_DIMENSIONS, PLAYER_PHYSICS, STEP } from './config.js';
import {
  awardFreeKick,
  awardSetPiece,
  finishMatch,
  matchClock,
  nearestOutfieldToBall,
  recordPressWin,
  recordShot,
  recordTouchHeat,
  resetForKickoff,
  scoreGoal,
} from './match.js';
import { moveChainBonus, recordChainPass, spendMoveChain, updateMoveChain } from './movechain.js';
import { stepShootout } from './shootout.js';
import {
  applySlideTackle,
  checkGoalLine,
  checkOutOfBounds,
  clampPlayersToPitch,
  resolvePlayerBallCollisions,
  resolvePostCollisions,
  separatePlayers,
} from './physics.js';
import { assignPlayerRoles, startFormationMorph } from './teams.js';

export function createMatchWorld(state) {
  return {
    state,
    step(command) {
      stepWorld(state, command || EMPTY_COMMAND);
    },
  };
}

export const EMPTY_COMMAND = {
  mx: 0, my: 0, sprint: false,
  pass: false, throughHeld: false, throughReleased: false,
  shootHeld: false, shootReleased: false,
  tackle: false, slideHeld: false,
  switchPlayer: false, tactical: false,
  pause: false, confirm: false, restart: false,
  aimX: 0, aimY: 0, hasAim: false,
};

function controlledPlayer(state) {
  return state.players[state.controlledId];
}

function moveControlled(state, command, dt) {
  const player = controlledPlayer(state);
  if (!player || player.role === 'GK') return;
  const ball = state.ball;
  const hasBall = ball.ownerId === player.id;
  const sprinting = command.sprint && player.stamina > 0.05;
  const speed = (sprinting ? PLAYER_PHYSICS.sprintSpeed : PLAYER_PHYSICS.baseSpeed) * (hasBall ? 0.94 : 1);
  const length = Math.hypot(command.mx, command.my);
  if (length > 0.05) {
    player.vx = (command.mx / length) * speed;
    player.vy = (command.my / length) * speed;
    player.faceX = command.mx / length;
    player.faceY = command.my / length;
  } else {
    player.vx *= 0.72;
    player.vy *= 0.72;
    if (command.hasAim) {
      const dx = command.aimX - player.x;
      const dy = command.aimY - player.y;
      const aimLength = Math.hypot(dx, dy);
      if (aimLength > 8) {
        player.faceX = dx / aimLength;
        player.faceY = dy / aimLength;
      }
    }
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.runPhase += Math.hypot(player.vx, player.vy) * dt * 0.045;
  if (sprinting && length > 0.05) player.stamina = Math.max(0, player.stamina - PLAYER_PHYSICS.staminaDrainPerSecond * dt);
  else player.stamina = Math.min(1, player.stamina + PLAYER_PHYSICS.staminaRegenPerSecond * dt);
  player.sprinting = sprinting;
}

function aimDirection(state, player, command) {
  if (command.hasAim) {
    const dx = command.aimX - player.x;
    const dy = command.aimY - player.y;
    if (Math.hypot(dx, dy) > 10) return { x: dx, y: dy };
  }
  return { x: player.faceX, y: player.faceY };
}

function playerPass(state, command) {
  const player = controlledPlayer(state);
  const aim = aimDirection(state, player, command);
  const mate = choosePassTarget(state, player, aim.x, aim.y);
  if (!mate) return;
  const lead = { x: mate.x + mate.vx * 0.35, y: mate.y + mate.vy * 0.35 };
  const distance = Math.hypot(lead.x - player.x, lead.y - player.y);
  kickBall(state.ball, player, lead.x - player.x, lead.y - player.y, Math.min(580, 240 + distance * 1.2), 0);
  state.stats[player.team].passes += 1;
  recordChainPass(state, player);
  state.ball.targetId = mate.id;
  state.events.push({ kind: 'kick' });
}

function playerThroughBall(state) {
  const player = controlledPlayer(state);
  const through = throughBallTarget(state, player);
  if (!through) {
    playerPass(state, EMPTY_COMMAND);
    return;
  }
  const distance = Math.hypot(through.x - player.x, through.y - player.y);
  kickBall(state.ball, player, through.x - player.x, through.y - player.y, Math.min(620, 260 + distance * 1.15), 0);
  state.stats[player.team].passes += 1;
  recordChainPass(state, player);
  state.ball.targetId = through.runner.id;
  state.ball.throughTarget = { x: through.x, y: through.y };
  state.ticker = `Through-ball from ${player.name} — ${through.runner.name} is in behind the last line!`;
  state.events.push({ kind: 'kick' });
}

function playerShoot(state, command) {
  const player = controlledPlayer(state);
  const aim = aimDirection(state, player, command);
  const charge = state.charge;
  const goalY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  let dirX = aim.x;
  let dirY = aim.y;
  if (!command.hasAim) {
    dirX = PITCH_DIMENSIONS.right - player.x;
    dirY = goalY - player.y;
  }
  const chain = moveChainBonus(state);
  const spread = (charge > 78 ? (state.random() - 0.5) * 0.16 : (state.random() - 0.5) * 0.03) * chain.spreadScale;
  const angle = Math.atan2(dirY, dirX) + spread;
  const power = (470 + charge * 4.6) * (1 + chain.powerPercent / 100);
  const lift = charge > 55 ? (charge - 55) * 3.4 : 0;
  kickBall(state.ball, player, Math.cos(angle), Math.sin(angle), power, lift);
  state.ball.shotByTeam = 0;
  state.stats[0].shots += 1;
  const crossesY = player.y + Math.tan(angle) * (PITCH_DIMENSIONS.right - player.x);
  const onTarget = Math.abs(crossesY - goalY) < PITCH_DIMENSIONS.goalMouthHalf && lift < PITCH_DIMENSIONS.crossbarHeight + 30;
  if (onTarget) state.stats[0].onTarget += 1;
  recordShot(state, player, onTarget);
  if (chain.powerPercent > 0) {
    state.ticker = `Struck off a ${chain.passes}-pass move — the chain loads the shot +${chain.powerPercent}%!`;
  }
  spendMoveChain(state);
  state.events.push({ kind: 'shot' });
  state.charge = 0;
  state.charging = false;
}

function playerTackle(state, command) {
  const player = controlledPlayer(state);
  const ball = state.ball;
  if (ball.ownerId < 0 || state.players[ball.ownerId].team !== 1) return;
  if (player.tackleCooldown > 0) return;
  const carrier = state.players[ball.ownerId];
  const distance = Math.hypot(carrier.x - player.x, carrier.y - player.y);
  if (command.slideHeld) {
    player.slideTimer = 0.32;
    player.lungeX = (carrier.x - player.x) * 3.4;
    player.lungeY = (carrier.y - player.y) * 3.4;
    player.tackleCooldown = 0.8;
    const outcome = applySlideTackle(player, carrier, ball);
    if (outcome === 'won') {
      ball.ownerId = player.id;
      ball.lastTouchTeam = 0;
      ball.lastTouchPlayerId = player.id;
      state.possessionGrace = 0.35;
      state.graceTeam = 0;
      recordPressWin(state, player);
      state.events.push({ kind: 'tackle' });
    } else if (outcome === 'foul') {
      awardFreeKick(state, 1, carrier.x, carrier.y);
    }
    return;
  }
  player.lungeTimer = 0.2;
  player.lungeX = (carrier.x - player.x) * 2.6;
  player.lungeY = (carrier.y - player.y) * 2.6;
  player.tackleCooldown = 0.55;
  if (distance < 52) {
    ball.ownerId = player.id;
    ball.lastTouchTeam = 0;
    ball.lastTouchPlayerId = player.id;
    state.possessionGrace = 0.35;
    state.graceTeam = 0;
    recordPressWin(state, player);
    state.events.push({ kind: 'tackle' });
  }
}

function aiTackles(state) {
  const ball = state.ball;
  if (ball.ownerId < 0) return;
  const carrier = state.players[ball.ownerId];
  for (const defender of state.teams[1 - carrier.team].players) {
    if (defender.role === 'GK') continue;
    if (!state.autopilot && defender.team === 0 && defender.id === state.controlledId) continue;
    if (!tackleDecision(state, defender, carrier)) continue;
    defender.lungeTimer = 0.2;
    defender.lungeX = (carrier.x - defender.x) * 2.6;
    defender.lungeY = (carrier.y - defender.y) * 2.6;
    defender.tackleCooldown = 0.9;
    const slide = state.random() < 0.16;
    if (slide) {
      defender.slideTimer = 0.32;
      const outcome = applySlideTackle(defender, carrier, ball);
      if (outcome === 'won') {
        ball.ownerId = defender.id;
        ball.lastTouchTeam = defender.team;
        ball.lastTouchPlayerId = defender.id;
        state.possessionGrace = 0.35;
        state.graceTeam = defender.team;
        recordPressWin(state, defender);
        state.events.push({ kind: 'tackle' });
        return;
      }
      if (outcome === 'foul') {
        awardFreeKick(state, carrier.team, carrier.x, carrier.y);
        return;
      }
    } else if (state.random() < 0.72) {
      ball.ownerId = defender.id;
      ball.lastTouchTeam = defender.team;
      ball.lastTouchPlayerId = defender.id;
      state.possessionGrace = 0.35;
      state.graceTeam = defender.team;
      recordPressWin(state, defender);
      state.events.push({ kind: 'tackle' });
      return;
    }
  }
}

function updateControlledSelection(state, command) {
  const ball = state.ball;
  if (ball.ownerId >= 0 && state.players[ball.ownerId].team === 0) {
    state.controlledId = ball.ownerId;
    return;
  }
  if (command.switchPlayer) {
    const candidates = state.teams[0].players
      .filter((player) => player.role !== 'GK' && player.id !== state.controlledId)
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
    if (candidates[0]) state.controlledId = candidates[0].id;
    return;
  }
  const current = controlledPlayer(state);
  const nearest = nearestOutfieldToBall(state, 0);
  if (current && nearest && current.id !== nearest.id) {
    const currentDistance = Math.hypot(current.x - ball.x, current.y - ball.y);
    const nearestDistance = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
    if (nearestDistance < currentDistance - 55) state.controlledId = nearest.id;
  }
}

function takeSetPiece(state, dt) {
  const piece = state.setPiece;
  if (!piece || piece.taken) return;
  piece.timer -= dt;
  if (piece.timer > 0) return;
  piece.taken = true;
  state.phase = 'play';
  state.setPiece = null;
  const ball = state.ball;
  const taker = ball.ownerId >= 0 ? state.players[ball.ownerId] : null;
  if (!taker) return;
  if (taker.team === 0 && !state.autopilot) return;
  const goalY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  if (piece.kind === 'corner') {
    const targetX = taker.team === 0 ? PITCH_DIMENSIONS.right - 95 : PITCH_DIMENSIONS.left + 95;
    kickBall(ball, taker, targetX - taker.x, goalY - taker.y, 520, 120);
    ball.targetId = -1;
    state.events.push({ kind: 'kick' });
    return;
  }
  if (piece.kind === 'freekick') {
    const goalX = taker.team === 0 ? PITCH_DIMENSIONS.right : PITCH_DIMENSIONS.left;
    const distance = Math.hypot(goalX - taker.x, goalY - taker.y);
    if (distance < 340) {
      kickBall(ball, taker, goalX - taker.x, goalY - taker.y, 700, 70);
      ball.shotByTeam = taker.team;
      state.stats[taker.team].shots += 1;
      recordShot(state, taker, true);
      state.events.push({ kind: 'shot' });
      return;
    }
  }
  const mate = choosePassTarget(state, taker, taker.team === 0 ? 1 : -1, 0);
  if (mate) {
    kickBall(ball, taker, mate.x - taker.x, mate.y - taker.y, 380, 0);
    state.stats[taker.team].passes += 1;
    recordChainPass(state, taker);
    ball.targetId = mate.id;
    state.events.push({ kind: 'kick' });
  }
}

function updateConfetti(state, dt) {
  for (const piece of state.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 260 * dt;
    piece.life -= dt;
    piece.spin += dt * 4;
  }
  state.confetti = state.confetti.filter((piece) => piece.life > 0);
  state.crowdExcitement = Math.max(0, state.crowdExcitement - dt * 0.35);
}

function handleBallEvents(state) {
  const ball = state.ball;
  if (resolvePostCollisions(ball)) state.events.push({ kind: 'post' });
  const goal = checkGoalLine(ball);
  if (goal === 'goal-right') {
    scoreGoal(state, 0);
    return;
  }
  if (goal === 'goal-left') {
    scoreGoal(state, 1);
    return;
  }
  if (goal === 'over-right' || goal === 'over-left') {
    awardSetPiece(state, {
      kind: 'goalkick',
      team: goal === 'over-right' ? 1 : 0,
      x: goal === 'over-right' ? PITCH_DIMENSIONS.right - 70 : PITCH_DIMENSIONS.left + 70,
      y: (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2,
    });
    return;
  }
  const out = checkOutOfBounds(ball);
  if (out) {
    awardSetPiece(state, out);
    return;
  }
  const contact = resolvePlayerBallCollisions(ball, state.players, state);
  if (contact && contact.kind === 'keeper') {
    keeperHandlesBall(state, contact.player, contact.speed);
  }
}

export function stepWorld(state, command) {
  const dt = STEP;
  state.tick += 1;
  state.autopilot = Boolean(command.autopilot);
  if (state.bannerTimer > 0 && state.phase !== 'fulltime') state.bannerTimer -= dt;
  if (state.formationMorph && state.formationMorph.timer > 0) state.formationMorph.timer -= dt;
  updateConfetti(state, dt);
  if (state.possessionGrace > 0) state.possessionGrace -= dt;
  for (const player of state.players) {
    if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
    if (player.lungeTimer > 0) {
      player.lungeTimer -= dt;
      player.x += player.lungeX * dt;
      player.y += player.lungeY * dt;
    }
    if (player.slideTimer > 0) player.slideTimer -= dt;
  }

  if (state.phase === 'menu' || state.phase === 'fulltime') {
    // Players idle in their kickoff shape behind the menu and full-time panels.
    return;
  }
  if (state.phase === 'goal') {
    state.phaseTimer -= dt;
    updateBallPhysics(state.ball, dt, state.rainSlick);
    if (state.phaseTimer <= 0) {
      const conceding = state.lastScorer ? 1 - state.lastScorer.team : 0;
      resetForKickoff(state, conceding);
      spendMoveChain(state);
      state.phase = 'play';
      state.events.push({ kind: 'whistle' });
    }
    return;
  }
  if (state.phase === 'shootout') {
    stepShootout(state, dt);
    if (state.shootout && state.shootout.decided) finishMatch(state);
    return;
  }
  updateMoveChain(state);

  state.elapsed += dt;
  if (state.elapsed >= state.duration) {
    finishMatch(state);
    return;
  }
  const ball = state.ball;
  if (ball.ownerId >= 0) {
    state.stats[state.players[ball.ownerId].team].possessionTicks += 1;
    recordTouchHeat(state);
    state.momentumTicks[state.players[ball.ownerId].team] += 1;
    const decay = state.momentumTicks[0] + state.momentumTicks[1];
    if (decay > 1800) {
      state.momentumTicks[0] = Math.floor(state.momentumTicks[0] / 2);
      state.momentumTicks[1] = Math.floor(state.momentumTicks[1] / 2);
    }
  }

  if (state.phase === 'setpiece') {
    takeSetPiece(state, dt);
    if (state.phase === 'setpiece') {
      updateTeamAI(state, dt, state.controlledId, state.autopilot);
      separatePlayers(state.players);
      clampPlayersToPitch(state.players);
      return;
    }
  }

  if (!state.autopilot) {
    updateControlledSelection(state, command);
    moveControlled(state, command, dt);
    const player = controlledPlayer(state);
    if (command.tactical) {
      const next = (state.teams[0].formationIndex + 1) % 3;
      startFormationMorph(state, 0, next);
      assignPlayerRoles(state.teams[0], next);
      state.ticker = `Merah morphs ${state.formationMorph.fromName} to ${state.formationMorph.toName} — watch the shape slide`;
      state.events.push({ kind: 'whistle' });
    }
    if (ball.ownerId === player.id) {
      if (command.pass) playerPass(state, command);
      else if (command.throughReleased) playerThroughBall(state);
      else if (command.shootHeld) {
        state.charging = true;
        state.charge = Math.min(100, state.charge + dt * 115);
      } else if (command.shootReleased && state.charging) {
        playerShoot(state, command);
      }
      if (command.throughHeld) {
        const through = throughBallTarget(state, player);
        if (through) {
          let nearestDefender = null;
          let nearestDistance = Infinity;
          for (const opponent of state.teams[1].players) {
            const distance = Math.hypot(opponent.x - ball.x, opponent.y - ball.y);
            if (distance < nearestDistance) {
              nearestDistance = distance;
              nearestDefender = opponent;
            }
          }
          state.throughAim = throughBallArc(ball, player, through, nearestDefender);
        }
      } else if (!command.throughReleased) {
        state.throughAim = null;
      }
    } else {
      state.charge = 0;
      state.charging = false;
      state.throughAim = null;
      if (command.tackle) playerTackle(state, command);
    }
  }

  updateTeamAI(state, dt, state.controlledId, state.autopilot);
  aiTackles(state);

  if (ball.ownerId >= 0) {
    const owner = state.players[ball.ownerId];
    dribbleBall(ball, owner, Boolean(owner.sprinting));
  } else {
    updateBallPhysics(ball, dt, state.rainSlick);
    handleBallEvents(state);
  }
  separatePlayers(state.players);
  clampPlayersToPitch(state.players);
  if (ball.ownerId >= 0) {
    const owner = state.players[ball.ownerId];
    ball.x = Math.min(PITCH_DIMENSIONS.right - 4, Math.max(PITCH_DIMENSIONS.left + 4, ball.x));
    ball.y = Math.min(PITCH_DIMENSIONS.bottom - 4, Math.max(PITCH_DIMENSIONS.top + 4, ball.y));
    void owner;
  }
}

export function startMatch(state) {
  state.teams[0].score = 0;
  state.teams[1].score = 0;
  state.elapsed = 0;
  state.scorers = [];
  state.stats = [
    { shots: 0, onTarget: 0, possessionTicks: 0, fouls: 0, corners: 0, passes: 0, pressWins: 0 },
    { shots: 0, onTarget: 0, possessionTicks: 0, fouls: 0, corners: 0, passes: 0, pressWins: 0 },
  ];
  state.keeperSaves = [0, 0];
  state.shotMap = [];
  state.lastShotFrom = null;
  state.shootout = null;
  state.touchGrid = new Array(24).fill(0);
  for (const player of state.players) {
    player.passes = 0;
    player.pressWins = 0;
  }
  spendMoveChain(state);
  state.moveChain.team = -1;
  state.night = state.mode === 'cup' && state.cupStage === 2;
  state.rainSlick = state.night;
  resetForKickoff(state, 0);
  state.phase = 'play';
  state.banner = state.mode === 'cup' ? `${['QUARTERFINAL', 'SEMIFINAL', 'CUP FINAL'][state.cupStage]}` : 'FRIENDLY MATCH';
  state.bannerSub = 'Merah attacks right — good luck';
  state.bannerTimer = 1.6;
  state.events.push({ kind: 'whistle' });
}

export { matchClock };
export { DIFFICULTY_LEVELS };
