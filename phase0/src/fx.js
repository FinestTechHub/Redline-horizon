import * as THREE from 'three';

// Speed streaks: thin lines that pass the rider faster as speed rises. They sit in the air around the bike,
// not on the road, so they read as wind rather than as road markings.
const STREAKS = 110;
export function makeStreaks(scene) {
  const pos = new Float32Array(STREAKS * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.renderOrder = 5;
  scene.add(lines);
  const data = [];
  for (let i = 0; i < STREAKS; i++) {
    data.push({
      s: -30 + Math.random() * 35,                   // along the bike's forward axis
      x: (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 7), // lateral, kept out of the view centre
      y: 0.3 + Math.random() * 2.4,
    });
  }
  const f = new THREE.Vector3();
  const rt = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  function update({ x, z, theta, speed, dt }) {
    const k = Math.min(1, Math.max(0, (speed - 18) / 40));
    mat.opacity = 0.42 * k;
    if (k <= 0) return;
    f.set(Math.sin(theta), 0, Math.cos(theta));
    rt.set(-f.z, 0, f.x);
    const len = 0.8 + speed * 0.07;
    for (let i = 0; i < STREAKS; i++) {
      const d = data[i];
      d.s -= speed * dt;
      if (d.s < -32) { d.s += 36; d.x = (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 7); d.y = 0.3 + Math.random() * 2.4; }
      const bx = x + f.x * d.s + rt.x * d.x;
      const bz = z + f.z * d.s + rt.z * d.x;
      const by = d.y;
      const o = i * 6;
      pos[o] = bx; pos[o + 1] = by; pos[o + 2] = bz;
      pos[o + 3] = bx - f.x * len; pos[o + 4] = by; pos[o + 5] = bz - f.z * len;
    }
    geo.attributes.position.needsUpdate = true;
  }
  return { update };
}

// Dust thrown up on gravel and grass. A pooled set of soft sprites that rise, spread and then go out.
const DUST = 90;
function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}
export function makeDust(scene) {
  const pos = new Float32Array(DUST * 3);
  const col = new Float32Array(DUST * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 1.1, map: softTexture(), vertexColors: true, transparent: true, opacity: 0.8,
    depthWrite: false, sizeAttenuation: true, fog: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  const life = new Float32Array(DUST);
  const vel = new Float32Array(DUST * 3);
  const age = new Float32Array(DUST);
  let head = 0;
  const hidden = -500;
  for (let i = 0; i < DUST; i++) pos[i * 3 + 1] = hidden;
  function emit(x, y, z, vx, vz, tint) {
    const i = head;
    head = (head + 1) % DUST;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx + (Math.random() - 0.5) * 2;
    vel[i * 3 + 1] = 1.2 + Math.random() * 1.6;
    vel[i * 3 + 2] = vz + (Math.random() - 0.5) * 2;
    col[i * 3] = tint[0]; col[i * 3 + 1] = tint[1]; col[i * 3 + 2] = tint[2];
    life[i] = 1.1 + Math.random() * 0.6;
    age[i] = 0;
  }
  function update({ x, z, theta, speed, surface, dt }) {
    const dusty = (surface === 'gravel' || surface === 'grass') && speed > 6;
    if (dusty) {
      const rate = Math.min(3, speed / 12);
      const n = Math.floor(rate + Math.random());
      const bx = x - Math.sin(theta) * 1.0;
      const bz = z - Math.cos(theta) * 1.0;
      const tint = surface === 'grass' ? [0.55, 0.52, 0.36] : [0.78, 0.7, 0.55];
      for (let k = 0; k < n; k++) emit(bx, 0.25, bz, -Math.sin(theta) * speed * 0.15, -Math.cos(theta) * speed * 0.15, tint);
    }
    for (let i = 0; i < DUST; i++) {
      if (life[i] <= 0) continue;
      age[i] += dt;
      if (age[i] > life[i]) { life[i] = 0; pos[i * 3 + 1] = hidden; continue; }
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      vel[i * 3 + 1] *= 0.98;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    mat.opacity = 0.75;
    mat.size = 1.1;
  }
  return { update };
}
