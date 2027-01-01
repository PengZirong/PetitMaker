import { catalogPaint, sameCatalogFaces } from '../draw/catalog-paint';
import { daylightReturn } from '../lighting/daylight-return';
import * as THREE from 'three';
import type { ModelPart } from '../../../config/catalog/model-spec';
import { getSpec } from '../models/registry';
import { LAYER_HEIGHT } from '../geometry/coords';

// Only affect reflected light on existing faces. Coordinates are measured
// from the corresponding *.model.json, after the model builder grounds it.
const station = /* glsl */ `
  // The station has vertical-only calibration, including a submerged .45 base.
  p.y = p.y * (4.25/3.6) - .45;
  float x = abs(p.x);
  vec2 coach = abs(p.xz - vec2(2.9,-2.5));
  if (p.y > .805 && coach.x <= 1.81 && coach.y <= 3.01) {
    if (c.b > c.r && c.r < .08) {
      // Glancing sky reflection and the recess under the window header.
      float height = smoothstep(2.60,3.40,p.y);
      float glint = 1.-smoothstep(.02,.25+aa,abs(p.z+.58*p.y+.72));
      outgoingLight *= (.74+.6*height)*(1.-.48*smoothstep(3.28,3.4,p.y));
      outgoingLight += (.07+.13*glint+.052*rim)*height*exposure;
    } else if (p.y > 2.4) {
      float side = min(1.3-coach.x,2.6-coach.y);
      float bevel = min(abs(side),3.8-p.y);
      outgoingLight *= .76+.24*smoothstep(2.4,3.58,p.y)+.21*(1.-smoothstep(.018,.085+aa,bevel));
    } else if (p.y > .86 && c.r > .77) {
      float lip = 1.-smoothstep(.02,.095+aa,2.4-p.y);
      float corner = 1.-smoothstep(.0,.17+aa,length(coach-vec2(1.5,3.)));
      outgoingLight *= .63+.35*smoothstep(.86,1.72,p.y)+.23*lip+.16*corner;
    } else if (c.r < .085) {
      // Roll the light across the four original tyres.
      float radius = length(vec2(coach.y-2.1,p.y-.6));
      outgoingLight *= .69+.58*smoothstep(.24,.48,radius);
    }
  } else if (p.y < .795) {
    // Two courses of painted concrete meet at y=.05. The projecting
    // curb shields the upper wall, and a little light returns from below.
    float course = 1.-smoothstep(.013,.084+aa,abs(p.y-.05));
    float returnLight = smoothstep(-.39,.03,p.y)*(1.-smoothstep(.03,.59,p.y));
    float reveal = 1.-smoothstep(.02,.21+aa,.8-p.y);
    float joint = 1.-smoothstep(.01,.083+aa,abs(p.z-6.));
    outgoingLight *= (.40+.66*smoothstep(-.53,.51,p.y))*
      (1.-.51*course-.41*reveal-.28*joint);
    outgoingLight += vec3(.031,.067,.076)*returnLight*exposure;
  } else if (p.y <= .805) {
    float ramp = step(6.001,p.z);
    float inset = mix(min(5.75-x,min(p.z+9.5, x>2. ? 5.5-p.z : 2.)),1.7-x,ramp);
    float rail = 1.-smoothstep(.0,.28+aa,inset);
    float chassis = 1.-smoothstep(.0,.43+aa,max(coach.x-1.49,coach.y-3.));
    float joint = 1.-smoothstep(.015,.055+aa,abs(p.z-6.));
    // The five raised U-shaped queue markings on the left are
    // separate meshes. Ground just their footprints on the slab.
    float bay = clamp(floor((3.4-p.z)/2.3+.5),0.,4.);
    float offset = p.z-3.4+bay*2.3;
    float stripe = abs(p.x+3.25);
    float headStrip = max(stripe-1.85,abs(offset)-.125);
    float stem = max(abs(stripe-1.725)-.125,abs(offset+.45)-.45);
    float seam = 1.-smoothstep(.0,.069+aa,min(headStrip,stem));
    outgoingLight *= (1.-.46*rail-.55*chassis-.41*joint)*(1.-.41*seam);
  } else {
    // Existing curb, mooring blocks and ramp rails.
    float cap = p.z > 6. ? 1.25 : 1.40;
    float bolt = length(vec2(x-6.,mod(p.z+.5,3.)-1.5));
    float foot = (1.-smoothstep(.21,.49+aa,bolt))*step(p.z,4.5)*step(p.y,1.415);
    float lip = 1.-smoothstep(.02,.083+aa,abs(p.y-cap));
    if (p.y < .92 && x < 5.7) {
      outgoingLight *= .50+.58*smoothstep(.81,.897,p.y);
    } else {
      outgoingLight *= .51+.46*smoothstep(.79,cap,p.y)+.22*lip-.49*foot;
    }
  }
`;

// Only the blue bud reflects a concentrated patch of sky. Keep the
// authored face for the clay shell, soil, leaves and door.
const planterReturn = /* glsl */ `
  if (color.b>color.g && color.b>.50) {
    vec3 q = position*(2.65065/2.613);
    q.y -= .04495;
    vec3 bud = (q-vec3(.17,1.568,-.03))*vec3(.96,1.08,1.);
    bud /= max(.01,length(bud));
    float slope = dot(bud,normal);
    if (abs(slope)>.43) axis = mix(normal,sign(slope)*bud,.92);
  }
`;

const stoneReturn = /* glsl */ `
  // The two moss caps and their own stones share a curved upper face.
  // Avoid averaging across the cleft, the exposed base or a sharp ledge.
  bool tall = position.x<-.03 || position.y>.33;
  vec3 lobe = tall ? (position-vec3(-.232,.26,0.))*vec3(1.,.61,.54)
                   : (position-vec3(.226,.11,.008))*vec3(1.,1.57,.94);
  lobe /= max(.01,length(lobe));
  float agreement = dot(normal,lobe);
  float outer = smoothstep(.02,.12,abs(position.x)+max(0.,position.y-.33));
  float smoothFace = .66*smoothstep(.38,.91,abs(agreement))*outer;
  axis = mix(normal,lobe*sign(agreement),smoothFace);
`;

// Both catalog items have rigid poses. Carry the direction of the
// sky return separately from Three's face normal, cast-shadow bias
// and depth rank. Only additive reflections read it after Lambert.
function returnVertex(body: string): string {
  return /* glsl */ `
  vec3 axis = normal;
  ${body}
  #ifdef USE_INSTANCING
    axis = mat3(instanceMatrix)*axis;
  #endif
  vCatalogReturn = normalize(normalMatrix*axis);
  #ifdef FLIP_SIDED
    vCatalogReturn *= -1.;
  #endif
  `;
}
const skyReturn = /* glsl */ `
  vec3 skyAxis = normalize(vCatalogReturn)*faceDirection;
  float edgeReturn = 1.-clamp(dot(skyAxis,normalize(vViewPosition)),0.,1.);
`;

// A continuous grain in local coordinates. Fade it before subpixel
// pitches alias. In particular the moss shading must not crawl on orbit.
const mineral = /* glsl */ `
  float pores = 0.;
  if (aa < .029) {
    vec2 fleck = vec2(p.x+.51*p.z,p.y-.85*p.z);
    vec2 phase = fleck*vec2(141.,187.);
    pores = sin(phase.x+1.4*sin(phase.y))*sin(phase.y+.71*phase.x);
    pores *= 1.-smoothstep(.009,.029,aa);
  }
`;

