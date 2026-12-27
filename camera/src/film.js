// The three films. Each is a small colour matrix, a tone curve and a grain size, applied in linear light.
export const FILMS = [
  { id: 'colour', name: 'Colour 200', iso: 200, line: 'Colour negative. Soft contrast, gentle colour, and it forgives a stop too much light.',
    m: [1.03, .04, -.05, .015, .985, 0, -.01, .05, .93], toe: .012, slope: .96, sat: .93, warm: [1.035, 1, .95], grain: .03, bw: 0 },
  { id: 'slide', name: 'Slide 50', iso: 50, line: 'Positive film for projection. Deep shadows and clean colour, and no forgiveness at all.',
    m: [1.08, -.05, -.03, -.03, 1.06, -.03, -.02, -.05, 1.08], toe: -.006, slope: 1.24, sat: 1.12, warm: [1, .995, 1.02], grain: .012, bw: 0 },
  { id: 'grey', name: 'Black and white 400', iso: 400, line: 'Real silver. It sees in the dark better than the others and leaves its grain on everything.',
    m: [.34, .5, .16, .34, .5, .16, .34, .5, .16], toe: .004, slope: 1.2, sat: 0, warm: [1.012, 1, .978], grain: .07, bw: 1 },
]

export const FILM_GLSL = /* glsl */`
struct Film { mat3 m; vec4 c; vec4 w; };  // c: toe, slope, sat, grain
uniform Film uFilm[3];
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float grainAt(vec2 p){ // two octaves of soft clumps, roughly gaussian
  float n = 0.;
  for (int i = 0; i < 2; i++) {
    vec2 g = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    n += mix(mix(hash(g), hash(g + vec2(1, 0)), f.x), mix(hash(g + vec2(0, 1)), hash(g + 1.), f.x), f.y) - .5;
    p = p * 1.93 + 17.3;
  }
  return n;
}
vec3 develop(vec3 x, Film f, vec2 g){
  x = max(f.m * x, 0.);
  float l = dot(x, vec3(.2126, .7152, .0722));
  x = max(mix(vec3(l), x, f.c.z), 0.) * f.w.rgb;
  x = pow(x / .18, vec3(f.c.y)) * .18 + f.c.x;          // contrast pivots on mid grey
  vec3 hi = 1. - exp(-(x - .62) / .38);                 // film shoulder
  x = mix(x, .62 + .38 * hi, step(.62, x));
  x = max(x, 0.);
  vec3 s = mix(x * 12.92, 1.055 * pow(x, vec3(1. / 2.4)) - .055, step(.0031308, x));
  float y = dot(s, vec3(.3, .59, .11));
  s += grainAt(g) * f.c.w * (.35 + 2.6 * y * (1. - y));
  return clamp(s, 0., 1.);
}`
