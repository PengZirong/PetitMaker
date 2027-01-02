import { bindSunTiles } from '../lighting/sun-tiles';
import { catalogPaint } from '../draw/catalog-paint';
import * as THREE from 'three';
import type { GridState } from '../../../core/model/types';
import { applyDepthRank } from '../draw/depth-rank';
import { addProximityFade, type ProximityFade } from '../draw/proximity-fade';
import type { InstanceGroup } from '../layers/object-layer';
import { hasVisiblePrefix } from '../layers/visible-models';
import { crown, treeDetail, type TreeDetail } from './trees';
import { crownLight, leafPaint } from './leaves';
import { barkChip, orchardPaint } from './fruit-stock';
import { CrownNeighbours } from './crown-neighbours';
import { disposeCrownGeometry } from './crown-faces';
import { catalogTree } from './catalog-tree';
import { varyTrees } from './variation';
import { treeBounds, windBasis } from './wind';
import { Meadow, MEADOW_REACH, SEDGE_REACH } from './meadow';

export interface VegetationOptions {
  camera?: THREE.Camera;
  daySun?: THREE.DirectionalLight;
  trees: boolean;
  remodel?: boolean;
  grass: boolean;
  wind: boolean;
  snow?: boolean;
}

interface FoliageInputs {
  paint: THREE.DataTexture;
  time: THREE.IUniform<number>;
  wind: THREE.IUniform<number>;
  snow: THREE.IUniform<number>;
  neighbours: CrownNeighbours;
  crownSun: THREE.IUniform<THREE.Vector3>;
  meadowFocus: THREE.IUniform<THREE.Vector3>;
}

// At a partly covered MSAA pixel the centre can lie outside a thin
// facet. Centroid interpolation keeps relief weights and exposure
// inside the covered triangle instead of extrapolating negative values.
// Three local projections avoid smearing the same vertical stripe over
// the entire side of a rounded bough. Normal weights stay in rest space.
const crownInputs = /* glsl */ `
  centroid varying vec4 vBranch;
  centroid varying vec3 vPlanes;
  centroid varying vec3 vTreeLight;
`;
// Where both channel selectors are identically zero the packed
// lighting needs 12 centroid-interpolated scalars instead of 14.
// Keep all three rest-space projections, the wood mask and sky fraction.
const broadleafInputs = /* glsl */ `
  centroid varying vec4 vBranch;
  centroid varying vec4 vRelief;
  centroid varying vec4 vCrown;
`;
type CrownPath = 'broadleaf' | 'spray' | 'catalog';
function crownPath(geometry: THREE.BufferGeometry): CrownPath {
  const paint = geometry.getAttribute('aLeafPaint'), light = geometry.getAttribute('aTreeLight');
  if (!paint || !light || !paint.count || paint.count !== light.count) return 'catalog';
  let compact = true, spray = true;
  for (let i = 0; i < paint.count; i++) {
    // Family is a vertex input. Prove the entire stream, including
    // the last trunk or petal, before specialising either stage.
    const family = paint.getY(i);
    compact &&= family <= 0 && light.getY(i) === 0;
    spray &&= family >= 0;
    if (!compact && !spray) return 'catalog';
  }
  return compact ? 'broadleaf' : 'spray';
}

const relief = (broadleaf: boolean) => /* glsl */ `
  ${broadleaf ? /* glsl */ `
  vec3 vPlanes = vRelief.xyz;
  float vFoliage = vRelief.w;
  vec3 vLeafPaint = vec3(vCrown.x,0.,abs(vCrown.y));
  vec3 vTreeLight = vec3(abs(vCrown.z),0.,vCrown.w);
  ` : ''}
  vec3 weights = vPlanes / max(.0001,dot(vPlanes,vec3(1.)));
  vec3 branch = vBranch.xyz;
  // The wood selector is constant across each catalogue face. Dry
  // daylight extends its two endpoints outwards by the opening, so
  // centroid interpolation preserves both the selector and the ramp.
  float wood = step(.5,vTreeLight.z);
  if (wood > .5) {
    // Follow the grain up the trunk. The long seven-sided cylinders
    // have no intermediate rings to bend the relief at vertex density.
    vec2 grain = fract(branch.yy*vec2(1.42,2.03)+branch.xz*vec2(.58,-.47));
    grain *= 1.-grain;
    branch.xz += grain*grain*vec2(.54,-.69);
  }
  vec4 shade = texture2D(uLeafPaint,branch.zy) * weights.x
    + texture2D(uLeafPaint,branch.xz) * weights.y
    + texture2D(uLeafPaint,branch.xy) * weights.z;
  float shelter = vTreeLight.x;
  ${broadleaf ? 'float paintLight = shade.r * 1.91;' : /* glsl */ `
  float paintLight = mix(mix(shade.r,shade.a,vLeafPaint.y),shade.g,vTreeLight.y) * 1.91;
  // The lower conifer tiers face away from the sky. Lift exposed
  // shoots within them without lifting the entire shadow or the tip.
  float spray = vLeafPaint.y * (1.-smoothstep(.64,.98,shelter));
  paintLight += spray * (.065+.51*(paintLight-1.));
  `}
  // Sunlight through short gaps follows the same moving normals as
  // the branch. Preserve the original albedo and the snow response.
  paintLight *= 1.+vLeafPaint.x;

  // A fraction of the light hitting the thin crown scatters through
  // neighbouring leaves. The broad return sees the open sky above the
  // bough, while the surface keeps Three's flat Lambert response. Waxier
  // fruit scatters less, and wood keeps its full surface contribution.
  float tissue = vFoliage * (1.-wood);
  float skyFraction = vBranch.w;
  #if NUM_DIR_LIGHTS == 1 && NUM_POINT_LIGHTS == 0 && NUM_SPOT_LIGHTS == 0
    // Only split the direct term when it belongs to that one sun.
    // Reuse its shadowed irradiance, including cloud cover and weather.
    // Retain 44% of the facet response on fruit and at least 32%
    // on leaves. The rest sees the bough's interpolated sky opening.
    float scatter = tissue * (.56 + .12*vLeafPaint.z);
    vec3 scattered = diffuseColor.rgb * directLight.color * (RECIPROCAL_PI * (.16 + .88*skyFraction));
    outgoingLight += scatter * (scattered - reflectedLight.directDiffuse);
  #endif

  // Retain reflected sky underneath the canopy and bounce from the
  // ground on sheltered wood. Leaf occlusion must not blacken the bark.
  float grainLight = shade.b*1.97 + .44*(shade.r-.52);
  outgoingLight *= mix(.78,1.23,shelter) * mix(1.,grainLight,wood);
  // Diffuse return through gaps underneath the crown. Use the bark
  // channel already sampled in rest space, even in dense groves.
  float bounce = .38+1.26*smoothstep(.83,1.34,grainLight);
  float skyReturn = bounce*wood-.23*(1.-shelter);
  ${broadleaf ? '' : /* glsl */ `
  // Cool green sprays below the yellow-green cap collect skylight on
  // exposed needle tips. The authored pigment selects the response,
  // while the mip-filtered needle relief keeps the gaps dark.
  float coolNeedles = clamp(100.*min(diffuseColor.g-diffuseColor.r,
                                    diffuseColor.b-.35*diffuseColor.g),0.,1.);
  float tipLight = .40*smoothstep(.484,.57,shade.a);
  skyReturn += spray*vLeafPaint.z*coolNeedles*tipLight;
  `}
  outgoingLight += reflectedLight.indirectDiffuse * skyReturn;
  outgoingLight = max(vec3(0.),outgoingLight);
  // Keep the down-facing edges of a tier from emitting an unbroken
  // strip of warm light. Use the light already sampled for each spray.
  float underside = (1.-smoothstep(.225,.71,skyFraction)) * vLeafPaint.z;
  float openings = .68+.32*smoothstep(.42,1.26,paintLight);
  float transmission = mix(1.,(.26+.32*shelter)*openings,underside);
  ${broadleaf ? /* glsl */ `
  // The filtered red channel tends towards .535 at distance. Sharpen
  // the exposed lip against its fold, attenuating transmission only
  // inside creases. Fruit and bark have zero weight.
  float foldGain = max(0.,-vCrown.y) * clamp(1.35*(shade.r-.535),-.23,.085);
  paintLight *= 1.+foldGain;
  transmission *= 1.+min(0.,foldGain);
  ` : ''}
`;

