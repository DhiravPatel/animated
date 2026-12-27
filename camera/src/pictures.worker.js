// Fetches and unpacks photographs away from the page's own thread, and cuts them into strips ready for the graphics card.
onmessage = async ({ data: { id, u, map } }) => {
  try {
    const r = await fetch(u); if (!r.ok) throw new Error(u)
    const im = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none' }), w = im.width, h = im.height, rows = Math.max(16, Math.ceil(5e5 / w / 4) * 4), parts = []
    let small = null; if (map) { const c = new OffscreenCanvas(map, Math.round(map * h / w)), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); small = { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height } }
    for (let y = 0; y < h; y += rows) parts.push(await createImageBitmap(im, 0, y, w, Math.min(rows, h - y), { colorSpaceConversion: 'none' }))
    im.close(); postMessage({ id, w, h, rows, parts, small }, parts)
  } catch (e) { postMessage({ id, error: String(e) }) }
}
