import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
type Mesh = NonNullable<ModelPart['mesh']>;
const block = (pos: Point, size: Point, color: string): ModelPart => ({shape:'box',pos,size,color});

// A vertical extrusion with clipped corners and an optional rolled roof.
// All glazing wraps the same pillars, including the rear window.
function coachwork(y: number, height: number, [w,d]: [number, number], color: string, crown = false): ModelPart {
  const mesh: Mesh = {vertices:[],triangles:[]};
  const {vertices,triangles} = mesh;
  function ring(h: number, inset: number) {
    const a = w/2-inset, b = d/2-inset, r = .18-inset*.48;
    const start = vertices.length;
    vertices.push([-a+r,h,b],[a-r,h,b],[a,h,b-r],[a,h,r-b],
      [a-r,h,-b],[r-a,h,-b],[-a,h,r-b],[-a,h,b-r]);
    if (!start) return;
    for (let i=0;i<8;i++) {
      const u = start+i, v = start+(i+1)%8;
      triangles.push([u-8,v-8,u],[v-8,v,u]);
    }
  }
  ring(0,0);
  ring(crown ? height*.43 : height,0);
  if (crown) ring(height,.128);
  for (let i=1;i<7;i++) {
    const top = vertices.length-8;
    triangles.push([top,top+i,top+i+1],[0,i+1,i]);
  }
  return {shape:'mesh',mesh,pos:[2.9,y,-2.5],size:[1,1,1],color};
}

// CC0 Old Tyre and Rusted Wheel Rim 02. The face is turned about local X.
// Hide the inner shoulder in the chassis, retain the outer bead and cap.
// Calibrate vertically so both axles touch the .8-high boards, not the slab.
function wheel(side: number, z: number): ModelPart[] {
  const rubber: Mesh = {vertices:[],triangles:[]}, steel: Mesh = {vertices:[],triangles:[]};
  const radius = .473, height = radius*4.25/3.6;
  const pos: Point = [2.9+side*1.444,.8+height,z];
  const size: Point = [radius,height,radius];
  for (let j=0;j<12;j++) {
    const a = j*Math.PI/6, y = Math.cos(a), t = side*Math.sin(a);
    const i = j*4, n = ((j+1)%12)*4;
    for (const [offset,r] of [[-82.2,300],[19.8,300],[74.4,273.4],[79.1,169.1]] as const) {
      rubber.vertices.push([side*offset/300,y*r/300,t*r/300]);
    }
    for (let k=0;k<3;k++) rubber.triangles.push([i+k,n+k,i+k+1],[n+k,n+k+1,i+k+1]);
    steel.vertices.push(rubber.vertices[i+3]!);
    steel.triangles.push([12,j,n/4]);
  }
  steel.vertices.push([side*.314,0,0]);
  return [{shape:'mesh',pos,size,mesh:rubber,color:'#383133'},
    {shape:'mesh',pos,size,mesh:steel,color:'#e4d4ac'}];
}

export function stationBus(parts: ModelPart[]): void {
  parts.push(coachwork(1.192,1.159,[2.94,6],'#f4bb26'),
    coachwork(2.342,1.27,[2.692,5.437],'#ffedbf'),
    coachwork(2.506,.94,[2.732,5.47],'#285568'),
    coachwork(3.596,.204,[2.875,5.714],'#fff3d3',true),
    block([2.9,1.163,.537],[2.987,.158,.128],'#48434a'),
    block([2.9,1.487,.52],[1.38,.405,.066],'#413537'));
  for (const side of [-1,1]) {
    parts.push(block([2.9+side*1.069,1.533,.542],[.39,.284,.113],'#fff3be'),
      block([2.9+side*1.477,3.473,-.009],[.325,.066,.082],'#564336'),
      block([2.9+side*1.621,3.098,-.009],[.178,.381,.147],'#22515b'),
      ...wheel(side,-.4),...wheel(side,-4.6));
  }
  for (const y of [1.562,1.68,1.80]) parts.push(block([2.9,y,.557],[1.295,.035,.028],'#b9bbbb'));
}