const snowDeposit = /* glsl */ `
        float deposit = dot(normal,viewMatrix[1].xyz) + .27 * (paintLight - 1.0);
        float powdered = (1.0 - bloom) * smoothstep(.54,.82,deposit);
        outgoingLight = mix(outgoingLight,vec3(.69,.80,.91) * (.69+.28*powdered),
          vFoliage * uSnowDust * powdered);
`;
const rimLight = /* glsl */ `
      vec3 eyeDir = normalize(vViewPosition);
      float rim = 1.0 - abs(dot(normal, eyeDir));
`;

// groundShape writes -2 or -3 at every vertex, remapped to exactly
// zero in vLeafPaint.z. No bark, blossoms or tree transmission can
// contribute. Only snow needs the filtered leaf texture on these tufts.
const meadowLight = /* glsl */ `
      const float transmission = 1.;
      if (uSnowDust > 0.) {
        const float bloom = 0.;
        float paintLight = texture2D(uLeafPaint,vLeafPaint.xy).r * 1.86;
        ${snowDeposit}
      }
      ${rimLight}
`;

function foliageMaterial({ paint, time, wind, snow, crownSun, neighbours, meadowFocus }: FoliageInputs, fade?: ProximityFade,
  kind: CrownPath | 'remodel' | 'meadow' = 'remodel') {
  const broadleaf = kind === 'broadleaf';
  const catalog = kind === 'catalog' || kind === 'spray' || broadleaf;
  const streams = broadleaf ? broadleafInputs : (catalog ? crownInputs : '') +
    'centroid varying vec3 vLeafPaint;\ncentroid varying float vFoliage;';
  // A catalogue tree can surround a lens or a pick ray. PCF also
  // derives the caster side from this material, even with custom depth.
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: catalog });
  if (catalog && !fade) mat.userData.solidCrown = true;
  if (fade) addProximityFade(mat, fade);
  else mat.onBeforeCompile = applyDepthRank;
  const base = mat.onBeforeCompile;
  const version = catalog ? 56 : kind === 'meadow' ? 26 : 25;
  mat.customProgramCacheKey = () => 'vegetation-v' + version + '-' + Number(!!fade) + '-' + kind;
  mat.onBeforeCompile = (shader, renderer) => {
    bindSunTiles(shader, renderer);
    base.call(mat, shader, renderer);
    if (kind === 'meadow') {
      // A subpixel blade can cover an MSAA sample while its centre lies
      // outside the triangle. Extrapolating the root-to-tip colour there
      // can turn it negative. Interpolate within the covered area instead.
      const covered = (glsl: string) => glsl.replace(/varying vec/g, 'centroid varying vec');
      shader.vertexShader = shader.vertexShader.replace('#include <color_pars_vertex>',
        covered(THREE.ShaderChunk.color_pars_vertex));
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_pars_fragment>',
        covered(THREE.ShaderChunk.color_pars_fragment));
    }
    shader.fragmentShader = '#define HQ_SUN 1\n#define CLOUD_TIME uPlantTime\nuniform float uPlantTime;\n' + shader.fragmentShader;
    shader.uniforms.uLeafPaint = { value: paint };
    shader.uniforms.uPlantTime = time;
    shader.uniforms.uWind = wind;
    shader.uniforms.uMeadowFocus = meadowFocus;
    shader.uniforms.uSnowDust = snow;
    if (catalog) {
      shader.uniforms.uCrownSun = crownSun;
      shader.uniforms.uGrove = neighbours.table;
      shader.uniforms.uGroveReady = neighbours.ready;
    }
    // Sprays and blossoms share the full colour response. Neither
    // can enter a negative-family vertex block on this path.
    if (kind === 'spray') shader.vertexShader = '#define PETIT_NO_FANS\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', /* glsl */ `
      #include <common>
      ${catalog ? 'attribute vec3 aTreeLight;\nattribute vec3 aCrownAxis;\nuniform vec3 uCrownSun;\nuniform highp sampler2D uGrove;\nuniform bool uGroveReady;\nuniform float uSnowDust;' : ''}
      ${streams}
      attribute float aFlex;
      attribute vec3 aLeafPaint;
      uniform float uPlantTime;
      uniform float uWind;
      uniform vec3 uMeadowFocus;
    `).replace('#include <beginnormal_vertex>', /* glsl */ `
      #include <beginnormal_vertex>
      ${broadleaf ? 'vec3 vTreeLight, vLeafPaint, vPlanes; float vFoliage;' : ''}
      vec2 plant = instanceMatrix[3].xz;
      float variant = fract(sin(dot(plant, vec2(78.233, 12.9898))) * 4375.545);
      vLeafPaint = aLeafPaint + vec3(variant, .57 * variant, 0.0);
      ${catalog ? /* glsl */ `
      // Vary the open side of each crown. Anchor the broad lighting
      // gradient to the tree in its rest pose, independent of view,
      // instance order and wind. The small flutter rides on top.
      vec2 opening = fract(plant*vec2(.371,.243)+variant*vec2(.73,1.29))-.5;
      // Opposite faces of adjacent boughs see different fractions
      // of this opening, even where their edges touch in rest space.
      float shoulder = dot(aCrownAxis.xz,opening);
      float flank = dot(position.xz,opening) + .58*shoulder + 3.5*aFlex - .145;
      float gapLight = smoothstep(-.37,.37,flank)-.5;
      vLeafPaint.x = .45*(variant-.5) + .64*gapLight;
      ` : ''}
      vec2 drift = vec2(0.);
      if (uWind > 0.0 && aFlex > 0.) {
        ${windBasis}
        float phase = dot(plant, vec2(.48,.32)) + uPlantTime * 1.72;
        // Keep the travelling front and treeBounds amplitudes shared.
        // Only the secondary sway and leaf response vary by planting.
        float gust = sin(phase) + .33 * sin(phase * 1.92 + position.y * 4.0 + position.x * 3.0
          ${catalog ? '+ variant * 6.28' : ''});
        drift = vec2(.80,.31) * aFlex * uWind * gust;
        // On the catalogue pass Three derives the actual face normal
        // from the wind-displaced triangle. Keep its rank normal intact.
        if (aLeafPaint.z > 0.0) {
          float flutter = sin(phase * ${catalog ? '(2.12 + .36*variant)' : '2.3'} + variant * 6.28 + position.z * 5.0) * aLeafPaint.z;
          ${catalog ? 'vLeafPaint.x += .104*flutter;' : ''}
          drift += vec2(-.065,.166) * aFlex * flutter;
          ${catalog ? '' : /* glsl */ `
          vec2 slope = windToLocal * vec2(-.058,.16) * flutter;
          objectNormal += vec3(slope.x*objectNormal.y,-dot(slope,objectNormal.xz),slope.y*objectNormal.y);
          `}
        }
        drift = windToLocal * drift;
        // Roll the low flower heads with the same wave as the tall grass.
        ${catalog ? '' : 'if (aLeafPaint.z < -2.5) objectNormal.xz += drift * objectNormal.y;'}
      }
    `).replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      transformed.xz += drift;
      // Keep root lighting independent of the wind envelope.
      vFoliage = smoothstep(.0,${catalog ? '.02556' : '.015'},aFlex);
      ${catalog ? /* glsl */ `
      vTreeLight = aTreeLight;
      ${broadleaf ? 'vTreeLight.y = 0.;' : ''}
      // Only the conifer family reads the alpha relief. All projection
      // changes are in rest space, separate from placement and wind.
      vLeafPaint.y = max(0.,aLeafPaint.y);
      vPlanes = aCrownAxis*aCrownAxis;
      vec3 site = position * vec3(.46,.37,.46);
      #ifndef PETIT_NO_FANS
      float cleft = 0.;
      float boughCover = 0.;
      float overhang = 0.;
      float capLight = 0.;
      if (aLeafPaint.y < -.5 && aLeafPaint.z > 0.) {
        // A ginkgo fan is wider than it is tall. The three orchard
        // crowns have smaller, rounder blades. Keep mango fruit on
        // its original projection even though its green is high.
        if (aLeafPaint.y > -1.5) {
          site = position * vec3(.393,.68,.393);
          // A ginkgo fan sees less of the low sun beneath its lip.
          vTreeLight.x *= .79+.21*smoothstep(-.18,.52,aCrownAxis.y);
        } else if (color.g >= color.r) {
          site = position * vec3(.556,.637,.556);
          site.xz += position.y * vec2(.09,-.058) * (2.*variant-1.);
        } else {
          // Yellow mangoes pass the warm-leaf test. They sway with
          // the branch but their skin does not transmit leaf light.
          // Keep aLeafPaint.z intact for wind bounds and the sun pass.
          vLeafPaint.z = 0.;
        }
        if (uCrownSun.y > 0. && uSnowDust == 0. && vLeafPaint.z > 0. && vTreeLight.y == 0.) {
          // Lean the relief rows towards the gap in this crown. Offset
          // upper and lower fans in opposite directions about 73% of the
          // tree height (aFlex = .092 * heightFraction²), even in still air.
          vec2 tilt = .24*opening;
          // The light tile puts its projecting lip at positive V. Hang
          // that lip below the fold on both vertical projections before
          // turning the sampled relief into the planting's local frame.
          site.y = -(site.y + dot(position.xz,tilt));
          site.xz -= tilt*(10.*aFlex-.49);
          // Turn the relief and its projection axes together. Retain
          // the same rest-space orientation across all faces of this
          // tree. A matching lean on each row keeps it off the regular
          // horizontal rings of the source model. No fourth texture tap.
          float yaw = 1.18*opening.x;
          float along = 1.-.5*yaw*yaw;
          mat2 fan = mat2(along,yaw,-yaw,along);
          vec2 flankAxis = fan*aCrownAxis.xz;
          vPlanes.xz = flankAxis*flankAxis;
          site.xz = (fan*site.xz)*(1.40+.48*opening.y);
          site.y = site.y*(1.29-.34*opening.y)+.37*dot(site.xz,opening);
          // Prefer the projection facing the bough. At sloping edges
          // three unrelated folds otherwise average to a smooth patch.
          // One extra square here gives eighth powers after the common
          // square below. The fragment still normalizes all three taps.
          vPlanes *= vPlanes;

          // Estimate the centre of each overlapping lobe by stepping
          // inward along its smoothed axis. Neighbouring faces share
          // the same gap in the canopy instead of dapple on each facet.
          // Bend the opening around the branch and stagger it by tier.
          vec2 heart = position.xz - .26*aCrownAxis.xz;
          float tier = smoothstep(.022,.082,aFlex);
          float slot = dot(heart,vec2(.55,-.46)+.78*opening)
                     + .37*heart.x*heart.y + .47*tier + variant;
          float gap = smoothstep(.06,.42,abs(fract(slot)-.5));
          // The same aperture breaks up the broad sunlit cap. Fade to
          // zero at the sides where the fold takes over. Rest-space
          // neighbours share the opening through wind and camera motion.
          // Stagger peak irradiance between plantings. Keep the
          // original peak on the most exposed side.
          float cap = (.68+.24*opening.x)*gap-.61;
          // Leaves turning back towards the trunk receive less fill
          // from their neighbours. A closed gap can also break the
          // continuous sides of an outward-facing ginkgo fan. Fade out
          // on horizontal surfaces and already dark, covered shelves.
          float outward = dot(heart,aCrownAxis.xz) - .56*shoulder;
          float fold = 1.-smoothstep(-.18,.58,outward);
          float side = 1.-aCrownAxis.y*aCrownAxis.y;
          cleft = vLeafPaint.z * side * (.56*fold+.44*(1.-gap))
                * (.56+.44*aTreeLight.x);
          // An upward-facing leaf can see the sky even at the centre of
          // a dense lobe. Darken sheltered skirts, leave the cap exposed.
          float shelter = 1.-smoothstep(-.42,.68,aCrownAxis.y);
          boughCover = vLeafPaint.z*(1.-(.60+.40*tier)*gap)*shelter;
          vTreeLight.x *= 1.-.53*boughCover;
          // Offset the upper tier towards the closed side of each crown.
          // The same opening drives the existing relief and skylight.
          // Taper out by 85% of rest height even in still air.
          float lowLeaf = vLeafPaint.z*(1.-smoothstep(.033,.067,aFlex));
          if (aLeafPaint.y < -1.5) {
            // Broaden all three orchard projections together. Ginkgo
            // fans keep the spacing of the tilted relief above.
            site *= vec3(.74,.80,.74);
            // Retain the baked sky return at the open shoulder. A closed
            // fold facing back into the same crown sees less of it.
            cap += (.28+.24*gapLight)*aTreeLight.x*tier*(1.-gap);
            // The inverted folds reveal more of the lower orchard shelf.
            // Temper that bounce underneath the next lobe, tapering to
            // zero at the crown. Keep the sky-facing gaps in the same place.
            overhang = lowLeaf*(1.-.28*gap)*(1.+.20*(1.-tier));
          } else {
            // Fans already have a shaded lip. Cast the upper fan onto
            // the exposed shelf beneath it, fading on the underside.
            overhang = lowLeaf*(.5-gapLight)*(1.-.70*shelter);
          }
          capLight = max(0.,aCrownAxis.y)*cap;
          vTreeLight.x *= 1.-.45*overhang;
        }
      }
      #endif
      vPlanes *= vPlanes;
      vBranch.xyz = site * (aLeafPaint.x * (.86+.32*variant))
        + vec3(variant,.37*variant,.74*variant);
      // Projected area of the sky hemisphere at this bough. Interpolate
      // one scalar with the existing rest-space relief coordinates.
      vBranch.w = .5+.5*aCrownAxis.y;
      #ifndef PETIT_NO_FANS
      if (aLeafPaint.y < -.5) {
        // On orchard lobes and ginkgo fans the opening favours one
        // shoulder. Keep the projected sky fraction bounded on fruit
        // as well, without changing the surface or the relief axes.
        vBranch.w = clamp(vBranch.w + .29*shoulder,0.,1.);
        // One tier gets more skylight through the gap, the opposite
        // tier less. aFlex is .092 * relative height squared even
        // when wind is off. Pivot near 73% of the full tree height.
        // Only leaves use this gain, not fruit skins or bark.
        vLeafPaint.x += (11.*aFlex-.54)*opening.y*vLeafPaint.z;
        // Apply after the tier offset so the gain stays positive even
        // at full flutter. Closed caps retain at least 39% of the gain.
        vLeafPaint.x += capLight*(1.+vLeafPaint.x);
        // Attenuate the final gain, including flutter. A fixed offset
        // here could push a shaded leaf below zero in a headwind.
        vLeafPaint.x -= .31*boughCover*(1.+vLeafPaint.x);
        // Attenuate positive irradiance without changing the rest-space
        // relief, pigment or silhouette. Leave sky-facing tips unfiltered.
        vBranch.w *= 1.-.44*overhang;
        vLeafPaint.x -= .38*overhang*(1.+vLeafPaint.x);
      }
      #endif
      // Tilt the existing aperture for scattering and transmission.
      // The trunk-to-leaf offset separates adjacent crowns, the local
      // axis separates boughs. Rotate both with the planting, independent
      // of wind and view. Petals already have a separate sunlit lobe.
      // Keep their existing highlights and apply only half the shade
      // response on the far side. Closed undersides stay closed.
      if (uCrownSun.y > 0.) {
        vec2 reach = position.xz + .56*aCrownAxis.xz;
        vec2 bough = instanceMatrix[0].xz*reach.x + instanceMatrix[2].xz*reach.y;
        float sideLight = smoothstep(-.68,.68,dot(bough,uCrownSun.xz))-.5;
        sideLight -= vTreeLight.y * max(0.,sideLight);
        float response = vLeafPaint.z * (1.-.5*vTreeLight.y);
        vBranch.w = min(1.,vBranch.w*(1.+response*sideLight));
        // sideLight is in [-.5,.5]. Keep the opening on the sunny
        // shoulder brighter. Scale the final gain including flutter.
        #ifndef PETIT_NO_FANS
        vLeafPaint.x -= .57*cleft*(.70-.60*sideLight)*(1.+vLeafPaint.x);
        #endif
        // The crown profile is a vertex-only lighting input. Work in
        // world directions, with the existing rest-space bough and height.
        if (uGroveReady && uSnowDust == 0. && vLeafPaint.z > 0. &&
            vTreeLight.y == 0. && vTreeLight.z == 0. && aFlex < .066) {
          ivec2 extent = textureSize(uGrove,0);
          ivec2 cell = ivec2(floor(plant)) + extent/2;
          vec4 mask = texelFetch(uGrove,clamp(cell,ivec2(0),extent-1),0);
          vec2 weight = mix(mask.yw,mask.xz,greaterThanEqual(bough,vec2(0.)));
          vec2 arc = bough*bough;
          float facing = dot(weight,arc)/max(.24,arc.x+arc.y);
          // The four sectors measure lateral cover. An upward-facing
          // spray with clear sky overhead still sees the sky in a row
          // of trees. Use the original local sky, before lip and fold
          // shading, so the upper surface of a lower bough can open too.
          float openSky = smoothstep(.05,.76,aCrownAxis.y) * aTreeLight.x;
          // Bend is .092 * restHeight^2. Taper out by 85% of the
          // original height and skip the lookup entirely above it.
          float low = 1.-smoothstep(.031,.066,aFlex);
          float blocked = facing * low * (1.-openSky) * vLeafPaint.z * (.90-.20*sideLight);
          vTreeLight.x *= 1.-.48*blocked;
          vBranch.w *= 1.-.36*blocked;
          vLeafPaint.x -= .30*blocked*(1.+vLeafPaint.x);
        }
        #ifndef PETIT_NO_FANS
        // Open one shoulder of a dry fan towards the lateral sky. Both
        // axes rotate with the planting, so orbit and wind cannot move
        // this lobe across the leaves. Keep needles and fruit unchanged.
        if (aLeafPaint.y < -.5 && uSnowDust == 0. && vLeafPaint.z > 0. &&
            vTreeLight.y == 0. && vTreeLight.z == 0.) {
          float flank = dot(bough,vec2(uCrownSun.z,-uCrownSun.x));
          float opening = smoothstep(-.65,.65,flank + 1.18*gapLight);
          // Folded orchard leaves face the next tier. Preserve their
          // shaded lower edge and limit the fill on upward-facing caps.
          float fan = step(-1.5,aLeafPaint.y);
          float sky = smoothstep(-.28,.42,aCrownAxis.y);
          float aperture = mix(.34*sky,1.,fan);
          float bend = vLeafPaint.z * aperture * (1.84*opening-.92);
          vBranch.w += bend*vBranch.w*(1.-vBranch.w);
          float gain = mix(-.39,.35-.29*vBranch.w,opening);
          float lip = (1.-fan)*(.18+.30*(1.-sky))*(1.-opening);
          vLeafPaint.x += vLeafPaint.z * (aperture*gain-lip) * (1.+vLeafPaint.x);
        }
        #endif
        #if NUM_DIR_LIGHTS == 1 && NUM_POINT_LIGHTS == 0 && NUM_SPOT_LIGHTS == 0
          if (uSnowDust == 0.) {
            // Tilt the whole crown independently of the local facet,
            // in the same rest frame as the bough opening. Long trunks
            // need linear height so the contact band stays at the base.
            vec2 radial = instanceMatrix[0].xz*position.x + instanceMatrix[2].xz*position.z;
            float stem = sqrt(max(0.,aFlex/.092));
            float height = stem + .32*smoothstep(.0,.38,stem)*dot(radial,uCrownSun.xz);
            if (vTreeLight.z > .5) {
              vTreeLight.z = 1.+clamp(height,0.,1.);
            } else {
              // Share some skylight between overlapping fans. Project a
              // pair of curved lobes through the *whole* crown in its
              // rest pose, so neither a new tier nor a change of face
              // normal restarts the bright band. Opening and variant
              // already vary per planting. Keep bright peach buds out.
              bool petals = aLeafPaint.x > 1.16 && vTreeLight.y > .5 && color.r < .86;
              if (vLeafPaint.z > 0. && (aLeafPaint.y < -.5 || petals)) {
                vec2 p = position.xz + (.60-stem)*opening;
                float lobes = (p.x*p.x-p.y*p.y)*opening.x + 2.*p.x*p.y*opening.y;
                float shaft = smoothstep(-.40,.43,.70*lobes + .34*dot(p,vec2(.75,-.66)+opening)
                  + .52*(variant-.5) + .30*(height-.67));
                // One overlapping spray shades a pocket across adjacent
                // tiers. Its centre leans out with the height of this
                // planting. Leave the crown tip clear and admit more
                // skylight on the opposite shoulder. Keep fruit trees
                // on the original irradiance curve.
                if (aLeafPaint.y == -1. || petals) {
                  vec2 pocket = p - 1.36*opening;
                  float rise = stem-.63;
                  float clear = smoothstep(.018,.37,dot(pocket,pocket)+2.4*rise*rise);
                  float opposite = smoothstep(0.,.32,-dot(p,opening));
                  shaft = mix(shaft,1.,.38*opposite)*(.05+.95*clear);
                }
                float sky = clamp(.50*height + .54*shaft - .12,0.,1.);
                // Keep most of the existing local shading in orchards.
                // All three targets are bounded, including the gain
                // applied as 1 + x. Do not touch the pigment or mask.
                float share = vLeafPaint.z * (aLeafPaint.y == -1. ? .76 : (petals ? .64 : .28));
                vBranch.w = mix(vBranch.w,sky,share);
                vTreeLight.x = mix(vTreeLight.x,.30+.65*sky,share);
                vLeafPaint.x = mix(vLeafPaint.x,-.56+.80*shaft+.13*stem,share);
              }
              // Give gold leaves the warm under-canopy return. The
              // fruit exclusion and blossom mask precede this test.
              float gold = vLeafPaint.z*(1.-vTreeLight.y)*smoothstep(0.,.28*max(.001,color.r),color.r-color.g);
              vTreeLight.z = -mix(smoothstep(.19,.92,height),1.,gold);
            }
          }
        #endif
      }
      ${broadleaf ? /* glsl */ `
      vRelief = vec4(vPlanes,vFoliage);
      vCrown = vec4(vLeafPaint.xz,vTreeLight.xz);
      // Only the ginkgo and orchard families hang their folds downward.
      // Family is constant per mesh and weather is uniform, so the sign
      // cannot cancel across a face. Keep the original weight in abs(y).
      if (aLeafPaint.y < -.5 && uCrownSun.y > 0. && uSnowDust == 0.) vCrown.y = -vCrown.y;
      // Baked exposure and all shelter factors stay strictly positive.
      // Mark the entire orchard mesh, including bark, so interpolation
      // preserves both the sign and the exposure magnitude at every edge.
      if (aLeafPaint.y < -1.5) vCrown.z = -vCrown.z;
      ` : ''}
      ` : /* glsl */ `
      if (aLeafPaint.z < -1.5) {
        // Use one hue across neighbouring flowers. The palette is tied
        // to world position and survives instance compaction and panning.
        if (aLeafPaint.z < -2.5 && aLeafPaint.x > 0.0 && sin(dot(plant,vec2(.123,-.19))) < -.68) {
          vColor.rgb = mix(vec3(.072,.116,.59),vec3(.55,.85,1.),aLeafPaint.x);
        }
        if (aLeafPaint.z == -2.) {
          float bank = sin(dot(plant,vec2(.74,.31))+.8*variant);
          vColor.rgb *= mix(vec3(.43,.68,1.16),vec3(1.15,1.03,.72),.5+.5*bank);
        }
        vLeafPaint.z = 0.0;
        float reach = distance(plant, uMeadowFocus.xy);
        float fadeOut = aLeafPaint.z < -2.5 ? smoothstep(27., ${SEDGE_REACH}.0, reach)
          : smoothstep(15., ${MEADOW_REACH}.0, reach);
        transformed *= (1.0 - fadeOut) * uMeadowFocus.z;
      }
      vColor.rgb *= mix(vec3(.91,.98,1.05),vec3(1.12,1.01,.84),variant);
      ${orchardPaint}
      if (aLeafPaint.z == -1.0) {
        // Stagger warm coral and pale peach along avenues, then vary
        // the blush across each crown. Gold pollen has the least blue
        // relative to its green and passes through unchanged.
        float family = fract(dot(plant,vec2(.219,.124)) + .15*variant);
        float blush = smoothstep(.13,.87, family + dot(position.xz,vec2(.15,-.18)));
        float petal = smoothstep(.0,.117,color.b - .67*color.g);
        vColor.rgb *= mix(vec3(1.),mix(vec3(1.04,.58,.87),vec3(1.11,1.46,1.23),blush),petal);
      }
      if (aLeafPaint.z > 0.0) {
        float warmth = fract(dot(plant,vec2(.7121,.3769)));
        vColor.rgb *= mix(vec3(.77,.93,1.27),vec3(1.13,1.06,.77),warmth);
        // New leaves break on one shoulder before the rest of the
        // crown. Keep mature growth cool under the warm young shoots.
        // Use the rest pose, so the tint never slides in a gust.
        float flank = dot(position.xz,vec2(variant-.5,warmth-.5));
        float leafFlush = smoothstep(-.44,.53,flank + .16*(position.y-2.65));
        vColor.rgb *= mix(vec3(.74,.87,1.09),vec3(1.28,1.13,.89),leafFlush);
      }
      `}
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */ `
      #include <common>
      ${streams}
      uniform float uSnowDust;
      uniform sampler2D uLeafPaint;
    `).replace('#include <color_fragment>', /* glsl */ `
      #include <color_fragment>
      ${kind === 'remodel' ? barkChip : ''}
    `).replace('#include <opaque_fragment>', /* glsl */ `
      ${kind === 'meadow' ? meadowLight : /* glsl */ `
      ${catalog ? relief(broadleaf) : /* glsl */ `
      const float transmission = 1.;
      float paintLight = texture2D(uLeafPaint,vLeafPaint.xy).r * 1.86;
      if (vLeafPaint.z < -.31 && vLeafPaint.z > -.43) {
        float groove = smoothstep(.70,1.17,paintLight);
        outgoingLight *= mix(vec3(.61,.68,.74),vec3(1.16,1.18,1.09),groove);
        outgoingLight += vec3(.039,.021,.005)*smoothstep(1.17,1.53,paintLight);
      }
      `}
      ${broadleaf ? 'const float bloom = 0.;' : `float bloom = ${catalog ? 'vTreeLight.y' : 'step(.5, -vLeafPaint.z)'};`}
      float leaf = max(0.0,vLeafPaint.z);
      float reliefWeight = leaf;
      if (uSnowDust > 0.) {
        ${snowDeposit}
        reliefWeight *= 1.0 - .68 * uSnowDust * powdered;
        leaf *= 1.0 - uSnowDust * powdered;
      }
      outgoingLight *= mix(1.0, paintLight, reliefWeight);
      ${broadleaf ? '' : 'outgoingLight += .084 * bloom * diffuseColor.rgb * transmission;'}
      ${rimLight}
      ${catalog ? 'rim *= 1.-.32*tissue;' : ''}
      #if NUM_DIR_LIGHTS > 0
        // Thin foliage transmits warm light when viewed against the sun.
        // Keep it on the painted parts, and let snow suppress it.
        vec3 sunDir = directionalLights[0].direction;
        float through = smoothstep(-.05,.79,-dot(normal,sunDir));
        vec3 transmitted = diffuseColor.rgb * directLight.color * transmission;
        ${broadleaf ? '' : 'outgoingLight += bloom * transmitted * (.023 + .114 * through) * vec3(1.,.752,.58);'}
        float forward = smoothstep(-.55,.8,-dot(eyeDir,sunDir));
        // The stock blossom surface carries the leaf motion mask too.
        // Do not add a second full warm lobe below a pink flower.
        ${catalog && !broadleaf ? 'transmitted *= 1.-.74*bloom;' : ''}
        // Reuse the shadowed sun in Lambert's final directional pass.
        // Sky fill remains cool below the overlapping lips of the crown.
        outgoingLight += leaf * (reflectedLight.indirectDiffuse * vec3(-.19,.02,.26)
          + transmitted * vec3(1.,.95,.49)
          * through * (.11+.23*forward+.09*rim));
      #endif
      `}
      ${catalog ? /* glsl */ `
      float returnWeight = vFoliage;
      #if NUM_DIR_LIGHTS == 1 && NUM_POINT_LIGHTS == 0 && NUM_SPOT_LIGHTS == 0
        if (directionalLights[0].color.g > 2.20 && uSnowDust == 0.) {
          // The sun already includes cloud and filtered shadow. Ignore
          // the small green bounce on a fully screened vertical face.
          float beam = clamp(1.075*(directLight.color.g/directionalLights[0].color.g-.15),0.,1.);
          float opening = abs(vTreeLight.z-wood);
          float exposed = opening*beam;
          returnWeight *= .38 + .28*opening + .34*exposed;

          // The existing sky and transmission terms supply the cool
          // fill. Keep the short contact ramp on the long bark faces.
          float shadeDepth = (1.-opening)*(1.-.73*beam);
          float root = max(0.,wood-5.88*opening);
          outgoingLight *= 1.-shadeDepth*mix(vec3(.22,.10,-.08),vec3(.33,.40,.16),wood)-.30*root;

          // Fade the soft reflection into bright pigments without
          // another pair of smoothsteps or a second sky return.
          float peak = max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
          float sheen = exposed*tissue*skyFraction*max(0.,1.-1.65*peak);
          outgoingLight += sheen*vec3(.050,.060,.049);
        }
      #endif
      ` : ''}
      outgoingLight += ${catalog ? 'returnWeight' : 'vFoliage'} * diffuseColor.rgb * vec3(1.0,.93,.60)
        * (.085 + .21 * rim * rim * transmission + (gl_FrontFacing ? .0 : .12));
      ${broadleaf ? /* glsl */ `
      // A higher orchard branch screens the warm rim and transmission.
      // The dry leaf weight in y still excludes fruit, bark and snow.
      // Ginkgo fans keep their fold gain without this second screen.
      if (vCrown.z < 0.) {
        float covered = clamp(max(0.,-vCrown.y)*(1.06-.62*skyFraction-.44*shelter)-foldGain,0.,1.);
        outgoingLight += covered * (reflectedLight.indirectDiffuse * vec3(.05,.08,.78)
                                  - outgoingLight * vec3(.50,.48,.08));
      }
      ` : ''}
      #include <opaque_fragment>
    `);
  };
  return mat;
}

