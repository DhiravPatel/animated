// Race cars are real glTF models (see public/media/CREDITS.md); background traffic is
// procedural and drawn as GPU instances.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tagTex } from './textures.js';

export const VEHICLES = [
  { id: 'sports', label: 'Sports GT', blurb: 'mid-engine coupé' },
  { id: 'concept', label: 'Concept', blurb: 'electric fastback' },
];

// How each model names its parts, and its real-world length in metres.
const SPEC = {
  sports: { length: 4.53, rear: 'lights_red', wheels: ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'] },
  concept: { length: 4.45, rear: 'BodyTaillights', wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'] },
};

const hdr = (hex, k = 2) => new THREE.Color(hex).multiplyScalar(k);
const share = (o) => {
  o.userData.shared = true;
  return o;
};

const M = {
  tire: share(new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.92 })),
  rim: share(new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.3, metalness: 1 })),
  dark: share(new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.7 })),
  plastic: share(new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.55, metalness: 0.1 })),
  seat: share(new THREE.MeshStandardMaterial({ color: 0x1d1d21, roughness: 0.7 })),
  tint: share(new THREE.MeshStandardMaterial({ color: 0x0d1418, roughness: 0.06, metalness: 0.9, envMapIntensity: 1.3 })),
  lamp: share(new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.15, metalness: 0.6 })),
  tail: share(new THREE.MeshStandardMaterial({ color: 0x8a0f14, roughness: 0.25, emissive: 0xff1a1a, emissiveIntensity: 0.35 })),
  // glTF cars
  carGlass: share(
    new THREE.MeshPhysicalMaterial({ color: 0x0c1216, roughness: 0.03, metalness: 0.9, transparent: true, opacity: 0.62, envMapIntensity: 1.5, depthWrite: false })
  ),
  alloy: share(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.32 })),
  paint2: share(new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.35, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.1 })),
};

export function paintMat(hex) {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    metalness: 0.85,
    roughness: 0.42,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.15,
  });
}

// ---------- race cars ----------

let LIB = null;

// Soft dark patch that grounds a car on the road, whatever the sun is doing.
let contact = null;
function contactTex() {
  if (contact) return contact;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  g.filter = 'blur(14px)';
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(30, 34, 68, 188, 22);
  g.fill();
  contact = new THREE.CanvasTexture(c);
  contact.userData.shared = true;
  return contact;
}
export function setVehicleAssets(assets) {
  LIB = assets;
}

function dress(model, type, paint) {
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const name = o.material.name || '';
    if (type === 'sports') {
      if (o.name === 'body') o.material = paint;
      else if (o.name === 'glass') o.material = M.carGlass;
      else if (o.name === 'trim' || o.name.startsWith('rim_')) o.material = M.alloy;
    } else if (name.startsWith('Paint 1')) o.material = paint;
    else if (name.startsWith('Paint 2')) o.material = M.paint2;
    else if (name === 'Glass' || o.material.transmission > 0) o.material = M.carGlass;
    // Only the shell and wheels need to be in the shadow pass; the cabin is hidden inside them.
    let outer = o.material === paint;
    for (let n = o; n && n !== model && !outer; n = n.parent) outer = /wheel|rim_|tyre|tire|^body/i.test(n.name);
    o.castShadow = outer;
    if (o.material === M.carGlass) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 3;
    }
  });
}

