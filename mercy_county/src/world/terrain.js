// Desert floor, sandstone mesas, asphalt and the plants that grow between them.
import { Field, lodReady } from '../core/lod.js'
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { G, V, seeded, smooth, lerp } from '../core/g.js'
import { patch, U } from '../core/render.js'
import { texture, model } from '../core/assets.js'
import { SIZE, CELL, N, HALF, H, NEAR, height, natural, normal, roadDist, roads, noise, fbm, PLACES } from './map.js'

const TERRAIN = (T) => (s) => {
  Object.assign(s.uniforms, T)
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float road; varying float vRoad; varying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = road; vW = (modelMatrix * vec4(position, 1.)).xyz; vWN = normal;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    uniform sampler2D sandD, sandN, rockD, rockN, cliffD, cliffN, grassD, dirtD; varying float vRoad; varying vec3 vW; varying vec3 vWN;
    float th(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 43758.5); } float tn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y); }
    vec3 two(sampler2D t, vec2 p, float k){ vec2 q = mat2(.8,-.6,.6,.8) * p * .37 + 3.7; return mix(texture2D(t, p).rgb, texture2D(t, q).rgb, k); }`)
    .replace('#include <map_fragment>', `
    vec3 wn = normalize(vWN); float slope = 1. - wn.y, n1 = tn(vW.xz * .021), n2 = tn(vW.xz * .11 + 9.), n3 = tn(vW.xz * .0045 + 3.); float far = smoothstep(30., 260., length(vViewPosition));
    float mixK = clamp(n2 * 1.4 - .2, 0., 1.);
    vec3 sand = two(sandD, vW.xz * .22, mixK) * vec3(1.02,.93,.82), rock = two(rockD, vW.xz * .2, mixK) * vec3(1.06,.96,.86), grass = two(grassD, vW.xz * .28, mixK) * vec3(1.12,1.,.78), dirt = two(dirtD, vW.xz * .25, mixK);
    sand = mix(sand, two(sandD, vW.xz * .021, .5) * vec3(1.05,.93,.8), far * .6);
    float wr = smoothstep(.42, .66, n1 + (n2 - .5) * .35 + slope * 1.6), wg = smoothstep(.5, .72, n3 * .75 + n2 * .35) * (1. - smoothstep(.06, .2, slope));
    vec3 col = mix(sand, rock, wr); col = mix(col, grass, wg * .75);
    vec3 an = pow(abs(wn), vec3(5.)); an /= an.x + an.y + an.z; float bend = (tn(vW.xz * .02) - .5) * 5.; vec2 cx = vec2(vW.z, vW.y + bend) * .045, cz = vec2(vW.x, vW.y + bend) * .045;
    vec3 cl = texture2D(cliffD, cx).rgb * an.x + texture2D(cliffD, cz).rgb * an.z + rock * an.y;
    cl = mix(cl, (texture2D(cliffD, cx * 4.3).rgb * an.x + texture2D(cliffD, cz * 4.3).rgb * an.z + rock * an.y), .45 * (1. - far * .7));
    float str = tn(vec2(vW.y * .16 + bend * .15, 4.)) * .6 + tn(vec2(vW.y * .55 + bend * .4, 9.)) * .4; cl *= mix(vec3(.66,.5,.42), vec3(1.42,1.08,.84), str);
    float wc = smoothstep(.13, .3, slope + (n2 - .5) * .1); col = mix(col, cl, wc);
    float wd = (1. - smoothstep(.5, 5.5, vRoad + (n2 - .5) * 3.)); col = mix(col, dirt * vec3(.93,.84,.74), wd * .85 * (1. - wc));
    col *= mix(.78, 1.2, n3) * mix(.88, 1.1, n1); diffuseColor.rgb = col;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.96, .84, wc);')
    .replace('#include <normal_fragment_maps>', `{ vec3 a = mix(texture2D(sandN, vW.xz * .22).xyz, texture2D(rockN, vW.xz * .2).xyz, wr) * 2. - 1.; vec3 b = (texture2D(cliffN, cx * 4.3).xyz * an.x + texture2D(cliffN, cz * 4.3).xyz * an.z + texture2D(rockN, vW.xz * .2).xyz * an.y) * 2. - 1.;
      vec3 c2 = (texture2D(cliffN, cx).xyz * an.x + texture2D(cliffN, cz).xyz * an.z) * 2. - 1.; float nf = 1. - far * .8; vec3 g = mix(vec3(a.x, 0., -a.y) * .9 * nf, vec3(0.), wc); vec3 side = normalize(vec3(wn.z, 0., -wn.x) + 1e-4); g += wc * (side * (b.x * nf + c2.x) + vec3(0., b.y * nf + c2.y, 0.)) * .9; normal = normalize((viewMatrix * vec4(normalize(wn + g), 0.)).xyz); }`)
}

