/**
 * optics.js - geometrical optics of the Ostra 50 mm f/1.4.
 *
 * The glass is a real, published design: US patent 3,291,553 (W. Mandler,
 * filed 1 Nov 1962, granted 13 Dec 1966, expired 1983), a seven-element,
 * five-group modified double Gauss drawn up for a 35 mm rangefinder camera.
 * RAW below is the table on page 2 of the patent, digit for digit: curvatures
 * and spacings for focal length 1.0, refractive index and Abbe number at the
 * e line (546.07 nm). Everything else in this file is computed from it.
 *
 * What is NOT in the patent and was chosen here: clear apertures (sized so the
 * axial f/1.4 beam passes and every edge has positive thickness), rim
 * diameters, and the exact stop position inside the central air space, which
 * the patent only draws schematically.
 *
 * Units and axes
 *   millimetres everywhere, except object/focus distances, which are METRES
 *   measured from the film plane (as engraved on a lens barrel).
 *   z runs along the axis in the direction of the light. z = 0 is the front
 *   vertex of the first element. y is height above the axis.
 *   The film is at z = FILM_Z when focused at infinity. Focusing moves the
 *   whole lens forward by extension(distance), so in lens coordinates the film
 *   moves back to filmZ(focus) = FILM_Z + extension(focus).
 *
 * No dependencies, no DOM.
 */

// ------------------------------------------------------------ prescription

// [curvature 1/r, distance to next surface, n_e after surface, V_e after]
const RAW = [
  [ 1.2502, 0.1022, 1.7919, 47.2],
  [ 0.3569, 0.0572, 1, 0],
  [ 2.3802, 0.1124, 1.7919, 47.2],
  [ 1.1574, 0.0145, 1, 0],
  [ 0.8644, 0.0469, 1.7685, 26.8],
  [ 3.4861, 0.2125, 1, 0],
  [-2.7105, 0.0232, 1.7231, 29.3],
  [-0.6471, 0.0676, 1.7919, 47.2],
  [-2.0842, 0.0019, 1, 0],
  [ 0.5306, 0.1352, 1.7479, 44.7],
  [-3.3400, 0.0483, 1.7205, 48.0],
  [-1.0454, 0,      1, 0],
];

// Clear semi-apertures, mm at EFL 50.
const CLEAR = [18.6, 18.2, 15.6, 14.35, 14.3, 11.4, 11.2, 12.2, 12.3, 11.92, 11.92, 12.6];

// Iris position behind surface 6, mm at EFL 50.
const STOP_AFTER = 6.1;

const SURFACES = RAW.length;
const STOP_AT = 6;           // the iris sits before surface index 6
const FOCAL = 50;            // target focal length
const EDGE = 0.985;          // outermost drawn ray, as a fraction of the iris opening
export const MAX_APERTURE = 1.4;
export const MIN_APERTURE = 16;
export const MIN_FOCUS = 0.7; // metres

// Paraxial trace of a ray parallel to the axis, for focal length and back focus.
function paraxial(scale) {
  let y = 1, nu = 0, n = 1, yStop = 0;
  for (let i = 0; i < SURFACES; i++) {
    const [c, d, n2] = RAW[i];
    nu -= y * (n2 - n) * c / scale;
    n = n2;
    if (i === STOP_AT - 1) yStop = y + STOP_AFTER * nu / n;
    if (i < SURFACES - 1) y += d * scale * nu / n;
  }
  return { efl: -1 / nu, bfd: -y / nu, yStop };
}

// Same trace from the back, for the front principal plane.
function frontPrincipal(scale) {
  let y = 1, nu = 0, n = 1;
  for (let i = SURFACES - 1; i >= 0; i--) {
    const n2 = i ? RAW[i - 1][2] : 1;
    nu -= y * (n2 - n) * -RAW[i][0] / scale;
    n = n2;
    if (i) y += RAW[i - 1][1] * scale * nu / n;
  }
  const f = -1 / nu;
  return f - (-y / nu); // z of H, positive = behind the front vertex
}

const SCALE = FOCAL / paraxial(1).efl;
const PAR = paraxial(SCALE);

// Flat arrays for the tracer.
const C = new Float64Array(SURFACES);
const Z = new Float64Array(SURFACES);
const N = new Float64Array(SURFACES + 1);
const S = new Float64Array(CLEAR);
N[0] = 1;
for (let i = 0, z = 0; i < SURFACES; i++) {
  C[i] = RAW[i][0] / SCALE;
  Z[i] = z;
  N[i + 1] = RAW[i][2];
  z += RAW[i][1] * SCALE;
}