const planter = /* glsl */ `
  // Undo the door's low contact plane and the uniform height calibration.
  p *= 2.65065/2.613;
  float y = p.y-.04495;
  ${mineral}
  if (y < 1.33) {
    float d = abs(p.x);
    float arch = length(vec2(d,max(y-.46,0.)));
    if (p.z < -.45 && y < .9 && arch < .4 && c.b > c.r) {
      float edge = smoothstep(.21,.29+aa,arch);
      outgoingLight *= (1.-.41*edge)*(.66+.47*smoothstep(.01,.57,y));
    } else if (c.r > c.g) {
      float lip = 1.-smoothstep(.01,.14+aa,abs(y-1.025));
      float bevel = 1.-smoothstep(.006,.037+aa,abs(y-1.062));
      float inset = 1.-smoothstep(.0,.085+aa,abs(arch-.38));
      float soil = smoothstep(1.276,1.32,y)*(1.-smoothstep(.52,.71,length(p.xz)));
      outgoingLight *= (.59+.45*smoothstep(.0,.245,y))*
        (1.-.51*lip-.48*soil-.29*inset*step(p.z,-.42)+.38*bevel);
      outgoingLight *= 1.+(.092+.18*soil)*pores;
    } else if (y > 1.14 && length(p.xz)>.74) {
      float top = smoothstep(1.26,1.32,y);
      float edge = smoothstep(.753,.812,length(p.xz));
      outgoingLight *= (.53+.52*smoothstep(1.16,1.22,y)+.33*top)*(.51+.49*edge);
      outgoingLight += .064*top*edge*exposure;
    }
  } else if (c.b > c.g && c.b > .50) {
    // Roll a reflected patch of bright sky across the blue glaze.
    ${skyReturn}
    vec3 sky = normalize(viewMatrix[1].xyz+.37*viewMatrix[0].xyz);
    vec3 ray = normalize(vViewPosition);
    float glaze = max(0.,dot(skyAxis,normalize(ray+sky)));
    float shine = pow(glaze,26.);
    float collar = smoothstep(1.56,1.86,y);
    outgoingLight *= .54+.54*collar+.09*rim;
    outgoingLight += (.055*edgeReturn+.087*shine+.35*shine*shine*shine)*exposure*(1.+.11*pores);
  } else {
    outgoingLight *= .73+.31*smoothstep(1.31,1.58,y);
  }
`;

const stone = /* glsl */ `
  ${mineral}
  // Darken the shared cleft and seat both lobes on the actual ground.
  float gap = abs(p.x+.019+.063*p.z);
  float cleft = (1.-smoothstep(.018,.127+aa,gap))*(1.-smoothstep(.19,.35,p.y));
  float base = smoothstep(.01,.17,p.y);
  outgoingLight *= (.54+.46*base)*(1.-.51*cleft);
  // A grazing reflection on exposed mineral, diffuse return on the moss.
  ${skyReturn}
  if (c.r > c.g) {
    outgoingLight *= .95+.13*pores;
    outgoingLight += .078*edgeReturn*(1.-.74*base)*exposure;
  } else {
    float up = max(0.,dot(normal,viewMatrix[1].xyz));
    float skyUp = max(0.,dot(skyAxis,viewMatrix[1].xyz));
    outgoingLight *= .77+.16*base+.39*up+.29*pores;
    outgoingLight += reflectedLight.indirectDiffuse*(.37*skyUp+.25*edgeReturn);
  }
`;

const pavilion = /* glsl */ `
  // The stone bases are six separate octagons. Fold into the nearest
  // post's sector so the open paving between them receives daylight.
  if (p.y<.4083) {
    vec2 q = abs(p.xz);
    vec2 post = q.y<.57735*q.x ? vec2(1.2767,0.) : vec2(.6383,1.1057);
    float foot = 1.-smoothstep(.18,.33+aa,length(q-post));
    outgoingLight *= 1.-.42*foot*(1.-smoothstep(.1417,.36,p.y));
  } else if (p.y<2.1833) {
    // Return from the paving falls off up the lacquered shafts,
    // sheltered at the upper joint by the overhanging cross beams.
    float open = 1.-smoothstep(1.36,2.1833,p.y);
    float bounce = 1.-smoothstep(.4083,1.84,p.y);
    outgoingLight *= .65+.35*open;
    outgoingLight += reflectedLight.indirectDiffuse*(.67*bounce+.58*open*rim*rim);
  } else {
    outgoingLight *= .63+.37*smoothstep(2.22,2.48,p.y);
  }
`;

// Local light falloff only. Work in the original mesh's coordinate frame
// so the 3-panel parasol, counters and house windows keep their markings.
// The original green frustum has 16 radial joints, each above a
// separate scallop. Fold into a 45-degree sector to sample those exact
// edges, including the quadrant boundaries, without a polar seam.
const canopy = /* glsl */ `
  float radius = length(p.xz);
  float up = dot(normal,viewMatrix[1].xyz);
  if (c.g>c.r && p.y>1.) {
    vec2 sector = vec2(max(abs(p.x),abs(p.z)),min(abs(p.x),abs(p.z)));
    float spoke = min(sector.y,.707107*(sector.x-sector.y));
    spoke = min(spoke,abs(dot(sector,vec2(.382683,-.92388))));
    float fullness = smoothstep(.0,.19,spoke/max(radius,.04));
    float visible = 1.-smoothstep(.032,.098,aa);
    float piping = (1.-smoothstep(.004,.018+aa,spoke))*visible;
    float spread = smoothstep(.065,.45,radius);
    float rimBand = 1.-smoothstep(.009,.038+aa,abs(p.y-2.115));
    float hem = smoothstep(1.89,2.092,p.y);
    float twill = sin(113.*radius+9.*spoke)*sin(89.*spoke);
    outgoingLight *= (.72+.37*spread)*(.85+.25*abs(up))*(.67+.33*hem);
    outgoingLight *= 1.+spread*(.32*piping-.103*fullness+.31*rimBand+.084*twill*visible);
    // The centres of the panels transmit more skylight than the welt.
    outgoingLight += reflectedLight.indirectDiffuse*(.17+.52*fullness)*spread;
    outgoingLight += (.14*rim+.12*(1.-abs(up)))*c*exposure;
  } else {
    float collar = 1.-smoothstep(.008,.048+aa,abs(p.y-.16));
    float contact = 1.-smoothstep(.055,.24,radius);
    outgoingLight *= .62+.43*smoothstep(0.,.27,p.y)+.23*rim*rim-.37*collar;
    if (p.y<.285) outgoingLight *= 1.-.44*contact;
    outgoingLight += .048*exposure*max(up,0.)*rim;
  }
`;

// The five seat boards run along X. Both outer boards are a little
// wider. Keep the grain off the metal rails and the cast feet.
const bench = /* glsl */ `
  float up = dot(normal,viewMatrix[1].xyz);
  float x = abs(p.x);
  if (c.r>.4 && p.y>.5) {
    float z = abs(p.z-.004);
    float slat = floor(z/.1338+.5);
    float centre = slat>1.5 ? .273 : .1338*slat;
    float v = z-centre;
    float edge = smoothstep(.029,.056+aa*.36,abs(v));
    float joint = 1.-smoothstep(.008,.113+aa,.67-x);
    float seed = sign(p.z-.004)*slat;
    float grain = 79.*v+seed*2.08+.84*sin(5.*p.x+seed+v*22.);
    float detail = 1.-smoothstep(.016,.052,aa);
    outgoingLight *= (.59+.46*smoothstep(.51,.59,p.y))*(1.-.36*joint);
    outgoingLight *= 1.+detail*(.19*sin(grain)+.061*sin(1.86*grain)+.22*edge);
    outgoingLight += reflectedLight.indirectDiffuse*.18*max(0.,up);
  } else {
    float foot = smoothstep(.0,.18,p.y);
    outgoingLight *= .52+.46*foot;
    outgoingLight += exposure*(.068*rim*rim+.037*max(0.,up))*foot;
  }
`;

// Part numbers in the catalog, never draw indices. Read the actual
// doorway, step, lamp and pane data once when creating a variant.
interface Home {
  count: number;
  // Raw roof peak above the support plane, before buildModel calibration.
  rise: number;
  // Half width, front wall Z, underside of the projecting roof.
  shell: [number,number,number];
  // Planar wall behind the nested arches, where present.
  frontWall?: number;
  door: number;
  frame: number;
  // Circular trim recessed into the door around the original glazing.
  port?: number;
  step: number;
  panes: [number,number];
  // Lamp and its two inclusive receiver ranges (porch and landing).
  // Each mirrored shaft or wing is followed by its plinth and cap.
  lamp?: {
    fixture:number; faces:[number,number,number,number];
    posts:[number,number]; wings?:[number,number];
  };
  // Three moulded courses beneath and above the two rows of leaves.
  caps?: [number,number,number];
  // Shaft centre in XZ, outside radius, underside of the cap.
  stack?: [number,number,number,number];
  // Inclusive ranges of overlapping leaves or moulded tiles.
  shingles: [number,number][];
  // Final tile of each rigid course on either pitch. A round roof
  // has one continuous ring per course, hence equal end points.
  courses?: [number,number][];
}