export function makeVehicle(type, colorHex, name, showTag) {
  const id = SPEC[type] ? type : 'sports';
  const spec = SPEC[id];
  const group = new THREE.Group();
  const body = new THREE.Group(); // pitches and rolls
  const fit = new THREE.Group(); // orients, scales and centres the model
  const model = LIB.cars[id].clone(true);
  const paint = paintMat(colorHex);
  dress(model, id, paint);
  fit.add(model);
  body.add(fit);
  group.add(body);

  // Point the nose down -Z, scale to real length, sit the tyres on the ground.
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const centre = new THREE.Vector3();
  group.updateMatrixWorld(true);
  box.setFromObject(model).getSize(size);
  if (size.x > size.z) fit.rotation.y = Math.PI / 2;
  group.updateMatrixWorld(true);
  box.setFromObject(model).getCenter(centre);
  const rear = new THREE.Box3().setFromObject(model.getObjectByName(spec.rear)).getCenter(new THREE.Vector3());
  if (rear.z < centre.z) fit.rotation.y += Math.PI;
  group.updateMatrixWorld(true);
  box.setFromObject(model).getSize(size);
  fit.scale.setScalar(spec.length / size.z);
  group.updateMatrixWorld(true);
  box.setFromObject(model).getCenter(centre);
  fit.position.set(-centre.x, -box.min.y, -centre.z);
  group.updateMatrixWorld(true);
  box.setFromObject(model).getSize(size);

  // Give each wheel a pivot at its hub, spinning about the car's X axis.
  const wheels = [];
  for (const wn of spec.wheels) {
    const node = model.getObjectByName(wn);
    if (!node) continue;
    const parent = node.parent;
    const wb = new THREE.Box3().setFromObject(node);
    const hub = wb.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    parent.add(pivot);
    pivot.position.copy(parent.worldToLocal(hub.clone()));
    pivot.updateMatrixWorld(true);
    pivot.attach(node);
    const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    wheels.push({ pivot, axis, r: (wb.max.y - wb.min.y) / 2 });
  }

  // Soft ambient shadow under the car
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x * 1.36, size.z * 1.16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: contactTex(), color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false })
  );
  ao.position.y = 0.02;
  ao.renderOrder = 2;
  group.add(ao);

  // Nitro flames
  const exhaust = [
    [-0.42, 0.34, size.z / 2 - 0.05],
    [0.42, 0.34, size.z / 2 - 0.05],
  ];
  const flames = [];
  const flameGeo = new THREE.ConeGeometry(0.055, 0.6, 12, 1, true).translate(0, 0.3, 0).rotateX(Math.PI / 2);
  for (const [x, y, z] of exhaust) {
    const f = new THREE.Mesh(
      flameGeo,
      new THREE.MeshBasicMaterial({ color: hdr('#8fb4ff', 1.6), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    f.position.set(x, y, z);
    f.visible = false;
    body.add(f);
    flames.push(f);
  }

  let tag = null;
  if (showTag && name) {
    tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(name, colorHex), transparent: true, depthWrite: false, fog: false }));
    tag.scale.set(3.4, 0.64, 1);
    tag.position.y = size.y + 0.75;
    tag.renderOrder = 4;
    group.add(tag);
  }

  return { group, body, wheels, flames, exhaust, tag, color: new THREE.Color(colorHex), prevVel: 0, pitch: 0, phase: Math.random() * 6 };
}

// ---------- background traffic ----------

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

// Skin a smooth body through cross-sections. Each station is [z, halfWidth, yBottom, yTop],
// sorted by increasing z. Sections are superellipses; `taper` narrows the top.
function loft(stations, { segs = 32, sub = 5, nTop = 2.6, nBot = 4, taper = 0 } = {}) {
  const rings = [];
  const S = stations;
  const at = (i) => S[Math.max(0, Math.min(S.length - 1, i))];
  for (let i = 0; i < S.length - 1; i++)
    for (let s = 0; s < sub; s++) {
      const t = s / sub;
      rings.push([0, 1, 2, 3].map((c) => (c === 0 ? S[i][0] + (S[i + 1][0] - S[i][0]) * t : cr(at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c], t))));
    }
  rings.push(S[S.length - 1].slice());

  const pos = [];
  for (const [z, wRaw, y0, y1] of rings) {
    const w = Math.max(0.01, wRaw);
    const cy = (y0 + y1) / 2;
    const hh = Math.max(0.005, (y1 - y0) / 2);
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const n = s >= 0 ? nTop : nBot;
      const sy = Math.sign(s) * Math.abs(s) ** (2 / n);
      const sx = Math.sign(c) * Math.abs(c) ** (2 / n);
      pos.push(w * sx * (1 - taper * Math.max(0, sy)), cy + hh * sy, z);
    }
  }
  const idx = [];
  const R = rings.length;
  for (let i = 0; i < R - 1; i++)
    for (let k = 0; k < segs; k++) {
      const a = i * segs + k;
      const b = i * segs + ((k + 1) % segs);
      const c = (i + 1) * segs + ((k + 1) % segs);
      const d = (i + 1) * segs + k;
      idx.push(a, b, c, a, c, d);
    }
  const first = rings[0];
  const last = rings[R - 1];
  const c0 = pos.length / 3;
  pos.push(0, (first[2] + first[3]) / 2, first[0]);
  pos.push(0, (last[2] + last[3]) / 2, last[0]);
  for (let k = 0; k < segs; k++) {
    idx.push(c0, (k + 1) % segs, k);
    idx.push(c0 + 1, (R - 1) * segs + k, (R - 1) * segs + ((k + 1) % segs));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
const SPHERE = new THREE.SphereGeometry(1, 10, 6);
const blob = (sx, sy, sz, mat, x, y, z) => {
  const m = mesh(SPHERE, mat, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

function tube(pts, r, mat) {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    0.25
  );
  return new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 4, r, 6, false), mat);
}

