import * as THREE from 'three';

// Closed loop layout in meters (x, z). Gentle sweepers plus a tighter hairpin section.
const CONTROL = [
  [0, 0], [250, -30], [480, 20], [600, 160], [560, 330], [400, 400],
  [300, 520], [120, 540], [-60, 470], [-160, 330], [-280, 260], [-380, 120],
  [-300, -40], [-140, -80],
];

export const ROAD_WIDTH = 12;
export const KERB_OUT = ROAD_WIDTH / 2 + 0.6;   // outer edge of the kerb
export const GRAVEL_OUT = KERB_OUT + 6;          // outer edge of the gravel run-off
// One texture tile covers 4 m of road, so the photoscanned asphalt keeps real-world scale.
const TILE = 4;

export function makeCurve() {
  return new THREE.CatmullRomCurve3(
    CONTROL.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
  );
}

// Deterministic PRNG so the scene is identical on every load.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvasTexture(size, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}

function noiseFill(g, size, base, spread, seed) {
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.25; i++) {
    const v = Math.floor(128 + (r() - 0.5) * spread);
    g.fillStyle = `rgba(${v},${v},${v},0.35)`;
    g.fillRect(r() * size, r() * size, 1 + r() * 2, 1 + r() * 2);
  }
}

function asphaltTexture() {
  return canvasTexture(512, (g, s) => noiseFill(g, s, '#3b3d40', 90, 7), [1, 1]);
}

function grassTexture() {
  return canvasTexture(512, (g, s) => {
    noiseFill(g, s, '#4f6b32', 120, 3);
    const r = rng(11);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(90,120,50,0.5)' : 'rgba(60,85,35,0.5)';
      g.fillRect(r() * s, r() * s, 2, 6 + r() * 6);
    }
  }, [200, 200]);
}

function kerbTexture() {
  return canvasTexture(256, (g, s) => {
    const w = s / 4;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? '#e9e9e9' : '#c8232c';
      g.fillRect(i * w, 0, w, s);
    }
  }, [1, 1]);
}


// ---- Run-off, markers and signage ------------------------------------------
function gravelTexture() {
  return canvasTexture(256, (g, s) => {
    noiseFill(g, s, '#8a8068', 150, 21);
    const r = rng(5);
    for (let i = 0; i < 500; i++) {
      const v = 90 + Math.floor(r() * 110);
      g.fillStyle = `rgba(${v},${v - 8},${v - 22},0.9)`;
      g.beginPath();
      g.arc(r() * s, r() * s, 1 + r() * 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }, [1, 1]);
}

function signTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = fg;
  g.font = '700 74px Inter, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function addSign(group, p, right, sign, width, height, y, tex, poles) {
  const n = right.clone().multiplyScalar(-sign);
  const g = new THREE.Group();
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide }),
  );
  board.position.y = y;
  g.add(board);
  const postMat = new THREE.MeshStandardMaterial({ color: '#8d9399', roughness: 0.5, metalness: 0.6 });
  for (const dx of poles) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, y - height / 2 + 0.2, 0.1), postMat);
    post.position.set(dx, (y - height / 2 + 0.2) / 2, 0);
    post.castShadow = true;
    g.add(post);
  }
  g.position.set(p.x + right.x * sign * (GRAVEL_OUT + 3), 0, p.z + right.z * sign * (GRAVEL_OUT + 3));
  g.rotation.y = Math.atan2(n.x, n.z);
  group.add(g);
}

