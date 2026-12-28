import * as THREE from 'three';
import { SEA_Y, GROUND_SLAB_Y } from '../geometry/coords';
import { hashInts01 } from '../../../core/base/hash';
import { addProximityFade, type ProximityFade } from '../draw/proximity-fade';

/** Channel-packed, repeating finish atlas: grain, masonry, glaze. No network resources. */
export function finishAtlas(): THREE.DataTexture {
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  const tau = Math.PI * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n;
    const grain = Math.sin(tau * (v * 12 + 0.34 * Math.sin(tau * u + Math.sin(tau * v * 3))));
    const speck = hashInts01(x, y);
    const course = Math.floor(v * 4);
    const seam = y % 32 < 2 || (x + course * 32) % 64 < 2;
    const glaze = (y % 32) / 32;
    const i = (y * n + x) * 4;
    data[i] = 127 + 86 * grain + 32 * (speck - 0.5);
    data[i + 1] = seam ? 20 : 95 + 82 * speck;
    data[i + 2] = glaze < 0.06 ? 5 : 85 + 108 * glaze;
    data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, n, n);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export type Finish = 'house' | 'timber' | 'stone' | 'metal';

export function finishOf(key: string): Finish {
  if (/building-|facility-|^d:/.test(key)) return 'house';
  if (/stone|rock|cobble|steps/.test(key)) return 'stone';
  if (/iron|lamp/.test(key)) return 'metal';
  return 'timber';
}

// These two finishes rely on specific authored geometry. Joined fence poses use the same finish.
const surfaces = ['house', 'timber', 'stone', 'metal', 'logs', 'palisade', 'canvas', 'hedge', 'lounger', 'pier', 'moss'] as const;
export type Surface = typeof surfaces[number];

export function surfaceOf(key: string): Surface {
  if (key === 'm:decoration-stone-garden-mossy-rock') return 'moss';
  if (key === 'm:facility-station') return 'pier';
  if (key === 'm:furniture-sunflower-lounger') return 'lounger';
  if (key === 'm:decoration-green-street-patio-umbrella') return 'canvas';
  if (key.split('|')[0] === 'm:decoration-hedge-fence') return 'hedge';
  if (key === 'm:bridge-plank') return 'logs';
  if (key.split('|')[0] === 'm:outdoor-rustic-wooden-fence') return 'palisade';
  return finishOf(key);
}

