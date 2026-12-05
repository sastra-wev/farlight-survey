// Farlight Survey — tiny WebAudio bleeps, all synthesised in code: no audio files,
// no network. The context is created on the first user gesture, so it never blocks
// a silent load, and every call is guarded so a missing AudioContext cannot break play.

let context = null;

function audio() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

/** Unlock audio from a user gesture (call from keydown / mousedown). */
export function unlockAudio() {
  const ctx = audio();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

/** One short oscillator blip: frequency slides from `from` to `to` over `seconds`. */
export function blip(from, to, seconds, type = 'sine', volume = 0.08) {
  const ctx = audio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Sound is garnish; a failure here must never stop the game.
  }
}

export const sfx = {
  scanTick() { blip(880, 1320, 0.09, 'sine', 0.05); },
  scanDone() { blip(520, 1560, 0.35, 'triangle', 0.09); blip(780, 1560, 0.3, 'sine', 0.05); },
  mined() { blip(220, 140, 0.12, 'square', 0.05); },
  docked() { blip(440, 660, 0.25, 'sine', 0.07); },
  hit() { blip(160, 60, 0.25, 'sawtooth', 0.09); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, f, 0.3, 'triangle', 0.08), i * 120)); },
  lose() { blip(330, 110, 0.7, 'triangle', 0.08); },
};
