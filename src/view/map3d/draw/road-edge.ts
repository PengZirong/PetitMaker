import type { Material } from 'three';
import type { RoadMaterialPattern } from '../../../config/catalog/road-material';

type Finish = 'garden' | 'earth' | 'cobble';

/** Match only the catalog's own stock image at its native scale. User patterns and prints
 * on top of those roads still retain their material, sampling, transparency and orientation. */
export function roadFinish(id: string, pattern?: RoadMaterialPattern): Finish | undefined {
  if (typeof pattern !== 'object' || pattern.kind !== 'image' || pattern.image !== id) return;
  if (id === 'path-cobblestone' && pattern.repeat === 3) return 'cobble';
  if (id === 'path-garden-stone' && pattern.repeat === 2.5) return 'garden';
  if (id === 'path-rustic-dirt' && pattern.repeat === 2) return 'earth';
}

const field = /* glsl */ `
  float roadSeed(vec2 cell) {
    vec3 q = fract(cell.xyx * vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx + 33.33);
    return fract((q.x+q.y)*q.z);
  }
  float roadNoise(vec2 p) {
    vec2 cell = floor(p), t = fract(p);
    t *= t * (3. - 2.*t);
    return mix(mix(roadSeed(cell),roadSeed(cell+vec2(1,0)),t.x),
               mix(roadSeed(cell+vec2(0,1)),roadSeed(cell+vec2(1)),t.x),t.y);
  }
`;

