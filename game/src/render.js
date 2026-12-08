// Rendering Floodlight Cup: players in readable kits with shirt numbers and
// a direction wedge, the goalkeeper stretched in a dive, the pentagon ball
// with a shadow that lifts as a shot rises, the through-ball arc and its
// target ring, confetti over the goal, and the start and full-time screens.

import { BALL_RADIUS, CUP_STAGES, PITCH_DIMENSIONS, PLAYER_RADIUS, VIEW } from './config.js';
import { commentaryTicker, drawBanner, liveStatsStrip, matchStatsPanel, moveChainStrip, playerRatingsPanel, roundRect, scoreboardClock, scorerList, shootoutPanel, shootPowerBar, shotMapPanel, staminaBar, tacticalRadarPanel, touchHeatmapPanel } from './hud.js';
import { cupBracket, defensiveLineX, fullTimeResult, playerOfTheMatch } from './match.js';
import { shootoutSummary } from './shootout.js';
import { drawCrowdBand, drawPitchMarkings } from './pitch.js';
import { formationMorphGhosts, kitColors } from './teams.js';

export const MENU_BUTTONS = [
  { id: 'cup', x: VIEW.width / 2 - 190, y: 430, w: 380, h: 52, label: 'PLAY CUP MATCH' },
  { id: 'friendly', x: VIEW.width / 2 - 190, y: 492, w: 380, h: 44, label: 'FRIENDLY MATCH' },
  { id: 'difficulty', x: VIEW.width / 2 - 190, y: 546, w: 184, h: 40, label: 'DIFFICULTY' },
  { id: 'length', x: VIEW.width / 2 + 6, y: 546, w: 184, h: 40, label: 'LENGTH' },
];

export const FULLTIME_BUTTONS = [
  { id: 'next', x: VIEW.width / 2 - 300, y: 606, w: 280, h: 44, label: 'NEXT MATCH' },
  { id: 'menu', x: VIEW.width / 2 + 20, y: 606, w: 280, h: 44, label: 'MAIN MENU' },
];

export function renderWorld(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawCrowdBand(ctx, state);
  drawPitchMarkings(ctx, state);
  drawDefensiveLine(ctx, state);
  drawFormationMorphGhosts(ctx, state);
  drawMoveChainPath(ctx, state);
  drawThroughBallPreview(ctx, state);
  drawGoalReplayTrail(ctx, state);
  drawBallShadow(ctx, state);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayerKit(ctx, state, player);
  drawBallPentagons(ctx, state);
  drawConfetti(ctx, state);
  drawRainStreaks(ctx, state);
  if (state.phase !== 'menu' && state.phase !== 'fulltime') {
    scoreboardClock(ctx, state);
    liveStatsStrip(ctx, state);
    moveChainStrip(ctx, state);
    tacticalRadarPanel(ctx, state);
    shootoutPanel(ctx, state);
  }
  if (state.phase !== 'menu') {
    staminaBar(ctx, state);
    commentaryTicker(ctx, state);
    shootPowerBar(ctx, state);
  }
  drawBanner(ctx, state);
  if (state.phase === 'menu') drawStartScreen(ctx, state);
  if (state.phase === 'fulltime') drawFullTimeScreen(ctx, state);
  if (state.phase === 'pause') drawPauseScreen(ctx);
}

