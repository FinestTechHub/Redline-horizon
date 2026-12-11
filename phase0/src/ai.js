import { speedProfile, rightAt, leanToSteer } from './course.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// AI rider: follows a line offset from the centre, takes corners at a grip limit set by skill,
// and brakes for the next corner. It steers through the same lean model as the player.
export function makeAI(c, { skill, offset }) {
  const grip = 0.78 + 0.10 * skill;    // fraction of the lean limit this rider uses, with margin
  const vCap = 48 + 22 * skill;        // m/s top speed
  const profile = speedProfile(c, grip, vCap, 8.5 + skill * 1.5);
  const N = c.N;

  return function control(r) {
    // Steering: aim at a point ahead on the line, and convert the heading error into a lean command.
    const la = Math.round((9 + r.v * 0.8) / c.ds);
    const j = (r.idx + la) % N;
    const [rx, rz] = rightAt(c, j);
    const tx = c.X[j] + rx * offset;
    const tz = c.Z[j] + rz * offset;
    const thetaWanted = Math.atan2(tx - r.x, tz - r.z);
    const e = wrap(thetaWanted - r.theta);
    const wantOmegaRight = -2.2 * e;                // right turn is negative θ
    const v = Math.max(r.v, 3);
    const wantLean = Math.atan((wantOmegaRight * v) / 9.81);
    const steer = leanToSteer(wantLean, r.v);

    // Speed: follow the profile, a little ahead of the bike.
    // Use the lowest limit anywhere in the look-ahead window, so a corner inside it is seen in time.
    const span = Math.round((18 + r.v * 1.2) / c.ds);
    let target = Infinity;
    for (let k = 0; k <= span; k += 2) target = Math.min(target, profile[(r.idx + k) % N]);
    let throttle = 0;
    let brake = 0;
    if (r.v < target - 0.5) throttle = 1;
    else if (r.v > target + 1) brake = clamp((r.v - target) / 6, 0, 1);
    return { throttle, brake, steer };
  };
}
