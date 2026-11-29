// All sound is synthesised with WebAudio: no audio files, no network.
// The context is created on the first user gesture; until then every call
// is a no-op, so the headless screenshot run stays silent and safe.

export function makeSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slide) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), ctx.currentTime + dur);
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Audio is decoration; a failure never breaks the game.
    }
  }

  function noise(dur, gain, low) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const length = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low;
      const amp = ctx.createGain();
      amp.gain.value = gain;
      src.connect(filter);
      filter.connect(amp);
      amp.connect(ctx.destination);
      src.start();
    } catch {
      // Audio is decoration; a failure never breaks the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jab() {
      noise(0.08, 0.25, 900);
      tone(180, 0.08, 'square', 0.12, 90);
    },
    kick() {
      noise(0.12, 0.35, 700);
      tone(120, 0.12, 'square', 0.16, 60);
    },
    block() {
      tone(320, 0.06, 'triangle', 0.12, 240);
    },
    ember() {
      tone(520, 0.25, 'sawtooth', 0.1, 1400);
      noise(0.2, 0.12, 2400);
    },
    ko() {
      tone(70, 0.7, 'sine', 0.4, 32);
      noise(0.5, 0.4, 420);
    },
    bell() {
      tone(880, 0.4, 'sine', 0.16);
      tone(1320, 0.5, 'sine', 0.1);
    },
    ui() {
      tone(660, 0.07, 'triangle', 0.1);
    },
  };
}