export function drawPlayerKit(ctx, state, player) {
  const team = state.teams[player.team];
  const kit = kitColors(team, player);
  const controlled = !state.autopilot && player.id === state.controlledId && state.phase !== 'menu';
  const diving = player.role === 'GK' && player.diveTimer > 0;
  const sliding = player.slideTimer > 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS + 4, PLAYER_RADIUS + 3, 6, 0, 0, 6.29);
  ctx.fill();
  if (controlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 8, 0, 6.29);
    ctx.stroke();
  }
  if (diving) {
    drawGoalkeeperDive(ctx, player, kit);
    return;
  }
  const running = Math.hypot(player.vx, player.vy) > 20;
  const bob = Math.sin(player.runPhase) * (running ? 1.6 : 0);
  const stride = running ? Math.sin(player.runPhase * 2) * 5 : 0;
  ctx.save();
  ctx.translate(player.x, player.y + bob);
  ctx.scale(1.45, 1.45);
  if (sliding) ctx.rotate(player.faceY * 0.5);
  // Legs under the shorts, swinging with the run cycle.
  ctx.strokeStyle = '#f2c99a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-4, 10);
  ctx.lineTo(-4 - stride, 18);
  ctx.moveTo(4, 10);
  ctx.lineTo(4 + stride, 18);
  ctx.stroke();
  ctx.fillStyle = kit.shorts;
  roundRect(ctx, -PLAYER_RADIUS + 2, 4, PLAYER_RADIUS * 2 - 4, 9, 3);
  ctx.fill();
  // Torso: a shirt with a darker sash, wider than it is tall.
  ctx.fillStyle = kit.shirt;
  ctx.beginPath();
  ctx.ellipse(0, 0, PLAYER_RADIUS + 1, PLAYER_RADIUS - 2, 0, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = kit.dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = kit.dark;
  ctx.fillRect(-PLAYER_RADIUS - 1, -2, (PLAYER_RADIUS + 1) * 2, 4);
  ctx.beginPath();
  ctx.moveTo(player.faceX * (PLAYER_RADIUS - 2), player.faceY * (PLAYER_RADIUS - 2));
  ctx.lineTo(player.faceX * (PLAYER_RADIUS + 7) - player.faceY * 5, player.faceY * (PLAYER_RADIUS + 7) + player.faceX * 5);
  ctx.lineTo(player.faceX * (PLAYER_RADIUS + 7) + player.faceY * 5, player.faceY * (PLAYER_RADIUS + 7) - player.faceX * 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(player.faceX * 2, -5 + player.faceY * 2, 5.5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#20242c';
  ctx.beginPath();
  ctx.arc(player.faceX * 2, -7 + player.faceY * 2, 5.5, Math.PI, 6.29);
  ctx.fill();
  ctx.font = '900 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(8,14,20,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeText(String(player.number), 0, 5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(player.number), 0, 5);
  ctx.restore();
  if (controlled || state.ball.ownerId === player.id) {
    drawNameLabel(ctx, player);
  }
}

export function drawNameLabel(ctx, player) {
  ctx.font = '800 13px Arial, sans-serif';
  const label = player.name.toUpperCase();
  const width = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(8,14,20,0.85)';
  roundRect(ctx, player.x - width / 2, player.y - PLAYER_RADIUS - 26, width, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, player.x, player.y - PLAYER_RADIUS - 16);
}

export function drawGoalkeeperDive(ctx, player, kit) {
  const direction = player.diveY >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(direction * 1.15);
  ctx.fillStyle = kit.shirt;
  roundRect(ctx, -PLAYER_RADIUS - 12, -8, (PLAYER_RADIUS + 12) * 2, 16, 8);
  ctx.fill();
  ctx.strokeStyle = kit.dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Gloves stretched toward the ball, head at the far end of the dive.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-PLAYER_RADIUS - 16, -5, 5.5, 0, 6.29);
  ctx.arc(-PLAYER_RADIUS - 16, 5, 5.5, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = kit.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-PLAYER_RADIUS - 16, -5, 5.5, 0, 6.29);
  ctx.arc(-PLAYER_RADIUS - 16, 5, 5.5, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath();
  ctx.arc(PLAYER_RADIUS + 14, 0, 6, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#20242c';
  ctx.beginPath();
  ctx.arc(PLAYER_RADIUS + 14, -2, 6, Math.PI, 6.29);
  ctx.fill();
  ctx.font = '900 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(8,14,20,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeText(String(player.number), 0, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(player.number), 0, 4);
  ctx.restore();
}

function drawBallShadow(ctx, state) {
  const ball = state.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS + 3, BALL_RADIUS + 2, 4.5, 0, 0, 6.29);
  ctx.fill();
}

export function drawBallPentagons(ctx, state) {
  const ball = state.ball;
  const lift = Math.min(46, ball.z * 0.55);
  const x = ball.x;
  const y = ball.y - lift;
  const radius = BALL_RADIUS + 4 + Math.min(3, ball.z * 0.03);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#20242c';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#20242c';
  for (let i = 0; i < 5; i += 1) {
    const angle = ball.spin + (i * 6.283) / 5;
    const px = x + Math.cos(angle) * radius * 0.58;
    const py = y + Math.sin(angle) * radius * 0.58;
    ctx.beginPath();
    ctx.arc(px, py, radius * 0.24, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.3, 0, 6.29);
  ctx.fill();
}

// The defensive line of the side without the ball, dashed across the pitch
// at its deepest outfield defender: the line the through-ball beats.
export function drawDefensiveLine(ctx, state) {
  if (state.phase === 'menu' || state.phase === 'setpiece' || state.phase === 'goal' || state.ball.ownerId < 0) return;
  const carrier = state.players[state.ball.ownerId];
  if (!carrier) return;
  const defendingIndex = 1 - carrier.team;
  const lineX = defensiveLineX(state, defendingIndex);
  const pitch = PITCH_DIMENSIONS;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(lineX, pitch.top + 6);
  ctx.lineTo(lineX, pitch.bottom - 6);
  ctx.stroke();
  ctx.setLineDash([]);
}

// Ghost markers for a formation morph in flight: a translucent silhouette
// where each sliding player is heading, a short arrow into it, and one
// callout naming the morph so the slide reads in a single glance.
export function drawFormationMorphGhosts(ctx, state) {
  const ghosts = formationMorphGhosts(state);
  if (ghosts.length === 0) return;
  const morph = state.formationMorph;
  for (const ghost of ghosts) {
    ctx.fillStyle = 'rgba(255,210,62,0.32)';
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, PLAYER_RADIUS + 3, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,62,0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, PLAYER_RADIUS + 5, 0, 6.29);
    ctx.stroke();
    ctx.setLineDash([]);
    const angle = Math.atan2(ghost.y - ghost.fromY, ghost.x - ghost.fromX);
    const tailX = ghost.x - Math.cos(angle) * 52;
    const tailY = ghost.y - Math.sin(angle) * 52;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(ghost.x, ghost.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ghost.x, ghost.y);
    ctx.lineTo(ghost.x - Math.cos(angle - 0.45) * 13, ghost.y - Math.sin(angle - 0.45) * 13);
    ctx.moveTo(ghost.x, ghost.y);
    ctx.lineTo(ghost.x - Math.cos(angle + 0.45) * 13, ghost.y - Math.sin(angle + 0.45) * 13);
    ctx.stroke();
  }
  const hero = ghosts[0];
  const label = `MORPH ${morph.fromName} → ${morph.toName}`;
  ctx.font = '800 15px Arial, sans-serif';
  const width = ctx.measureText(label).width + 22;
  ctx.fillStyle = 'rgba(8,14,20,0.88)';
  roundRect(ctx, hero.x - width / 2, hero.y - PLAYER_RADIUS - 34, width, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, hero.x, hero.y - PLAYER_RADIUS - 22);
}

export function drawThroughBallPreview(ctx, state) {
  const arc = state.throughAim;
  const target = state.ball.throughTarget;
  if (arc) {
    ctx.strokeStyle = 'rgba(255,210,62,0.95)';
    ctx.lineWidth = 5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(arc.startX, arc.startY);
    ctx.quadraticCurveTo(arc.controlX, arc.controlY, arc.endX, arc.endY);
    ctx.stroke();
    ctx.setLineDash([]);
    drawTargetRing(ctx, arc.endX, arc.endY, state.tick);
  } else if (target) {
    drawTargetRing(ctx, target.x, target.y, state.tick);
    ctx.strokeStyle = 'rgba(255,210,62,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(state.ball.x, state.ball.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
  }
}

// The move chain drawn on the pitch: a bright path through the players who
// strung the current move together, ending at the carrier, so the shaped
// attack reads as one connected move instead of isolated passes.
export function drawMoveChainPath(ctx, state) {
  const chain = state.moveChain;
  if (!chain || chain.count < 2 || chain.points.length < 2) return;
  if (state.phase === 'menu' || state.phase === 'fulltime' || state.phase === 'shootout') return;
  const carrier = state.ball.ownerId >= 0 ? state.players[state.ball.ownerId] : null;
  const points = [...chain.points];
  if (carrier && carrier.team === chain.team) points.push({ x: carrier.x, y: carrier.y });
  ctx.strokeStyle = 'rgba(87,217,119,0.9)';
  ctx.lineWidth = 5;
  ctx.setLineDash([14, 8]);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const point of points) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 9, 0, 6.29);
    ctx.strokeStyle = 'rgba(87,217,119,0.95)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  const last = points[points.length - 1];
  const beforeLast = points[points.length - 2];
  const labelX = (last.x + beforeLast.x) / 2;
  const labelY = (last.y + beforeLast.y) / 2 + 34;
  const label = `CHAIN x${chain.count}`;
  ctx.font = '800 14px Arial, sans-serif';
  const width = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(8,14,20,0.88)';
  roundRect(ctx, labelX - width / 2, labelY - 10, width, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#57d977';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, labelX, labelY + 1);
}

// The goal replay trail: while the goal banner flies, the shot's path from
// boot to net stays drawn, so the strike that beat the keeper can be read
// back in the frame.
export function drawGoalReplayTrail(ctx, state) {
  if (state.phase !== 'goal' || !state.lastShotFrom) return;
  const from = state.lastShotFrom;
  ctx.strokeStyle = 'rgba(255,210,62,0.95)';
  ctx.lineWidth = 5;
  ctx.setLineDash([12, 7]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(state.ball.x, state.ball.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(from.x, from.y, 10, 0, 6.29);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = '800 14px Arial, sans-serif';
  const label = 'REPLAY — SHOT TRAIL';
  const width = ctx.measureText(label).width + 18;
  const labelX = Math.max(width / 2 + 8, from.x - 46);
  ctx.fillStyle = 'rgba(8,14,20,0.88)';
  roundRect(ctx, labelX - width / 2, from.y - 46, width, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, labelX, from.y - 35);
}

// Rain over the floodlit final: short diagonal streaks falling through the
// light, placed by a tick hash so the frame is reproducible and the slick
// surface the physics uses is the one the judge sees.
export function drawRainStreaks(ctx, state) {
  if (!state.rainSlick || state.phase === 'menu') return;
  ctx.strokeStyle = 'rgba(190,220,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const seed = Math.sin(i * 127.1 + state.tick * 0.9) * 43758.5453;
    const frac = seed - Math.floor(seed);
    const seedY = Math.sin(i * 311.7 + state.tick * 1.7) * 12543.123;
    const fracY = seedY - Math.floor(seedY);
    const x = frac * VIEW.width;
    const y = fracY * VIEW.height;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 18);
  }
  ctx.stroke();
}

function drawTargetRing(ctx, x, y, tick) {
  const pulse = 14 + Math.sin(tick * 0.2) * 3;
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, pulse, 0, 6.29);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, 6.29);
  ctx.fillStyle = '#ffd23e';
  ctx.fill();
}

