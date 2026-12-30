import * as THREE from 'three';
import type { GridState } from '../../../core/model/types';
import { bucketSpan } from '../../../core/grid/buckets';
import { GRASS_ZONE, SAND_ZONE, isGrassZone, isRimZone } from '../../../core/game/zones';
import { DEEP_WATER, zoneColor } from '../draw/palette';
import { SEA_FLOOR } from '../geometry/terrain/terrain-ground';
import { GROUND_SLAB_Y, SEA_Y, zoneSurface } from '../geometry/coords';

const REACH = 12;
const SEA = 0, SAND = 1, RIM = 2, GRASS = 3;

// The eight highest non-white green values on the sea side still
// saturate the sand apron (> .93 after remapping). Store the direction
// of the cobbles emitted by beachSlope there, without a second texture.
function cobbleDirection(land: Uint8Array, i: number, width: number): number {
  const left = Number(land[i-1] === SAND), right = Number(land[i+1] === SAND);
  const up = Number(land[i-width] === SAND), down = Number(land[i+width] === SAND);
  const x = right-left, z = down-up;
  if (!x || !z) {
    if (left+right+up+down !== 1 || land[i-width-1] === SAND || land[i-width+1] === SAND ||
        land[i+width-1] === SAND || land[i+width+1] === SAND) return 0;
  }
  const direction = 3*z + x;
  return direction < 0 ? direction+9 : direction;
}

