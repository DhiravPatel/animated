// Tyre smoke and dust: soft grey puffs that swell, drift and thin out.
import * as THREE from 'three';
import { canvasTex, rand } from './textures.js';

function puffTex() {
  const t = canvasTex(256, 256, (g) => {
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * 62;
      const x = 128 + Math.cos(a) * d;
      const y = 128 + Math.sin(a) * d;
      const r = rand(22, 58);
      const l = Math.floor(rand(205, 255));
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(${l},${l},${l},0.12)`);
      grad.addColorStop(1, `rgba(${l},${l},${l},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
    }
  });
  t.userData.shared = true;
  return t;
}

export class Smoke {
  constructor(scene, n = 70) {
    const map = puffTex();
    this.cursor = 0;
    this.puffs = Array.from({ length: n }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xb9b3a8, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false;
      s.renderOrder = 4;
      scene.add(s);
      return { s, life: 0, max: 1, v: new THREE.Vector3(), size: 1, grow: 1, alpha: 0.4, spin: 0 };
    });
  }

  emit(x, y, z, { count, size, grow, life, alpha }) {
    for (let i = 0; i < count; i++) {
      const p = this.puffs[this.cursor];
      this.cursor = (this.cursor + 1) % this.puffs.length;
      p.s.position.set(x + rand(-0.15, 0.15), y, z + rand(-0.2, 0.9));
      p.v.set(rand(-0.7, 0.7), rand(0.25, 0.9), rand(0.2, 1.6));
      p.s.material.rotation = rand(0, 6.28);
      Object.assign(p, { life: life * rand(0.6, 1), size: size * rand(0.7, 1.2), grow, alpha, spin: rand(-0.5, 0.5) });
      p.max = p.life;
      p.s.visible = true;
    }
  }

  update(dt) {
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.s.visible = false;
        continue;
      }
      const k = 1 - p.life / p.max;
      p.v.multiplyScalar(Math.exp(-dt * 1.4));
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(p.size + p.grow * Math.sqrt(k));
      p.s.material.rotation += p.spin * dt;
      p.s.material.opacity = p.alpha * Math.min(1, k * 8) * (1 - k) ** 1.6;
    }
  }
}