export function finishMaterial(fade: ProximityFade, texture: THREE.Texture, finish: Surface, breeze = { value: new THREE.Vector2() }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  addProximityFade(mat, fade);
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'catalog-finish-v3';
  mat.onBeforeCompile = (s, renderer) => {
    compile.call(mat, s, renderer);
    s.fragmentShader = '#define HQ_SUN\n' + s.fragmentShader;
    s.uniforms.uFinish = { value: surfaces.indexOf(finish) };
    s.uniforms.uAtlas = { value: texture };
    s.uniforms.uAssetWind = breeze;
    s.vertexShader = s.vertexShader.replace('#include <common>', /* glsl */ `
      #include <common>
      uniform vec2 uAssetWind;
      uniform float uFinish;
      varying vec3 vLocalPart;
      varying vec3 vFacing;
      varying float vPatina;
    `).replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      vLocalPart = position * vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vFacing = abs(normal);
      vPatina = fract(dot(instanceMatrix[3].xz,vec2(.692,.318)));
      if (uFinish == 9. && position.z < 8.3 && position.y < .04 && (position.y > .012 || color.r < .25)) {
        // The station is anchored on sand. Drop only the feet and the
        // separate wash strips, never the toe of the boarding ramp.
        float sea = ${(SEA_Y - GROUND_SLAB_Y).toFixed(4)};
        transformed.y = sea + (position.y > .012 ? .021 : -.084);
        vLocalPart.y = transformed.y;
      }
      if (uFinish == 10.) {
        // A stable lean and a different balance of the two slabs, with both
        // feet still planted. No variation exceeds the catalog envelope.
        float slab = smoothstep(-.18,.19,position.x);
        float lift = mix(vPatina,1.-vPatina,slab);
        transformed.y *= .66 + .34*lift;
        transformed.x *= .84 + .16*fract(vPatina*3.1);
        transformed.z *= .82 + .10*lift;
        transformed.z += .13*position.y*(vPatina-.5);
      }
      if (uFinish == 6.) {
        // Wind travels across the valance, with the mast, finial and ribs fixed.
        float rim = smoothstep(.75,1.19,length(vLocalPart.xz))*smoothstep(1.1,1.9,vLocalPart.y);
        float yaw = dot(instanceMatrix[3].xz,vec2(.48,.32))+uAssetWind.x*1.72;
        transformed.y += rim*uAssetWind.y*.029*sin(yaw+dot(vLocalPart.xz,vec2(2.,1.3)));
      }
    `);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `
      #include <common>
      varying vec3 vLocalPart;
      varying vec3 vFacing;
      varying float vPatina;
      uniform sampler2D uAtlas;
      uniform float uFinish;
    `).replace('#include <color_fragment>', /* glsl */ `
      #include <color_fragment>
      vec2 craftUV = vFacing.y > max(vFacing.x,vFacing.z) ? vLocalPart.xz :
        vec2(vFacing.x > vFacing.z ? vLocalPart.z : vLocalPart.x, vLocalPart.y);
      bool logDeck = uFinish == 4.;
      bool fence = uFinish == 5.;
      // Longitudinal fibres on crosswise logs and upright fence stakes, even on mirrored joins.
      if (logDeck) craftUV = vLocalPart.zx;
      if (fence) craftUV = vec2(vLocalPart.y, dot(vLocalPart.xz,vec2(.76,.65)));
      vec3 detail = texture2D(uAtlas, craftUV + vec2(vPatina,0.)).rgb - .5;
      vec3 c = diffuseColor.rgb;
      bool glaze = uFinish == .0 && c.g > c.r * 1.28 && c.b > c.r;
      bool wood = logDeck || fence || uFinish == 1. || (uFinish == .0 && c.r > c.g * 1.52);
      bool glassPane = glaze && c.b > c.g * 1.18;
      float grain = glaze ? detail.b * .11 : wood ? detail.r * .38 : uFinish == 3. ? .0 : detail.g * .18;
      if (uFinish == 6.) grain = c.g > c.r ? detail.g * .032 : detail.r * .21;
      float ground = smoothstep(-.025,.29,vLocalPart.y);
      // Deck timbers sit below their local origin, so ground-level occlusion applied
      // to the entire bridge would turn even the exposed cut faces dark brown.
      if (logDeck) {
        ground = smoothstep(-.32,-.075,vLocalPart.y);
        // Cross-cut wood has no longitudinal striations. Shape the round barrel
        // toward a warm top highlight without flattening the lit cut ends.
        grain *= vFacing.z > .98 ? .0 : .25;
        if (vFacing.z < .6 && vLocalPart.y < .29)
          diffuseColor.rgb *= mix(.72,1.06,smoothstep(.15,.96,vFacing.y));
      }
      if (fence) {
        float cap = smoothstep(.14,.26,c.r);
        diffuseColor.rgb = mix(vec3(.268,.123,.056),vec3(.65,.365,.151),cap);
        ground = smoothstep(.01,.22,vLocalPart.y);
      }
      if (uFinish == 6. && c.g > c.r && vLocalPart.y > 1.35) {
        float reach = length(vLocalPart.xz);
        float wedge = atan(vLocalPart.z,vLocalPart.x)*1.27324;
        float cord = abs(fract(wedge+.5)-.5)*reach;
        float aa = max(.004,fwidth(reach));
        float stitch = 1.-smoothstep(.008,.019+aa,cord);
        float piping = 1.-smoothstep(.012,.032+aa,abs(reach-1.168));
        diffuseColor.rgb *= mix(vec3(.76,.86,.89),vec3(1.2,1.08,.81),vPatina);
        diffuseColor.rgb += vec3(.112,.102,.056)*min(1.,stitch+.83*piping);
      }
      if (uFinish == 7.) {
        // Keep the original joined fence geometry and available picking
        // area. Its rectangular root block reads as a low layer of leaves.
        if (c.r > c.g) diffuseColor.rgb = vec3(.061,.132,.021);
        else diffuseColor.rgb *= mix(vec3(.82,.94,1.06),vec3(1.22,1.13,.85),vPatina);
        grain = detail.r * .033;
      }
      if (uFinish == 8. && vLocalPart.y > .49) {
        // Keep the sunflower print, with a fine linen weave and slight
        // differences in the bleaching of the upholstery between seats.
        grain = detail.g * .092;
        diffuseColor.rgb *= mix(vec3(.98,.9,.84),vec3(1.04,1.09,1.16),vPatina);
      }
      if (uFinish == 9.) {
        // Restrict fibres to the deck. The station vehicle and painted
        // steel trim should never pick up the grain of the boards below.
        grain = c.r > c.b && vLocalPart.y < 1.08 ? detail.r * .125 : .0;
        if (vLocalPart.z < 8.3 && vLocalPart.y < .08 && c.g < .34) {
          float tide = ${(SEA_Y - GROUND_SLAB_Y).toFixed(4)} + .135 + .025*sin(19.*vLocalPart.x + 17.*vLocalPart.z);
          diffuseColor.rgb *= mix(vec3(.36,.51,.56),vec3(1.),smoothstep(tide-.028,tide+.025,vLocalPart.y));
        }
        // Distant LOD retains the original smooth slab. Keep it wood coloured.
        if (c.r > .75 && c.g > .51 && c.b < .025) diffuseColor.rgb = vec3(.51,.22,.12);
      }
      if (uFinish == 10.) {
        grain = detail.g*.25;
        if (c.g > c.r) diffuseColor.rgb *= mix(vec3(.85,.97,.79),vec3(1.29,1.18,.94),vPatina);
        else diffuseColor.rgb *= mix(vec3(.88,.91,1.05),vec3(1.08,1.04,.93),vPatina);
      }
      if (glassPane) {
        float glint = smoothstep(.90,.985,cos(8. * (craftUV.x + .54 * craftUV.y)));
        diffuseColor.rgb = mix(c * (.75 + .28 * sin(4. * craftUV.y)), vec3(.65,.89,.94), .4 * glint);
      }
      diffuseColor.rgb *= (1. + grain) * mix(vec3(.70,.65,.64),vec3(1.),ground) * (.955 + .09*vPatina);
    `).replace('#include <opaque_fragment>', /* glsl */ `
      float sheen = pow(1.0 - abs(dot(normal,normalize(vViewPosition))), 3.);
      outgoingLight += vec3(1.,.90,.72) * sheen * (glaze || uFinish == 3. ? .16 : .034);
      if (glassPane) {
        // Reflect a cool strip of sky above warm ground. The diagonal glint
        // moves across the opening as the viewer passes the window.
        vec3 viewRay = normalize(vViewPosition);
        float strip = dot(craftUV,vec2(.74,.41)) + dot(viewRay,vec3(.21,.08,-.17));
        float lightBand = 1.-smoothstep(.014,.074,abs(fract(strip)-.5));
        float upper = smoothstep(.79,2.27,vLocalPart.y);
        outgoingLight += mix(vec3(.07,.036,.012),vec3(.044,.158,.194),upper)
          + vec3(.17,.24,.24)*lightBand;
      }
      #ifdef USE_FOG
        float nightLight = 1.-smoothstep(.06,.22,fogColor.g);
        if (glassPane) outgoingLight = mix(outgoingLight, vec3(1.,.55,.124), .86*nightLight);
        if (uFinish == .0 && !glaze) {
          // Warm bounce under the projecting porch and on upward-facing steps.
          float apron = 1.-smoothstep(.05,.65,abs(vLocalPart.y));
          outgoingLight += c * vec3(.20,.123,.064)*(.28+apron*vFacing.y);
        }
      #endif
      if (uFinish == 9.) {
        if (vLocalPart.y < -.18 && c.g > .7) outgoingLight += vec3(.34,.55,.53);
        // Sky reflection on the rolled steel edges, cool water bounce on
        // the shadowed faces under the deck. Leave the painted wood matte.
        if (c.b > c.r*1.3) outgoingLight += vec3(.024,.058,.117)*(.72+.8*sheen);
        outgoingLight += vec3(.014,.039,.052)*(1.-smoothstep(.1,.86,vLocalPart.y));
      }
      if (logDeck && vFacing.z > .98 && c.r > .86) outgoingLight += c * .12;
      if (uFinish == 3. && c.r > .73 && c.g > .56) outgoingLight += c * .65;
      #include <opaque_fragment>
    `);
  };
  return mat;
}
