import * as THREE from 'three';

// CC0 PBR materials from Poly Haven (1K, WebP). ARM packing: R = AO, G = roughness, B = metalness.
const loader = new THREE.TextureLoader();

function load(url, srgb = false, repeat = null) {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        if (repeat) t.repeat.set(repeat, repeat);
        resolve(t);
      },
      undefined,
      reject,
    );
  });
}

export async function loadMaterials() {
  const [aC, aN, aA, gC, gN, gA] = await Promise.all([
    load(`${import.meta.env.BASE_URL}textures/asphalt_02_color.webp`, true),
    load(`${import.meta.env.BASE_URL}textures/asphalt_02_normal.webp`),
    load(`${import.meta.env.BASE_URL}textures/asphalt_02_arm.webp`),
    // Grass tiles every 4 m across the 4 km ground plane.
    load(`${import.meta.env.BASE_URL}textures/grass_ground_color.webp`, true, 1000),
    load(`${import.meta.env.BASE_URL}textures/grass_ground_normal.webp`, false, 1000),
    load(`${import.meta.env.BASE_URL}textures/grass_ground_arm.webp`, false, 1000),
  ]);

  const asphalt = new THREE.MeshStandardMaterial({
    map: aC,
    normalMap: aN,
    normalScale: new THREE.Vector2(0.9, 0.9),
    aoMap: aA,
    roughnessMap: aA,
    roughness: 1,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const grass = new THREE.MeshStandardMaterial({
    map: gC,
    normalMap: gN,
    normalScale: new THREE.Vector2(1.2, 1.2),
    aoMap: gA,
    roughnessMap: gA,
    roughness: 1,
    metalness: 0,
  });

  return { asphalt, grass };
}
