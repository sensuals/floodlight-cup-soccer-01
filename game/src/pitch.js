// The Floodlight Cup pitch: striped grass, every marking a soccer pitch
// carries, two goals with nets that bulge when the ball lands in them, the
// crowd band above the far touchline, and the floodlight glow that turns a
// cup final into a night match.

import { PITCH_DIMENSIONS, VIEW } from './config.js';
import { forkRandomStream } from './random.js';

const crowdDots = (() => {
  const random = forkRandomStream(20261207, 9);
  const dots = [];
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 90; i += 1) {
      dots.push({
        x: 30 + random() * (VIEW.width - 60),
        y: 18 + row * 16 + random() * 8,
        colour: ['#d8d3c3', '#b84a3a', '#3a6db8', '#d9a441', '#7fae6d'][Math.floor(random() * 5)],
        phase: random() * 6.28,
      });
    }
  }
  return dots;
})();

export function drawCrowdBand(ctx, state) {
  const night = state.night;
  ctx.fillStyle = night ? '#0b1026' : '#274b63';
  ctx.fillRect(0, 0, VIEW.width, 92);
  ctx.fillStyle = night ? '#131c3f' : '#315f7d';
  ctx.fillRect(0, 78, VIEW.width, 14);
  const surge = crowdSurgeHeight(state);
  for (const dot of crowdDots) {
    const bob = Math.sin(state.tick * 0.08 + dot.phase) * surge;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + bob, 3.4, 0, 6.29);
    ctx.fill();
  }
  if (night) drawFloodlightGlow(ctx);
}

// How high the crowd bounces: a goal lifts the whole band, and the surge
// settles back as the excitement fades after the restart.
export function crowdSurgeHeight(state) {
  return 0.4 + state.crowdExcitement * 3.2;
}

export function drawFloodlightGlow(ctx) {
  for (const x of [120, VIEW.width - 120]) {
    ctx.fillStyle = 'rgba(255,244,190,0.10)';
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x + (x < VIEW.width / 2 ? 340 : -340), 560);
    ctx.lineTo(x + (x < VIEW.width / 2 ? 60 : -60), 560);
    ctx.closePath();
    ctx.fill();
    const gradient = ctx.createRadialGradient(x, 30, 8, x, 30, 320);
    gradient.addColorStop(0, 'rgba(255,244,190,0.5)');
    gradient.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - 320, 0, 640, 360);
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath();
    ctx.arc(x, 30, 9, 0, 6.29);
    ctx.fill();
  }
}

export function drawAdvertisingBoards(ctx, state) {
  const boards = [
    { x: 14, text: 'MERAH ROVERS', colour: '#e63b2e' },
    { x: VIEW.width - 56, text: 'BIRU ATHLETIC', colour: '#2e6fe6' },
  ];
  for (const board of boards) {
    ctx.fillStyle = 'rgba(8,14,20,0.9)';
    ctx.fillRect(board.x, 170, 42, 380);
    ctx.fillStyle = board.colour;
    ctx.fillRect(board.x, 170, 42, 7);
    ctx.fillRect(board.x, 543, 42, 7);
    ctx.save();
    ctx.translate(board.x + 28, 360);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#f4f1e8';
    ctx.font = '800 20px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(board.text, 0, 0);
    ctx.restore();
  }
  void state;
}