// Two stones across a cell. Jitter only the internal joints, so a trimmed exterior along
// a cell boundary still ends on whole stones. The signed distance gives a rounded bevel.
const garden = /* glsl */ `
  // Differentiate long courses from cross joints at the scale of the
  // garden. Keep native source UVs and stagger successive rows.
  vec2 course = vRoadGrid * vec2(1.98,2.92);
  // Filter the long-lived pattern in courses per pixel, before floor()
  // and the alternating-row offset introduce discontinuities. The finest
  // grit has a much lower cutoff and must not erase whole bricks.
  vec2 dxCourse = dFdx(course), dyCourse = dFdy(course);
  float span = max(length(dxCourse),length(dyCourse));
  float courses = 1.-smoothstep(.24,.58,span);
  course.y += .016*sin(course.x*2.51) + .031*(cloud-.5);
  course.x += .37*mod(floor(course.y),2.);
  vec2 seam = fract(vRoadGrid);
  vec2 warp = 4. * seam * (1.-seam);
  // Integer lattice row 4 has zero weight on row 5.
  float row = floor(course.y-.5);
  float knot = fract(course.y-.5);
  float jitter = mix(roadSeed(vec2(row,4.)),roadSeed(vec2(row+1.,4.)),knot*knot*(3.-2.*knot));
  float shift = (jitter-.5)*.53 + .042 * sin(course.y*5.);
  // Keep edge stones intact, but offset interior joints across cell lines.
  // Otherwise long avenues expose an unbroken checkerboard at every junction.
  // Do not let a post-stagger Y shift split rows across a single stone.
  course.x += mix(warp.x, .86, .5*smoothstep(.06,1.,a)) * shift;
  vec2 stone = floor(course);
  float hue = roadSeed(stone);
  float wear = roadSeed(stone + 3.15);
  vec2 q = fract(course) - .5;
  // Keep the bed flat and let wear collect at independent corners.
  float radius = .026 + .056 * wear;
  float gap = .013 + .013 * hue;
  vec2 e = abs(q) - (.5-gap-radius);
  float d = length(max(e,0.)) + min(max(e.x,e.y),0.) - radius;
  d += (grit-.5) * .041 * nearby + .032 * smoothstep(.36,.48,min(abs(q.x),abs(q.y))) * wear;
  float aa = clamp(.54*span, .009, .23);
  float face = 1.-smoothstep(-aa,aa,d);
  float rim = smoothstep(-.087-aa*.45,-.016,d);
  vec3 rock = mix(vec3(.403,.236,.169),vec3(.754,.568,.418),hue);
  // Small patches of cool slate and warmer brick. Darker grout collects
  // in the fork of three stones without drawing a grid around each cell.
  rock = mix(rock,vec3(.302,.306,.323),.68 * smoothstep(.46,.95,wear));
  rock *= mix(vec3(.85,.73,.67),vec3(1.09,1.05,1.01),cloud);
  // Catch light on the two exposed bevels. Fade the narrow highlight
  // before the courses disappear, retaining the broader worn centre.
  vec2 slope = sign(q) * smoothstep(vec2(.31),vec2(.46),abs(q));
  float facet = clamp(dot(slope,vec2(-.51,-.69)),-.86,.86);
  float bevel = rim * (1.-smoothstep(.082,.24,span));
  rock *= 1.02-.086*dot(q,q) + bevel*(.42*facet-.087) + .159*(grit-.5)*nearby;
  vec3 sand = mix(vec3(.481,.334,.215),vec3(.724,.547,.35),cloud);
  sand *= .58 + .24 * cloud;
  // Mortar traps cool moss in damp stretches. Break the bright sun
  // edge with the same wear field as the stone, without moving the UV.
  float moss = smoothstep(.61,.84,cloud+.27*(grit-.5));
  sand = mix(sand,vec3(.24,.207,.085),moss * nearby*.34);
  float hollow = smoothstep(.27,.56,max(abs(q.x),abs(q.y)));
  rock *= 1. - nearby * hollow * (.046+.081*wear*moss);
  vec3 laid = mix(mix(sand,vec3(.491,.402,.313),.33),rock,face);
  // Small stone chips and clumps of dropped petals. The local lattice
  // is rotated in world space so a tile join cannot split the marks.
  if (span < .165) {
    vec2 beds = mat2(.865,.502,-.502,.865)*p*.84;
    float petalSeed = roadSeed(floor(beds));
    vec2 bud = fract(beds)-.5-.37*(fract(petalSeed*vec2(17.,31.))-.5);
    bud.x += bud.y*(fract(petalSeed*51.)-.5)*1.36;
    vec2 scale = vec2(1.54,.84);
    float petal = length(bud*scale);
    vec2 other = vec2(bud.y-.063,bud.x+.074);
    petal = min(petal,length((other+vec2(other.y*.49,0.))*scale));
    float speck = length((bud-vec2(.098,-.049))*vec2(.82,1.97));
    float floret = min(petal,1.23*speck);
    float edgeSoft = max(.006,.59*pixel);
    float petalMask = smoothstep(.855,.94,petalSeed)*(1.-smoothstep(.056,.165,span));
    vec3 dye = mix(vec3(.774,.486,.133),vec3(.731,.573,.401),fract(34.*petalSeed));
    laid *= 1. - petalMask*.32*(1.-smoothstep(.032,.061+edgeSoft,floret));
    laid = mix(laid,dye,(1.-smoothstep(.036-edgeSoft,.036+edgeSoft,floret))*petalMask);
    laid *= 1. - .183*nearby*wear*smoothstep(.76,.92,grit)*rim;
  }
  // Pale cap stones run around the joined boundary only. Alpha is
  // already one at a bridge or doorstep, so no crosswise stop appears.
  // The verge and the joint between pavers have separate masks. Let
  // grass break up the outside without cutting a notch at every brick.
  float edging = smoothstep(.13,.48,a) * (1.-smoothstep(.90,.999,a));
  if (edging > 0.) {
    float along = (p.x+p.y)*1.91 + .071*(cloud-.5);
    float joint = 1.-smoothstep(.012,.043+.79*pixel,abs(fract(along)-.5));
    float capTone = .83 + .20 * roadSeed(vec2(floor(along),3.)) + .06*grit;
    vec3 cap = mix(vec3(.684,.503,.329),vec3(.352,.247,.168),joint);
    laid = mix(laid,cap*capTone,edging*.84);
  }
  a = a + margin * (.049 - .125 * (1.-face) * nearby);
  vec3 average = mix(vec3(.411,.269,.174),vec3(.573,.416,.315),cloud);
  diffuseColor.rgb = mix(average,laid,courses) * (.96 + .08*diffuseColor.g);
`;