function addRunoff(group, curve, mats, LENGTH) {
  const up = new THREE.Vector3(0, 1, 0);
  const gravelMat = new THREE.MeshStandardMaterial({ map: gravelTexture(), roughness: 1, side: THREE.DoubleSide });
  const SEG = 1200;
  const makeSide = (sign) => {
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(t, up).normalize();
      const a = p.clone().addScaledVector(right, sign * KERB_OUT);
      const b = p.clone().addScaledVector(right, sign * GRAVEL_OUT);
      pos.push(a.x, 0.02, a.z, b.x, 0.02, b.z);
      uv.push(0, (u * LENGTH) / 6, 1, (u * LENGTH) / 6);
      if (i < SEG) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, gravelMat);
    m.receiveShadow = true;
    return m;
  };
  group.add(makeSide(-1), makeSide(1));

  // White marker posts every 25 m just outside the gravel.
  const postCount = Math.ceil(LENGTH / 25) * 2;
  const posts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6),
    new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.5 }),
    postCount,
  );
  const m = new THREE.Matrix4();
  let pi = 0;
  for (let k = 0; k < postCount / 2; k++) {
    const u = (k * 25) / LENGTH;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(t, up).normalize();
    for (const sign of [-1, 1]) {
      const q = p.clone().addScaledVector(right, sign * (GRAVEL_OUT + 0.8));
      m.makeTranslation(q.x, 0.45, q.z);
      posts.setMatrixAt(pi++, m);
    }
  }
  posts.count = pi;
  posts.castShadow = true;
  group.add(posts);

  // Distance boards every 250 m, sponsor boards every 150 m (fictional brands).
  for (let d = 250; d < LENGTH; d += 250) {
    const p = curve.getPointAt(d / LENGTH);
    const t = curve.getTangentAt(d / LENGTH).normalize();
    const right = new THREE.Vector3().crossVectors(t, up).normalize();
    addSign(group, p, right, 1, 2.2, 0.9, 1.7, signTexture(`${d} m`, '#f4f4f2', '#1b1f24'), [-0.6, 0.6]);
  }
  const brands = [
    ['APEX MOTO', '#14213d', '#f4f4f2'],
    ['NORTHLINE', '#e63946', '#ffffff'],
    ['VELODYNE', '#2a9d8f', '#0b0f14'],
    ['KESTREL FUEL', '#f4a261', '#1b1f24'],
    ['OMBRA', '#264653', '#e9c46a'],
  ];
  let bi = 0;
  for (let d = 120; d < LENGTH; d += 150, bi++) {
    const sign = bi % 2 ? 1 : -1;
    const p = curve.getPointAt(d / LENGTH);
    const t = curve.getTangentAt(d / LENGTH).normalize();
    const right = new THREE.Vector3().crossVectors(t, up).normalize();
    const [label, bg, fg] = brands[bi % brands.length];
    addSign(group, p, right, sign, 6.0, 1.5, 1.6, signTexture(label, bg, fg), [-2.4, 2.4]);
  }
}

