// Pictures of props as the game will light and frame them.
//   node tools/look.mjs out.jpg <prop id> [...]              several catalogue props side by side, with the walkable outline (green) and solid boxes (red)
//   node tools/look.mjs out.jpg --file some.glb [...]        a file from four sides
//   options: --env <hdri file>  --clean (no outlines)  --w 1600 --h 900  --view 13 (units of height shown)
import http from 'http'; import fs from 'fs'; import path from 'path'
import { chromium } from 'playwright-core'
import { hdri } from './get.mjs'
const ROOT = path.resolve(import.meta.dirname, '..'), A = process.argv.slice(2), out = path.resolve(A.shift()), o = { w: 1600, h: 900 }, ids = [], fl = []
while (A.length) { const a = A.shift(); if (a === '--file') { while (A.length && !A[0].startsWith('--')) fl.push(path.resolve(A.shift())) } else if (a === '--clean') o.clean = 1; else if (a.startsWith('--')) o[a.slice(2)] = A.shift(); else ids.push(a) }
const env = o.env ? path.resolve(o.env) : await hdri('artist_workshop', '1k')
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.glb': 'model/gltf-binary', '.webp': 'image/webp' }
const page = `<!doctype html><style>*{margin:0}body{background:#cfcac2}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
const q = ${JSON.stringify({ ids, fl, clean: !!o.clean, view: +(o.view ?? 0) })}
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.25; r.shadowMap.enabled = true; document.body.append(r.domElement)
const s = new THREE.Scene(); s.background = new THREE.Color('#b9b2a8'); const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromEquirectangular(await new HDRLoader().loadAsync('/abs${env}')).texture; s.environmentIntensity = .8
const sun = new THREE.DirectionalLight('#fff0dc', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); s.add(sun, sun.target)
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), D = Math.PI / 180, items = []
let cat = {}; try { cat = (await import('/src/data/props.js')).default } catch {}
for (const id of q.ids) { const c = cat[id]; if (!c) { console.log('no prop ' + id); continue } const g = (await L.loadAsync('/public/a/p/' + c.file + '.glb')).scene, h = new THREE.Group(), k = new THREE.Group(); if (c.part) for (const n of [...g.children]) if (n.name !== c.part) g.remove(n); h.rotation.set(...c.rot.map(d => d * D)); h.add(g); h.position.set(...c.off); k.add(h); items.push({ k, w: c.size[0], h: c.size[1], d: c.size[2], c }) }
for (const f of q.fl) for (const y of [0, 90, 180, -35]) { const g = (await L.loadAsync('/abs' + f)).scene, k = new THREE.Group(), b0 = new THREE.Box3().setFromObject(g), c = b0.getCenter(new THREE.Vector3()), h = new THREE.Group(); g.position.sub(new THREE.Vector3(c.x, b0.min.y, c.z)); h.add(g); h.rotation.y = y * D; k.add(h); const b = new THREE.Box3().setFromObject(k).getSize(new THREE.Vector3()); items.push({ k, w: b.x, h: b.y, d: b.z }) }
let x = 0, H = 0; const gap = .9; for (const i of items) { i.k.position.x = x + i.w / 2; x += i.w + gap; H = Math.max(H, i.h); s.add(i.k); i.k.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true }) }
const W = x - gap, floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8d8478', roughness: .8 })); floor.receiveShadow = true; s.add(floor)
if (!q.clean) for (const i of items) if (i.c) { const m = new THREE.LineBasicMaterial({ color: '#00ff66', depthTest: false }), l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(i.c.top.map(p => new THREE.Vector3(p[0], p[1], 0))), m); l.renderOrder = 9; i.k.add(l)
  if (i.c.hit === 'solid') for (const b of i.c.solid) { const e = new THREE.Line(new THREE.BufferGeometry().setFromPoints([[0, 1], [2, 1], [2, 3], [0, 3], [0, 1]].map(p => new THREE.Vector3(b[p[0]], b[p[1]], 0))), new THREE.LineBasicMaterial({ color: '#ff2a2a', depthTest: false })); e.renderOrder = 8; i.k.add(e) } }
const a = innerWidth / innerHeight, view = q.view || Math.max(H * 1.25 + .6, (W + 1.5) / a), cam = new THREE.PerspectiveCamera(28, a, .1, 500), dist = view / 2 / Math.tan(14 * D); cam.position.set(W / 2, view * .42 + Math.sin(8 * D) * dist, Math.cos(8 * D) * dist); cam.lookAt(W / 2, view * .42, 0)
sun.position.set(W / 2 - W * .4 - 8, view + 14, view * .5 + 10); sun.target.position.set(W / 2, 0, 0); const S = sun.shadow.camera; S.left = S.bottom = -Math.max(W, H) * .8; S.right = S.top = Math.max(W, H) * .8; S.far = 400; S.updateProjectionMatrix(); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03
r.render(s, cam); r.render(s, cam); document.title = 'ready'
</script>`
const srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(page); const f = u.startsWith('/abs/') ? u.slice(4) : path.join(ROOT, u); if (!(f.startsWith(ROOT) || f.startsWith('/tmp/tw/') || f.startsWith('/private/tmp/tw/')) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }).listen(0, '127.0.0.1')
await new Promise(r => srv.once('listening', r))
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
try { const p = await b.newPage({ viewport: { width: +o.w, height: +o.h } }); p.on('pageerror', e => console.log('page error', e.message)); p.on('console', m => ['error', 'log'].includes(m.type()) && console.log(m.text())); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 45000 }); await p.screenshot({ path: out, type: 'jpeg', quality: 88 }); console.log('wrote', out) } finally { await b.close(); srv.close() }
