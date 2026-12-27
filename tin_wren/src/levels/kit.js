// The level maker's bench. A level is written as a short recipe; this turns it into plain data for the rules and the pictures.
import PROPS from '../data/props.js'
const r2 = v => Math.round(v * 1000) / 1000
export function catalogue(id) { const p = PROPS[id]; if (!p) throw new Error(`no prop called "${id}"`); return p }

export function level(meta, recipe) {
  const l = { x0: -6, x1: 200, fall: -7, ground: [], props: [], things: [], jewels: [], posts: [], cards: [], scatter: [], notes: [], route: [], zones: [], ...meta }; let feathers = 0, seed = 7
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const dress = (id, o) => { // a prop's shape, mirrored or resized as asked
    const c = catalogue(id), s = o.s ?? 1, f = o.flip ? -1 : 1, hit = o.hit ?? c.hit, d = c.size[2] * s
    const solid = c.solid.map(q => f > 0 ? [q[0] * s, q[1] * s, q[2] * s, q[3] * s] : [-q[2] * s, q[1] * s, -q[0] * s, q[3] * s]), top = (f > 0 ? c.top : [...c.top].reverse()).map(q => [q[0] * s * f, q[1] * s])
    const own = c.z === undefined || hit !== c.hit ? undefined : f < 0 && c.z > 0 ? -c.z : c.z, z = o.z ?? own ?? (hit === 'none' ? -d / 2 - 1.2 : hit === 'top' ? (d < 1.6 ? 0 : -d / 2 + .75) : d / 2 > 1 ? 1 - d / 2 : 0)
    return { id, hit, s, contact: o.contact ?? c.contact, flip: f < 0, ry: o.ry ?? 0, z, stand: hit === 'top' && d >= 1.6 ? Math.min(0, z + .1) : 0, solid, top, w: c.size[0] * s, h: hit === 'top' ? Math.max(...top.map(q => q[1])) : hit === 'solid' ? Math.max(...solid.map(q => q[3])) : c.size[1] * s } }
  const handle = (p, x, y) => ({ id: p.id, x, y, x0: r2(x - p.w / 2), x1: r2(x + p.w / 2), top: r2(y + p.h), w: p.w, h: p.h, z: p.z })
  const thing = (kind, o) => { const t = { kind, ...o }; l.things.push(t); return t }
  const b = {
    l, rnd,
    // a stretch of floor from x0 to x1 with its top at y. mat: a surface name, front: the surface of its front edge. ghost: seen, not solid
    ground(x0, x1, y = 0, o = {}) { l.ground.push({ x0, x1, top: y, mat: l.mat, front: l.front, ...o }); return { x: (x0 + x1) / 2, x0, x1, top: y, y, w: x1 - x0, h: 0 } },
    // a catalogue prop with its bottom centre at x, y. hit, z, ry (degrees), s (0.85 to 1.15), flip, belt, bounce, slip
    prop(id, x, y = 0, o = {}) { const p = { ...o, ...dress(id, o), x, y }; l.props.push(p); return handle(p, x, y) },
    // the same, standing on something placed before, dx from its middle
    on(h, id, dx = 0, o = {}) { return b.prop(id, h.x + dx, h.top + (o.dy ?? 0), o) },
    // scenery with no touch at any depth
    dress(id, x, y = 0, z = -3, o = {}) { return b.prop(id, x, y, { ...o, hit: 'none', z }) },
    // blurred picture cards: far, mid (behind), fore (in front). s resizes, flip mirrors
    card(id, x, o = {}) { l.cards.push({ id, x, y: o.y ?? 0, ...o }); return b },
    // small loose things strewn along the floor: kind is a name known to the renderer (shavings, crumbs, leaves, dust, screws, grass, moss, pebbles)
    strew(kind, x0, x1, y = 0, density = 1, o = {}) { l.scatter.push({ kind, x0, x1, y, density, ...o }); return b },
    // jewels
    jewel(...at) { for (const [x, y] of at) l.jewels.push([r2(x), r2(y)]); return b },
    row(x0, x1, y, n = Math.max(2, Math.round(Math.abs(x1 - x0) / 1.3) + 1)) { for (let i = 0; i < n; i++) l.jewels.push([r2(x0 + (x1 - x0) * (n > 1 ? i / (n - 1) : 0)), y]); return b },
    column(x, y0, y1, n = Math.max(2, Math.round(Math.abs(y1 - y0) / 1.3) + 1)) { for (let i = 0; i < n; i++) l.jewels.push([x, r2(y0 + (y1 - y0) * i / (n - 1))]); return b },
    arc(x0, y0, x1, y1, h, n = 5) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5; l.jewels.push([r2(x0 + (x1 - x0) * t), r2(y0 + (y1 - y0) * t + 4 * h * t * (1 - t))]) } return b },
    ring(x, y, r = 1.3, n = 8) { for (let i = 0; i < n; i++) l.jewels.push([r2(x + r * Math.cos(i / n * 6.2832)), r2(y + r * Math.sin(i / n * 6.2832))]); return b },
    feather(x, y) { return thing('feather', { x, y, n: feathers++ }) },
    // a flame that lights things round it: at x, y, z; strong 1 is a storm lantern (lanterns at night have theirs already)
    lamp(x, y, z = -1, strong = 1) { (l.lamps ??= []).push([x, y, z, strong]) },
    sparekey(x, y) { return thing('sparekey', { x, y }) },
    post(x, y = 0) { l.posts.push([x, y]); return b },
    spawn(x, y = 0) { l.spawn = [x, y]; return b },
    goal(x, y = 0, wheel = 1) { l.goal = [x, y]; l.wheel = wheel; return b },
    note(x, y, text) { l.notes.push({ x, y, text }); return b },
    // a hint of the way through, for the prover and for the camera: points in order from start to finish
    route(...pts) { l.route.push(...pts); return b },
    // from x0 to x1 the camera shows `view` units of height, looks `up` units higher; dark dims the light
    zone(x0, x1, o) { l.zones.push({ x0, x1, ...o }); return b },
    // moving things
    mover(id, o) { const p = dress(id, o); return thing('mover', { x: o.path[0][0], y: o.path[0][1], ...o, ...p }) },
    crumble(id, x, y, o = {}) { const p = dress(id, o); return thing('crumble', { ...o, ...p, x, y }) },
    seesaw(x, y, o = {}) { return thing('seesaw', { x, y, ...o }) },
    spring(x, y = 0, o = {}) { return thing('spring', { x, y, ...o }) },
    trap(x, y = 0, o = {}) { return thing('trap', { x, y, ...o }) },
    beetle(x, y = 0, a, b2, o = {}) { return thing('beetle', { x, y, a, b: b2, ...o }) },
    frog(x, y = 0, a, b2, o = {}) { return thing('frog', { x, y, a, b: b2, ...o }) },
    spider(x, y, len, o = {}) { return thing('spider', { x, y, len, ...o }) },
    moth(x, y, o = {}) { return thing('moth', { x, y, ...o }) },
    marbles(path, o = {}) { return thing('marbles', { x: path[0][0], y: path[0][1], path, ...o }) },
    drip(x, y, bottom, o = {}) { return thing('drip', { x, y, bottom, ...o }) },
    burner(x, y = 0, o = {}) { return thing('burner', { x, y, ...o }) },
    draft(x0, x1, y0, y1, o = {}) { return thing('draft', { x0, x1, y0, y1, ...o }) },
    wind(x0, x1, y0, y1, fx, o = {}) { return thing('wind', { x0, x1, y0, y1, fx, ...o }) },
    pendulum(x, y, o = {}) { return thing('pendulum', { x, y, ...o }) },
    gear(x, y, r, o = {}) { return thing('gear', { x, y, r, ...o }) },
    // clock wheels whose teeth meet. first: { x, y, size: 'l' 'm' 's' or 'p', turn }, next: { size, at: degrees seen from the wheel it meets (0 right, 90 up), from: which one (default the one before) }. Any may be { ghost: true, z: -6 }: seen, not touched
    train(first, ...next) { const T = { l: [136, 5.44, 5.52, 'gear_l'], m: [74, 2.96, 3.04, 'gear_m'], s: [36, 1.44, 1.52, 'gear_s'], p: [18, .72, .8, 'pinion'] }, D = Math.PI / 180, all = []
      const add = (o, x, y, a0, turn, size) => { const { at, from, size: _, ...rest } = o, g = thing('gear', { ...rest, x: r2(x), y: r2(y), r: T[size][2], skin: T[size][3], a0, turn, ...(first.tick && { tick: first.tick }), ...(first.ghost && { ghost: true }), ...(first.z !== undefined && { z: first.z }) }); all.push({ ...g, size, top: r2(y + T[size][2]) }); return g }
      add(first, first.x, first.y, first.a0 ?? 0, first.turn ?? .04, first.size); for (const n of next) { const p = all[n.from ?? all.length - 1], A = T[p.size], B = T[n.size], b = n.at * D, k = A[0] / B[0]; add(n, p.x + Math.cos(b) * (A[1] + B[1]), p.y + Math.sin(b) * (A[1] + B[1]), Math.PI + b + Math.PI / B[0] + (b - p.a0) * k, -p.turn * k, n.size) } return all },
    screw(id, x, y, o = {}) { return thing('screw', { id, x, y, ...o }) },
    pad(id, x, y = 0, o = {}) { return thing('pad', { id, x, y, ...o }) },
    box(skin, x, y = 0, n = 0, o = {}) { return thing('box', { skin, x, y, n, ...o }) },
    water(x0, x1, y, o = {}) { return thing('water', { x0, x1, y, ...o }) },
    chaser(skin, path, o = {}) { return thing('chaser', { skin, path, ...o }) },
    ratrun(x0, x1, y, o = {}) { return thing('ratrun', { x0, x1, y, ...o }) },
    cuckoo(x, y, o = {}) { l.boss = true; return thing('cuckoo', { x, y, ...o }) },
  }
  recipe(b); l.total = l.jewels.length + l.things.reduce((s, t) => s + (t.kind === 'box' ? t.n : 0), 0); l.feathers = feathers
  if (!l.route.length || l.route[0][0] !== l.spawn[0]) l.route.unshift(l.spawn); if (l.goal && !l.boss) { const g = l.route.at(-1); if (g[0] !== l.goal[0] || g[1] !== l.goal[1]) l.route.push(l.goal) }
  return l
}
