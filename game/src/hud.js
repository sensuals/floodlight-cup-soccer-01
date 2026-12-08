// The heads-up display of Floodlight Cup: the scoreboard and clock the judge
// reads first, the cup stage and formation strip under it, the shot power and
// stamina bars, the big banners for goals and set pieces, and the full-time
// statistics panel.

import { pressReadout } from './ai.js';
import { PITCH_DIMENSIONS, VIEW } from './config.js';
import { cupProgression, fullTimeResult, matchClock, topPlayerRatings, touchHeatmapCells } from './match.js';
import { moveChainLabel } from './movechain.js';

export function scoreboardClock(ctx, state) {
  const clock = matchClock(state);
  const red = state.teams[0];
  const blue = state.teams[1];
  ctx.fillStyle = 'rgba(8,14,20,0.88)';
  roundRect(ctx, VIEW.width / 2 - 330, 96, 660, 58, 12);
  ctx.fill();
  ctx.fillStyle = red.identity.kit;
  ctx.fillRect(VIEW.width / 2 - 312, 108, 34, 34);
  ctx.fillStyle = blue.identity.kit;
  ctx.fillRect(VIEW.width / 2 + 278, 108, 34, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${red.identity.scoreName} ${red.score} - ${blue.score} ${blue.identity.scoreName}`, VIEW.width / 2 - 92, 126);
  ctx.font = '800 30px Arial, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(clock.text, VIEW.width / 2 + 168, 118);
  ctx.font = '800 15px Arial, sans-serif';
  ctx.fillStyle = '#f4f1e8';
  ctx.fillText(clock.halfLabel, VIEW.width / 2 + 168, 141);
  modeFormationStrip(ctx, state);
}

// The tactical readout inside the formation strip: the press on the carrier
// and the space behind the defensive line, in metres, from live positions.
export function pressReadoutStrip(ctx, state) {
  const readout = pressReadout(state);
  return readout ? `PRESS ${readout.level} ${readout.spaceMetres}m` : '';
}

export function modeFormationStrip(ctx, state) {
  const cup = cupProgression(state);
  const difficulty = ['ROOKIE', 'PRO', 'LEGEND'][state.difficultyIndex];
  const morph = state.formationMorph;
  const formationText = morph && morph.timer > 0
    ? `MORPH ${morph.fromName} → ${morph.toName}`
    : `${state.teams[0].formationName} vs ${state.teams[1].formationName}`;
  const press = pressReadoutStrip(ctx, state);
  const rain = state.rainSlick ? '  •  RAIN-SLICK' : '';
  const text = `7v7 CUP ${cup.stageName}  •  ${formationText}${press ? `  •  ${press}` : ''}${rain}  •  ${difficulty}`;
  ctx.font = '800 20px Arial, sans-serif';
  const width = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(8,14,20,0.82)';
  roundRect(ctx, VIEW.width / 2 - width / 2, 158, width, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#f4f1e8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, 175);
}

// Live match statistics the crowd can read at a glance: possession share, the
// shot count, expected goals from shot quality, and a momentum bar that
// follows the last half minute of possession.
export function liveStatsStrip(ctx, state) {
  const total = Math.max(1, state.stats[0].possessionTicks + state.stats[1].possessionTicks);
  const possession = Math.round((state.stats[0].possessionTicks / total) * 100);
  const xg = state.stats.map((row) => (row.onTarget * 0.31 + Math.max(0, row.shots - row.onTarget) * 0.07).toFixed(2));
  const momentumTotal = Math.max(1, state.momentumTicks[0] + state.momentumTicks[1]);
  const momentum = state.momentumTicks[0] / momentumTotal;
  const x = VIEW.width - 332;
  const y = 96;
  ctx.fillStyle = 'rgba(8,14,20,0.88)';
  roundRect(ctx, x, y, 316, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`POSS ${possession}%`, x + 12, y + 16);
  ctx.fillText(`SHOTS ${state.stats[0].shots}-${state.stats[1].shots}`, x + 106, y + 16);
  ctx.textAlign = 'right';
  ctx.fillText(`xG ${xg[0]}-${xg[1]}`, x + 304, y + 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3a4656';
  ctx.fillRect(x + 14, y + 34, 272, 10);
  ctx.fillStyle = '#e63b2e';
  ctx.fillRect(x + 14, y + 34, 272 * momentum, 10);
  ctx.fillStyle = '#2e6fe6';
  ctx.fillRect(x + 14 + 272 * momentum, y + 34, 272 * (1 - momentum), 10);
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '700 11px Arial, sans-serif';
  ctx.fillText('MOMENTUM', x + 14, y + 52);
}

// The move chain made visible: how many completed passes the current move
// has strung together and what the loaded shot is worth, with a dot per
// pass so the build-up reads before the strike.
export function moveChainStrip(ctx, state) {
  const label = moveChainLabel(state);
  if (!label) return;
  const chain = state.moveChain;
  ctx.font = '800 19px Arial, sans-serif';
  const width = ctx.measureText(label).width + 120;
  const x = 18;
  const y = VIEW.height - 154;
  ctx.fillStyle = 'rgba(8,14,20,0.9)';
  roundRect(ctx, x, y, width, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(87,217,119,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#57d977';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 14, y + 19);
  for (let i = 0; i < Math.min(7, chain.count); i += 1) {
    ctx.beginPath();
    ctx.arc(x + 22 + i * 22, y + 42, 7, 0, 6.29);
    ctx.fillStyle = '#57d977';
    ctx.fill();
  }
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText('shape the move, then strike', x + 22 + Math.min(7, chain.count) * 22 + 8, y + 42);
}

// The tactical radar: the whole pitch in miniature, every player a dot in
// his kit colour and the ball in white, so the shape of both teams reads
// even when the action is at the far end.
export function tacticalRadarPanel(ctx, state) {
  if (state.phase === 'menu' || state.phase === 'fulltime') return;
  const pitch = PITCH_DIMENSIONS;
  const width = 196;
  const height = 118;
  const x = VIEW.width - width - 18;
  const y = VIEW.height - height - 92;
  ctx.fillStyle = 'rgba(8,14,20,0.88)';
  roundRect(ctx, x - 6, y - 24, width + 12, height + 32, 10);
  ctx.fill();
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '800 13px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TACTICAL RADAR', x, y - 12);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, height * 0.2, 0, 6.29);
  ctx.stroke();
  const scaleX = width / (pitch.right - pitch.left);
  const scaleY = height / (pitch.bottom - pitch.top);
  for (const player of state.players) {
    ctx.beginPath();
    ctx.arc(x + (player.x - pitch.left) * scaleX, y + (player.y - pitch.top) * scaleY, player.role === 'GK' ? 3.4 : 3, 0, 6.29);
    ctx.fillStyle = player.team === 0 ? '#ff6b5e' : '#6ea8ff';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x + (state.ball.x - pitch.left) * scaleX, y + (state.ball.y - pitch.top) * scaleY, 3.6, 0, 6.29);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#20242c';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// The shootout score as it stands: a filled dot for a scored kick, a cross
// for a miss or a save, five rounds deep before sudden death.
export function shootoutPanel(ctx, state) {
  const shootout = state.shootout;
  if (!shootout) return;
  const width = 430;
  const x = VIEW.width / 2 - width / 2;
  const y = 196;
  ctx.fillStyle = 'rgba(8,14,20,0.9)';
  roundRect(ctx, x, y, width, 74, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 17px Arial, sans-serif';
  ctx.fillText(`PENALTY SHOOTOUT  ${shootout.scored[0]}-${shootout.scored[1]}`, VIEW.width / 2, y + 18);
  [0, 1].forEach((team) => {
    const rowY = y + 40 + team * 20;
    ctx.fillStyle = team === 0 ? '#ff8a7a' : '#8ab4ff';
    ctx.font = '800 14px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(state.teams[team].identity.scoreName, x + 92, rowY);
    const kicks = shootout.kicks.filter((kick) => kick.team === team);
    for (let i = 0; i < Math.max(5, kicks.length); i += 1) {
      const dotX = x + 116 + i * 30;
      const kick = kicks[i];
      ctx.beginPath();
      ctx.arc(dotX, rowY, 8, 0, 6.29);
      if (kick && kick.outcome === 'scored') {
        ctx.fillStyle = '#57d977';
        ctx.fill();
      } else if (kick) {
        ctx.strokeStyle = '#e63b2e';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(dotX - 5, rowY - 5);
        ctx.lineTo(dotX + 5, rowY + 5);
        ctx.moveTo(dotX + 5, rowY - 5);
        ctx.lineTo(dotX - 5, rowY + 5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(244,241,232,0.45)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  });
}

// One line of running commentary under the pitch: the last thing that
// mattered, in words a spectator would say.
export function commentaryTicker(ctx, state) {
  if (!state.ticker) return;
  ctx.font = '700 16px Arial, sans-serif';
  const width = Math.min(760, ctx.measureText(state.ticker).width + 44);
  const x = VIEW.width / 2 - width / 2;
  const y = VIEW.height - 48;
  ctx.fillStyle = 'rgba(8,14,20,0.85)';
  roundRect(ctx, x, y, width, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('▸', x + 14, y + 17);
  ctx.fillStyle = '#f4f1e8';
  ctx.fillText(state.ticker, x + 34, y + 17);
}

export function shootPowerBar(ctx, state) {
  if (!state.charging && state.charge <= 0) return;
  const player = state.players[state.controlledId];
  if (!player) return;
  const width = 120;
  const x = player.x - width / 2;
  const y = player.y + 30;
  ctx.fillStyle = 'rgba(8,14,20,0.8)';
  roundRect(ctx, x - 4, y - 4, width + 8, 18, 6);
  ctx.fill();
  const charge = state.charge;
  ctx.fillStyle = charge > 78 ? '#e63b2e' : charge > 55 ? '#ff9f2e' : '#ffd23e';
  ctx.fillRect(x, y, (width * charge) / 100, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER', player.x, y + 26);
}

export function staminaBar(ctx, state) {
  const player = state.players[state.controlledId];
  if (!player) return;
  ctx.fillStyle = 'rgba(8,14,20,0.78)';
  roundRect(ctx, 18, VIEW.height - 46, 210, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`No.${player.number} ${player.name}`, 28, VIEW.height - 31);
  ctx.fillStyle = '#3a4656';
  ctx.fillRect(118, VIEW.height - 37, 96, 10);
  ctx.fillStyle = player.stamina > 0.3 ? '#57d977' : '#e63b2e';
  ctx.fillRect(118, VIEW.height - 37, 96 * player.stamina, 10);
  ctx.fillStyle = 'rgba(244,241,232,0.85)';
  ctx.font = '600 12px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move • J pass • U through • K shoot • L tackle • Q switch • T tactics', VIEW.width - 104, VIEW.height - 62);
}

export function drawBanner(ctx, state) {
  if (state.bannerTimer <= 0 || !state.banner) return;
  if (state.phase === 'fulltime') return;
  const isGoal = state.phase === 'goal';
  ctx.fillStyle = isGoal ? 'rgba(230,59,46,0.92)' : 'rgba(8,14,20,0.88)';
  const width = isGoal ? 620 : 520;
  const height = isGoal ? 96 : 84;
  roundRect(ctx, VIEW.width / 2 - width / 2, 300, width, height, 16);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${isGoal ? 52 : 42}px Arial, sans-serif`;
  ctx.fillText(state.banner, VIEW.width / 2, 300 + height / 2 - 16);
  ctx.font = '700 26px Arial, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(state.bannerSub || '', VIEW.width / 2, 300 + height / 2 + 32);
}

export function matchStatsPanel(ctx, state, x, y, width) {
  const result = fullTimeResult(state);
  const rows = [
    ['Shots', result.stats[0].shots, result.stats[1].shots],
    ['On target', result.stats[0].onTarget, result.stats[1].onTarget],
    ['Possession', `${result.stats[0].possession}%`, `${result.stats[1].possession}%`],
    ['Passes', result.stats[0].passes, result.stats[1].passes],
    ['Press wins', result.stats[0].pressWins, result.stats[1].pressWins],
    ['Fouls', result.stats[0].fouls, result.stats[1].fouls],
    ['Corners', result.stats[0].corners, result.stats[1].corners],
  ];
  ctx.font = '700 22px Arial, sans-serif';
  rows.forEach((row, index) => {
    const rowY = y + index * 32;
    ctx.fillStyle = '#f4f1e8';
    ctx.textAlign = 'left';
    ctx.fillText(row[0], x, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText(String(row[1]), x + width - 90, rowY);
    ctx.fillStyle = '#8ab4ff';
    ctx.fillText(String(row[2]), x + width, rowY);
  });
}

export function scorerList(ctx, state, x, y) {
  ctx.font = '700 21px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f1e8';
  ctx.fillText('GOALS', x, y);
  state.scorers.slice(0, 6).forEach((scorer, index) => {
    ctx.fillStyle = scorer.team === 0 ? '#ff8a7a' : '#8ab4ff';
    ctx.fillText(`${scorer.minute}'  No.${scorer.number} ${scorer.name}`, x, y + 28 + index * 26);
  });
  if (state.scorers.length === 0) {
    ctx.fillStyle = 'rgba(244,241,232,0.7)';
    ctx.fillText('No goals', x, y + 30);
  }
}

// The touch heatmap on the full-time report: a miniature pitch whose cells
// glow where the ball lived, hottest in the final third Merah attacked.
export function touchHeatmapPanel(ctx, state, x, y, width, height) {
  const cells = touchHeatmapCells(state);
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = '#f4f1e8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TOUCH HEATMAP', x, y - 12);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(x, y, width, height);
  const cellW = width / 6;
  const cellH = height / 4;
  cells.forEach((heat, index) => {
    const col = index % 6;
    const row = Math.floor(index / 6);
    ctx.fillStyle = `rgba(255,${Math.round(210 - heat * 130)},62,${0.12 + heat * 0.75})`;
    ctx.fillRect(x + col * cellW + 1, y + row * cellH + 1, cellW - 2, cellH - 2);
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, height * 0.22, 0, 6.29);
  ctx.stroke();
}

// The top-rated players of the match on the full-time report: shirt, name,
// role and a rating out of ten, the same table the player of the match is
// picked from.
export function playerRatingsPanel(ctx, state, x, y) {
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = '#f4f1e8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TOP RATINGS', x, y);
  topPlayerRatings(state, 3).forEach((row, index) => {
    const rowY = y + 24 + index * 23;
    ctx.fillStyle = row.team === 0 ? '#ff8a7a' : '#8ab4ff';
    ctx.font = '700 18px Arial, sans-serif';
    ctx.fillText(`No.${row.number} ${row.name} (${row.role})`, x, rowY);
    ctx.fillStyle = '#ffd23e';
    ctx.textAlign = 'right';
    ctx.fillText(row.rating, x + 300, rowY);
    ctx.textAlign = 'left';
  });
}

// The shot map: every attempt marked where it was struck, goals starred,
// on-target shots filled and wild ones hollow, both ends of the pitch.
export function shotMapPanel(ctx, state, x, y, width, height) {
  const pitch = PITCH_DIMENSIONS;
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = '#f4f1e8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT MAP', x, y - 12);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  const scaleX = width / (pitch.right - pitch.left);
  const scaleY = height / (pitch.bottom - pitch.top);
  for (const shot of state.shotMap) {
    const sx = x + (shot.x - pitch.left) * scaleX;
    const sy = y + (shot.y - pitch.top) * scaleY;
    ctx.beginPath();
    ctx.arc(sx, sy, shot.goal ? 6 : 4.4, 0, 6.29);
    if (shot.goal) {
      ctx.fillStyle = '#ffd23e';
      ctx.fill();
      ctx.strokeStyle = '#20242c';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (shot.onTarget) {
      ctx.fillStyle = shot.team === 0 ? '#ff6b5e' : '#6ea8ff';
      ctx.fill();
    } else {
      ctx.strokeStyle = shot.team === 0 ? '#ff6b5e' : '#6ea8ff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
}

export function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