/** Project a continuous pair of irregular leaf fields along the light
 * ray. All layers of one crown share the openings. Other trees have a
 * different offset, so overlapping crowns still cast a denser shadow.
 * This runs only when the existing directional shadow map is rebuilt.
 * The visible tree, its trunk shadow and its picking mesh stay opaque. */
function crownDepth(paint: THREE.DataTexture): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.customProgramCacheKey = () => 'catalog-crown-depth-v4';
  material.onBeforeCompile = shader => {
    shader.uniforms.uCanopy = { value: paint };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', /* glsl */ `
      #include <common>
      attribute vec3 aLeafPaint;
      attribute vec3 aTreeLight;
      varying vec4 vSunPatch;
    `).replace('#include <project_vertex>', /* glsl */ `
      #include <project_vertex>
      vec2 anchor = instanceMatrix[3].xz;
      vec2 offset = fract(mat2(.457,.243,-.183,.721)*anchor);
      // Keep openings together through the sun filter, instead of
      // losing isolated flecks to nine neighbouring depth tests.
      // A broadleaf crown has a mix of open and tightly knit sprays.
      // Keep its cutoff constant along each ray, even when that ray
      // crosses several layers. Short gaps in needle sprays survive
      // the shadow filter, with a higher cutoff than broad leaves on
      // average. Seed from the other axis to decorrelate mixed stands.
      float opening = aLeafPaint.y > .5 ? .014 + .030*offset.y : .018 + .040*offset.x;
      vSunPatch = vec4(mvPosition.xy * vec2(.16184,.20196)+offset,
                       aLeafPaint.z*(1.-aTreeLight.z), .66-opening);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */ `
      #include <common>
      uniform sampler2D uCanopy;
      varying vec4 vSunPatch;
    `).replace('#include <alphatest_fragment>', /* glsl */ `
      #include <alphatest_fragment>
      if (vSunPatch.z > .75) {
        vec2 uvA = vSunPatch.xy;
        vec2 uvB = mat2(1.43,.96,-.96,1.43)*uvA+.39;
        float light = .64*texture2D(uCanopy,uvA).r + .36*texture2D(uCanopy,uvB).r;
        if (light > vSunPatch.w) discard;
      }
    `);
  };
  return material;
}

