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
      float radius = length(vec2(coach.y-2.1,p.y-1.1));
      outgoingLight *= .69+.58*smoothstep(.24,.48,radius);
    }
  } else if (p.y <= .805) {
    float ramp = step(6.001,p.z);
    float inset = mix(min(5.75-x,min(p.z+9.5, x>2. ? 5.5-p.z : 2.)),1.7-x,ramp);
    float rail = 1.-smoothstep(.0,.28+aa,inset);
    float chassis = 1.-smoothstep(.0,.43+aa,max(coach.x-1.49,coach.y-3.));
    float joint = 1.-smoothstep(.015,.055+aa,abs(p.z-6.));
    float wet = 1.-smoothstep(-.45,.48,p.y);
    outgoingLight *= (1.-.29*rail-.34*chassis-.21*joint)*(1.-.54*wet);
  } else {
    // Existing curb, mooring blocks and ramp rails.
    float cap = p.z > 6. ? 1.25 : 1.40;
    float bolt = length(vec2(x-6.,mod(p.z+.5,3.)-1.5));
    float foot = (1.-smoothstep(.21,.49+aa,bolt))*step(p.z,4.5)*step(p.y,1.415);
    float lip = 1.-smoothstep(.02,.083+aa,abs(p.y-cap));
    outgoingLight *= .69+.29*smoothstep(.79,cap,p.y)+.18*lip-.43*foot;
  }
`;

const planter = /* glsl */ `
  // Flowerpot lip and arch are distinct, already painted parts.
  float y = p.y-.043;
  if (y < 1.33) {
    float d = abs(p.x);
    float arch = length(vec2(d,max(y-.46,0.)));
    if (p.z < -.45 && y < .9 && arch < .4 && c.b > c.r) {
      float edge = smoothstep(.21,.29+aa,arch);
      outgoingLight *= (1.-.41*edge)*(.66+.47*smoothstep(.01,.57,y));
    } else if (c.r > c.g) {
      float lip = 1.-smoothstep(.01,.14+aa,abs(y-1.025));
      float inset = 1.-smoothstep(.0,.085+aa,abs(arch-.38));
      float soil = smoothstep(1.276,1.32,y)*(1.-smoothstep(.52,.71,length(p.xz)));
      outgoingLight *= (.72+.32*smoothstep(.0,.215,y))*
        (1.-.43*lip-.48*soil-.26*inset*step(p.z,-.42));
    } else if (y > 1.14) {
      float top = smoothstep(1.27,1.32,y);
      outgoingLight *= .75+.46*top+.17*smoothstep(1.16,1.205,y);
    }
  } else if (c.b > c.r && c.b > c.g && y < 2.09) {
    vec2 bulb = p.xy-vec2(.17,1.612);
    float glaze = 1.-smoothstep(.027,.116+aa,length(bulb-vec2(-.18,.26)));
    float collar = smoothstep(1.55,1.86,y);
    outgoingLight *= .58+.53*collar+.08*rim;
    outgoingLight += (.16*glaze+.056*rim)*collar*exposure;
  } else {
    outgoingLight *= .73+.31*smoothstep(1.31,1.58,y);
  }
`;

const stone = /* glsl */ `
  // Darken the shared cleft and seat both lobes on the actual ground.
  float gap = abs(p.x+.019+.063*p.z);
  float cleft = (1.-smoothstep(.018,.127+aa,gap))*(1.-smoothstep(.19,.35,p.y));
  float base = smoothstep(.01,.17,p.y);
  outgoingLight *= (.54+.46*base)*(1.-.51*cleft);
  // A grazing reflection on exposed mineral, diffuse return on the moss.
  if (c.r > c.g) outgoingLight += .056*rim*(1.-.74*base)*exposure;
  else outgoingLight *= .88+.21*base;
`;

const pavilion = /* glsl */ `
  float rail = 1.-smoothstep(.0,.19+aa,abs(length(p.xz)-1.28));
  float foot = 1.-smoothstep(.14,.48,p.y);
  float eave = smoothstep(1.69,2.21,p.y)*(1.-smoothstep(2.22,2.48,p.y));
  outgoingLight *= 1.-.37*eave-.38*rail*foot;
`;

const response = new Map([
  ['m:facility-station',station],
  ['m:decoration-sprouting-star-large-planter',planter],
  ['m:decoration-stone-garden-mossy-rock',stone],
  ['m:decoration-moonlit-crane-plum-pavilion',pavilion],
]);

/** A material variant belongs to one catalog group and inherits its depth,
 * fade and environment hooks. Geometry, base colour and texture stay shared. */
export class CatalogLighting {
  private variants = new Map<string, { source: THREE.Material; variant: THREE.Material }>();

  material(key: string, source: THREE.Material | THREE.Material[]): THREE.Material | THREE.Material[] {
    const light = response.get(key);
    if (!light || !(source instanceof THREE.MeshLambertMaterial) || !source.vertexColors || source.map) return source;
    const cached = this.variants.get(key);
    if (cached?.source === source) return cached.variant;
    cached?.variant.dispose();
    const variant = source.clone();
    variant.userData.rigidCatalog = true;
    variant.customProgramCacheKey = () => source.customProgramCacheKey()+'|catalog-light:'+key;
    variant.onBeforeRender = source.onBeforeRender;
    variant.onBeforeCompile = (shader, renderer) => {
      source.onBeforeCompile(shader,renderer);
      const varying = 'varying vec3 vCatalogLocal;\n';
      shader.vertexShader = varying+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvCatalogLocal = position;');
      shader.fragmentShader = varying+shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
        {
          vec3 p = vCatalogLocal;
          vec3 c = diffuseColor.rgb;
          float aa = clamp(length(fwidth(p)),.003,.27);
          float exposure = min(1.,dot(outgoingLight,vec3(4.)));
          float rim = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          ${light}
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
