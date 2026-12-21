import { config } from "./settings.js";

// Synthesised sound effects, no audio files. play("jump"), play("pickup", 3), toggle() mutes.
export function createAudio(storageKey = "game") {
  const key = `${storageKey}-muted`;
  let ctx, out, hiss;
  let muted = false;
  try { muted = localStorage.getItem(key) === "1"; } catch { /* storage blocked: stay unmuted */ }

  // Browsers only allow sound after a click or key press, so this starts on first use.
  function ready() {
    if (muted) return false;
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = config.volume;
      out.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return true;
  }

  function envelope(start, time, gain) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + time);
    g.connect(out);
    return g;
  }
  // A note that slides from one pitch to another.
  function tone(from, to, time, { type = "sine", gain = 0.2, delay = 0 } = {}) {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + time);
    osc.connect(envelope(start, time, gain));
    osc.start(start);
    osc.stop(start + time + 0.05);
  }
  // A short muffled puff of noise.
  function thud(time, gain, cutoff) {
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    src.buffer = hiss;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    src.connect(filter).connect(envelope(ctx.currentTime, time, gain));
    src.start();
    src.stop(ctx.currentTime + time + 0.05);
  }
  const note = (steps) => 523.25 * 2 ** (steps / 12); // semitones above C5

  // The sound set. Add a line here, then call audio.play("name").
  const SOUNDS = {
    jump: () => tone(280, 620, 0.17, { type: "triangle", gain: 0.16 }),
    land: (power = 1) => thud(0.14, 0.3 * power, 380),
    pickup: (count = 0) => {
      const steps = [0, 2, 4, 7, 9, 12, 14, 16][count % 8]; // climbs a scale as you collect
      tone(note(steps), note(steps), 0.1, { type: "triangle", gain: 0.18 });
      tone(note(steps + 7), note(steps + 7), 0.28, { gain: 0.16, delay: 0.07 });
    },
    win: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(note(s), note(s), 0.34, { type: "triangle", gain: 0.17, delay: i * 0.1 })),
    fall: () => tone(440, 110, 0.45, { type: "triangle", gain: 0.14 }),
    bounce: () => tone(220, 880, 0.22, { type: "triangle", gain: 0.17 }),
    hit: () => { thud(0.12, 0.3, 900); tone(300, 140, 0.16, { type: "square", gain: 0.07 }); },
    checkpoint: () => [7, 12].forEach((s, i) => tone(note(s), note(s), 0.22, { type: "triangle", gain: 0.16, delay: i * 0.09 })),
    lose: () => [7, 4, 0, -5].forEach((s, i) => tone(note(s), note(s), 0.3, { type: "triangle", gain: 0.15, delay: i * 0.14 })),
    click: () => tone(660, 880, 0.06, { gain: 0.1 }),
  };

  return {
    get muted() { return muted; },
    play(name, detail) {
      try { if (ready()) SOUNDS[name]?.(detail); } catch { /* sound is optional */ }
    },
    toggle() {
      muted = !muted;
      try { localStorage.setItem(key, muted ? "1" : "0"); } catch { /* not saved */ }
      return muted;
    },
  };
}
