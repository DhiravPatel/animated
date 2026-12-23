// The road: a derelict South African highway. The far landscape and the light are one real
// 360-degree photograph; the asphalt, gravel, dry grass, plants, rocks, barriers and power
// poles are photo scans (see public/media/CREDITS.md). Near ground fades into the photo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bannerTex, canvasTex, checkerTex, paintTex, pick, rand } from './textures.js';

export const LANE = 1.8; // the racers use the two middle lanes
const EDGE = 8.6; // edge of the asphalt
const CHUNK = 40; // metres of roadside per block
const CHUNKS = 14; // blocks are recycled ahead of the player
const BEHIND = 120;
const SNAP = 12; // every ground pattern repeats a whole number of times in this distance
const REACH = 1300; // how far the ground plane extends

// Large ground planes: fade out into the photographed landscape, and break up the texture
// repeat with slow brightness drift. `extra` is GLSL that can edit `diffuseColor`.
function groundMaterial(maps, repeat, opts = {}, extra = '') {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, ...opts, ...maps });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGround;
        float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gn(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 gp = vGround.xz;
        float drift = gn(gp * 0.045) * 0.6 + gn(gp * 0.17 + 9.0) * 0.4;
        diffuseColor.rgb *= 0.78 + drift * 0.44;
        ${extra}
        diffuseColor.a *= 1.0 - smoothstep(190.0, 520.0, distance(vGround, cameraPosition));`
      );
  };
  m.customProgramCacheKey = () => extra + repeat;
  return m;
}

// Flat strip along the road, with UVs in whole repeats of `tile` metres.
function strip(x0, x1, y, tile, length = REACH) {
  const w = x1 - x0;
  const g = new THREE.PlaneGeometry(w, length, 1, 1).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * length) / tile);
  return g;
}

// W-beam crash barrier, one chunk long.
function guardRail() {
  const prof = [[0, 0], [0.028, 0.02], [0.03, 0.05], [0.075, 0.09], [0.075, 0.125], [0.03, 0.155], [0.03, 0.17], [0.075, 0.2], [0.075, 0.235], [0.03, 0.275], [0.028, 0.305], [0, 0.325]];
  const pos = [];
  const idx = [];
  prof.forEach(([x, y]) => pos.push(-x, 0.42 + y, CHUNK / 2, -x, 0.42 + y, -CHUNK / 2));
  for (let i = 0; i < prof.length - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const beam = new THREE.BufferGeometry();
  beam.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  beam.setIndex(idx);
  beam.computeVertexNormals();
  const posts = [];
  for (let z = -CHUNK / 2 + 1; z < CHUNK / 2; z += 2) {
    posts.push(new THREE.BoxGeometry(0.1, 0.74, 0.06).translate(0.07, 0.37, z));
    posts.push(new THREE.BoxGeometry(0.08, 0.2, 0.09).translate(0.02, 0.58, z));
  }
  return { beam, posts: mergeGeometries(posts) };
}

// Galvanised steel: dull zinc with streaks and a little rust.
function zincTex() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#a3a6a6';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const l = Math.floor(rand(120, 190));
      g.fillStyle = `rgba(${l},${l},${l - 3},0.16)`;
      g.fillRect(rand(-10, 256), rand(-10, 256), rand(4, 26), rand(3, 18));
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(104,66,38,${rand(0.05, 0.22)})`;
      g.fillRect(rand(0, 256), rand(0, 256), rand(1, 4), rand(8, 50));
    }
  }, { repeat: true });
}

// Two crossed cut-out cards showing one cell of a plant sheet. They are lit like the ground
// they stand on, so they sit in the field instead of popping out of it.
function plantCard(cols, rows, col, row, w, h) {
  const g = mergeGeometries([0, Math.PI / 2].map((a) => new THREE.PlaneGeometry(w, h).translate(0, h / 2 - 0.02, 0).rotateY(a)));
  const { uv, normal } = g.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (col + 0.004 + uv.getX(i) * 0.992) / cols, 1 - (row + 1 - uv.getY(i) * 0.985) / rows);
    normal.setXYZ(i, 0, 1, 0);
  }
  return g;
}

function plantMaterial(map, alphaTest) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1, metalness: 0, envMapIntensity: 0.8 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : -\s?1\.0/, '1.0'))
      // Mipmaps thin out fine blades with distance; hold the coverage up.
      .replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1.0 + 0.35 * max(0.0, log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 2048.0));\n#include <alphatest_fragment>');
  };
  return m;
}

