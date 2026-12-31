import * as THREE from 'three';
import type { GridState } from '../../../core/model/types';
import { bucketSpan } from '../../../core/grid/buckets';
import { GRASS_ZONE, RIM_ZONE, SAND_ZONE, isGrassZone, isRimZone } from '../../../core/game/zones';
import { DEEP_WATER, waterColor, zoneColor } from '../draw/palette';
import { SEA_FLOOR } from '../geometry/terrain/terrain-ground';
import { GROUND_SLAB_Y, SEA_Y, zoneSurface } from '../geometry/coords';

const REACH = 12;
const SEA = 0, SAND = 1, RIM = 2, GRASS = 3;


/** One signed cell-centred distance texture spans both the saved rectangle
 * and its four ocean strips. Red is positive offshore, negative inland.
 * Green holds the grass/sand mix. Blue distinguishes rim from beach. Only zone
 * changes invalidate it; riverbed painting does not redefine the sea. */
export class CoastField {
  private readonly land: Uint8Array;
  private readonly distance: Float32Array;
  private readonly bytes: Uint8Array;
  readonly texture: THREE.DataTexture;
  private readonly size: THREE.Vector2;
  private changed = true;

  constructor(state: GridState) {
    const { width, height } = state.template;
    this.size = new THREE.Vector2(width + REACH*2, height + REACH*2);
    const count = this.size.x * this.size.y;
    this.land = new Uint8Array(count);
    this.distance = new Float32Array(count);
    const bytes = new Uint8Array(count * 4);
    this.bytes = bytes;
    this.texture = new THREE.DataTexture(bytes, this.size.x, this.size.y, THREE.RGBAFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.read(state, 0, 0, width, height);
    this.flush();
  }

  private read(state: GridState, x0: number, y0: number, x1: number, y1: number): void {
    for (let y = y0; y < y1; y++) {
      let i = (y + REACH) * this.size.x + x0 + REACH;
      for (let x = x0; x < x1; x++, i++) {
        const cell = state.cells[y]?.[x];
        const land = !cell || zoneSurface(cell.zone) === 'sea' ? SEA
          : isGrassZone(cell.zone) ? GRASS : isRimZone(cell.zone) ? RIM : SAND;
        if (land !== this.land[i]) {
          this.land[i] = land;
          this.changed = true;
        }
      }
    }
  }

  updateBucket(state: GridState, cx: number, cy: number): void {
    if (cx < 0 || cy < 0) return;
    const { x0, y0, x1, y1 } = bucketSpan(cx, cy, state.template.width, state.template.height);
    this.read(state, x0, y0, x1, y1);
  }

  /** A two-pass chamfer transform, once per group of edits. Both sides of
   * a land/sea transition start half a cell away from the physical edge. */
  flush(): void {
    if (!this.changed) return;
    this.changed = false;
    const { land, distance: d, bytes, size: { x: w, y: h } } = this;
    d.fill(REACH);
    for (let y = 1; y < h-1; y++) for (let x = 1; x < w-1; x++) {
      const i = y*w+x, v = !!land[i];
      if (!!land[i-1] !== v || !!land[i+1] !== v || !!land[i-w] !== v || !!land[i+w] !== v) d[i] = .5;
      else d[i] = Math.min(REACH, Math.min(d[i-1]!, d[i-w]!) + 1,
        Math.min(d[i-w-1]!, d[i-w+1]!) + Math.SQRT2);
    }
    for (let y = h-2; y > 0; y--) for (let x = w-2; x > 0; x--) {
      const i = y*w+x;
      d[i] = Math.min(d[i]!, Math.min(d[i+1]!, d[i+w]!) + 1,
        Math.min(d[i+w-1]!, d[i+w+1]!) + Math.SQRT2);
    }
    // The mesh colours the grass-facing half of a rim cell green. Start
    // with that same midpoint, then soften isolated steps with a separable
    // [1,2,1] kernel. This costs one pass on zone edits, not nine samples
    // per pixel. The padded exterior is always sea.
    const sand = (i: number) => land[i] === GRASS ? 0 : land[i] === RIM ? 1 : 2;
    for (let i = 0; i < land.length; i++) {
      bytes[4*i] = Math.round(127.5 * (1 + (land[i] ? -1 : 1) * d[i]! / REACH));
      bytes[4*i+2] = land[i] === RIM ? 255 : 0;
      bytes[4*i+3] = 255;
      if (!land[i]) {
        bytes[4*i+1] = 255;

        continue;
      }
      const sides = sand(i-1) + sand(i+1) + sand(i-w) + sand(i+w);
      const corners = sand(i-w-1) + sand(i-w+1) + sand(i+w-1) + sand(i+w+1);
      bytes[4*i+1] = Math.round(255 * (4*sand(i) + 2*sides + corners) / 32);
    }
    this.texture.needsUpdate = true;
  }

  /** True only where the whole mesh is outside every branch of wetSand.
   * The field already includes the rim convolution. Bound both samples of
   * the linear filter and leave a further texel for edge interpolation.
   * All contributing R <= 64 gives beach < -5.9 (wash starts at -4.6).
   * G = 0 excludes the inland side of the grass / sand blend too. */
  inland(bounds: THREE.Box3): boolean {
    if (this.changed || bounds.isEmpty()) return false;
    const { x: w, y: h } = this.size;
    const x0 = Math.floor(bounds.min.x + w / 2 - 1.5);
    const y0 = Math.floor(bounds.min.z + h / 2 - 1.5);
    const x1 = Math.ceil(bounds.max.x + w / 2 + .5);
    const y1 = Math.ceil(bounds.max.z + h / 2 + .5);
    if (x0 < 0 || x1 >= w || y0 < 0 || y1 >= h) return false;
    for (let y = y0; y <= y1; y++) {
      for (let i = 4 * (y*w + x0), end = 4 * (y*w + x1); i <= end; i += 4) {
        if (this.bytes[i]! > 64 || this.bytes[i+1] !== 0) return false;
      }
    }
    return true;
  }

  /** Called after previewMaterial, which owns restoration of the original
   * hooks and program key. The same sampler is used on ground and water. */
  bind(material: THREE.Material, wet: boolean, flags = new THREE.Vector4(1,1,1,1)): void {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '|coast-rgba-wash';
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.uniforms.uTideFlags = { value: flags };
      shader.uniforms.uCoast = { value: this.texture };
      shader.uniforms.uCoastSize = { value: this.size };
      shader.fragmentShader = '#define COAST_FIELD\n' + shader.fragmentShader.replace('#include <common>', `
        #include <common>
        uniform vec4 uTideFlags;
        uniform sampler2D uCoast;
        // A continuous arrival time on both the dry slab and translucent
        // water. Successive fronts cross the coast at a shallow angle.
        float swashLine(vec2 s,float t) {
          float along = dot(s,vec2(.61,-.52));
          // The broader indentation slips along the beach while the
          // narrow tips drain back. Keep the positive reach below .65.
          float arc = sin(along*.89+.51*sin(along*.43)-.52*t);
          return .014+.418*sin(1.57*t+along*.38+.79*arc)+.154*arc+.055*sin(along*4.4-t);
        }
        // Break each finger into two short arcs where the wash recoils.
        // Both sides of the translucent water boundary sample the same phase.
        float swashFork(vec2 s, float t) {
          float a = dot(s,vec2(1.38,1.17)) + .73*sin(dot(s,vec2(2.17,-1.63))+.58*t);
          return smoothstep(-.48,.86,sin(a+t*.77)) * (.26+.09*sin(4.*a-t));
        }
        // Thin interconnected walls of air cells travel across the
        // sand and shallow sea in the same world-space phase. Warping
        // one standing wave by another avoids a second Voronoi search.
        float coastFroth(vec2 s, float t, float footprint) {
          if (footprint >= .15) return 0.;
          vec2 q = mat2(.8,.6,-.6,.8)*s;
          vec2 shape = q*vec2(9.6,7.9) + vec2(.8,-1.6)*t;
          // Stretch neighbouring cells in oblique directions. Use the
          // same two eddies to open the walls between them instead of
          // evaluating another short wave over the whole contact band.
          vec2 eddy = sin(mat2(.24,.41,.39,-.18)*shape+vec2(.2,-.31)*t);
          shape += 1.4*eddy;
          float air = cos(shape.x)+sin(shape.y)+.42*(eddy.x+eddy.y);
          float aa = min(.42,footprint*3.6);
          float net = 1.-smoothstep(.116,.452+.136*eddy.x+aa,abs(air));
          return net*(1.-smoothstep(.046,.15,footprint));
        }
        // Project the same broad bubble walls onto the sand under the
        // translucent sheet. Keep their phase independent of bed depth.
        float foamRaft(vec2 s, float t, float footprint) {
          return coastFroth(.445*s,.63*t,.445*footprint);
        }
        uniform vec2 uCoastSize;

        float coastDistance(vec2 p) {
          // This single-level field also runs behind per-fragment
          // river / sea branches. Do not infer derivatives there.
          return (textureLod(uCoast, p / uCoastSize + .5, 0.).r * 2. - 1.) * ${REACH.toFixed(1)};
        }`);
      if (!wet) shader.fragmentShader = shader.fragmentShader
        .replace('#include <alphamap_fragment>', wetSand)
        .replace('#include <aomap_fragment>', `
          #include <aomap_fragment>
          if (shoreWet) {
            // Lambert's irradiance inputs include scene lights and shadow
            // visibility. Apply the film to both light paths, never to albedo.
            vec3 response = shoreThrough + shoreReturn / max(diffuseColor.rgb,vec3(.01));
            reflectedLight.directDiffuse *= response;
            reflectedLight.indirectDiffuse *= response;
            #if NUM_HEMI_LIGHTS > 0
              if (capeFilm > 0.) {
                // The film reflects the live sky most strongly when viewed
                // edge-on. Rough sand breaks up the film, limiting its
                // mirror fraction even on a grazing view of the slope.
                float grazing = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
                float g2 = grazing*grazing;
                float mirror = capeFilm*(.02+.54*g2*g2*grazing);
                reflectedLight.directDiffuse *= 1.-mirror;
                reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse,hemisphereLights[0].skyColor,mirror);
              }
            #endif
          }
        `)
        .replace('#include <normal_fragment_begin>', `
          #include <normal_fragment_begin>
          if (beachBlend > 0.) {
            vec3 shoreNormal = normalize(mat3(viewMatrix)*vec3(beachGradient.x,1.,beachGradient.y));
            normal = normalize(mix(normal,shoreNormal,beachBlend));
          }
        `);
    };
  }

