// The street, modelled on daytime photos of Sindhu Bhavan Road, Ahmedabad: a divided road
// with a narrow median of black-and-white kerb blocks and twin-arm lights, grey paver
// footpaths with stone planters and painted tree trunks, showroom podiums under glass and
// stone office blocks, blade signs, hoardings, and the umbrella canopy on steel trusses.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// World size in metres of one repeat of each facade texture, and how glassy it is.
const FACADES = {
  Facade001: { tile: 36, glass: true },
  Facade006: { tile: 28.8, glass: true },
  Facade023A: { tile: 29, glass: true },
  Facade021A: { tile: 80, glass: false },
  Facade020A: { tile: 21.6, glass: false },
  Facade024A: { tile: 58, glass: false },
};
import {
  BILLBOARD_COUNT,
  GANTRY_COUNT,
  SHOP_COUNT,
  bannerTex,
  billboardTex,
  checkerTex,
  claddingTex,
  gantryTex,
  kerbTex,
  paintTex,
  pick,
  pylonTex,
  rand,
  shopGlassTex,
  shopTex,
} from './textures.js';
import { Fleet } from './vehicles.js';

export const ROAD_HALF = 7.2; // racing carriageway: four 3.6 m lanes
export const LANE = 1.8; // the racers use the two middle lanes
const LAYBY_X = -10.8; // parking lay-by between the road and the left kerb
const FOOT_L = [-15.9, -11.1];
const MEDIAN = [7.2, 8.8];
const FAR = [8.8, 23.2]; // oncoming carriageway
const FOOT_R = [23.5, 28.3];
const FLOOR = 3.6;
const PODIUM = 8.6; // showroom floor plus one more

const UP = new THREE.Vector3(0, 1, 0);

// Accumulates textured quads into a single mesh. UVs are in texture repeats.
class Quads {
  p = [];
  uv = [];
  n = [];
  i = [];

  quad(a, b, c, d, uvs) {
    const base = this.p.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const v of [a, b, c, d]) {
      this.p.push(v[0], v[1], v[2]);
      this.n.push(nx, ny, nz);
    }
    this.uv.push(...uvs);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // L and R are [x, z] of the wall's left and right ends as seen from outside.
  // uPer / vPer are metres per texture repeat; 0 stretches the texture once across.
  wall(L, R, y0, y1, uPer = 0, vPer = 0) {
    const u1 = uPer ? Math.hypot(R[0] - L[0], R[1] - L[1]) / uPer : 1;
    const v1 = vPer ? (y1 - y0) / vPer : 1;
    this.quad([L[0], y0, L[1]], [R[0], y0, R[1]], [R[0], y1, R[1]], [L[0], y1, L[1]], [0, 0, u1, 0, u1, v1, 0, v1]);
  }

  // Wall at a fixed x facing the road; side is -1 for the left of the road, +1 for the right.
  face(side, x, za, zb, y0, y1, uPer, vPer) {
    if (side < 0) this.wall([x, za], [x, zb], y0, y1, uPer, vPer);
    else this.wall([x, zb], [x, za], y0, y1, uPer, vPer);
  }

  box(x0, x1, y0, y1, za, zb, uPer = 0, vPer = 0, top = true) {
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    const zh = Math.max(za, zb), zl = Math.min(za, zb);
    this.wall([xb, zh], [xb, zl], y0, y1, uPer, vPer);
    this.wall([xa, zl], [xa, zh], y0, y1, uPer, vPer);
    this.wall([xa, zh], [xb, zh], y0, y1, uPer, vPer);
    this.wall([xb, zl], [xa, zl], y0, y1, uPer, vPer);
    if (top) this.floor(xa, xb, y1, zh, zl, uPer || 1);
  }

  floor(xa, xb, y, zh, zl, tile) {
    this.quad([xa, y, zh], [xb, y, zh], [xb, y, zl], [xa, y, zl], [xa / tile, zh / tile, xb / tile, zh / tile, xb / tile, zl / tile, xa / tile, zl / tile]);
  }

  // Kerb running along z: both sides and the top, one repeat per `per` metres.
  kerb(cx, w, h, zh, zl, per) {
    const xa = cx - w / 2, xb = cx + w / 2, u = (zh - zl) / per;
    this.quad([xb, 0, zh], [xb, 0, zl], [xb, h, zl], [xb, h, zh], [0, 0, u, 0, u, 1, 0, 1]);
    this.quad([xa, 0, zl], [xa, 0, zh], [xa, h, zh], [xa, h, zl], [u, 0, 0, 0, 0, 1, u, 1]);
    this.quad([xa, h, zh], [xb, h, zh], [xb, h, zl], [xa, h, zl], [0, 0.2, 0, 0.8, u, 0.8, u, 0.2]);
  }

