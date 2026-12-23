let ctx
const ac = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)())

function blip(freq, dur, gain, type = 'square') {
  try {
    const a = ac()
    if (a.state === 'suspended') a.resume()
    const o = a.createOscillator()
    const g = a.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, a.currentTime)
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, a.currentTime + dur)
    g.gain.setValueAtTime(gain, a.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur)
    o.connect(g).connect(a.destination)
    o.start()
    o.stop(a.currentTime + dur)
  } catch { /* audio unavailable */ }
}

/** Ratchet click as a piece passes the pointer; lower pitch for the bottom wheel. */
export const tick = (low) => blip(low ? 520 : 880, 0.035, 0.05)
/** The wheel seats. */
export const land = (low) => { blip(low ? 130 : 180, 0.16, 0.16, 'triangle'); blip(low ? 900 : 1300, 0.03, 0.04) }
export const chime = () => { blip(660, 0.12, 0.07, 'sine'); setTimeout(() => blip(990, 0.2, 0.07, 'sine'), 90) }
