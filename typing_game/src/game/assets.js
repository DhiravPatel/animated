// Loads the photo-scanned road and roadside, the real sky and the car models (see public/media/CREDITS.md).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const BASE = `${import.meta.env.BASE_URL}media/`;

const share = (o) => {
  o.userData.shared = true;
  return o;
};

function imageData(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  return g.getImageData(0, 0, w, h);
}

// The HDR's own sun would light everything with no shadows. Clamp it out so the sky only
// provides fill light, and let a shadow-casting directional light be the sun instead.
function clampSun(hdr, max) {
  const { data } = hdr.image;
  const cap = THREE.DataUtils.toHalfFloat(max);
  for (let i = 0; i < data.length; i += 4)
    for (let k = 0; k < 3; k++) if (THREE.DataUtils.fromHalfFloat(data[i + k]) > max) data[i + k] = cap;
  hdr.needsUpdate = true;
}

// Direction towards the sun: the brightest texel of the equirectangular HDR.
function findSun(hdr) {
  const { data, width, height } = hdr.image;
  let best = -1;
  let bx = 0;
  let by = 0;
  for (let y = 0; y < height / 2; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const l = THREE.DataUtils.fromHalfFloat(data[i]) + THREE.DataUtils.fromHalfFloat(data[i + 1]) + THREE.DataUtils.fromHalfFloat(data[i + 2]);
      if (l > best) {
        best = l;
        bx = x;
        by = y;
      }
    }
  const phi = ((bx + 0.5) / width - 0.5) * Math.PI * 2;
  const lat = (0.5 - (by + 0.5) / height) * Math.PI;
  return { azimuth: phi, elevation: lat };
}

function horizonColor(img) {
  const d = imageData(img, 64, 32).data;
  const c = [0, 0, 0];
  for (let x = 0; x < 64; x++) for (let k = 0; k < 3; k++) c[k] += d[(14 * 64 + x) * 4 + k] / 64;
  return new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
}

export async function loadAssets(onProgress) {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => onProgress?.(loaded / total);
  const texLoader = new THREE.TextureLoader(manager);
  const draco = new DRACOLoader(manager).setDecoderPath(`${BASE}draco/`);
  const gltf = new GLTFLoader(manager).setDRACOLoader(draco);
  const model = async (file) => {
    const { scene } = await gltf.loadAsync(`${BASE}${file}`);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      share(o.geometry);
      share(o.material);
      for (const v of Object.values(o.material)) if (v?.isTexture) share(v);
    });
    return scene;
  };

  const ground = async (name) => {
    const [map, normalMap, roughnessMap] = await Promise.all([['diff', true], ['nor'], ['rough']].map(async ([k, srgb]) => {
      const t = await texLoader.loadAsync(`${BASE}road/tex/${name}_${k}.jpg`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 16; // the road is seen at a grazing angle
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return share(t);
    }));
    return { map, normalMap, roughnessMap };
  };
  // Cut-out pictures taken of the full-detail plant scans.
  const card = async (name) => {
    const t = await texLoader.loadAsync(`${BASE}road/cards/${name}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return share(t);
  };
  const [hdr, skyImg, asphalt, gravel, grassGround, sports, concept, grass, scrub, rock, barrier, pole, parked] = await Promise.all([
    new HDRLoader(manager).loadAsync(`${BASE}road/sky_1k.hdr`),
    texLoader.loadAsync(`${BASE}road/sky_8k.jpg`),
    ground('asphalt_02'),
    ground('gravelly_sand'),
    ground('withered_grass'),
    model('cars/sports.glb'),
    model('cars/concept.glb'),
    card('grass'),
    card('scrub'),
    model('road/namaqualand_boulders_01.glb'),
    model('road/concrete_road_barrier.glb'),
    model('road/modular_electricity_poles.glb'),
    model('road/covered_car.glb'),
  ]);
  draco.dispose();

  const sun = findSun(hdr);
  clampSun(hdr, 5);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  skyImg.mapping = THREE.EquirectangularReflectionMapping;
  skyImg.colorSpace = THREE.SRGBColorSpace;
  return {
    env: share(hdr),
    sky: share(skyImg),
    sun,
    haze: horizonColor(skyImg.image),
    road: { asphalt, gravel, grass: grassGround },
    cards: { grass, scrub },
    scans: { rock, barrier, pole, car: parked },
    cars: { sports, concept },
  };
}