export async function buildTerrain() {
  const t = {}; await Promise.all(Object.entries({ sandD: 'sandy_gravel_02_d', sandN: 'sandy_gravel_02_n', rockD: 'dry_ground_rocks_d', rockN: 'dry_ground_rocks_n', cliffD: 'cliff_side_d', cliffN: 'cliff_side_n', grassD: 'withered_grass_d', dirtD: 'gravel_road_d', dirtN: 'gravel_road_n', roadD: 'asphalt_02_d', roadN: 'asphalt_02_n', concD: 'concrete_floor_worn_001_d', concN: 'concrete_floor_worn_001_n' }).map(async ([k, f]) => (t[k] = { value: await texture(`t/${f}.webp`, k.endsWith('D')) })))
  G.tex = t
  const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff }), TERRAIN(t)); mat.userData.key = 'terrain'
  // chunks with two levels of detail and skirts that hide the seams
  const C = 40, per = (N - 1) / C, nr = V(), chunks = []
  const geo = (ci, cj, st) => { const n = C / st + 1, P = [], Nn = [], R = [], I = []; const push = (i, j, dy) => { const x = i * CELL - HALF, z = j * CELL - HALF, o = j * N + i; P.push(x, H[o] - dy, z); normal(x, z, nr); Nn.push(nr.x, nr.y, nr.z); R.push(NEAR[o]) }
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) push(ci * C + a * st, cj * C + b * st, 0)
    for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) { const o = b * n + a; I.push(o, o + n, o + 1, o + 1, o + n, o + n + 1) }
    const skirt = (list, f) => { const s0 = P.length / 3; list.forEach(([a, b]) => push(ci * C + a * st, cj * C + b * st, 6)); for (let k = 0; k < list.length - 1; k++) { const p = list[k][1] * n + list[k][0], q = list[k + 1][1] * n + list[k + 1][0]; f ? I.push(p, q, s0 + k, q, s0 + k + 1, s0 + k) : I.push(p, s0 + k, q, q, s0 + k, s0 + k + 1) } }
    const r = [...Array(n).keys()]; skirt(r.map((k) => [k, 0]), true); skirt(r.map((k) => [k, n - 1]), false); skirt(r.map((k) => [0, k]), false); skirt(r.map((k) => [n - 1, k]), true)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('road', new THREE.Float32BufferAttribute(R, 1)); g.setIndex(I); return g }
  for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) { const l = new THREE.LOD(); const a = new THREE.Mesh(geo(i, j, 1), mat), b = new THREE.Mesh(geo(i, j, 4), mat); for (const m of [a, b]) { m.receiveShadow = true; m.castShadow = m === a } const c = a.geometry; c.computeBoundingSphere(); const o = c.boundingSphere.center.clone(); for (const g of [a.geometry, b.geometry]) g.translate(-o.x, -o.y, -o.z); l.position.copy(o); l.addLevel(a, 0); l.addLevel(b, 520); G.scene.add(l); chunks.push(l); l.updateMatrixWorld(); l.matrixAutoUpdate = false }
  // everything outside the playable square: coarse ground and far mesas out to the horizon
  { const S = 9600, n = 193, g = new THREE.PlaneGeometry(S, S, n - 1, n - 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x), Math.abs(z)); if (e < HALF - 60) { p.setY(i, -80); continue } let h = natural(Math.max(-1330, Math.min(1330, x)), Math.max(-1330, Math.min(1330, z))) * smooth(2300, 1280, e); const m = fbm(x * .0011 + 3, z * .0011 + 8, 4); h += smooth(.5, .6, m) * 150 * smooth(1500, 2100, e) + smooth(.6, .68, m) * 110 + fbm(x * .004, z * .004, 3) * 60 - 34; p.setY(i, e < HALF + 90 ? Math.min(h, natural(x, z) - 8) : h) } g.computeVertexNormals(); g.setAttribute('road', new THREE.BufferAttribute(new Float32Array(p.count).fill(99), 1)); const m = new THREE.Mesh(g, mat); G.scene.add(m) }
  // physics: one height field for the whole county
  const hf = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hf[i * N + j] = H[j * N + i]
  const col = G.world.createCollider(RAPIER.ColliderDesc.heightfield(N - 1, N - 1, hf, { x: SIZE, y: 1, z: SIZE }).setFriction(1).setCollisionGroups(0x0001ffff)); G.surface = new Map([[col.handle, 'dirt']])
  buildRoads(t); await plants()
}
function buildRoads(t) {
  const shader = (pave) => (s) => {
    s.uniforms.dD = t.dirtD
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 rd; varying vec4 vR; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = rd; vW = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vR; varying vec3 vW; uniform sampler2D dD; float th(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 43758.5); } float tn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <map_fragment>', `vec2 q = vW.xz * .16; float n = tn(vW.xz * .5), n2 = tn(vW.xz * 3.1), n3 = tn(vW.xz * .06); vec3 c = mix(texture2D(map, q).rgb, texture2D(map, q * .41 + .3).rgb, .4); float e = vR.w - abs(vR.x); float edge = smoothstep(-.05, .55, e + (n - .5) * .9 + (n2 - .5) * .35); float paint = 0.;
      ${pave ? `c *= mix(.62, .98, n3) * vec3(1.02,.99,.95); c = mix(c, c * .62, smoothstep(.4, .0, abs(abs(vR.x) - vR.w * .46) - .2) * .4);
      float seam = smoothstep(.05, .0, abs(fract(vR.y / 14.) - .5) * 14. - .02) * step(.35, tn(vec2(floor(vR.y / 14.), 1.))); c *= 1. - seam * .5;
      float wear = smoothstep(.2, .62, n2 * .6 + n * .55); float mid = abs(abs(vR.x) - .13); float yl = smoothstep(.07, .05, mid) * step(vR.z, .5); float dash = smoothstep(.07,.05, abs(vR.x)) * step(fract(vR.y / 12.), .3) * step(.5, vR.z) * step(vR.z, 1.5); float wl = smoothstep(.07,.05, abs(abs(vR.x) - vR.w + .45)) * step(vR.z, 1.5);
      c = mix(c, vec3(.62,.41,.09), (yl + dash) * wear * .85); c = mix(c, vec3(.62,.6,.55), wl * wear * .7);
      c = mix(texture2D(dD, vW.xz * .25).rgb * vec3(.93,.84,.74), c, smoothstep(.15,.8, e + (n - .5) * 1.1 + (n2 - .5) * .5 + .25) * (1. - smoothstep(.62,.8,n3) * .25));` : `c *= mix(.8, 1.1, n3) * vec3(.95,.86,.76); c *= 1. - .22 * smoothstep(.55, .0, abs(abs(vR.x) - .85));`}
      diffuseColor.rgb = c; diffuseColor.a = edge;`)
  }
  for (const pave of [1, 0]) {
    const m = patch(new THREE.MeshStandardMaterial({ map: pave ? t.roadD.value : t.dirtD.value, normalMap: pave ? t.roadN.value : t.dirtN.value, normalScale: new THREE.Vector2(.7, .7), roughness: pave ? .82 : .95, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, depthWrite: false }), shader(pave)); m.userData.key = 'road' + pave
    for (const r of Object.values(roads)) { if (r.pave !== pave) continue; const cols = [-1.12, -.66, -.22, .22, .66, 1.12], step = 60
      for (let a = 0; a < r.pts.length - 1; a += step) { const P = [], R = [], Uv = [], I = [], seg = r.pts.slice(a, a + step + 1); seg.forEach((p, k) => { for (const c of cols) { const x = p.x + -p.dz * c * r.w, z = p.z + p.dx * c * r.w; P.push(x, height(x, z) + (pave ? .055 : .045), z); const town = Math.hypot(p.x, p.z); R.push(c * r.w, p.s, town < 11 ? 2 : r.name === 'hwy' ? 0 : 1, r.w); Uv.push(x * .16, z * .16) } if (k) { const o = (k - 1) * 6; for (let q = 0; q < 5; q++) I.push(o + q, o + q + 1, o + q + 6, o + q + 1, o + q + 7, o + q + 6) } })
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('rd', new THREE.Float32BufferAttribute(R, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setIndex(I); g.computeVertexNormals(); const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.renderOrder = r.name === 'hwy' ? -4 : -5; G.scene.add(me) } }
  }
}
// ---- plants: cut-out cards rendered from full plant scans, kept in a moving patch around the camera
const card = (cols, rows, c, r, w, h) => { const g = []; for (const a of [0, Math.PI / 2 + .3]) { const p = new THREE.PlaneGeometry(w, h).translate(0, h / 2 - .06, 0).rotateY(a), u = p.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (c + u.getX(i)) / cols, 1 - (r + 1 - u.getY(i)) / rows); g.push(p) } const P = [], N2 = [], Q = [], I = []; g.forEach((p, k) => { P.push(...p.attributes.position.array); Q.push(...p.attributes.uv.array); for (let i = 0; i < 4; i++) N2.push(0, 1, 0); I.push(...[0, 2, 1, 2, 3, 1].map((i) => i + k * 4)) }); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); o.setIndex(I); return o }
const sway = (amp) => (s) => { const bush = amp < .05; s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : -\s?1\.0/, '1.0')).replace('#include <alphatest_fragment>', 'float pb = fract(vMapUv.y * 2.), pn = fract(sin(floor(vMapUv.x * 230.) * 12.9898) * 43758.5); diffuseColor.a *= smoothstep(pn * ' + (bush ? '.05' : '.23') + ', pn * ' + (bush ? '.05' : '.23') + ' + .05, pb);' + (bush ? ' diffuseColor.rgb = pow(diffuseColor.rgb, vec3(.7));' : '') + '\ndiffuseColor.a *= 1.0 + 0.35 * max(0.0, log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 2048.0));\n#include <alphatest_fragment>'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ vec3 ip = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz; float k = max(position.y, 0.) * ${amp.toFixed(3)}; transformed.x += k * (sin(uTime * 1.7 + ip.x * .3) + .5 * sin(uTime * 4.1 + ip.z)); transformed.z += k * .6 * cos(uTime * 1.3 + ip.z * .4); }`) }
async function plants() {
  const [grass, scrub] = await Promise.all([texture('t/grass.webp', true, false), texture('t/scrub.webp', true, false)])
  const mk = (map, tint, amp) => { const m = patch(new THREE.MeshStandardMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, color: tint, roughness: 1, envMapIntensity: .9 }), sway(amp)); m.userData.key = 'plant' + amp; return m }
  const gm = mk(grass, 0xe6d3a2, .07), sm = mk(scrub, 0xd9d2ac, .03); sm.color.setRGB(1.9, 1.7, 1.2); const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: scrub, alphaTest: .42 })
  const R = [], dummy = new THREE.Object3D()
  const patchOf = (geoms, mt, count, range, cell, shadow, ok, sc, sink = 0) => { const per = Math.ceil(count / geoms.length), L = geoms.map((g) => { const m = new THREE.InstancedMesh(g, mt, per); m.frustumCulled = false; m.receiveShadow = false; m.castShadow = shadow; if (shadow) m.customDepthMaterial = dm; m.count = 0; G.scene.add(m); return m }); R.push({ L, per, range, cell, ok, sc, sink, cx: 1e9, cz: 0 }) }
  const wild = (x, z) => { const d = roadDist(x, z); if (d < 2.2) return 0; for (const p of Object.values(PLACES)) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r * .8) ** 2) return p === PLACES.town ? .05 : .22; return 1 }
  patchOf([0, 1, 2, 3].map((k) => card(2, 2, k & 1, k >> 1, 1.25, .625)), gm, 9000, 62, 1.35, false, (x, z, r) => r < wild(x, z) * smooth(.36, .62, fbm(x * .03, z * .03, 3)) * .95 + .03 * wild(x, z), [.55, 1.35])
  patchOf([0, 1, 2, 3].map((k) => card(4, 2, k, 1, 1.9, 1.25)), sm, 3600, 240, 7.5, true, (x, z, r) => r < wild(x, z) * (.16 + .6 * smooth(.4, .6, fbm(x * .012 + 7, z * .012, 3))), [.6, 1.5])
  patchOf([0, 1, 2, 3].map((k) => card(4, 2, k, 0, 2.7, 1.8)), sm, 700, 260, 17, true, (x, z, r) => r < wild(x, z) * .3, [.6, 1.25])
  const nr = V(), h1 = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + k * 1442695; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
  G.updatePlants = (force) => { const c = G.camera.position; for (const p of R) { const step = p.range * .16; if (!force && Math.abs(c.x - p.cx) < step && Math.abs(c.z - p.cz) < step) continue; p.cx = c.x; p.cz = c.z; const n = p.L.map(() => 0), k = Math.ceil(p.range / p.cell), ci = Math.round(c.x / p.cell), cj = Math.round(c.z / p.cell)
      for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { if (i * i + j * j > k * k) continue; const I = ci + i, J = cj + j, x = (I + h1(I, J, 1) - .5) * p.cell, z = (J + h1(I, J, 2) - .5) * p.cell; if (!p.ok(x, z, h1(I, J, 3))) continue; normal(x, z, nr); if (nr.y < .84) continue; const t = (h1(I, J, 4) * p.L.length) | 0; if (n[t] >= p.per) continue; dummy.position.set(x, height(x, z) - .03, z); dummy.rotation.set(0, h1(I, J, 5) * 6.3, 0); dummy.scale.setScalar(lerp(p.sc[0], p.sc[1], h1(I, J, 6))); dummy.updateMatrix(); p.L[t].setMatrixAt(n[t]++, dummy.matrix) }
      p.L.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true }); return } }
  // cacti, scanned boulders and dead wood, scattered once and grouped in blocks so far ones are skipped
  await lodReady; const F = [], rand = seeded(77), kinds = [['b/saguaro', 330, [.75, 1.5], .1, .55, 1], ['p/namaqualand_boulder_02', 170, [.8, 2.4], .15, 0, 1], ['p/namaqualand_boulder_04', 130, [.5, 2.1], .35, 0, 1], ['p/rock_face_01', 70, [1, 2.6], .7, 0, 1], ['p/dead_tree_trunk', 60, [.9, 1.5], .05, 0, 0], ['p/quiver_tree_01', 110, [1.1, 2.1], .1, .22, 1]]
  for (const [name, count, sc, sink, rad, solid] of kinds) { const src = await model(name), B = {}; if (/rock|boulder/.test(name)) src.traverse((o) => o.isMesh && o.material.color.setRGB(2.5, 1.95, 1.45))
    for (let i = 0, tries = 0; i < count && tries < count * 20; tries++) { const x = (rand() - .5) * 2300, z = (rand() - .5) * 2300; if (roadDist(x, z) < 7 || wild(x, z) < 1) continue; normal(x, z, nr); if (nr.y < (name.includes('rock') || name.includes('boulder') ? .72 : .93)) continue; const s = lerp(sc[0], sc[1], rand()), y = height(x, z) - sink * s, ry = rand() * 6.28, key = Math.floor(x / 400) + ',' + Math.floor(z / 400); (B[key] ??= []).push([x, y, z, ry, s]); i++
      if (solid) { const d = rad ? RAPIER.ColliderDesc.cylinder(2 * s, rad * s * .5).setTranslation(x, y + 2 * s, z) : RAPIER.ColliderDesc.ball(name.includes('rock') ? 1.7 * s : name.includes('02') ? .55 * s : .95 * s).setTranslation(x, y + (name.includes('02') ? .35 : .75) * s, z); G.world.createCollider(d.setCollisionGroups(0x0001ffff)) } }
    F.push(new Field(src, Object.values(B).flat())) }
  G.updateFields = (f) => F.forEach((q) => q.update(f))
}
