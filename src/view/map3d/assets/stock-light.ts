import { catalogPaint } from '../draw/catalog-paint';
import { daylightReturn } from '../lighting/daylight-return';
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
  float t = uStockBreeze.x*uStockBreeze.y + vHearthSeed*8.;
  float gust = sin(5.2*t);
  // Share the two beats of the contact glow. The five sticks have
  // different paints, each constant across the whole tapered cylinder.
  float pulse = .89+.08*gust+.067*sin(8.7*t);
  if (c.r>.8) {
    float phase = 16.*c.g;
    float height = 1.02+.214*gust+.27*sin(6.7*t+phase);
    float wave = .5+.5*sin(12.7*p.y+phase+3.2*p.z-10.1*t);
    float front = height-p.y+.105*(wave-.5);
    float lift = smoothstep(-.07-aa,.14+aa,front);
    float tongue = 1.-smoothstep(.012,.169+aa,abs(front-.084));
    float focus = 1.-smoothstep(.04,.59,length(p.xz));
    float edge = clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    // Incandescence climbs the inside of each piece. A narrow moving
    // hot front separates the cool tips from the pulsing lower bed.
    float heat = ((.24+.58*wave+.35*focus)*lift+.37*tongue)*(.65+.35*edge);
    outgoingLight *= (.66+.33*lift)*(.79+.21*edge);
    outgoingLight += pulse*heat*(1.13*c+vec3(.62,.49,.108)*heat);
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
      float axial = 1.-smoothstep(.08,.79,abs(wood.x-.136*gust));
      // Keep the centre gain near .91. The moving axial lobe gives
      // spatial variation while all six logs follow the ember pulse
      // instead of flaring out of phase on opposite ends of a log.
      float flicker = 2.6*pulse-1.4;
      float joint = 1.-smoothstep(.06,.24,abs(abs(wood.x)-.681));
      outgoingLight *= 1.-.41*joint*(1.-smoothstep(.50,.81,p.y));
      outgoingLight += vec3(.94,.28,.049)*pulse*axial*flicker*(.067+.65*inward);
    }
  }
`;

const canvas = /* glsl */ `
  // Filter the coarse weave at distance and only resolve the thread
  // direction when each pitch spans several screen pixels.
  outgoingLight *= .55+.45*smoothstep(.0,.29,p.y);
  if (aa<.021) {
    float warp = sin(4.3*p.z+2.8*p.x);
    float thread = sin(151.*p.y+47.*p.x+3.*warp)*sin(138.*(p.x+p.z)+2.*warp);
    outgoingLight *= 1.+.059*thread*(1.-smoothstep(.006,.021,aa));
  }
