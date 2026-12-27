import FACTS from './facts.json'
import MOTION from './motion.json'
import SOUNDS from './sounds.json'

const SKIP = new Set(['Type', 'Angle of view', 'Closest picture', 'Flash', 'Filter thread'])
export const SPEC = FACTS.specification.filter(s => !SKIP.has(s.label)).map(s => [s.label, s.value])

const film = MOTION.credit, cc0 = by => ` by ${by}, Poly Haven, CC0.`
export const CREDITS = [ // what it is here, title, who and how, link
  ['Canal:', 'San Giuseppe Bridge', cc0('Greg Zaal and Rico Cilliers'), 'https://polyhaven.com/a/san_giuseppe_bridge'],
  ['Studio:', 'Artist Workshop', cc0('Oliksiy Yakovlyev'), 'https://polyhaven.com/a/artist_workshop'],
  ['Snowy path:', 'Snowy Forest Path 01', cc0('Oliksiy Yakovlyev'), 'https://polyhaven.com/a/snowy_forest_path_01'],
  ['Park at dusk:', 'Viale Giuseppe Garibaldi', cc0('Greg Zaal and Rico Cilliers'), 'https://polyhaven.com/a/viale_giuseppe_garibaldi'],
  ['Camera model:', 'Camera 01', cc0('Rajil Jose Macatangay') + ' Taken apart, relettered and given an inside.', 'https://polyhaven.com/a/Camera_01'],
  ['Reflections on the camera:', 'Photo Studio Loft Hall', cc0('Sergej Majboroda'), 'https://polyhaven.com/a/photo_studio_loft_hall'],
  ['Shutter footage:', film.title, ` by ${film.author}, ${film.licence}. Frames combined into longer exposures.`, film.url],
  ...SOUNDS.credits.map(c => [`${c.what} sound:`, c.title, ` by ${c.author}, ${c.licence}. Trimmed and levelled.`, c.url]),
  ['For the CC BY sounds:', 'read the CC BY 4.0 licence', '.', 'https://creativecommons.org/licenses/by/4.0/'],
  ['Lens design traced in the Lens chapter:', 'US patent 3,291,553', ', W. Mandler, 1966 (expired).', FACTS.lens_design.source_url],
  ['Distances in the photographs:', 'Depth Anything 3', ', Apache 2.0.', 'https://huggingface.co/depth-anything/DA3MONO-LARGE'],
  ['Typeface:', 'Mona Sans', ', SIL Open Font License 1.1.', 'https://github.com/github/mona-sans'],
]
