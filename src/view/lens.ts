import * as THREE from 'three'

/** Draws the scene to a buffer, then blurs what's nearer or further than the subject, as a macro lens does */
export class Lens {
  private readonly target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })
  private readonly material = new THREE.ShaderMaterial({
    uniforms: {
      tColour: { value: null }, tDepth: { value: null }, near: { value: 0.1 }, far: { value: 100 },
      focus: { value: 5 }, amount: { value: 0 }, aspect: { value: 1 }, dim: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tColour; uniform sampler2D tDepth;
      uniform float near, far, focus, amount, aspect, dim;
      float away(vec2 uv) { float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }
      float blurAt(float z) { return min(1.0, abs(1.0 - focus / z) * amount); }
      // Pairs on opposite sides cancel on a slope. Ignore depth jumps
      // beyond the local neighbourhood, so silhouettes don't get halos.
      float horizon(float dz, float radius) {
        return dz * inversesqrt(dz * dz + radius * radius)
          * (1.0 - smoothstep(3.0, 7.0, abs(dz) / radius));
      }
      float contact(float z) {
        float shade = 0.0;
        for (int i = 0; i < 6; i++) {
          float a = float(i) * 1.570796 + floor(float(i) * 0.5) * 0.91;
          float r = 0.004 * exp2(floor(float(i) * 0.5));
          vec2 stepUV = vec2(cos(a) / aspect, sin(a)) * r;
          float span = r * z * 0.574;
          float pair = horizon(z - away(vUv + stepUV), span)
                     + horizon(z - away(vUv - stepUV), span);
          shade += max(0.0, pair - 0.075);
        }
        return 1.0 - min(0.49, shade * 0.105);
      }
      void main() {
        vec3 sum = texture2D(tColour, vUv).rgb;
        float total = 1.0, visibility = 1.0;
        if (amount > 0.0) {
          float z = away(vUv), own = blurAt(z);
          if (own < 0.55) visibility = mix(contact(z), 1.0, smoothstep(0.12, 0.55, own));
          for (int i = 0; i < TAPS; i++) {
            float r = sqrt((float(i) + 0.5) / float(TAPS)), a = float(i) * 2.399963;
            vec2 uv = vUv + vec2(cos(a) / aspect, sin(a)) * r * 0.014;
            float zs = away(uv);
            // What's behind can't smear over something sharp in front of it
            float reach = zs > z + 0.1 ? min(blurAt(zs), own) : blurAt(zs);
            float w = smoothstep(r - 0.18, r + 0.04, reach);
            if (w == 0.0) continue;
            sum += min(texture2D(tColour, uv).rgb, vec3(6.0)) * w;
            total += w;
          }
        }
        vec3 c = sum * visibility / total;
        vec2 q = vUv - 0.5;
        c *= 1.0 - dot(q, q) * 0.62;
        c *= 1.0 - dim;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      }`,
    depthTest: false, depthWrite: false,
  })
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  /** Kept below 1 when time is short */
  dim = 0

  constructor(mobile: boolean) {
    this.target.samples = mobile ? 2 : 4
    this.material.defines = { TAPS: mobile ? 16 : 30 }
    this.target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  setSize(w: number, h: number) { this.target.setSize(w, h) }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number, amount: number) {
    renderer.setRenderTarget(this.target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    const u = this.material.uniforms
    u.tColour!.value = this.target.texture
    u.tDepth!.value = this.target.depthTexture
    u.near!.value = camera.near
    u.far!.value = camera.far
    u.focus!.value = focus
    u.amount!.value = amount
    u.aspect!.value = camera.aspect
    u.dim!.value = this.dim
    renderer.render(this.scene, this.camera)
  }
}
