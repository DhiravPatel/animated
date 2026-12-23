// Everything is synthesised: filtered noise for urethane on asphalt and steel on steel, short thumps for pop and land.
let ctx, master, roll, rollGain, rollFilter, grindGain, muted = false

function noiseBuffer(seconds, brown) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    if (brown) { last = (last + 0.03 * w) / 1.03; d[i] = last * 3.2 } else d[i] = w
  }
  return b
}

export function startAudio() {
  if (ctx) { ctx.resume(); return }
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  ctx = new AC()
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination)
  roll = ctx.createBufferSource(); roll.buffer = noiseBuffer(2, true); roll.loop = true
  rollFilter = ctx.createBiquadFilter(); rollFilter.type = 'bandpass'; rollFilter.frequency.value = 500; rollFilter.Q.value = 0.6
  rollGain = ctx.createGain(); rollGain.gain.value = 0
  roll.connect(rollFilter).connect(rollGain).connect(master); roll.start()
  const g = ctx.createBufferSource(); g.buffer = noiseBuffer(1.5, false); g.loop = true
  const gf = ctx.createBiquadFilter(); gf.type = 'bandpass'; gf.frequency.value = 3400; gf.Q.value = 2.5
  grindGain = ctx.createGain(); grindGain.gain.value = 0
  g.connect(gf).connect(grindGain).connect(master); g.start()
}

export function setRoll(speed, onGround, grinding) {
  if (!ctx) return
  const t = ctx.currentTime
  rollGain.gain.setTargetAtTime(onGround ? Math.min(0.5, speed * 0.045) : 0, t, 0.04)
  rollFilter.frequency.setTargetAtTime(260 + speed * 70, t, 0.1)
  grindGain.gain.setTargetAtTime(grinding ? 0.16 : 0, t, 0.03)
}

function thump(freq, dur, gain, noise = 0) {
  if (!ctx) return
  const t = ctx.currentTime
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = 'sine'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.4, t + dur)
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  o.connect(g).connect(master); o.start(t); o.stop(t + dur)
  if (noise) {
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(0.12, false)
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800
    const ng = ctx.createGain(); ng.gain.setValueAtTime(noise, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
    n.connect(f).connect(ng).connect(master); n.start(t)
  }
}
export const sfx = {
  pop: () => thump(210, 0.09, 0.5, 0.45),
  land: () => thump(120, 0.16, 0.7, 0.3),
  bail: () => { thump(80, 0.35, 0.8, 0.6); setTimeout(() => thump(150, 0.12, 0.4, 0.4), 180) },
  ding: () => { if (!ctx) return; const t = ctx.currentTime; for (const [f, d] of [[880, 0], [1320, 0.09]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.22, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.35); o.connect(g).connect(master); o.start(t + d); o.stop(t + d + 0.4) } },
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8 }
export const isMuted = () => muted
