// Emberwild — tiny WebAudio synth. All sounds are generated in code;
// no audio files, no network. Starts only after a user gesture.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let rainGain = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = low || 900;
    const g = c.createGain(); g.gain.value = vol || 0.15;
    src.connect(filt); filt.connect(g); g.connect(c.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    pickup() { blip(660, 0.09, 'sine', 0.1, 990); },
    chop() { noise(0.08, 0.18, 700); blip(180, 0.07, 'triangle', 0.12, 120); },
    craft() { blip(392, 0.1, 'triangle', 0.12); setTimeout(() => blip(523, 0.12, 'triangle', 0.12), 90); },
    eat() { blip(300, 0.08, 'sine', 0.1, 420); },
    hurt() { blip(140, 0.18, 'sawtooth', 0.14, 70); },
    hit() { noise(0.07, 0.16, 1200); },
    wolfDie() { blip(320, 0.25, 'sawtooth', 0.1, 60); },
    howl() { blip(420, 0.7, 'sine', 0.05, 640); setTimeout(() => blip(520, 0.5, 'sine', 0.04, 700), 180); },
    dawn() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.18, 'triangle', 0.1), i * 110)); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'triangle', 0.12), i * 130)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.1), i * 150)); },
    setRain(on) {
      if (!rainGain) return;
      rainGain.gain.linearRampToValueAtTime(on ? 0.035 : 0, ctx.currentTime + 0.8);
    },
  };
}
