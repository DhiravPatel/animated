// Camera motion blur, the way a real shutter does it: each pixel is smeared along the path
// it travelled since the last frame. The two cars move with the camera, so they stay sharp.
import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

export class MotionBlurPass extends Pass {
  constructor(camera) {
    super();
    this.camera = camera;
    this.shutter = 0;
    this.prev = new THREE.Matrix4();
    this.now = new THREE.Matrix4();
    this.fresh = true;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        inv: { value: new THREE.Matrix4() },
        prev: { value: new THREE.Matrix4() },
        shutter: { value: 0 },
        cars: { value: [new THREE.Vector3(), new THREE.Vector3()] },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tColor, tDepth;
        uniform mat4 inv, prev;
        uniform float shutter;
        uniform vec3 cars[2];
        vec3 worldAt(vec2 uv) {
          vec4 p = inv * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0);
          return p.xyz / p.w;
        }
        bool onCar(vec3 p) {
          for (int i = 0; i < 2; i++) {
            vec3 d = abs(p - cars[i] - vec3(0.0, 0.86, 0.0));
            if (d.x < 1.15 && d.y < 0.83 && d.z < 2.5) return true;
          }
          return false;
        }
        void main() {
          vec4 base = texture2D(tColor, vUv);
          vec3 w = worldAt(vUv);
          if (shutter <= 0.0 || onCar(w)) { gl_FragColor = base; return; }
          vec4 q = prev * vec4(w, 1.0);
          vec2 vel = (vUv - (q.xy / q.w * 0.5 + 0.5)) * shutter;
          if (q.w <= 0.0) vel = vec2(0.0);
          float l = length(vel);
          vel *= min(1.0, 0.07 / max(l, 1e-6));
          if (l < 0.0006) { gl_FragColor = base; return; }
          float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
          vec4 sum = base;
          float n = 1.0;
          for (int i = 0; i < 12; i++) {
            vec2 u = vUv + vel * ((float(i) + 0.5 + j) / 12.0 - 0.5);
            if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0 || onCar(worldAt(u))) continue;
            sum += texture2D(tColor, u);
            n += 1.0;
          }
          gl_FragColor = sum / n;
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  setCars(list) {
    list.forEach((p, i) => this.material.uniforms.cars.value[i].copy(p));
  }

  render(renderer, writeBuffer, readBuffer) {
    const u = this.material.uniforms;
    const cam = this.camera;
    this.now.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (this.fresh) this.prev.copy(this.now);
    this.fresh = false;
    u.tColor.value = readBuffer.texture;
    u.tDepth.value = readBuffer.depthTexture;
    u.inv.value.copy(this.now).invert();
    u.prev.value.copy(this.prev);
    u.shutter.value = this.shutter;
    this.prev.copy(this.now);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.quad.dispose();
  }
}