function installTreePasses(mesh: THREE.InstancedMesh, depth?: THREE.MeshDepthMaterial): () => void {
  const previousDepth = mesh.customDepthMaterial;
  if (depth && !previousDepth) mesh.customDepthMaterial = depth;
  // Fill depth with the opaque canopy before the terrain (-1). The
  // turf, moss and flowers behind it can then fail depth before shading.
  // Custom overlay orders are owned by the editor, not the foliage pass.
  const priorOrder = mesh.renderOrder;
  if (priorOrder === 0) mesh.renderOrder = -2;
  // Rows at the end of a batch are often entirely behind the player. Trim just
  // that suffix during the colour draw, keeping IDs, uploads and casters intact.
  const beforeDraw = mesh.onBeforeRender, afterDraw = mesh.onAfterRender;
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4(), world = new THREE.Sphere();
  let instances = 0;
  mesh.onBeforeRender = function (...args) {
    beforeDraw.apply(this, args);
    instances = mesh.count;
    if (!instances || hasVisiblePrefix(mesh) || !args[3].hasAttribute('aFlex')) return;
    const camera = args[2], bounds = treeBounds(args[3]);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (; mesh.count > 0; mesh.count--) {
      mesh.getMatrixAt(mesh.count - 1, matrix);
      world.copy(bounds).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
      if (frustum.intersectsSphere(world)) break;
    }
  };
  mesh.onAfterRender = function (...args) {
    mesh.count = instances;
    afterDraw.apply(this, args);
  };

  // Shadow hooks run separately. Keep every caster, limiting only ornament indices.
  const before = mesh.onBeforeShadow, after = mesh.onAfterShadow;
  let count = Infinity;
  mesh.onBeforeShadow = function (...args) {
    before.apply(this, args);
    const geometry = args[4];
    count = geometry.drawRange.count;
    const end: number | undefined = geometry.userData.shadowCount;
    if (end !== undefined) geometry.drawRange.count = Math.max(0, Math.min(count, end - geometry.drawRange.start));
  };
  mesh.onAfterShadow = function (...args) {
    args[4].drawRange.count = count;
    after.apply(this, args);
  };
  return () => {
    if (depth && mesh.customDepthMaterial === depth) mesh.customDepthMaterial = previousDepth;
    if (mesh.renderOrder === -2) mesh.renderOrder = priorOrder;
    mesh.onBeforeRender = beforeDraw;
    mesh.onAfterRender = afterDraw;
    mesh.onBeforeShadow = before;
    mesh.onAfterShadow = after;
  };
}

