import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Paint gets a clear coat, so it reads as glossy lacquer under the HDRI.
function toLacquer(m) {
  const p = new THREE.MeshPhysicalMaterial({
    name: m.name,
    color: m.color.clone(),
    map: m.map,
    normalMap: m.normalMap,
    normalScale: m.normalScale ? m.normalScale.clone() : undefined,
    roughness: Math.min(m.roughness ?? 0.5, 0.5),
    metalness: m.metalness ?? 0,
    roughnessMap: m.roughnessMap,
    metalnessMap: m.metalnessMap,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  });
  return p;
}

// Five-spoke alloy wheel on each face. The spokes turn with the wheel, so the roll reads on screen.
function addSpokes(pivot, axis, radius, halfWidth) {
  const ax = { x: 0, y: 1, z: 2 }[axis];
  const ui = (ax + 1) % 3;
  const vi = (ax + 2) % 3;
  const mat = new THREE.MeshStandardMaterial({ color: 0xb9c0c8, metalness: 0.9, roughness: 0.32 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.2, roughness: 0.6 });
  for (let k = 0; k < 5; k++) {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      g.rotation[axis] = (k / 5) * Math.PI * 2 + 0.3;
      const dims = [0, 0, 0];
      dims[ax] = 0.012;
      dims[ui] = radius * 0.46;        // radial length
      dims[vi] = radius * 0.13;        // spoke width
      const m = new THREE.Mesh(new THREE.BoxGeometry(dims[0], dims[1], dims[2]), mat);
      const p = [0, 0, 0];
      p[ax] = side * (halfWidth + 0.006);
      p[ui] = radius * 0.5;
      m.position.set(p[0], p[1], p[2]);
      g.add(m);
      pivot.add(g);
    }
  }
  // Dark tyre-side band on each face, so the tread line shows against the rim.
  for (const side of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.74, radius * 0.07, 6, 28), rimMat);
    // TorusGeometry lies in the XY plane, so turn it to face along the axle.
    if (axis === 'x') band.rotation.y = Math.PI / 2;
    if (axis === 'y') band.rotation.x = Math.PI / 2;
    band.position[axis] = side * (halfWidth + 0.002);
    pivot.add(band);
  }
}

