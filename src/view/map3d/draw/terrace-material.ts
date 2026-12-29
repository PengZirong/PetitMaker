import { GROUND_SLAB_Y } from '../geometry/coords';

// Inside the HQ ground fragment, only for banks with a raised summit. All phases
// are in world coordinates, including where a wall turns across a bucket seam.
export const terraceFace = /* glsl */ `
  float along = p.x + p.z;
  float wallDetail = (1.-smoothstep(.066,.21,footprint)) * uLand.y;
  float hairs = (1.-smoothstep(.018,.062,footprint)) * uLand.y;
  float feather = clamp(.81*footprint,.017,.106);
  // An overhanging mat with a dark underside. The larger tufts persist
  // when individual tips would be smaller than a pixel.
  float tuft = meadowNoise(vec2(6.7*along+grain, 2.6*p.y));
  float fringe = meadowNoise(vec2(18.1*along+1.17*tuft, 3.3*p.y));
  float blade = (fringe-.5)*hairs;
  float roots = (tuft-.5)*wallDetail;
  float sod = .312 + .065*(landPatch-.5)*uLand.y + .066*roots + .093*blade;
  float edge = depth - sod;
  turf = max(top, (1.-smoothstep(-feather,feather,edge))*uLand.x);
  // Stagger the lit blades above the root seam. A slightly broader second
  // transition breaks the long straight highlight on the rounded shoulder.
  float fold = smoothstep(-.222,-.027,edge + .096*roots - .071*blade);
  // The wall receives less direct light than the top. Carry the lit
  // fringe partway down the face before exposing the shaded root mat.
  lawn *= 1. + (.63 - .79*fold + .32*roots + .29*blade)*(1.-top)*uLand.x;
  lawn += vec3(.116,.162,.016)*smoothstep(.018,.117,depth)*uLand.x
    * (1.-smoothstep(-.129,.017,edge - .13*blade));
  // Trace the lower edge independently. Only the bottom face of a
  // continuous cliff carries the landing height, not its internal tiers.
  float landing = vBank.y < 0. ? -vBank.y : ${GROUND_SLAB_Y};
  float base = p.y - landing;
  float tipsY = .113 + .062*(grain-.5)*wallDetail + .082*blade + .052*roots;
  foot = (1.-smoothstep(tipsY-feather,tipsY+feather,base))*uLand.x;
  // The toe faces sideways but belongs to the lower lawn. Fade to a warm
  // root colour at the tips rather than drawing a dark stripe along the base.
  vec3 toe = mix(vec3(.335,1.02,.073),vec3(.47,.911,.092),
    smoothstep(.023,.16,base-.073*blade));
  lawn = mix(lawn,toe*(1. + .24*roots + .21*blade),foot*(1.-top));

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
  earth = mix(vec3(1.48,.985,.318),vec3(1.81,1.334,.504),crest);
  earth *= 1. + (.268*(mineral-.5) + .118*(grain-.5))*wallDetail;
  earth += vec3(.69,.602,.364)*chalk*(.89+.47*(mineral-.5)*wallDetail) - vec3(.123,.147,.088)*clay;
  earth *= 1. - .195*(1.-smoothstep(.0,.098+feather,abs(edge)))*uLand.x;
  earth *= mix(.88,1.,smoothstep(.0,.19,base));
  // Sparse ochre and pale chips. One hash, no trigonometric functions,
  // and no high frequency contribution on distant or edge-on surfaces.
  vec2 face = vec2(along*4.74,p.y*6.52);
  face.x += floor(face.y)*.53;
  float seed = meadowHash(floor(face));
  vec2 chip = fract(face)-.5 + .396*(fract(seed*vec2(29.,67.))-.5);
  float stone = (1.-smoothstep(.055,.214+feather*1.6,length(chip))) *
    (1.-smoothstep(.032,.112,footprint))*uLand.y;
  earth += stone*(vec3(.59,.49,.31)*smoothstep(.78,.97,seed)
                  - vec3(.53,.411,.181)*(1.-smoothstep(.06,.26,seed)));
`;