/** Effective focal length, mm (50 by construction). */
export const EFL = PAR.efl;
/** Paraxial back focal distance, rear vertex to focus at infinity, mm. */
export const BFD = PAR.bfd;
/** Front vertex to rear vertex, mm. */
export const LENS_LENGTH = Z[SURFACES - 1];
/** Iris plane, mm. */
export const STOP_Z = Z[STOP_AT - 1] + STOP_AFTER;
/** Front and rear principal planes, mm. */
export const PRINCIPAL_FRONT = frontPrincipal(SCALE);
export const PRINCIPAL_REAR = LENS_LENGTH + BFD - EFL;

const HH = PRINCIPAL_REAR - PRINCIPAL_FRONT;

// Paraxial entrance pupil: the iris seen through the front group.
const PUPIL = (() => {
  let z = STOP_AFTER, m = 1, n = 1;             // object distance to surface 6
  for (let i = STOP_AT - 1; i >= 0; i--) {
    const n2 = i ? RAW[i - 1][2] : 1;
    // n2/s' = n/s + (n2 - n) * c  with c measured in the reversed system
    const inv = (n / -z + (n2 - n) * -C[i]) / n2;
    const s = 1 / inv;
    m *= (n * s) / (n2 * -z);
    z = i ? (Z[i] - Z[i - 1]) - s : -s;
    n = n2;
  }
  return { z, m };
})();
/** Entrance pupil position, mm behind the front vertex. */
export const PUPIL_Z = PUPIL.z;

/**
 * Surfaces in order, iris included.
 * { z, r, c, semi, n, v } - radius r > 0 when the centre is behind the vertex;
 * n / v are the medium AFTER the surface at the e line. The iris entry has
 * stop: true and r = Infinity.
 */
export const surfaces = [];
for (let i = 0; i < SURFACES; i++) {
  if (i === STOP_AT) {
    surfaces.push({ stop: true, z: STOP_Z, r: Infinity, c: 0, semi: 0, n: 1, v: 0 });
  }
  surfaces.push({ stop: false, z: Z[i], r: 1 / C[i], c: C[i], semi: S[i], n: N[i + 1], v: RAW[i][3] });
}
/** Index of the iris in `surfaces`. */
export const STOP_INDEX = STOP_AT;

// ne/ve are the patent's. nd/vd are the catalogue glasses that match them
// (dispersion data: refractiveindex.info, CC0); the flint of element 3 has no
// exact modern match, so its nd/vd are converted from ne/ve.
const LAF21 = { ne: 1.7919, ve: 47.2, nd: 1.7880, vd: 47.5, type: 'lanthanum flint' };
const GLASS = [
  LAF21,
  LAF21,
  { ne: 1.7685, ve: 26.8, nd: 1.7618, vd: 27.0, type: 'dense flint' },
  { ne: 1.7231, ve: 29.3, nd: 1.7174, vd: 29.5, type: 'dense flint' },
  LAF21,
  { ne: 1.7479, ve: 44.7, nd: 1.7440, vd: 44.8, type: 'lanthanum flint' },
  { ne: 1.7205, ve: 48.0, nd: 1.7170, vd: 48.0, type: 'lanthanum flint' },
];

const element = (glass, a, b, rim, group, cementedTo) => ({
  front: a < STOP_AT ? a : a + 1,         // indexes into `surfaces`
  back: b < STOP_AT ? b : b + 1,
  a, b,                                   // indexes into the raw tables
  ...GLASS[glass],
  semiFront: S[a],
  semiBack: S[b],
  rim,                                    // outer (ground edge) radius
  zFront: Z[a],
  zBack: Z[b],
  thickness: Z[b] - Z[a],
  group,                                  // 0-4, air-separated groups
  cemented: cementedTo !== null,
  cementedTo,
});

/** The seven glass elements, front to back. */
export const elements = [
  element(0, 0, 1, 19.0, 0, null),
  element(1, 2, 3, 15.8, 1, null),
  element(2, 4, 5, 14.3, 2, null),
  element(3, 6, 7, 12.3, 3, 4),
  element(4, 7, 8, 12.3, 3, 3),
  element(5, 9, 10, 11.92, 4, 6),
  element(6, 10, 11, 13.0, 4, 5),
];

// Sag of surface i at height y.
function sag(i, y) {
  const c = C[i], q = c * y * y;
  return q / (1 + Math.sqrt(1 - c * q));
}