// Loads the bike once. Returns the template group (model in bike space, front at -Z) and its anchors.
export function loadBikeTemplate(url, onProgress) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(url, (gltf) => {
      const model = gltf.scene;
      const modelRoot = new THREE.Group();
      modelRoot.add(model);
      model.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material && o.material.name && o.material.name.startsWith('Paint_')) {
          o.material = toLacquer(o.material);
        }
      });
      modelRoot.updateMatrixWorld(true);

      const named = {};
      model.traverse((o) => { if (o.name === 'Wheel_Front' || o.name === 'Wheel_Rear' || o.name === 'Fork') named[o.name] = o; });
      const fc = new THREE.Box3().setFromObject(named.Wheel_Front).getCenter(new THREE.Vector3());
      const rc = new THREE.Box3().setFromObject(named.Wheel_Rear).getCenter(new THREE.Vector3());
      const d = fc.clone().sub(rc);
      modelRoot.rotation.y = Math.atan2(d.x, -d.z);
      modelRoot.updateMatrixWorld(true);

      // Centre the bike on its origin with the tyres on the ground.
      const b2 = new THREE.Box3().setFromObject(modelRoot);
      const c2 = b2.getCenter(new THREE.Vector3());
      model.position.x -= c2.x;
      model.position.z -= c2.z;
      model.position.y -= b2.min.y;
      modelRoot.updateMatrixWorld(true);

      const fwc = new THREE.Box3().setFromObject(named.Wheel_Front).getCenter(new THREE.Vector3());
      const rwc = new THREE.Box3().setFromObject(named.Wheel_Rear).getCenter(new THREE.Vector3());
      const anchors = { front: modelRoot.worldToLocal(fwc), rear: modelRoot.worldToLocal(rwc) };

      // Each wheel gets a pivot on its hub, so it can spin about its axle. Rolling forward must turn the
      // wheel so its top moves forward; the sign is worked out from the axle direction in the rig frame.
      let wheelRadius = 0.32;
      const pivotsOut = {};
      for (const name of ['Wheel_Front', 'Wheel_Rear']) {
        const wheel = named[name];
        const wb = new THREE.Box3().setFromObject(wheel);
        const ws = wb.getSize(new THREE.Vector3());
        const wc = wb.getCenter(new THREE.Vector3());
        const radius = Math.max(ws.x, ws.y, ws.z) / 2;
        if (name === 'Wheel_Front') wheelRadius = radius;
        const axis = ws.x <= ws.y && ws.x <= ws.z ? 'x' : ws.y <= ws.z ? 'y' : 'z';
        const pivot = new THREE.Group();
        pivot.name = name === 'Wheel_Front' ? 'pivot_front' : 'pivot_rear';
        pivot.userData.axis = axis;
        pivot.userData.radius = radius;
        pivot.position.copy(modelRoot.worldToLocal(wc.clone()));
        modelRoot.add(pivot);
        pivot.attach(wheel);
        pivot.updateMatrixWorld(true);
        const axisDir = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }[axis];
        const worldAxis = axisDir.clone().applyQuaternion(pivot.getWorldQuaternion(new THREE.Quaternion()));
        pivot.userData.sign = worldAxis.x >= 0 ? 1 : -1;   // +right is +X in the rig frame
        pivot.userData.halfWidth = ws[axis] / 2;
        pivotsOut[name] = pivot;
        addSpokes(pivot, axis, radius, ws[axis] / 2);
      }

      // Front fork and wheel steer together about the head, so the front end turns with the bars.
      const fork = named.Fork || null;
      if (fork && pivotsOut.Wheel_Front) {
        modelRoot.updateMatrixWorld(true);
        const fbox = new THREE.Box3().setFromObject(fork);
        const topY = fbox.max.y;
        let sx = 0, sz = 0, n = 0;
        const v = new THREE.Vector3();
        // The fork is a group of mesh primitives, so read the vertices of each child mesh.
        fork.traverse((m) => {
          if (!m.isMesh) return;
          const pos = m.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
            if (v.y > topY - 0.06) { sx += v.x; sz += v.z; n++; }
          }
        });
        const headW = new THREE.Vector3(sx / Math.max(n, 1), topY - 0.02, sz / Math.max(n, 1));
        const steerGroup = new THREE.Group();
        steerGroup.name = 'steer_front';
        steerGroup.position.copy(modelRoot.worldToLocal(headW));
        modelRoot.add(steerGroup);
        steerGroup.attach(fork);
        steerGroup.attach(pivotsOut.Wheel_Front);
      }
      resolve({ modelRoot, anchors, wheelRadius });
    }, (e) => { if (onProgress && e.total) onProgress(e.loaded / e.total); }, reject);
  });
}

// A racer's bike: rig (world placement) → leanGroup (roll) → modelRoot (the model clone).
// livery: optional { paint, accent } colours for the white and red paint parts.
export function makeVisual(template, scene, livery) {
  const modelRoot = template.modelRoot.clone(true);
  if (livery) {
    modelRoot.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.name) return;
      const n = o.material.name;
      let hex = null;
      if (n === 'Paint_White') hex = livery.paint;
      if (n === 'Paint_Crimson') hex = livery.accent;
      if (!hex) return;
      o.material = o.material.clone();
      o.material.color.set(hex);
    });
  }
  const rig = new THREE.Group();
  const leanGroup = new THREE.Group();
  rig.add(leanGroup);
  leanGroup.add(modelRoot);
  scene.add(rig);
  const pivots = [];
  let steer = null;
  modelRoot.traverse((o) => {
    if (o.name === 'pivot_front' || o.name === 'pivot_rear') {
      pivots.push({ pivot: o, axis: o.userData.axis, sign: o.userData.sign, radius: o.userData.radius, angle: 0 });
    }
    if (o.name === 'steer_front') steer = o;
  });
  return { rig, leanGroup, modelRoot, pivots, steer };
}
