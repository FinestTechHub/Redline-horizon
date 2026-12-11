import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

// Two-bone IK in world space: keeps bone lengths, bends the middle joint toward the pole.
const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _C = new THREE.Vector3();
function aimVec(bone, from, to) {
  const worldQ = bone.getWorldQuaternion(new THREE.Quaternion());
  const delta = new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  const newWorldQ = delta.multiply(worldQ);
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(parentQ.invert().multiply(newWorldQ));
  bone.updateMatrixWorld(true);
}
function solveLimb(root, mid, end, target, pole, rr) {
  rr.updateMatrixWorld(true);
  root.getWorldPosition(_A); mid.getWorldPosition(_B); end.getWorldPosition(_C);
  const a = _A.distanceTo(_B);
  const b = _B.distanceTo(_C);
  const toT = target.clone().sub(_A);
  const d = THREE.MathUtils.clamp(toT.length(), 1e-4, (a + b) * 0.999);
  const dir = toT.clone().normalize();
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const polar = pole.clone().sub(_A);
  polar.sub(dir.clone().multiplyScalar(polar.dot(dir))).normalize();
  const newMid = _A.clone().addScaledVector(dir, a * cosA).addScaledVector(polar, a * sinA);
  // Aim the root so the middle joint lands on newMid, then aim the middle joint at the target.
  aimVec(root, _B.clone().sub(_A), newMid.clone().sub(_A));
  rr.updateMatrixWorld(true);
  mid.getWorldPosition(_B); end.getWorldPosition(_C);
  aimVec(mid, _C.clone().sub(_B), target.clone().sub(_B));
  rr.updateMatrixWorld(true);
}

function shadowAll(root) {
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}

// Rider model: CC0 Guitarist (guitar removed), 1.8 m tall. One scaled template, cloned per racer.
export function loadRiderTemplate(url) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(url, (gltf) => {
      const scene = gltf.scene;
      const h0 = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()).y;
      resolve({ scene, scale: 1.8 / h0 });
    }, undefined, reject);
  });
}

// Seats a rider clone on a bike clone. anchors = { front, rear } in bike model space, F = bike forward.
export function poseRider(visual, tmpl, anchors, helmetHex) {
  const { modelRoot } = visual;
  const rider = SkeletonUtils.clone(tmpl.scene);
  const riderRoot = new THREE.Group();
  riderRoot.add(rider);
  modelRoot.add(riderRoot);
  const s = tmpl.scale;
  riderRoot.scale.setScalar(s);
  riderRoot.position.set(0, 0, 0);
  riderRoot.rotation.set(0, 0, 0);
  riderRoot.updateMatrixWorld(true);

  const bones = {};
  rider.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  shadowAll(rider);

  // Bike forward, measured from the anchors so it is right whichever way the model was authored.
  const F = anchors.front.clone().sub(anchors.rear);
  F.y = 0;
  F.normalize();
  const R = anchors.rear;
  const side = new THREE.Vector3(F.z, 0, -F.x);
  const at = (lat, up, fwd) => new THREE.Vector3(0, up, 0).addScaledVector(side, lat).addScaledVector(F, fwd);

  // Turn the rider so its toes point the same way as the bike's front.
  const toeW = bones.RightToeBase.getWorldPosition(new THREE.Vector3());
  const footW = bones.RightFoot.getWorldPosition(new THREE.Vector3());
  const riderFwd = modelRoot.worldToLocal(toeW).sub(modelRoot.worldToLocal(footW));
  riderFwd.y = 0;
  riderFwd.normalize();
  riderRoot.rotation.y = Math.atan2(F.x, F.z) - Math.atan2(riderFwd.x, riderFwd.z);
  riderRoot.updateMatrixWorld(true);

  const seatFwd = R.dot(F) + 0.25;
  const seat = at(0, 0.86, seatFwd);
  const gripL = at(-0.2, 1.02, seatFwd + 0.55);
  const gripR = at(0.2, 1.02, seatFwd + 0.55);
  const pegL = at(-0.14, 0.4, seatFwd - 0.05);
  const pegR = at(0.14, 0.4, seatFwd - 0.05);

  // Hips on the seat.
  riderRoot.position.set(0, 0, 0);
  riderRoot.updateMatrixWorld(true);
  const hipsRel = modelRoot.worldToLocal(bones.Hips.getWorldPosition(new THREE.Vector3()));
  riderRoot.position.copy(seat).sub(hipsRel);
  riderRoot.updateMatrixWorld(true);

  // Torso leans toward the bars: pick the spine tilt whose head direction is closest to the target.
  const q0 = bones.Spine.quaternion.clone();
  const desiredTorso = at(0, 0.6, 0.8).normalize();
  const hipsLocalPt = () => modelRoot.worldToLocal(bones.Hips.getWorldPosition(new THREE.Vector3()));
  let bestScore = -Infinity;
  let bestQ = q0;
  for (let th = -1.2; th <= 1.2001; th += 0.15) {
    bones.Spine.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), th));
    riderRoot.updateMatrixWorld(true);
    const head = modelRoot.worldToLocal(bones.Head.getWorldPosition(new THREE.Vector3()));
    const dir = head.sub(hipsLocalPt()).normalize();
    const score = dir.dot(desiredTorso);
    if (score > bestScore) { bestScore = score; bestQ = bones.Spine.quaternion.clone(); }
  }
  bones.Spine.quaternion.copy(bestQ);
  riderRoot.updateMatrixWorld(true);

  const L = (v) => modelRoot.localToWorld(v.clone());
  const back = at(0, -0.2, -0.3);
  const knee = at(0, 0, 0.5);
  solveLimb(bones.RightArm, bones.RightForeArm, bones.RightHand, L(gripR), L(gripR.clone().add(back)), riderRoot);
  solveLimb(bones.LeftArm, bones.LeftForeArm, bones.LeftHand, L(gripL), L(gripL.clone().add(back)), riderRoot);
  // Knees bend forward and stay inside the tank, so the legs do not splay out.
  const kneeR = at(0.02, 0, 0.5);
  const kneeL = at(-0.02, 0, 0.5);
  solveLimb(bones.RightUpLeg, bones.RightLeg, bones.RightFoot, L(pegR.clone().add(at(0, 0.1, 0.05))), L(pegR.clone().add(kneeR)), riderRoot);
  solveLimb(bones.LeftUpLeg, bones.LeftLeg, bones.LeftFoot, L(pegL.clone().add(at(0, 0.1, 0.05))), L(pegL.clone().add(kneeL)), riderRoot);

  addHelmet(modelRoot, bones.Head, F, helmetHex);
  return riderRoot;
}

// Racing helmet with a dark visor, placed on the head bone in bike space.
function addHelmet(modelRoot, head, F, hex) {
  modelRoot.updateMatrixWorld(true);
  const headL = modelRoot.worldToLocal(head.getWorldPosition(new THREE.Vector3()));
  const up = new THREE.Vector3(0, 1, 0);
  // The Head bone sits at the base of the skull, so the helmet centre is set forward and a little lower.
  const c = headL.clone().addScaledVector(up, 0.035).addScaledVector(F, 0.055);
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 28, 18),
    new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 }),
  );
  shell.scale.set(1, 1.08, 1.1);
  shell.position.copy(c);
  shell.castShadow = true;
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.17, 0.065, 0.02),
    new THREE.MeshPhysicalMaterial({ color: 0x0a0d12, roughness: 0.05, metalness: 0.4, clearcoat: 1 }),
  );
  visor.position.copy(c).addScaledVector(F, 0.132).addScaledVector(up, 0.0);
  visor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), F);
  modelRoot.add(shell, visor);
}