/**
 * Upper half of an element's section, from the front vertex over the rim to the
 * back vertex: an open polyline [[z, y], ...] with y >= 0. Swap to (y, z) and
 * feed it to a lathe to get the solid. n = points per curved face.
 */
export function halfProfile(index, n = 24) {
  const e = elements[index];
  const out = [];
  for (let k = 0; k <= n; k++) {
    const y = e.semiFront * k / n;
    out.push([e.zFront + sag(e.a, y), y]);
  }
  const zf = out[n][0], zb = e.zBack + sag(e.b, e.semiBack);
  if (e.rim > e.semiFront) out.push([zf, e.rim]);
  if (e.rim > e.semiBack || e.rim > e.semiFront) out.push([zb, e.rim]);
  for (let k = n; k >= 0; k--) {
    const y = e.semiBack * k / n;
    out.push([e.zBack + sag(e.b, y), y]);
  }
  return out;
}

/** Whole section of an element as a closed outline (last point = first). */
export function profile(index, n = 24) {
  const top = halfProfile(index, n);
  const out = top.slice();
  for (let i = top.length - 2; i >= 0; i--) out.push([top[i][0], 0 - top[i][1]]);
  return out;
}

// ------------------------------------------------------------------ tracer

// One meridional ray, real refraction (no small-angle approximation). The path
// goes into P as z, y pairs: start, surfaces 1-6, iris, surfaces 7-12, film.
const POINTS = SURFACES + 3;
const P = new Float64Array(POINTS * 2);
let pCount = 0;     // points written to P
let pStop = 0;      // height at the iris plane
let pClip = -1;     // first surface whose clear aperture was exceeded
let pDead = false;  // missed a surface or was totally reflected
let pY = 0;         // height at the film

function run(z, y, dz, dy, zStart, zFilm) {
  let k = 0;
  P[k++] = zStart;
  P[k++] = y + (zStart - z) * dy / dz;
  pClip = -1;
  pDead = false;
  pStop = NaN;
  pY = NaN;
  for (let i = 0; i < SURFACES; i++) {
    if (i === STOP_AT) {
      pStop = y + (STOP_Z - z) * dy / dz;
      P[k++] = STOP_Z;
      P[k++] = pStop;
    }
    const c = C[i];
    const y0 = y + (Z[i] - z) * dy / dz;
    const f = c * y0 * y0;
    const g = dz - c * y0 * dy;
    const h = g * g - c * f;
    if (h <= 0) { pDead = true; if (pClip < 0) pClip = i; break; }
    const cosI = Math.sqrt(h);
    const t = f / (g + cosI);
    const s = t * dz;
    y = y0 + t * dy;
    z = Z[i] + s;
    P[k++] = z;
    P[k++] = y;
    if (pClip < 0 && Math.abs(y) > S[i] + 1e-6) pClip = i;
    const m = N[i] / N[i + 1];
    const q = 1 - m * m * (1 - h);
    if (q <= 0) { pDead = true; if (pClip < 0) pClip = i; break; }
    const b = Math.sqrt(q) - m * cosI;
    dy = m * dy - b * c * y;
    dz = m * dz - b * (c * s - 1);
  }
  if (!pDead) {
    pY = y + (zFilm - z) * dy / dz;
    P[k++] = zFilm;
    P[k++] = pY;
  }
  pCount = k >> 1;
}

// Ray from an axial point at infinity, height h at the front.
function parallel(h, zFilm) {
  run(0, h, 1, 0, 0, zFilm);
}

/**
 * Iris radius that gives a true f/N on axis: the height at which the marginal
 * ray of an f/N beam (entrance pupil EFL / N wide) crosses the iris plane.
 */
export function stopRadius(fNumber) {
  parallel(EFL / (2 * fNumber), 0);
  return pStop;
}
const STOP_OPEN = stopRadius(MAX_APERTURE);
surfaces[STOP_INDEX].semi = STOP_OPEN;

/**
 * Film plane when focused at infinity, mm. Set where the full f/1.4 beam is
 * tightest (least RMS blur, rays weighted by pupil area), a few hundredths of a
 * millimetre inside the paraxial focus, exactly as a lens is collimated.
 */
export const FILM_Z = (() => {
  // y(z) = y1 + s (z - z1) for every ray; least squares for z.
  const z1 = LENS_LENGTH + BFD;
  let a = 0, b = 0;
  for (let k = 1; k <= 40; k++) {
    const p = k / 40;
    parallel(p * EFL / (2 * MAX_APERTURE), z1);
    const y1 = pY;
    parallel(p * EFL / (2 * MAX_APERTURE), z1 + 1);
    const s = pY - y1;
    a += p * y1 * s;
    b += p * s * s;
  }
  return z1 - a / b;
})();

