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
        // Only modulate the local fold. Flower and pollen colours belong
        // to the catalog, including when the basket moves to another plot.
        if (aBouquet.y==1.) vColor.rgb *= .64+.47*vBasket.z;
        if (aBouquet.y<0.) vColor.rgb *= .88+.21*vBasket.z;
      `);
    s.fragmentShader = '#define HQ_SUN\n#define CLOUD_TIME uAssetWind.x\nuniform vec2 uAssetWind;\n'
      + shared + s.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        // A pair of staggered wicker courses crosses the straight boards,
        // stopping short of the painted flower clasp and the golden rim.
        vec3 tub = vBasketPoint;
        float run = 8.*(tub.x+tub.z);
        float width = clamp(fwidth(run),.01,.62);
        float row = (tub.y-.06)*17.;
        float visible = 1.-smoothstep(.21,.60,max(width,fwidth(row)));
        if (tub.y<.46 && vBasket.y==0. && diffuseColor.r>diffuseColor.g) {
          float thread = abs(fract(run+.5*floor(row))-.5);
          float seam = (1.-smoothstep(.02,.088+width,thread))*visible;
          float twine = smoothstep(.12,.46,thread)-.5;
          float wicker = smoothstep(.06,.105,tub.y)*(1.-smoothstep(.285,.30,tub.y));
          // Return light on the upper half of each existing strand.
          // Let it fall off rapidly in the recess below the next one.
          float crown = fract(row);
          float roll = smoothstep(.01,.73,crown)-smoothstep(.78,.99,crown);
          float binding = 1.-smoothstep(.0,.064,abs(tub.y-.293));
          diffuseColor.rgb *= 1.+wicker*(visible*(.32*twine+.42*(roll-.46))-.47*seam)-.27*binding;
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