  dispose(): void { this.texture.dispose(); }
}

const floorTint = new THREE.Color().setRGB(...DEEP_WATER,THREE.SRGBColorSpace).toArray();

// Match the linear RGB conversion used when uploading a ground mesh.
const grassTint = new THREE.Color().setRGB(...zoneColor(GRASS_ZONE),THREE.SRGBColorSpace).toArray();
const sandTint = new THREE.Color().setRGB(...zoneColor(SAND_ZONE),THREE.SRGBColorSpace).toArray();

const rimTint = new THREE.Color().setRGB(...zoneColor(RIM_ZONE),THREE.SRGBColorSpace).toArray();
const seaTint = new THREE.Color().setRGB(...waterColor(),THREE.SRGBColorSpace).toArray();
const wetSand = /* glsl */ `
#include <alphamap_fragment>
// Only the original ground slab carries grass/sand transitions. Road
// coatings, cliff tops, submerged riverbeds and the editing grid stay intact.
bool shoreWet = false;
vec3 shoreThrough = vec3(1.), shoreReturn = vec3(0.);
float washOffset = 0.;
float capeFilm = 0.;
float beachBlend = 0.;
vec2 beachGradient = vec2(0.);
float coastPixel = length(fwidth(vGridW.xz));
if (vGridW.y < .09 && uLand.y > 0.) {
  vec3 coast = textureLod(uCoast, vGridW.xz / uCoastSize + .5, 0.).rgb;
  vec2 edge = coast.rg * 2. - 1.;
  float beach = edge.r * ${REACH.toFixed(1)};
  float overlap = 1. - smoothstep(.42, .93, abs(edge.g));
  // Identify sand from the original slab. Warm soil exposed beneath
  // green turf must not trigger the wave film or smooth beach normal.
  float sandShare = float(vColor.r > vColor.g && vColor.g > vColor.b);
  if (overlap > 0. && abs(vGridW.y - ${GROUND_SLAB_Y.toFixed(4)}) < .0005) {
    vec2 shore = mat2(.819,.574,-.574,.819) * vGridW.xz;
    // Reuse the exact pair already sampled for grass or warm sand.
    // Cool floor triangles have no land samples.
    float patchTone = slabNoise.x, grainTone = slabNoise.y;
    if (patchTone < 0.) {
      patchTone = meadowNoise(shore*.58);
      grainTone = meadowNoise(vGridW.xz*4.6 + vec2(vGridW.y*1.4,patchTone));
    }
    float fineScale = 1. - smoothstep(.025,.109,coastPixel);
    float tips = meadowNoise(shore*vec2(15.,7.) + 1.4*grainTone);
    float limit = edge.g + .52*(patchTone-.5)
      + fineScale*(.32*(grainTone-.5) + .19*(tips-.5));
    // Filter rim and beach independently on both sides of the seam.
    // Geometry coverage determines the mix. Grain modulates light alone.
    float sand = smoothstep(-.078 - coastPixel, .235 + coastPixel, limit);
    vec3 warm = mix(vec3(${sandTint.join(',')}),vec3(${rimTint.join(',')}),coast.b);
    vec3 mixed = mix(vec3(${grassTint.join(',')}),warm,sand);
    // Across the centre both source triangles must receive identical
    // light. Share the blade field too, and assign the fully covered
    // result directly to avoid rounding a blend with zero weight.
    float seamLight = mix(.56,.94,sand) * (1.+fineScale*(.11*(grainTone-.5)+.18*(tips-.5)));
    float seamShade = (1.-sand) * fineScale * (.64*(grainTone-.5)+.44*(tips-.5));
    if (overlap == 1.) {
      diffuseColor.rgb = mixed;
      landGain = seamLight;
      bladeShade = seamShade;
      grassShare = 1.-sand;
      sandShare = sand;
    } else {
      diffuseColor.rgb = mix(diffuseColor.rgb,mixed,overlap);
      landGain = mix(landGain,seamLight,overlap);
      bladeShade = mix(bladeShade,seamShade,overlap);
      grassShare = mix(grassShare,1.-sand,overlap);
      sandShare = mix(sandShare,sand,overlap);
    }
  }

  if (sandShare > 0. && beach > -4.6 && vGridW.y > ${(SEA_FLOOR-.01).toFixed(3)}) {
    // A broader footprint for the last high-water mark softens single-cell
    // stair steps. Keep the original signed sample for the submerged edge.
    vec2 s = vGridW.xz;
    vec2 arc = vec2(.93,.51);
    vec2 across = vec2(arc.y,-arc.x);
    vec2 front = vec2(coastDistance(s+arc),coastDistance(s+across));
    vec2 rear = vec2(coastDistance(s-arc),coastDistance(s-across));
    float tide = .34*beach + .165*dot(front+rear,vec2(1.));
    // Reuse the run-up samples for a smooth seaward normal. Approach
    // horizontal at the slab and again where the toe meets the seabed.
    float bedCover = smoothstep(${SEA_FLOOR.toFixed(3)},${(SEA_Y-.012).toFixed(3)},vGridW.y);
    if (vGridW.y < ${GROUND_SLAB_Y.toFixed(3)} && beach > -.6) {
      float bend = smoothstep(.0,.112,${GROUND_SLAB_Y.toFixed(3)} - vGridW.y);
      beachGradient = mat2(arc,across)*(front-rear)*(.32*bend*bedCover);
      beachBlend = (.91+.09*(1.-bedCover))*sandShare*smoothstep(-.6,-.2,beach);
    }
    float eddy = meadowNoise(s*.46) - .5;
    float sandGrain = meadowNoise(s*5.7) - .5;
    float drift = tide + 1.16*eddy + .46*sin(dot(s,vec2(.454,-.372))+eddy) + .14*sandGrain;
    float wash = smoothstep(-3.57,-.42,drift) * sandShare;
    float lip = 1.-smoothstep(.038,.185+coastPixel,abs(drift+2.24));
    float apron = smoothstep(.45,.93,edge.g);
    float slope = 1. - smoothstep(${SEA_Y.toFixed(3)}, ${GROUND_SLAB_Y.toFixed(3)},vGridW.y);
    // Water in the pores attenuates the return of the actual underlying
    // zone. A shallow surface film filters red more strongly than blue.
    shoreWet = true;
    float moisture = wash*apron;
    float waterFilm = smoothstep(-.62,.52,tide+.61*eddy+.13*sandGrain);
    float depth = max(slope,waterFilm*.53)*apron*sandShare;
    shoreThrough *= 1.-moisture*(.68-.095*eddy-.055*sandGrain);
    shoreThrough *= 1.-depth*vec3(.59,.27,.13);
    shoreReturn += .041*lip*apron*sandShare;

    // On the dry side both contact and run-up are bounded. Even at
    // maximum wash the film, branch and spume cannot reach this far.
    // Retain damp sand and high-water line everywhere.
    if (slope > 0. || max(tide,beach) > -1.54-coastPixel) {
      // A millimetre-thin wet film on the apron. Both render passes use
      // the same world-space run-up, even on the inside of a narrow cove.
      float washTime = uStreamTime*uTideFlags.y;
      float runup = swashLine(s,washTime);
      float split = swashFork(s,washTime);
      // A retreating sheet exposes the crest before the submerged toe.
      // Fade its displacement out at sea level so the projected pattern
      // still spans the slope and the sea floor in the same phase.
      washOffset = (.13*eddy + .08*sandGrain - .12*runup)*(1.-slope)*apron*sandShare;
      // Follow the actual fall of the mesh at a headland. A smoothed
      // distance alone can cut across the crest and strand a dry square.
      float shoal = smoothstep(-.54,.35,tide+.25*eddy) * smoothstep(.04,.48,tide-beach);
      float contact = mix(tide,beach,.62) + .26*shoal;
      // A convex corner in the centre-sampled distance field can be
      // classified as open water even on flat, dry land. Clamp the film
      // to the curved mesh and carry the toe whitewater up the slope.
      // Compress the run-up over the crest without flattening its entire
      // plateau to a single phase. The wash wraps both sides of a cone.
      contact -= .63*max(0.,contact-.025);
      contact = mix(contact,.406*slope,smoothstep(.0,.38,slope));
      // A second, lower front spills along the visible side of a sand
      // spit. Let it bend back toward wetter sand on the exposed face.
      float edgeWrap = smoothstep(.0,.42,slope)*(.32+.68*shoal);
      float flow = contact - runup + .173*sandGrain + .088*eddy - .074*edgeWrap;
      // The run-up widens along a sloping face. Break the rim where
      // retracing threads expose sand instead of a flat white corner.
      float spread = .068+.089*slope+.069*shoal;
      float rimFoam = 1.-smoothstep(spread,.273+spread+coastPixel,abs(flow));
      float branch = 1.-smoothstep(.016,.089+coastPixel,abs(flow-.09-split));
      float spume = smoothstep(.24,.78,meadowNoise(9.6*s+vec2(eddy,flow)));
      float foamEdge = max(rimFoam*(.27+.57*spume),branch*(.23+.67*spume));
      float film = max(smoothstep(-.27,.32,flow),slope)*apron*sandShare*uTideFlags.x;
      // A straight beach drops to the waterline within half a cell.
      // At a convex turn the distance field runs ahead of the actual
      // descent. Only the part of this shoulder still carrying a film
      // can catch sky light. Hand off to the water at the submerged toe.
      capeFilm = film*uTideFlags.w*smoothstep(.10,.52,beach-.5*slope)*(1.-smoothstep(.78,1.,slope));
      float exposure = smoothstep(.08,.42,beach-tide)*smoothstep(.06,.65,film);
      foamEdge *= 1.-.48*exposure*(1.-spume);
      float turn = exposure;
      if (film > .0) {
        float dryEdge = foamEdge;
        float backwash = coastFroth(s,washTime,coastPixel);
        // The same perforated sheet crosses from wet sand into the sea.
        // Leave darker windows behind the advancing front at headlands.
        float cells = backwash*(.78+.22*spume)*smoothstep(.0,.28,film);
        float windows = (1.-backwash)*smoothstep(.04,.46,film);
        float curl = 1.-smoothstep(.017,.167+coastPixel,
          abs(slope-.58-.23*sin(2.4*washTime+3.2*s.x-2.1*s.y)-.36*sandGrain));
        float lipFoam = smoothstep(.17,.82,slope+.28*sandGrain)*(.26+.43*spume);
        foamEdge = max(foamEdge,max(cells,lipFoam));
        foamEdge = max(foamEdge,curl*(.44+.56*spume));
        // Spread the returning tongue across the convex shoulder, where
        // the filtered shelf and the raw waterline diverge most.
        float shoulder = 1.-smoothstep(.025,.16+coastPixel,abs(slope-.19-.24*sandGrain));
        foamEdge = max(foamEdge,shoal*shoulder*(.56+.42*spume));
        foamEdge *= 1.-windows*(.82-.17*spume);
        // Scalloped run-up stays white over wet sand even after the
        // small air cells dissolve at a shallow viewing angle.
        float leadingLip = 1.-smoothstep(.047,.195+.68*coastPixel,abs(flow+.032));
        foamEdge = max(foamEdge,leadingLip*(.59+.26*spume)*(.75+.25*film));

        foamEdge = mix(dryEdge,foamEdge,smoothstep(0.,.12,film));
      }
      // Model the moving water and bubbles in front of the substrate.
      // Their reflected radiance is independent of any sand texture.
      float cover = film*(.74-.13*turn);
      float bubbles = clamp(foamEdge*apron*sandShare*uTideFlags.x*(.79+.21*sandGrain+.14*eddy),0.,1.);
      float toe = smoothstep(.67,.98,slope)*film;
      vec3 sky = vec3(${seaTint.join(',')})*vec3(.46,.66,.52)*(.72+.27*spume+.09*eddy);
      shoreThrough *= (1.-cover)*(1.-bubbles);
      shoreReturn = mix(shoreReturn,sky,cover);
      shoreReturn = mix(shoreReturn,vec3(.89,.982,.922),bubbles);
      shoreReturn += vec3(.13,.21,.23)*toe*(.48+.52*spume+.31*edgeWrap);

    }

    // The translucent slope meets the original sea floor at its toe.
    shoreThrough *= bedCover;
    shoreReturn = mix(vec3(${floorTint.join(',')}),shoreReturn,bedCover);

  }
  // At a low camera pitch, the beach crest can hide the entire toe.
  // Intersect each visible sample's eye ray with the *same* sea plane,
  // on either side of the surface. A one-sided offset leaves a straight
  // cut where the screen jumps from dry shoulder to submerged floor.
  float beachReach = beach + .32 + washOffset;
  if (uTideFlags.x > .5 && beachReach > -.26 && beach < 1.54 &&
      vGridW.y >= ${(SEA_FLOOR-.001).toFixed(3)} &&
      (sandShare > .0 || abs(vGridW.y - ${SEA_FLOOR.toFixed(3)}) < .001)) {
    vec3 eye = cameraPosition-vGridW;
    float lift = ${SEA_Y.toFixed(3)}-vGridW.y;
    vec2 plane = vGridW.xz+eye.xz*(lift/max(eye.y,.38));
    float atSea = coastDistance(plane);
    // The two projections can meet almost at right angles inside a cove.
    // Multiplying their separate ramps pinches the wet sand to a dark V.
    // Round the intersection in cell units, then filter ONE front. This
    // quadratic smooth minimum equals the nearer limit outside the bend.
    float seaReach = atSea + .085;
    const float radius = .38;
    float overlapWidth = max(0.,radius-abs(beachReach-seaReach));
    float front = min(beachReach,seaReach) - overlapWidth*overlapWidth*(.25/radius);
    float wet = smoothstep(-.26,.26,front)*(1.-smoothstep(.92,1.54,beach))
      *(1.-smoothstep(.72,1.14,atSea));
    // Do not evaluate either moving foam network behind a zero mask.
    if (wet > 0.) {
      float now = uStreamTime*uTideFlags.y;
      float net = coastFroth(plane,now,min(coastPixel,.033));
      float broad = smoothstep(.031,.086,coastPixel);
      if (broad > 0.) {
        net = max(net*(1.-.34*broad),broad*foamRaft(plane,now,coastPixel));
      }
      // Gather the existing bubbles along the rolling lip. Keep holes
      // between them and leave the deeper water and dry slab untouched.
      float curl = 1.-smoothstep(.018,.155+min(coastPixel,.055),abs(front));
      net += .53*curl*(1.-net);
      vec3 shoal = vec3(${seaTint.join(',')})*vec3(.42,.68,.51)*(.57+.39*smoothstep(.12,.82,atSea));
      shoreWet = true;
      shoreThrough *= 1.-wet;
      shoreReturn = mix(shoreReturn,mix(shoal,vec3(.87,1.,.91),.87*net),wet);
      // Keep a bright rolled face from breaking up the shared reflection.
      beachBlend = mix(beachBlend,1.,wet);
      beachGradient *= 1.-wet;
    }
  }
}
`;
