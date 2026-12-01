// All sound is synthesized with WebAudio: short oscillator blips, no files.
// The context is created lazily on the first user gesture; until then every
// call is a safe no-op, so headless screenshot runs stay silent and happy.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context !== null && context.state === 'running';
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
      return false;
    }
    return context.state === 'running';
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function blip(freq, dur, type, slideTo, volume) {
    if (muted || !ensure()) return;
    try {
      const now = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    shoot() { blip(880, 0.07, 'square', 420, 0.25); },
    hit() { blip(220, 0.12, 'sawtooth', 60, 0.5); },
    boom() { blip(140, 0.35, 'sawtooth', 30, 0.7); },
    catchOrb() { blip(660, 0.09, 'sine', 1320, 0.4); },
    power() { blip(520, 0.18, 'triangle', 1560, 0.5); },
    wave() { blip(330, 0.22, 'triangle', 990, 0.45); },
    over() {
      blip(392, 0.3, 'triangle', 196, 0.5);
      setTimeout(() => blip(262, 0.5, 'triangle', 98, 0.5), 220);
    },
    // A soft two-note chime when the player starts a run.
    start() {
      blip(523, 0.12, 'triangle', 523, 0.4);
      setTimeout(() => blip(784, 0.16, 'triangle', 784, 0.4), 110);
    },
  };
}
