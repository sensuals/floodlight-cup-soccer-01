// The ball in Floodlight Cup: possession, dribbling, kicks with height, the
// through-ball arc that previews a pass into space, and the future-position
// helper the goalkeeper and chasers use to meet the ball instead of its tail.

import { BALL_PHYSICS, PITCH_DIMENSIONS } from './config.js';

export function createBall() {
  return {
    x: (PITCH_DIMENSIONS.left + PITCH_DIMENSIONS.right) / 2,
    y: (PITCH_DIMENSIONS.top + PITCH_DIMENSIONS.bottom) / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    ownerId: -1,
    targetId: -1,
    lastTouchTeam: -1,
    lastTouchPlayerId: -1,
    spin: 0,
    throughTarget: null,
    shotByTeam: -1,
  };
}

export function ballPossession(ball, players) {
  if (ball.ownerId < 0) return null;
  return players.find((player) => player.id === ball.ownerId) || null;
}

export function kickBall(ball, fromPlayer, dirX, dirY, speed, lift) {
  const length = Math.hypot(dirX, dirY) || 1;
  ball.x = fromPlayer.x + (dirX / length) * 16;
  ball.y = fromPlayer.y + (dirY / length) * 16;
  ball.z = Math.max(ball.z, 0);
  ball.vx = (dirX / length) * speed;
  ball.vy = (dirY / length) * speed;
  ball.vz = lift || 0;
  ball.ownerId = -1;
  ball.targetId = -1;
  ball.throughTarget = null;
  ball.lastTouchTeam = fromPlayer.team;
  ball.lastTouchPlayerId = fromPlayer.id;
  ball.shotByTeam = -1;
}

export function dribbleBall(ball, owner, sprinting) {
  const ahead = sprinting ? BALL_PHYSICS.sprintKnockAhead : BALL_PHYSICS.dribbleAhead;
  const targetX = owner.x + owner.faceX * ahead;
  const targetY = owner.y + owner.faceY * ahead;
  ball.x += (targetX - ball.x) * 0.55;
  ball.y += (targetY - ball.y) * 0.55;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.spin += Math.hypot(owner.vx, owner.vy) * 0.004;
}

// The through-ball arc: a curved preview from the carrier to a point in the
// space ahead of a runner. The curve bows away from the nearest defender so
// the pass reads as bending around the press, and the ring at its end is the
// spot the runner is sprinting to meet.
export function throughBallArc(ball, carrier, targetPoint, nearestDefender) {
  const midX = (ball.x + targetPoint.x) / 2;
  const midY = (ball.y + targetPoint.y) / 2;
  let bowX = -(targetPoint.y - ball.y);
  let bowY = targetPoint.x - ball.x;
  const bowLength = Math.hypot(bowX, bowY) || 1;
  bowX /= bowLength;
  bowY /= bowLength;
  if (nearestDefender) {
    const towardDefender = (nearestDefender.x - midX) * bowX + (nearestDefender.y - midY) * bowY;
    if (towardDefender > 0) {
      bowX = -bowX;
      bowY = -bowY;
    }
  }
  const bowAmount = Math.min(64, Math.hypot(targetPoint.x - ball.x, targetPoint.y - ball.y) * 0.16);
  return {
    startX: ball.x,
    startY: ball.y,
    controlX: midX + bowX * bowAmount,
    controlY: midY + bowY * bowAmount,
    endX: targetPoint.x,
    endY: targetPoint.y,
  };
}

export function ballFuturePosition(ball, seconds) {
  const decay = Math.exp(-BALL_PHYSICS.frictionPerSecond * seconds);
  const travel = (1 - decay) / BALL_PHYSICS.frictionPerSecond;
  return {
    x: ball.x + ball.vx * travel,
    y: ball.y + ball.vy * travel,
  };
}

// On a rain-slick pitch the ground ball skids: ground friction drops by a
// quarter, so through-balls run on and first touches spill further.
export function updateBallPhysics(ball, dt, rainSlick) {
  if (ball.ownerId >= 0) return;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const groundDrag = rainSlick ? BALL_PHYSICS.frictionPerSecond * 0.72 : BALL_PHYSICS.frictionPerSecond;
  const drag = ball.z > 1 ? BALL_PHYSICS.airDragPerSecond : groundDrag;
  const keep = Math.exp(-drag * dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL_PHYSICS.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * BALL_PHYSICS.bounceKeep : 0;
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (Math.hypot(ball.vx, ball.vy) < 4 && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }
}
