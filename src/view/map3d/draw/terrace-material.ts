import { GROUND_SLAB_Y } from '../geometry/coords';

// Inside the HQ ground fragment, only for banks with a raised summit. All phases
// are in world coordinates, including where a wall turns across a bucket seam.
export const terraceFace = /* glsl */ `
  // A second oblique projection breaks the constant x+z phase of
  // diagonal ledges. Both fields are continuous around a corner.
  float along = p.x + p.z;
  float across = p.x - p.z;
  float wallDetail = (1.-smoothstep(.066,.21,footprint)) * uLand.y;
  float hairs = (1.-smoothstep(.014,.048,footprint)) * uLand.y;
  float feather = clamp(.71*footprint,.012,.106);
  // An overhanging mat with a dark underside. The larger tufts persist
  // when individual tips would be smaller than a pixel.
  float tuft = meadowNoise(vec2(6.7*along+grain, 2.6*p.y+4.3*across));
  // Lean the two rows in opposite growth directions. Warp their spacing
  // separately and hide tips in sparse patches of the existing lawn noise.
  float stem = 14.8*along + 1.38*tuft + .97*grain - 3.13*p.y;
  float fringe = meadowNoise(vec2(stem, 3.3*p.y));
  vec2 phase = fract(vec2(stem,13.9*along + 1.36*grain + .87*tuft - 2.71*p.y))-.5;
  vec2 canopy = smoothstep(.23,.79,vec2(fleck,fringe));
  vec2 scallop = (max(vec2(.0),1.-7.*phase*phase)-.5)*canopy*hairs;
  float blade = (fringe-.5)*hairs;
  float roots = (tuft-.5)*wallDetail;
  // Keep the grass on the rounded shoulder, but leave the face of
  // the cut exposed. A long tooth at the crest used to coincide
  // with an equally tall tip at the foot because both used roots.
  // Bound the relief above the roll even when every phase lines up.
  float sod = .258 + .034*(landPatch-.5)*uLand.y + .041*roots + .036*blade + .029*scallop.x;
  float edge = depth - sod;
  turf = max(top, (1.-smoothstep(-feather,feather,edge))*uLand.x);
  // Two staggered rows of tips above the dark mat. Match the flat lawn
  // at the crest, where the rolled surface still receives overhead light.
  float fold = smoothstep(-.136-.5*feather,-.086+.5*feather,edge + .081*roots - .064*blade + .067*scallop.y);
  float fringeLight = 1.-smoothstep(-.075-.5*feather,-.03+.5*feather,edge + .062*scallop.x - .061*roots);
  float shoulder = smoothstep(.03,.196,depth)*uLand.x;
  lawn *= 1. + shoulder*(.59-.59*fold+.21*roots+.27*blade);
  // Diffuse return under the overhang is strongest at the fringe.
  lawn += .22*shoulder*(.42+.58*fold);
  lawn += .17*fringeLight*shoulder;
  #if NUM_DIR_LIGHTS == 1
    if (uSceneStyle.x > .5 && uSceneStyle.y < .5 && directionalLights[0].color.g > 2.20) {
      // Below the roll, projecting clumps still catch skylight between
      // sheltered roots. The existing turf mask cuts this off at the soil.
      float skirtLight = shoulder*fold*wallDetail;
      lawn += skirtLight*(.13 + .26*roots + .17*blade + .14*scallop.y);
    }
  #endif
  // The bottom edge is a continuation of the landing grass. Follow its
  // own height through bends and leave internal tiers of tall walls bare.
  float landing = vBank.y < 0. ? -vBank.y : ${GROUND_SLAB_Y};
  float base = p.y - landing;
  // Low grass clusters interrupt the foot rather than following
  // the upper fringe. A few isolated tips stand above them.
  float sprig = smoothstep(.61,.88,fringe+.27*roots) * hairs;
  // Run a low bed along the landing. Small grass tips live in the
  // gaps between the clumps above. Keep the lower edge attached.
  float tipsY = .034 + .021*(grain-.5)*wallDetail + .014*(fleck-.5)*hairs
               - .018*roots + .013*scallop.y + .048*sprig;
  float softTip = feather + .009*sprig;
  foot = (1.-smoothstep(tipsY-softTip,tipsY+softTip,base))*uLand.x;
  float fresh = 1.-smoothstep(.004,.115,base + .043*scallop.x-.07*roots);
  float toe = mix(1.16,1.82,fresh);
  // The final earth-to-grass mix applies coverage. Keep that feather
  // out of the irradiance or it darkens the tips a second time.
  if (foot > 0.) lawn = toe*(1. + .11*roots + .18*blade);

  // Broad pale sediment with a soft umber underside, broken by
  // small clay pockets. Vary the band on each tier of a tall face.
  float mineral = meadowNoise(vec2(1.1*along+landPatch,2.45*p.y));
  float offset = (.098*(landPatch-.5)+.042*(mineral-.5)+.018*(grain-.5))*wallDetail;
  float seam = fract(depth+offset+.08*(mineral-.5)*wallDetail) - .524;
  // Fine chalk grains disappear together where warm clay cuts through.
  float vein = smoothstep(.345,.63, .57*mineral + .43*grain);
  float chalk = (1.-smoothstep(.004,.028 + .017*vein + .67*feather,abs(seam))) *
    (.52+.48*vein) * (1.-smoothstep(.05,.19,footprint));
  float clay = 1.-smoothstep(.038,.106+feather,abs(seam-.077));
  float crest = smoothstep(-.021,.087,edge);
  // Reuse the broad patch, the oblique root field and the fine grain.
  // A lit seam sits just above a sheltered groove. Suppress both once
  // the footprint covers their separation to avoid distant striping.
  earth = mix(.88,1.08,crest);
  float relief = .24*(mineral-.5) + .143*(grain-.5) + .112*(landPatch-.5);
  earth *= 1. + relief*wallDetail + .092*roots;
  earth += .26*chalk - .119*clay*wallDetail;
  earth *= 1. - .09*(1.-smoothstep(.0,.098+feather,abs(edge)))*uLand.x;
  float clearance = smoothstep(.0,.27,base);
  earth *= mix(.93,1.,clearance);

  // A wall facing the open sky catches a broad return on projecting
  // ledges, less under the mat and in the recess above the landing.
  // Use the same filtered relief as the wall. Do not move its strata
  // or introduce another shelf at an internal tier boundary.
  if (base > 0.) {
    // A projecting tuft shelters a larger patch of wall than its own
    // footprint. Keep the broad variation when the tips are subpixel.
    float opening = smoothstep(.0,.30,edge-.14*roots-.18*(landPatch-.5));
    cutExposure = .56 + .24*opening + .20*clearance + .10*chalk*vein
                + (.45*relief - .24*clay)*wallDetail;
    // The fringe and foot already shape the diffuse return above.
    // Allow only a shallow extra falloff where the wall is recessed.
    cutExposure *= .90 + .10*opening*clearance;
  }
  // Sparse areas of rough and smooth relief. One hash, no trigonometric functions,
  // and no high frequency contribution on distant or edge-on surfaces.
  if (footprint < .112) {
    vec2 face = vec2(along*4.74,p.y*6.52);
    face.x += floor(face.y)*.53;
    float seed = meadowHash(floor(face));
    vec2 chip = fract(face)-.5 + .396*(fract(seed*vec2(29.,67.))-.5);
    float stone = (1.-smoothstep(.055,.214+feather*1.6,length(chip))) *
      (1.-smoothstep(.032,.112,footprint))*uLand.y;
    earth += stone*(.29*smoothstep(.67,.87,seed)
                    - .28*(1.-smoothstep(.113,.32,seed)));
  }
`;
