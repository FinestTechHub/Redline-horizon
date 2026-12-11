// Human-like lap check. The driver brakes and throttles to a corner-speed profile, and steers toward the
// centre line with its steering capped at a maximum input. It reports time on each surface for one lap.
// Usage: node tools/human.mjs [maxSteer] [assist 0|1] [laps]
import { buildCourse, speedProfile, leanToSteer } from '../src/course.js';
import { makeRacerState, stepRacer } from '../src/physics.js';
const [,, smaxArg = '1', assistArg = '1', lapsArg = '1'] = process.argv;
const SMAX = +smaxArg, ASSIST = assistArg === '1', LAPS = +lapsArg;
const c = buildCourse();
const profile = speedProfile(c, 0.9, 62, 9);
const r = makeRacerState(c, 0, 0);
const time = { road: 0, kerb: 0, gravel: 0, grass: 0 };
let t = 0, maxOff = 0;
const dt = 1 / 60;
while (r.total < LAPS * c.L && t < 600) {
  // Braking and throttle: follow the profile over the next 80 m.
  const span = Math.round(80 / c.ds);
  let target = Infinity;
  for (let k = 0; k <= span; k += 3) target = Math.min(target, profile[(r.idx + k) % c.N]);
  const throttle = r.v < target - 1 ? 1 : 0;
  const brake = r.v > target + 2 ? Math.min(1, (r.v - target) / 8) : 0;
  // Steering: the same look-ahead law as the AI (aim at a point on the centre line, convert heading error to lean),
  // then clamped to the human's maximum input.
  const la = Math.round((9 + r.v * 0.8) / c.ds);
  const j = (r.idx + la) % c.N;
  let e = Math.atan2(c.X[j] - r.x, c.Z[j] - r.z) - r.theta;
  e = Math.atan2(Math.sin(e), Math.cos(e));
  const wantOmegaRight = -2.2 * e;
  const wantLean = Math.atan((wantOmegaRight * Math.max(r.v, 3)) / 9.81);
  const steer = Math.max(-SMAX, Math.min(SMAX, leanToSteer(wantLean, r.v)));
  stepRacer(r, { throttle, brake, steer, assist: ASSIST }, dt, c);
  time[r.surface] += dt;
  maxOff = Math.max(maxOff, r.offTrack);
  t += dt;
}
const pct = (k) => ((time[k] / t) * 100).toFixed(1).padStart(5) + '%';
console.log(`maxSteer ${SMAX} assist ${ASSIST ? 'on ' : 'off'} laps ${LAPS}: time ${t.toFixed(1)} s | road ${pct('road')} kerb ${pct('kerb')} gravel ${pct('gravel')} grass ${pct('grass')} | maxOff ${maxOff.toFixed(1)} m`);