`;

const meadow = /* glsl */ `
  ${canvas}
  // Undo the scale from the original low-poly finial height to the
  // catalog height before measuring the lamp and doorway.
  p *= 2.09253/2.212;
  float x = abs(p.x);
  vec3 source = vec3(0.,1.692,-1.29);
  vec3 delta = p-source;
  float lamp = length(delta*vec3(1.32,.96,1.33));
  float pool = max(0.,1.-lamp);
  vec3 lantern = vec3(.47,.235,.047);
  outgoingLight += lantern*pool*pool;
  if (lamp<.17 && c.b>c.r) outgoingLight += vec3(.64,.40,.115);

  // The front consists of three separate flat pieces at z = -.700,
  // -.704 and -.708. Keep the dark trapezoid clear of the old double
  // occlusion and let its top catch the downward spill from the lamp.
  if (abs(p.z+.708)<.0015 && x<.223 && p.y<1.03) {
    float jamb = .22-.12*(p.y-.02)-x;
    float reveal = smoothstep(.0,.058+aa,min(jamb,1.02-p.y));
    float low = 1.-smoothstep(.07,.61,p.y);
    float spill = max(0.,1./(1.+1.36*dot(delta,delta))-.115);
    // An inward-facing strip just inside the trapezoid sees the lamp
    // and the ground. Deeper inside, only a small part of the sky is visible.
    float reach = max(.10,.22-.12*(p.y-.02));
    float inward = max(0.,jamb)/reach;
    float recess = smoothstep(.29,.91,inward)*smoothstep(.04,.41,p.y);
    float fold = 1.-smoothstep(.008,.039+aa,abs(jamb-.052));
    float fringe = reveal*(1.-.79*recess);
    outgoingLight *= (.52+.44*reveal)*(1.-.38*recess+.27*fold);
    outgoingLight += reflectedLight.indirectDiffuse*(.36+1.33*low+.77*fringe);
    outgoingLight += c*lantern*spill*(.86+2.08*fringe+.66*fold);
  } else {
    float depth = smoothstep(-1.15,-.72,p.z)*(1.-smoothstep(.8,1.13,p.z));
    float shelter = 1.-smoothstep(.73,1.01,x+.56*max(0.,p.y-.34));
    outgoingLight *= 1.-.34*shelter*depth;
    if (abs(p.z+.704)<.0015 && x<.621 && p.y<1.481) {
      float seam = max(x+.12*(p.y-.02)-.22,p.y-1.02);
      float gap = 1.-smoothstep(.0,.052+aa,seam);
      float radius = max(.01,.22-.12*(p.y-.02));
      float lap = abs(x-radius);
      float turned = 1.-smoothstep(.018,.11+aa,lap);
      float edgeLight = turned*(1.-gap)*(1.-smoothstep(.81,1.12,p.y));
      outgoingLight *= 1.-.43*gap+.24*edgeLight;
      outgoingLight += reflectedLight.indirectDiffuse*(.43-.33*gap+.51*edgeLight);
    } else if (c.r>.65 && c.r<.75 && c.b<.17) {
      // Only the outer fly. The four ties on each eave pull the cloth
      // taut, leaving a softer return halfway between adjacent ties.
      float tie = min(abs(abs(p.z)-1.12),abs(abs(p.z)-.383));
      float tension = 1.-smoothstep(.02,.34,tie);
      float hem = 1.-smoothstep(.36,.98,p.y);
      float ridge = smoothstep(1.45,2.04,p.y);
      float pull = 1.-smoothstep(.014,.126+aa,tie+.048*p.y);
      outgoingLight *= 1.+hem*(.32*tension-.22)+.14*ridge+.19*pull;
      outgoingLight += reflectedLight.indirectDiffuse*(.17+.26*pull)*hem;
      #if NUM_DIR_LIGHTS > 0
        float back = max(0.,-dot(normal,directionalLights[0].direction));
        outgoingLight += c*directionalLights[0].color*back*(.051+.035*ridge+.024*hem*tension);
      #endif
    }
  }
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
  // Raised timber sees the ground bounce. Keep the sunlit deck and
  // the narrow post shadows across its boards on their original curve.
  if (!deck) {${daylightReturn}}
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
  if (!response || !catalogPaint(source)) return source;
  const variant = source.clone();
  variant.userData.rigidCatalog = true;
  variant.onBeforeRender = source.onBeforeRender;
  variant.customProgramCacheKey = () => source.customProgramCacheKey()+'|stock-light:'+key;
  variant.onBeforeCompile = (shader,renderer) => {
    source.onBeforeCompile(shader,renderer);
    const varying = 'varying vec3 vStockLocal;\n';
    shader.vertexShader = varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvStockLocal = position;');
    if (response===crossing || response===garden) shader.fragmentShader = '#define HQ_RIGID_SUN\n'+shader.fragmentShader;
    if (response===garden) {
      const timber = 'varying vec3 vTimber;\n';
      shader.vertexShader = timber+shader.vertexShader.replace('vStockLocal = position;',
        'vStockLocal = position;\n{'+gardenTag+'}');
      shader.fragmentShader = timber+shader.fragmentShader;
    }
    if (response===bonfire) {
      shader.uniforms.uStockBreeze = breeze;
      // Keep the same world anchor as the projected contact pool, even
      // when an instanced batch is compacted after a deletion.
      const phase = 'varying float vHearthSeed;\n';
      shader.vertexShader = phase+shader.vertexShader.replace('vStockLocal = position;', /* glsl */ `
        vStockLocal = position;
        #ifdef USE_INSTANCING
          float seed = fract(dot(instanceMatrix[3].xz,vec2(.228,.541)));
          vHearthSeed = seed;
        #else
          vHearthSeed = fract(dot(modelMatrix[3].xz,vec2(.228,.541)));
        #endif
      `);
      shader.fragmentShader = phase+'uniform vec2 uStockBreeze;\n'+shader.fragmentShader;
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
