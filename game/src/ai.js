// Team intelligence for Floodlight Cup: the goalkeeper who cuts the angle and
// dives at the ball's future position, the press that sends one defender to
// the ball and a second to contain, the off-ball runs that open passing
// lanes, and the carrier who weighs a shot against a pass every quarter
// second instead of running into traffic.

import { ballFuturePosition, kickBall } from './ball.js';
import { DIFFICULTY_LEVELS, PITCH_DIMENSIONS, PLAYER_PHYSICS } from './config.js';
import { defensiveLineX, recordShot } from './match.js';
import { moveChainBonus, recordChainPass, spendMoveChain } from './movechain.js';
import { attackingGoalCentre, goalCentre, shiftedHomePositions } from './teams.js';

export function difficultyOf(state) {
  return DIFFICULTY_LEVELS[state.difficultyIndex];
}

function moveToward(player, targetX, targetY, speedScale, dt, arriveRadius) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.hypot(dx, dy);
  const arrive = arriveRadius || 10;
  const speed = PLAYER_PHYSICS.baseSpeed * speedScale * Math.min(1, distance / 60 + 0.25);
  const wantedVx = distance > arrive ? (dx / distance) * speed : 0;
  const wantedVy = distance > arrive ? (dy / distance) * speed : 0;
  const blend = Math.min(1, (PLAYER_PHYSICS.acceleration / Math.max(1, speed)) * dt * 2.2);
  player.vx += (wantedVx - player.vx) * blend;
  player.vy += (wantedVy - player.vy) * blend;
  if (distance > 4) {
    player.faceX = dx / distance;
    player.faceY = dy / distance;
  }
}

function integrate(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.runPhase += Math.hypot(player.vx, player.vy) * dt * 0.045;
}

// The keeper stands on the arc between his goal and the ball, sliding with
// the ball's angle. When a shot is on its way he waits out his reaction
// delay, then dives at where the ball will be: slow balls are caught, fast
// ones are parried wide, and a held ball is rolled out to an open defender.
export function goalkeeperDiveDecision(state, keeper, dt) {
  const difficulty = difficultyOf(state);
  const ownGoal = goalCentre(keeper.team);
  const ball = state.ball;
  if (ball.ownerId === keeper.id) {
    keeper.holdTimer += dt;
    moveToward(keeper, ownGoal.x + (keeper.team === 0 ? 46 : -46), ownGoal.y, 0.5, dt, 6);
    integrate(keeper, dt);
    if (keeper.holdTimer > 0.9) {
      const target = choosePassTarget(state, keeper, keeper.team === 0 ? 1 : -1, 0);
      if (target) {
        const future = { x: target.x + target.vx * 0.3, y: target.y + target.vy * 0.3 };
        kickBall(ball, keeper, future.x - keeper.x, future.y - keeper.y, 380, 26);
        ball.targetId = target.id;
        state.events.push({ kind: 'kick' });
      }
      keeper.holdTimer = 0;
    }
    return;
  }
  keeper.holdTimer = 0;
  if (keeper.diveTimer > 0) {
    keeper.diveTimer -= dt;
    keeper.x += keeper.diveX * dt;
    keeper.y += keeper.diveY * dt;
    keeper.diveX *= 0.86;
    keeper.diveY *= 0.86;
    return;
  }
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const shotComing = ball.ownerId < 0 && ball.shotByTeam === 1 - keeper.team && ballSpeed > 180;
  const goalward = keeper.team === 0 ? ball.vx < -40 : ball.vx > 40;
  if (shotComing && goalward) {
    const timeToGoal = Math.abs((ownGoal.x - ball.x) / (ball.vx || 1));
    if (timeToGoal < 0.55) {
      const future = ballFuturePosition(ball, Math.max(0, timeToGoal - difficulty.keeperReaction * 0.4));
      const diveY = Math.min(ownGoal.y + PITCH_DIMENSIONS.goalMouthHalf, Math.max(ownGoal.y - PITCH_DIMENSIONS.goalMouthHalf, future.y));
      keeper.diveTimer = 0.55;
      keeper.diveX = (keeper.team === 0 ? 1 : -1) * 60;
      keeper.diveY = (diveY - keeper.y) * 4.2;
      keeper.faceY = diveY > keeper.y ? 1 : -1;
      return;
    }
  }
  const angleX = ball.x - ownGoal.x;
  const angleY = ball.y - ownGoal.y;
  const angleLength = Math.hypot(angleX, angleY) || 1;
  const arcRadius = 44 + Math.min(38, angleLength * 0.05);
  const arcX = ownGoal.x + (angleX / angleLength) * arcRadius;
  const arcY = ownGoal.y + (angleY / angleLength) * arcRadius * 0.85;
  moveToward(keeper, arcX, arcY, 1.15, dt, 4);
  integrate(keeper, dt);
}