export function buildTrack(scene, curve, mats) {
  const group = new THREE.Group();
  const LENGTH = curve.getLength();
  const SEG = 2400;
  const half = ROAD_WIDTH / 2;

  // Road surface plus kerbs, built as one ribbon with per-vertex UVs.
  const roadPos = [];
  const roadUv = [];
  const roadIdx = [];
  const kerbPos = [];
  const kerbUv = [];
  const kerbIdx = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(t, up).normalize();
    const d = u * LENGTH;
    const v = d / TILE;
    const L = p.clone().addScaledVector(right, -half);
    const R = p.clone().addScaledVector(right, half);
    roadPos.push(L.x, 0.03, L.z, R.x, 0.03, R.z);
    roadUv.push(0, v, ROAD_WIDTH / TILE, v);
    if (i < SEG) {
      const a = i * 2;
      // Counter-clockwise from above, so the surface faces up.
      roadIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }

    // Kerbs: 0.6 m strips on both edges, raised slightly.
    const kL = p.clone().addScaledVector(right, -half - 0.6);
    const kR = p.clone().addScaledVector(right, half + 0.6);
    kerbPos.push(kL.x, 0.12, kL.z, L.x, 0.03, L.z, R.x, 0.03, R.z, kR.x, 0.12, kR.z);
    kerbUv.push(0, v, 0.5, v, 0.5, v, 1, v);
    if (i < SEG) {
      const a = i * 4;
      kerbIdx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
      kerbIdx.push(a + 2, a + 3, a + 6, a + 3, a + 7, a + 6);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();
  const road = new THREE.Mesh(
    roadGeo,
    mats.asphalt,
  );
  road.receiveShadow = true;
  group.add(road);

  const kerbGeo = new THREE.BufferGeometry();
  kerbGeo.setAttribute('position', new THREE.Float32BufferAttribute(kerbPos, 3));
  kerbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(kerbUv, 2));
  kerbGeo.setIndex(kerbIdx);
  kerbGeo.computeVertexNormals();
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTexture(), roughness: 0.7 });
  const kerb = new THREE.Mesh(kerbGeo, kerbMat);
  kerb.receiveShadow = true;
  group.add(kerb);

  // Painted edge lines and dashed centre line, as thin flat strips.
  const paint = new THREE.MeshStandardMaterial({ color: '#f1f1ee', roughness: 0.6 });
  const edgeGeo = new THREE.PlaneGeometry(0.25, 1);
  const edgeCount = 1400;
  const edgeMesh = new THREE.InstancedMesh(edgeGeo, paint, edgeCount * 2);
  const dashMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 3), paint, 900);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  let ei = 0;
  let di = 0;
  for (let i = 0; i < edgeCount; i++) {
    const u = i / edgeCount;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(t, up).normalize();
    const yaw = Math.atan2(t.x, t.z);
    q.setFromAxisAngle(up, yaw);
    // Lay the strip flat, aligned with the road.
    const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    const rot = new THREE.Quaternion().multiplyQuaternions(q, flat);
    for (const sign of [-1, 1]) {
      const pos = p.clone().addScaledVector(right, sign * (half - 0.4));
      m.compose(new THREE.Vector3(pos.x, 0.05, pos.z), rot, s.set(1, 1, 1));
      edgeMesh.setMatrixAt(ei++, m);
    }
    if (i % 2 === 0 && di < 900) {
      m.compose(new THREE.Vector3(p.x, 0.05, p.z), rot, s.set(1, 1, 1));
      dashMesh.setMatrixAt(di++, m);
    }
  }
  edgeMesh.count = ei;
  dashMesh.count = di;
  edgeMesh.receiveShadow = true;
  dashMesh.receiveShadow = true;
  group.add(edgeMesh, dashMesh);

  // Grass ground.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    mats.grass,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05; // sits below the road surface
  ground.receiveShadow = true;
  group.add(ground);

  // Trees: trunk + canopy merged into two instanced meshes.
  const r = rng(42);
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.32, 4.2, 7),
    new THREE.MeshStandardMaterial({ color: '#4a3425', roughness: 1 }),
    700,
  );
  // Canopy: an icosahedron pushed in by noise, so it reads as foliage rather than a ball.
  const canopyGeo = new THREE.IcosahedronGeometry(3, 1);
  {
    const pa = canopyGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i);
      const n = 0.5 + 0.5 * Math.sin(v.x * 1.7 + v.z * 0.9) * Math.cos(v.y * 2.3 - v.x * 1.1);
      v.multiplyScalar(0.82 + 0.3 * n);
      pa.setXYZ(i, v.x, v.y, v.z);
    }
    canopyGeo.computeVertexNormals();
  }
  const canopy = new THREE.InstancedMesh(
    canopyGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }),
    700,
  );
  const greens = [new THREE.Color('#2e5a2c'), new THREE.Color('#3c6b30'), new THREE.Color('#4d6f2e'), new THREE.Color('#2a4f33')];
  let ti = 0;
  for (let i = 0; i < 700; i++) {
    const u = r();
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(t, up).normalize();
    const side = r() > 0.5 ? 1 : -1;
    const off = side * (half + 12 + r() * 90);
    const x = p.x + right.x * off;
    const z = p.z + right.z * off;
    const sc = 0.8 + r() * 0.8;
    m.compose(new THREE.Vector3(x, 2 * sc, z), new THREE.Quaternion(), new THREE.Vector3(sc, sc, sc));
    trunk.setMatrixAt(ti, m);
    m.compose(new THREE.Vector3(x, 6 * sc, z), new THREE.Quaternion(), new THREE.Vector3(sc, sc * 1.1, sc));
    canopy.setMatrixAt(ti, m);
    canopy.setColorAt(ti, greens[Math.floor(r() * greens.length)]);
    ti++;
  }
  trunk.castShadow = true;
  canopy.castShadow = true;
  group.add(trunk, canopy);

  addRunoff(group, curve, mats, LENGTH);

  scene.add(group);
  return { group, length: LENGTH };
}