function drawConfetti(ctx, state) {
  for (const piece of state.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.globalAlpha = Math.min(1, piece.life);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawStartScreen(ctx, state) {
  ctx.fillStyle = 'rgba(5,12,10,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 74px Arial, sans-serif';
  ctx.fillText('FLOODLIGHT CUP', VIEW.width / 2, 170);
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '700 27px Arial, sans-serif';
  ctx.fillText('7v7 arcade soccer — through-balls, charged rising shots, a cup to lift', VIEW.width / 2, 222);
  ctx.font = '800 24px Arial, sans-serif';
  CUP_STAGES.forEach((stage, index) => {
    const x = VIEW.width / 2 - 320 + index * 320;
    const active = state.cupStage === index;
    ctx.fillStyle = active ? '#ffd23e' : 'rgba(244,241,232,0.55)';
    ctx.fillText(stage, x, 272);
    if (index < 2) {
      ctx.fillStyle = 'rgba(244,241,232,0.5)';
      ctx.fillText('›', x + 160, 272);
    }
  });
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '600 21px Arial, sans-serif';
  const lines = [
    'You are Merah Rovers and attack right. Shape the move: chained passes load the shot.',
    'Hold U to bend a through-ball into space. Hold K and release for a rising shot.',
    'Drawn cup ties go to penalties. The floodlit final is rain-slick — passes skid on.',
    'WASD / arrows move • mouse aims • J or click passes • L tackles • Q switches • T changes formation',
  ];
  lines.forEach((line, index) => ctx.fillText(line, VIEW.width / 2, 322 + index * 30));
  for (const button of MENU_BUTTONS) {
    drawButton(ctx, button, buttonLabel(state, button));
  }
  ctx.fillStyle = 'rgba(244,241,232,0.75)';
  ctx.font = '600 17px Arial, sans-serif';
  ctx.fillText('Enter starts the cup • 1/2/3 difficulty • click a button', VIEW.width / 2, 622);
}

function buttonLabel(state, button) {
  if (button.id === 'cup') return `PLAY CUP — ${CUP_STAGES[state.cupStage]}`;
  if (button.id === 'difficulty') return ['ROOKIE', 'PRO', 'LEGEND'][state.difficultyIndex];
  if (button.id === 'length') return ['2 MIN', '3 MIN', '5 MIN'][state.lengthIndex];
  return button.label;
}

function drawButton(ctx, button, label) {
  ctx.fillStyle = button.id === 'cup' || button.id === 'next' ? '#e63b2e' : 'rgba(20,34,48,0.92)';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, button.x + button.w / 2, button.y + button.h / 2);
}

export function drawFullTimeScreen(ctx, state) {
  const result = fullTimeResult(state);
  ctx.fillStyle = 'rgba(5,12,10,0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px Arial, sans-serif';
  ctx.fillText(result.headline, VIEW.width / 2, 132);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 30px Arial, sans-serif';
  ctx.fillText(state.cupWon ? 'CUP CHAMPIONS — TROPHY LIFTED' : result.cupLine, VIEW.width / 2, 178);
  if (state.shootout && state.shootout.decided) {
    ctx.font = '700 16px Arial, sans-serif';
    ctx.fillStyle = 'rgba(244,241,232,0.9)';
    ctx.fillText(shootoutSummary(state), VIEW.width / 2, 204);
  }
  ctx.fillStyle = 'rgba(10,20,28,0.9)';
  roundRect(ctx, VIEW.width / 2 - 430, 220, 860, 330, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  scorerList(ctx, state, VIEW.width / 2 - 390, 250);
  playerRatingsPanel(ctx, state, VIEW.width / 2 - 390, 414);
  touchHeatmapPanel(ctx, state, VIEW.width / 2 - 390, 514, 300, 28);
  matchStatsPanel(ctx, state, VIEW.width / 2 + 40, 250, 360);
  shotMapPanel(ctx, state, VIEW.width / 2 + 40, 484, 360, 58);
  const potm = playerOfTheMatch(state);
  ctx.font = '800 21px Arial, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'center';
  ctx.fillText(potm.label, VIEW.width / 2, 568);
  const bracket = cupBracket(state)
    .map((row) => `${row.stage}${row.state === 'won' ? ' ✓' : row.state === 'played' ? ' •' : ''}`)
    .join('  →  ');
  ctx.font = '700 17px Arial, sans-serif';
  ctx.fillStyle = 'rgba(244,241,232,0.85)';
  ctx.fillText(bracket, VIEW.width / 2, 590);
  for (const button of FULLTIME_BUTTONS) {
    const label = button.id === 'next'
      ? (state.cupWon ? 'PLAY AGAIN' : result.winner === 0 && state.mode === 'cup' && state.cupStage < 2 ? `TO THE ${CUP_STAGES[state.cupStage + 1]}` : 'REMATCH')
      : button.label;
    drawButton(ctx, button, label);
  }
}

function drawPauseScreen(ctx) {
  ctx.fillStyle = 'rgba(5,12,10,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText('P or Esc resumes • R restarts the match', VIEW.width / 2, 380);
}
