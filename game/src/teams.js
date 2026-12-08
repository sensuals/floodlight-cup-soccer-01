// Team construction for Floodlight Cup: the two 7v7 squads, their formation
// homes, their kits and shirt numbers, and the team-shape shift that slides
// every home toward the ball so the side stays compact instead of clumping.

import { FORMATIONS_7V7, PITCH_DIMENSIONS, TEAM_IDENTITIES } from './config.js';

export function createTeamFormation(teamIndex, formationIndex) {
  const identity = TEAM_IDENTITIES[teamIndex];
  const formation = FORMATIONS_7V7[formationIndex];
  const players = formation.homes.map((home, slot) => {
    const role = formation.roles[slot];
    const homePoint = homeToPitch(home, identity.attacksRight);
    return {
      id: teamIndex * 7 + slot,
      team: teamIndex,
      slot,
      role,
      number: identity.numbers[slot],
      name: identity.names[slot],
      x: homePoint.x,
      y: homePoint.y,
      vx: 0,
      vy: 0,
      homeX: homePoint.x,
      homeY: homePoint.y,
      faceX: identity.attacksRight ? 1 : -1,
      faceY: 0,
      stamina: 1,
      tackleCooldown: 0,
      lungeTimer: 0,
      lungeX: 0,
      lungeY: 0,
      slideTimer: 0,
      diveTimer: 0,
      diveX: 0,
      diveY: 0,
      holdTimer: 0,
      decideTimer: 0,
      passes: 0,
      pressWins: 0,
      runPhase: slot * 1.7,
    };
  });
  return {
    index: teamIndex,
    identity,
    formationIndex,
    formationName: formation.name,
    players,
    score: 0,
  };
}

// Formation morph: when the player taps T the side slides from one shape to
// the next. The morph record names the shape left and the shape entered, and
// the ghost markers show where each outfield player is heading while the
// slide runs, so the tactical switch reads in a single frame.
export function startFormationMorph(state, teamIndex, toIndex) {
  const team = state.teams[teamIndex];
  state.formationMorph = {
    teamIndex,
    fromName: team.formationName,
    toName: FORMATIONS_7V7[toIndex].name,
    toIndex,
    timer: 2.4,
  };
  return state.formationMorph;
}

export function formationMorphGhosts(state) {
  const morph = state.formationMorph;
  if (!morph || morph.timer <= 0) return [];
  const team = state.teams[morph.teamIndex];
  const target = FORMATIONS_7V7[morph.toIndex];
  const ghosts = [];
  for (const player of team.players) {
    if (player.role === 'GK') continue;
    const home = homeToPitch(target.homes[player.slot], team.identity.attacksRight);
    const moved = Math.hypot(home.x - player.x, home.y - player.y);
    if (moved > 46 && moved < 240) ghosts.push({ playerId: player.id, fromX: player.x, fromY: player.y, x: home.x, y: home.y, moved });
  }
  // Two short, clear slides read as a formation changing; a pitch full of
  // long arrows reads as clutter, so the nearest two slides carry the story.
  ghosts.sort((a, b) => a.moved - b.moved);
  return ghosts.slice(0, 2);
}

export function assignPlayerRoles(team, formationIndex) {
  const formation = FORMATIONS_7V7[formationIndex];
  team.formationIndex = formationIndex;
  team.formationName = formation.name;
  for (const player of team.players) {
    player.role = formation.roles[player.slot];
    const homePoint = homeToPitch(formation.homes[player.slot], team.identity.attacksRight);
    player.homeX = homePoint.x;
    player.homeY = homePoint.y;
  }
}

export function kitColors(team, player) {
  if (player.role === 'GK') {
    return { shirt: team.identity.keeperKit, dark: '#8a6d1f', shorts: '#20242c' };
  }
  return { shirt: team.identity.kit, dark: team.identity.kitDark, shorts: team.identity.shorts };
}

// Homes slide toward the ball by a capped share of the distance, more for the
// forwards than the back line, so the team keeps its shape while following
// play. The goalkeeper's home is handled by the keeper logic, not here.
export function shiftedHomePositions(team, ball) {
  const width = PITCH_DIMENSIONS.right - PITCH_DIMENSIONS.left;
  const height = PITCH_DIMENSIONS.bottom - PITCH_DIMENSIONS.top;
  return team.players.map((player) => {
    if (player.role === 'GK') return { x: player.homeX, y: player.homeY };
    const pull = player.role === 'FWD' ? 0.24 : player.role === 'MID' ? 0.19 : 0.13;
    const shiftX = (ball.x - player.homeX) * pull;
    const shiftY = (ball.y - player.homeY) * pull * 0.8;
    return {
      x: clamp(player.homeX + shiftX, PITCH_DIMENSIONS.left + 18, PITCH_DIMENSIONS.left + width - 18),
      y: clamp(player.homeY + shiftY, PITCH_DIMENSIONS.top + 16, PITCH_DIMENSIONS.top + height - 16),
    };
  });
}

export function homeToPitch(home, attacksRight) {
  const width = PITCH_DIMENSIONS.right - PITCH_DIMENSIONS.left;
  const height = PITCH_DIMENSIONS.bottom - PITCH_DIMENSIONS.top;
  const nx = attacksRight ? home[0] : 1 - home[0];
  return {
    x: PITCH_DIMENSIONS.left + nx * width,
    y: PITCH_DIMENSIONS.top + home[1] * height,
  };
}

export function goalCentre(teamIndex) {
  const identity = TEAM_IDENTITIES[teamIndex];
  const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  return identity.attacksRight
    ? { x: PITCH_DIMENSIONS.left, y: centreY }
    : { x: PITCH_DIMENSIONS.right, y: centreY };
}

export function attackingGoalCentre(teamIndex) {
  return goalCentre(1 - teamIndex);
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}
