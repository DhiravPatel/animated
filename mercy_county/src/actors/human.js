// People: motion-capture playback, blended walking and running, aiming arms, faces and ragdolls.
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { mergeGeometries, deinterleaveGeometry } from 'three/addons/utils/BufferGeometryUtils.js'
import * as SK from 'three/addons/utils/SkeletonUtils.js'
import { setLod } from '../core/lod.js'
import { G, V, clamp, lerp, damp, dampAngle, rnd, wrap, smooth } from '../core/g.js'
import { model, json, buffer } from '../core/assets.js'

let A = null, Abin = null
export async function loadAnims() { const [j, b] = await Promise.all([json('anim.json'), buffer('anim.bin')]); A = j; Abin = new Int16Array(b) }
const clips = {}
export function clip(name) {
  if (clips[name]) return clips[name]; const a = A[name]; if (!a) throw new Error('no clip ' + name)
  const t = new Float32Array(a.n); for (let i = 0; i < a.n; i++) t[i] = (i * a.d) / (a.n - 1)
  const tr = []; let o = a.o; for (const b of a.b) { const q = new Float32Array(a.n * 4); for (let i = 0; i < q.length; i++) q[i] = Abin[o++] / 32767; for (let i = 0; i < a.n; i++) { const k = i * 4, l = Math.hypot(q[k], q[k + 1], q[k + 2], q[k + 3]); for (let j = 0; j < 4; j++) q[k + j] /= l } tr.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', t, q)) }
  const p = new Float32Array(a.pos.length); for (let i = 0; i < a.n; i++) { const f = i / (a.n - 1); p[i * 3] = a.pos[i * 3] - a.pos[0] - f * (a.pos[(a.n - 1) * 3] - a.pos[0]); p[i * 3 + 1] = a.pos[i * 3 + 1]; p[i * 3 + 2] = a.pos[i * 3 + 2] - a.pos[2] - f * (a.pos[a.n * 3 - 1] - a.pos[2]) }
  tr.push(new THREE.VectorKeyframeTrack('Bip01.position', t, p)); return (clips[name] = new THREE.AnimationClip(name, a.d, tr))
}
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), UP = V(0, 1, 0)
const wp = (b, o) => o.setFromMatrixPosition(b.matrixWorld)
const wq = (b, o) => b.getWorldQuaternion(o)
function setWQ(b, q) { wq(b.parent, q3).invert(); b.quaternion.copy(q3.multiply(q)); b.updateMatrixWorld(true) }
function turn(b, from, to) { q1.setFromUnitVectors(from, to); wq(b, q2); setWQ(b, q1.multiply(q2)) }
function spin(b, axis, a) { q1.setFromAxisAngle(axis, a); wq(b, q2); setWQ(b, q1.multiply(q2)) }
function basis(f, t, q) { const x = v4.copy(f).normalize(), z = v5.crossVectors(x, t).normalize(), y = new THREE.Vector3().crossVectors(z, x); return q.setFromRotationMatrix(m1.makeBasis(x, y, z)) }

export const CAST = { wade: 'Male_Adult_07', june: 'Female_Adult_07', dale: 'Male_Adult_05', crane: 'Business_Male_04', sheriff: 'Security_Male_01' }
export const THUGS = ['Male_Adult_20', 'Male_Adult_11', 'Delivery_Male_01', 'Male_Adult_09'], COPS = ['Police_Male_01', 'Police_Male_07'], FOLK = ['Male_Adult_08', 'Male_Adult_12', 'Male_Adult_14', 'Business_Male_07', 'Wood_Male_01', 'Male_Adult_18', 'Male_Adult_04', 'Female_Adult_01', 'Female_Adult_08', 'Female_Adult_13', 'Female_Adult_04']
const LOCO = { m: { walk: ['walk_neutral_01', 1.01], jog: ['run_slow_01', 2.4], run: ['run_fast_01', 5.6] }, f: { walk: ['walk_neutral_01', 1.21], jog: ['run_slow_01', 2.27], run: ['run_neutral_01', 3.6] } }