// A grove can cover the whole island. A close camera should not force
// thousands of distant fruit and leaf details into the colour and sun
// passes. Choose a single shared mesh from the nearest visible member,
// retaining a generous margin for wind, branch overhang and motion.
class GroveRange {
  private clip = new THREE.Matrix4();
  private frustum = new THREE.Frustum();
  private instance = new THREE.Matrix4();
  private sphere = new THREE.Sphere();
  private ready = false;

  reset(): void {
    this.ready = false;
  }

  forGroup(group: InstanceGroup, camera: THREE.Camera | undefined, detail: TreeDetail): TreeDetail {
    if (detail < 2 || group.mesh.count < 32 || !(camera instanceof THREE.PerspectiveCamera)) return detail;
    if (!this.ready) {
      camera.updateWorldMatrix(true, false);
      this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      this.ready = true;
    }
    const { mesh, geo } = group;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!;
    // Include every yaw of the original box about the trunk, plus sway.
    const radius = Math.hypot(Math.max(-min.x, max.x), max.y * .5, Math.max(-min.z, max.z)) + .32;
    // Preserve fine detail through the telephoto presets and Ultra zoom.
    const reach = (detail === 3 ? 25 : 34) * Math.max(1, camera.projectionMatrix.elements[5]! / 1.92);
    const eye = camera.matrixWorld.elements;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, this.instance);
      const proxy = this.sphere;
      proxy.center.set(0, max.y * .5, 0);
      proxy.radius = radius;
      proxy.applyMatrix4(this.instance).applyMatrix4(mesh.matrixWorld);
      if (!proxy.radius) continue;
      // Depth, rather than Euclidean distance, governs apparent size at
      // the edges of a perspective view. Pad the frustum by another cell.
      const depth = (eye[12]! - proxy.center.x) * eye[8]! + (eye[13]! - proxy.center.y) * eye[9]!
        + (eye[14]! - proxy.center.z) * eye[10]!;
      proxy.radius += 1;
      if (depth - proxy.radius < reach && this.frustum.intersectsSphere(proxy)) return detail;
    }
    // Do not drop straight to the overview hull. Keep the fruit, flower
    // clusters and live wind even if the entire grove is outside the view.
    return detail === 3 ? 2 : 1;
  }
}

