// Headless lap check: runs the real physics and AI modules at 1/60 s steps.
import { buildCourse, ROAD_HALF } from '../src/course.js';
import { makeRacerState, stepRacer } from '../src/physics.js';
import { makeAI } from '../src/ai.js';

const c = buildCourse();
const cfgs = [
  { name: 'rival skill 0.92 line -1.6', skill: 0.92, offset: -1.6, d: 6.6, lat: -2.5 },
  { name: 'rival skill 0.86 line  2.0', skill: 0.86, offset: 2.0, d: 14, lat: 2.5 },
  { name: 'rival skill 0.80 line -1.2', skill: 0.80, offset: -1.2, d: 14, lat: -2.5 },
  { name: 'rival skill 0.97 line  1.4', skill: 0.97, offset: 1.4, d: 22, lat: 2.5 },
  { name: 'player line skill 0.9 offset 0', skill: 0.9, offset: 0, d: 6, lat: 2.5 },
];
const LAPS = Number(process.argv[2] || 2);
const T = 600; // seconds, sim cap
for (const cfg of cfgs) {
  const idx = ((-Math.round(cfg.d / c.ds)) % c.N + c.N) % c.N;
  const r = makeRacerState(c, idx, cfg.lat);
  const ai = makeAI(c, cfg);
  r.v = 0;
  let time = 0, off = 0, gravel = 0, kerb = 0, maxOff = 0, lapTimes = [], lastLap = 0, vmax = 0, vmin = 1e9;
  const goal = LAPS * c.L;
  while (r.total < goal && time < T) {
    stepRacer(r, time < 3.5 ? { throttle: 0, brake: 1, steer: 0 } : ai(r), 1 / 60, c);
    time += 1 / 60;
    if (r.surface === 'grass') off++;
    if (r.surface === 'gravel') gravel++;
    if (r.surface === 'kerb') kerb++;
    maxOff = Math.max(maxOff, r.offTrack);
    if (r.total > 3000) vmax = Math.max(vmax, r.v);
    if (Math.floor(r.total / c.L) > lastLap) { lapTimes.push(time.toFixed(1)); lastLap = Math.floor(r.total / c.L); }
  }
  const secs = time;
  console.log(cfg.name.padEnd(32), 'laps', (r.total / c.L).toFixed(2), 'time', secs.toFixed(1), 's', 'lapTimes', lapTimes.join(','), 'grass s', (off / 60).toFixed(2), 'gravel s', (gravel / 60).toFixed(2), 'kerb s', (kerb / 60).toFixed(2), 'maxOff', maxOff.toFixed(1), 'vmax', vmax.toFixed(1));
}
