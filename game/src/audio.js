// All sound is synthesized with WebAudio: no audio files, no network. A catch chimes higher
// as the combo climbs, a graze shimmers, a hit thuds, a wave change plays a short fanfare,
// and a quiet filtered-noise wind loop runs underneath. M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let wind = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, time, duration, type, gain, slideTo = null) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime + time);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + time + duration);
    g.gain.setValueAtTime(0, ac.currentTime + time);
    g.gain.linearRampToValueAtTime(gain, ac.currentTime + time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + time + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(ac.currentTime + time);
    osc.stop(ac.currentTime + time + duration + 0.05);
  }

  function startWind() {
    const ac = ensure();
    if (!ac || wind) return;
    try {
      const len = ac.sampleRate * 2;
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const source = ac.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const g = ac.createGain();
      g.gain.value = 0.05;
      source.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      source.start();
      wind = { source, gain: g };
    } catch {
      wind = null;
    }
  }

  return {
    /** Call once from a user gesture: browsers only allow audio after one. */
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
      startWind();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (wind) wind.gain.gain.value = muted ? 0 : 0.05;
      return muted;
    },
    /** Catch chime: the pitch climbs with the combo link count. */
    catch(comboLinks, brave) {
      const base = 520 * Math.pow(1.059, Math.min(comboLinks, 8));
      tone(base, 0, 0.16, 'sine', 0.16);
      tone(base * 1.5, 0.04, 0.18, 'sine', 0.1);
      if (brave) tone(base * 2, 0.08, 0.22, 'triangle', 0.12);
    },
    graze() {
      tone(1180, 0, 0.1, 'sine', 0.08, 1760);
    },
    hit() {
      tone(160, 0, 0.28, 'sawtooth', 0.2, 55);
      tone(90, 0, 0.32, 'square', 0.12, 40);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.12));
    },
    golden() {
      [880, 1108, 1318, 1760].forEach((f, i) => tone(f, i * 0.07, 0.26, 'sine', 0.12));
    },
    dash() {
      tone(300, 0, 0.14, 'sine', 0.07, 620);
    },
  };
}