// The fragment discard for near-camera objects can inhibit early depth
// tests over the whole grove. fitTree gives every vertex one shared fade
// sphere, so prove the entire batch is clear before omitting that code.
// Walking and sightline views always retain their per-fragment masks.
class TreeFadeRange {
  private bounds = new WeakMap<THREE.BufferGeometry, THREE.Sphere>();
  private instance = new THREE.Matrix4();
  private modelView = new THREE.Matrix4();
  private anchor = new THREE.Vector3();

  clear(mesh: THREE.InstancedMesh, camera: THREE.Camera, start: number): boolean {
    const geometry = mesh.geometry;
    let sphere = this.bounds.get(geometry);
    if (!sphere) {
      const fade = geometry.getAttribute('aObjFade');
      if (!fade?.count) return false;
      sphere = new THREE.Sphere(new THREE.Vector3().fromBufferAttribute(fade, 0), fade.getW(0));
      this.bounds.set(geometry, sphere);
    }
    mesh.updateWorldMatrix(true, false);
    this.modelView.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, this.instance);
      // Match the shader's local instance scale, including nonuniform growth.
      const reach = sphere.radius * this.instance.getMaxScaleOnAxis() + start + .05;
      this.anchor.copy(sphere.center).applyMatrix4(this.instance).applyMatrix4(this.modelView);
      if (this.anchor.lengthSq() <= reach * reach) return false;
    }
    return true;
  }
}

