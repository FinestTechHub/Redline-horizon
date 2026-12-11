// Synthesized engine and wind sound. No audio files are shipped. Starts from a user gesture (the Start button).
const GEAR_TOP = [14, 24, 35, 46, 57, 68, 90]; // m/s upper speed of each gear, six gears plus the top band

// Gear and engine speed from road speed. Each gear runs from idle-ish to redline; a shift drops the rev.
export function engineFromSpeed(v) {
  let lo = 0;
  for (let g = 0; g < GEAR_TOP.length; g++) {
    const hi = GEAR_TOP[g];
    if (v < hi || g === GEAR_TOP.length - 1) {
      const frac = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
      return { gear: g + 1, rpm: 4200 + 8800 * frac, frac };
    }
    lo = hi;
  }
  return { gear: 1, rpm: 4200, frac: 0 };
}

export function makeAudio() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let crunchGain = null;
  let enabled = true;
  const voices = [];

  function makeVoice(pan) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'square';
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    lp.Q.value = 4;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) panner.pan.value = pan;
    osc.connect(lp);
    sub.connect(subGain).connect(lp);
    lp.connect(gain);
    if (panner) { gain.connect(panner).connect(master); } else { gain.connect(master); }
    osc.start();
    sub.start();
    return { osc, sub, lp, gain, panner };
  }

  function noiseBuffer() {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      // Brown-ish noise: smoother than white, closer to air rushing past a visor.
      b = (b + (Math.random() * 2 - 1) * 0.06) / 1.02;
      d[i] = b * 3.5;
    }
    return buf;
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.55 : 0;
    master.connect(ctx.destination);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer();
    src.loop = true;
    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.value = 650;
    windBp.Q.value = 0.5;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    src.connect(windBp).connect(windGain).connect(master);
    src.start();

    const src2 = ctx.createBufferSource();
    src2.buffer = noiseBuffer();
    src2.loop = true;
    const crunchBp = ctx.createBiquadFilter();
    crunchBp.type = 'bandpass';
    crunchBp.frequency.value = 1800;
    crunchBp.Q.value = 0.9;
    crunchGain = ctx.createGain();
    crunchGain.gain.value = 0;
    src2.connect(crunchBp).connect(crunchGain).connect(master);
    src2.start();

    voices.push(makeVoice(0));   // player, centre
  }

  // Adds a rival voice (called once per AI rider).
  function addRival() {
    if (!ctx) return -1;
    voices.push(makeVoice(0));
    return voices.length - 1;
  }

  const ramp = (param, value, tc = 0.08) => { if (ctx) param.setTargetAtTime(value, ctx.currentTime, tc); };

  // Player engine + wind + gravel crunch. rivals: [{ slot, gain, pan }] set by main each frame.
  function update({ speed, throttle, surface, rivals = [], paused = false }) {
    if (!ctx) return;
    const silent = paused || !enabled;
    const e = engineFromSpeed(speed);
    const load = 0.35 + 0.65 * throttle;
    const pv = voices[0];
    const f = e.rpm / 30;               // four-stroke, four cylinders: firing frequency
    ramp(pv.osc.frequency, f, 0.05);
    ramp(pv.sub.frequency, f / 2, 0.05);
    ramp(pv.lp.frequency, 380 + 1500 * load * (0.4 + 0.6 * e.frac), 0.06);
    ramp(pv.gain.gain, silent ? 0 : 0.035 + 0.05 * load, 0.06);
    ramp(windGain.gain, silent ? 0 : 0.05 + 0.22 * Math.min(1, Math.max(0, (speed - 5) / 45)) ** 1.4, 0.15);
    const gravel = surface === 'gravel' || surface === 'grass' ? 1 : 0;
    ramp(crunchGain.gain, silent ? 0 : gravel * Math.min(1, speed / 15) * 0.22, 0.1);
    for (const rv of rivals) {
      const vc = voices[rv.slot];
      if (!vc) continue;
      const re = engineFromSpeed(rv.speed);
      ramp(vc.osc.frequency, re.rpm / 30, 0.05);
      ramp(vc.sub.frequency, re.rpm / 60, 0.05);
      ramp(vc.lp.frequency, 380 + 900 * (0.5 + 0.5 * re.frac), 0.06);
      ramp(vc.gain.gain, silent ? 0 : rv.gain * (0.03 + 0.03 * re.frac), 0.1);
      if (vc.panner) ramp(vc.panner.pan, rv.pan, 0.1);
    }
  }

  function setEnabled(on) {
    enabled = on;
    if (master) ramp(master.gain, on ? 0.55 : 0, 0.05);
  }

  return {
    init, addRival, update, setEnabled,
    get enabled() { return enabled; },
    get ready() { return !!ctx; },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended' && enabled) ctx.resume(); },
  };
}