  get empty() {
    return this.i.length === 0;
  }

  mesh(material, { cast = false, receive = false } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}

// A ball of leaf cards. Shading normals point away from the centre so it lights like a
// rounded canopy instead of a pile of flat cards.
function leafBall(count, rx, ry, rz, card) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const P = new THREE.Vector3(), N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), S = new THREE.Vector3();
  let made = 0;
  while (made < count) {
    const u = Math.random() * 2 - 1;
    if (u < -0.5) continue; // open underside
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const dx = s * Math.cos(a), dz = s * Math.sin(a);
    const r = 0.45 + 0.55 * Math.cbrt(Math.random());
    P.set(dx * rx * r, u * ry * r, dz * rz * r);
    N.set(dx + rand(-0.7, 0.7), u + rand(-0.2, 0.8), dz + rand(-0.7, 0.7)).normalize();
    T.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).cross(N).normalize();
    B.crossVectors(N, T);
    const h = (card * rand(0.75, 1.25)) / 2;
    S.set(dx, u + 0.35, dz).normalize();
    const shade = (0.42 + 0.58 * r) * (0.72 + 0.28 * (u * 0.5 + 0.5));
    const c = [shade * rand(0.9, 1.06), shade * rand(0.94, 1.08), shade * rand(0.8, 1)];
    const base = pos.length / 3;
    for (const [st, sb, tu, tv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      pos.push(P.x + (T.x * st + B.x * sb) * h, P.y + (T.y * st + B.y * sb) * h, P.z + (T.z * st + B.z * sb) * h);
      nor.push(S.x, S.y, S.z);
      uv.push(tu, tv);
      col.push(c[0], c[1], c[2]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    made++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

function leafMaterial(map, color) {
  const m = new THREE.MeshStandardMaterial({ map, color, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: 0.78 });
  // Keep the rounded shading normals on back faces too.
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : -\s?1\.0/, '1.0')
    );
  };
  return m;
}

// Collects straight steel members and merges them into one mesh.
class Steel {
  parts = [];
  d = new THREE.Object3D();

  beam(a, b, t) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const g = new THREE.BoxGeometry(t, t, va.distanceTo(vb));
    this.d.position.copy(va).add(vb).multiplyScalar(0.5);
    this.d.up.set(0, 1, 0);
    if (Math.abs(va.x - vb.x) + Math.abs(va.z - vb.z) < 1e-4) this.d.up.set(1, 0, 0);
    this.d.lookAt(vb);
    this.d.updateMatrix();
    this.parts.push(g.applyMatrix4(this.d.matrix));
  }

  // Lattice truss between two points; `depth` is the gap between its chords.
  truss(a, b, depth = 0.55, t = 0.07) {
    const lo = (p) => [p[0], p[1] - depth, p[2]];
    this.beam(a, b, t * 1.4);
    this.beam(lo(a), lo(b), t * 1.4);
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.8));
    const at = (k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n];
    for (let k = 0; k < n; k++) this.beam(k % 2 ? at(k) : lo(at(k)), k % 2 ? lo(at(k + 1)) : at(k + 1), t);
  }

  // Portal frame across the road: two lattice columns and a truss beam.
  portal(z, x0, x1, y, col = 0.3) {
    for (const x of [x0, x1]) {
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.beam([x + (dx * col) / 2, 0, z + (dz * col) / 2], [x + (dx * col) / 2, y, z + (dz * col) / 2], 0.07);
      for (let h = 0.4; h < y; h += 1.1) {
        this.beam([x - col / 2, h, z - col / 2], [x + col / 2, h + 0.55, z - col / 2], 0.04);
        this.beam([x - col / 2, h, z + col / 2], [x + col / 2, h + 0.55, z + col / 2], 0.04);
      }
    }
    this.truss([x0, y, z], [x1, y, z]);
  }

  mesh(material) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), material);
    m.castShadow = true;
    return m;
  }
}

