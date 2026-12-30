import * as THREE from 'three';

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

// Unit normals on a duplicate material only. Keep the authored winding
// on both sides of each face. Never weld the soil, door or leaf boundaries.
const planterNormal = /* glsl */ `
  vec3 q = position*(2.65065/2.613);
  q.y -= .04495;
  bool clay = color.r>.65 && color.b<.18;
  bool green = color.r<.11 && color.g>.39 && color.b<.07;
  bool blue = color.b>color.g && color.b>.50;
  if ((clay || (green && length(q.xz)>.76)) && abs(normal.y)<.45) {
    vec2 radial = normalize(q.xz)*length(normal.xz);
    objectNormal.xz = radial*sign(dot(radial,normal.xz));
  } else if (blue || (green && q.y>1.27 && length(q.xz)<.76)) {
    vec3 bud = (q-vec3(.17,1.568,-.03))*vec3(.96,1.08,1.);
    bud /= max(.01,length(bud));
    float slope = dot(bud,normal);
    if (abs(slope)>.43) objectNormal = mix(normal,sign(slope)*bud,.92);
  }
`;

const stoneNormal = /* glsl */ `
  // The two moss caps and their own stones share a curved upper face.
  // Avoid averaging across the cleft, the exposed base or a sharp ledge.
  bool tall = position.x<-.03 || position.y>.33;
  vec3 lobe = tall ? (position-vec3(-.232,.26,0.))*vec3(1.,.61,.54)
                   : (position-vec3(.226,.11,.008))*vec3(1.,1.57,.94);
  lobe /= max(.01,length(lobe));
  float agreement = dot(normal,lobe);
  float outer = smoothstep(.02,.12,abs(position.x)+max(0.,position.y-.33));
  float smoothFace = .66*smoothstep(.38,.91,abs(agreement))*outer;
  objectNormal = mix(normal,lobe*sign(agreement),smoothFace);
`;

// A continuous grain in local coordinates. Fade it before subpixel
// pitches alias. In particular the moss shading must not crawl on orbit.
const mineral = /* glsl */ `
  vec2 fleck = vec2(p.x+.51*p.z,p.y-.85*p.z);
  vec2 phase = fleck*vec2(141.,187.);
  float pores = sin(phase.x+1.4*sin(phase.y))*sin(phase.y+.71*phase.x);
  pores *= 1.-smoothstep(.009,.029,aa);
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
    // Both the eye ray and the dome normal are in camera coordinates.
    vec3 sky = normalize(viewMatrix[1].xyz+.37*viewMatrix[0].xyz);
    vec3 ray = normalize(vViewPosition);
    float glaze = max(0.,dot(normal,normalize(ray+sky)));
    float shine = pow(glaze,26.);
    float collar = smoothstep(1.56,1.86,y);
    outgoingLight *= .54+.54*collar+.09*rim;
    outgoingLight += (.055*rim+.087*shine+.35*shine*shine*shine)*exposure*(1.+.11*pores);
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
  float up = max(0.,dot(normal,viewMatrix[1].xyz));
  if (c.r > c.g) {
    outgoingLight *= .95+.13*pores;
    outgoingLight += .078*rim*(1.-.74*base)*exposure;
  } else {
    outgoingLight *= .77+.16*base+.39*up+.29*pores;
    outgoingLight += reflectedLight.indirectDiffuse*(.37*up+.25*rim);
  }
`;

const pavilion = /* glsl */ `
  float rail = 1.-smoothstep(.0,.19+aa,abs(length(p.xz)-1.28));
  float foot = 1.-smoothstep(.14,.48,p.y);
  float eave = smoothstep(1.69,2.21,p.y)*(1.-smoothstep(2.22,2.48,p.y));
  outgoingLight *= 1.-.37*eave-.38*rail*foot;
`;

