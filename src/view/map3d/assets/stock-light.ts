import * as THREE from 'three';
import { fitSpanFade } from '../draw/proximity-fade';

// Vary the return from the exposed fibres. Filter both rays and rings
// as their local repeat length approaches a pixel.
const endGrain = /* glsl */ `
  float radius = length(disc);
  float ring = length(disc+vec2(.12,-.08))*(2.6+.6*seed);
  float line = 1.-smoothstep(.042,.22,abs(fract(ring)-.5));
  outgoingLight *= (1.24-.31*line*resolve-.36*smoothstep(.77,1.,radius));
`;

const bark = /* glsl */ `
  float fibre = across*79.+1.1*sin(5.*along+across*22.+seed*6.);
  outgoingLight *= 1.+resolve*(.11*sin(fibre)+.07*sin(1.74*fibre+seed));
`;

const crossing = /* glsl */ `
  // Only Y has a height correction. The original 13 cross-logs run
  // along Z and have an independent cut disc on each end.
  p.y *= .353/.669;
  float indexX = floor(p.x*13.+.5);
  float seed = fract(indexX*.618+.37);
  float dx = p.x-indexX/13.;
  float resolve = 1.-smoothstep(.005,.032,aa);
  if (c.r>.50 && abs(p.z)>.443) {
    vec2 disc = vec2(dx/.0295,(p.y+.075)/.062);
    ${endGrain}
  } else {
    bool post = abs(p.x)>.455 && abs(p.z)>.40 && (c.r<.31 || c.r>.46);
    bool beam = c.r<.21;
    float along = post ? p.y : (beam ? p.x : p.z);
    float across = post ? p.x*3.+p.z : (beam ? p.y+p.z : dx*4.+p.y);
    ${bark}
    if (post) {
      float collar = 1.-smoothstep(.005,.04+aa,abs(p.y-.14));
      outgoingLight *= .49+.56*smoothstep(-.06,.13,p.y)-.32*collar;
    } else if (beam) {
      outgoingLight *= .64;
    } else {
      float crown = smoothstep(-.105,.0,p.y);
      float band = 1.-smoothstep(.009,.041+aa,abs(abs(p.z)-.35));
      outgoingLight *= (.54+.54*crown)*(1.-.39*band);
    }
  }
`;

const bonfire = /* glsl */ `
  // The original five pieces of orange kindling are solid. Flicker
  // belongs to the incandescence, never to a moved vertex or alpha.
  float t = uStockBreeze.x*uStockBreeze.y;
  float gust = sin(5.2*t);
  float pulse = .88+.12*gust+.08*sin(8.7*t);
  if (c.r>.8) {
    float lick = sin(9.*p.y-6.6*t+9.*c.g);
    float plume = length(p.xz-vec2(.058*gust,.042*lick));
    float heat = 1.-smoothstep(.82,1.37,p.y+.95*plume-.083*lick);
    float focal = 1.-smoothstep(.03,.32,plume);
    float edge = clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float core = heat*(.45+.55*edge)*(.53+.48*focal);
    outgoingLight *= (.54+.46*heat)*(.75+.25*edge);
    outgoingLight += pulse*core*(vec3(1.22,.24,.026)+vec3(.65,.59,.13)*core);
  } else {
    // Two logs per tier, the middle pair turned 90 degrees. Only
    // the faces looking into the hearth see the full radiant return.
    bool middle = p.y>.30 && p.y<.555;
    vec2 wood = middle ? p.xz : p.zx;
    float seed = fract(sign(wood.y)*.173+(middle ? .36 : (p.y>.55 ? .68 : .0)));
    float resolve = 1.-smoothstep(.013,.055,aa);
    if (c.r>.29) {
      float centre = middle ? .429 : (p.y>.55 ? .68 : .177);
      vec2 disc = vec2((abs(wood.y)-.681)/.1825,(p.y-centre)/.123);
      ${endGrain}
    } else {
      float across = p.y+wood.y*.86;
      float along = wood.x;
      ${bark}
      float inward = 1.-smoothstep(.49,.77,abs(wood.y));
      float axial = 1.-smoothstep(.08,.79,abs(wood.x-.051*gust));
      float joint = 1.-smoothstep(.06,.24,abs(abs(wood.x)-.681));
      outgoingLight *= 1.-.41*joint*(1.-smoothstep(.50,.81,p.y));
      outgoingLight += vec3(.94,.28,.049)*pulse*axial*(.058+.65*inward);
    }
  }
`;

const canvas = /* glsl */ `
  float thread = sin(158.*p.y+48.*p.x)*sin(143.*(p.x+p.z));
  outgoingLight *= (.55+.45*smoothstep(.0,.29,p.y))*
    (1.+.078*thread*(1.-smoothstep(.007,.023,aa)));
`;

const meadow = /* glsl */ `
  ${canvas}
  // Original opening, guy lines and the lantern below the ridge.
  float x = abs(p.x);
  float depth = smoothstep(-1.21,-.76,p.z)*(1.-smoothstep(.84,1.19,p.z));
  float shelter = 1.-smoothstep(.77,1.07,x+.56*max(0.,p.y-.36));
  outgoingLight *= 1.-.43*shelter*depth;
  if (abs(p.z+.75)<.03 && p.y<1.13) {
    float flap = max(x+.12*p.y-.236,p.y-1.094);
    outgoingLight *= 1.-.52*(1.-smoothstep(-.02,.066+aa,flap));
  }
  float lamp = length((p-vec3(0.,1.78,-1.36))*vec3(1.25,.91,1.26));
  float pool = max(0.,1.-lamp);
  outgoingLight += vec3(.47,.235,.047)*pool*pool;
  if (lamp<.17 && c.b>c.r) outgoingLight += vec3(.64,.40,.115);
`;

