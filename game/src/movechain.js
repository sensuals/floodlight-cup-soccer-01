// Move chains for Floodlight Cup: consecutive completed passes in one
// possession build a chain, and a shot struck at the end of a chain carries
// the move's momentum into the strike. Shaping a move through the press is
// worth more than chasing the ball and shooting at once.

export function createMoveChain() {
  return { team: -1, count: 0, points: [], lastOwnerId: -1 };
}

// A pass leaves the boot: the passer joins the chain's drawn path and his
// own pass tally grows for the full-time ratings.
export function recordChainPass(state, passer) {
  passer.passes = (passer.passes || 0) + 1;
  const chain = state.moveChain;
  if (chain.team !== passer.team) {
    chain.team = passer.team;
    chain.count = 0;
    chain.points = [];
  }
  chain.points.push({ x: passer.x, y: passer.y, playerId: passer.id });
  if (chain.points.length > 6) chain.points.shift();
}

// The ball arrives: a completed pass to the intended receiver extends the
// chain, a change of possession starts a fresh one, and a loose ball leaves
// the chain standing until somebody owns it again.
export function updateMoveChain(state) {
  const chain = state.moveChain;
  const ownerId = state.ball.ownerId;
  if (ownerId < 0 || ownerId === chain.lastOwnerId) return;
  const owner = state.players[ownerId];
  if (!owner) return;
  if (chain.team === owner.team && state.ball.targetId === ownerId && chain.lastOwnerId >= 0) {
    chain.count += 1;
    chain.points.push({ x: owner.x, y: owner.y, playerId: ownerId });
    if (chain.points.length > 6) chain.points.shift();
    if (chain.count >= 3) {
      state.ticker = `Move chain x${chain.count} — ${owner.name} keeps it moving, the shot is loading`;
    }
  } else if (chain.team !== owner.team) {
    chain.team = owner.team;
    chain.count = 0;
    chain.points = [{ x: owner.x, y: owner.y, playerId: ownerId }];
  }
  chain.lastOwnerId = ownerId;
}

// The reward for the shaped move: a chain of three completed passes loads
// the shot by fifteen percent, four by twenty, five or more by the cap of
// twenty-five, and the strike flies truer because the defence is still
// turning.
export function moveChainBonus(state) {
  const chain = state.moveChain;
  if (!chain || chain.count < 3) return { passes: chain ? chain.count : 0, powerPercent: 0, spreadScale: 1 };
  const powerPercent = Math.min(25, chain.count * 5);
  return { passes: chain.count, powerPercent, spreadScale: Math.max(0.45, 1 - powerPercent * 0.02) };
}

export function spendMoveChain(state) {
  state.moveChain.count = 0;
  state.moveChain.points = [];
  state.moveChain.lastOwnerId = -1;
}

export function moveChainLabel(state) {
  const bonus = moveChainBonus(state);
  if (bonus.powerPercent <= 0) return '';
  return `MOVE CHAIN x${bonus.passes} • SHOT +${bonus.powerPercent}%`;
}