const round = {shell:[1.4,-.75,2.27],frontWall:2,door:102,frame:101,step:112,panes:[104,19],shingles:[[31,100]]} satisfies Partial<Home>;
const hood = {shell:[1.33,-.67,1.47],frontWall:3,panes:[64,6],caps:[28,29,42],shingles:[[30,41],[43,53]]} satisfies Partial<Home>;
const clay = {shell:[1.44,-.66,1.13],frontWall:0,door:132,frame:106,step:107,stack:[1.16,.86,.43,2.70],shingles:[[5,79]],
  courses:[[11,50],[17,56],[24,63],[30,67],[37,71],[43,75]]} satisfies Partial<Home>;
const homes = new Map<string,Home>([
  ['m:building-myhouse',{count:148,rise:3.69077,shell:[2.37,-.93,2.02],door:18,frame:17,step:26,
    panes:[20,66],lamp:{fixture:30,faces:[0,31,145,147],posts:[11,14],wings:[71,107]},
    stack:[1.62,.50,.47,3.27],shingles:[[39,64],[77,94],[113,130]]}],
  ['m:building-pine-cabin',{count:101,rise:3.27494,shell:[1.70,-.66,1.84],frontWall:0,door:9,frame:8,port:10,step:17,
    panes:[11,25],shingles:[[38,72]]}],
  ['m:building-peach-cabin',{...round,count:129,rise:3.60999,stack:[1.28,1.14,.34,3.01]}],
  ['m:building-starbay-cabin',{...round,count:122,rise:3.659,stack:[1.28,1.14,.34,3.12]}],
  ['m:building-bamboo-cabin',{...round,count:122,rise:3.577,step:110,stack:[1.675,1.16,.37,2.91]}],
  ['m:building-forest-cabin',{...clay,count:150,rise:3.344,panes:[134,92]}],
  ['m:building-orchard-cabin',{...clay,count:153,rise:3.342,panes:[135,92]}],
  ['m:building-boat-cabin',{...hood,count:74,rise:3.48,door:61,frame:59,step:60,stack:[1.63,.79,.31,2.40]}],
  ['m:building-plush-cabin',{...hood,count:111,rise:3.48,door:91,frame:89,step:90,panes:[93,6],stack:[1.63,.79,.31,2.40]}],
  ['m:building-sunset-cabin',{...hood,count:83,rise:3.48,door:64,frame:62,step:63,panes:[65,6],stack:[1.63,.79,.31,2.40]}],
  ['m:building-wave-cabin',{count:179,rise:3.743,shell:[2.02,-.72,1.01],door:121,frame:120,step:130,
    panes:[123,140],lamp:{fixture:136,faces:[0,2,112,138],posts:[113,116]},stack:[-.77,1.54,.33,3.51],shingles:[[4,95]]}],
  ['m:building-fluorite-cabin',{count:128,rise:4.001,shell:[1.62,-.74,.95],door:89,frame:88,step:92,
    panes:[95,104],stack:[1.52,.84,.31,3.14],shingles:[[5,73]],
    courses:[[16,16],[29,29],[41,41],[53,53],[63,63],[73,73]]}],
]);

// buildModel merges full-quality triangles in part order. Limit this
// calculation to shapes present on the houses and daisy basket.
function corners(part: ModelPart): number {
  switch (part.shape) {
    case 'mesh': return 3*part.mesh!.triangles.length;
    case 'box': return 36;
    case 'sphere': return 60*(1+(part.detail??0))**2;
    case 'cylinder': return (part.seg??8)*(part.taper===0 ? 6 : 12);
    case 'cone': return (part.seg??8)*6;
    case 'leaf': return 24;
    case 'petal': return 48;
    case 'pyramid': return 24; // Four side triangles and four cap triangles.
    default: return NaN;
  }
}

