import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { buildTrack } from './track.js';
import { loadMaterials } from './materials.js';
import { buildCourse } from './course.js';
import { makeRacerState, stepRacer, SURFACE_LABEL } from './physics.js';
import { makeAI } from './ai.js';
import { loadBikeTemplate, makeVisual } from './bike.js';
import { loadRiderTemplate, poseRider } from './rider.js';
import { addMountains } from './scenery.js';
import { makeAudio, engineFromSpeed } from './audio.js';
import { makeStreaks, makeDust } from './fx.js';
import { adAdapter } from './adAdapter.js';

const store = {
  get(k, d) { try { const v = localStorage.getItem(`rh_${k}`); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(`rh_${k}`, JSON.stringify(v)); } catch (e) { /* storage blocked: keep going */ } },
};
const params = new URLSearchParams(location.search);
const AI_DRIVES_PLAYER = params.has('auto');  // test mode: the player's bike uses the AI controller
const SIDE = params.has('side');              // review camera for the rider pose
const SKIP_MENU = params.has('play') || AI_DRIVES_PLAYER || SIDE; // test entry points start the race at once
const LAPS = 4;                               // about 5 minutes at race pace
const GRID_TIME = 3.5;
const WHEELBASE = 1.4;                        // m, for the visual steering angle

window.__phase0 = {
  fps: 0, drawCalls: 0, triangles: 0, loadMs: null, bootToReadyMs: null,
  envLoaded: false, riderLoaded: false, trackReady: false, racers: 0, body: null, race: null, phase: 'loading',
};
const bootStart = performance.now();

// ---- Loading ----------------------------------------------------------------
const loadBar = document.getElementById('loadbar');
const loadTxt = document.getElementById('loadtxt');
function setLoad(pct, text) {
  if (loadBar) loadBar.style.width = `${Math.round(pct)}%`;
  if (text && loadTxt) loadTxt.textContent = text;
}
const ready = { track: false, bike: false, rider: false };
let revealed = false;
function maybeReveal() {
  if (revealed || !(ready.track && ready.bike && ready.rider)) return;
  revealed = true;
  setLoad(100, 'Ready');
  window.__phase0.bootToReadyMs = Math.round(performance.now() - bootStart);
  const el = document.getElementById('loading');
  setTimeout(() => {
    if (el) el.classList.add('hidden');
    if (SKIP_MENU) startRace();
    else showMenu();
  }, 250);
}

// ---- Renderer and scene ----------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 3000);

const sky = new Sky();
sky.scale.setScalar(4000);
scene.add(sky);
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(140));
sky.material.uniforms.sunPosition.value.copy(sunDir);
sky.material.uniforms.turbidity.value = 4;
sky.material.uniforms.rayleigh.value = 1.2;

scene.fog = new THREE.Fog(0xc4d6e4, 220, 1100);
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x4a4a3a, 0.35));

const pmrem = new THREE.PMREMGenerator(renderer);
new RGBELoader().load(`${import.meta.env.BASE_URL}env/kloofendal_43d_clear_1k.hdr`, (hdr) => {
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  scene.environmentIntensity = 0.8;
  hdr.dispose();
  window.__phase0.envLoaded = true;
});

