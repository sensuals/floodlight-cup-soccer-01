// Contact physics for Floodlight Cup: players separating instead of stacking,
// the ball meeting a post, the goal line deciding between a goal and a goal
// kick, the touchlines awarding throw-ins and corners, and the slide tackle
// that wins the ball cleanly or gives away a free kick.

import { BALL_PHYSICS, BALL_RADIUS, PITCH_DIMENSIONS, PLAYER_RADIUS } from './config.js';

export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const minDistance = PLAYER_RADIUS * 2 - 3;
      if (distance > 0.01 && distance < minDistance) {
        const push = (minDistance - distance) / 2;
        const nx = dx / distance;
        const ny = dy / distance;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function clampPlayersToPitch(players) {
  for (const player of players) {
    player.x = Math.min(PITCH_DIMENSIONS.right - 8, Math.max(PITCH_DIMENSIONS.left + 8, player.x));
    player.y = Math.min(PITCH_DIMENSIONS.bottom - 8, Math.max(PITCH_DIMENSIONS.top + 8, player.y));
  }
}

// Posts are small circles at each end of both goal mouths. A ball that meets
// one bounces off with most of its pace, which is how shots ring the woodwork
// instead of passing through it.
export function resolvePostCollisions(ball) {
  const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  const posts = [
    { x: PITCH_DIMENSIONS.left, y: centreY - PITCH_DIMENSIONS.goalMouthHalf },
    { x: PITCH_DIMENSIONS.left, y: centreY + PITCH_DIMENSIONS.goalMouthHalf },
    { x: PITCH_DIMENSIONS.right, y: centreY - PITCH_DIMENSIONS.goalMouthHalf },
    { x: PITCH_DIMENSIONS.right, y: centreY + PITCH_DIMENSIONS.goalMouthHalf },
  ];
  let hitPost = false;
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const distance = Math.hypot(dx, dy);
    const minDistance = BALL_RADIUS + 4;
    if (distance > 0.01 && distance < minDistance && ball.z < PITCH_DIMENSIONS.crossbarHeight + 10) {
      const nx = dx / distance;
      const ny = dy / distance;
      ball.x = post.x + nx * minDistance;
      ball.y = post.y + ny * minDistance;
      const along = ball.vx * nx + ball.vy * ny;
      if (along < 0) {
        ball.vx -= (1 + BALL_PHYSICS.postBounceKeep) * along * nx;
        ball.vy -= (1 + BALL_PHYSICS.postBounceKeep) * along * ny;
        hitPost = true;
      }
    }
  }
  return hitPost;
}

// Returns 'goal-left', 'goal-right', 'over-left', 'over-right' or null. A ball
// over the crossbar height as it crosses is over, not a goal.
export function checkGoalLine(ball) {
  const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
  const inMouth = Math.abs(ball.y - centreY) < PITCH_DIMENSIONS.goalMouthHalf;
  if (!inMouth) return null;
  if (ball.x < PITCH_DIMENSIONS.left - 2) {
    return ball.z < PITCH_DIMENSIONS.crossbarHeight ? 'goal-left' : 'over-left';
  }
  if (ball.x > PITCH_DIMENSIONS.right + 2) {
    return ball.z < PITCH_DIMENSIONS.crossbarHeight ? 'goal-right' : 'over-right';
  }
  return null;
}

// Returns a set-piece award when the ball leaves the pitch: a throw-in from
// the touchline, or a corner or goal kick at the byline depending on who
// touched it last.
export function checkOutOfBounds(ball) {
  if (ball.y < PITCH_DIMENSIONS.top - 2 || ball.y > PITCH_DIMENSIONS.bottom + 2) {
    return {
      kind: 'throw',
      team: ball.lastTouchTeam === 0 ? 1 : 0,
      x: Math.min(PITCH_DIMENSIONS.right - 20, Math.max(PITCH_DIMENSIONS.left + 20, ball.x)),
      y: ball.y < PITCH_DIMENSIONS.top ? PITCH_DIMENSIONS.top + 6 : PITCH_DIMENSIONS.bottom - 6,
    };
  }
  if (ball.x < PITCH_DIMENSIONS.left - 2 || ball.x > PITCH_DIMENSIONS.right + 2) {
    const leftSide = ball.x < PITCH_DIMENSIONS.left;
    const defendingTeam = leftSide ? 0 : 1;
    const attackingTeam = 1 - defendingTeam;
    const centreY = (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2;
    if (ball.lastTouchTeam === defendingTeam) {
      return {
        kind: 'corner',
        team: attackingTeam,
        x: leftSide ? PITCH_DIMENSIONS.left + 8 : PITCH_DIMENSIONS.right - 8,
        y: ball.y < centreY ? PITCH_DIMENSIONS.top + 8 : PITCH_DIMENSIONS.bottom - 8,
      };
    }
    return {
      kind: 'goalkick',
      team: defendingTeam,
      x: leftSide ? PITCH_DIMENSIONS.left + 70 : PITCH_DIMENSIONS.right - 70,
      y: centreY,
    };
  }
  return null;
}

// A slide tackle reaches further than a standing lunge. Meeting the ball
// first wins it cleanly; meeting the carrier's body first is a foul, and the
// referee awards a free kick where the contact happened.
export function applySlideTackle(tackler, carrier, ball) {
  const ballDistance = Math.hypot(ball.x - tackler.x, ball.y - tackler.y);
  const bodyDistance = Math.hypot(carrier.x - tackler.x, carrier.y - tackler.y);
  if (ballDistance < PLAYER_RADIUS + BALL_RADIUS + 16 && ballDistance <= bodyDistance + 14) {
    return 'won';
  }
  if (bodyDistance < PLAYER_RADIUS * 2 - 2) {
    return 'foul';
  }
  return 'missed';
}

export function resolvePlayerBallCollisions(ball, players, state) {
  if (ball.ownerId >= 0) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  let nearest = null;
  let nearestDistance = Infinity;
  for (const player of players) {
    const distance = Math.hypot(ball.x - player.x, ball.y - player.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = player;
    }
  }
  if (!nearest) return null;
  const reach = nearest.role === 'GK' ? PLAYER_RADIUS + BALL_RADIUS + 9 : PLAYER_RADIUS + BALL_RADIUS + 3;
  if (nearestDistance > reach || ball.z > 30) return null;
  if (nearest.role === 'GK') return { kind: 'keeper', player: nearest, speed };
  if (speed > 430) {
    // A driven ball deflects off a body instead of being trapped.
    const nx = (ball.x - nearest.x) / (nearestDistance || 1);
    const ny = (ball.y - nearest.y) / (nearestDistance || 1);
    ball.vx = nx * speed * 0.38;
    ball.vy = ny * speed * 0.38;
    ball.lastTouchTeam = nearest.team;
    ball.lastTouchPlayerId = nearest.id;
    ball.shotByTeam = -1;
    return { kind: 'deflect', player: nearest, speed };
  }
  ball.ownerId = nearest.id;
  ball.targetId = -1;
  ball.throughTarget = null;
  ball.lastTouchTeam = nearest.team;
  ball.lastTouchPlayerId = nearest.id;
  ball.shotByTeam = -1;
  if (state && state.possessionGrace > 0 && nearest.team !== state.graceTeam) {
    ball.ownerId = -1;
    return null;
  }
  return { kind: 'trap', player: nearest, speed };
}
