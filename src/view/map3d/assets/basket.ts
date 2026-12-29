import * as THREE from 'three';
import { addProximityFade, type ProximityFade } from '../draw/proximity-fade';

// All eight stems turn as a group around the soil centre. The different
// heights on one side belong to individual shoots, including all petals,
// centres and their stalks. Do not rotate the tub or its surface ornament.
export function poseBasket(vertex: string): string {
  return vertex.replace('void main() {', /* glsl */ `
    attribute vec3 aBouquet;
    void main() {
      float plot = fract(dot(instanceMatrix[3].xz,vec2(.2763932,.437512)));
      float shoot = fract(3.71*plot+.382*aBouquet.x);
      float rise = .84+.16*shoot;
      float angle = 6.2831853*plot;
      mat2 turn = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  `).replace('#include <begin_vertex>', /* glsl */ `
    #include <begin_vertex>
    if (aBouquet.x>.5) {
      transformed.xz = turn*transformed.xz;
      transformed.xz *= .497/max(.497,length(transformed.xz));
      transformed.y = .4+(transformed.y-.4)*rise;
    }
  `);
}

export function basketMaterial(fade: ProximityFade, breeze: {value: THREE.Vector2}) {
  const mat = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  addProximityFade(mat,fade);
  const base = mat.onBeforeCompile;
  mat.customProgramCacheKey = ()=>'daisy-basket';
  mat.onBeforeCompile = (s,renderer)=>{
    base.call(mat,s,renderer);
    s.uniforms.uAssetWind = breeze;
    const shared = 'varying vec3 vBasket;\nvarying vec3 vBasketPoint;\n';
    s.vertexShader = shared + poseBasket(s.vertexShader)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        #include <beginnormal_vertex>
        vBasket = vec3(plot,aBouquet.y,aBouquet.z*.01);
        vBasketPoint = position;
        if (aBouquet.x>.5) {
          objectNormal.xz = turn*objectNormal.xz;
          objectNormal.y /= rise;
        }
        if (aBouquet.y==1.) {
          // A dominant colour per basket, with one or two contrasting
          // clusters and a pale rim on each petal.
          float dye = fract(plot+.31*(shoot-.5));
          vec3 pigment = dye < .28 ? vec3(.97,.26,.18) : dye < .51 ?
            vec3(.56,.21,.81) : dye < .76 ? vec3(.13,.63,.82) : vec3(.99,.61,.085);
          float rim = smoothstep(.56,1.,vBasket.z);
          vColor.rgb = mix(vColor.rgb,pigment,.68)*(.64+.47*vBasket.z);
          vColor.rgb = mix(vColor.rgb,vec3(1.,.84,.65),rim*.27);
        } else if (aBouquet.y==2.) {
          vColor.rgb = mix(vec3(.68,.24,.015),vec3(.94,.62,.041),shoot);
        } else if (aBouquet.y<0.) {
          vColor.rgb *= vec3(.85,1.06,.73)*(.88+.21*vBasket.z);
        }
      `);
    s.fragmentShader = '#define HQ_SUN\n#define CLOUD_TIME uAssetWind.x\nuniform vec2 uAssetWind;\n'
      + shared + s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        // A pair of staggered wicker courses crosses the straight boards,
        // stopping short of the painted flower clasp and the golden rim.
        vec3 tub = vBasketPoint;
        float run = 8.*(tub.x+tub.z);
        float width = clamp(fwidth(run),.01,.62);
        if (tub.y<.46 && vBasket.y==0. && diffuseColor.r>diffuseColor.g) {
          float row = floor((tub.y-.06)*17.);
          float thread = abs(fract(run+.5*row)-.5);
          float seam = (1.-smoothstep(.02,.088+width,thread))*(1.-smoothstep(.15,.48,width));
          float twine = smoothstep(.12,.46,thread)-.5;
          float wicker = smoothstep(.06,.105,tub.y)*(1.-smoothstep(.285,.30,tub.y));
          diffuseColor.rgb *= mix(vec3(.94,.76,.72),vec3(1.17,1.19,1.07),vBasket.x);
          diffuseColor.rgb *= 1.+wicker*(.225*twine-.36*seam);
          diffuseColor.rgb *= .69+.31*smoothstep(.025,.175,tub.y);
        }
      `).replace('#include <opaque_fragment>', /* glsl */ `
        // Back-lit margins carry the petal hue through the shadow,
        // while the recessed throat and the centre remain saturated.
        if (vBasket.y>.5 && vBasket.y<1.5) {
          float rim = smoothstep(.13,.98,vBasket.z);
          outgoingLight += reflectedLight.indirectDiffuse*vec3(.55,.41,.48)*rim;
          #if NUM_DIR_LIGHTS > 0
            float through = smoothstep(-.24,.76,-dot(normal,directLight.direction));
            outgoingLight += diffuseColor.rgb*directLight.color*rim*(.055+.213*through);
          #endif
        }
        #include <opaque_fragment>
      `);
  };
  return mat;
}
