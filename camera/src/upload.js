// Pictures on their way to the graphics card. They go up a strip at a time, so scrolling never has to wait for them.
import * as THREE from 'three'

const frame = () => new Promise(r => document.hidden ? setTimeout(r, 16) : requestAnimationFrame(() => r()))
export function pacer(hurry = () => false) { // one step per frame; when someone is already waiting, as many as fit in a frame
  let t = 0; return async () => { if (hurry() && performance.now() - t < 9) return; await frame(); t = performance.now() }
}
let crew = null, n = 0; const jobs = new Map()
function unpack(u, map) {
  if (!crew) { crew = new Worker(new URL('./pictures.worker.js', import.meta.url), { type: 'module' }); crew.onmessage = ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); data.error ? j.no(new Error(data.error)) : j.yes(data) }; crew.onerror = e => { for (const j of jobs.values()) j.no(e); jobs.clear() } }
  return new Promise((yes, no) => { jobs.set(++n, { yes, no }); crew.postMessage({ id: n, u: new URL(u, document.baseURI).href, map }) })
}

function empty(gl, w, h, { srgb = true, mips = true, anisotropy = 4, wrap = THREE.ClampToEdgeWrapping }) {
  const t = new THREE.DataTexture(null, w, h); t.source.dataReady = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  t.generateMipmaps = mips; t.anisotropy = mips ? anisotropy : 1; t.needsUpdate = true; gl.initTexture(t); t.generateMipmaps = false; return t
}
const at = new THREE.Vector2(), put = (gl, t, b, y, last) => { const s = new THREE.Texture(b); s.flipY = false; s.colorSpace = t.colorSpace; t.generateMipmaps = last; gl.copyTextureToTexture(s, t, null, at.set(0, y)); s.dispose(); b.close() }

export async function texture(gl, u, o = {}) {
  const p = await unpack(u, o.map), t = empty(gl, p.w, p.h, o), pace = o.pace ?? frame; t.userData.map = p.small
  for (let i = 0; i < p.parts.length; i++) { await pace(); put(gl, t, p.parts[i], i * p.rows, i === p.parts.length - 1 && o.mips !== false) }
  return t
}
export async function strips(gl, im, o) { // the same for a picture that is already unpacked
  const { width: w, height: h } = im, t = empty(gl, w, h, o), rows = Math.max(16, Math.ceil(5e5 / w / 4) * 4)
  for (let y = 0; y < h; y += rows) { const b = await createImageBitmap(im, 0, y, w, Math.min(rows, h - y), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); await o.pace(); put(gl, t, b, y, y + rows >= h && o.mips !== false) }
  return t
}
