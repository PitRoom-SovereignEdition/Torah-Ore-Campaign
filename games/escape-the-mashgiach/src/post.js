// One full-screen pass: film grain, vignette, chromatic aberration, scare distortion,
// brightness/gamma, flashes and fades. The scene renders into a linear render target first.
import * as THREE from 'three';

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    const gl = renderer.getContext();
    const half = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float');
    this.rt = new THREE.WebGLRenderTarget(4, 4, {
      type: half ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      samples: 0,
    });
    if (!half) this.rt.texture.colorSpace = THREE.SRGBColorSpace;
    this.rt.texture.minFilter = THREE.LinearFilter;
    this.rt.texture.magFilter = THREE.LinearFilter;
    this.rt.texture.generateMipmaps = false;
    this.uniforms = {
      tDiffuse: { value: this.rt.texture },
      uTime: { value: 0 }, uGrain: { value: 0.05 }, uVignette: { value: 1 }, uAberr: { value: 0 },
      uDistort: { value: 0 }, uBright: { value: 1 }, uFlash: { value: 0 }, uFade: { value: 0 },
      uRed: { value: 0 }, uDesat: { value: 0.25 }, uRes: { value: new THREE.Vector2(4, 4) }, uWarp: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        precision highp float;
        uniform sampler2D tDiffuse; uniform float uTime, uGrain, uVignette, uAberr, uDistort, uBright, uFlash, uFade, uRed, uDesat, uWarp;
        uniform vec2 uRes; varying vec2 vUv;
        float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
        vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
        void main(){
          vec2 uv = vUv;
          vec2 d = uv - 0.5;
          // scare distortion: horizontal tearing and a wobble
          float tear = step(0.92, hash(vec2(floor(uv.y * 40.0), floor(uTime * 24.0)))) * uDistort;
          uv.x += (hash(vec2(floor(uTime * 30.0), floor(uv.y * 80.0))) - 0.5) * 0.06 * tear;
          uv += d * sin(uTime * 3.0 + length(d) * 12.0) * 0.012 * (uDistort + uWarp);
          float ab = uAberr * 0.006 + uDistort * 0.012;
          vec3 col;
          col.r = texture2D(tDiffuse, uv + d * ab).r;
          col.g = texture2D(tDiffuse, uv).g;
          col.b = texture2D(tDiffuse, uv - d * ab).b;
          col *= uBright;
          float l = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(col, vec3(l), uDesat);
          col = mix(col, vec3(l * 1.3, l * 0.35, l * 0.3), uRed);
          col = toSRGB(col);
          float v = smoothstep(0.95, 0.2, length(d * vec2(1.0, 0.9)) * uVignette * 1.15);
          col *= mix(0.12, 1.0, v);
          float n = hash(uv * uRes + fract(uTime * 7.13) * 100.0) - 0.5;
          col += n * uGrain;
          col = mix(col, vec3(0.92, 0.94, 1.0), uFlash);
          col *= 1.0 - uFade;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scale = 1;
  }
  setSize(w, h, pixelRatio) {
    const W = Math.max(2, Math.floor(w * pixelRatio)), H = Math.max(2, Math.floor(h * pixelRatio));
    this.rt.setSize(W, H);
    this.uniforms.uRes.value.set(W, H);
  }
  render(scene, camera) {
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
  }
}