const sun = new THREE.DirectionalLight(0xfff1dd, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

addMountains(scene);

// ---- Course -----------------------------------------------------------------
const course = buildCourse();
loadMaterials().then((mats) => {
  buildTrack(scene, course.curve, mats);
  ready.track = true;
  window.__phase0.trackReady = true;
  setLoad(35, 'Laying the track');
  maybeReveal();
});

// ---- Racers -----------------------------------------------------------------
// Player is racer 0. Four AI riders each have their own livery, helmet and skill.
// Staggered two-wide grid behind the start line (metres behind, lateral offset: + right, - left).
// Player starts on pole (P1). Rival offsets are their racing-line offsets after the start.
const GRID = { player: { d: 6, lat: 2.5 } };
const AI_SETUP = [
  { name: 'Rival 1', skill: 0.92, offset: -1.6, grid: { d: 6.6, lat: -2.5 }, livery: { paint: '#1f5fbf', accent: '#f2c230' }, helmet: '#f2c230' },
  { name: 'Rival 2', skill: 0.86, offset: 2.0, grid: { d: 14, lat: 2.5 }, livery: { paint: '#f2c230', accent: '#1d1f22' }, helmet: '#1d1f22' },
  { name: 'Rival 3', skill: 0.80, offset: -1.2, grid: { d: 14, lat: -2.5 }, livery: { paint: '#1d1f22', accent: '#27c46b' }, helmet: '#27c46b' },
  { name: 'Rival 4', skill: 0.97, offset: 1.4, grid: { d: 22, lat: 2.5 }, livery: { paint: '#e8e8e8', accent: '#ff5a2a' }, helmet: '#ff5a2a' },
];
const gridIndex = (d) => (((-Math.round(d / course.ds)) % course.N) + course.N) % course.N;

// Race start: the start line and grid boxes are painted on the road.
function buildStartMarkings() {
  const mat = new THREE.MeshStandardMaterial({ color: '#f1f1ee', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const place = (mesh, i, lat) => {
    const rx = -course.TZ[i];
    const rz = course.TX[i];
    mesh.rotation.set(-Math.PI / 2, 0, 0);
    mesh.position.set(course.X[i] + rx * lat, 0.06, course.Z[i] + rz * lat);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(-rz, rx);
    scene.add(mesh);
  };
  place(new THREE.Mesh(new THREE.PlaneGeometry(12, 0.8), mat), 0, 0);
  for (const cfg of [GRID.player, ...AI_SETUP.map((a) => a.grid)]) {
    place(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), mat), gridIndex(cfg.d), cfg.lat);
  }
}
buildStartMarkings();

const race = { phase: 'loading', t: 0, goAt: 0, finishAt: 0, standings: null, penalty: 0 };
const racers = [];
let bikeTemplate = null;     // full detail, player
let bikeTemplateAI = null;   // simplified, AI riders
let riderTemplate = null;    // full detail, player
let riderTemplateAI = null;  // simplified, AI riders

function buildRacers() {
  // AI bikes are clones of the LOD template, built before the player's rider is seated.
  const aiVisuals = AI_SETUP.map((cfg) => makeVisual(bikeTemplateAI, scene, cfg.livery));
  const playerVisual = makeVisual(bikeTemplate, scene, null);

  racers.push({ name: 'You', isPlayer: true, visual: playerVisual, s: null, ai: null, helmet: '#e53935', anchors: bikeTemplate.anchors, rider: riderTemplate, grid: GRID.player });
  AI_SETUP.forEach((cfg, k) => {
    racers.push({ name: cfg.name, isPlayer: false, visual: aiVisuals[k], s: null, ai: makeAI(course, { skill: cfg.skill, offset: cfg.offset }), helmet: cfg.helmet, anchors: bikeTemplateAI.anchors, rider: riderTemplateAI, grid: cfg.grid });
  });
  for (const r of racers) poseRider(r.visual, r.rider, r.anchors, r.helmet);
  resetPositions();
  window.__phase0.racers = racers.length;
  window.__phase0.riderLoaded = true;
  ready.bike = true;
  ready.rider = true;
  setLoad(95, 'Starting engine');
  maybeReveal();
}

// Puts every racer back on the grid with fresh physics state.
function resetPositions() {
  for (const r of racers) {
    r.s = makeRacerState(course, gridIndex(r.grid.d), r.grid.lat);
    r.crashUntil = 0; r.fall = 0; r.grassT = 0;
    r.visual.steer && (r.visual.steer.rotation.y = 0);
    r.visual.leanGroup.rotation.set(0, 0, 0);
    for (const w of r.visual.pivots) w.angle = 0;
    placeRacer(r, 0);
  }
}

Promise.all([
  loadBikeTemplate(`${import.meta.env.BASE_URL}models/sport-motorcycle.glb`, (p) => setLoad(5 + p * 15, 'Tuning the engine')),
  loadBikeTemplate(`${import.meta.env.BASE_URL}models/sport-motorcycle-lod.glb`),
  loadRiderTemplate(`${import.meta.env.BASE_URL}models/rider.glb`),
  loadRiderTemplate(`${import.meta.env.BASE_URL}models/rider-ai.glb`),
]).then(([bike, bikeAI, rider, riderAI]) => {
  bikeTemplate = bike;
  bikeTemplateAI = bikeAI;
  riderTemplate = rider;
  riderTemplateAI = riderAI;
  window.__phase0.loadMs = Math.round(performance.now() - bootStart);
  setLoad(30, 'Fitting the riders');
  buildRacers();
}).catch((err) => {
  console.error(err);
  setLoad(0, 'Could not load the bike. Please reload.');
});

// Places a racer's bike on the ground, leans it, pitches it under braking and acceleration,
// steers the front wheel from the steering angle, and rolls the wheels at the true ground speed.
const _f = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _basis = new THREE.Matrix4();
function placeRacer(r, dt) {
  const s = r.s;
  _f.set(Math.sin(s.theta), 0, Math.cos(s.theta));
  _right.crossVectors(_f, _up).normalize();
  const fall = r.fall || 0;
  r.visual.rig.position.set(s.x, 0.3 * fall, s.z);
  _basis.makeBasis(_right, _up, _f.clone().negate());
  r.visual.rig.quaternion.setFromRotationMatrix(_basis);
  r.visual.leanGroup.rotation.set(clampN(s.accel * 0.0045, -0.05, 0.05), 0, -s.lean - fall * 1.25);
  if (r.visual.steer) {
    const delta = Math.atan((WHEELBASE * s.yaw) / Math.max(s.v, 3));
    r.visual.steer.rotation.y = clampN(delta, -0.5, 0.5);
  }
  for (const w of r.visual.pivots) {
    w.angle += (s.v * dt) / w.radius;
    w.pivot.rotation[w.axis] = w.sign * w.angle;
  }
}
const clampN = (x, a, b) => Math.min(b, Math.max(a, x));

// ---- Input ------------------------------------------------------------------
const keys = new Set();
const touchKeys = new Set();
const isDown = (...codes) => codes.some((c) => keys.has(c) || touchKeys.has(c));
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyP' && !e.repeat) togglePause();
  if (e.code === 'Enter' && race.phase === 'menu') startRace();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); touchKeys.clear(); pauseRace(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseRace(); });