// Local light falloff only. Work in the original mesh's coordinate frame
// so the 3-panel parasol, counters and house windows keep their markings.
const canopy = /* glsl */ `
  if (c.g>c.r && p.y>1.) {
    float radius = length(p.xz);
    float centre = smoothstep(.04,.63,radius);
    float slope = abs(dot(normal,viewMatrix[1].xyz));
    outgoingLight *= (.71+.44*centre)*(.85+.23*slope);
    outgoingLight += (.11*rim+.09*(1.-slope))*c;
  } else {
    outgoingLight *= .76+.29*smoothstep(0.,.32,p.y)+.21*rim*rim;
  }
`;

const facade = /* glsl */ `
  float up = dot(normal,viewMatrix[1].xyz);
  // Reflected skylight on the existing dark blue glass, deepest shadow
  // at the eaves. Do not infer or draw new window frames.
  float sky = smoothstep(.8,2.05,p.y);
  float glass = step(c.r*1.34,c.b)*step(c.g*1.11,c.b)*step(c.r,.24);
  outgoingLight *= (.81+.23*smoothstep(.0,.48,p.y))*(.78+.22*smoothstep(-.65,.07,up));
  outgoingLight += glass * (.012+.091*sky+.057*rim) * vec3(.65,.89,1.) * exposure;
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
const stall = /* glsl */ `
  float height = smoothstep(.84,1.76,p.y);
  float under = smoothstep(.78,.84,p.y)*(1.-smoothstep(1.72,2.,p.y));
  float bounce = 1.-smoothstep(.0,.21,abs(p.y-.83));
  outgoingLight *= .78+.24*smoothstep(0.,.48,p.y)-.26*height*under;
  outgoingLight += c*(.17*bounce+.13*rim*rim);
`;
const response = new Map<string,{light:string; normal?:string; pier?:boolean}>([
  ['m:decoration-green-street-patio-umbrella',{light:canopy}],
  ['m:decoration-laneway-streetlamp',{light:lantern}],
  ['m:furniture-bazaar-stall',{light:stall}],
  ['m:furniture-food-stall',{light:stall}],
  ['m:facility-station',{light:station,pier:true}],
  ['m:decoration-sprouting-star-large-planter',{light:planter,normal:planterNormal}],
  ['m:decoration-stone-garden-mossy-rock',{light:stone,normal:stoneNormal}],
  ['m:decoration-moonlit-crane-plum-pavilion',{light:pavilion}],
]);

/** A material variant belongs to one catalog group and inherits its depth,
 * fade and environment hooks. Geometry, base colour and texture stay shared. */
export class CatalogLighting {
  private variants = new Map<string, { source: THREE.Material; variant: THREE.Material }>();

  material(key: string, source: THREE.Material | THREE.Material[]): THREE.Material | THREE.Material[] {
    const family = key.startsWith('m:building-') ? 'facade' : key.startsWith('m:flower-') ? 'petals' : key;
    const surface = family === 'facade' ? {light:facade} : family === 'petals' ? {light:petals} : response.get(key);
    if (!surface || !(source instanceof THREE.MeshLambertMaterial) || !source.vertexColors || source.map) return source;
    const cached = this.variants.get(key);
    if (cached?.source === source) return cached.variant;
    cached?.variant.dispose();
    const variant = source.clone();
    variant.userData.rigidCatalog = true;
    if (surface.normal) variant.flatShading = false;
    variant.customProgramCacheKey = () => source.customProgramCacheKey()+'|catalog-light:'+family;
    variant.onBeforeRender = source.onBeforeRender;
    variant.onBeforeCompile = (shader, renderer) => {
      source.onBeforeCompile(shader,renderer);
      const varying = 'varying vec3 vCatalogLocal;\n';
      shader.vertexShader = varying+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvCatalogLocal = position;');
      if (surface.normal) shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\n{'+surface.normal+'}');
      if (surface.pier) shader.fragmentShader = '#define HQ_PIER\n'+shader.fragmentShader;
      shader.fragmentShader = varying+shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
        {
          vec3 p = vCatalogLocal;
          vec3 c = diffuseColor.rgb;
          float aa = clamp(length(fwidth(p)),.003,.27);
          float exposure = min(1.,dot(outgoingLight,vec3(4.)));
          float rim = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          ${surface.light}
        }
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
