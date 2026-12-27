// Fetch scanned things from Poly Haven (CC0) into a cache outside the project.
// node tools/get.mjs model <id> [1k|2k]   | node tools/get.mjs texture <id> [1k|2k] | node tools/get.mjs hdri <id> [1k|2k|4k]
import fs from 'fs'; import path from 'path'
const RAW = '/tmp/tw/raw', H = { 'User-Agent': 'asset-fetch/1.0' }
async function grab(url, to) {
  if (fs.existsSync(to) && fs.statSync(to).size) return
  for (let i = 0; ; i++) try {
    const r = await fetch(url, { headers: H }); if (!r.ok) throw new Error(r.status + ' ' + url)
    const b = Buffer.from(await r.arrayBuffer()), t = to + '.' + process.pid + '.part'; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(t, b); fs.renameSync(t, to); return
  } catch (e) { if (i > 2) throw e; await new Promise(r => setTimeout(r, 800 * (i + 1))) }
}
const safe = (dir, rel) => { const p = path.resolve(dir, rel); if (!p.startsWith(dir + path.sep)) throw new Error('odd path ' + rel); return p }
const files = async id => { for (let i = 0; ; i++) try { return await (await fetch('https://api.polyhaven.com/files/' + id, { headers: H })).json() } catch (e) { if (i > 4) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))) } }
export async function model(id, res = '1k') {
  const dir = `${RAW}/models/${id}/${res}`, main = `${dir}/${id}_${res}.gltf`, done = `${dir}/.done`; if (fs.existsSync(done)) return main
  const f = (await files(id)).gltf?.[res]?.gltf; if (!f) throw new Error('no gltf for ' + id)
  await Promise.all([grab(f.url, main), ...Object.entries(f.include).map(([rel, o]) => grab(o.url, safe(dir, rel)))]); fs.writeFileSync(done, ''); return main
}
export async function texture(id, res = '1k', want = ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement']) {
  const dir = `${RAW}/textures/${id}/${res}`, out = {}; if (fs.existsSync(dir)) { const have = fs.readdirSync(dir).filter(f => !f.endsWith('.part')); for (const k of want) { const g = have.find(f => path.parse(f).name === k); if (g) out[k] = `${dir}/${g}` } if (out.Diffuse && fs.existsSync(`${dir}/.done`)) return out }
  const f = await files(id)
  await Promise.all(want.map(async k => { const o = f[k]?.[res]?.jpg ?? f[k]?.[res]?.png; if (!o) return; const p = `${dir}/${k}${path.extname(o.url)}`; await grab(o.url, p); out[k] = p })); fs.writeFileSync(`${dir}/.done`, ''); return out
}
export async function hdri(id, res = '2k') { const p = `${RAW}/hdris/${id}_${res}.hdr`; if (fs.existsSync(p) && fs.statSync(p).size) return p; const f = await files(id); await grab(f.hdri[res].hdr.url, p); return p }
if (process.argv[1]?.endsWith('get.mjs')) { const [, , kind, id, res] = process.argv; console.log(await ({ model, texture, hdri })[kind](id, res)) }
