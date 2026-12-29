import { coachFinish } from './station-bus';
import { marketFinish } from './market-finish';
import { PLANTER } from './sprouting-pot';
import * as THREE from 'three';
import { PAVILION } from './district';
import { bridgeSurface, PORCH_HEIGHT, DOOR_STEP_HEIGHT } from './joinery';
import { SEA_Y, GROUND_SLAB_Y } from '../geometry/coords';
import { hashInts01 } from '../../../core/base/hash';
import { applyDepthRank } from '../draw/depth-rank';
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

// Indices are the shader’s uFinish values. Joined fence poses use the same finish.
const surfaces = ['house', 'timber', 'stone', 'metal', 'logs', 'palisade', 'canvas', 'hedge', 'lounger', 'pier', 'moss', 'villa', 'bench', 'pavilion', 'stall', 'planter', 'display', 'basket'] as const;
// Lightwood uses the timber finish but needs its own bounds when fading.
export type Surface = typeof surfaces[number] | 'span';

export function surfaceOf(key: string): Surface {
  if (key === 'm:furniture-daisy-flower-stand') return 'display';
  if (key === 'm:greenery-colorful-daisy-box') return 'basket';
  if (key === 'm:furniture-food-stall' || key === 'm:furniture-bazaar-stall') return 'stall';
  if (key === 'm:'+PLANTER) return 'planter';
  if (key === 'm:'+PAVILION) return 'pavilion';
  if (key === 'm:decoration-stone-garden-mossy-rock') return 'moss';
  if (key === 'm:furniture-park-bench') return 'bench';
  if (key === 'm:building-myhouse') return 'villa';
  if (key === 'm:facility-station') return 'pier';
  if (key === 'm:furniture-sunflower-lounger') return 'lounger';
  if (key === 'm:decoration-green-street-patio-umbrella') return 'canvas';
  if (key.split('|')[0] === 'm:decoration-hedge-fence') return 'hedge';
  const bridge = bridgeSurface(key);
  if (bridge) return bridge;
  if (key.split('|')[0] === 'm:outdoor-rustic-wooden-fence') return 'palisade';
  return finishOf(key);
}

// Only the pier program needs a cutout. Preserve early depth rejection
// for all other objects sharing the catalog shader.
const wake = /* glsl */ `
      if (vFacing.z < -.5) {
        vec2 p = vLocalPart.xz;
        float phase = uAssetWind.x * 1.68 + 2.27 * p.x;
        float swell = sin(phase + p.y*8.);
        float chop = sin(p.x*23. + p.y*18. - phase*1.31);
        float edge;
        float band;
        float openness = 0.;
        if (vFacing.z < -1.5) {
          // The wave splits at each bearing. Its broad curling lip
          // encloses dark gaps over the water in the lee of the pier.
          float x = abs(p.x);
          float dx = min(abs(x-3.82),min(abs(x-5.86),abs(x-1.69)));
          float span = smoothstep(.18,1.045,dx);
          float arc = 5.988 - .176*span + .062*swell + .024*chop;
          edge = abs(p.y-arc);
          band = mix(.296,.183,span) * (1.+.16*swell+.105*chop);
          band *= smoothstep(1.36,1.71,x)*(1.-smoothstep(5.93,6.22,x));
          // Shear the returning film by distance to the closest pile.
          // Fold the small bubbles over wider pockets in its lee.
          float lee = sin(dx*6.48+phase*.73+p.y*4.3);
          float air = sin(p.x*11.2-p.y*10.7+phase+1.62*lee+.85*chop);
          float bubble = sin(p.y*32.1+p.x*19.37+1.41*air-swell);
          openness = smoothstep(.32,.82,.63*air+.28*chop+.31*lee+.32*bubble)
            * (1.-smoothstep(.36,.97,edge/max(.02,band)));
          band *= .90+.16*lee+.12*bubble;
        } else {
          // A rounded collar follows the wet timber face. Allow a
          // little more width on the inside pair of smaller carriers.
          vec2 delta = abs(vFacing.xy) - .204;
          edge = length(max(delta,0.)) + min(max(delta.x,delta.y),0.) - .068;
          band = .078 + .016*swell + .012*chop;
        }
        float crest = 1.-smoothstep(band*.46,band+.018,edge);
        float trail = 1.-smoothstep(.007,.031,abs(edge-band-.055-.021*swell));
        float foam = max(crest*(1.-openness),trail*smoothstep(-.55,.59,chop+swell));
        if (foam < .13 || band < .01) discard;
        vec3 froth = mix(vec3(.14,.31,.47),vec3(.47,.72,.92),.52+.21*chop+.23*swell);
        diffuseColor.rgb = mix(vec3(.016,.082,.155),froth,foam);
      }
`;

