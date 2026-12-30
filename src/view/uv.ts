import * as THREE from 'three'

/** The UV torch: where it's pointing, how wide, and how bright. Shared by everything that glows. */
export const torch = { uTorch: { value: new THREE.Vector4(0, 0, 0, 0.9) }, uTorchOn: { value: 0 } }

/** Adds a scorpion's glow to a material. `amount` is GLSL for how much this fragment glows. */
export function glows(shader: THREE.WebGLProgramParametersWithUniforms, amount: string, declare = '') {
  Object.assign(shader.uniforms, torch)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vTorchAt;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvTorchAt = (modelMatrix * vec4(transformed, 1.0)).xyz;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vTorchAt;\nuniform vec4 uTorch;\nuniform float uTorchOn;\n${declare}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lit = uTorchOn * smoothstep(uTorch.w, uTorch.w * 0.35, distance(vTorchAt, uTorch.xyz));
      totalEmissiveRadiance += lit * (${amount}) * vec3(0.03, 0.85, 0.62) * (0.55 + 0.45 * abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))));`)
}