export function drawPitchMarkings(ctx, state) {
  const pitch = PITCH_DIMENSIONS;
  const night = state.night;
  ctx.fillStyle = night ? '#0e4023' : '#1d7a3a';
  ctx.fillRect(0, 92, VIEW.width, VIEW.height - 92);
  drawAdvertisingBoards(ctx, state);
  const stripeCount = 12;
  const stripeWidth = (pitch.right - pitch.left) / stripeCount;
  for (let i = 0; i < stripeCount; i += 1) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = night ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(pitch.left + i * stripeWidth, pitch.top, stripeWidth, pitch.bottom - pitch.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  ctx.strokeRect(pitch.left, pitch.top, pitch.right - pitch.left, pitch.bottom - pitch.top);
  const centreX = (pitch.left + pitch.right) / 2;
  const centreY = (pitch.top + pitch.bottom) / 2;
  ctx.beginPath();
  ctx.moveTo(centreX, pitch.top);
  ctx.lineTo(centreX, pitch.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centreX, centreY, pitch.centreCircleRadius, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(centreX, centreY, 5, 0, 6.29);
  ctx.fill();
  drawPenaltyBoxes(ctx);
  drawCornerArcs(ctx);
  drawGoalsWithNets(ctx, state);
}

export function drawPenaltyBoxes(ctx) {
  const pitch = PITCH_DIMENSIONS;
  const centreY = (pitch.top + pitch.bottom) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  for (const side of [0, 1]) {
    const goalX = side === 0 ? pitch.left : pitch.right;
    const inward = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? goalX : goalX - pitch.penaltyDepth,
      centreY - pitch.penaltyHalfWidth,
      pitch.penaltyDepth,
      pitch.penaltyHalfWidth * 2,
    );
    ctx.strokeRect(
      side === 0 ? goalX : goalX - pitch.sixYardDepth,
      centreY - pitch.sixYardHalfWidth,
      pitch.sixYardDepth,
      pitch.sixYardHalfWidth * 2,
    );
    const spotX = goalX + inward * pitch.penaltySpotDepth;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(spotX, centreY, 4, 0, 6.29);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, centreY, 64, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
}

export function drawCornerArcs(ctx) {
  const pitch = PITCH_DIMENSIONS;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  const corners = [
    [pitch.left, pitch.top, 0],
    [pitch.right, pitch.top, Math.PI / 2],
    [pitch.right, pitch.bottom, Math.PI],
    [pitch.left, pitch.bottom, Math.PI * 1.5],
  ];
  for (const [x, y, start] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, 16, start, start + Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
}

export function drawGoalsWithNets(ctx, state) {
  const pitch = PITCH_DIMENSIONS;
  const centreY = (pitch.top + pitch.bottom) / 2;
  for (const side of [0, 1]) {
    const goalX = side === 0 ? pitch.left : pitch.right;
    const outward = side === 0 ? -1 : 1;
    const netX = goalX + outward * pitch.goalDepth;
    const bulge = netBulge(state, side);
    ctx.fillStyle = 'rgba(240,244,248,0.4)';
    ctx.beginPath();
    ctx.moveTo(goalX, centreY - pitch.goalMouthHalf);
    ctx.quadraticCurveTo(netX + outward * bulge, centreY, goalX, centreY + pitch.goalMouthHalf);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      side === 0 ? netX : goalX,
      centreY - pitch.goalMouthHalf,
      pitch.goalDepth,
      pitch.goalMouthHalf * 2,
    );
    ctx.strokeStyle = 'rgba(240,244,248,0.75)';
    ctx.lineWidth = 1.6;
    for (let i = -3; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(goalX, centreY + i * 22);
      ctx.lineTo(netX + outward * bulge * (1 - Math.abs(i) / 5), centreY + i * 16);
      ctx.stroke();
    }
    for (let i = 1; i <= 3; i += 1) {
      const netLineX = goalX + outward * (pitch.goalDepth * i) / 4;
      ctx.beginPath();
      ctx.moveTo(netLineX, centreY - pitch.goalMouthHalf + 4);
      ctx.lineTo(netLineX, centreY + pitch.goalMouthHalf - 4);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(goalX, centreY - pitch.goalMouthHalf);
    ctx.lineTo(goalX, centreY + pitch.goalMouthHalf);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const dy of [-pitch.goalMouthHalf, pitch.goalMouthHalf]) {
      ctx.beginPath();
      ctx.arc(goalX, centreY + dy, 5, 0, 6.29);
      ctx.fill();
    }
  }
}

function netBulge(state, side) {
  if (state.phase !== 'goal' || !state.lastScorer) return 0;
  const scoredSide = state.lastScorer.team === 0 ? 1 : 0;
  if (side !== scoredSide) return 0;
  return Math.max(0, 16 * Math.min(1, state.phaseTimer));
}
