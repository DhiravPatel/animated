// Loads the photo-scanned textures, the real sky and the car models (see public/media/CREDITS.md).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const BASE = `${import.meta.env.BASE_URL}media/`;

// World size in metres of one repeat of each facade texture, and how glassy it is.
export const FACADES = {
  Facade001: { tile: 36, glass: true },
  Facade006: { tile: 28.8, glass: true },
  Facade023A: { tile: 29, glass: true },
  Facade021A: { tile: 80, glass: false },
  Facade020A: { tile: 21.6, glass: false },
  Facade024A: { tile: 58, glass: false },
};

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

// Stamp scanned leaves into a dense sprig. Built as raw pixels so that fully transparent
// texels keep a leaf colour, which stops dark fringes appearing in the mipmaps.
function leafClusterTexture(colorImg, alphaImg) {
  const S = 1024;
  const col = imageData(colorImg, S, S);
  const alpha = imageData(alphaImg, S, S);
  for (let i = 0; i < S * S; i++) col.data[i * 4 + 3] = alpha.data[i * 4];
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = S;
  atlas.getContext('2d').putImageData(col, 0, 0);

  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  const cell = S / 3;
  const count = 95;
  for (let k = 0; k < count; k++) {
    const t = k / count; // later leaves sit on top and are brighter
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 205;
    const size = 74 + Math.random() * 44;
    g.save();
    g.translate(N / 2 + Math.cos(a) * r, N / 2 + Math.sin(a) * r);
    g.rotate(a + Math.PI / 2 + (Math.random() - 0.5) * 1.6);
    g.filter = `brightness(${0.5 + t * 0.6 + Math.random() * 0.15})`;
    g.drawImage(atlas, Math.floor(Math.random() * 3) * cell, Math.floor(Math.random() * 3) * cell, cell, cell, -size / 2, -size / 2, size, size);
    g.restore();
  }
  const out = g.getImageData(0, 0, N, N).data;
  for (let i = 0; i < N * N; i++) {
    if (out[i * 4 + 3] < 10) {
      out[i * 4] = 62;
      out[i * 4 + 1] = 92;
      out[i * 4 + 2] = 40;
    }
  }
  const tex = new THREE.DataTexture(new Uint8Array(out.buffer), N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return share(tex);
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
  const tex = async (file, srgb) => {
    const t = await texLoader.loadAsync(`${BASE}tex/${file}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return share(t);
  };
  const pbr = async (name, rough) => ({
    map: await tex(`${name}_color.jpg`, true),
    normalMap: await tex(`${name}_normal.jpg`),
    roughnessMap: rough ? await tex(`${name}_rough.jpg`) : null,
  });

  const draco = new DRACOLoader(manager).setDecoderPath(`${BASE}draco/`);
  const gltf = new GLTFLoader(manager).setDRACOLoader(draco);
  const car = async (file) => {
    const { scene } = await gltf.loadAsync(`${BASE}cars/${file}`);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      share(o.geometry);
      share(o.material);
      for (const v of Object.values(o.material)) if (v?.isTexture) share(v);
    });
    return scene;
  };

  const [hdr, skyImg, asphalt, paver, bark, leafColor, leafAlpha, ao, sports, concept, ...facades] = await Promise.all([
    new HDRLoader(manager).loadAsync(`${BASE}sky/sky_1k.hdr`),
    texLoader.loadAsync(`${BASE}sky/sky_4k.jpg`),
    pbr('Asphalt031', true),
    pbr('PavingStones128', true),
    tex('Bark014_color.jpg', true),
    texLoader.loadAsync(`${BASE}tex/Leaf_color.jpg`),
    texLoader.loadAsync(`${BASE}tex/Leaf_alpha.jpg`),
    texLoader.loadAsync(`${BASE}cars/ao.png`),
    car('sports.glb'),
    car('concept.glb'),
    ...Object.keys(FACADES).map((k) => pbr(k, false)),
  ]);
  draco.dispose();

  const sun = findSun(hdr);
  clampSun(hdr, 5);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  skyImg.mapping = THREE.EquirectangularReflectionMapping;
  skyImg.colorSpace = THREE.SRGBColorSpace;
  const leaf = leafClusterTexture(leafColor.image, leafAlpha.image);
  leafColor.dispose();
  leafAlpha.dispose();

  return {
    env: share(hdr),
    sky: share(skyImg),
    sun,
    haze: horizonColor(skyImg.image),
    asphalt,
    paver,
    bark,
    leaf,
    ao: share(ao),
    facades: Object.fromEntries(Object.keys(FACADES).map((k, i) => [k, facades[i]])),
    cars: { sports, concept },
  };
}