document.querySelectorAll('#touch button').forEach((btn) => {
  const code = btn.dataset.key;
  const down = (e) => { e.preventDefault(); touchKeys.add(code); btn.classList.add('active'); };
  const up = (e) => { e.preventDefault(); touchKeys.delete(code); btn.classList.remove('active'); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
});

let testDriver = null;
const LOCKED = { throttle: 0, brake: 1, steer: 0 };
const settings = { assist: store.get('assist', 'off'), sound: store.get('sound', true) }; // assist: 'off' | 'easy'
const CRASH_PENALTY = 3;   // s, added to the race time
const CRASH_RESPAWN = 1.5; // s on the ground before the rider is put back on the track
const CRASH_OFFTRACK = 20; // m from the centreline: well past the gravel, so a run onto the grass does not crash by itself
const CRASH_HOLD = 1.0;    // s the rider must stay that far out at speed before it counts as a crash
const TOUCH = window.matchMedia('(pointer: coarse)').matches;
function playerControls(r) {
  if (race.phase === 'grid') return LOCKED;
  if (AI_DRIVES_PLAYER) {
    testDriver = testDriver || makeAI(course, { skill: 0.9, offset: 0 });
    return testDriver(r.s);
  }
  return {
    throttle: isDown('KeyW', 'ArrowUp') ? 1 : 0,
    brake: isDown('KeyS', 'ArrowDown') ? 1 : 0,
    steer: (isDown('KeyD', 'ArrowRight') ? 1 : 0) - (isDown('KeyA', 'ArrowLeft') ? 1 : 0),
    assist: settings.assist === 'easy',
  };
}

// ---- Simulation -------------------------------------------------------------
// Light separation so bikes do not pass through each other.
function separate() {
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i].s;
      const b = racers[j].s;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      const min = 1.5;
      if (d > 0 && d < min) {
        const push = (min - d) * 0.5;
        const nx = dx / d;
        const nz = dz / d;
        a.x -= nx * push; a.z -= nz * push;
        b.x += nx * push; b.z += nz * push;
      }
    }
  }
}