// Keep the extra glass and enamel calculations out of all other materials.
// Reconstruct the authored bus axes after the vertical station calibration.
export const coachFinish = /* glsl */ `
  vec3 coach = vec3(vLocalPart.x-2.9, vLocalPart.y*(4.25/3.6)-.45, vLocalPart.z+2.5);
  vec2 face = abs(coach.xz);
  float dy = clamp(fwidth(coach.y),.009,.092);
  if (face.x<1.83 && face.y<3.17 && coach.y>.81) {
    if (c.b>c.g && c.g>c.r*2. && coach.y>2.49 && face.x<1.4) {
      // Four windows per side, a two-part windscreen and a pale reveal
      // under the roof. Reflect a diagonal strip of sky while orbiting.
      float pane = vFacing.x>.85 ? coach.z/1.28 : coach.x/1.19;
      float edge = abs(fract(pane+.5)-.5);
      float width = clamp(fwidth(pane),.007,.083);
      float border = min(min(edge,2.-abs(pane)),min(coach.y-2.506,3.446-coach.y));
      float post = vFacing.x>.2 && vFacing.z>.2 ? 1. : 1.-smoothstep(.014,.043+width,border);
      float rubber = 1.-smoothstep(.048,.082+width,border);
      float sky = smoothstep(2.6,3.34,coach.y);
      float streak = abs(fract(pane*.54+.51*coach.y+.22*normalize(vViewPosition).x)-.5);
      float stripe = 1.-smoothstep(.022,.079+width,streak);
      vec3 reflection = vec3(.081,.28,.391)*sky + vec3(.193,.282,.32)*stripe;
      vec3 paneLight = outgoingLight*.4+vec3(.013,.028,.045)+reflection*(1.-.86*rubber);
      if (coach.z>2.72) {
        // Rest a wiper on each half of the windscreen. Fade the rubber
        // blades into the sill before they become subpixel black lines.
        float course = coach.y - 2.624 - .178*face.x;
        float blade = abs(course)+max(0.,abs(face.x-.594)-.37);
        float clear = 1.-smoothstep(.037,.079,width);
        paneLight *= 1.-.82*clear*(1.-smoothstep(.012,.023+width,blade));
      }
      outgoingLight = mix(paneLight,vec3(.89,.75,.50)*(.69+.31*sky),post);
    } else if (c.r>.78 && c.b<.04) {
      // The ochre body has a teal rub rail and an ivory waist stripe.
      float belt = 1.-smoothstep(.061,.084+dy,abs(coach.y-2.119));
      float band = 1.-smoothstep(.026,.044+dy,abs(coach.y-1.972));
      float skirt = smoothstep(1.211,1.51,coach.y);
      float hatch = min(abs(coach.z-1.25),abs(coach.z-.08));
      float seam = 1.-smoothstep(.012,.023+dy,hatch);
      outgoingLight *= mix(vec3(.59,.39,.30),vec3(1.06,.94,.89),skirt);
      outgoingLight = mix(outgoingLight,vec3(.028,.186,.182),band);
      outgoingLight = mix(outgoingLight,vec3(.97,.828,.49),belt);
      // Enamel turns down towards the wheel arch. The boarding door
      // has a recessed pull on the aisle side.
      if (face.x>1.455) {
        float radius = length(vec2((coach.y-1.358)*.847,face.y-2.1));
        outgoingLight *= .52+.48*smoothstep(.466,.536+dy,radius);
        if (coach.x<0.) {
          float grip = abs(coach.y-1.785)+max(0.,abs(coach.z-.339)-.092);
          outgoingLight *= 1.-.55*seam;
          outgoingLight = mix(outgoingLight,vec3(.087,.074,.059),
            1.-smoothstep(.02,.042+dy,grip));
        }
      }
    } else if (coach.z>3.02 && coach.y>1.51 && coach.y<1.83 && face.x>.8) {
      // A dark recessed gasket between the rolled chrome and bulb.
      vec2 lens = (vec2(face.x,coach.y)-vec2(1.069,1.675))*vec2(5.47,6.38);
      float lamp = length(lens);
      vec3 chrome = mix(vec3(.14,.119,.079),vec3(.96,.891,.705),smoothstep(-.44,.78,lens.y));
      float spread = min(.38,dy*5.1);
      vec3 bulb = vec3(1.34,1.03,.49)*(1.-.52*lamp*lamp);
      bulb += vec3(.51,.54,.61)*(1.-smoothstep(.038,.19+spread,length(lens-vec2(-.21,.31))));
      vec3 gasket = mix(vec3(.047,.042,.036),chrome,smoothstep(.79-spread,.85+spread,lamp));
      outgoingLight = mix(bulb,gasket,smoothstep(.59-spread,.68+spread,lamp));
    } else if (face.x>1.54 && coach.y<1.78 && c.r>.6) {
      float hub = length(vec2((coach.y-1.358)*.847,abs(coach.z)-2.1));
      outgoingLight *= .47+.85*smoothstep(.124,.181+dy,hub);
      outgoingLight *= 1.-.45*smoothstep(.207,.26,hub);
      outgoingLight += vec3(.51,.42,.29)*(1.-smoothstep(.06,.093+dy,hub));
    }
  }
  // Anchor the parked chassis to the boards, including the shadow
  // immediately below the tyres when directional shadows are disabled.
  if (face.x<2. && face.y<3.47 && abs(coach.y-.8)<.004) {
    vec2 base = max(face-vec2(1.21,2.72),vec2(0.));
    float tread = length((face-vec2(1.444,2.1))*vec2(1.33,1.));
    outgoingLight *= (.68+.32*smoothstep(.0,.57,length(base)))
                    *(.39+.61*smoothstep(.054,.37,tread));
  }
  // The last tread has a bronze wear strip with a narrow rolled edge.
  // Fade in sand caught on the toe without projecting past the station.
  if (vLocalPart.z>8.45 && abs(vLocalPart.x)<2.) {
    float z = vLocalPart.z;
    float side = abs(vLocalPart.x);
    float edge = max(0.,side-1.45);
    float grit = detail.g*.093+detail.r*.041;
    float sand = smoothstep(9.925,10.02,z+grit+.18*edge);
    outgoingLight *= 1.-.42*smoothstep(9.61,9.945,z);
    if (side<1.47 && z>9.78 && c.r<.21 && c.r>c.g) {
      float lip = smoothstep(.033,.079,abs(z-9.888));
      outgoingLight = mix(vec3(.096,.067,.048),vec3(.539,.37,.219),lip);
    }
    outgoingLight = mix(outgoingLight,vec3(.63,.44,.23),.87*sand);
  }
`;
