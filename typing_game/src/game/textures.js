// Every texture in the game is painted on a canvas at load time — no image files.
import * as THREE from 'three';

export const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
export const DISPLAY = '"Chakra Petch", system-ui, sans-serif';
const GUJ = '"Noto Sans Gujarati", "Gujarati Sangam MN", "Kohinoor Gujarati", "Shruti", "Nirmala UI", sans-serif';

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function canvasTex(w, h, draw, { repeat = false, srgb = true, aniso = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

function speckle(g, w, h, n, colors, size = 1.6) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = pick(colors);
    const s = Math.random() * size + 0.4;
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

export function glowTex() {
  return canvasTex(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

// ---------- street surfaces ----------

// Painted kerb blocks, alternating black and white: one repeat is 1 m.
export function kerbTex() {
  return canvasTex(
    256,
    64,
    (g, w, h) => {
      g.fillStyle = '#e4e2dc';
      g.fillRect(0, 0, w / 2, h);
      g.fillStyle = '#19191b';
      g.fillRect(w / 2, 0, w / 2, h);
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(0, 0, 3, h);
      g.fillRect(w / 2, 0, 3, h);
      speckle(g, w, h, 2600, ['rgba(0,0,0,0.16)', 'rgba(255,255,255,0.08)', 'rgba(120,100,80,0.12)'], 2.6);
      const grime = g.createLinearGradient(0, 0, 0, h);
      grime.addColorStop(0, 'rgba(60,50,40,0)');
      grime.addColorStop(1, 'rgba(60,50,40,0.35)');
      g.fillStyle = grime;
      g.fillRect(0, 0, w, h);
    },
    { repeat: true, aniso: 8 }
  );
}

// Worn white road paint.
export function paintTex() {
  return canvasTex(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#ecebe4';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 1500, ['rgba(90,90,92,0.5)', 'rgba(140,140,140,0.35)'], 3);
    },
    { repeat: true, aniso: 8 }
  );
}

// Cladding panels with joints; tinted per building. One repeat is 2.4 m.
export function claddingTex() {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#d9d9d9';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 2; x++) {
          g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${rand(0, 0.06)})`;
          g.fillRect(x * 128, y * 64, 128, 64);
        }
      speckle(g, w, h, 1800, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.05)'], 2.2);
      g.fillStyle = 'rgba(40,40,44,0.55)';
      for (let y = 0; y < 4; y++) g.fillRect(0, y * 64, w, 2);
      for (let x = 0; x < 2; x++) g.fillRect(x * 128, 0, 2, h);
      for (let k = 0; k < 5; k++) {
        g.fillStyle = 'rgba(60,55,50,0.07)';
        g.fillRect(rand(0, w), 0, rand(2, 6), rand(60, h)); // rain streaks
      }
    },
    { repeat: true, aniso: 8 }
  );
}

// Showroom glazing: dark glass with mullions and a hint of the interior. One repeat is 3.5 m wide.
export function shopGlassTex() {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1c2a31');
      grad.addColorStop(1, '#0f171b');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = `rgba(${Math.round(rand(120, 220))},${Math.round(rand(110, 180))},${Math.round(rand(80, 140))},${rand(0.05, 0.16)})`;
        const bh = rand(30, 120);
        g.fillRect(rand(8, w - 60), h - bh - 6, rand(20, 60), bh);
      }
      g.fillStyle = 'rgba(255,240,210,0.18)';
      for (let k = 0; k < 3; k++) g.fillRect(20 + k * 80, 26, 36, 4);
      g.fillStyle = '#0a0b0d';
      g.fillRect(0, 0, 6, h);
      g.fillRect(w / 2 - 2, 0, 4, h);
      g.fillRect(0, 0, w, 6);
      g.fillRect(0, h - 10, w, 10);
    },
    { repeat: true, aniso: 8 }
  );
}

// ---------- signage ----------

const SHOPS = [
  ['KITLI CHAI', 'ચા · નાસ્તો', '#7a2e1c', '#ffd9a0'],
  ['AMDAVADI THALI', 'pure veg · unlimited', '#1f5a3a', '#fff3d6'],
  ['GARBA LOUNGE', 'rooftop · live music', '#3a1f5e', '#ffb7e6'],
  ['PATANG CAFÉ', 'coffee · bakes', '#12404a', '#aef2ff'],
  ['MANEK MOTORS', 'premium car studio', '#101216', '#ffffff'],
  ['FAFDA JALEBI HOUSE', 'ફાફડા · જલેબી', '#8a5a0f', '#fff1c2'],
  ['SBR BISTRO', 'wood-fired kitchen', '#40201a', '#ffcf9e'],
  ['UTTARAYAN SPORTS', 'bikes · gear · fitness', '#16306a', '#d6e4ff'],
  ['RIVERFRONT GRILL', 'kebabs · tandoor', '#5a1616', '#ffd0b0'],
  ['SINDHU FOOD COURT', 'સિંધુ ફૂડ કોર્ટ', '#27421a', '#eaffc4'],
];

// Fascia sign board: 512 x 96 px for an 8 x 1.5 m board.
export function shopTex(i) {
  const [name, sub, bg, fg] = SHOPS[i % SHOPS.length];
  return canvasTex(
    512,
    96,
    (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(0, 0, w, 5);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, h - 5, w, 5);
      g.fillStyle = fg;
      g.textBaseline = 'middle';
      g.font = `700 44px ${DISPLAY}, ${GUJ}`;
      g.fillText(name, 20, h / 2 - 2, w * 0.62);
      g.font = `500 20px ${DISPLAY}, ${GUJ}`;
      g.textAlign = 'right';
      g.globalAlpha = 0.85;
      g.fillText(sub, w - 18, h / 2 + 2, w * 0.3);
    },
    { aniso: 8 }
  );
}

// Tall vertical sign pylon: 96 x 512 px.
export function pylonTex(i) {
  const [name, , bg, fg] = SHOPS[i % SHOPS.length];
  return canvasTex(
    96,
    512,
    (g, w, h) => {
      g.fillStyle = '#121316';
      g.fillRect(0, 0, w, h);
      g.fillStyle = bg;
      g.fillRect(6, 6, w - 12, 40);
      g.translate(w / 2, h / 2 + 20);
      g.rotate(-Math.PI / 2);
      g.fillStyle = fg === '#ffffff' ? '#f4f4f4' : fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 50px ${DISPLAY}`;
      g.fillText(name, 0, 2, h - 90);
    },
    { aniso: 8 }
  );
}
export const SHOP_COUNT = SHOPS.length;