/** One signed cell-centred distance texture spans both the saved rectangle
 * and its four ocean strips. Red is positive offshore, negative inland.
 * Green is the grass/sand mix across the half-cell rim. Only zone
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
    const bytes = new Uint8Array(count * 2);
    this.bytes = bytes;
    this.texture = new THREE.DataTexture(bytes, this.size.x, this.size.y, THREE.RGFormat);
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
      bytes[2*i] = Math.round(127.5 * (1 + (land[i] ? -1 : 1) * d[i]! / REACH));
      if (!land[i]) {
        bytes[2*i+1] = 255;
        if (d[i] === .5) {
          const x = i % w, y = Math.floor(i / w);
          if (x >= REACH && x < w-REACH && y >= REACH && y < h-REACH) {
            bytes[2*i+1] = 255 - cobbleDirection(land,i,w);
          }
        }
        continue;
      }
      const sides = sand(i-1) + sand(i+1) + sand(i-w) + sand(i+w);
      const corners = sand(i-w-1) + sand(i-w+1) + sand(i+w-1) + sand(i+w+1);
      bytes[2*i+1] = Math.round(255 * (4*sand(i) + 2*sides + corners) / 32);
    }
    this.texture.needsUpdate = true;
  }

  /** Called after previewMaterial, which owns restoration of the original
   * hooks and program key. The same sampler is used on ground and water. */
  bind(material: THREE.Material, wet: boolean, flags = new THREE.Vector4(1,1,1,1)): void {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '|coast-rg-rim';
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
          float arc = sin(along*.89+.51*sin(along*.43));
          return .03+.31*sin(1.52*t+along*.39+.6*arc)+.18*arc+.066*sin(along*5.+t);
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
          if (footprint >= .151) return 0.;
          vec2 q = mat2(.8,.6,-.6,.8)*s;
          vec2 shape = q*vec2(10.8,8.5) + vec2(.8,-1.6)*t;
          shape += 1.04*sin(shape.yx*.72+vec2(t,-.6*t));
          float air = cos(shape.x)+sin(shape.y)+.39*cos(shape.x*1.7+shape.y);
          float aa = min(.42,footprint*3.6);
          float net = 1.-smoothstep(.116,.452+aa,abs(air));
          return net*(1.-smoothstep(.046,.15,footprint));
        }
        // Project the same broad bubble walls onto the sand under the
        // translucent sheet. Keep their phase independent of bed depth.
        float foamRaft(vec2 s, float t, float footprint) {
          return coastFroth(.445*s,.63*t,.445*footprint);
        }
        uniform vec2 uCoastSize;
        // Match beachSlope's hashInts01(x,y,19) on marked cells only.
        uint cobbleStep(uint h, uint v) {
          h = (h ^ v) * 0x01000193u;
          return (h ^ (h >> 13u)) * 0x5bd1e995u;
        }
        float cobbleWash(vec2 p, float t, float pixel) {
          if (pixel >= .12) return 0.;
          vec2 cell = p + .5*uCoastSize;
          vec2 mark = texelFetch(uCoast,ivec2(floor(cell)),0).rg;
          if (mark.r < .5 || mark.g > .999) return 0.;
          float dir = floor(255.*(1.-mark.g)+.5);
          if (dir > 4.) dir -= 9.;
          float z = floor((dir+1.)/3.);
          vec2 side = vec2(dir-3.*z,z);
          uvec2 id = uvec2(floor(cell)-${REACH.toFixed(1)});
          uint h = cobbleStep(cobbleStep(cobbleStep(0x811c9dc5u,id.x),id.y),19u);
          float seed = float(h ^ (h >> 15u)) / 4294967296.;
          vec2 q = fract(cell)-.5;
          bool tip = dot(side,side)<1.5;
          vec2 lateral = vec2(-side.y,side.x);
          vec2 a = side*vec2(.18,.19), b = side*vec2(.23,.01);
          if (tip) {
            float offset = .32*seed-.16;
            a = side*.203 + lateral*offset;
            b = side*.146 + lateral*(offset+(seed>.5 ? -.212 : .212));
          }
          float d = length((q-a)*vec2(1.,1.16)) - (tip ? .145+.015*seed : .124+.051*seed);
          if (tip || seed>.35) d = min(d,length((q-b)*vec2(1.,1.16)) - (tip ? .103 : .091));
          // Split over the two shoulders, then reunite in a thinner curl.
          float phase = dot(q,lateral)*14. + t*2.7 + 7.*seed;
          d += .024*sin(phase);
          float head = 1.-smoothstep(.008,.061+pixel,abs(d-.014));
          float tail = 1.-smoothstep(.003,.035+pixel,abs(d-.106-.023*sin(phase*.63)));
          float fade = 1.-smoothstep(.414,.50,max(abs(q.x),abs(q.y)));
          return fade*(1.-smoothstep(.043,.12,pixel))*max(head,tail*(.48+.41*cos(phase)));
        }
        float coastDistance(vec2 p) {
          // This single-level field also runs behind per-fragment
          // river / sea branches. Do not infer derivatives there.
          return (textureLod(uCoast, p / uCoastSize + .5, 0.).r * 2. - 1.) * ${REACH.toFixed(1)};
        }`);
      if (!wet) shader.fragmentShader = shader.fragmentShader
        .replace('#include <alphamap_fragment>', wetSand)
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

const wetSand = /* glsl */ `
#include <alphamap_fragment>
// Only the original ground slab carries grass/sand transitions. Road
// coatings, cliff tops, submerged riverbeds and the editing grid stay intact.
float beachBlend = 0.;
vec2 beachGradient = vec2(0.);
float coastPixel = length(fwidth(vGridW.xz));
if (vGridW.y < .09 && uLand.y > 0.) {
  vec2 edge = textureLod(uCoast, vGridW.xz / uCoastSize + .5, 0.).rg * 2. - 1.;
  float beach = edge.r * ${REACH.toFixed(1)};
  float overlap = 1. - smoothstep(.42, .93, abs(edge.g));
  // Identify sand from the original slab. Warm soil exposed beneath
  // green turf must not trigger the wave film or smooth beach normal.
  float sandShare = float(vColor.r > vColor.g && vColor.g > vColor.b);
  if (overlap > 0. && abs(vGridW.y - ${GROUND_SLAB_Y.toFixed(4)}) < .0005) {
    vec2 shore = mat2(.819,.574,-.574,.819) * vGridW.xz;
    // Reuse the exact pair already sampled for grass or warm sand.
    // The cool floor and cobbles have no land samples.
    float patchTone = slabNoise.x, grainTone = slabNoise.y;
    if (patchTone < 0.) {
      patchTone = meadowNoise(shore*.58);
      grainTone = meadowNoise(vGridW.xz*4.6 + vec2(vGridW.y*1.4,patchTone));
    }
    float fineScale = 1. - smoothstep(.025,.109,coastPixel);
    float tips = meadowNoise(shore*vec2(15.,7.) + 1.4*grainTone);
    float limit = edge.g + .52*(patchTone-.5)
      + fineScale*(.32*(grainTone-.5) + .19*(tips-.5));
    // Only blend the two source palettes at the grass / sand seam.
    // Geometry coverage determines the mix. Grain modulates light alone.
    float sand = smoothstep(-.078 - coastPixel, .235 + coastPixel, limit);
    vec3 mixed = mix(vec3(${grassTint.join(',')}),vec3(${sandTint.join(',')}),sand);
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
  // Foamy collars climb the wet flank but leave the dry rock caps visible.
  if (beach > -.1 && beach < 1.18 && sandShare == 0. && diffuseColor.b > diffuseColor.r &&
      vGridW.y > ${SEA_Y.toFixed(3)} && uTideFlags.x > 0.) {
    float waveTime = uStreamTime*uTideFlags.y;
    float collar = cobbleWash(vGridW.xz,waveTime,coastPixel);
    float rise = .131+.031*sin(dot(vGridW.xz,vec2(9.,-7.))+waveTime*2.);
    float flank = 1.-smoothstep(rise-.044,rise+.039,vGridW.y - ${SEA_Y.toFixed(3)});
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.93,1.,.96),.89*flank*collar);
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
    vec3 dampSand = vec3(.277,.109,.069)*(1.+.31*eddy+.137*sandGrain);
    vec3 wading = vec3(.151,.217,.141)*(1.+.21*eddy);
    diffuseColor.rgb = mix(diffuseColor.rgb,dampSand,wash*apron*.974);
    diffuseColor.rgb += vec3(.055,.039,.027)*lip*apron*sandShare;
    float waterFilm = smoothstep(-.62,.52,tide+.61*eddy+.13*sandGrain);
    diffuseColor.rgb = mix(diffuseColor.rgb,wading,max(slope,waterFilm*.53)*apron*sandShare);

    // On the dry side both contact and run-up are bounded. Even at
    // maximum wash the film, branch and spume cannot reach this far.
    // Retain the shell chips, damp sand and high-water line everywhere.
    if (slope > 0. || max(tide,beach) > -1.54-coastPixel) {
      // A millimetre-thin wet film on the apron. Both render passes use
      // the same world-space run-up, even on the inside of a narrow cove.
      float washTime = uStreamTime*uTideFlags.y;
      float runup = swashLine(s,washTime);
      float split = swashFork(s,washTime);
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
        if (beach > -.1 && beach < 1.18) {
          float collar = cobbleWash(s,washTime,coastPixel);
          foamEdge = max(foamEdge,collar*(.91+.24*spume));
        }
        foamEdge = mix(dryEdge,foamEdge,smoothstep(0.,.12,film));
      }
      // Keep a warm patch on the dry crest, even in profile.
      vec3 swashTint = mix(vec3(.105,.207,.154),vec3(.046,.289,.247),slope);
      swashTint *= .89+.27*spume+.09*eddy;
      diffuseColor.rgb = mix(diffuseColor.rgb,swashTint,film*(.87-.11*turn));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.89,.982,.922),
        foamEdge*apron*sandShare*uTideFlags.x*(.79+.21*sandGrain+.14*eddy));
      // Reflect skylight up the steep, shaded face in albedo space so
      // the last white ripples reach the toe under varying illumination.
      float toe = smoothstep(.67,.98,slope)*film;
      diffuseColor.rgb *= 1.+vec3(.18,.25,.27)*film*edgeWrap;
      diffuseColor.rgb += vec3(.13,.21,.23)*toe*(.48+.52*spume);

    }

    // Submerged triangles meet the opaque sea floor underneath the
    // translucent shelf. Fade their foam and albedo before they intersect.
    diffuseColor.rgb = mix(vec3(${floorTint.join(',')}),diffuseColor.rgb,bedCover);

    // Jittered pairs of shell chips cast a tiny warm shadow in the drift
    // line. Fade the print before its narrow axis falls below a pixel.
    float resolveShell = 1.-smoothstep(.036,.092,coastPixel);
    if (resolveShell > 0. && apron > .0) {
      vec2 site = mat2(.80,.60,-.60,.80)*s*1.93;
      vec2 block = floor(site);
      float variant = meadowHash(block);
      float band = 1.-smoothstep(.42,1.62,abs(drift+1.88));
      float keep = smoothstep(.94-.46*band,.99,variant)*resolveShell*apron*sandShare;
      // The drift band is sparse. Avoid three hashes and the ellipse
      // distances where no shell can affect the underlying pigment.
      if (keep > 0.) {
        vec2 chip = fract(site)-.5 + .45*(vec2(meadowHash(block+11.),meadowHash(block+2.))-.5);
        float aa = min(.065,coastPixel*.84);
        vec2 scaleChip = vec2(1.,1.47);
        float shell = length(chip*scaleChip);
        float second = length((chip-vec2(.145,-.073))*scaleChip);
        float mask = 1.-smoothstep(.041-aa,.097+aa,min(shell,second*1.85));
        float shade = 1.-smoothstep(.034,.122+aa,length((chip+vec2(.023,.039))*scaleChip));
        vec3 shellTint = mix(vec3(.62,.285,.162),vec3(1.26,1.12,.798),meadowHash(block+7.));
        diffuseColor.rgb *= 1.-.33*shade*keep;
        diffuseColor.rgb = mix(diffuseColor.rgb,shellTint,keep*mask);
      }
    }
  }
  // At a low camera pitch, the beach crest can hide the entire toe.
  // Intersect each visible sample's eye ray with the *same* sea plane,
  // on either side of the surface. A one-sided offset leaves a straight
  // cut where the screen jumps from dry shoulder to submerged floor.
  if (uTideFlags.x > .5 && beach > -.46 && beach < 1.54 &&
      vGridW.y >= ${(SEA_FLOOR-.001).toFixed(3)} &&
      (sandShare > .0 || abs(vGridW.y - ${SEA_FLOOR.toFixed(3)}) < .001)) {
    vec3 eye = cameraPosition-vGridW;
    float lift = ${SEA_Y.toFixed(3)}-vGridW.y;
    vec2 plane = vGridW.xz+eye.xz*(lift/max(eye.y,.38));
    float atSea = coastDistance(plane);
    float reach = smoothstep(-.46,.015,beach)*(1.-smoothstep(.92,1.54,beach));
    float wet = reach*smoothstep(-.09,.27,atSea)*(1.-smoothstep(.72,1.14,atSea));
    // Do not evaluate either moving foam network behind a zero mask.
    if (wet > 0.) {
      float now = uStreamTime*uTideFlags.y;
      float net = coastFroth(plane,now,min(coastPixel,.033));
      float broad = smoothstep(.031,.086,coastPixel);
      if (broad > 0.) {
        net = max(net*(1.-.34*broad),broad*foamRaft(plane,now,coastPixel));
      }
      vec3 shoal = mix(vec3(.107,.212,.152),vec3(.076,.374,.291),smoothstep(.12,.82,atSea));
      diffuseColor.rgb = mix(diffuseColor.rgb,mix(shoal,vec3(.87,1.,.91),.87*net),wet);
      // Keep a bright rolled face from breaking up the shared reflection.
      beachBlend = mix(beachBlend,1.,wet);
      beachGradient *= 1.-wet;
    }
  }
}
`;
