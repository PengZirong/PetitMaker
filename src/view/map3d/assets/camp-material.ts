import * as THREE from 'three';
import { addProximityFade, type ProximityFade } from '../draw/proximity-fade';

// The three near models share a single program and the existing finish atlas.
// Their authored colours distinguish the fire, embers, end discs and lantern.
// All distances here are in model space (including the catalog calibration).
const common = /* glsl */ `
  uniform vec2 uAssetWind;
  uniform bool uHearth;
  uniform bool uBlossom;
  varying vec3 vCamp;
  varying vec3 vFace;
  varying float vSeed;
`;

const localSpace = /* glsl */ `
  vCamp = position;
  vFace = abs(normal);
  vSeed = fract(dot(instanceMatrix[3].xz,vec2(.228,.541)));
`;

const linen = /* glsl */ `
  vec2 uv = vec2(vFace.z > .8 ? p.x : p.z, p.y+abs(p.x)*.43);
  vec2 yarn = texture2D(uAtlas,uv*vec2(1.8,1.65)).rg - .5;
  float weave = .12*yarn.g+.07*yarn.r;
  // The doubled seams catch light on one lip. Fine stitches disappear
  // as their repeat length approaches one pixel.
  float stitch = uv.y*12.;
  float visible = 1.-smoothstep(.27,.68,fwidth(stitch));
  float tape = abs(abs(p.z+.012)-.402);
  float binding = 1.-smoothstep(.006,.015+fwidth(tape),tape);
  float dash = smoothstep(.28,.44,abs(fract(stitch)-.5));
  if (vFace.z < .75 && abs(p.x) > .075 && p.y > .51) {
    outgoingLight *= 1.+binding*(.14+.47*dash*visible);
  }
  // A woven ochre border with a repeating diamond on the fly's edge.
  float arch = fract((p.z+1.215)/.81)*2.-1.;
  float hem = p.y-.356-.132*(1.-arch*arch);
  float diamond = abs(fract(p.z*3.8)-.5)+abs(hem-.067)*5.;
  float width = fwidth(diamond);
  if (abs(p.x) > .87 && abs(p.z) < 1.23) {
    float edge = smoothstep(-.01,.0,hem)*(1.-smoothstep(.126,.146,hem));
    float yarnMark = 1.-smoothstep(.065,.095+width,abs(diamond-.32));
    outgoingLight *= mix(vec3(1.),vec3(.89,.58,.36),edge);
    outgoingLight += edge*yarnMark*vec3(.26,.15,.044);
  }
  outgoingLight *= 1.+weave;
  float contact = smoothstep(.0,.39,p.y);
  outgoingLight *= mix(vec3(.54,.43,.37),vec3(1.),contact);
  if (p.z < -.72 && p.y < .045) {
    // Bound edge of the small mat.
    float trim = abs(abs(p.z+.9)-.024);
    outgoingLight += vec3(.42,.238,.11)*(1.-smoothstep(.006,.018,trim));
  }
  float lamp = max(0.,1.-length((p-vec3(0.,1.78,-1.33))*vec3(1.2,.81,1.48)));
  outgoingLight += vec3(.48,.243,.052)*lamp*lamp;
  if (c.r > .99 && c.b > .32) outgoingLight += vec3(.87,.59,.2);
  if (abs(p.x) < .56 && p.z > -.738 && p.z < -.29) {
    float depth = smoothstep(-.74,-.33,p.z);
    outgoingLight *= 1.-depth*.48;
    outgoingLight += vec3(.097,.026,.006)*depth*(1.-smoothstep(.0,.78,p.y));
  }
`;

const floral = /* glsl */ `
  float radius = length(p.xz);
  vec2 uv = vec2(dot(p.xz,vec2(.81,.59)), p.y+radius*.2);
  vec2 yarn = texture2D(uAtlas,uv*vec2(1.8,1.65)).rg-.5;
  outgoingLight *= 1.+.11*yarn.g+.055*yarn.r;
  float foot = smoothstep(.0,.27,p.y);
  outgoingLight *= mix(vec3(.57,.43,.44),vec3(1.),foot);
  if (c.r > .66 && c.b > .3) {
    // Petal colour lightens under the collar, fading to rose below.
    float pale = smoothstep(.34,.89,p.y);
    outgoingLight *= mix(vec3(.97,.84,.95),vec3(1.08,1.55,1.47),pale);
    outgoingLight += vec3(.13,.061,.075)*pale;
    outgoingLight *= 1.-.34*smoothstep(.87,1.035,p.y);
  }
  if (c.r > .99 && c.b < .15) outgoingLight += vec3(.73,.34,.036);
  if (c.g > c.r && p.y > 1.) outgoingLight += vec3(.018,.055,.038)*vFace.y;
  if (p.z < -.12 && p.y < .69) {
    float recess = 1.-smoothstep(.28,.71,radius);
    outgoingLight *= 1.-.58*recess;
    float border = length((p.xz-vec2(0.,-.53))*vec2(1.,1.02));
    if (p.y < .08 && c.g > .3)
      outgoingLight += vec3(.42,.26,.057)*(1.-smoothstep(.009,.028,abs(border-.26)));
  }
`;