// The shared catalogue shader is specialised for the renderer's opaque
// vertex-coloured Lambert. Leave custom finishes and face modes alone.
function stockTreeSurface(m: THREE.Material | THREE.Material[]): boolean {
  return catalogPaint(m) && m.flatShading && m.side === THREE.DoubleSide && m.shadowSide === null;
}

/** Reuse the live instance slots (transforms, hidden layers, previews and picking). Never
 * overwrite the shared model cache or group.geo, which remain the editor's sizing reference. */
export class VegetationLayer {
  private range = new GroveRange();
  private snow = { value: 0 };
  private neighbours = new CrownNeighbours();
  private crownSun = { value: new THREE.Vector3() };
  private wind = { value: 0 };
  private meadowMat: THREE.MeshLambertMaterial;
  private meadowSolid: THREE.MeshLambertMaterial;
  private mat: THREE.MeshLambertMaterial;
  private solid: THREE.MeshLambertMaterial;
  private paint = leafPaint();
  private relief = crownLight(this.paint);
  private canopyDepth = crownDepth(this.paint);
  private fadeRange = new TreeFadeRange();
  private cache = new Map<string, THREE.BufferGeometry | null>();
  private originals = new Map<InstanceGroup, {
    material: THREE.Material | THREE.Material[];
    mesh: THREE.InstancedMesh;
    restorePasses: () => void;
  }>();
  private versions = new WeakMap<THREE.InstancedMesh, number>();
  private catalog = new Map<THREE.BufferGeometry, {geometry: THREE.BufferGeometry; path: CrownPath}>();
  private broadleafMat: THREE.MeshLambertMaterial;
  private broadleafSolid: THREE.MeshLambertMaterial;
  private catalogMat: THREE.MeshLambertMaterial;
  private catalogSolid: THREE.MeshLambertMaterial;
  private mixedMat: THREE.MeshLambertMaterial;
  private mixedSolid: THREE.MeshLambertMaterial;
  private remodel = false;
  private meadow?: Meadow;
  private meadowFocus = { value: new THREE.Vector3() };
  animated = false;

  constructor(private scene: THREE.Scene, private fade: ProximityFade, time: THREE.IUniform<number>) {
    const inputs = { paint: this.paint, time, wind: this.wind, snow: this.snow,
      neighbours: this.neighbours, crownSun: this.crownSun, meadowFocus: this.meadowFocus };
    this.meadowMat = foliageMaterial(inputs, fade, 'meadow');
    this.meadowSolid = foliageMaterial(inputs, undefined, 'meadow');
    this.mat = foliageMaterial(inputs, fade);
    this.solid = foliageMaterial(inputs);
    inputs.paint = this.relief;
    // Preserve the original material ordering of fading vs solid groups.
    this.broadleafMat = foliageMaterial(inputs, fade, 'broadleaf');
    this.catalogMat = foliageMaterial(inputs, fade, 'spray');
    this.broadleafSolid = foliageMaterial(inputs, undefined, 'broadleaf');
    this.catalogSolid = foliageMaterial(inputs, undefined, 'spray');
    // Keep mixed streams on the general path without disturbing
    // normal draw order between solid and fading catalogue groups.
    this.mixedMat = foliageMaterial(inputs, fade, 'catalog');
    this.mixedSolid = foliageMaterial(inputs, undefined, 'catalog');
  }

