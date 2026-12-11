import { buildCourse } from '../src/course.js';
import { makeRacerState, stepRacer } from '../src/physics.js';
import { maxLean } from '../src/course.js';
import { makeAI } from '../src/ai.js';
const c = buildCourse();
const cfg = { skill: 0.9, offset: 0 };
const r = makeRacerState(c, 0, 0);
const ai = makeAI(c, cfg);
let time = 0, shown = 0, lastOff = false;
while (r.total < 5200 && time < 400 && shown < 12) {
  const ctl = ai(r);
  stepRacer(r, ctl, 1 / 60, c);
  time += 1 / 60;
  if (r.surface !== 'road' && r.surface !== 'kerb' && !lastOff) {
    const k = c.K[r.idx];
    console.log(`t=${time.toFixed(1)} total=${r.total.toFixed(0)} idx=${r.idx} v=${r.v.toFixed(1)} K=${k.toFixed(4)} R=${(1/k).toFixed(0)} steer=${r.steer.toFixed(2)} ctl.steer=${ctl.steer.toFixed(2)} lean=${r.lean.toFixed(2)} maxL=${maxLean(r.v).toFixed(2)} thr=${ctl.throttle} brk=${ctl.brake.toFixed(2)} off=${r.offTrack.toFixed(1)}`);
    shown++;
  }
  lastOff = r.surface !== 'road' && r.surface !== 'kerb';
}