function fixedStep(dt) {
  race.t += dt;
  if (race.phase === 'grid' && race.t >= GRID_TIME) {
    race.phase = 'go';
    race.goAt = race.t;
    showHint();
  }
  for (const r of racers) {
    if (r.isPlayer && r.crashUntil) {
      // Down on the ground: the bike is stopped until the respawn time.
      r.s.v = 0;
      r.fall = Math.min(1, (r.fall || 0) + dt / 0.35);
      r.ctl = LOCKED;
      if (race.t >= r.crashUntil) respawn(r);
      continue;
    }
    const ctl = r.isPlayer ? playerControls(r) : (race.phase === 'grid' ? LOCKED : r.ai(r.s));
    r.ctl = ctl;
    stepRacer(r.s, ctl, dt, course);
    if (r.isPlayer && race.phase === 'go') {
      // Going well off the road at speed is a crash. Grass and gravel only slow the bike.
      if (r.s.offTrack > CRASH_OFFTRACK && r.s.v > 8) {
        r.grassT = (r.grassT || 0) + dt;
        if (r.grassT > CRASH_HOLD) crash(r);
      } else {
        r.grassT = 0;
      }
    }
  }
  separate();
  if (race.phase === 'go' && racers[0].s.total >= LAPS * course.L) finishRace();
}

function crash(r) {
  r.crashUntil = race.t + CRASH_RESPAWN;
  r.grassT = 0;
  r.fall = 0;
  race.penalty += CRASH_PENALTY;
  showBanner(`Crash · +${CRASH_PENALTY} s`);
}

// Puts the rider back on the track 20 to 50 m behind the crash point, upright and stopped.
function respawn(r) {
  const s = r.s;
  const d = 20 + Math.random() * 30;
  const steps = Math.round(d / course.ds);
  const ti = (((s.idx - steps) % course.N) + course.N) % course.N;
  s.idx = ti;
  s.x = course.X[ti];
  s.z = course.Z[ti];
  s.theta = course.H[ti];
  s.total -= d;
  s.v = 0; s.steer = 0; s.lean = 0; s.yaw = 0; s.accel = 0;
  s.offTrack = 0; s.surface = 'road';
  r.crashUntil = 0;
  r.fall = 0;
  r.grassT = 0;
}

// Countdown: 3, 2, 1, GO.
const elCount = document.getElementById('countdown');
let countShown = '';
function updateCountdown() {
  let text = '';
  if (race.phase === 'grid') {
    const left = GRID_TIME - race.t;
    text = left > 2.5 ? '3' : left > 1.5 ? '2' : left > 0.5 ? '1' : '';
  } else if (race.phase === 'go' && race.t - race.goAt < 1.0) {
    text = 'GO';
  }
  if (text !== countShown && elCount) {
    countShown = text;
    elCount.textContent = text;
    elCount.dataset.go = text === 'GO' ? '1' : '0';
    elCount.classList.toggle('show', text !== '');
  }
}

// Short on-screen messages: crash notice and the controls hint at the start.
let bannerTimer = 0;
const elBanner = document.getElementById('banner');
const elBannerText = document.getElementById('bannerText');
function showBanner(text) {
  if (!elBanner) return;
  elBannerText.textContent = text;
  elBanner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => elBanner.classList.remove('show'), 2200);
}
const elHint = document.getElementById('hint');
let hintTimer = 0;
function showHint() {
  if (!elHint) return;
  elHint.textContent = TOUCH ? 'Hold gas to go · steer with the left buttons' : 'W gas · S brake · A D steer · P pause';
  elHint.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => elHint.classList.remove('show'), 4500);
}

function ranking() {
  return [...racers].sort((a, b) => b.s.total - a.s.total);
}

// ---- Race flow: menu → grid → go → finished (menu / pause overlays on top) --------------
const elMenu = document.getElementById('menu');
const elPause = document.getElementById('pause');
const elResults = document.getElementById('results');
const elRes = document.getElementById('resultsList');
const elResTime = document.getElementById('resTime');
const elResNote = document.getElementById('resNote');
const elResPos = document.getElementById('resPos');
let paused = false;

