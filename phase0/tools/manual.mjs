// Player-input check: gas and steering inputs, with the track-keeping assist off and on.
import { buildCourse } from '../src/course.js';
import { makeRacerState, stepRacer } from '../src/physics.js';
const c = buildCourse();
function run(name, ctlFn, seconds) {
  const r = makeRacerState(c, 0, 0);
  let t = 0, maxOff = 0, firstOff = null;
  while (t < seconds) {
    stepRacer(r, ctlFn(t, r), 1 / 60, c);
    t += 1 / 60;
    maxOff = Math.max(maxOff, r.offTrack);
    if (firstOff === null && r.surface === 'grass') firstOff = t;
  }
  console.log(name.padEnd(40), 'v', (r.v * 3.6).toFixed(0).padStart(3), 'km/h', 'grass after', (firstOff === null ? 'never' : firstOff.toFixed(1) + ' s').padEnd(10), 'maxOff', maxOff.toFixed(1));
}
for (const assist of [false, true]) {
  console.log(`--- assist ${assist ? 'ON' : 'off'} ---`);
  run('gas held, no steering, 20 s', () => ({ throttle: 1, brake: 0, steer: 0, assist }), 20);
  run('gas held, tap steer right 0.2 s', (t) => ({ throttle: 1, brake: 0, steer: t < 0.2 ? 1 : 0, assist }), 20);
  run('gas held, steer right 0.4 held 3 s', (t) => ({ throttle: 1, brake: 0, steer: t < 3 ? 0.4 : 0, assist }), 20);
  run('gas held, steer right 1.0 held 3 s', (t) => ({ throttle: 1, brake: 0, steer: t < 3 ? 1 : 0, assist }), 20);
}