export function finishMaterial(fade: ProximityFade | undefined, texture: THREE.Texture, finish: Surface, breeze = { value: new THREE.Vector2() }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // Only undistorted finishes may use their actual local box in the
  // colour pass. Keep wind, the pier wash and leaning rocks on swept bounds.
  mat.userData.rigidCatalog = finish !== 'pier' && finish !== 'moss' && finish !== 'canvas' && finish !== 'stall' && finish !== 'planter';
  const span = finish === 'logs' || finish === 'span';
  if (fade) addProximityFade(mat, fade, span ? 'box' : 'sphere');
  else mat.onBeforeCompile = applyDepthRank;
  const compile = mat.onBeforeCompile;
  const market = finish === 'stall' || finish === 'planter' || finish === 'display' || finish === 'basket';
  // Eliminate unused timber, metal and foliage code for the busiest
  // beach meshes. The constant and cache key must always change together.
  const fixed = finish === 'span' || (!!fade && span) || finish === 'house' || finish === 'villa' || finish === 'pier'
    || finish === 'canvas' || finish === 'lounger' || finish === 'bench';
  mat.customProgramCacheKey = () => (fade ? '' : 'solid-') + (market ? 'catalog-market' : fixed ? 'catalog-finish-' + finish : 'catalog-finish-v4');
  mat.onBeforeCompile = (s, renderer) => {
    compile.call(mat, s, renderer);
    s.fragmentShader = '#define HQ_SUN\n#define CLOUD_TIME uAssetWind.x\n' + s.fragmentShader;
    if (finish === 'pier') s.fragmentShader = '#define HQ_PIER\n' + s.fragmentShader;
    s.uniforms.uFinish = { value: finish === 'villa' ? 0 : surfaces.indexOf(finish === 'span' ? 'timber' : finish) };
    s.uniforms.uAtlas = { value: texture };
    s.uniforms.uAssetWind = breeze;
    s.vertexShader = s.vertexShader.replace('#include <common>', /* glsl */ `
      #include <common>
      uniform vec2 uAssetWind;
      uniform float uFinish;
      varying vec3 vLocalPart;
      varying vec3 vFacing;
      varying float vPatina;
      ${finish === 'span' ? 'varying vec2 vSlat;' : ''}
    `).replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      vLocalPart = position * vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vFacing = abs(normal);
      vPatina = fract(dot(instanceMatrix[3].xz,${market ? 'vec2(.267,.432)' : 'vec2(.692,.318)'}));
      ${finish === 'span' ? `
      // The fourteen garden planks span the unscaled local X axis.
      // Include only their top faces, never the handrails and posts.
      float pitch = length(instanceMatrix[0].xyz)/14.;
      vSlat = vec2(position.x*14.+7., abs(abs(position.z)-.44)<.001 && normal.y>.4 ? pitch : 0.);
      ` : ''}
      ${finish === 'house' ? `
      // A stable warm/cool stain on each plot. Keep the glazing neutral
      // and let the light on the blades carry the tone into the eaves.
      #ifdef USE_COLOR
        float stain = vPatina-.5;
        float coat = smoothstep(.65,1.95,position.y)*step(color.b,color.g*1.16);
        vColor.rgb *= vec3(1.)+vec3(.39,.13,-.31)*stain*coat;
        // Keep a cool, mossy patch on one flank of the folded leaves.
        // Seed its position separately from the timber stain, so adjacent
        // plots do not echo the same stripe. Exclude glass and door frames.
        float foliage = smoothstep(.04,.18,color.g-color.b)
                        * smoothstep(-.12,.045,color.g-color.r)
                        * smoothstep(1.48,2.42,position.y);
        float leafSite = fract(dot(instanceMatrix[3].xz,vec2(.271,.181)));
        vec2 bank = position.xz * vec2(.38,.33) - vec2(1.25*leafSite-.625,stain);
        float moss = 1. - smoothstep(.05,.92,dot(bank,bank));
        vColor.rgb *= 1. + foliage * mix(vec3(.15,.07,-.09),vec3(-.34,-.09,.38),moss);
      #endif
      ` : ''}
      if (uFinish == 4. && abs(position.z) > .45 && abs(normal.z) > .98 && color.r > .98) {
        // End-grain coordinates in unstretched bridge space. The station at
        // each bank rises above the catenary by the same amount as the logs.
        float pitch = .9 / 16.;
        float logIndex = floor(position.x / pitch);
        float stepIn = 7.5 - abs(logIndex + .5);
        float rise = stepIn < .5 ? .121 : stepIn < 1.5 ? .084 : stepIn < 2.5 ? .044 : stepIn < 3.5 ? .014 : .0;
        vFacing.xy = vec2((position.x / pitch - logIndex - .5) / .4505,
          (position.y * (.353/.669) + .061 - rise) / .0795);
      }
      if (uFinish == 9. && position.z < 8.3 && position.y < .04 && (position.y > .012 || color.r < .25)) {
        // The station is anchored on sand. Drop only the feet and the
        // separate wash strips, never the toe of the boarding ramp.
        float sea = ${(SEA_Y - GROUND_SLAB_Y).toFixed(4)};
        transformed.y = sea + (position.y > .012 ? .021 : -.084);
        if (position.y > .032) {
          vFacing.z = -2.;
          transformed.y -= .004;
        } else if (position.y > .012) {
          // Reuse the normal varying of the horizontal, unlit wash carriers.
          float x = abs(position.x);
          float cx = x > 5. ? 5.86 : x > 2.7 ? 3.82 : 1.69;
          float z = position.z;
          float cz = x > 5. ? (z > 4. ? 5.62 : floor((z+.63)/3.+.5)*3.-.63) : x > 2.7 ? 5.68 : 5.67;
          vFacing = vec3((vec2(x,z)-vec2(cx,cz)) * (x > 5. ? 1. : 1.19), -1.);
        }
        if (position.y > .012) vLocalPart.xz = position.xz;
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
      ${market ? `
      // Anchor the canopy seam and the base of the leaves. Piping,
      // rivets and cloth sample the same travelling gust in model space.
      if (uAssetWind.y > .5 && (uFinish == 14. || uFinish == 15.)) {
        float phase = dot(instanceMatrix[3].xz,vec2(.48,.32)) + uAssetWind.x*1.72;
        float wave = .67*sin(phase+vLocalPart.x*1.95) + .33*sin(phase*2.26+vLocalPart.x*3.71);
        if (uFinish == 14.) {
          float front = 1.-smoothstep(-.462,-.405,vLocalPart.z);
          float hem = smoothstep(1.43,1.62,vLocalPart.y) * (1.-smoothstep(1.71,1.961,vLocalPart.y));
          transformed.z += front*hem*(.063*wave+.018);
          transformed.y += front*hem*.028*abs(wave);
        } else {
          float tip = smoothstep(2.025,2.57,vLocalPart.y);
          transformed.xz += tip*wave*vec2(.079,.038);
          transformed.y += tip*.04*wave*sign(vLocalPart.x);
        }
      }
      ` : ''}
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
      ${finish === 'span' ? 'varying vec2 vSlat;' : ''}
      uniform sampler2D uAtlas;
      uniform vec2 uAssetWind;
      uniform float uFinish;
    `).replace('#include <color_fragment>', /* glsl */ `
      #include <color_fragment>
      ${finish === 'pier' ? wake : ''}
      vec2 craftUV = vFacing.y > max(vFacing.x,vFacing.z) ? vLocalPart.xz :
        vec2(vFacing.x > vFacing.z ? vLocalPart.z : vLocalPart.x, vLocalPart.y);
      bool logDeck = uFinish == 4.;
      bool fence = uFinish == 5.;
      bool pavilion = uFinish == 13.;
      // Turn the grain along the six lacquered columns. The floor
      // and slate courses keep their original projection.
      if (pavilion && vLocalPart.y > .35 && vLocalPart.y < 2.1)
        craftUV = craftUV.yx * vec2(.64,.88);
      // Longitudinal fibres on crosswise logs and upright fence stakes, even on mirrored joins.
      if (logDeck) craftUV = vLocalPart.zx;
      ${finish === 'span' ? `
      // Crosswise fibres flow around occasional knots. The cut direction
      // and growth-ring spacing are constant on a board at every length.
      float board = floor(vSlat.x);
      vec2 cut = fract(board*vec2(.618,.387) + vec2(vPatina,.14));
      float axis = vLocalPart.z;
      float offset = (fract(vSlat.x)-.5)*vSlat.y;
      vec2 knot = vec2(axis-.96*(cut.y-.5),offset-.10*(cut.x-.5));
      float pool = max(0.,1.-dot(knot*knot,vec2(23.,103.)));
      if (vSlat.y>0.) {
        float sweep = knot.y * pool * pool;
        craftUV = vec2(axis*(.44+.25*cut.y)+cut.x, cut.y+(offset+.62*sweep)*(.71+.68*cut.x));
      }
      ` : ''}
      if (fence) craftUV = vec2(vLocalPart.y, dot(vLocalPart.xz,vec2(.76,.65)));
      ${finish === 'villa' ? `
      if (vLocalPart.z < -.78 && abs(vLocalPart.x) < .7 && vLocalPart.y > .25 && vLocalPart.y < 2.11) {
        craftUV = vec2(vLocalPart.y*.64, vLocalPart.x*1.51+.08*vLocalPart.z);
      }` : ''}
      vec3 detail = texture2D(uAtlas, craftUV + vec2(vPatina,0.)).rgb - .5;
      vec3 c = diffuseColor.rgb;
      bool glaze = uFinish == .0 && c.g > c.r * 1.28 && c.b > c.r;
      bool wood = logDeck || fence || uFinish == 1. || (uFinish == .0 && c.r > c.g * 1.52);
      bool glassPane = glaze && c.b > c.g * 1.18;
      float grain = glaze ? detail.b * .11 : wood ? detail.r * (uFinish == .0 ? .218 : .38) : uFinish == 3. ? .0 : detail.g * .18;
      if (pavilion) {
        float pillar = smoothstep(.12,.23,c.r-c.g);
        grain = detail.r * mix(.052,.156,pillar);
        // A soft return under the eave, fading out before the roof.
        float shelter = smoothstep(1.38,2.10,vLocalPart.y) * (1.-smoothstep(2.15,2.43,vLocalPart.y));
        diffuseColor.rgb *= 1.-.228*shelter;
      }
      if (uFinish == 6.) grain = c.g > c.r ? detail.g * .032 : detail.r * .21;
      ${market ? marketFinish : ''}
      float ground = smoothstep(-.025,.29,vLocalPart.y);
      // Deck timbers sit below their local origin, so ground-level occlusion applied
      // to the entire bridge would turn even the exposed cut faces dark brown.
      ${finish === 'span' ? `
      float soften = clamp(length(fwidth(vLocalPart.xz)),.003,.085);
      if (vSlat.y>0.) {
        float pin = length(vec2(offset,abs(axis)-.66));
        float small = 1.-smoothstep(.028,.083,soften);
        float stud = (1.-smoothstep(.012,.021+soften,pin))*small;
        float rim = smoothstep(.009,.021,pin);
        grain *= .59;
        diffuseColor.rgb *= mix(vec3(.94,.86,.81),vec3(1.055,1.06,1.095),cut.x);
        diffuseColor.rgb *= 1.-.27*smoothstep(.74,.96,pool)*small;
        diffuseColor.rgb = mix(diffuseColor.rgb,mix(vec3(.51,.30,.115),vec3(.123,.062,.024),rim),stud);
      }
      ` : ''}
      if (logDeck) {
        ground = smoothstep(-.32,-.075,vLocalPart.y);
        // Cross-cut wood has no longitudinal striations. Shape the round barrel
        // toward a warm top highlight without flattening the lit cut ends.
        grain *= vFacing.z > .98 ? .0 : .41;
        if (vFacing.z > .98 && c.r > .98 && abs(vLocalPart.z) > .45) {
          // Each trunk keeps its own pith and grain spacing at both ends.
          float logID = 8. + floor(vLocalPart.x * (16./.9));
          vec2 seed = fract(vec2(.731,.413)*logID + vec2(.42,.71));
          vec2 offset = vFacing.xy - (seed-.5)*.46;
          offset.x += .203*offset.y*(seed.x-.5);
          float ring = length(offset * (vec2(.91,1.)+.16*seed));
          float rings = 1. - smoothstep(.043,.116,abs(fract(ring*(1.84+seed.y)+seed.x*.51)-.5));
          diffuseColor.rgb *= mix(vec3(.89,.768,.66),vec3(1.03,1.075,1.05),seed.x);
          float fade = 1.-smoothstep(.085,.34,fwidth(ring));
          diffuseColor.rgb *= 1. - .295*rings*fade - .163*smoothstep(.78,1.,length(vFacing.xy));
        }
        if (vFacing.z < .6 && vLocalPart.y < .29)
          diffuseColor.rgb *= mix(.72,1.06,smoothstep(.15,.96,vFacing.y));
      }
      if (fence) {
        float cap = smoothstep(.14,.26,c.r);
        diffuseColor.rgb = mix(vec3(.268,.123,.056),vec3(.65,.365,.151),cap);
        ground = smoothstep(.01,.22,vLocalPart.y);
      }
      ${finish === 'canvas' ? `
      if (c.g > c.r && vLocalPart.y > 1.35) {
        float reach = length(vLocalPart.xz);
        float wedge = atan(vLocalPart.z,vLocalPart.x)*1.27324;
        float spoke = abs(fract(wedge+.5)-.5);
        float cord = spoke*reach;
        float aa = max(.004,fwidth(reach));
        float stitch = 1.-smoothstep(.008,.019+aa,cord);
        float piping = 1.-smoothstep(.012,.032+aa,abs(reach-1.168));
        // Three cuts from the green-street range. Dye lots are stable
        // under orbit and wind. The print fades before its seams shimmer.
        float bolt = floor(fract(vPatina*2.43)*3.);
        float panel = step(.5,fract(.5*wedge));
        float dye = fract(vPatina*3.735);
        vec3 silk = mix(vec3(.043,.273,.176),vec3(.32,.462,.059),dye);
        vec3 thread = vec3(.87,.764,.379);
        float visible = 1.-smoothstep(.04,.12,aa);
        if (bolt<.5) {
          silk = mix(silk,vec3(.86,.79,.43),panel*(.23+.53*vPatina));
        } else if (bolt<1.5) {
          // Ochre diamonds above the hem of the pale citrus panels.
          silk = mix(silk,vec3(.985,.762,.387),.81*panel);
          float diamond = abs(reach-.75)+.49*(.5-spoke);
          vec3 mark = mix(vec3(.989,.789,.348),vec3(.889,.26,.102),panel);
          silk = mix(silk,mark,(1.-smoothstep(.092,.134+aa,diamond))*visible);
        } else {
          // Sea-green cloth has a broad, scalloped ivory border.
          silk = mix(vec3(.014,.238,.194),vec3(.136,.491,.315),.68*panel+.32*dye);
          float shell = smoothstep(.739-aa,.791+aa,reach+.238*(spoke-.25));
          silk = mix(silk,vec3(.956,.859,.534),.74*shell);
          thread = vec3(.234,.786,.615);
        }
        float ridge = 1.-smoothstep(.024,.49,spoke);
        silk *= .76+.32*ridge+.146*detail.g;
        float band = 1.-smoothstep(.008,.022+aa,abs(reach-.96));
        float leaf = abs(reach-1.049+.056*cos(wedge*6.283185));
        float scallop = 1.-smoothstep(.012,.025+aa,leaf);
        float trim = max(max(stitch,piping),max(band,scallop));
        diffuseColor.rgb = mix(silk,thread,.62*trim*visible);
        diffuseColor.rgb *= .66+.34*smoothstep(1.94,2.12,vLocalPart.y);
        grain = .08*detail.r;
      }
      ` : ''}
      if (uFinish == 7.) {
        // Keep the original joined fence geometry and available picking
        // area. Its rectangular root block reads as a low layer of leaves.
        if (c.r > c.g) diffuseColor.rgb = vec3(.061,.132,.021);
        else diffuseColor.rgb *= mix(vec3(.82,.94,1.06),vec3(1.22,1.13,.85),vPatina);
        grain = detail.r * .033;
      }
      if (uFinish == 12.) {
        // The bench has longitudinal wood slats over a black iron frame.
        bool slat = c.r > .22;
        grain = slat ? detail.r*.28 : detail.g*.045;
        if (slat) diffuseColor.rgb *= .91+.12*vPatina+.08*vFacing.y;
        else diffuseColor.rgb += vec3(.014,.017,.021)*vFacing.y;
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
        // Reflect sky in the upper pane, with a warm lower bounce and
        // a soft reveal under the header rather than a uniform blue pane.
        float glint = smoothstep(.93,.997,cos(8. * (craftUV.x + .54 * craftUV.y)));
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
        float bandWidth = clamp(fwidth(strip),.004,.072);
        float lightBand = 1.-smoothstep(.016,.058+bandWidth,abs(fract(strip)-.5));
        float upper = smoothstep(.79,2.27,vLocalPart.y);
        outgoingLight *= mix(.86,1.04,upper);
        outgoingLight += mix(vec3(.096,.054,.019),vec3(.045,.18,.248),upper)
          + vec3(.16,.23,.26)*lightBand;
      }
      #ifdef USE_FOG
        float nightLight = 1.-smoothstep(.06,.22,fogColor.g);
        ${market ? `
        // Warm bounce off the pale counter below the canopy. Keep a
        // contact shadow at the tray and preserve the night exposure.
        if (uFinish == 14. && abs(shop.x)<.79 && shop.y>.84 && shop.y<1.49) {
          float lift = smoothstep(.84,1.04,shop.y)*(1.-smoothstep(1.32,1.48,shop.y));
          float fill = (.20+.12*max(0.,dot(normal,viewMatrix[1].xyz)))*lift*(1.-nightLight);
          outgoingLight += diffuseColor.rgb * vec3(1.,.91,.75) * fill;
          if (wax) {
            // Let a small highlight roll over the smoothed fruit. Suppress
            // it at a distance where a whole apple is only a few pixels.
            vec3 halfRay = normalize(normalize(vViewPosition)+viewMatrix[1].xyz*.86+viewMatrix[0].xyz*.34);
            float polish = pow(max(dot(normal,halfRay),0.),22.);
            float fade = 1.-smoothstep(.023,.074,aaShop);
            outgoingLight += vec3(.37,.278,.142)*polish*fade*(1.-nightLight);
          }
        }
        ` : ''}
        if (glassPane) outgoingLight = mix(outgoingLight, vec3(1.,.55,.124), .86*nightLight);
        if (uFinish == .0 && !glaze) {
          // Warm bounce under the projecting porch and on upward-facing steps.
          float apron = 1.-smoothstep(.05,.65,abs(vLocalPart.y));
          outgoingLight += c * vec3(.20,.123,.064)*(.28+apron*vFacing.y);
        }
      #endif
      if (uFinish == 9.) {
        if (vFacing.z < -.5) {
          outgoingLight = c;
        } else {
          // Sky reflection on the rolled steel edges, cool water bounce on
          // the shadowed faces under the deck. Leave the painted wood matte.
          if (c.b > c.r*1.3) outgoingLight += vec3(.024,.058,.117)*(.72+.8*sheen);
          outgoingLight += vec3(.014,.039,.052)*(1.-smoothstep(.1,.86,vLocalPart.y));
        }
      }
      ${finish === 'pier' ? coachFinish : ''}
      ${finish === 'villa' ? `
      // Recess shading in the villa's own coordinates. Keep the front
      // stair shadow on the paving rather than tinting the adjacent road.
      vec3 local = vLocalPart;
      vec2 footing = max(abs(local.xz-vec2(1.62,.5))-vec2(.337,.477),vec2(0.));
      float stack = (1.-smoothstep(.018,.217,length(footing)))
                    * (1.-smoothstep(2.782,2.962,local.y))*smoothstep(2.51,2.72,local.y);
      float stepShadow = (1.-smoothstep(.68,.87,abs(local.x)))
                         * (1.-smoothstep(.017,.152,abs(local.z+1.406)))
                         * (1.-smoothstep(${PORCH_HEIGHT},${DOOR_STEP_HEIGHT},local.y));
      float beneath = (1.-smoothstep(.10,.45,abs(local.y-1.99)))
                      * (1.-smoothstep(.2,.56,abs(local.z+1.056))) * (1.-vFacing.y);
      outgoingLight *= 1. - .59*stack - .53*stepShadow - .31*beneath;
      // Both plinths meet the paving. Confine the contact gradient
      // to the stone surface, including its bevel and mortar.
      if (local.y <= ${PORCH_HEIGHT}+.002 && local.z < -.92) {
        vec2 base = max(abs(vec2(abs(local.x)-.935,local.z+1.045))-vec2(.2,.205),vec2(0.));
        float foot = 1.-smoothstep(.0,.19,length(base));
        float wall = 1.-smoothstep(.93,1.26,-local.z);
        // Shade the riser below the chamfer, leaving a fine sunlit lip.
        float riser = (1.-smoothstep(.065,.12,local.y))*(1.-vFacing.y);
        outgoingLight *= (1.-max(.54*foot,.38*wall))*(1.-.36*riser);
      }
      float run = dot(vec2(abs(local.x)-.064,3.61-local.y),vec2(.688,.726));
      // Follow each scallop, excluding both the central ridge and
      // the chimney cap. The end of a course casts only a narrow line.
      float column = abs(fract(local.z * 2.94 + .5) - .5);
      float seam = fract((run-.12)/.32 + column*column*.39);
      float width = clamp(fwidth(run)*3.125,.018,.37);
      if (glaze && abs(local.x) > .21 && abs(local.x) < 1.57 && local.y > 2.06
        && (local.x < 1.18 || local.y < 3.25)) {
        outgoingLight *= .868+.132*smoothstep(.0,.097+width,seam);
      }
      if (local.z < -.89 && abs(local.x) < 1.34) {
        float light = max(0.,1.-length((local-vec3(0.,2.8,-1.52))*vec3(1.46,1.25,1.9)));
        // Widen the lantern cone below the eave and let it die away
        // before the street. The riser receives less than a horizontal tread.
        float spread = .5+.82*clamp((2.8-local.y)*.38,0.,1.);
        float pool = 1.-smoothstep(.23,spread,length(vec2(local.x,1.36*(local.z+1.49))));
        float bounce = (.48+.52*vFacing.y) * smoothstep(.89,.95,-local.z);
        float intensity = 1.;
        #ifdef USE_FOG
          intensity += .58*(1.-smoothstep(.34,.62,fogColor.g));
        #endif
        vec3 lamp = vec3(.56,.318,.09)*light*light +
                    vec3(.52,.268,.072)*pool*bounce*(1.-.68*stepShadow);
        outgoingLight += lamp*intensity;
      }
      if (glassPane) {
        float shade = smoothstep(1.54,1.995,local.y);
        outgoingLight *= 1. - .29*shade;
        outgoingLight += vec3(.054,.043,.021)*(1.-shade);
      }
      ` : ''}
      if (logDeck && vFacing.z > .98 && c.r > .86) outgoingLight += c * .12;
      if (uFinish == 12. && c.r < .22) outgoingLight += vec3(.055,.063,.075)*sheen;
      if (uFinish == 3. && c.r > .73 && c.g > .56) {
        float core = 1.-smoothstep(.025,.112,abs(vLocalPart.y-1.95));
        outgoingLight += c * (.51+.29*core);
      }
      #include <opaque_fragment>
    `);
    if (fixed) {
      const parameter = 'uniform float uFinish;', value = `const float uFinish = ${s.uniforms.uFinish!.value}.;`;
      s.vertexShader = s.vertexShader.replace(parameter, value);
      s.fragmentShader = s.fragmentShader.replace(parameter, value);
    }
  };
  return mat;
}