const BILLBOARDS = [
  ['I ♥ AMDAVAD', 'અમદાવાદ', ['#ff7a18', '#af002d']],
  ['SINDHU BHAVAN ROAD', 'GRAND PRIX · TONIGHT', ['#0b1533', '#1d4ed8']],
  ['NITRO KEYS', 'type fast · drive faster', ['#111', '#0e7490']],
  ['NAVRATRI NIGHTS', 'ગરબા · 9 રાત', ['#6d1b7b', '#e11d48']],
];

export function billboardTex(i) {
  const [title, sub, [c0, c1]] = BILLBOARDS[i % BILLBOARDS.length];
  return canvasTex(
    512,
    256,
    (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, c0);
      grad.addColorStop(1, c1);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.beginPath();
      g.arc(w * 0.85, h * 0.2, 150, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 62px ${DISPLAY}, ${GUJ}`;
      g.fillText(title, w / 2, h * 0.42, w - 40);
      g.font = `600 30px ${DISPLAY}, ${GUJ}`;
      g.globalAlpha = 0.9;
      g.fillText(sub, w / 2, h * 0.72, w - 60);
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.lineWidth = 6;
      g.strokeRect(8, 8, w - 16, h - 16);
    },
    { aniso: 8 }
  );
}
export const BILLBOARD_COUNT = BILLBOARDS.length;

const GANTRIES = [
  [
    ['↑', 'SHILAJ', 'શીલજ'],
    ['↑', 'S.P. RING ROAD', 'એસ.પી. રિંગ રોડ'],
  ],
  [
    ['←', 'BODAKDEV', 'બોડકદેવ'],
    ['↑', 'SINDHU BHAVAN ROAD', 'સિંધુ ભવન રોડ'],
  ],
  [
    ['↑', 'THALTEJ', 'થલતેજ'],
    ['→', 'S.G. HIGHWAY', 'એસ.જી. હાઇવે'],
  ],
];

// Blue overhead direction board (city roads use blue), bilingual like the real ones.
export function gantryTex(i) {
  const rows = GANTRIES[i % GANTRIES.length];
  return canvasTex(
    1024,
    256,
    (g, w, h) => {
      g.fillStyle = '#1a4aa3';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f2f2ea';
      g.lineWidth = 8;
      g.strokeRect(10, 10, w - 20, h - 20);
      g.beginPath();
      g.moveTo(w / 2, 22);
      g.lineTo(w / 2, h - 22);
      g.lineWidth = 4;
      g.stroke();
      g.fillStyle = '#f6f6ee';
      g.textBaseline = 'middle';
      rows.forEach(([arrow, en, gu], k) => {
        const x = k * (w / 2);
        g.textAlign = 'left';
        g.font = `700 110px ${DISPLAY}`;
        g.fillText(arrow, x + 36, h / 2 + 4);
        g.textAlign = 'center';
        g.font = `600 44px ${GUJ}`;
        g.fillText(gu, x + w / 4 + 50, h * 0.33, w / 2 - 170);
        g.font = `700 50px ${DISPLAY}`;
        g.fillText(en, x + w / 4 + 50, h * 0.68, w / 2 - 170);
      });
    },
    { aniso: 8 }
  );
}
export const GANTRY_COUNT = GANTRIES.length;

export function bannerTex(text) {
  return canvasTex(
    1024,
    128,
    (g, w, h) => {
      g.fillStyle = '#0c0d12';
      g.fillRect(0, 0, w, h);
      const s = 32;
      for (let x = 0; x < w / s; x++)
        for (let y = 0; y < h / s; y++) {
          if ((x + y) % 2 === 0 && (x < 9 || x > 22)) {
            g.fillStyle = '#f4f4f4';
            g.fillRect(x * s, y * s, s, s);
          }
        }
      g.fillStyle = '#fff';
      g.font = `700 92px ${DISPLAY}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 6);
    },
    { aniso: 8 }
  );
}

export function checkerTex() {
  return canvasTex(256, 32, (g) => {
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 2; y++) {
        g.fillStyle = (x + y) % 2 ? '#e9e9e9' : '#111115';
        g.fillRect(x * 16, y * 16, 16, 16);
      }
  });
}

export function tagTex(name, colorHex) {
  return canvasTex(512, 96, (g, w, h) => {
    g.font = `700 50px ${DISPLAY}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const tw = Math.min(w - 20, g.measureText(name).width + 56);
    g.fillStyle = 'rgba(6,8,18,0.78)';
    g.beginPath();
    g.roundRect((w - tw) / 2, 12, tw, h - 24, 14);
    g.fill();
    g.strokeStyle = colorHex;
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#fff';
    g.fillText(name, w / 2, h / 2 + 3, w - 60);
  });
}
