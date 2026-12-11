import * as THREE from 'three';

// Distant hills and mountains: noise-shaped ridges with height-based colour, instead of plain cones.
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
}
// Fractal height, 0..1
function fbm(x, y) {
  let v = 0, amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < 5; o++) {
    v += amp * vnoise(x * f, y * f);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return v / norm;
}

function mountain(seed, radius, height) {
  const seg = 40;
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const low = new THREE.Color('#4a5f55');
  const mid = new THREE.Color('#6a7163');
  const high = new THREE.Color('#b9c2c8');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z) / radius;
    // Cone-like falloff from the summit, with ridges from noise.
    const falloff = Math.max(0, 1 - r) ** 1.4;
    const h = height * falloff * (0.55 + 0.6 * fbm(x * 0.012 + seed, z * 0.012 - seed));
    pos.setY(i, Math.max(-2, h));
    const t = Math.min(1, h / height);
    if (t < 0.5) tmp.copy(low).lerp(mid, t * 2);
    else tmp.copy(mid).lerp(high, (t - 0.5) * 2);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

export function addMountains(scene) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2 * Math.sin(i * 3.1);
    const dist = 760 + ((i * 97) % 240);
    const radius = 320 + (i % 4) * 90;
    const height = 130 + (i % 5) * 60;
    const m = new THREE.Mesh(mountain(i * 1.7, radius, height), mat);
    m.position.set(110 + Math.cos(a) * dist, -1, 230 + Math.sin(a) * dist);
    m.rotation.y = i * 0.9;
    scene.add(m);
  }
}