// Every mesh of a scan, flattened to world space so it can be instanced.
function variants(scene, merge = false) {
  scene.updateMatrixWorld(true);
  const list = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
    geometry.computeBoundingBox();
    list.push({ geometry, material: o.material });
  });
  const boxes = merge ? [list.reduce((b, v) => b.union(v.geometry.boundingBox), new THREE.Box3())] : list.map((v) => v.geometry.boundingBox.clone());
  list.forEach((v, i) => {
    const b = boxes[merge ? 0 : i];
    v.geometry.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  });
  return list;
}

export function buildWorld(len, A) {
  const group = new THREE.Group();
  const tmp = new THREE.Color();
  const dummy = new THREE.Object3D();
  const R = A.road;

  // ----- ground, sliding along with the player in whole repeats -----
  const ground = new THREE.Group();
  group.add(ground);
  const lay = (geo, mat, order) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.renderOrder = order;
    m.frustumCulled = false;
    ground.add(m);
    return m;
  };
  lay(strip(-REACH / 2, REACH / 2, -0.03, 6), groundMaterial(R.grass, 6, { color: 0xd6cbab, normalScale: new THREE.Vector2(1.3, 1.3) }), -10);

  // Gravel shoulder with a ragged edge where the grass has crept in.
  const ragged = `
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.12, 1.0, 0.84), 0.72);
    float ax = abs(gp.x);
    float edge = gn(gp * 0.55) * 1.5 + gn(gp * 2.3) * 0.7 + gn(gp * 7.0) * 0.25;
    diffuseColor.a *= 1.0 - smoothstep(9.9, 10.5, ax - edge + 0.6);`;
  for (const s of [-1, 1])
    lay(strip(s < 0 ? -13.4 : EDGE - 0.6, s < 0 ? -EDGE + 0.6 : 13.4, -0.015, 4), groundMaterial(R.gravel, 4, { color: 0xe4dccd, normalScale: new THREE.Vector2(1.4, 1.4) }, ragged), -9);

  // Asphalt: polished wheel tracks, an oily centre line per lane, crumbling edges.
  const worn = `
    float lx = abs(fract(gp.x / 3.6) - 0.5) * 3.6;
    float tracks = smoothstep(0.42, 0.0, abs(lx - 0.78)) * step(abs(gp.x), 7.2);
    diffuseColor.rgb *= 1.0 - tracks * (0.10 + 0.10 * gn(vec2(gp.x * 2.0, gp.y * 0.05)));
    diffuseColor.rgb *= 1.0 - 0.10 * smoothstep(0.35, 0.0, lx) * gn(gp * vec2(3.0, 0.11));
    float dust = smoothstep(7.1, 8.6, abs(gp.x) + gn(gp * 1.7) * 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.25, 0.17), dust * 0.55);
    diffuseColor.a *= 1.0 - smoothstep(8.25, 8.45, abs(gp.x) + gn(gp * 3.1) * 0.32 - 0.05);`;
  lay(strip(-EDGE, EDGE, 0, 4), groundMaterial(R.asphalt, 4, { color: 0xc6c2bb, normalScale: new THREE.Vector2(1.1, 1.1) }, worn), -8);

  // Paint
  const lines = [];
  const line = (x, w, za, zb) => {
    const g = new THREE.PlaneGeometry(w, za - zb).rotateX(-Math.PI / 2).translate(x, 0.006, (za + zb) / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 1.3 + x, (uv.getY(i) * (za - zb)) / 1.5);
    lines.push(g);
  };
  for (let z = 480; z > -480; z -= SNAP) for (const x of [-3.6, 0, 3.6]) line(x, 0.13, z, z - 4);
  for (const x of [-7.15, 7.15]) line(x, 0.14, 480, -480);
  const paint = groundMaterial({ map: paintTex() }, 1.3, { roughness: 0.8, opacity: 0.8, color: 0xe6e1d4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 'diffuseColor.a *= smoothstep(0.12, 0.5, gn(gp * 9.0) * 0.55 + gn(gp * 31.0) * 0.45);');
  lay(mergeGeometries(lines), paint, -7);

  // ----- roadside, in recycled blocks -----
  const lib = {
    rock: variants(A.scans.rock),
    barrier: variants(A.scans.barrier),
    pole: variants(A.scans.pole, true),
    car: variants(A.scans.car, true),
  };
  const grassMat = plantMaterial(A.cards.grass, 0.3);
  const scrubMat = plantMaterial(A.cards.scrub, 0.35);
  const grass = [0, 1, 2, 3].map((k) => ({ material: grassMat, geometry: plantCard(2, 2, k % 2, k >> 1, 2, 1) }));
  const shrub = [0, 1, 2, 3].map((k) => ({ material: scrubMat, geometry: plantCard(4, 2, k, 0, 2.8, 1.87) }));
  const bush = [0, 1, 2, 3].map((k) => ({ material: scrubMat, geometry: plantCard(4, 2, k, 1, 1.5, 1) }));
  const scatter = (parent, v, items, { cast = true, receive = true, tint } = {}) => {
    if (!items.length) return;
    const im = new THREE.InstancedMesh(v.geometry, v.material, items.length);
    items.forEach(({ x, y = 0, z, s = 1, ry = 0, sy = 1 }, i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, s * sy, s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (tint) im.setColorAt(i, tint());
    });
    im.castShadow = cast;
    im.receiveShadow = receive;
    im.computeBoundingSphere();
    parent.add(im);
  };
  const spread = (parent, list, items, opts) => list.forEach((v, k) => scatter(parent, v, items.filter((_, i) => i % list.length === k), opts));
  const side = () => (Math.random() < 0.5 ? -1 : 1);
  const zin = () => rand(-CHUNK / 2, CHUNK / 2);

  const zinc = new THREE.MeshStandardMaterial({ map: zincTex(), color: 0xdedfdd, metalness: 0.3, roughness: 0.55, envMapIntensity: 2.2, side: THREE.DoubleSide });
  zinc.map.repeat.set(1, 1);
  const rail = guardRail();
  // Triangular mapping is enough for a surface this narrow: along the road by up the beam.
  const bp = rail.beam.attributes.position;
  rail.beam.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: bp.count }, (_, i) => [bp.getZ(i) / 1.2, bp.getY(i) * 2]).flat(), 2));

  const POLE_X = 15.5;
  const POLE_S = 1.35;
  const wireGeo = mergeGeometries(
    [-0.52, 0.12, 0.52].map((dx) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        pts.push(new THREE.Vector3(POLE_X + dx * POLE_S, 6.08 * POLE_S - 0.75 * 4 * t * (1 - t), CHUNK / 2 - t * CHUNK));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.012, 4);
    })
  );
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1d, roughness: 0.7 });

  const chunks = [];
  for (let c = 0; c < CHUNKS; c++) {
    const g = new THREE.Group();
    const near = new THREE.Group(); // detail that is only worth drawing up close
    g.add(near);

    // Dry grass: thick along the edge of the gravel, thinning out into the field.
    const straw = () => {
      const l = rand(0.82, 1.18);
      return tmp.setRGB(l * 1.02, l * rand(0.92, 0.98), l * rand(0.74, 0.86));
    };
    const tufts = [];
    for (let i = 0; i < 620; i++) {
      const x = side() * (11.1 + Math.random() ** 1.5 * 17);
      tufts.push({ x, z: zin(), s: rand(0.45, 1.05), sy: rand(0.6, 1.05), ry: rand(0, 6.28) });
    }
    spread(near, grass, tufts, { cast: false, receive: false, tint: straw });
    const field = [];
    for (let i = 0; i < 520; i++) field.push({ x: side() * (13 + Math.random() ** 1.3 * 80), z: zin(), s: rand(0.8, 1.6), sy: rand(0.5, 0.9), ry: rand(0, 6.28) });
    spread(g, grass, field, { cast: false, receive: false, tint: straw });
    const olive = () => {
      const l = rand(0.8, 1.2);
      return tmp.setRGB(l * rand(1, 1.25), l * rand(0.95, 1.05), l * 0.72);
    };
    const bushes = [];
    for (let i = 0; i < 16; i++) bushes.push({ x: side() * rand(12, 32), z: zin(), s: rand(0.7, 1.4), ry: rand(0, 6.28) });
    spread(g, bush, bushes, { receive: false, tint: () => olive().multiplyScalar(2.1) });
    const rocks = [];
    for (let i = 0; i < 10; i++) rocks.push({ x: side() * rand(9.6, 24), y: -0.05, z: zin(), s: rand(0.35, 1.5), ry: rand(0, 6.28) });
    spread(near, lib.rock, rocks);

    const shrubs = [];
    for (let i = 0; i < 15; i++) {
      const x = side() * (17.5 + Math.random() ** 1.4 * 75);
      shrubs.push({ x, z: zin(), s: rand(0.7, 1.25) * (Math.abs(x) > 40 ? 1.5 : 1), ry: rand(0, 6.28) });
    }
    spread(g, shrub, shrubs, { receive: false, tint: olive });

    // Crash barrier on the right for most of the loop, concrete blocks on the left for some.
    if (c % 7 < 5) {
      const beam = new THREE.Mesh(rail.beam, zinc);
      const posts = new THREE.Mesh(rail.posts, zinc);
      for (const m of [beam, posts]) {
        m.position.x = 9.75;
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
    }
    if ([2, 3, 8, 9, 10].includes(c)) {
      const blocks = [];
      for (let z = -CHUNK / 2 + 0.8; z < CHUNK / 2 - 0.7; z += 1.6) blocks.push({ x: -9.75 + rand(-0.04, 0.04), z, ry: Math.PI / 2 + rand(-0.03, 0.03) + (Math.random() < 0.5 ? Math.PI : 0) });
      spread(g, lib.barrier, blocks);
    }
    for (const v of lib.pole) scatter(g, v, [{ x: POLE_X, z: CHUNK / 2, s: POLE_S }]);
    const wires = new THREE.Mesh(wireGeo, wireMat);
    g.add(wires);
    if (c === 6) for (const v of lib.car) scatter(g, v, [{ x: -11.6, z: 4, ry: 0.14 }]);

    group.add(g);
    chunks.push({ g, near, z: BEHIND - CHUNK / 2 - c * CHUNK });
  }

  // ----- start and finish -----
  const steelMat = new THREE.MeshStandardMaterial({ map: zinc.map, metalness: 0.8, roughness: 0.42 });
  const bar = (a, b, t) => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const geo = new THREE.CylinderGeometry(t, t, va.distanceTo(vb), 8);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    return geo.applyQuaternion(q).translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
  };
  // Aluminium stage truss: four tubes with diagonal bracing.
  const truss = (from, to, u, v, parts) => {
    const n = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.55);
    const at = (t, a, b) => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t + u[k] * a * 0.17 + v[k] * b * 0.17);
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of C) parts.push(bar(at(0, a, b), at(1, a, b), 0.026));
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 4; k++) {
        const p = C[k];
        const q = C[(k + 1) % 4];
        parts.push(bar(at(i / n, ...(i % 2 ? p : q)), at((i + 1) / n, ...(i % 2 ? q : p)), 0.012));
      }
  };
  const gate = (z, text) => {
    const parts = [];
    const X = 9.1;
    const H = 6.4;
    for (const s of [-1, 1]) {
      truss([s * X, 0, z], [s * X, H, z], [1, 0, 0], [0, 0, 1], parts);
      parts.push(new THREE.BoxGeometry(1.1, 0.03, 1.1).translate(s * X, 0.015, z));
      parts.push(bar([s * X, H * 0.6, z], [s * (X + 2.2), 0, z], 0.02));
    }
    truss([-X - 0.2, H, z], [X + 0.2, H, z], [0, 1, 0], [0, 0, 1], parts);
    const m = new THREE.Mesh(mergeGeometries(parts.map((p) => p.toNonIndexed())), steelMat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 - 1.2, 1.25, 48, 6), new THREE.MeshStandardMaterial({ map: bannerTex(text), roughness: 0.9, side: THREE.DoubleSide }));
    const p = cloth.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.9) * 0.045 + Math.sin(p.getX(i) * 4.7 + p.getY(i) * 3) * 0.02);
    cloth.geometry.computeVertexNormals();
    cloth.position.set(0, H - 0.95, z + 0.24);
    cloth.castShadow = cloth.receiveShadow = true;
    group.add(cloth);
    const check = new THREE.Mesh(
      new THREE.PlaneGeometry(14.2, 1.4).rotateX(-Math.PI / 2),
      groundMaterial({ map: checkerTex() }, 0, { roughness: 0.85, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, 'diffuseColor.a *= smoothstep(0.1, 0.45, gn(gp * 9.0) * 0.55 + gn(gp * 31.0) * 0.45);')
    );
    check.position.set(0, 0.008, z);
    check.renderOrder = -6;
    check.receiveShadow = true;
    group.add(check);
  };
  gate(-3.2, 'START');
  gate(-len - 2.2, 'FINISH');

  const update = (_dt, playerZ) => {
    ground.position.z = Math.round(playerZ / SNAP) * SNAP;
    const loop = CHUNK * CHUNKS;
    for (const c of chunks) {
      while (c.z > playerZ + BEHIND) c.z -= loop;
      while (c.z < playerZ + BEHIND - loop) c.z += loop;
      c.g.position.z = c.z;
      c.near.visible = Math.abs(c.z - playerZ + 45) < 125;
    }
  };
  update(0, 0);
  return { group, update };
}