function setPhaseClass(inRace) {
  document.body.classList.toggle('in-race', inRace);
}

function showMenu() {
  race.phase = 'menu';
  window.__phase0.phase = 'menu';
  paused = false;
  resetPositions();
  countShown = '';
  if (elCount) elCount.classList.remove('show');
  elPause.classList.remove('show');
  elResults.classList.remove('show');
  elMenu.classList.add('show');
  setPhaseClass(false);
  audio.suspend();
}

function startRace() {
  // Safe no-op until a portal SDK is selected and integrated.
  adAdapter.placement('event_start_interstitial');
  audio.init();
  audio.setEnabled(settings.sound);
  audio.resume();
  elMenu.classList.remove('show');
  elPause.classList.remove('show');
  elResults.classList.remove('show');
  paused = false;
  resetPositions();
  race.t = 0;
  race.goAt = 0;
  race.penalty = 0;
  elBanner && elBanner.classList.remove('show');
  elHint && elHint.classList.remove('show');
  race.phase = 'grid';
  window.__phase0.phase = 'grid';
  countShown = '';
  setPhaseClass(true);
  if (!racers.length) return;
  updateCountdown();
}

function pauseRace() {
  if (!(race.phase === 'grid' || race.phase === 'go') || paused) return;
  paused = true;
  elPause.classList.add('show');
  audio.suspend();
}

function resumeRace() {
  if (!paused) return;
  paused = false;
  elPause.classList.remove('show');
  audio.resume();
}

function togglePause() {
  if (paused) resumeRace(); else pauseRace();
}