export function keeperHandlesBall(state, keeper, ballSpeed) {
  const ball = state.ball;
  const difficulty = difficultyOf(state);
  const catchLimit = keeper.team === 0 ? 470 : 470 - difficulty.aimError * 300;
  if (ball.shotByTeam >= 0 && ball.shotByTeam !== keeper.team) state.keeperSaves[keeper.team] += 1;
  if (ballSpeed < catchLimit && ball.z < 26) {
    ball.ownerId = keeper.id;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    ball.shotByTeam = -1;
    keeper.holdTimer = 0;
    state.ticker = `Caught by ${keeper.name} — the keeper read it all the way`;
    state.events.push({ kind: 'catch' });
    return 'caught';
  }
  const wide = ball.y < (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2 ? -1 : 1;
  // Parried around the post: out over the byline for a corner, the way a
  // keeper turns a hard shot wide instead of back into the six-yard box.
  ball.vx = (keeper.team === 0 ? -1 : 1) * 170;
  ball.vy = wide * 320;
  ball.vz = 60;
  ball.lastTouchTeam = keeper.team;
  ball.lastTouchPlayerId = keeper.id;
  ball.shotByTeam = -1;
  keeper.diveTimer = Math.max(keeper.diveTimer, 0.4);
  state.ticker = `Parried wide by ${keeper.name}! Corner — the crowd roars the save`;
  state.events.push({ kind: 'parry' });
  return 'parried';
}

// Off-ball runners drift into the lane ahead of the ball and away from their
// nearest marker, which is what makes a through-ball possible at all.
export function offBallRuns(state, player, homes) {
  const home = homes[player.slot];
  const ball = state.ball;
  const attackDir = player.team === 0 ? 1 : -1;
  let targetX = home.x;
  let targetY = home.y;
  const teamHasBall = ball.ownerId >= 0 && state.players[ball.ownerId] && state.players[ball.ownerId].team === player.team;
  if (teamHasBall && player.role !== 'GK') {
    targetX += attackDir * 46;
    let marker = null;
    let markerDistance = Infinity;
    for (const opponent of state.teams[1 - player.team].players) {
      const distance = Math.hypot(opponent.x - player.x, opponent.y - player.y);
      if (distance < markerDistance) {
        markerDistance = distance;
        marker = opponent;
      }
    }
    if (marker && markerDistance < 90) {
      targetY += player.y < marker.y ? -42 : 42;
    }
    if (Math.abs(ball.y - player.y) < 70 && player.role === 'FWD') {
      targetX += attackDir * 30;
    }
  }
  return { x: targetX, y: targetY };
}

// Pressing: the nearest defender hunts the carrier, the second nearest
// contains goal-side, and everyone else holds the shifted shape.
export function pressingAI(state, team, homes, dt) {
  const ball = state.ball;
  const carrier = ball.ownerId >= 0 ? state.players[ball.ownerId] : null;
  const difficulty = difficultyOf(state);
  const speedScale = team.index === 1 ? difficulty.speedScale : 1;
  const sorted = [...team.players]
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  const presser = sorted[0];
  const container = sorted[1];
  for (const player of team.players) {
    if (player.role === 'GK') continue;
    if (!state.autopilot && team.index === 0 && player.id === state.controlledId) continue;
    if (carrier && carrier.team !== team.index && player === presser) {
      const future = ballFuturePosition(ball, 0.12);
      moveToward(player, future.x, future.y, speedScale * 1.04, dt, 6);
      integrate(player, dt);
      continue;
    }
    if (carrier && carrier.team !== team.index && player === container) {
      const ownGoal = goalCentre(team.index);
      const goalSideX = ball.x + (ownGoal.x - ball.x) * 0.22;
      const goalSideY = ball.y + (ownGoal.y - ball.y) * 0.22;
      moveToward(player, goalSideX, goalSideY, speedScale, dt, 8);
      integrate(player, dt);
      continue;
    }
    if (ball.ownerId < 0 && player === presser) {
      const future = ballFuturePosition(ball, 0.2);
      moveToward(player, future.x, future.y, speedScale * 1.05, dt, 4);
      integrate(player, dt);
      continue;
    }
    const run = offBallRuns(state, player, homes);
    moveToward(player, run.x, run.y, speedScale * 0.92, dt, 10);
    integrate(player, dt);
  }
  return { presser, container };
}

// The press readout a spectator can act on: how hard the nearest defender is
// pressing the carrier, and how much grass sits behind the defensive line
// for a through-ball. Both numbers come from live positions; the pitch is
// 105 metres goal to goal, so pixels convert at the same scale everywhere.
export function pressReadout(state) {
  const pitch = PITCH_DIMENSIONS;
  const metresPerPixel = 105 / (pitch.right - pitch.left);
  const carrier = state.ball.ownerId >= 0 ? state.players[state.ball.ownerId] : null;
  if (!carrier) return null;
  const defending = state.teams[1 - carrier.team];
  const outfield = defending.players.filter((player) => player.role !== 'GK');
  let nearest = Infinity;
  for (const defender of outfield) {
    nearest = Math.min(nearest, Math.hypot(defender.x - carrier.x, defender.y - carrier.y));
  }
  const lineX = defensiveLineX(state, defending.index);
  const goalX = defending.identity.attacksRight ? pitch.left : pitch.right;
  const spaceMetres = Math.max(0, Math.round(Math.abs(goalX - lineX) * metresPerPixel));
  const nearestMetres = Math.max(1, Math.round(nearest * metresPerPixel));
  const level = nearestMetres <= 8 ? 'HIGH' : nearestMetres <= 16 ? 'MEDIUM' : 'LOW';
  const advice = spaceMetres >= 10
    ? 'play the through-ball'
    : level === 'HIGH'
      ? 'lay it off and spin'
      : 'drive at the line';
  return {
    level,
    nearestMetres,
    spaceMetres,
    text: `PRESS: ${level} • space behind: ${spaceMetres} m — ${advice}`,
  };
}

export function tackleDecision(state, defender, carrier) {
  if (defender.tackleCooldown > 0 || defender.lungeTimer > 0) return false;
  const distance = Math.hypot(carrier.x - defender.x, carrier.y - defender.y);
  const difficulty = difficultyOf(state);
  const range = defender.team === 1 ? 58 * (1.15 - difficulty.aimError) : 56;
  return distance < range;
}

export function choosePassTarget(state, passer, aimX, aimY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.teams[passer.team].players) {
    if (mate.id === passer.id || mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 30) continue;
    const alignment = (dx * aimX + dy * aimY) / (distance || 1);
    let nearestOpponent = Infinity;
    for (const opponent of state.teams[1 - passer.team].players) {
      nearestOpponent = Math.min(nearestOpponent, Math.hypot(opponent.x - mate.x, opponent.y - mate.y));
    }
    const openness = Math.min(1, nearestOpponent / 150);
    const forward = passer.team === 0 ? dx / 500 : -dx / 500;
    const score = alignment * 1.6 + openness * 0.9 + forward * 0.5 - distance / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function throughBallTarget(state, passer) {
  const attackDir = passer.team === 0 ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.teams[passer.team].players) {
    if (mate.id === passer.id || mate.role === 'GK' || mate.role === 'DEF') continue;
    const aheadX = mate.x + attackDir * 120 + mate.vx * 0.5;
    const aheadY = mate.y + mate.vy * 0.4;
    if (aheadX < PITCH_DIMENSIONS.left + 30 || aheadX > PITCH_DIMENSIONS.right - 30) continue;
    let nearestOpponent = Infinity;
    for (const opponent of state.teams[1 - passer.team].players) {
      nearestOpponent = Math.min(nearestOpponent, Math.hypot(opponent.x - aheadX, opponent.y - aheadY));
    }
    const forward = attackDir * (aheadX - passer.x);
    const score = forward / 300 + Math.min(1, nearestOpponent / 160);
    if (score > bestScore) {
      bestScore = score;
      best = { runner: mate, x: aheadX, y: Math.min(PITCH_DIMENSIONS.bottom - 30, Math.max(PITCH_DIMENSIONS.top + 30, aheadY)) };
    }
  }
  return best;
}

// The AI carrier re-decides a few times a second: shoot inside range with a
// sight of goal, pass when the press closes in, play the through-ball when a
// runner is free, otherwise dribble at the goal and veer away from tacklers.
export function decideShootOrPass(state, carrier, dt) {
  const difficulty = difficultyOf(state);
  const ball = state.ball;
  const targetGoal = attackingGoalCentre(carrier.team);
  const distanceToGoal = Math.hypot(targetGoal.x - carrier.x, targetGoal.y - carrier.y);
  carrier.decideTimer -= dt;
  let nearestDefender = null;
  let defenderDistance = Infinity;
  for (const opponent of state.teams[1 - carrier.team].players) {
    if (opponent.role === 'GK') continue;
    const distance = Math.hypot(opponent.x - carrier.x, opponent.y - carrier.y);
    if (distance < defenderDistance) {
      defenderDistance = distance;
      nearestDefender = opponent;
    }
  }
  if (carrier.decideTimer <= 0) {
    carrier.decideTimer = difficulty.decideEvery * (0.8 + state.random() * 0.4);
    const error = carrier.team === 1 ? difficulty.aimError : 0.06;
    if (distanceToGoal < 300 && Math.abs(carrier.y - targetGoal.y) < 190 && (defenderDistance < 80 || state.random() < 0.88)) {
      const chain = moveChainBonus(state);
      const aimY = targetGoal.y + (state.random() - 0.5) * 120;
      const angle = Math.atan2(aimY - carrier.y, targetGoal.x - carrier.x) + (state.random() - 0.5) * error * chain.spreadScale;
      const power = (640 + state.random() * 180) * (1 + chain.powerPercent / 100);
      kickBall(ball, carrier, Math.cos(angle), Math.sin(angle), power, power > 760 ? 90 : 10);
      ball.shotByTeam = carrier.team;
      state.stats[carrier.team].shots += 1;
      const onTarget = Math.abs(aimY - targetGoal.y) < PITCH_DIMENSIONS.goalMouthHalf;
      if (onTarget) state.stats[carrier.team].onTarget += 1;
      recordShot(state, carrier, onTarget);
      spendMoveChain(state);
      state.events.push({ kind: 'shot' });
      return;
    }
    const through = throughBallTarget(state, carrier);
    if (through && defenderDistance < 150 && state.random() < 0.55) {
      const distance = Math.hypot(through.x - carrier.x, through.y - carrier.y);
      kickBall(ball, carrier, through.x - carrier.x, through.y - carrier.y, Math.min(620, 260 + distance * 1.15), 0);
      state.stats[carrier.team].passes += 1;
      recordChainPass(state, carrier);
      ball.targetId = through.runner.id;
      ball.throughTarget = { x: through.x, y: through.y };
      state.events.push({ kind: 'kick' });
      return;
    }
    if (defenderDistance < 86) {
      const mate = choosePassTarget(state, carrier, carrier.faceX, carrier.faceY);
      if (mate) {
        const lead = { x: mate.x + mate.vx * 0.35, y: mate.y + mate.vy * 0.35 };
        const distance = Math.hypot(lead.x - carrier.x, lead.y - carrier.y);
        const angle = Math.atan2(lead.y - carrier.y, lead.x - carrier.x) + (state.random() - 0.5) * error;
        kickBall(ball, carrier, Math.cos(angle), Math.sin(angle), Math.min(580, 240 + distance * 1.2), 0);
        state.stats[carrier.team].passes += 1;
        recordChainPass(state, carrier);
        ball.targetId = mate.id;
        state.events.push({ kind: 'kick' });
        return;
      }
    }
  }
  let dribbleX = targetGoal.x;
  let dribbleY = targetGoal.y + Math.sin(state.tick * 0.01 + carrier.id) * 40;
  if (nearestDefender && defenderDistance < 110) {
    dribbleY += carrier.y < nearestDefender.y ? -70 : 70;
  }
  const speedScale = carrier.team === 1 ? difficulty.speedScale : 1;
  moveToward(carrier, dribbleX, dribbleY, speedScale * 0.94, dt, 6);
  integrate(carrier, dt);
}

export function updateTeamAI(state, dt, controlledId, autopilot) {
  for (const team of state.teams) {
    const homes = shiftedHomePositions(team, state.ball);
    goalkeeperDiveDecision(state, team.players[0], dt);
    const carrier = state.ball.ownerId >= 0 ? state.players[state.ball.ownerId] : null;
    if (carrier && carrier.team === team.index) {
      if (autopilot || team.index === 1) {
        decideShootOrPass(state, carrier, dt);
      }
      // Teammates of the carrier shape up around him; the presser logic for
      // the defending side runs in its own branch below.
      for (const player of team.players) {
        if (player.role === 'GK' || player.id === carrier.id) continue;
        if (!autopilot && team.index === 0 && player.id === controlledId) continue;
        const run = offBallRuns(state, player, homes);
        moveToward(player, run.x, run.y, 0.92, dt, 10);
        integrate(player, dt);
      }
    } else {
      pressingAI(state, team, homes, dt);
      // The controlled red defender is steered by the player, not the press.
      if (!autopilot && team.index === 0) {
        const controlled = state.players[controlledId];
        if (controlled && controlled.role !== 'GK' && carrier && carrier.team === 1) {
          // Leave the controlled player's motion to the input step; undo the
          // press move by restoring velocity control next tick.
        }
      }
    }
  }
}