// ---------------------------------------------------------------- focusing

/**
 * How far the lens moves forward from its infinity position to focus at
 * `distance` metres from the film, mm. Exact thick-lens result: with v = f + x
 * and u = f + f*f/x, film to subject is u + v + HH' = D, solved for x.
 */
export function extension(distance) {
  if (distance === Infinity) return 0;
  const k = distance * 1000 - 2 * EFL - HH;
  if (k <= 2 * EFL) return EFL;               // closer than 1:1, out of reach
  return 2 * EFL * EFL / (k + Math.sqrt(k * k - 4 * EFL * EFL));
}

/** Inverse of extension(): focused distance in metres for x mm of travel. */
export function focusDistance(x) {
  if (x <= 0) return Infinity;
  return (2 * EFL + HH + x + EFL * EFL / x) / 1000;
}

/** Film plane in lens coordinates when focused at `focus` metres, mm. */
export function filmZ(focus = Infinity) {
  return FILM_Z + extension(focus);
}

// Object distance in front of the principal plane, mm, for a lens focused at
// `focus` and a subject at `distance` (both metres from the film).
function objectDistance(distance, x) {
  return distance === Infinity ? Infinity : distance * 1000 - EFL - x - HH;
}

/**
 * Circle of confusion on the film, mm, for a subject at `distance` when the
 * lens is focused at `focus`. Thin-lens formula, 0 when in focus.
 */
export function blur(distance, focus, fNumber) {
  const x = extension(focus);
  const u = objectDistance(distance, x);
  // A * |v - vF| / v, with 1/v = 1/f - 1/u
  return (EFL / fNumber) * Math.abs(1 - (EFL + x) * (1 / EFL - 1 / u));
}

/**
 * Depth of field, metres from the film. `far` is Infinity at or beyond the
 * hyperfocal distance. coc = largest blur that still passes for sharp, mm.
 */
export function dof(focus, fNumber, coc = 0.03) {
  const x = extension(focus);
  const v = EFL + x;
  const shift = v + HH;                       // film plane to principal plane
  const e = coc * fNumber / EFL;              // allowed relative defocus
  const far = 1 / EFL - (1 + e) / v;          // 1/u of the far limit
  const near = 1 / EFL - (1 - e) / v;
  const h = EFL * EFL / (fNumber * coc) + EFL;
  return {
    near: (1 / near + shift) / 1000,
    far: far <= 1e-12 ? Infinity : (1 / far + shift) / 1000,
    hyperfocal: (h + EFL * h / (h - EFL) + HH) / 1000,
  };
}

/** Angle the rangefinder has to swing the second image, radians. */
export function rangefinderAngle(distance, base = 0.0686) {
  return Math.atan2(base, distance);
}

/**
 * How far apart the two rangefinder images stand, radians in the scene, for a
 * subject at `distance` with the ring set to `focus`. 0 when they coincide.
 */
export function rangefinderError(distance, focus, base = 0.0686) {
  return rangefinderAngle(distance, base) - rangefinderAngle(focus, base);
}

// ------------------------------------------------------------------- trace

/**
 * Trace a fan of rays from one subject point to the film.
 *
 *   distance  subject, metres from the film (Infinity allowed)
 *   height    subject point, metres above the axis (finite distances)
 *   angle     alternative to height: field angle in radians; works at Infinity.
 *             A positive height or angle is above the axis; its image is below.
 *   fNumber   iris setting
 *   focus     distance the lens is focused at, metres
 *   count     number of rays, evenly spaced across the iris plane (1 = the chief
 *             ray, through the centre of the iris)
 *   fan       'lens' (default) spreads them over the full f/1.4 opening, so
 *             stopping down blocks the outer ones; 'stop' fills only the current
 *             opening, so every ray passes
 *   lead      how far in front of the lens a drawn ray begins, mm
 *   frame     'lens' (default) or 'film': shifts z by -extension(focus) so that
 *             the film stays at FILM_Z and the lens is the part that moves
 *
 * Returns an array of rays. Each ray is an array of [z, y] points with extra
 * properties: blocked (true when it does not reach the film), blockedBy
 * ('stop' | 'rim' | null), y (height on the film, mm; NaN if blocked).
 * Blocked rays end where they are stopped. Pass the previous result as `out`
 * and its arrays are reused, so a running animation makes almost no garbage.
 */