function finishRace() {
  race.phase = 'finished';
  window.__phase0.phase = 'finished';
  race.finishAt = race.t;
  const order = ranking();
  race.standings = order.map((r) => r.name);
  const pos = order.indexOf(racers[0]) + 1;
  const total = race.finishAt - race.goAt + race.penalty;
  elResNote.textContent = race.penalty > 0 ? `Includes ${race.penalty} s of crash penalties` : '';
  elResPos.textContent = ['', 'P1', 'P2', 'P3', 'P4', 'P5'][pos] || `P${pos}`;
  elResTime.textContent = formatTime(total);
  elRes.innerHTML = order.map((r, i) => `<li class="${r.isPlayer ? 'me' : ''}"><span class="p">${i + 1}</span><span class="n">${r.name}</span></li>`).join('');
  elResults.classList.add('show');
  audio.suspend();
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

// ---- Engine, wind and speed effects -------------------------------------------
const audio = makeAudio();
const streaks = makeStreaks(scene);
const dust = makeDust(scene);
const _rel = new THREE.Vector3();
function audioUpdate() {
  if (!audio.ready) return;
  const p = racers[0].s;
  const rt = [-Math.cos(p.theta), Math.sin(p.theta)]; // right of the bike, in x/z
  const rivals = [];
  racers.forEach((r, k) => {
    if (r.isPlayer) return;
    const dx = r.s.x - p.x;
    const dz = r.s.z - p.z;
    const d = Math.hypot(dx, dz);
    const gain = Math.max(0, 1 - d / 180) ** 2;
    const pan = Math.max(-1, Math.min(1, (dx * rt[0] + dz * rt[1]) / Math.max(d, 1)));
    rivals.push({ slot: k, speed: r.s.v, gain, pan });
  });
  const throttle = racers[0].ctl ? racers[0].ctl.throttle : 0;
  audio.update({ speed: p.v, throttle, surface: p.surface, rivals, paused: paused || race.phase === 'menu' });
}
// Rival engines are one voice each, created once the audio context exists.
let rivalVoicesMade = false;
function ensureRivalVoices() {
  if (rivalVoicesMade || !audio.ready) return;
  rivalVoicesMade = true;
  racers.forEach((r, k) => { if (!r.isPlayer) audio.addRival(); });
}

// ---- HUD --------------------------------------------------------------------
const elSpeed = document.getElementById('spd');
const elGear = document.getElementById('gear');
const elSurface = document.getElementById('surface');
const elPill = document.getElementById('pill');
const elLap = document.getElementById('lapfill');
const elPos = document.getElementById('pos');
const elPosOf = document.getElementById('posof');
const elLapNo = document.getElementById('lapno');
const elLapOf = document.getElementById('lapof');
let hudTimer = 0;
function updateHud(dt) {
  hudTimer += dt;
  if (hudTimer < 0.1) return;
  hudTimer = 0;
  const p = racers[0].s;
  if (elSpeed) elSpeed.textContent = String(Math.round(p.v * 3.6));
  if (elGear) elGear.textContent = `G${engineFromSpeed(p.v).gear}`;
  if (elSurface) elSurface.textContent = SURFACE_LABEL[p.surface];
  if (elPill) elPill.dataset.s = p.surface;
  const order = ranking();
  const pos = order.indexOf(racers[0]) + 1;
  if (elPos) elPos.textContent = String(pos);
  if (elPosOf) elPosOf.textContent = `/ ${racers.length}`;
  const L = course.L;
  if (elLapNo) elLapNo.textContent = String(Math.min(LAPS, Math.max(1, Math.floor(p.total / L) + 1)));
  if (elLapOf) elLapOf.textContent = `/ ${LAPS}`;
  if (elLap) elLap.style.width = `${Math.min(100, Math.max(0, p.total / (LAPS * L) * 100)).toFixed(1)}%`;
}

// ---- Camera -----------------------------------------------------------------
let fovNow = 55;
let shakeT = 0;
const _look = new THREE.Vector3();
const _target = new THREE.Vector3();
const _rt = new THREE.Vector3();
function updateMenuCamera(t) {
  // Slow orbit around the grid, mostly from the side, so the bike profile reads.
  const s = racers[0].s;
  _f.set(Math.sin(s.theta), 0, Math.cos(s.theta));
  _rt.crossVectors(_f, _up).normalize();
  const b = 1.25 + 0.3 * Math.sin(t * 0.18);
  const dist = 6.2;
  camera.position.set(s.x, 0, s.z)
    .addScaledVector(_rt, dist * Math.sin(b))
    .addScaledVector(_f, -dist * Math.cos(b))
    .add(new THREE.Vector3(0, 1.5, 0));
  camera.lookAt(s.x - _rt.x * 1.6, 0.9, s.z - _rt.z * 1.6);
  if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
}

function updateCamera(dt) {
  const p = racers[0];
  const s = p.s;
  _f.set(Math.sin(s.theta), 0, Math.cos(s.theta));
  _rt.crossVectors(_f, _up).normalize();
  if (SIDE) {
    if (params.get('side') === 'rear') {
      camera.position.set(s.x, 0, s.z).addScaledVector(_f, -2.6).add(new THREE.Vector3(0, 1.1, 0));
      camera.lookAt(s.x, 0.85, s.z);
    } else {
      const dist = params.get('side') === 'close' ? 2.4 : 4.2;
      camera.position.set(s.x, 0, s.z).addScaledVector(_rt, dist).add(new THREE.Vector3(0, 1.0, 0));
      camera.lookAt(s.x, 0.85, s.z);
    }
  } else {
    // Chase camera: pulls back and widens its view with speed, drifts outward under lateral load,
    // and shakes a little on rough surfaces and at speed.
    const k = Math.min(1, Math.max(0, (s.v - 12) / 55));
    _target.set(s.x, 0, s.z).addScaledVector(_f, -(7.2 + 1.6 * k)).add(new THREE.Vector3(0, 2.5 + 0.25 * k, 0));
    _target.addScaledVector(_rt, -Math.sin(s.lean) * 0.9);
    camera.position.lerp(_target, 1 - Math.exp(-dt * (4 + 3 * k)));
    shakeT += dt;
    const rough = s.surface === 'gravel' ? 1 : s.surface === 'grass' ? 1.4 : 0.3;
    const amp = (0.003 + 0.012 * k) * rough;
    camera.position.x += Math.sin(shakeT * 37.0) * amp + Math.sin(shakeT * 13.1) * amp * 0.6;
    camera.position.y += Math.sin(shakeT * 29.3) * amp * 0.7;
    _look.set(s.x + _f.x * 6, 1.0 + 0.15 * k, s.z + _f.z * 6);
    camera.lookAt(_look);
    const fovWanted = 55 + 12 * k;
    fovNow += (fovWanted - fovNow) * (1 - Math.exp(-dt * 3));
    if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
  }
  sun.position.set(s.x, 0, s.z).addScaledVector(sunDir, 120);
  sun.target.position.set(s.x, 0, s.z);
  sun.target.updateMatrixWorld();
}

// ---- Loop -------------------------------------------------------------------
let last = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;
let menuT = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const frameDt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (racers.length) {
    const running = (race.phase === 'grid' || race.phase === 'go') && !paused;
    if (running) {
      updateCountdown();
      let remaining = frameDt;
      while (remaining > 1e-6 && (race.phase === 'grid' || race.phase === 'go')) {
        const step = Math.min(remaining, 1 / 60);
        fixedStep(step);
        remaining -= step;
      }
    }
    for (const r of racers) placeRacer(r, running ? frameDt : 0);
    if (race.phase === 'menu') {
      menuT += frameDt;
      updateMenuCamera(menuT);
    } else {
      updateCamera(frameDt);
      const p = racers[0].s;
      const fxSpeed = running ? p.v : 0;
      streaks.update({ x: p.x, z: p.z, theta: p.theta, speed: fxSpeed, dt: frameDt });
      dust.update({ x: p.x, z: p.z, theta: p.theta, speed: fxSpeed, surface: p.surface, dt: running ? frameDt : 0 });
      updateHud(frameDt);
    }
    ensureRivalVoices();
    audioUpdate();
  }
  renderer.render(scene, camera);

  fpsAcc += frameDt;
  fpsFrames++;
  if (fpsAcc >= 0.5) {
    window.__phase0.fps = Math.round(fpsFrames / fpsAcc);
    window.__phase0.drawCalls = renderer.info.render.calls;
    window.__phase0.triangles = renderer.info.render.triangles;
    fpsAcc = 0;
    fpsFrames = 0;
  }
}
requestAnimationFrame(frame);

