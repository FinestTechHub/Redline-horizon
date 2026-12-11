import { nearest, maxLean, steerToLean, leanToSteer, ROAD_HALF, KERB_OUT, GRAVEL_OUT } from './course.js';

// Lean-based motorcycle model. Steering leans the bike, lean sets the turn rate (yaw = g·tan(lean)/v),
// so the bike can only turn as fast as its speed and lean allow. Holding gas without steering goes straight on.
const G = 9.81;
const V_TOP = 72;           // m/s, drive force fades out toward this speed
const A0 = 12;              // m/s², peak acceleration from standstill (about 0 to 100 km/h in 3 s)
const BRAKE = 11;           // m/s², braking deceleration
const CAP = { road: 80, kerb: 40, gravel: 30, grass: 24 };
const STEER_IN = 7.0;       // 1/s, how fast the bars move when turning in (per unit of input)
const STEER_OUT = 9.0;      // 1/s, how fast they return
const LEAN_TAU = 0.09;      // s, lean response time constant
const YAW_MAX = 1.6;        // rad/s, yaw-rate limit
// Track-keeping assist (player only, can be switched off): it starts to help once the bike is
// more than half a road-width from the centre line, and takes full control at the road edge.
const ASSIST_START = ROAD_HALF * 0.5;
const ASSIST_FULL = ROAD_HALF;
const ASSIST_OFFSET_GAIN = 0.03; // rad of heading per metre of offset (pulls back toward the centre)
const ASSIST_HEADING_GAIN = 1.5; // 1/s, how quickly the bike turns back to the road heading
const ASSIST_MAX_HEADING = 0.3;  // rad, the most the assist will point the bike back to the centre
const ASSIST_STRENGTH = 0.6;     // Easy assist, fraction of full correction

export const SURFACE_LABEL = { road: 'On track', kerb: 'Kerb', gravel: 'Gravel', grass: 'Off track' };

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function makeRacerState(c, i, lateral = 0) {
  const [rx, rz] = [-c.TZ[i], c.TX[i]];
  return {
    x: c.X[i] + rx * lateral,
    z: c.Z[i] + rz * lateral,
    theta: c.H[i],   // heading: forward = (sin θ, cos θ)
    v: 0,
    steer: 0,        // smoothed input, -1 (left) .. 1 (right)
    lean: 0,         // radians, positive leans right
    yaw: 0,          // heading rate, rad/s (negative = turning right)
    accel: 0,        // longitudinal acceleration, m/s² (smoothed), used for chassis pitch
    wheelSpin: 0,
    surface: 'road',
    offTrack: 0,
    idx: i,
    total: (i > c.N / 2 ? i - c.N : i) * c.ds, // metres from the start line; grid slots are behind it (negative)
  };
}

// Returns the steering the assist wants, blended in by how far the bike has drifted toward the edge.
function assistSteer(r, st, c, idx) {
  // Easy assist: it only helps when the rider is not steering, so a deliberate move off the line is not fought.
  if (Math.abs(st) > 0.15) return st;
  const rx = -c.TZ[idx];
  const rz = c.TX[idx];
  const d = (r.x - c.X[idx]) * rx + (r.z - c.Z[idx]) * rz; // signed offset from centre, + is right
  const edge = clamp((Math.abs(d) - ASSIST_START) / (ASSIST_FULL - ASSIST_START), 0, 1) * ASSIST_STRENGTH;
  if (edge <= 0) return st;
  const v = Math.max(r.v, 4);
  // Yaw that follows the road curve, plus a heading correction back toward the centre line.
  const phi = wrap(r.theta - c.H[idx]);                   // bike heading relative to the road
  const wantPhi = clamp(ASSIST_OFFSET_GAIN * d, -ASSIST_MAX_HEADING, ASSIST_MAX_HEADING); // when right of centre, point slightly left
  const wantYaw = v * c.KT[idx] + ASSIST_HEADING_GAIN * (wantPhi - phi);
  const wantLean = Math.atan((-wantYaw * v) / G);         // same lean model as the rider's input
  const steerWanted = leanToSteer(wantLean, r.v);
  return st + (steerWanted - st) * edge;
}

// ctl: { throttle 0..1, brake 0..1, steer -1..1, assist (bool: Easy track assist, player only) }. Fixed dt recommended.
export function stepRacer(r, ctl, dt, c) {
  // Steering moves like a hand on the bars: it eases in and returns to centre a little faster.
  const target = clamp(ctl.steer, -1, 1);
  const rate = Math.abs(target) > Math.abs(r.steer) ? STEER_IN : STEER_OUT;
  r.steer += clamp(target - r.steer, -rate * dt, rate * dt);

  const near = nearest(c, r.x, r.z, r.idx);
  let delta = near.index - r.idx;
  if (delta > c.N / 2) delta -= c.N;
  if (delta < -c.N / 2) delta += c.N;
  r.total += delta * c.ds;
  r.idx = near.index;
  r.offTrack = near.dist;
  const surface = near.dist <= ROAD_HALF ? 'road' : near.dist <= KERB_OUT ? 'kerb' : near.dist <= GRAVEL_OUT ? 'gravel' : 'grass';
  r.surface = surface;

  const v = r.v;
  const drive = ctl.throttle * A0 * Math.max(0, 1 - (v / V_TOP) ** 2);
  let drag = 0.0004 * v * v + 0.05 * v;
  if (surface === 'gravel') drag += 0.5 * v;
  if (surface === 'grass') drag += 1.4 * v;
  let nv = v + (drive - ctl.brake * BRAKE - drag) * dt;
  const cap = CAP[surface];
  if (nv > cap) nv = Math.max(cap, nv - 10 * dt);
  nv = clamp(nv, 0, 90);
  r.accel += ((nv - v) / dt - r.accel) * (1 - Math.exp(-dt / 0.15));
  r.v = nv;

  // Lean follows the steering (or the assist). Lean is limited by speed, so fast corners need a wider line.
  const steerEff = ctl.assist ? assistSteer(r, r.steer, c, near.index) : r.steer;
  const targetLean = steerToLean(steerEff, r.v);
  r.lean += (targetLean - r.lean) * (1 - Math.exp(-dt / LEAN_TAU));

  // Yaw from lean: ω = g·tan(lean)/v. Turning right (positive lean) lowers θ.
  const speedFactor = clamp(r.v / 3, 0, 1);
  const omega = clamp((G * Math.tan(r.lean)) / Math.max(r.v, 4), -YAW_MAX, YAW_MAX) * speedFactor;
  r.yaw = -omega;
  r.theta -= omega * dt;

  r.x += Math.sin(r.theta) * r.v * dt;
  r.z += Math.cos(r.theta) * r.v * dt;
  r.wheelSpin += (r.v / 0.32) * dt;
}