// the scans arrive in many pieces; join those that share a material and a skeleton
function slim(src) { if (src.userData.slim) return; src.userData.slim = 1; const by = {}; src.traverse((o) => { if (o.isSkinnedMesh) (by[o.material.uuid + o.skeleton.uuid + o.parent.uuid] ??= []).push(o) }); for (const L of Object.values(by)) { if (L.length < 2) continue; const G2 = L.map((o) => { const g = o.geometry.clone(); if (g.attributes.position.isInterleavedBufferAttribute) deinterleaveGeometry(g); g.morphAttributes = {}; return g }), keys = Object.keys(G2[0].attributes).filter((k) => G2.every((g) => g.attributes[k])); for (const g of G2) for (const k of Object.keys(g.attributes)) if (!keys.includes(k)) g.deleteAttribute(k); const g = mergeGeometries(G2); if (!g) continue; L[0].geometry = g; L.slice(1).forEach((o) => o.removeFromParent()) } }
export class Human {
  static async make(name, o = {}) { const src = await model('h/' + name); slim(src); return new Human(name, src, o) }
  constructor(name, src, o) {
    this.name = name; this.sex = name.startsWith('Female') ? 'f' : 'm'; this.root = new THREE.Group(); const m = SK.clone(src); m.scale.setScalar(.01); this.root.add(m); this.b = {}; this.skins = []
    m.traverse((k) => { if (k.isBone || k.name.startsWith('Bip01')) this.b[k.name.replace('Bip01_', '').replace('Bip01', 'Hip')] = k; if (k.isSkinnedMesh) { k.frustumCulled = false; k.castShadow = k.receiveShadow = true; this.skins.push(k) } }); this.model = m
    this.root.updateMatrixWorld(true); this.hipY = this.b.Hip.position.y / 89.8; this.rest = {}
    for (const s of ['R', 'L']) { const h = this.b[s + '_Hand'], f = wp(this.b[s + '_Finger2'], V()).sub(wp(h, v1)).normalize(), t = wp(this.b[s + '_Finger0'], V()).sub(v1); t.addScaledVector(f, -t.dot(f)).normalize(); const inv = wq(h, new THREE.Quaternion()).invert(); const palm = V().crossVectors(f, t).multiplyScalar(s === 'R' ? 1 : -1); this.rest[s] = { f: f.clone().applyQuaternion(inv), t: t.clone().applyQuaternion(inv), p: palm.applyQuaternion(inv) }
      this.rest[s].q = basis(this.rest[s].f, this.rest[s].t, new THREE.Quaternion()).invert()
      // how each finger bends, measured from the open bind pose
      this.rest[s].fing = []; for (const n in this.b) if (n.startsWith(s + '_Finger')) { const b = this.b[n], thumb = n[8] === '0'; const ax = t.clone().multiplyScalar(s === 'R' ? 1 : -1); if (thumb) ax.copy(f).multiplyScalar(s === 'R' ? -1 : 1); ax.applyQuaternion(wq(b.parent, new THREE.Quaternion()).invert()); this.rest[s].fing.push([b, b.quaternion.clone(), ax, thumb ? .35 : n.length > 9 ? 1.05 : .95]) } }
    if (this.b.MJaw) { this.jawQ = this.b.MJaw.quaternion.clone(); this.jawAx = V(1, 0, 0).applyQuaternion(wq(this.b.MJaw.parent, new THREE.Quaternion()).invert()) }
    this.lids = ['LEyeBlinkTop', 'REyeBlinkTop'].map((n) => this.b[n]).filter(Boolean).map((b) => [b, b.position.clone(), UP.clone().applyQuaternion(wq(b.parent, new THREE.Quaternion()).invert())])
    this.mix = new THREE.AnimationMixer(m); this.idleName = o.idle || 'idle_neutral_01'; this.loco = {}; this.phase = rnd(); this.speed = 0; this.over = null; this.overW = 0
    for (const [k, [c]] of Object.entries(LOCO[this.sex])) { const a = (this.loco[k] = this.mix.clipAction(clip(this.sex + '_' + c))); a.play(); a.setEffectiveWeight(0); a.timeScale = 0 }
    this.idle = this.mix.clipAction(clip(this.sex + '_' + this.idleName)); this.idle.play(); this.idle.time = rnd(this.idle.getClip().duration)
    this.yaw = 0; this.moveYaw = 0; this.legs = 0; this.aimW = 0; this.aiming = false; this.aimDir = V(0, 0, 1); this.recoil = 0; this.flinch = 0; this.gun = null; this.talk = 0; this.jaw = 0; this.blink = rnd(3); this.look = null; this.lookW = 0; this.lean = 0; this.seated = 0; this.hands = null; this.dead = false; this.pos = this.root.position
    G.scene.add(this.root)
  }
  // a full-body gesture that fades over the standing pose
  play(name, { fade = .35, loop = true, at = 0 } = {}) { const c = name && this.mix.clipAction(clip(this.sex + '_' + name)); if (this.over && this.over !== c) { const p = this.over; p.fadeOut(fade); setTimeout(() => this.over !== p && p.stop(), fade * 1000 + 50) } this.over = c; if (c) { c.reset(); c.time = at; c.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce); c.clampWhenFinished = true; c.setEffectiveWeight(1).fadeIn(fade).play() } }
  setIdle(n) { if (n === this.idleName) return; this.idleName = n; const old = this.idle; this.idle = this.mix.clipAction(clip(this.sex + '_' + n)); this.idle.play(); setTimeout(() => old !== this.idle && old.stop(), 10) }
  hold(gun) { this.gun?.removeFromParent(); this.gun = gun; if (gun) G.scene.add(gun) }
  detail(d) { const k = d < 13 ? 0 : d < 38 ? 1 : 2; if (k !== this.lv) { this.lv = k; for (const s of this.skins) setLod(s, k, .4, .15) } }
  chest(o) { return wp(this.b.Spine2 || this.b.Spine1, o) }
  head(o) { return wp(this.b.Head, o) }
  update(dt) {
    if (this.dead) { this.ragUpdate(dt); return }
    const L = this.loco, S = LOCO[this.sex], sp = Math.abs(this.speed), over = (this.overW = damp(this.overW, this.over ? 1 : 0, 9, dt)), k = 1 - over
    const stops = [0, 1.1, 3, 5.8], i = sp < 1.1 ? 0 : sp < 3 ? 1 : 2, t = clamp((sp - stops[i]) / (stops[i + 1] - stops[i]), 0, 1), w = { idle: 0, walk: 0, jog: 0, run: 0 }, names = ['idle', 'walk', 'jog', 'run']; w[names[i]] = 1 - t; w[names[i + 1]] = t
    this.idle.setEffectiveWeight(Math.max(1e-4, w.idle * k)); let stride = 0, sum = 0; for (const n of ['walk', 'jog', 'run']) { L[n].setEffectiveWeight(w[n] * k); const d = L[n].getClip().duration; stride += w[n] * S[n][1] * d; sum += w[n] }
    stride = sum ? stride / sum : 1; this.phase = (this.phase + (dt * this.speed) / Math.max(stride, .6) + 1) % 1; for (const n of ['walk', 'jog', 'run']) L[n].time = this.phase * L[n].getClip().duration
    this.mix.update(dt); this.b.Hip.position.y *= this.hipY; if (this.seated) this.b.Hip.position.y += this.seatDrop || 0
    this.root.rotation.set(0, this.yaw, 0); this.root.updateMatrixWorld(true)
    if (this.lean) { spin(this.b.Spine, v1.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), this.lean) }
    // legs may walk one way while the chest faces another
    this.legs = dampAngle(this.legs, this.aiming ? this.moveYaw : 0, 10, dt); if (Math.abs(this.legs) > .01) { spin(this.b.Pelvis, UP, this.legs); spin(this.b.Spine, UP, -this.legs) }
    this.flinch = damp(this.flinch, 0, 7, dt); if (this.flinch > .02) spin(this.b.Spine1, v1.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), -this.flinch * .5)
    this.aimW = damp(this.aimW, this.aiming ? 1 : 0, this.aiming ? 14 : 9, dt); this.recoil = damp(this.recoil, 0, 11, dt)
    if (this.gun) this.arms(); else if (this.hands) this.wheel()
    this.face(dt)
  }
  ik(s, target, pole) {
    const U = this.b[s + '_UpperArm'], F = this.b[s + '_Forearm'], H = this.b[s + '_Hand'], S = wp(U, V()), E = wp(F, V()), W = wp(H, V()), a = S.distanceTo(E), b = E.distanceTo(W), n = target.clone().sub(S), c = clamp(n.length(), Math.abs(a - b) + .02, (a + b) * .995); n.normalize()
    const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(), cosA = clamp((a * a + c * c - b * b) / (2 * a * c), -1, 1), sinA = Math.sqrt(1 - cosA * cosA), el = S.clone().addScaledVector(n, cosA * a).addScaledVector(p, sinA * a)
    turn(U, E.sub(S).normalize(), el.clone().sub(S).normalize()); const E2 = wp(F, V()), W2 = wp(H, V()); turn(F, W2.sub(E2).normalize(), S.addScaledVector(n, c).sub(E2).normalize())
  }
  hand(s, f, t) { basis(f, t, q1); setWQ(this.b[s + '_Hand'], q1.multiply(this.rest[s].q)) }
  curl(s, k) { for (const [b, q, ax, a] of this.rest[s].fing) b.quaternion.setFromAxisAngle(ax, a * k).multiply(q) }
  arms() {
    const g = this.gun, long = g.userData.long, w = this.aimW, d = this.aimDir, keep = ['Spine1', 'Spine2', 'Neck', 'R_Clavicle', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Clavicle', 'L_UpperArm', 'L_Forearm', 'L_Hand'].filter((n) => this.b[n]); const carry = long && !this.seated ? Math.max(w, .001) : w
    if (carry > .01 || long) {
      const pre = keep.map((n) => this.b[n].quaternion.clone()), right = v2.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)).clone(), pitch = Math.asin(clamp(d.y, -1, 1))
      const dir = d.clone(), up = V().crossVectors(right, dir).normalize(); if (up.y < 0) up.negate()
      spin(this.b.Spine1, right, pitch * .45); if (long) spin(this.b.Spine1, UP, -.38); else spin(this.b.Spine1, UP, -.12)
      const sh = wp(this.b.R_UpperArm, V()), base = long ? sh.clone().addScaledVector(dir, .3 - this.recoil * .05).addScaledVector(up, -.02).addScaledVector(right, -.05) : this.chest(V()).addScaledVector(dir, .56 - this.recoil * .06).addScaledVector(up, .2 + this.recoil * .03).addScaledVector(right, .07)
      const kick = dir.clone().addScaledVector(up, this.recoil * (long ? .1 : .22)).normalize()
      const rf = this.rest.R; const grip = base.clone().addScaledVector(kick, -.085).addScaledVector(up, -.01)
      this.ik('R', grip, right.clone().multiplyScalar(.55).addScaledVector(UP, -1)); this.hand('R', kick, up)
      const lt = long ? base.clone().addScaledVector(kick, (g.userData.fore || .34) - .07).addScaledVector(up, -.03).addScaledVector(right, .035) : grip.clone().addScaledVector(right, -.055).addScaledVector(up, -.03).addScaledVector(kick, .01)
      this.ik('L', lt, right.clone().multiplyScalar(-.6).addScaledVector(UP, -1)); long ? this.hand('L', kick.clone().addScaledVector(right, .75).normalize(), right.clone().negate().addScaledVector(up, .35)) : this.hand('L', kick.clone().addScaledVector(right, .5).normalize(), up)
      if (w < .995) keep.forEach((n, i) => { const b = this.b[n], post = b.quaternion.clone(); b.quaternion.copy(pre[i]).slerp(post, w) }), this.b.Spine1.updateMatrixWorld(true)
      this.curl('L', .75 * w)
    }
    this.curl('R', .85); const H = this.b.R_Hand; H.updateMatrixWorld(true); wq(H, q2); const f = v1.copy(this.rest.R.f).applyQuaternion(q2), t = v2.copy(this.rest.R.t).applyQuaternion(q2), p = v3.copy(this.rest.R.p).applyQuaternion(q2)
    wp(H, g.position).addScaledVector(f, .085).addScaledVector(t, .01).addScaledVector(p, .028); basis(f, t, g.quaternion); g.updateMatrixWorld(true)
  }
  wheel() { const { l, r, f } = this.hands; const right = v2.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)).clone(); if (r) { this.ik('R', r, right.clone().multiplyScalar(.7).addScaledVector(UP, -1)); this.hand('R', f, right.clone().negate().addScaledVector(UP, .6)); this.curl('R', .8) } if (l) { this.ik('L', l, right.clone().multiplyScalar(-.7).addScaledVector(UP, -1)); this.hand('L', f, right.clone().addScaledVector(UP, .6)); this.curl('L', .8) } }
  face(dt) {
    this.jaw = damp(this.jaw, this.talk, 22, dt); if (this.jawQ) this.b.MJaw.quaternion.setFromAxisAngle(this.jawAx, this.jaw * .13).multiply(this.jawQ)
    this.blink -= dt; if (this.blink < -.14) this.blink = rnd(1.6, 5.5); const c = this.blink < 0 ? Math.sin((-this.blink / .14) * Math.PI) : 0; for (const [b, p, u] of this.lids) b.position.copy(p).addScaledVector(u, -c * 1.05)
    this.lookW = damp(this.lookW, this.look && !this.aiming ? 1 : 0, 5, dt); if (this.lookW > .02 && this.look) this.lookAt = (this.lookAt || V().copy(this.look)).lerp(this.look, 1 - Math.exp(-7 * dt))
    if (this.lookW > .02 && this.lookAt) { const h = this.head(v1), yaw = clamp(wrap(Math.atan2(this.lookAt.x - h.x, this.lookAt.z - h.z) - this.yaw), -1.15, 1.15), pitch = clamp(Math.atan2(this.lookAt.y - h.y, Math.hypot(this.lookAt.x - h.x, this.lookAt.z - h.z)), -.5, .5); spin(this.b.Neck, UP, yaw * .4 * this.lookW); spin(this.b.Head, UP, yaw * .45 * this.lookW); spin(this.b.Head, v3.set(-Math.cos(this.yaw + yaw), 0, Math.sin(this.yaw + yaw)), pitch * .7 * this.lookW) }
  }
  muzzle(o) { const g = this.gun; return o.copy(g.userData.muzzle).applyQuaternion(g.quaternion).add(g.position) }
  // ---- falling down for real
  die(imp = V(), at = null) {
    if (this.dead) return; this.dead = true; this.root.updateMatrixWorld(true); this.mix.stopAllAction(); const R = (this.rag = { p: [], j: [], t: 0 }), W = G.world, B = this.b
    const part = (bone, a, b, r, dens) => { const p = wp(B[a], V()), q = b.isVector3 ? b.clone() : wp(B[b], V()), c = p.clone().lerp(q, .5), len = p.distanceTo(q), rot = q1.setFromUnitVectors(UP, q.clone().sub(p).normalize()).clone(); const bd = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x, c.y, c.z).setRotation(rot).setLinvel(this.vel?.x || 0, this.vel?.y || 0, this.vel?.z || 0).setLinearDamping(.25).setAngularDamping(3.2).setCcdEnabled(true)); W.createCollider(RAPIER.ColliderDesc.capsule(Math.max(.02, len / 2 - r * .6), r).setDensity(dens).setFriction(1.1).setRestitution(0).setCollisionGroups(0x00080007), bd)
      const o = { bone: B[bone], bd, c, rot }; o.dp = wp(B[bone], V()).sub(c).applyQuaternion(rot.clone().invert()); o.dq = rot.clone().invert().multiply(wq(B[bone], new THREE.Quaternion())); R.p.push(o); return o }
    const headTop = this.head(V()).add(V(0, .2, 0).applyQuaternion(this.root.quaternion)), pel = part('Hip', 'Pelvis', 'Spine1', .13, 900), ch = part('Spine1', 'Spine1', 'Neck', .15, 800), hd = part('Head', 'Head', headTop, .1, 700)
    const limb = (s) => [part(s + '_UpperArm', s + '_UpperArm', s + '_Forearm', .048, 900), part(s + '_Forearm', s + '_Forearm', s + '_Finger2', .042, 900), part(s + '_Thigh', s + '_Thigh', s + '_Calf', .075, 1000), part(s + '_Calf', s + '_Calf', s + '_Foot', .055, 1100)]
    const l = limb('L'), r = limb('R'), join = (a, b, bone, hinge) => { const p = wp(B[bone], V()), la = p.clone().sub(a.c).applyQuaternion(a.rot.clone().invert()), lb = p.clone().sub(b.c).applyQuaternion(b.rot.clone().invert()); if (hinge) { const ax = v1.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).applyQuaternion(a.rot.clone().invert()); const jd = RAPIER.JointData.revolute(la, lb, ax); const j = W.createImpulseJoint(jd, a.bd, b.bd, true); return j } return W.createImpulseJoint(RAPIER.JointData.spherical(la, lb), a.bd, b.bd, true) }
    join(pel, ch, 'Spine1'); join(ch, hd, 'Neck'); for (const x of [l, r]) { const s = x === l ? 'L_' : 'R_'; join(ch, x[0], s + 'UpperArm'); join(x[0], x[1], s + 'Forearm'); join(pel, x[2], s + 'Thigh'); join(x[2], x[3], s + 'Calf') }
    ch.bd.applyImpulse(v2.copy(imp).multiplyScalar(ch.bd.mass()), true); pel.bd.applyImpulse(v2.copy(imp).multiplyScalar(pel.bd.mass() * .6), true); if (at === 'head') hd.bd.applyImpulse(v2.copy(imp).multiplyScalar(hd.bd.mass()), true); for (const o of [l[2], r[2]]) o.bd.applyImpulse(v2.copy(imp).multiplyScalar(o.bd.mass() * .3), true)
    if (this.gun) { const g = this.gun; this.gun = null; this.dropped = g; const p = g.position; const bd = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(g.quaternion).setAngvel({ x: rnd(-4, 4), y: rnd(-4, 4), z: rnd(-4, 4) }).setAngularDamping(1)); W.createCollider(RAPIER.ColliderDesc.cuboid(g.userData.long ? .45 : .1, .06, .02).setDensity(600).setCollisionGroups(0x00080001), bd); R.gun = [g, bd] }
  }
  ragUpdate(dt) { const R = this.rag; if (!R || R.done) return; R.t += dt; if (R.gun) { const [g, b] = R.gun; g.position.copy(b.translation()); g.quaternion.copy(b.rotation()) }
    for (const o of R.p) { const t = o.bd.translation(), r = q2.copy(o.bd.rotation()), pq = wq(o.bone.parent, new THREE.Quaternion()).invert(); v1.copy(o.dp).applyQuaternion(r).add(t); o.bone.parent.updateWorldMatrix(true, false); if (o.bone === this.b.Hip) o.bone.position.copy(o.bone.parent.worldToLocal(v1)); o.bone.quaternion.copy(pq.multiply(r).multiply(o.dq)); o.bone.updateMatrixWorld(true) }
    const p = R.p[0].bd.translation(); this.ragPos = (this.ragPos || V()).copy(p); if (R.t > 5 && Math.hypot(...Object.values(R.p[0].bd.linvel())) < .15 || R.t > 11) this.ragEnd() }
  ragEnd() { const R = this.rag; if (!R || R.done) return; R.done = true; for (const o of R.p) G.world.removeRigidBody(o.bd); if (R.gun) G.world.removeRigidBody(R.gun[1]) }
  revive() { this.ragEnd(); this.rag = null; this.dead = false; this.dropped?.removeFromParent(); this.root.position.y = 0; for (const n in this.b) {} this.mix.stopAllAction(); this.over = null; this.idle.play(); for (const k in this.loco) this.loco[k].play() }
  remove() { this.ragEnd(); this.root.removeFromParent(); this.gun?.removeFromParent(); this.dropped?.removeFromParent(); this.mix.stopAllAction() }
}