// Flatten a vehicle into one geometry per material so it can be drawn as instances.
function bake(group) {
  group.updateMatrixWorld(true);
  const byMat = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const flat = g.index ? g.toNonIndexed() : g;
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(flat);
  });
  return [...byMat].map(([material, geos]) => ({ geometry: mergeGeometries(geos), material }));
}

function wheel(root, r, w, x, z) {
  const side = Math.sign(x) || 1;
  root.add(
    mesh(new THREE.TorusGeometry(r - 0.09, 0.09, 6, 14).rotateY(Math.PI / 2), M.tire, x, r, z),
    mesh(new THREE.CylinderGeometry(r - 0.1, r - 0.1, w * 0.8, 12).rotateZ(Math.PI / 2), M.dark, x, r, z),
    mesh(new THREE.CylinderGeometry(r - 0.13, r - 0.15, 0.03, 12).rotateZ(Math.PI / 2), M.rim, x + side * w * 0.42, r, z)
  );
}

function paintable() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  m.userData.paint = true;
  return m;
}

// Compact hatchback, the commonest car on the road.
function hatchbackParts() {
  const g = new THREE.Group();
  const paint = paintable();
  g.add(
    mesh(
      loft(
        [
          [-1.9, 0.62, 0.4, 0.7],
          [-1.78, 0.8, 0.3, 0.84],
          [-1.0, 0.85, 0.26, 0.95],
          [0, 0.86, 0.26, 0.99],
          [1.2, 0.86, 0.26, 1.02],
          [1.78, 0.82, 0.3, 1.0],
          [1.92, 0.66, 0.4, 0.86],
        ],
        { segs: 20, sub: 3, nTop: 4, nBot: 6, taper: 0.06 }
      ),
      paint
    ),
    mesh(
      loft(
        [
          [-0.98, 0.62, 0.93, 1.0],
          [-0.42, 0.73, 0.93, 1.42],
          [0.9, 0.74, 0.93, 1.47],
          [1.58, 0.71, 0.93, 1.41],
          [1.84, 0.6, 0.93, 1.04],
        ],
        { segs: 18, sub: 3, nTop: 4.5, nBot: 2, taper: 0.17 }
      ),
      M.tint
    ),
    mesh(
      loft(
        [
          [-0.52, 0.6, 1.39, 1.475],
          [0.5, 0.63, 1.43, 1.5],
          [1.56, 0.6, 1.39, 1.48],
        ],
        { segs: 12, sub: 2, nTop: 4, nBot: 3 }
      ),
      paint
    ),
    box(1.5, 0.16, 0.06, M.plastic, 0, 0.44, -1.9), // lower grille
    box(1.56, 0.2, 0.3, M.plastic, 0, 0.3, 1.78), // rear bumper insert
    blob(0.2, 0.075, 0.07, M.lamp, -0.56, 0.72, -1.83),
    blob(0.2, 0.075, 0.07, M.lamp, 0.56, 0.72, -1.83),
    blob(0.13, 0.1, 0.06, M.tail, -0.64, 0.88, 1.88),
    blob(0.13, 0.1, 0.06, M.tail, 0.64, 0.88, 1.88),
    blob(0.09, 0.06, 0.05, M.plastic, -0.93, 1.02, -0.5),
    blob(0.09, 0.06, 0.05, M.plastic, 0.93, 1.02, -0.5),
    box(0.5, 0.12, 0.02, M.lamp, 0, 0.62, 1.935) // number plate
  );
  for (const [x, z] of [
    [-0.77, -1.18],
    [0.77, -1.18],
    [-0.77, 1.22],
    [0.77, 1.22],
  ])
    wheel(g, 0.31, 0.2, x, z);
  return bake(g);
}