// A continuous bed with irregular chips, replacing the obvious rows of identical stones.
// Both ground colour and chips fade to their average before they can shimmer at distance.
const earth = /* glsl */ `
  // Two physical scales of compacted earth. Resolve larger pockets of
  // silt long after a single gravel chip drops below one pixel.
  float groundPixel = max(length(dFdx(p)),length(dFdy(p)));
  // Turn the grain away from the source tile axes. Independent scales
  // suppress square patches without moving coverage at road junctions.
  vec2 drift = mat2(.798,.603,-.603,.798)*p;
  float silt = roadNoise(drift*4.82 + .41*cloud + .17*grit)-.5;
  cloud = .59*cloud + .41*roadNoise(drift*1.93+silt*.36);
  float siltWeight = 1.-smoothstep(.127,.29,groundPixel);
  float gritWeight = 1.-smoothstep(.045,.124,groundPixel);
  // Use world coordinates for the gravel. The authored image UVs
  // restart every two cells and used to line up the larger chips.
  vec2 sites = drift * 3.17 + vec2(.23*cloud,.27*silt);
  vec2 cell = floor(sites);
  float rng = roadSeed(cell);
  vec2 pebble = fract(sites) - .5 - (vec2(roadSeed(cell+1.76), roadSeed(cell+9.11))-.5)*.58;
  float shape = roadSeed(cell+3.28);
  pebble.x += pebble.y * (shape-.5);
  vec2 axes = pebble*mix(vec2(.84,1.59), vec2(1.22,.93),shape);
  float d = max(length(axes), abs(axes.x+.69*axes.y)*.97) - (.055+.104*shape*shape);
  float aa = min(.16, max(.01,pixel*1.5));
  float cluster = smoothstep(.52,.94,rng+.15*silt+.105*margin)*gritWeight;
  float chip = (1.-smoothstep(-aa,aa,d))*cluster;
  float relief = dot(axes,vec2(-.68,.73));
  float dint = smoothstep(-.067,.014,relief)*(1.-smoothstep(-aa,.046+aa,d-.21*relief));
  // Fine sand settles in the track and tiny curled leaves pick up
  // light at its soft edge. Use an oblique basis independent of tiling.
  vec2 gritUV = drift*vec2(15.7,24.2)+vec2(.43,.58)*grit;
  float grainTint = roadSeed(floor(gritUV));
  vec2 fleck = fract(gritUV)-.5;
  fleck.x += fleck.y*(grainTint-.5);
  float mote = (1.-smoothstep(.08,.327,length(fleck)))*smoothstep(.62,.88,grainTint);
  float sifting = (mote-.035)*(1.-smoothstep(.026,.09,groundPixel));
  vec3 clay = mix(vec3(.304,.132,.034),vec3(.391,.186,.061),cloud);
  clay += vec3(.049,.036,.021)*sifting;
  // Let the original tile contribute its fine warm mottling without
  // exposing its two regularly spaced chips as a repeated grid.
  clay *= .994 + .016 * diffuseColor.g;
  // Keep the larger silt pockets and ruts readable at low resolution
  // without amplifying subpixel stones in the distance.
  float track = smoothstep(.29,.76,cloud + .29*silt);
  clay *= 1. + .165*(grit-.5)*gritWeight + (.174*silt + .026*(track-.5))*siltWeight;
  clay += vec3(.031,.019,.010)*smoothstep(.183,.494,silt)*siltWeight;
  clay *= mix(vec3(.73,.65,.59),vec3(1.),smoothstep(.02,.84,a));
  clay += vec3(.032,.020,.011)*smoothstep(.54,.97,grit)*nearby;
  // Soil pockets vary the reach of the underlying grass within the
  // existing feather; full coverage remains fixed at each landing.
  a *= 1. - margin * (.075 + .23*smoothstep(.45,.91,grit)
    + .285*smoothstep(-.21,.38,silt)) * gritWeight;
  float fringe = margin*smoothstep(.36,.82,grit+.26*silt);
  clay = mix(clay,vec3(.357,.362,.073) + vec3(.302,.188,.049)*mote,fringe*.61);
  // Resolve a few pairs of grass blades in the existing coverage band.
  // A blade tapers as it leans away from the grass. World-space spacing
  // survives the join between different terrain buckets and turns.
  if (margin > .001 && gritWeight > 0.) {
    float verge = dot(p,vec2(6.51,7.83)) + .41*grit;
    float tuftSeed = roadSeed(vec2(floor(verge), 39.));
    float t = a/(.52 + .41*tuftSeed);
    float bladeX = fract(verge)-.5+.41*(tuftSeed-.5)*t;
    float pair = min(abs(bladeX+.22*t),abs(bladeX-.26*t)*1.47);
    float softness = .037 + min(.18, 2.9*groundPixel);
    float blade = (1.-smoothstep(-softness,softness,pair-.155*(1.-t))) *
      (1.-smoothstep(.77,1.,t))*smoothstep(.21,.59,tuftSeed+.52*silt);
    float reach = margin*gritWeight*blade;
    clay = mix(clay,vec3(.21,.322,.042)+vec3(.284,.322,.066)*t,reach);
    a *= 1.-.68*reach;
  }
  clay *= 1. - .34*cluster*dint;
  vec3 flint = mix(vec3(.243,.116,.049),vec3(.675,.461,.211),shape);
  flint *= 1.32-.66*smoothstep(-.069,.041,relief);
  diffuseColor.rgb = mix(clay,flint,chip*.91);
`;