export function trace(options, out) {
  const {
    distance = Infinity, height = 0, angle, fNumber = MAX_APERTURE, count = 9,
    focus = distance, fan = 'lens', lead = 40, frame = 'lens',
  } = options;
  const rays = out || [];
  const x = extension(focus);
  const film = FILM_Z + x;
  const shift = frame === 'film' ? -x : 0;
  const open = stopRadius(fNumber);
  const reach = EDGE * (fan === 'stop' ? open : STOP_OPEN);
  const far = distance === Infinity;
  const zo = far ? 0 : film - distance * 1000;
  const slope = angle === undefined ? 0 : Math.tan(angle);
  const yo = angle === undefined ? height * 1000 : slope * (PUPIL_Z - zo);

  rays.length = count;
  for (let j = 0; j < count; j++) {
    const target = count === 1 ? 0 : reach * (2 * j / (count - 1) - 1);
    aim(far, zo, yo, slope, target, -lead, film);

    const byStop = Math.abs(pStop) > open + 1e-5;
    const byRim = pClip >= 0;
    // Surfaces before the iris clip first; the ones after it, last.
    let n = pCount, by = null;
    if (byRim && pClip < STOP_AT) { by = 'rim'; n = Math.min(n, pClip + 2); }
    else if (byStop) { by = 'stop'; n = Math.min(n, STOP_AT + 2); }
    else if (byRim) { by = 'rim'; n = Math.min(n, pClip + 3); }

    const ray = rays[j] || (rays[j] = []);
    ray.length = n;
    for (let i = 0; i < n; i++) {
      const p = ray[i] || (ray[i] = [0, 0]);
      p[0] = P[2 * i] + shift;
      p[1] = P[2 * i + 1];
    }
    ray.blocked = by !== null;
    ray.blockedBy = by;
    ray.y = by ? NaN : pY;
  }
  return rays;
}

// Launch the ray that crosses the iris plane at `target`: secant search on the
// height at the entrance pupil. Leaves the traced ray in P.
function aim(far, zo, yo, slope, target, zStart, film) {
  let a = target / PUPIL.m, fa = fire(far, zo, yo, slope, a, zStart, film) - target;
  if (Math.abs(fa) < 1e-7 || fa !== fa) return;
  let b = a - fa / PUPIL.m;
  for (let i = 0; i < 6; i++) {
    const fb = fire(far, zo, yo, slope, b, zStart, film) - target;
    if (fb !== fb) { b = (a + b) / 2; continue; }
    if (Math.abs(fb) < 1e-7) return;
    const d = fb - fa;
    const next = Math.abs(d) < 1e-14 ? b : b - fb * (b - a) / d;
    a = b; fa = fb; b = next;
  }
}

function fire(far, zo, yo, slope, p, zStart, film) {
  const s = far ? -slope : (p - yo) / (PUPIL_Z - zo);
  const l = 1 / Math.sqrt(1 + s * s);
  run(PUPIL_Z, p, l, s * l, zStart, film);
  return pStop;
}

// ---------------------------------------------------------------- exposure

/** Marked stops with their exact values (each is a factor of sqrt 2). */
export const STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
/** Marked shutter speeds, seconds. */
export const SPEEDS = [1, 1 / 2, 1 / 4, 1 / 8, 1 / 15, 1 / 30, 1 / 60, 1 / 125, 1 / 250, 1 / 500, 1 / 1000];

/**
 * Exposure value of the scene (referred to ISO 100) that these settings expose
 * correctly: log2(N*N / t) - log2(iso / 100). Full sun is about EV 15.
 */
export function ev(fNumber, seconds, iso = 100) {
  return Math.log2(fNumber * fNumber / seconds) - Math.log2(iso / 100);
}

/** Stops of over- (+) or under- (-) exposure for a scene of brightness sceneEV. */
export function exposureError(sceneEV, fNumber, seconds, iso = 100) {
  return sceneEV - ev(fNumber, seconds, iso);
}

/** Shutter time in seconds that exposes a scene of brightness sceneEV. */
export function secondsFor(sceneEV, fNumber, iso = 100) {
  return fNumber * fNumber / Math.pow(2, sceneEV) * 100 / iso;
}

/**
 * Width of the gap between the shutter curtains, mm: the full 36 mm frame at
 * slow speeds, a travelling slit once the time is shorter than the travel.
 */
export function slitWidth(seconds, travel = 0.018, frame = 36) {
  return Math.min(frame, frame * seconds / travel);
}
