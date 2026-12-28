import type { Material } from 'three';

/** Break up only the transparent strip of a road. Both ends of the feather retain their
 * original opacity, and tile coordinates and the logical silhouette stay unchanged. */
const edge = /* glsl */ `
{
  float a = diffuseColor.a;
  vec2 p = vRoadPoint;
  float detail = 1.0 - smoothstep(.02, .09, length(fwidth(p)));
  float wave = sin(p.x * 29.0 + sin(p.y * 18.0)) * cos(p.y * 31.0 - sin(p.x * 13.0));
  float margin = 4.0 * a * (1.0 - a);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.32,.215,.101), margin * .43);
  diffuseColor.a = smoothstep(.04,1.0,a + margin * (.29 * wave * detail - .14));
}
`;

/** Ease the road's interpolated feather at both the transparent edge and opaque interior. */
export function softenRoadEdge(material: Material, preview = false): void {
  material.onBeforeCompile = (shader) => {
    if (preview) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRoadPoint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadPoint = (modelMatrix * vec4(transformed, 1.)).xz;');
      shader.fragmentShader = '#define HQ_SUN 1\n' + shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoadPoint;');
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n' + (preview ? edge : 'diffuseColor.a = smoothstep( 0.0, 1.0, diffuseColor.a );'),
    );
  };
  material.customProgramCacheKey = () => preview ? 'road-edge-ground' : 'road-edge';
}