const floral = /* glsl */ `
  ${canvas}
  float radius = length(p.xz);
  float inset = 1.-smoothstep(.39,.84,radius);
  float collar = 1.-smoothstep(.0,.21+aa,abs(p.y-.997));
  outgoingLight *= (1.-.53*inset*(1.-smoothstep(.32,.86,p.y)))*(1.-.43*collar);
  if (c.r>.48 && c.g<.27) {
    float lift = smoothstep(.10,.51,p.y)*(1.-smoothstep(.71,1.02,p.y));
    outgoingLight += reflectedLight.indirectDiffuse*.84*lift;
  }
  float pendant = length(p-vec3(0.,1.45,-.3));
  float glow = 1.-smoothstep(.06,.39,pendant);
  outgoingLight += vec3(.26,.144,.038)*glow*glow;
`;

// All 14 planks terminate at z = ±.44, including the five darker ones.
// Both rows of uprights straddle ±.43 and are either .064 or .043 deep.
// The tag is constant on each triangle. It never depends on the albedo,
// viewing angle, world rotation or calibration of the span.
const gardenTag = /* glsl */ `
  float depthZ = abs(position.z);
  float halfDepth = abs(depthZ-.43);
  bool slat = abs(depthZ-.44)<.0003;
  bool post = min(abs(halfDepth-.032),abs(halfDepth-.0215))<.0003;
  vTimber = vec3(slat ? 1. : post ? 2. : 0.,length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
`;

const garden = /* glsl */ `
  // Map the grain across each timber in cell units. Deck boards run
  // along local Z, posts along Y, rails and lower braces along X.
  float across = p.x*14.+7.;
  float board = floor(across);
  float offset = fract(across)-.5;
  float along, width, seed;
  bool deck = vTimber.x>.5 && vTimber.x<1.5;
  bool upright = vTimber.x>1.5;
  if (deck) {
    along = p.z*vTimber.z;
    width = offset*vTimber.y/14.;
    seed = fract(board*.618+.27);
  } else if (upright) {
    along = p.y;
    width = dot(p.xz,vTimber.yz);
    seed = .36;
  } else {
    // Follow the actual rise of the two outer slopes on the handrail.
    float drop = max(0.,abs(p.x)-.28)*(1.544/.7975);
    along = p.x*vTimber.y;
    width = p.y+drop+p.z*vTimber.z;
    seed = .68;
  }
  float fibre = width*48.+seed*9.+.72*sin(along*4.+width*13.+seed*11.);
  float resolve = 1.-smoothstep(.015,.059,length(fwidth(p*vec3(vTimber.y,1.,vTimber.z))));
  outgoingLight *= 1.+resolve*(.114*sin(fibre)+.049*sin(fibre*1.62+seed));
  if (deck) {
    float lip = smoothstep(.392,.474,abs(offset));
    outgoingLight *= 1.+.22*resolve*lip;
  } else if (upright) {
    float foot = abs(across-7.)>6. ? 0. : .427;
    outgoingLight *= .61+.42*smoothstep(foot,foot+.15,p.y);
  }
`;

const programs = new Map([
  ['m:bridge-light-wood',garden],
  ['m:bridge-plank',crossing],
  ['m:decoration-wildwood-bonfire',bonfire],
  ['m:decoration-meadow-nap-tent',meadow],
  ['m:decoration-floradise-tent',floral],
]);

/** The caller owns the variant. Leave printed or unfamiliar materials
 * untouched. Only reflected and emitted light on existing faces changes. */
export function stockLight(
  key: string, source: THREE.Material | THREE.Material[], breeze: THREE.IUniform<THREE.Vector2>,
): THREE.Material | THREE.Material[] {
  const response = programs.get(key);
  if (!response || !(source instanceof THREE.MeshLambertMaterial) || !source.vertexColors || source.map) return source;
  const variant = source.clone();
  variant.userData.rigidCatalog = true;
  variant.onBeforeRender = source.onBeforeRender;
  variant.customProgramCacheKey = () => source.customProgramCacheKey()+'|stock-light:'+key;
  variant.onBeforeCompile = (shader,renderer) => {
    source.onBeforeCompile(shader,renderer);
    const varying = 'varying vec3 vStockLocal;\n';
    shader.vertexShader = varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvStockLocal = position;');
    if (response===garden) {
      const timber = 'varying vec3 vTimber;\n';
      shader.vertexShader = timber+shader.vertexShader.replace('vStockLocal = position;',
        'vStockLocal = position;\n{'+gardenTag+'}');
      shader.fragmentShader = timber+shader.fragmentShader;
    }
    if (response===bonfire) {
      shader.uniforms.uStockBreeze = breeze;
      shader.fragmentShader = 'uniform vec2 uStockBreeze;\n'+shader.fragmentShader;
    }
    shader.fragmentShader = varying+shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      {
        vec3 p = vStockLocal;
        vec3 c = diffuseColor.rgb;
        float aa = clamp(length(fwidth(p)),.002,.12);
        ${response}
      }
      #include <opaque_fragment>
    `);
  };
  if (response===crossing || response===garden) fitSpanFade(variant);
  return variant;
}