  update(state: GridState, groups: ReadonlyMap<string, InstanceGroup>, focus: THREE.Vector3,
    distance: number, options: VegetationOptions): void {
    const detail = treeDetail(distance);
    this.snow.value = Number(!!options.snow);
    const sun = options.daySun;
    if (sun) this.crownSun.value.subVectors(sun.position,sun.target.position).normalize();
    else this.crownSun.value.setScalar(0);
    this.wind.value = options.wind && detail > 0 ? 1 : 0;
    if (this.remodel !== !!options.remodel) {
      this.restoreTrees();
      // The camera and map can be unchanged across a profile switch.
      // Release the old placement batches, including any decoration.
      this.meadow?.dispose();
      this.meadow = undefined;
      this.remodel = !!options.remodel;
    }
    if (options.trees && !this.remodel && sun && !options.snow) {
      this.neighbours.update(groups,state.template.width,state.template.height);
    } else this.neighbours.dispose();
    if (options.trees) {
      this.range.reset();
      const camera = this.fade.uniforms.uFadeMode.value === 0 ? options.camera : undefined;
      camera?.updateWorldMatrix(true, false);
      for (const [key, group] of groups) {
        if (!key.startsWith('m:tree-') || !group.mesh.count) continue;
        let geometry: THREE.BufferGeometry;
        let path: CrownPath = 'catalog';
        if (this.remodel) {
          const id = key.slice(2);
          const level = this.range.forGroup(group, options.camera, detail);
          const lodKey = id + '/' + level;
          if (!this.cache.has(lodKey)) {
            if (!group.geo.boundingBox) group.geo.computeBoundingBox();
            this.cache.set(lodKey, crown(id, group.geo.boundingBox!, level));
          }
          const variant = this.cache.get(lodKey);
          if (!variant) continue;
          geometry = variant;
          if (group.mesh.instanceMatrix.version !== this.versions.get(group.mesh)) {
            varyTrees(group);
            this.versions.set(group.mesh, group.mesh.instanceMatrix.version);
          }
        } else {
          const previous = this.originals.get(group);
          const bound = previous?.mesh === group.mesh && this.ownsCatalogMaterial(group.mesh) ? previous : undefined;
          if (previous && !bound) this.releaseCatalogTree(group);
          if (!group.geo.hasAttribute('color') || !stockTreeSurface(bound?.material ?? group.mesh.material)) {
            if (bound) this.releaseCatalogTree(group);
            continue;
          }
          let cached = this.catalog.get(group.geo);
          if (!cached) {
            const tree = catalogTree(group.geo, key.slice(2));
            cached = { geometry: tree, path: crownPath(tree) };
            this.catalog.set(group.geo, cached);
          }
          geometry = cached.geometry;
          path = cached.path;
        }
        const previous = this.originals.get(group);
        if (previous?.mesh !== group.mesh) {
          // ObjectLayer can grow the buffer by replacing the mesh in place.
          previous?.restorePasses();
          const mesh = group.mesh;
          // aLeafPaint.z also drives motion on solid surfaces. Only the
          // reviewed adult crowns can reuse it as a shadow-gap mask.
          // Keep saplings, green culms and fleshy stems on stock depth.
          const depth = !this.remodel && /^m:tree-(fir|ginkgo|mango|apple|plum|peach|flame|avocado)$/.test(key)
            ? this.canopyDepth : undefined;
          this.originals.set(group, { mesh, material: mesh.material, restorePasses: installTreePasses(mesh,depth) });
        }
        if (group.mesh.geometry !== geometry) {
          group.mesh.geometry = geometry;
          group.boundsStale = true;
        }
        const solid = camera && this.fadeRange.clear(group.mesh, camera, this.fade.uniforms.uFadeRange.value.y);
        if (this.remodel) group.mesh.material = solid ? this.solid : this.mat;
        else if (path === 'catalog') group.mesh.material = solid ? this.mixedSolid : this.mixedMat;
        else if (path === 'broadleaf') group.mesh.material = solid ? this.broadleafSolid : this.broadleafMat;
        else group.mesh.material = solid ? this.catalogSolid : this.catalogMat;
      }
      for (const [group, original] of this.originals) {
        if (groups.get(group.mesh.name) !== group) {
          original.restorePasses();
          this.originals.delete(group);
        }
      }
    } else this.restoreTrees();
    if (options.grass && detail >= 2) {
      this.meadow ??= new Meadow(this.scene, this.remodel ? this.mat : this.meadowMat, this.remodel);
      this.meadowFocus.value.set(focus.x, focus.z, 1 - THREE.MathUtils.smoothstep(distance, 25, 34));
      this.meadow.update(state, focus, options.camera);
      this.meadow.selectMaterial(this.fade, this.remodel ? this.solid : this.meadowSolid, options.camera?.position);
    } else {
      this.meadow?.dispose();
      this.meadow = undefined;
    }
    this.animated = !!this.wind.value && (!!this.meadow || this.originals.size > 0);
  }

  private ownsCatalogMaterial(mesh: THREE.InstancedMesh): boolean {
    return mesh.material === this.mixedMat || mesh.material === this.mixedSolid ||
      mesh.material === this.catalogMat || mesh.material === this.catalogSolid ||
      mesh.material === this.broadleafMat || mesh.material === this.broadleafSolid;
  }

  private releaseCatalogTree(group: InstanceGroup): void {
    const { mesh, material, restorePasses } = this.originals.get(group)!;
    restorePasses();
    // A new mesh or a live material override belongs to the editor.
    if (this.ownsCatalogMaterial(mesh)) mesh.material = material;
    if (mesh.geometry === this.catalog.get(group.geo)?.geometry) {
      mesh.geometry = group.geo;
      group.boundsStale = true;
    }
    this.originals.delete(group);
  }

  private restoreTrees(): void {
    for (const [group, { material, restorePasses }] of this.originals) {
      if (!this.remodel) {
        this.releaseCatalogTree(group);
        continue;
      }
      restorePasses();
      varyTrees(group, true);
      this.versions.delete(group.mesh);
      group.mesh.material = material;
      group.mesh.geometry = group.geo;
      group.boundsStale = true;
    }
    this.originals.clear();
  }

  dispose(): void {
    this.animated = false;
    this.neighbours.dispose();
    this.restoreTrees();
    this.meadow?.dispose();
    this.meadow = undefined;
    for (const geo of this.cache.values()) geo?.dispose();
    this.cache.clear();
    for (const {geometry} of this.catalog.values()) disposeCrownGeometry(geometry);
    this.catalog.clear();
    this.broadleafMat.dispose();
    this.broadleafSolid.dispose();
    this.catalogMat.dispose();
    this.catalogSolid.dispose();
    this.mixedMat.dispose();
    this.mixedSolid.dispose();
    this.meadowMat.dispose();
    this.meadowSolid.dispose();
    this.mat.dispose();
    this.solid.dispose();
    this.canopyDepth.dispose();
    this.relief.dispose();
    this.paint.dispose();
  }
}
