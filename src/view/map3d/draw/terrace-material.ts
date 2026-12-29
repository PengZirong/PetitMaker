import { GROUND_SLAB_Y } from '../geometry/coords';

// Inside the HQ ground fragment, only for banks with a raised summit. All phases
// are in world coordinates, including where a wall turns across a bucket seam.
export const terraceFace = /* glsl */ `
  float along = p.x + p.z;
  float wallDetail = (1.-smoothstep(.066,.21,footprint)) * uLand.y;
  float hairs = (1.-smoothstep(.025,.094,footprint)) * uLand.y;
  float feather = clamp(.63*footprint,.015,.089);
  // An overhanging mat with a dark underside. The larger tufts persist
  // when individual tips would be smaller than a pixel.
  float tuft = meadowNoise(vec2(6.7*along+grain, 2.6*p.y));
  float fringe = meadowNoise(vec2(18.1*along+1.17*tuft, 3.3*p.y));
  float sod = .306 + (.084*(landPatch-.5)+.087*(tuft-.5))*wallDetail
                  + .098*(fringe-.5)*hairs;
  float edge = depth - sod;
  turf = max(top, (1.-smoothstep(-feather,feather,edge))*uLand.x);
  float fold = smoothstep(-.177,-.035,edge);
  // The wall receives less direct light than the top. Carry the lit
  // fringe partway down the face before exposing the shaded root mat.
  lawn *= 1. + (.72 - .91*fold + .25*(tuft-.5)*wallDetail)*(1.-top)*uLand.x;
  // Trace the lower edge independently. Only the bottom face of a
  // continuous cliff carries the landing height, not its internal tiers.
  float landing = vBank.y < 0. ? -vBank.y : ${GROUND_SLAB_Y};
  float base = p.y - landing;
  float tipsY = .132 + .105*(grain-.5)*wallDetail + .096*(fringe-.5)*hairs;
  foot = (1.-smoothstep(tipsY-feather,tipsY+feather,base))*uLand.x;
  lawn = mix(lawn,vec3(.221,.697,.044)*(1. + (grain-.5)*.46*wallDetail),foot*(1.-top));

  // Broad pale sediment with a soft umber underside, broken by
  // small clay pockets. Vary the band on each tier of a tall face.
  float mineral = meadowNoise(vec2(1.1*along+landPatch,2.45*p.y));
  float offset = (.164*(landPatch-.5)+.085*(mineral-.5)+.018*(grain-.5))*wallDetail;
  float seam = fract(depth+offset) - .548;
  // Fine chalk grains disappear together where warm clay cuts through.
  float vein = smoothstep(.23,.65, .67*mineral + .33*grain);
  float chalk = (1.-smoothstep(.012,.046 + .043*vein + feather,abs(seam))) * (.31+.69*vein);
  float clay = 1.-smoothstep(.048,.106+feather,abs(seam-.095));
  float crest = smoothstep(-.032,.131,edge);
  earth = mix(vec3(1.37,.853,.279),vec3(1.76,1.267,.49),crest);
  earth *= 1. + (.33*(mineral-.5) + .142*(grain-.5))*wallDetail;
  earth += vec3(.69,.602,.364)*chalk*(.97+.42*(mineral-.5)*wallDetail) - vec3(.123,.147,.088)*clay;
  earth *= 1. - .26*(1.-smoothstep(.0,.098+feather,abs(edge)))*uLand.x;
  earth *= mix(.79,1.,smoothstep(.0,.19,base));
  // Sparse ochre and pale chips. One hash, no trigonometric functions,
  // and no high frequency contribution on distant or edge-on surfaces.
  vec2 face = vec2(along*4.74,p.y*6.52);
  face.x += floor(face.y)*.53;
  float seed = meadowHash(floor(face));
  vec2 chip = fract(face)-.5 + .396*(fract(seed*vec2(29.,67.))-.5);
  float stone = (1.-smoothstep(.083,.237,length(chip))) * wallDetail;
  earth += stone*(vec3(.59,.49,.31)*smoothstep(.78,.97,seed)
                  - vec3(.53,.411,.181)*(1.-smoothstep(.06,.26,seed)));
`;