// The Ahmedabad CNG auto-rickshaw: green body, yellow hood.
function rickshawParts() {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x1f6f3c, roughness: 0.5, metalness: 0.2 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe2b417, roughness: 0.7 });
  g.add(
    mesh(
      loft(
        [
          [-1.26, 0.2, 0.44, 0.78],
          [-1.0, 0.4, 0.34, 0.95],
          [-0.5, 0.6, 0.3, 1.0],
          [0.3, 0.64, 0.3, 1.0],
          [1.2, 0.64, 0.32, 1.0],
          [1.3, 0.6, 0.36, 0.96],
        ],
        { segs: 20, sub: 4, nTop: 4, nBot: 4 }
      ),
      green
    ),
    mesh(
      loft(
        [
          [-0.78, 0.5, 1.7, 1.8],
          [-0.4, 0.64, 1.72, 1.87],
          [1.25, 0.66, 1.72, 1.87],
          [1.36, 0.6, 1.7, 1.8],
        ],
        { segs: 16, sub: 3, nTop: 4, nBot: 4 }
      ),
      yellow
    ),
    box(1.28, 0.74, 0.05, green, 0, 1.36, 1.27),
    box(0.8, 0.3, 0.02, M.tint, 0, 1.46, 1.3),
    box(1.1, 0.3, 0.42, M.seat, 0, 1.08, 0.82),
    blob(0.1, 0.1, 0.05, M.lamp, 0, 0.82, -1.2),
    blob(0.06, 0.06, 0.03, M.tail, -0.5, 0.86, 1.31),
    blob(0.06, 0.06, 0.03, M.tail, 0.5, 0.86, 1.31)
  );
  const ws = mesh(new THREE.PlaneGeometry(0.96, 0.72), M.tint, 0, 1.36, -0.56);
  ws.rotation.x = 0.2;
  g.add(ws);
  for (const [x, za, zb] of [
    [-0.52, -0.62, -0.48],
    [0.52, -0.62, -0.48],
    [-0.62, 1.22, 1.22],
    [0.62, 1.22, 1.22],
  ])
    g.add(
      tube(
        [
          [x, 0.98, za],
          [x, 1.74, zb],
        ],
        0.025,
        M.plastic
      )
    );
  wheel(g, 0.25, 0.13, 0, -0.95);
  wheel(g, 0.25, 0.13, -0.6, 0.85);
  wheel(g, 0.25, 0.13, 0.6, 0.85);
  return bake(g);
}

// A set of identical vehicles drawn as GPU instances.
const PARTS = {};
export class Fleet {
  constructor(kind, count) {
    const parts = (PARTS[kind] ??= kind === 'rickshaw' ? rickshawParts() : hatchbackParts());
    this.group = new THREE.Group();
    this.dummy = new THREE.Object3D();
    this.meshes = parts.map(({ geometry, material }) => {
      const m = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
      m.count = count;
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      return m;
    });
    this.paint = this.meshes.find((m) => m.material.userData.paint);
  }

  set(i, x, z, ry, color) {
    const d = this.dummy;
    d.position.set(x, 0, z);
    d.rotation.set(0, ry, 0);
    d.updateMatrix();
    for (const m of this.meshes) m.setMatrixAt(i, d.matrix);
    if (color && this.paint) this.paint.setColorAt(i, color);
  }

  // For vehicles that never move: let the renderer cull the whole batch.
  freeze() {
    this.commit();
    for (const m of this.meshes) {
      m.computeBoundingSphere();
      m.frustumCulled = true;
    }
  }

  commit() {
    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}
