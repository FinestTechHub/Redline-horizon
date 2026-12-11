import { makeCurve, KERB_OUT, GRAVEL_OUT, ROAD_WIDTH } from './track.js';

export const ROAD_HALF = ROAD_WIDTH / 2;
export { KERB_OUT, GRAVEL_OUT };
export const SAMPLES = 2600;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Centreline samples about 1 m apart, with heading and curvature. Built once.
export function buildCourse() {
  const curve = makeCurve();
  const L = curve.getLength();
  const N = SAMPLES;
  const ds = L / N;
  const X = new Float32Array(N);
  const Z = new Float32Array(N);
  const TX = new Float32Array(N);
  const TZ = new Float32Array(N);
  const H = new Float32Array(N);
  const K = new Float32Array(N);
  const KT = new Float32Array(N); // signed heading change per metre (negative = right turn)
  for (let i = 0; i < N; i++) {
    const p = curve.getPointAt(i / N);
    const t = curve.getTangentAt(i / N);
    const tl = Math.hypot(t.x, t.z);
    X[i] = p.x;
    Z[i] = p.z;
    TX[i] = t.x / tl;
    TZ[i] = t.z / tl;
    H[i] = Math.atan2(TX[i], TZ[i]);
  }
  for (let i = 0; i < N; i++) {
    const a = H[(i - 4 + N) % N];
    const b = H[(i + 4 + N) % N];
    K[i] = Math.abs(wrap(b - a)) / (8 * ds);
    KT[i] = wrap(b - a) / (8 * ds);
  }
  return { curve, L, ds, N, X, Z, TX, TZ, H, K, KT };
}

// Nearest centreline sample. Searches near the hint first, then the whole loop.
export function nearest(c, x, z, hint) {
  const N = c.N;
  let best = hint;
  let bd = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = (((hint + k) % N) + N) % N;
    const dx = c.X[i] - x;
    const dz = c.Z[i] - z;
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = i; }
  }
  if (bd > 30 * 30) {
    for (let i = 0; i < N; i++) {
      const dx = c.X[i] - x;
      const dz = c.Z[i] - z;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bd) };
}

// Maximum lean angle. Same model is used by physics and AI.
export function maxLean(v) {
  // Racing lean: about 57° at walking pace, easing to about 49° at 140 km/h.
  const t = Math.min(1, Math.max(0, v / 40));
  return 1.0 + (0.86 - 1.0) * t;
}

// Steering input to lean. Small inputs lean the bike harder than a straight line would, so a moderate
// hold is enough to get round a corner. Full lock still gives the full lean limit. AI and assist use the inverse.
export const STEER_CURVE = 0.5;
const clampU = (x) => Math.min(1, Math.max(-1, x));
export function steerToLean(s, v) {
  return Math.sign(s) * Math.pow(Math.abs(s), STEER_CURVE) * maxLean(v);
}
export function leanToSteer(lean, v) {
  const u = clampU(lean / maxLean(v));
  return Math.sign(u) * Math.pow(Math.abs(u), 1 / STEER_CURVE);
}

// Speed the rider can carry at each sample. A corner needs v²·κ ≤ g·tan(maxLean(v))·grip, so the
// limit is checked with the same lean model as the physics. Then a backwards pass adds braking distance.
export function speedProfile(c, grip, vCap, aBrake = 9) {
  const N = c.N;
  const v = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const k = Math.max(c.K[i], 1e-5);
    let best = 4;
    for (let w = 4; w <= vCap; w += 0.5) {
      if (w * w * k <= grip * 9.81 * Math.tan(maxLean(w))) best = w;
      else break;
    }
    v[i] = best;
  }
  for (let k = 0; k < 2 * N; k++) {
    const i = N - 1 - (k % N);
    const j = (i + 1) % N;
    v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * aBrake * c.ds));
  }
  return v;
}

// Local right-hand direction at sample i, in the x/z plane.
export function rightAt(c, i) {
  return [-c.TZ[i], c.TX[i]];
}
