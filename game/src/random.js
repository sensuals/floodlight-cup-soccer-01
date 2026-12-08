// Seeded randomness for Floodlight Cup. The simulation never calls
// Math.random: every stream is a mulberry32 generator forked from the match
// seed, so the same seed and the same inputs always play the same match and
// every screenshot scene renders the same frame on every machine.

export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function forkRandomStream(seed, streamIndex) {
  const mixed = (seed ^ Math.imul(streamIndex + 1, 0x9e3779b1)) >>> 0;
  return createSeededRandom(mixed);
}

export function randomRange(random, low, high) {
  return low + random() * (high - low);
}

export function randomSign(random) {
  return random() < 0.5 ? -1 : 1;
}