function homeLighting(key: string, profile: Home) {
  const spec = getSpec(key.slice(2));
  if (!spec?.heightInLayers || spec.parts.length!==profile.count || spec.fitToFootprint || spec.heightScale==='vertical') return;
  const door = spec.parts[profile.door]!, step = spec.parts[profile.step]!;
  const frame = spec.parts[profile.frame]!;
  // The spring is the highest corner of each straight leg. Two of
  // the cabins have a slightly flattened or extended arch.
  let spring = 0;
  for (const [x,y] of door.mesh?.vertices??[]) {
    if (Math.abs(x)>.499) spring = Math.max(spring,y);
  }
  const archRise = door.size[1]*(1-spring);
  const front = (part: ModelPart) => part.pos[2]-part.size[2]*.5;
  const lamp = profile.lamp && spec.parts[profile.lamp.fixture];
  const port = profile.port === undefined ? undefined : spec.parts[profile.port];
  const offsets = [0];
  for (const part of spec.parts) offsets.push(offsets[offsets.length-1]!+corners(part));
  const count = offsets[offsets.length-1]!;
  if (!Number.isFinite(count)) return;
  const bands = [new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  profile.shingles.forEach(([first,last],i)=>{
    const petal = spec.parts[first]!.shape==='petal';
    if (spec.parts.slice(first,last+1).some(p=>p.shape!==(petal?'petal':'mesh'))) return;
    bands[i]!.set(offsets[first]!,offsets[last+1]!,Number(petal));
  });
  const courses = Array.from({length:6},()=>new THREE.Vector4());
  profile.courses?.forEach(([left,right],i)=>{
    const tile = spec.parts[left]!;
    courses[i]!.set(offsets[left+1]!,offsets[right+1]!,tile.pos[1],1/tile.size[1]);
  });
  const lit = new THREE.Vector4(0,0,0,0), caps = new THREE.Vector4(0,0,0,0);
  const wall = new THREE.Vector3();
  if (profile.frontWall!==undefined) {
    const i = profile.frontWall, part = spec.parts[i]!;
    wall.set(offsets[i]!,offsets[i+1]!,part.pos[1]+part.size[1]);
  }
  const porch = new THREE.Vector4(count,count,count,count);
  const post = new THREE.Vector4(), wing = new THREE.Vector2();
  if (profile.lamp) {
    const [a,b,c,d] = profile.lamp.faces;
    lit.set(offsets[a]!,offsets[b+1]!,offsets[c]!,offsets[d+1]!);
    // Measure the visible height between the two projecting courses.
    // The underlying wall continues behind both pieces.
    const span = (pair: [number,number], slot: number) => {
      const [left,right] = pair;
      const base = spec.parts[left+1]!, cap = spec.parts[left+2]!;
      const floor = base.pos[1]+base.size[1];
      if (cap.pos[1]<=floor || pair.some(i=>spec.parts[i]!.shape!=='box')) return;
      porch.setComponent(slot,offsets[left]!);
      porch.setComponent(slot+1,offsets[right]!);
      return new THREE.Vector2(floor,1/(cap.pos[1]-floor));
    };
    const shaft = spec.parts[profile.lamp.posts[0]]!;
    const height = span(profile.lamp.posts,0);
    if (height) post.set(Math.abs(shaft.pos[0]),height.x,2/shaft.size[0],height.y);
    if (profile.lamp.wings) {
      const ledge = span(profile.lamp.wings,2);
      if (ledge) wing.copy(ledge);
    }
  }
  if (profile.caps) {
    const [a,b,c] = profile.caps;
    caps.set(offsets[a]!,offsets[b]!,offsets[c]!,offsets[c+1]!);
  }
  // Match the glass paints only below the roof (two chimneys reuse
  // those paints). Each pane has its own centre, opening and axis.
  const paints = profile.panes.map(i=>spec.parts[i]!.color);
  const rectangles = Array.from({length:9},()=>new THREE.Vector4(0,0,0,0));
  const starts = Array<number>(9).fill(count);
  let paneCount = 0;
  for (const [i,part] of spec.parts.entries()) {
    if (part.pos[1]>=2.2 || !paints.includes(part.color)) continue;
    if (paneCount===rectangles.length) return;
    const side = Math.abs(part.rotY??0)===90;
    const height = part.shape==='cylinder' ? part.size[2] : part.size[1];
    const y = part.pos[1]+(part.shape==='cylinder' ? 0 : height*.5);
    rectangles[paneCount]!.set(part.pos[side?2:0],y,(side?-2:2)/part.size[0],2/height);
    starts[paneCount++] = offsets[i]!;
  }
  const uniforms = {
    uPaneStarts:{value:starts},
    uPaneRects:{value:rectangles},
    uDoorFaces:{value:new THREE.Vector4(offsets[profile.door]!,offsets[profile.door+1]!,
      Math.max(0,front(door)-front(frame)),archRise>0 ? door.size[0]*.5/archRise : 1)},
    uFrameFaces:{value:new THREE.Vector4(offsets[profile.frame]!,offsets[profile.frame+1]!,frame.size[0]*.5,frame.size[1])},
    uLampFaces:{value:lit},
    uFrontWall:{value:wall},
    uPorchStarts:{value:porch},
    uPostBounds:{value:post},
    uWingBounds:{value:wing},
    uCapFaces:{value:caps},
    uHomeShell:{value:new THREE.Vector4(...profile.shell,profile.rise/(spec.heightInLayers*LAYER_HEIGHT))},
    uHomeDoor:{value:new THREE.Vector4(door.pos[0],door.pos[2],door.size[0]*.5,door.pos[1]+door.size[1])},
    uHomePort:{value:port ? new THREE.Vector3(port.pos[0],port.pos[1]+port.size[1]*.5,port.size[0]*.5) : new THREE.Vector3()},
    uHomeStep:{value:new THREE.Vector4(step.pos[2],step.size[0]*.5,step.size[2]*.5,step.size[1])},
    uHomeLamp:{value:lamp ? new THREE.Vector3(lamp.pos[0],lamp.pos[1]+lamp.size[1]*.5,lamp.pos[2]) : new THREE.Vector3()},
    uHomeStack:{value:profile.stack ? new THREE.Vector4(...profile.stack) : new THREE.Vector4(0,0,0,0)},
    uHomePanes:{value:paints.map(color=>new THREE.Color(color))},
    uHomeBands:{value:bands},
    uTileCourses:{value:courses},
    uHomeFull:{value:false},
    uHomeVilla:{value:key==='m:building-myhouse'},
  };
  return {uniforms,count};
}

// In the full catalog each leaf has eight pairs of triangular faces
// around a midrib. Interpolate the degree of shelter from the buried
// root to the exposed tip, without moving any vertex or touching albedo.
const roofVertex = /* glsl */ `
  vRoofReturn = vec2(0.);
  vPaneLocal = vec2(0.);
  if (uHomeFull) {
    float id = float(gl_VertexID);
    // Constant per triangle. Non-roof faces use X for the door leaf
    // and Y for lamp visibility, leaving wall boards and trim separate.
    if (id>=uDoorFaces.x && id<uDoorFaces.y) {
      vRoofReturn.x = -1.;
      vPaneLocal = uDoorFaces.zw;
    }
    // Some front walls are extruded all the way to the rear of the
    // building. Only the front fan is touched by the arched trim.
    if (id>=uFrontWall.x && id<uFrontWall.y && abs(normal.z)>.99 &&
        abs(position.z*uHomeShell.w-uHomeShell.y)<.002) {
      vRoofReturn = vec2(.0625,uFrontWall.z);
      vPaneLocal = vec2(uFrameFaces.z,uFrameFaces.w-uFrameFaces.z);
    }
    // Only the two porticoes have these paired boxes. Reuse pane
    // coordinates on disjoint faces without changing the geometry.
    if (uLampFaces.y>0.) {
      vec4 corner = vec4(id)-uPorchStarts;
      if ((corner.x>=0. && corner.x<36.) || (corner.y>=0. && corner.y<36.)) {
        vRoofReturn.x = -.25;
        vPaneLocal = (abs(position.xy)*uHomeShell.w-uPostBounds.xy)*uPostBounds.zw;
      } else if ((corner.z>=0. && corner.z<36.) || (corner.w>=0. && corner.w<36.)) {
        vRoofReturn.x = -.25;
        vPaneLocal.y = (position.y*uHomeShell.w-uWingBounds.x)*uWingBounds.y;
      }
    }
    // The jamb uses the actual surround, never the adjacent wall or
    // the projecting grille. Reuse the pane varying on disjoint faces.
    if (id>=uFrameFaces.x && id<uFrameFaces.y) {
      vRoofReturn.x = .25;
      // Each of the two nested arches has a straight leg, then a
      // rounded head. Classify their actual vertices once, continuing
      // the edge light around the faceted crown by interpolation.
      vec2 arch = position.xy*uHomeShell.w;
      arch.x -= uHomeDoor.x;
      arch.y = max(0.,arch.y-(uFrameFaces.w-uFrameFaces.z));
      float radius = length(arch);
      float inner = 1.-step(.5*(uHomeDoor.z+uFrameFaces.z),radius);
      vPaneLocal = vec2(inner*(uFrameFaces.z-radius),inner);
    }
    if ((id>=uLampFaces.x && id<uLampFaces.y) ||
        (id>=uLampFaces.z && id<uLampFaces.w)) vRoofReturn.y = 1.;
    for (int k=0;k<3;k++) {
      vec3 band = uHomeBands[k];
      if (id>=band.x && id<band.y) {
        vRoofReturn.x = 1.;
        if (band.z>.5) {
          float corner = mod(id-band.x,6.);
          float side = mod(floor((id-band.x)/6.)+float(corner==2. || corner==4.),8.);
          float tip = 1.-.25*abs(side-4.);
          bool midrib = corner==1. || corner==5.;
          // The projected distance from the middle to the rolled edge
          // is continuous across all eight spokes on either face.
          vRoofReturn.x = 2.;
          vPaneLocal = midrib ? vec2(0.,.5) : vec2(1.,tip);
          vRoofReturn.y = midrib ? .17 : -.46+.72*tip;
          if (uCapFaces.w>0.) vRoofReturn.y *= 1.21;
        } else if (id<uTileCourses[5].y) {
          // Only the overlapping tiles, never the continuous gable
          // trim. Some rows stop short at a chimney, so use the
          // actual triangle ranges on each slope instead of a pitch.
          bool second = id>=uTileCourses[5].x;
          for (int j=0;j<6;j++) {
            vec4 row = uTileCourses[j];
            if (id<(second ? row.y : row.x)) {
              float height = (position.y*uHomeShell.w-row.z)*row.w;
              vRoofReturn.y = min(.22,.31-.62*height);
              break;
            }
          }
        }
        break;
      }
    }
    // Exclude the intervening leaf faces. Shape the return along
    // the original rings (Y = 3.03, 2.62 and 2.04 in these houses).
    if (vRoofReturn.x==0. && id>=uCapFaces.x && id<uCapFaces.w) {
      float y = position.y*uHomeShell.w;
      vRoofReturn.x = 1.;
      if (id<uCapFaces.y) {
        vRoofReturn.y = -.29+.43*smoothstep(3.03,3.36,y);
      } else if (id<uCapFaces.z) {
        vRoofReturn.y = -.23+.37*smoothstep(2.62,2.86,y)-.49*smoothstep(2.87,3.16,y);
      } else {
        vRoofReturn.y = -.28+.39*smoothstep(2.04,2.36,y)-.46*smoothstep(2.54,2.78,y);
      }
    }
  }
  // Classify once per vertex. The merged catalog uses one paint per
  // triangle. A simplified mesh has no stable part order, so it only
  // receives the broad sky gradient, without the reflected reveal.
  if (position.y*uHomeShell.w<2.2 && vRoofReturn.x==0.) {
    vec3 paneA = color.rgb-uHomePanes[0], paneB = color.rgb-uHomePanes[1];
    if (min(dot(paneA,paneA),dot(paneB,paneB))<.000004) {
      vRoofReturn.x = -2.;
      if (uHomeFull) {
        int pane = 0;
        for (int i=1;i<9;i++) {
          if (float(gl_VertexID)<uPaneStarts[i]) break;
          pane = i;
        }
        vec4 rect = uPaneRects[pane];
        vec2 xy = vec2(rect.z<0. ? position.z : position.x,position.y);
        vPaneLocal = (xy*uHomeShell.w-rect.xy)*abs(rect.zw);
      } else {
        vPaneLocal.y = position.y*uHomeShell.w-1.4;
      }
    }
  }
`;

const homeUniforms = /* glsl */ `
  varying vec2 vRoofReturn;
  uniform vec4 uHomeShell,uHomeDoor,uHomeStep,uHomeStack;
  varying vec2 vPaneLocal;
  uniform vec3 uHomeLamp,uHomePort;
  uniform bool uHomeVilla;
`;

const facade = /* glsl */ `
  // Work in the original catalog frame, before placement or rotation.
  p *= uHomeShell.w;
  float up = dot(normal,viewMatrix[1].xyz);
  float relief = 1.-smoothstep(.048,.16,aa);
  float x = abs(p.x-uHomeDoor.x);
  float wall = uHomeShell.y;
  outgoingLight *= (.70+.33*smoothstep(.0,.34,p.y))*(.80+.20*smoothstep(-.61,.09,up));
  if (vRoofReturn.x>.5) {
    // The lips of the rigid clay courses catch the sky. Their return
    // faces remain sheltered. A leaf also has an exposed distal half.
    float facing = smoothstep(-.24,.72,up);
    outgoingLight *= 1.+relief*(vRoofReturn.y+.32*facing-.21);
    if (vRoofReturn.x>1.5) {
      float border = vPaneLocal.x;
      float tip = vPaneLocal.y;
      float overlap = smoothstep(.61,.94,border)*(1.-smoothstep(.48,.81,tip));
      float lip = smoothstep(.82,.99,border)*smoothstep(.45,.86,tip);
      outgoingLight *= 1.+relief*(.34*lip-.43*overlap);
      outgoingLight += reflectedLight.indirectDiffuse*(.38*lip+.19*tip)*relief;
      // From the raised centre to the tip, border=2*tip-1 on the
      // centreline and 1 on the outline. The shoulders lie against
      // adjacent shingles, while the nose projects into open air.
      #if defined(HQ_SUN) && NUM_DIR_LIGHTS > 0
        if (uSceneStyle.x>.5 && uSceneStyle.y<.5 && directionalLights[0].color.g>2.20) {
          float wing = smoothstep(.0,.46,border-(2.*tip-1.));
          // Approximate the visible sky beside the lap with the
          // median tile thickness / half-width (0.348). Widen the
          // opening by half a pixel as the joint becomes unresolved.
          float gap = max(0.,1.-border)+.5*aa;
          float visible = gap*inversesqrt(gap*gap+.35*.35);
          float reach = smoothstep(.50,.69,tip)*relief;
          float shade = (1.-visible)*wing;
          float crown = visible*(1.-wing);
          outgoingLight *= 1.+reach*(.31*crown-.66*shade);
        }
      #endif
    }
    // A broad sky reflection on the raised planes breaks at the
    // actual normals. No phase based on object identity or tile order.
    float sky = smoothstep(.05,.92,2.*(1.-rim)*up-dot(normalize(vViewPosition),viewMatrix[1].xyz));
    outgoingLight += (.045*rim*rim+.021*facing+.096*sky*sky)*exposure*relief;
    outgoingLight += reflectedLight.indirectDiffuse*(.24+.36*relief)*(1.-facing);
  } else if (vRoofReturn.x< -1.5) {
    // The sky return survives in shadow even on almost black panes.
    // Frame reflections move with the eye inside the actual opening.
    vec3 ray = reflect(-normalize(vViewPosition),normal);
    float tilt = dot(ray,viewMatrix[1].xyz);
    float drift = .18*ray.x;
    vec2 pane = vPaneLocal;
    float sky = smoothstep(-.48,.38,pane.y+.42*tilt+.11+pane.x*drift);
    float edge = max(abs(pane.x),abs(pane.y));
    float openSky = 1.-smoothstep(.64,1.03,edge);
    float reveal = abs(abs(pane.x+drift)-.78);
    float trim = (1.-smoothstep(.018,.135+aa,reveal))*relief;
    float daylight = 1.;
    #ifdef USE_FOG
      daylight = .09+.91*smoothstep(.035,.45,fogColor.g);
    #endif
    outgoingLight *= .64+.36*openSky;
    outgoingLight += daylight*(vec3(.61,.81,1.)*(.041+.205*sky+.095*rim*rim)
      *(.42+.58*openSky)+vec3(.14)*trim);
  } else if (vRoofReturn.x<-.1 && vRoofReturn.x>-.5) {
    // The broad walls share the falloff under the ledge. Only the
    // shafts have two narrow side faces turned away from the landing.
    float side = smoothstep(.73,1.,abs(vPaneLocal.x));
    float rise = clamp(vPaneLocal.y,0.,1.);
    float foot = smoothstep(-.02,.17,rise);
    float open = 1.-smoothstep(.55,1.02,rise);
    float spread = foot*open*(1.-.73*side);
    outgoingLight *= (.55+.43*open)*(.74+.26*foot)*(1.-.22*side);
    outgoingLight += reflectedLight.indirectDiffuse*(.28+.88*spread)*(1.-.42*rise);
  } else if (vRoofReturn.x>.03 && vRoofReturn.x<.1) {
    // The same wall extends beyond both jambs. Follow the exterior
    // arch continuously instead of ending the porch return in a box.
    float gap = length(vec2(x,max(0.,p.y-vPaneLocal.y)))-vPaneLocal.x;
    float joint = 1.-smoothstep(.0,.19+aa,gap);
    float upper = smoothstep(uHomeShell.z-.18,vRoofReturn.y,p.y);
    float landing = smoothstep(.12,.55,p.y)*(1.-upper);
    outgoingLight *= (1.-.31*upper)*(1.-.36*joint);
    outgoingLight += reflectedLight.indirectDiffuse*(.15+.66*landing)*(1.-.72*joint);
  } else if (vRoofReturn.x>.1) {
    // Across the full arch, X measures inset in model units and Y
    // measures progress from the outer rim to the recessed door leaf.
    float outer = vPaneLocal.x;
    float edgeLight = 1.-smoothstep(.003,.053+aa,outer);
    float shade = smoothstep(.43,1.,vPaneLocal.y);
    float bounce = 1.-smoothstep(.32,uHomeDoor.w,p.y);
    outgoingLight *= (.74+.26*smoothstep(.0,.25,p.y))*(1.+relief*(.39*edgeLight-.41*shade));
    // The front of the moulding faces the open porch. Roll its warm
    // return down into the jamb, using the actual inner and outer legs
    // even where the surround curves over the door.
    float roll = 1.-smoothstep(.13,.74,abs(vPaneLocal.y-.23));
    outgoingLight += reflectedLight.indirectDiffuse*(.51+.94*bounce+.79*edgeLight)*(1.-.58*shade);
    outgoingLight += vec3(.105,.053,.021)*roll*relief*exposure*(.64+.36*bounce);
    if (aa<.054) {
      float fibre = outer*78.+p.y*(2.3-p.y);
      outgoingLight *= 1.+.12*sin(fibre)*(1.-smoothstep(.016,.054,aa));
    }
  } else if (p.z<wall+.115 && p.y<uHomeDoor.w+.18 && x<uHomeDoor.z+.49) {
    float h = uHomeDoor.w-p.y;
    float edge = abs(x-uHomeDoor.z);
    float frame = 1.-smoothstep(.014,.119+aa,edge);
    float under = 1.-smoothstep(.04,.28+aa,abs(h));
    float rebate = 1.-smoothstep(.0,.14+aa,abs(p.z-uHomeDoor.y));
    float foot = smoothstep(.05,.33,p.y);
    if (p.y>uHomeStep.w+.003) {
      outgoingLight *= (1.-.35*rebate*frame-.26*under)*(.82+.18*foot);
      float aperture = 1.;
      if (vRoofReturn.x<-.5) {
        // The opening follows the arch above the spring line. Approximate
        // the part of the diffuse hemisphere blocked by the projecting
        // frame using the measured depth and distance to its nearest leg.
        float radius = length(vec2(x,max(0.,uHomeDoor.z-h*vPaneLocal.y)));
        float reach = max(0.,uHomeDoor.z-radius)+.5*aa;
        float depth = vPaneLocal.x;
        aperture = .58+.42*reach*inversesqrt(reach*reach+depth*depth);
        float opening = 1.-smoothstep(.22,1.,radius/uHomeDoor.z);
        float bounce = opening*foot*(1.-smoothstep(.35,uHomeDoor.w,p.y));
        outgoingLight *= .65+.41*opening+.24*bounce;
        outgoingLight += reflectedLight.indirectDiffuse*(.22+vec3(1.61,1.13,.75)*bounce);
        if (uHomePort.z>0.) {
          // The projecting surround shelters a narrow strip of the
          // leaf. Return porch light beyond it, never on the glazing,
          // the flower grille, the lintel or neighbouring siding.
          float inset = length(p.xy-uHomePort.xy)-uHomePort.z;
          float reveal = smoothstep(.0,.075+aa,inset);
          outgoingLight *= .68+.32*reveal;
          outgoingLight += reflectedLight.indirectDiffuse*reveal*(.46+.63*opening);
        }
        if (aa<.045) {
          float along = p.x-uHomeDoor.x;
          float grain = sin(along*(63.+14.*along)+.44*p.y);
          outgoingLight *= 1.+.092*(1.-smoothstep(.015,.045,aa))*grain;
        }
      }
      // Indirect light enters through the open porch and returns from
      // the landing. Do not darken already shaded deeply recessed doors.
      outgoingLight += reflectedLight.indirectDiffuse*(.39+.61*frame+.29*(1.-foot));
      outgoingLight += vec3(.031,.022,.014)*relief*exposure*(.29+.71*frame);
      outgoingLight *= aperture;
    }
  } else {
    float top = uHomeShell.z;
    float eave = smoothstep(top-.56,top,p.y)*(1.-smoothstep(top,top+.11,p.y));
    float corner = 1.-smoothstep(.015,.21+aa,abs(abs(p.x)-uHomeShell.x));
    outgoingLight *= 1.-.32*eave-.17*corner*(1.-smoothstep(top-.1,top+.2,p.y));
    float cornerReturn = smoothstep(.0,.22,p.y)*(1.-smoothstep(.22,top,p.y));
    // Landing bounce falls away up the wall. Retain the contact
    // shadow where the overhang cuts off the sky.
    outgoingLight += reflectedLight.indirectDiffuse*(.14+.14*eave+vec3(.89,.57,.35)*cornerReturn);
  }
  if (abs(p.z-uHomeStep.x)<uHomeStep.z+.004 && x<uHomeStep.y+.004 && p.y<=uHomeStep.w+.004) {
    float lip = 1.-smoothstep(.006,.067+aa,p.z-uHomeStep.x+uHomeStep.z);
    float inset = smoothstep(.17,.62,(p.z-uHomeStep.x)/uHomeStep.z+.5);
    float toe = smoothstep(uHomeStep.y-.13,uHomeStep.y,x);
    outgoingLight *= (.69+.49*max(0.,up)+.46*lip*relief)*(1.-.29*inset-.19*toe);
    outgoingLight += reflectedLight.indirectDiffuse*(.36*lip+.22*(1.-inset));
  }
  if (uHomeVilla && p.y<.075 && p.z<-.95) {
    // The three original slabs are coplanar. Model their rolled edges
    // and the contact at the feet of the two existing portico posts.
    float joint = abs(fract((p.z+1.19)/.49)-.5)*.49;
    float pillar = abs(x-.94);
    float occlusion = 1.-smoothstep(.15,.36+aa,length(vec2(pillar,p.z+1.04)));
    outgoingLight *= (1.-.42*occlusion)*(1.+.27*relief*(1.-smoothstep(.004,.046+aa,joint)));
    outgoingLight += reflectedLight.indirectDiffuse*.47*max(0.,up);
  }
  // The gable occludes the lamp. Its distance alone cannot tell a
  // portico post from one of the overlapping roof panels.
  if (uHomeLamp.y>0. && vRoofReturn.x<.5 && vRoofReturn.y>.5 && p.z<wall+.08) {
    vec3 delta = p-uHomeLamp;
    float dist = length(delta*vec3(1.,.72,1.));
    float pool = 1.-smoothstep(.11,1.28,dist);
    float lantern = 1.-smoothstep(.11,.21,dist);
    float glow = .47*pool*pool+.42*lantern;
    if (p.y<.4 && up>0.) {
      float apron = 1.-smoothstep(.0,1.45,length(delta.xz));
      glow += .19*apron*up*(1.-smoothstep(.12,.4,p.y));
    }
    outgoingLight += vec3(1.,.58,.19)*glow;
    #if defined(HQ_SUN) && NUM_DIR_LIGHTS > 0
      // The original bulb sits above the porch. Its small halo misses the
      // lower door. Let the downlight spread over the measured receivers,
      // retaining the diffuse paint and the dark panes below each arch.
      if (uSceneStyle.x>.5 && uSceneStyle.y<.5 && directionalLights[0].color.g>2.20) {
        float drop = max(0.,-delta.y);
        float radius = .27+.33*drop;
        float cone = max(0.,1.-dot(delta.xz,delta.xz)/(radius*radius));
        float facing = smoothstep(-.28,0.,up)*(.76+.24*max(0.,up));
        float flux = 1.54*cone*cone*smoothstep(.22,.65,drop)/(1.+.115*drop*drop);
        // Beyond the raised sill the outer slabs see a broader, softer
        // return from the lit entrance. Their vertical edges face away
        // from the lamp and lose sky near the ground. Fade from the
        // actual sill, keeping the riser and posts out of the footprint.
        if (uHomeVilla && p.y < uHomeStep.w && p.z < uHomeStep.x-uHomeStep.z) {
          float run = uHomeStep.x-uHomeStep.z-p.z;
          float apron = relief*smoothstep(0.,uHomeStep.w+aa,run);
          float tread = clamp(up,0.,1.);
          float spread = max(0.,1.-.5*dot(delta.xz,delta.xz)/(radius*radius));
          float foot = 1.-smoothstep(0.,.5*uHomeStep.w+aa,p.y);
          outgoingLight *= 1.-apron*(.18*(1.-spread*spread)+.32*(1.-tread)*foot);
          facing *= 1.-apron*(1.-tread);
          flux += .36*apron*tread*spread*spread;
        }
        float room = clamp(1.-outgoingLight.r,0.,1.);
        outgoingLight += c*vec3(1.,.48,.115)*(flux*facing*room);
      }
    #endif
  }
  if (uHomeStack.z>0. && p.y>uHomeStack.w-.79) {
    vec2 offset = abs(p.xz-uHomeStack.xy);
    float side = max(offset.x,offset.y);
    float lip = 1.-smoothstep(.007,.113+aa,abs(p.y-uHomeStack.w));
    float shaft = 1.-smoothstep(uHomeStack.z,uHomeStack.z+.085,side);
    float reach = smoothstep(uHomeStack.w-.56,uHomeStack.w-.08,p.y);
    float shadow = reach*(1.-smoothstep(uHomeStack.w,uHomeStack.w+.09,p.y));
    outgoingLight *= 1.-shaft*(.35*lip*relief+.27*shadow);
    outgoingLight += reflectedLight.indirectDiffuse*.28*shaft*rim;
  }
`;

const lantern = /* glsl */ `
  float glass = smoothstep(.62,.82,c.r)*smoothstep(.52,.7,c.g);
  outgoingLight *= .78+.28*smoothstep(0.,.32,p.y)+.36*rim*rim;
  outgoingLight += c*(.05+.17*rim)*glass;
`;
const petals = /* glsl */ `
  float top = smoothstep(.08,.52,p.y);
  outgoingLight *= .72+.38*top;
  outgoingLight += (.09+.19*rim*rim)*top*c;
`;
// The bazaar has eight pointed tabs below a solid awning. The food
// stand uses seven alternating rounded strips. Their front edges have
// different radii and pitch, even when instantiated next to one another.
function stall(bazaar: boolean): string {
  // Seven thin lines on the food stall are a single authored mesh.
  // The bazaar instead has a printed sign. Only the plinth casts a
  // contact shadow there, leaving the whole print uninterrupted.
  const boards = bazaar ? '' : /* glsl */ `
      if (p.z<-.43 && edge<.833) {
        float extent = smoothstep(.10,.132,p.y)*(1.-smoothstep(.69,.7167,p.y));
        // The two outside panels end at the carcass. Stop at the last
        // authored joint so a repeated highlight cannot draw an eighth.
        float seam = p.x-clamp(.20834*floor(p.x/.20834+.5),-.62502,.62502);
        float distanceToLine = abs(seam);
        float joint = 1.-smoothstep(.0083,.023+aa*.5,distanceToLine);
        float roll = 1.-smoothstep(.002,.018+aa*.5,abs(seam-.022));
        // A broad diffuse return between joints survives when the fine
        // edge light is close to a pixel. The printed bazaar is separate.
        float face = smoothstep(.0083,.090,distanceToLine)*(1.-flank);
        outgoingLight *= 1.+extent*detail*(.49*roll-.49*joint);
        outgoingLight += reflectedLight.indirectDiffuse*vec3(.76,.58,.38)*face*extent*(1.-recess)*detail;
      }
  `;
  return /* glsl */ `
    ${bazaar ? 'p /= 1.0045;' : ''}
    float up = dot(normal,viewMatrix[1].xyz);
    float edge = abs(p.x);
    float opening = 1.-smoothstep(-.43,.39,p.z);
    float bounce = 1.-smoothstep(.0,.19,abs(p.y-.83));
    float shelter = smoothstep(.81,1.72,p.y)*(1.-smoothstep(1.79,2.04,p.y));
    outgoingLight *= .68+.34*smoothstep(.0,.44,p.y)-.32*shelter;
    outgoingLight += (.18*bounce+.095*rim*rim)*c*exposure;
    float detail = 1.-smoothstep(.019,.056,aa);
    if (p.y < .75) {
      float base = ${bazaar ? '.1667' : '.0833'};
      float foot = 1.-smoothstep(.004,.070+aa,abs(p.y-base));
      float recess = smoothstep(.51,.75,p.y);
      float overhang = smoothstep(.675,.756,p.y);
      float flank = smoothstep(${bazaar ? '.73,.90' : '.68,.833'},edge);
      outgoingLight *= (1.-.23*recess-.39*overhang)*(1.-.32*foot-.16*flank);
      outgoingLight += reflectedLight.indirectDiffuse*.32*(1.-flank)*(1.-recess);
      ${boards}
    } else if (p.y < .84) {
      float socket = length(vec2(edge,p.z)-${bazaar ? 'vec2(.917,-.267)' : 'vec2(.767,.333)'});
      // Both counters have a .02 rolled shoulder at the top. Only
      // return sky from its exposed bevel, not the vertical fascia.
      float inset = min(${bazaar ? '.95-edge,.41665' : '.85-edge,.46665'}-abs(p.z));
      float bevel = (1.-smoothstep(.015,.062+aa,inset))*max(up,0.);
      float under = 1.-smoothstep(.75,.783,p.y);
      float post = smoothstep(.04,.215,socket);
      outgoingLight *= (.64+.44*opening)*(.41+.59*post)*(1.-.38*under+.31*bevel*detail);
      outgoingLight += reflectedLight.indirectDiffuse*(.12+.51*opening+.62*bevel)*post;
    } else if (p.y>${bazaar ? '1.78 && c.g>c.r' : '1.88 && c.g>.29'}) {
      float visible = 1.-smoothstep(.022,.067,aa);
      float u = ${bazaar ? 'abs(fract(p.x*4.)-.5)' : 'abs(fract(p.x/.2618+.5)-.5)'};
      float lip = ${bazaar ? '1.8083+.5*min(u,.2)*.25+.444*max(0.,u-.2)'
        : '1.9738-.0905*sqrt(max(0.,1.-4.*u*u))'};
      float valance = 1.-smoothstep(-.482,-.435,p.z);
      float hem = (1.-smoothstep(.005,.026+aa,abs(p.y-lip)))*valance;
      float seam = smoothstep(.378,.497,u)*${bazaar ? 'valance' : '1.'};
      float thread = sin(p.x*99.)*sin((p.y-p.z)*112.);
      outgoingLight *= 1.+visible*(.46*hem-.28*seam+.065*thread);
      outgoingLight += reflectedLight.indirectDiffuse*(.41*valance+.82*max(0.,-up));
    } else {
      outgoingLight += reflectedLight.indirectDiffuse*(.25+.35*opening);
    }
  `;
}

// Eight stems, each followed by ten authored petals and a raised
// centre. Locate those faces once from the actual catalog, leaving the
// leaf-shaped parts at the end of the file and the tub untouched.
function daisyFaces() {
  const parts = getSpec('greenery-colorful-daisy-box')?.parts;
  if (parts?.length !== 137) return;
  let count = 0, first = 0;
  for (const [i,part] of parts.entries()) {
    if (i===37) first = count;
    const n = corners(part);
    if (i>=37 && i<133) {
      const slot = (i-37)%12;
      if (slot===0 && (part.shape!=='cylinder' || n!==60)) return;
      if (slot===11 && (part.shape!=='sphere' || n!==240)) return;
      if (slot>0 && slot<11 && part.shape!=='petal') return;
    }
    count += n;
  }
  if (Number.isFinite(count)) return {count,first,uniform:{value:-1}};
}

// The full model builder emits eight pairs of triangles per petal.
// Interpolate shelter continuously from the root beneath the centre,
// through the ridge, to the thin exposed perimeter on either face.
const daisyVertex = /* glsl */ `
  vDaisyReturn = 0.;
  float offset = float(gl_VertexID)-uDaisyFirst;
  if (uDaisyFirst>=0. && offset>=0. && offset<6240.) {
    float face = mod(offset,780.)-60.;
    if (face>=480.) {
      vDaisyReturn = -1.;
    } else if (face>=0.) {
      float corner = mod(face,6.);
      float side = mod(floor(face/6.)+float(corner==2. || corner==4.),8.);
      float reach = 1.-.25*abs(side-4.);
      vDaisyReturn = corner==1. || corner==5. ? .45 : .12+.96*reach;
    }
  }
`;

// The original tub has seven bulging courses, a rolled top and a
// separate flower clasp. Limit fibre relief to its warm, pale staves.
const basket = /* glsl */ `
  float y = p.y/1.041+.0102;
  float up = dot(normal,viewMatrix[1].xyz);
  if (y<.484 && c.r>.4 && c.r>c.g && c.b>.26 && c.b<.45) {
    float lip = 1.-smoothstep(.006,.025+aa,abs(y-.475));
    float band = 1.-smoothstep(.01,.047+aa,abs(y-.302));
    float course = clamp((y-.0833)*24.,0.,5.);
    float grain = (p.x+p.z)*75.+3.14*floor(course);
    float roll = sin(6.283*(course-.25));
    float visible = 1.-smoothstep(.023,.06,aa);
    float staves = smoothstep(.063,.11,y)*(1.-smoothstep(.249,.302,y));
    outgoingLight *= (.56+.49*smoothstep(.025,.162,y))*(1.-.44*band+.43*lip);
    outgoingLight *= 1.+visible*staves*(.16*roll+.139*sin(grain));
    outgoingLight += .055*lip*exposure*max(0.,up);
  } else if (y>.40) {
    float lift = smoothstep(.40,.65,y);
    float light = smoothstep(-.64,.87,up);
    outgoingLight *= (.54+.51*lift)*(.77+.36*light);
    outgoingLight += reflectedLight.indirectDiffuse*(.22+.52*rim+.24*light)*lift;
    float nearBloom = 1.-smoothstep(.022,.057,aa);
    if (vDaisyReturn>0.) {
      float exposed = smoothstep(.44,.99,vDaisyReturn);
      outgoingLight *= 1.+nearBloom*(.76*exposed-.57);
      outgoingLight += reflectedLight.indirectDiffuse*(.28+.39*rim)*exposed*nearBloom;
    } else if (vDaisyReturn<0.) {
      outgoingLight *= 1.+nearBloom*(.16-.54*rim);
    }
  }
`;

// A clipped, edge-on basket rim can collapse on a subpixel grid. A driver
// may then accept a fragment with impossible window depth and poison the
// half-float MSAA resolve. Reject only when the lighting is also invalid.
// Leave valid depths, ordinary colour undershoots and bright HDR light alone.
const basketOutputGuard = /* glsl */ `
#ifdef HQ_SUN
  if (!(gl_FragCoord.z >= 0. && gl_FragCoord.z <= 1.)) {
    if (any(isnan(outgoingLight)) || any(isinf(outgoingLight)) || any(lessThan(outgoingLight,vec3(-1.)))) discard;
  }
#endif
`;

// Each flower is an authored disk with a raised centre. Shade the
// throat and rolled outer edge without subdividing or painting petals.
const flowerStand = /* glsl */ `
  vec3 q = p/1.0214;
  bool upper = q.y>.74;
  if (c.r>.92 && (q.y>.942 || (q.y>.48 && q.y<.709))) {
    float centreX = upper ? (q.x>.046 ? .1933 : -.1) : (q.x>-.029 ? .1167 : -.175);
    vec2 head = vec2(q.x-centreX,q.y-(upper ? 1.075 : .607));
    float radius = length(head);
    float rimLight = smoothstep(.063,.104,radius);
    float overlap = 1.-smoothstep(.026,.068+aa,radius);
    outgoingLight *= .91+.32*rimLight-.39*overlap+.16*smoothstep(-.06,.06,head.y);
    outgoingLight += reflectedLight.indirectDiffuse*(.18+.38*rimLight);
  } else {
    float height = q.y-(upper ? .4683 : 0.);
    float shade = 1.-smoothstep(.008,.057+aa,abs(height-.243));
    outgoingLight *= (.60+.41*smoothstep(.0,.17,q.y))*(1.-.39*shade);
    outgoingLight += reflectedLight.indirectDiffuse*(.21+.34*rim);
  }
`;
const response = new Map<string,{light:string; skyReturn?:string; pier?:boolean; rigid?:boolean}>([
  ['m:decoration-green-street-patio-umbrella',{light:canopy}],
  ['m:decoration-laneway-streetlamp',{light:lantern}],
  ['m:furniture-park-bench',{light:bench,rigid:true}],
  ['m:greenery-colorful-daisy-box',{light:basket}],
  ['m:furniture-daisy-flower-stand',{light:flowerStand}],
  ['m:furniture-bazaar-stall',{light:stall(true)}],
  ['m:furniture-food-stall',{light:stall(false)}],
  ['m:facility-station',{light:station,pier:true,rigid:true}],
  ['m:decoration-sprouting-star-large-planter',{light:planter,skyReturn:planterReturn}],
  ['m:decoration-stone-garden-mossy-rock',{light:stone,skyReturn:stoneReturn}],
  ['m:decoration-moonlit-crane-plum-pavilion',{light:pavilion,rigid:true}],
]);

/** A material variant belongs to one catalog group and inherits its depth,
 * fade and environment hooks. Geometry, base colour and texture stay shared. */
export class CatalogLighting {
  private variants = new Map<string, { source: THREE.Material; variant: THREE.Material }>();

  material(key: string, source: THREE.Material | THREE.Material[]): THREE.Material | THREE.Material[] {
    const home = homes.get(key);
    const family = home ? 'facade' : key.startsWith('m:flower-') ? 'petals' : key;
    const surface = family === 'facade' ? {light:facade} : family === 'petals' ? {light:petals} : response.get(key);
    if (!surface) return source;
    const eligible = catalogPaint(source);
    const cached = this.variants.get(key);
    if (eligible && cached?.source === source && sameCatalogFaces(source,cached.variant)) return cached.variant;
    if (cached) {
      cached.variant.dispose();
      this.variants.delete(key);
    }
    if (!eligible) return source;
    const house = home && homeLighting(key,home);
    if (home && !house) return source;
    const isBasket = key==='m:greenery-colorful-daisy-box';
    const flowers = isBasket && daisyFaces();
    const variant = source.clone();
    variant.userData.rigidCatalog = true;
    variant.customProgramCacheKey = () => source.customProgramCacheKey()+'|catalog-light:'+family;
    variant.onBeforeRender = source.onBeforeRender;
    if (house) variant.onBeforeRender = function (...args) {
      source.onBeforeRender.apply(this,args);
      const geometry = args[3];
      house.uniforms.uHomeFull.value = !geometry.index && geometry.getAttribute('position').count===house.count;
    };
    if (flowers) variant.onBeforeRender = function (...args) {
      source.onBeforeRender.apply(this,args);
      const geometry = args[3];
      flowers.uniform.value = !geometry.index && geometry.getAttribute('position')?.count===flowers.count
        ? flowers.first : -1;
    };
    variant.onBeforeCompile = (shader, renderer) => {
      source.onBeforeCompile(shader,renderer);
      const varying = 'varying vec3 vCatalogLocal;\n';
      shader.vertexShader = varying+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvCatalogLocal = position;');
      if (house) {
        Object.assign(shader.uniforms,house.uniforms);
        shader.vertexShader = 'varying vec2 vRoofReturn;\nuniform vec3 uHomeBands[3];\nuniform bool uHomeFull;\n'
          + 'varying vec2 vPaneLocal;\nuniform vec4 uHomeShell,uHomeDoor;\nuniform vec3 uHomePanes[2];\n'
          + 'uniform float uPaneStarts[9];\nuniform vec4 uPaneRects[9],uTileCourses[6];\n'
          + 'uniform vec4 uDoorFaces,uLampFaces,uCapFaces,uFrameFaces;\n'
          + 'uniform vec4 uPorchStarts,uPostBounds;\nuniform vec2 uWingBounds;\n'
          + 'uniform vec3 uFrontWall;\n'
          + shader.vertexShader.replace('vCatalogLocal = position;', 'vCatalogLocal = position;\n{'+roofVertex+'}');
        shader.fragmentShader = homeUniforms+shader.fragmentShader;
      }
      if (isBasket) {
        shader.uniforms.uDaisyFirst = flowers ? flowers.uniform : {value:-1};
        const daisy = 'varying float vDaisyReturn;\n';
        shader.vertexShader = daisy+'uniform float uDaisyFirst;\n'
          + shader.vertexShader.replace('vCatalogLocal = position;', 'vCatalogLocal = position;\n{'+daisyVertex+'}');
        shader.fragmentShader = daisy+shader.fragmentShader.replace('#include <opaque_fragment>',
          '#include <opaque_fragment>\n'+basketOutputGuard);
      }
      if (surface.skyReturn) {
        const direction = 'centroid varying vec3 vCatalogReturn;\n';
        shader.vertexShader = direction+shader.vertexShader.replace('vCatalogLocal = position;',
          'vCatalogLocal = position;\n{'+returnVertex(surface.skyReturn)+'\n}');
        shader.fragmentShader = direction+shader.fragmentShader;
      }
      if (house || surface.rigid) shader.fragmentShader = '#define HQ_RIGID_SUN\n'+shader.fragmentShader;
      if (surface.pier) shader.fragmentShader = '#define HQ_PIER\n'+shader.fragmentShader;
      shader.fragmentShader = varying+shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
        {
          vec3 p = vCatalogLocal;
          vec3 c = diffuseColor.rgb;
          float aa = clamp(length(fwidth(p)),.003,.27);
          float exposure = min(1.,dot(outgoingLight,vec3(4.)));
          float rim = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          ${surface.light}
        }${family==='facade' || key==='m:furniture-food-stall' ? daylightReturn : ''}
        #include <opaque_fragment>
      `);
    };
    this.variants.set(key,{source,variant});
    return variant;
  }

  dispose(): void {
    for (const {variant} of this.variants.values()) variant.dispose();
    this.variants.clear();
  }
}