// ---- Menu, pause and results buttons -----------------------------------------
const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
bind('startBtn', () => startRace());
bind('pauseBtn', () => pauseRace());
bind('resumeBtn', () => resumeRace());
bind('restartBtn', () => startRace());
bind('pauseMenuBtn', () => showMenu());
bind('againBtn', () => startRace());
bind('resultsMenuBtn', () => showMenu());
bind('soundBtn', () => {
  settings.sound = !settings.sound;
  store.set('sound', settings.sound);
  audio.setEnabled(settings.sound);
  syncSettingsUI();
});
function syncSettingsUI() {
  const snd = document.getElementById('soundBtn');
  const ast = document.getElementById('assistBtn');
  if (snd) snd.textContent = `Sound: ${settings.sound ? 'On' : 'Off'}`;
  if (ast) ast.textContent = `Track assist: ${settings.assist === 'easy' ? 'Easy' : 'Off'}`;
}
syncSettingsUI();
bind('assistBtn', () => {
  settings.assist = settings.assist === 'easy' ? 'off' : 'easy';
  store.set('assist', settings.assist);
  syncSettingsUI();
});
bind('helpBtn', () => document.getElementById('help').classList.toggle('show'));

window.__phase0.body = () => {
  const s = racers[0]?.s;
  if (!s) return null;
  return { x: +s.x.toFixed(1), z: +s.z.toFixed(1), v: +s.v.toFixed(2), surface: s.surface, offTrack: +s.offTrack.toFixed(1), total: +s.total.toFixed(1), lean: +s.lean.toFixed(2), yaw: +s.yaw.toFixed(3) };
};
window.__phase0.race = () => ranking().map((r) => ({ name: r.name, total: +r.s.total.toFixed(1), v: +r.s.v.toFixed(1), surface: r.s.surface, offTrack: +r.s.offTrack.toFixed(1) }));
window.__phase0.wheels = () => racers[0] && ({ steer: !!racers[0].visual.steer, pivots: racers[0].visual.pivots.map((p) => ({ axis: p.axis, sign: p.sign, radius: +p.radius.toFixed(3) })) });
window.__phase0.state = () => ({ phase: race.phase, paused, assist: settings.assist, crashed: !!racers[0]?.crashUntil, sound: settings.sound, audio: audio.ready, t: +race.t.toFixed(2) });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
