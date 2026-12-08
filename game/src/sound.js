// Synthesised match sound for Floodlight Cup: the referee's whistle, the thump
// of a kick, the ring of a post, and a crowd that roars when the ball crosses
// the line. Everything is WebAudio oscillators and filtered noise, so the
// game ships no audio files and loads nothing from the network.

export function createMatchSound() {
  let context = null;
  function ensureContext() {
    if (!context) {
      try {
        context = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }
  return {
    unlock() {
      ensureContext();
    },
    play(event) {
      const ctx = ensureContext();
      if (!ctx) return;
      if (event.kind === 'whistle') playWhistle(ctx);
      else if (event.kind === 'kick' || event.kind === 'shot') playKick(ctx, event.kind === 'shot');
      else if (event.kind === 'post') playPostPing(ctx);
      else if (event.kind === 'goal') playCrowdRoar(ctx);
      else if (event.kind === 'fulltime') {
        playWhistle(ctx);
        playCrowdRoar(ctx);
      } else if (event.kind === 'tackle' || event.kind === 'parry' || event.kind === 'catch') playKick(ctx, false);
    },
  };
}

export function playWhistle(ctx) {
  const now = ctx.currentTime;
  for (let i = 0; i < 2; i += 1) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    gain.gain.setValueAtTime(0.0001, now + i * 0.16);
    gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.16 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + i * 0.16);
    osc.stop(now + i * 0.16 + 0.15);
  }
}

export function playKick(ctx, hard) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(hard ? 160 : 120, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.12);
  gain.gain.setValueAtTime(hard ? 0.22 : 0.13, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

export function playPostPing(ctx) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 1180;
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.42);
}

export function playCrowdRoar(ctx) {
  const now = ctx.currentTime;
  const length = Math.floor(ctx.sampleRate * 1.4);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.min(1, i / 4000) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.24, now + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
}