const hearth = /* glsl */ `
  float t = uAssetWind.x*uAssetWind.y+vSeed*8.;
  float gust = sin(5.2*t);
  float pulse = .88+.12*gust+.08*sin(8.7*t);
  float radius = length(p.xz);
  // In the calibrated frame only the central crossbars run along X.
  bool crossbar = c.r > .3 ? vFace.x > .98 : p.y > .301 && p.y < .554;
  vec2 wood = crossbar ? p.xz : p.zx;
  float grain = texture2D(uAtlas,vec2(.66*wood.x+vSeed,p.y+wood.y*.86)).r-.5;
  if (c.r > .8 && p.y > .2) {
    // These five crossed pieces are solid kindling in the icon. Keep
    // their ends and silhouettes stationary. Vary only incandescence
    // around the hot centre, where several exposed faces see one another.
    float lick = sin(9.*p.y-6.6*t+9.*c.g);
    float plume = length(p.xz-vec2(.058*gust,.042*lick));
    float reach = p.y+.95*plume-.083*lick;
    float heat = 1.-smoothstep(.82,1.37,reach);
    float focal = 1.-smoothstep(.03,.32,plume);
    float edge = clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float core = heat*(.45+.55*edge)*(.53+.48*focal);
    outgoingLight *= (.54+.46*heat)*(.75+.25*edge);
    outgoingLight += pulse*core*(vec3(1.22,.24,.026)+vec3(.65,.59,.13)*core);
  } else if (c.r > .55) {
    float ash = clamp(c.g*2.+.55*vFace.y,0.,1.);
    outgoingLight += vec3(1.13,.32,.019)*pulse*ash;
  } else if (c.r > .3) {
    // Each of the six trunks has a distinct pith, ring spacing and tint.
    vec2 local = vec2(abs(wood.y)-.681, p.y-(crossbar?.429:(p.y>.55?.68:.177)));
    vec2 disc = local/vec2(.1825,.123);
    float seed = fract(sign(wood.y)*.173+(crossbar ? .36 : (p.y > .55 ? .68 : .0))+vSeed);
    vec2 axis = disc+vec2(.29,-.31)*(seed-.5);
    float ring = length(axis*vec2(1.,.9+.19*seed));
    float phase = ring*(2.05+seed)+.084*axis.x*axis.y;
    float band = abs(fract(phase)-.5);
    float aa = fwidth(phase);
    float grooves = (1.-smoothstep(.052,.108+aa,band))*(1.-smoothstep(.27,.75,aa));
    outgoingLight *= vec3(2.23,2.72,2.15) * (.93+.23*seed);
    outgoingLight *= 1.-.42*grooves-.21*smoothstep(.84,1.,length(disc));
  } else {
    outgoingLight *= (1.+.5*grain)*(.79+.32*vFace.y);
    // Each log returns light on the face towards the coals. The
    // transverse offset is measured from the log axis; the cylindrical
    // crown receives a little, the outer bark is self-occluded.
    float inward = 1.-smoothstep(.49,.77,abs(wood.y));
    float axial = 1.-smoothstep(.08,.79,abs(wood.x-.051*gust));
    float firelight = axial*(.065+.64*inward)*(.64+.36*smoothstep(.22,.62,p.y));
    if (c.r < .06) firelight = (1.-smoothstep(.25,.61,radius))*vFace.y;
    outgoingLight += vec3(.94,.28,.049)*pulse*firelight*(1.+.42*grain);
    // Deepen the joints where the three tiers of wood bear on one another.
    float joint = 1.-smoothstep(.06,.24,abs(abs(wood.x)-.681));
    outgoingLight *= 1.-.39*joint*(1.-smoothstep(.50,.81,p.y));
  }
`;

export function campMaterial(fade: ProximityFade, atlas: THREE.Texture, breeze: THREE.IUniform, fire: boolean, blossom = false) {
  const mat = new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide});
  addProximityFade(mat,fade);
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = ()=>'camp-v1';
  mat.onBeforeCompile = (shader,renderer)=>{
    compile.call(mat,shader,renderer);
    shader.uniforms.uAtlas = {value:atlas};
    shader.uniforms.uAssetWind = breeze;
    shader.uniforms.uBlossom = {value:blossom};
    shader.uniforms.uHearth = {value:fire};
    shader.vertexShader = common + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n'+localSpace);
    shader.fragmentShader = '#define HQ_SUN\n#define CLOUD_TIME uAssetWind.x\nuniform sampler2D uAtlas;\n' +
      common + shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 p = vCamp;
        vec3 c = diffuseColor.rgb;
        if (uHearth) {
          ${hearth}
        } else if (uBlossom) {
          ${floral}
        } else {
          ${linen}
        }
        #include <opaque_fragment>
      `);
  };
  return mat;
}

// Omit the self-luminous centre from the shadow map. Its brightness
// varies independently of the fixed log frame, without a shadow recast.
export function hearthDepth() {
  const depth = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  depth.vertexColors = true;
  depth.onBeforeCompile = shader=>{
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nif (color.r > .55) transformed=vec3(0.);');
  };
  return depth;
}