export function buildWorld(len, A) {
  const group = new THREE.Group();
  const zh = 110; // behind the start line
  const zl = -(len + 360); // beyond the finish line
  const span = zh - zl;
  const dummy = new THREE.Object3D();
  const put = (im, i, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(rx, ry, rz);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  };
  const instanced = (geo, mat, n, cast = true, receive = false) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    im.count = n;
    im.castShadow = cast;
    im.receiveShadow = receive;
    im.frustumCulled = false;
    group.add(im);
    return im;
  };
  const tmpColor = new THREE.Color();
  const canopyZone = [-250, -250 - 132]; // where the umbrella canopy stands
  const inCanopy = (z) => z < canopyZone[0] + 6 && z > canopyZone[1] - 6;

  // ----- ground -----
  const base = new THREE.Mesh(new THREE.PlaneGeometry(1400, span), new THREE.MeshStandardMaterial({ color: 0x8b867f, roughness: 1 }));
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, -0.05, (zh + zl) / 2);
  base.receiveShadow = true;
  group.add(base);

  const asphalt = new Quads();
  asphalt.floor(LAYBY_X, ROAD_HALF, 0, zh, zl, 5);
  asphalt.floor(FAR[0], FAR[1], 0, zh, zl, 5);
  group.add(
    asphalt.mesh(new THREE.MeshStandardMaterial({ ...A.asphalt, color: 0xb9b6b0, roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8), envMapIntensity: 0.7 }), { receive: true })
  );

  const pavers = new Quads();
  pavers.floor(FOOT_L[0], FOOT_L[1], 0.18, zh, zl, 2.6);
  pavers.floor(FOOT_R[0], FOOT_R[1], 0.18, zh, zl, 2.6);
  pavers.floor(-90, FOOT_L[0], 0.16, zh, zl, 3.7); // forecourts
  pavers.floor(FOOT_R[1], 100, 0.16, zh, zl, 3.7);
  group.add(pavers.mesh(new THREE.MeshStandardMaterial({ ...A.paver, color: 0xcfcac2, roughness: 1, envMapIntensity: 0.6 }), { receive: true }));

  const kerbs = new Quads();
  for (const x of [LAYBY_X - 0.15, MEDIAN[0] + 0.15, MEDIAN[1] - 0.15, FAR[1] + 0.15]) kerbs.kerb(x, 0.3, 0.3, zh, zl, 1);
  group.add(kerbs.mesh(new THREE.MeshStandardMaterial({ map: kerbTex(), roughness: 0.85 }), { cast: true, receive: true }));

  const soil = new Quads();
  soil.floor(MEDIAN[0] + 0.3, MEDIAN[1] - 0.3, 0.27, zh, zl, 1);
  group.add(soil.mesh(new THREE.MeshStandardMaterial({ color: 0x5b4a38, roughness: 1 }), { receive: true }));

  // Road paint: lane dashes, edge lines and zebra crossings
  const paint = new Quads();
  const line = (x, w, za, zb) => paint.floor(x - w / 2, x + w / 2, 0.012, za, zb, 1.3);
  for (const x of [-3.6, 0, 3.6, FAR[0] + 3.6, FAR[0] + 7.2, FAR[0] + 10.8]) for (let z = zh; z > zl; z -= 9) line(x, 0.14, z, z - 3);
  for (const x of [-ROAD_HALF + 0.2, ROAD_HALF - 0.25, FAR[0] + 0.25, FAR[1] - 0.25]) line(x, 0.14, zh, zl);
  for (let z = -70; z > zl + 60; z -= 430) {
    if (inCanopy(z)) continue;
    for (let x = -ROAD_HALF + 0.6; x < ROAD_HALF - 0.4; x += 1.1) line(x, 0.55, z, z - 3.2);
    for (let x = FAR[0] + 0.6; x < FAR[1] - 0.4; x += 1.1) line(x, 0.55, z, z - 3.2);
    paint.floor(-ROAD_HALF + 0.4, ROAD_HALF - 0.4, 0.012, z + 2.2, z + 1.8, 1.3); // stop line
  }
  group.add(
    paint.mesh(new THREE.MeshStandardMaterial({ map: paintTex(), roughness: 0.75, transparent: true, opacity: 0.86, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { receive: true })
  );

  // ----- buildings -----
  const cladMap = claddingTex();
  const cladTints = [0xcabfa9, 0x9c9d9e, 0xe3e0d8, 0x3b3d42, 0xb8a98f];
  const clad = cladTints.map(() => new Quads());
  const DARK = 3;
  const facade = Object.fromEntries(Object.keys(FACADES).map((k) => [k, new Quads()]));
  const glass = new Quads();
  const signs = Array.from({ length: SHOP_COUNT }, () => new Quads());
  const blades = Array.from({ length: 5 }, () => new Quads());
  const forecourt = { '-1': [], 1: [] }; // [z, frontX] runs where cars can park nose-in

  const building = (side, front, za, W, floors, kind) => {
    const zb = za - W;
    const depth = rand(16, 24);
    const back = front + side * depth;
    const c = clad[Math.floor(Math.random() * 3)];
    const trim = clad[Math.random() < 0.6 ? DARK : 4];
    const out = -side; // towards the road

    // Showroom podium: recessed glazing behind columns, fascia band, parapet
    const gx = front + side * 0.5;
    glass.face(side, gx, za, zb, 0.3, 4.3, 3.5, 4);
    glass.face(side, gx, za, zb, 5.5, PODIUM - 0.6, 3.5, 2.5);
    c.box(gx, back, 0, PODIUM, za, zb, 2.4, 2.4);
    c.box(front + out * 0.9, gx, 0, 0.3, za, zb, 2.4, 2.4); // plinth step
    const bays = Math.max(2, Math.round(W / 7));
    const bw = W / bays;
    for (let k = 0; k <= bays; k++) {
      const zc = za - k * bw;
      c.box(front, gx, 0.3, PODIUM, zc + 0.36, zc - 0.36, 2.4, 2.4, false);
    }
    trim.box(front + out * 0.16, gx, 4.3, 5.5, za + 0.1, zb - 0.1, 2.4, 2.4);
    c.box(front + out * 0.3, gx, PODIUM - 0.6, PODIUM + 0.25, za + 0.15, zb - 0.15, 2.4, 2.4);
    for (let k = 0; k < bays; k++) {
      if (Math.random() < 0.3) continue;
      const zc = za - (k + 0.5) * bw;
      const sw = Math.min(bw - 1.3, 5.6);
      signs[Math.floor(Math.random() * SHOP_COUNT)].face(side, front + out * 0.18, zc + sw / 2, zc - sw / 2, 4.38, 5.42);
    }
    // Blade sign standing off the facade, seen head-on by approaching traffic
    if (Math.random() < 0.55) {
      const zc = za - rand(1.5, W - 1.5);
      const x0 = front + out * 0.2;
      const x1 = front + out * 1.35;
      const top = PODIUM + rand(2, 6);
      const q = blades[Math.floor(Math.random() * blades.length)];
      q.wall([Math.min(x0, x1), zc + 0.13], [Math.max(x0, x1), zc + 0.13], 4.6, top);
      q.wall([Math.max(x0, x1), zc - 0.13], [Math.min(x0, x1), zc - 0.13], 4.6, top);
      clad[DARK].box(x0, x1, 4.55, top + 0.05, zc + 0.12, zc - 0.12);
    }

    // Tower
    const tile = FACADES[kind].tile;
    const tf = front + side * (Math.random() < 0.5 ? 0 : rand(1.5, 4));
    const inset = Math.random() < 0.5 ? 0 : rand(1, 2.5);
    const H = PODIUM + floors * FLOOR;
    facade[kind].box(tf, back, PODIUM, H, za - inset, zb + inset, tile, tile, false);
    c.box(tf + out * 0.2, back - out * 0.2, H, H + 1.1, za - inset + 0.2, zb + inset - 0.2, 2.4, 2.4);
    for (let k = 0, n = Math.floor(rand(1, 4)); k < n; k++) {
      const rx = Math.min(tf, back) + rand(2, depth - 6);
      const rz = za - inset - rand(2, Math.max(3, W - 2 * inset - 7));
      clad[1].box(rx, rx + rand(2, 5), H + 1.1, H + rand(2.2, 4.2), rz, rz - rand(2.5, 5), 2.4, 2.4);
    }
  };

  const nearKinds = ['Facade001', 'Facade006', 'Facade023A', 'Facade021A', 'Facade020A', 'Facade024A', 'Facade006', 'Facade023A'];
  for (const side of [-1, 1]) {
    const edge = side < 0 ? FOOT_L[0] : FOOT_R[1];
    for (let z = zh; z > zl; ) {
      const W = rand(20, 40);
      const front = edge + side * rand(3.2, 9.5);
      building(side, front, z, W, Math.floor(rand(4, 12)), pick(nearKinds));
      if (Math.abs(front - edge) > 7) forecourt[side].push([z - 1.5, z - W + 1.5, edge + side * 2.6]);
      z -= W + rand(2.5, 9);
    }
    // taller blocks behind, fading into the haze
    for (let z = zh; z > zl; z -= rand(40, 75)) {
      const W = rand(22, 34);
      const xc = edge + side * rand(55, 150);
      const kind = pick(['Facade021A', 'Facade024A', 'Facade001', 'Facade006', 'Facade021A']);
      const H = Math.floor(rand(14, 30)) * FLOOR;
      facade[kind].box(xc - W / 2, xc + W / 2, 0, H, z, z - W, FACADES[kind].tile, FACADES[kind].tile, false);
      clad[1].box(xc - W / 2, xc + W / 2, H, H + 1.2, z, z - W, 2.4, 2.4);
    }
  }
  for (const k of Object.keys(FACADES)) {
    if (facade[k].empty) continue;
    const g = FACADES[k].glass;
    group.add(
      facade[k].mesh(
        new THREE.MeshStandardMaterial({ map: A.facades[k].map, normalMap: A.facades[k].normalMap, roughness: g ? 0.18 : 0.72, metalness: g ? 0.62 : 0.05, envMapIntensity: g ? 1.25 : 0.8 }),
        { cast: true, receive: true }
      )
    );
  }
  clad.forEach((q, i) => {
    if (!q.empty) group.add(q.mesh(new THREE.MeshStandardMaterial({ map: cladMap, color: cladTints[i], roughness: 0.82, envMapIntensity: 0.7 }), { cast: true, receive: true }));
  });
  group.add(glass.mesh(new THREE.MeshStandardMaterial({ map: shopGlassTex(), roughness: 0.08, metalness: 0.82, envMapIntensity: 1.3 }), { receive: true }));
  signs.forEach((q, i) => {
    if (!q.empty) group.add(q.mesh(new THREE.MeshStandardMaterial({ map: shopTex(i), roughness: 0.55 }), { receive: true }));
  });
  blades.forEach((q, i) => {
    if (!q.empty) group.add(q.mesh(new THREE.MeshStandardMaterial({ map: pylonTex(i * 2), roughness: 0.5 }), { receive: true }));
  });

  // ----- planters, shrubs and trees -----
  const planters = new Quads();
  const shrubSpots = [];
  for (const [x, side] of [[FOOT_L[0] + 0.6, -1], [FOOT_R[1] - 0.6, 1]]) {
    for (let z = zh - 3; z > zl; ) {
      const L = rand(5, 11);
      planters.box(x - 0.5, x + 0.5, 0.18, 0.66, z, z - L, 2.4, 2.4);
      for (let s = z - 0.5; s > z - L + 0.4; s -= rand(0.7, 1.1)) shrubSpots.push([x + rand(-0.15, 0.15), 0.72, s, rand(0.8, 1.25)]);
      z -= L + rand(2.5, side < 0 ? 6 : 9);
    }
  }
  for (let z = zh; z > zl; z -= rand(0.8, 1.25)) {
    if (Math.sin(z * 0.045) > 0.55) continue; // gaps in the median planting
    shrubSpots.push([(MEDIAN[0] + MEDIAN[1]) / 2 + rand(-0.12, 0.12), 0.42, z, rand(0.75, 1.15)]);
  }
  group.add(planters.mesh(new THREE.MeshStandardMaterial({ map: cladMap, color: 0x8f9092, roughness: 0.9 }), { cast: true, receive: true }));
  const shrubs = instanced(leafBall(20, 0.5, 0.36, 0.5, 0.62), leafMaterial(A.leaf, 0xb9c98f), shrubSpots.length, true, true);
  shrubSpots.forEach(([x, y, z, s], i) => {
    put(shrubs, i, x, y, z, s, s * rand(0.8, 1.15), s, rand(0, 6));
    shrubs.setColorAt(i, tmpColor.setHSL(rand(0.2, 0.3), rand(0.25, 0.5), rand(0.42, 0.62)));
  });

  const treeSpots = [];
  for (let z = zh - 6; z > zl; z -= rand(12, 18)) treeSpots.push([FOOT_L[1] - 0.9, 0.18, z, rand(0.85, 1.25)]);
  for (let z = zh - 12; z > zl; z -= rand(15, 23)) treeSpots.push([FOOT_R[0] + 0.9, 0.18, z, rand(0.85, 1.3)]);
  for (let z = zh - 20; z > zl; z -= rand(26, 44)) treeSpots.push([FOOT_L[0] - rand(2, 3), 0.16, z, rand(0.8, 1.1)]);
  for (let z = zh - 30; z > zl; z -= rand(26, 44)) treeSpots.push([FOOT_R[1] + rand(2, 3), 0.16, z, rand(0.8, 1.1)]);

  const trunkParts = [new THREE.CylinderGeometry(0.15, 0.24, 3.8, 9).translate(0, 1.9, 0)];
  for (let k = 0; k < 4; k++) {
    const b = new THREE.CylinderGeometry(0.06, 0.12, 2.4, 6).translate(0, 1.2, 0);
    b.rotateZ(rand(0.45, 0.8)).rotateY((k / 4) * Math.PI * 2 + rand(-0.3, 0.3)).translate(0, 3.3, 0);
    trunkParts.push(b);
  }
  const trunks = instanced(mergeGeometries(trunkParts), new THREE.MeshStandardMaterial({ map: A.bark, color: 0xb0a595, roughness: 1 }), treeSpots.length);
  // Trunks are painted white with a red-brown band, as on Indian roadsides.
  const bandGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.222, 0.246, 0.95, 9, 1, true).translate(0, 0.475, 0),
    new THREE.CylinderGeometry(0.214, 0.222, 0.3, 9, 1, true).translate(0, 1.1, 0),
  ]);
  const bandCol = new Float32Array(bandGeo.attributes.position.count * 3);
  for (let i = 0; i < bandGeo.attributes.position.count; i++) bandCol.set(bandGeo.attributes.position.getY(i) > 0.96 ? [0.42, 0.13, 0.08] : [0.86, 0.85, 0.8], i * 3);
  bandGeo.setAttribute('color', new THREE.BufferAttribute(bandCol, 3));
  const bands = instanced(bandGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), treeSpots.length, false);
  const leafMat = leafMaterial(A.leaf, 0xb2c28a);
  const crowns = [leafBall(440, 2.7, 1.9, 2.7, 1.0), leafBall(400, 2.3, 2.3, 2.3, 0.95)].map((g) => instanced(g, leafMat, treeSpots.length));
  const crownCount = [0, 0];
  treeSpots.forEach(([x, y, z, s], i) => {
    const ry = rand(0, 6);
    put(trunks, i, x, y, z, s, s, s, ry);
    put(bands, i, x, y, z, s, s, s, ry);
    const v = i % 2;
    put(crowns[v], crownCount[v], x + rand(-0.3, 0.3), y + (v ? 5.5 : 5.2) * s, z + rand(-0.3, 0.3), s * rand(0.9, 1.15), s * rand(0.9, 1.1), s * rand(0.9, 1.15), ry);
    crowns[v].setColorAt(crownCount[v]++, tmpColor.setHSL(rand(0.21, 0.29), rand(0.2, 0.42), rand(0.45, 0.68)));
  });
  crowns.forEach((c, v) => (c.count = crownCount[v]));

  // ----- street lights -----
  const medX = (MEDIAN[0] + MEDIAN[1]) / 2;
  const armCurve = (s) => new THREE.CatmullRomCurve3([new THREE.Vector3(0, 9.2, 0), new THREE.Vector3(s * 0.5, 9.9, 0), new THREE.Vector3(s * 1.5, 10.25, 0), new THREE.Vector3(s * 2.7, 10.3, 0)]);
  const lampGeo = mergeGeometries(
    [
      new THREE.CylinderGeometry(0.07, 0.12, 9.4, 10).translate(0, 4.7, 0),
      new THREE.CylinderGeometry(0.16, 0.2, 0.8, 10).translate(0, 0.4, 0),
      new THREE.TubeGeometry(armCurve(1), 10, 0.045, 6),
      new THREE.TubeGeometry(armCurve(-1), 10, 0.045, 6),
      new THREE.BoxGeometry(0.85, 0.09, 0.3).translate(3.05, 10.28, 0),
      new THREE.BoxGeometry(0.85, 0.09, 0.3).translate(-3.05, 10.28, 0),
    ].map((g) => g.toNonIndexed())
  );
  const lampN = Math.floor(span / 32);
  const lamps = instanced(lampGeo, new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.45, metalness: 0.65 }), lampN);
  for (let i = 0; i < lampN; i++) put(lamps, i, medX, 0.28, zh - 14 - i * 32);

  const postGeo = mergeGeometries(
    [new THREE.CylinderGeometry(0.05, 0.07, 4.6, 8).translate(0, 2.3, 0), new THREE.BoxGeometry(0.5, 0.07, 0.16).translate(0.2, 4.6, 0), new THREE.CylinderGeometry(0.1, 0.1, 0.5, 8).translate(0, 0.25, 0)].map((g) => g.toNonIndexed())
  );
  const postZ = [];
  for (let z = zh - 8; z > zl; z -= 26) postZ.push(z);
  const posts = instanced(postGeo, new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.5, metalness: 0.5 }), postZ.length * 2);
  postZ.forEach((z, i) => {
    put(posts, i * 2, FOOT_L[1] - 0.35, 0.18, z);
    put(posts, i * 2 + 1, FOOT_R[0] + 0.35, 0.18, z - 13, 1, 1, 1, Math.PI);
  });

  // ----- steelwork: canopy, direction boards, hoardings, gates, high masts -----
  const steel = new Steel();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9fa4a9, roughness: 0.5, metalness: 0.7 });
  const X0 = -ROAD_HALF - 0.35;
  const X1 = medX;

  // Umbrella canopy over the racing carriageway
  if (len > 420) {
    const [ca, cb] = canopyZone;
    const top = 9.6;
    for (let z = ca; z >= cb; z -= 12) steel.portal(z, X0, X1, top);
    for (const x of [X0, X1, (X0 + X1) / 2]) steel.truss([x, top, ca], [x, top, cb], 0.5, 0.05);
    for (let x = X0 + 2; x < X1 - 1; x += 2) steel.beam([x, top - 0.5, ca], [x, top - 0.5, cb], 0.035);
    const dome = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0.24), new THREE.Vector2(0.3, 0.19), new THREE.Vector2(0.58, 0.08), new THREE.Vector2(0.82, -0.08)], 8);
    const stick = mergeGeometries([new THREE.CylinderGeometry(0.012, 0.012, 0.78, 5).translate(0, -0.15, 0), new THREE.CylinderGeometry(0.004, 0.004, 1.2, 4).translate(0, 0.84, 0)]);
    const spots = [];
    for (let z = ca - 1; z > cb + 1; z -= 2.1) for (let x = X0 + 1.2; x < X1 - 0.8; x += 2) spots.push([x + rand(-0.25, 0.25), top - 1.75 + rand(-0.3, 0.3), z + rand(-0.3, 0.3)]);
    const domes = instanced(dome, new THREE.MeshStandardMaterial({ color: 0xf3f3f0, roughness: 0.75, side: THREE.DoubleSide, transparent: true, opacity: 0.93 }), spots.length);
    const sticks = instanced(stick, new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.6 }), spots.length, false);
    spots.forEach(([x, y, z], i) => {
      const ry = rand(0, 6), rx = rand(-0.08, 0.08), rz = rand(-0.08, 0.08);
      put(domes, i, x, y, z, 1, 1, 1, ry, rx, rz);
      put(sticks, i, x, y, z, 1, 1, 1, ry, rx, rz);
    });
  }

  const board = (w, h, map, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    group.add(m);
    const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.12), steelMat);
    backing.position.set(x - Math.sin(ry) * 0.08, y, z - Math.cos(ry) * 0.08);
    backing.rotation.y = ry;
    backing.castShadow = true;
    group.add(backing);
  };

  for (let k = 0, z = -150; z > -len + 80; z -= 290, k++) {
    if (inCanopy(z)) continue;
    steel.portal(z, X0, X1, 8.9);
    board(11.5, 2.9, gantryTex(k % GANTRY_COUNT), (X0 + X1) / 2, 7.3, z + 0.25);
  }
  for (let k = 0, z = -40; z > zl + 120; z -= rand(120, 180), k++) {
    const side = k % 2 ? 1 : -1;
    const x = side < 0 ? FOOT_L[0] - 1.2 : FOOT_R[1] + 1.2;
    steel.beam([x, 0, z - 0.5], [x, 13.5, z - 0.5], 0.55);
    board(11, 5.5, billboardTex(k % BILLBOARD_COUNT), x, 13.2, z, -side * 0.25);
  }
  const gate = (z, text) => {
    steel.portal(z, X0, X1, 8.9, 0.4);
    board(X1 - X0 - 0.6, 1.9, bannerTex(text), (X0 + X1) / 2, 7.5, z + 0.3);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_HALF * 2 - 0.5, 1.6).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: checkerTex(), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
    );
    strip.position.set(0, 0.014, z);
    strip.receiveShadow = true;
    group.add(strip);
  };
  gate(-3.2, 'START');
  gate(-len - 2.2, 'FINISH');
  for (let z = -210; z > zl; z -= 520) {
    steel.beam([medX, 0.3, z], [medX, 26, z], 0.3);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const b = ((k + 1) / 8) * Math.PI * 2;
      steel.beam([medX + Math.cos(a) * 1.3, 26, z + Math.sin(a) * 1.3], [medX + Math.cos(b) * 1.3, 26, z + Math.sin(b) * 1.3], 0.22);
    }
  }
  group.add(steel.mesh(steelMat));

  // ----- parked vehicles -----
  const carColors = ['#f1f1ee', '#f1f1ee', '#e8e8e6', '#c4c7cb', '#8b8f96', '#3a3d43', '#16171a', '#7d1a1c', '#1f3a66', '#b9b2a2', '#5b6168'];
  const parked = []; // [kind, x, z, ry]
  for (let z = zh - 5; z > zl + 10; z -= rand(5.6, 8.5)) {
    if (Math.abs(z + 3.2) < 10 || Math.abs(z + len + 2.2) < 10) continue;
    const roll = Math.random();
    if (roll < 0.34) parked.push(['car', -9.1 + rand(-0.15, 0.15), z, rand(-0.04, 0.04)]);
    else if (roll < 0.45) parked.push(['auto', -9.3 + rand(-0.1, 0.1), z, rand(-0.06, 0.06)]);
  }
  for (const side of [-1, 1])
    for (const [za, zb, x] of forecourt[side]) {
      if (Math.random() < 0.25) continue;
      for (let z = za - rand(0, 4); z > zb + 1; z -= 2.75) if (Math.random() < 0.72) parked.push(['car', x + rand(-0.2, 0.2), z, side * (Math.PI / 2) + rand(-0.05, 0.05)]);
    }

  // ----- moving traffic -----
  const moving = [];
  const lanes = [
    [-5.4, -1, 0.5],
    [5.4, -1, 0.3],
    [FAR[0] + 1.8, 1, 0.5],
    [FAR[0] + 5.4, 1, 1],
    [FAR[0] + 9, 1, 1],
    [FAR[0] + 12.6, 1, 0.6],
  ];
  for (const [x, dir, density] of lanes)
    for (let z = -330; z < 80; z += rand(22, 48) / density) {
      const auto = Math.random() < 0.22;
      moving.push({ auto, x: x + rand(-0.3, 0.3), z, dir, speed: auto ? rand(7, 10) : dir > 0 ? rand(11, 19) : rand(9, 14) });
    }

  // Parked vehicles are batched per stretch of road so far-off ones can be skipped.
  const BLOCK = 70;
  const blocks = new Map();
  for (const p of parked) {
    const key = `${p[0]}:${Math.floor(-p[2] / BLOCK)}`;
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key).push(p);
  }
  const lots = [];
  for (const [key, list] of blocks) {
    const fleet = new Fleet(key.startsWith('car') ? 'hatchback' : 'rickshaw', list.length);
    list.forEach(([, x, z, ry], i) => fleet.set(i, x, z, ry, tmpColor.set(pick(carColors))));
    fleet.freeze();
    group.add(fleet.group);
    lots.push({ fleet, z: -(Number(key.split(':')[1]) + 0.5) * BLOCK });
  }
  const cars = new Fleet('hatchback', moving.filter((m) => !m.auto).length);
  const autos = new Fleet('rickshaw', moving.filter((m) => m.auto).length);
  let ci = 0;
  let ai = 0;
  for (const m of moving) {
    m.fleet = m.auto ? autos : cars;
    m.index = m.auto ? ai++ : ci++;
    if (!m.auto) cars.set(m.index, 0, 0, 0, tmpColor.set(pick(carColors)));
  }
  group.add(cars.group, autos.group);

  const update = (dt, playerZ) => {
    for (const lot of lots) lot.fleet.group.visible = lot.z - playerZ < 110 && lot.z - playerZ > -460;
    for (const m of moving) {
      m.z += m.dir * m.speed * dt;
      const rel = m.z - playerZ;
      if (rel > 90) m.z -= 430;
      else if (rel < -340) m.z += 430;
      m.fleet.set(m.index, m.x, m.z, m.dir > 0 ? Math.PI : 0);
    }
    cars.commit();
    autos.commit();
  };
  update(0, 0);

  return { group, update };
}