// Keep the original square paving and its hue. Temper the repeated
// three-cell image with small mineral flecks and slower weathering.
const cobble = /* glsl */ `
  float pores = nearby > 0. ? (roadNoise(p*22.)-.5)*nearby : 0.;
  float wear = .88+.19*cloud+.11*(grit-.5)+.18*pores;
  diffuseColor.rgb *= vec3(1.01,1.,.96)*wear;
  diffuseColor.rgb += vec3(.041,.035,.023)*smoothstep(.28,.47,pores);
  // Keep the worn shoulder slightly recessed. At landings the coverage
  // stays one, so this cannot draw a transverse line across the approach.
  diffuseColor.rgb *= 1.-.237*margin*nearby;
`;

const catalogEdge = /* glsl */ `
  // Keep the original coverage at the perimeter and centre. Let small tufts overlap
  // the intervening mortar, using the underlying terrain itself for the foliage colour.
  if (a != 1. || margin != 0.) {
    float tuft = nearby > 0. ? (roadNoise(p*17.)-.5)*nearby : 0.;
    // Reduce wobble on laid stone, preserve the softer earth shoulder.
    tuft *= vergeNoise;
    float recess = 1.-smoothstep(.25,.88,a);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.155,.062),recess*.77);
    diffuseColor.a = smoothstep(.075, .99, a + margin * (.91*tuft + .46*(cloud-.5) - .165));
  }
`;

const edge = /* glsl */ `
  float wave = sin(p.x * 29.0 + sin(p.y * 18.0)) * cos(p.y * 31.0 - sin(p.x * 13.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.32,.215,.101), margin * .43);
  diffuseColor.a = smoothstep(.04,1.0,a + margin * (.29 * wave * nearby - .14));
`;

/** A continuous field in map coordinates, independent of the camera and of mesh batching. */
export function softenRoadEdge(material: Material, preview = false, finish?: Finish, clock = { value: 0 }): void {
  material.onBeforeCompile = (shader) => {
    if (preview) {
      const varyings = 'varying vec2 vRoadPoint;\n' + (finish ? 'varying vec2 vRoadGrid;\n' : '');
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + varyings)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadPoint = (modelMatrix * vec4(transformed, 1.)).xz;\n' + (finish ? 'vRoadGrid = uv;' : ''));
      shader.uniforms.uRoadTime = clock;
      shader.fragmentShader = '#define HQ_SUN 1\n#define CLOUD_TIME uRoadTime\nuniform float uRoadTime;\n' + shader.fragmentShader.replace('#include <common>', '#include <common>\n' + varyings + (finish ? field : ''));
    }
    const fragment = /* glsl */ `
    {
      float a = diffuseColor.a;
      vec2 p = vRoadPoint;
      float pixel = length(fwidth(p));
      float nearby = 1.-smoothstep(.02,.09,pixel);
      float margin = 4.*a*(1.-a);
      ${finish ? 'float grit = roadNoise(p*8.); float cloud = roadNoise(p*1.24);' : ''}
      ${finish ? (finish === 'earth' ? 'float vergeNoise = 1.;' : 'float vergeNoise = .57;') : ''}
      ${finish ? (finish === 'garden' ? garden : finish === 'cobble' ? cobble : earth) + catalogEdge : edge}
    }
    `;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n' + (preview ? fragment : 'diffuseColor.a = smoothstep( 0.0, 1.0, diffuseColor.a );'),
    );
  };
  material.customProgramCacheKey = () => preview ? 'road-edge-ground-' + (finish ?? 'plain') : 'road-edge';
}
