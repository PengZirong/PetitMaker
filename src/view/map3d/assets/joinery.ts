import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
const box = (pos: Point, size: Point, color: string): ModelPart => ({ shape: 'box', pos, size, color });

/** A scallop with a raised overlapping lip. The side faces form the dark reveals between rows.
 * Follow each authored roof patch's local basis so that dormers and chimneys retain their gaps. */
function tile(left: number, right: number, upper: boolean): ModelPart['mesh'] {
  const edge = [[0,0],[1,0],[1,.69],[.92,.89],[.68,.99],[.32,.99],[.08,.89],[0,.69]] as const;
  const vertices: Point[] = [], triangles: Point[] = [];
  const n = edge.length;
  // Each pair shares a backing roof. Omit buried bottoms and back edges
  // so two short courses use fewer triangles than one old closed tile.
  for (const top of [true,false]) for (const [x,y] of edge) {
    const slope = upper ? .49*y : .348+.569*y;
    const thick = upper ? .183 + .299*y : .086 + .396*y;
    vertices.push([left + (right-left)*x, slope, top ? thick : -.194+.12*y]);
  }
  for (let i=1; i<n; i++) {
    const j = (i+1)%n;
    triangles.push([i,i+n,j],[j,i+n,j+n]);
    if (j) triangles.push([0,i,j]);
  }
  return { vertices, triangles };
}

export const PORCH_HEIGHT = .145;
export const DOOR_STEP_HEIGHT = .224;
const JOINT_LEVEL = .78;

type PavingProfile = 'bed' | 'inner' | 'outer' | 'left' | 'right';

// Front stones and mortar share two quarter circles. The five inner
// stones only need a bevel and top, as the bed hides the entire riser.
function pavingMesh(width: number, depth: number, profile: PavingProfile): ModelPart['mesh'] {
  const vertices: Point[] = [], triangles: Point[] = [];
  const bed = profile === 'bed';
  const radius = bed ? .314 : .326;
  const levels = bed ? [0,1] : profile === 'inner' ? [JOINT_LEVEL,1] : [0,JOINT_LEVEL,1];
  for (const y of levels) {
    const inset = !bed && y === 1 ? .03 : 0;
    const a = .5-inset/width, b = .5-inset/depth;
    const corner = (side: number) => {
      for (let j = 0; j <= 4; j++) {
        const angle = Math.PI * (side < 0 ? j : 4-j) / 8;
        const x = radius - (radius-inset)*Math.sin(angle);
        const z = radius - (radius-inset)*Math.cos(angle);
        vertices.push([side*(.5-x/width),y,z/depth-.5]);
      }
    };
    if (bed || profile === 'left') corner(-1);
    else vertices.push([-a,y,-b]);
    vertices.push([-a,y,b],[a,y,b]);
    if (bed || profile === 'right') corner(1);
    else vertices.push([a,y,-b]);
  }
  // The bed fills the joints, so no downward faces are visible.
  const n = vertices.length / levels.length;
  const top = vertices.length-n;
  for (let j = 0; j < top; j++) {
    const k = j%n === n-1 ? j-n+1 : j+1;
    triangles.push([j,k,k+n],[j,k+n,j+n]);
  }
  for (let j = 1; j < n-1; j++) triangles.push([top,top+j,top+j+1]);
  return {vertices,triangles};
}

// Keep the porch's running bond and the full straight landing in the
// middle. Only the two exposed front corners turn back towards the walls.
function porchCourse(slab: ModelPart): ModelPart[] {
  const [w,,d] = slab.size;
  const [x,y,z] = slab.pos;
  const row = Math.round((-z - 1.185) / .495);
  const colors = ['#cbb096','#bda084','#c3a389','#d0b19a','#bfa38f'];
  const parts: ModelPart[] = [];
  if (row === 1) {
    const width = w-.036, depth = 3*d+.02-.024;
    parts.push({shape:'mesh', pos:[x,y,z], size:[width,PORCH_HEIGHT*JOINT_LEVEL,depth], color:'#765945',
      mesh:pavingMesh(width,depth,'bed')});
  }
  const pitch = w / 6;
  for (let i = 0; i < 6 + row % 2; i++) {
    const start = (i - .5 * (row % 2)) * pitch;
    const left = Math.max(0,start), right = Math.min(w,start+pitch);
    const width = right-left-.012;
    const profile = row === 2 && i === 0 ? 'left' : row === 2 && i === 5 ? 'right'
      : row === 1 && i > 0 && i < 6 ? 'inner' : 'outer';
    parts.push({shape:'mesh', pos:[x+(left+right-w)*.5,y,z], size:[width,PORCH_HEIGHT,d],
      color:colors[(i*3+row*2+Math.floor(i/4))%colors.length]!,
      mesh:pavingMesh(width,d,profile)});
  }
  return parts;
}

export function cottageRoof(parts: ModelPart[]): ModelPart[] {
  const palette = ['#498e7e', '#67ac94', '#5b9f8c', '#53977c', '#6cb09a'];
  const courses = [true,false].map(upper => {
    const joint = upper ? -.044 : .044;
    return {
      narrow: [tile(-.39,.39,upper)],
      broad: [tile(-.385,joint-.009,upper),tile(joint+.009,.385,upper)],
    };
  });
  return parts.flatMap((p,i): ModelPart[] => {
    if (p.shape === 'box' && p.size[0] === 4.42 && p.size[1] === .07 && p.size[2] === .485) return porchCourse(p);
    if (p.shape === 'box' && p.pos[2] === -1.16 && p.size[0] === 1.46 && p.size[1] === .14) {
      return [{...p, size:[p.size[0],DOOR_STEP_HEIGHT,p.size[2]]}];
    }
    // Broader rolled cap. A shallow crown clears the first course while
    // retaining the catalog height, including its end faces.
    if (p.shape === 'box' && p.rotZ === 45 && p.pos[1] > 3.4) {
      const profile = [[-.5,.16],[-.5,.45],[-.28,.91],[0,1],[.28,.91],[.5,.45],[.5,.16],[0,0]];
      const vertices: Point[] = [], triangles: Point[] = [];
      for (const z of [-.5,.5]) for (const [x,y] of profile) vertices.push([x!,y!,z]);
      for (let j=0;j<8;j++) {
        const k = (j+1)%8;
        triangles.push([j,j+8,k],[k,j+8,k+8]);
        if (j>0 && k) triangles.push([0,j,k],[8,k+8,j+8]);
      }
      return [{shape:'mesh', color:p.color, pos:[0,3.391,p.pos[2]],
        size:[.501,.300,p.size[2]], mesh:{vertices,triangles}}];
    }
    if (p.shape !== 'petal') return [p];
    // Main roof anchors advance .4403 across and .4645 down per
    // pair. Align both faces with that pitch and lift along its normal
    // so the next course never slices through the overlap above it.
    const main = Math.abs(p.rotY ?? 0) === 90;
    const pitch = Math.atan2(.4403,.4645);
    const pos: Point = main ? [p.pos[0] + Math.sign(p.pos[0])*.062*Math.cos(pitch),
      p.pos[1] + .062*Math.sin(pitch), p.pos[2]] : p.pos;
    return courses.flatMap(({narrow,broad},row) => (p.size[0] < .6 ? narrow : broad).map((mesh,j) => ({
      ...p, pos, rotX: main ? -pitch*180/Math.PI : p.rotX, shape: 'mesh' as const, mesh, color: palette[(i*3+j+2*row+Math.floor(i/4))%palette.length]!,
    })));
  });
}

export function cottageTrim(parts: ModelPart[]): void {
  // Edge mouldings and short sill returns carry the same warm band
  // along the lower wing walls as on the front pillars.
  for (const side of [-1, 1]) {
    parts.push(box([side * 2.394, .932, .5], [.095, .055, 2.815], '#956844'),
      box([side * 2.398, .383, .5], [.098, .058, 2.915], '#cfac84'));
    for (let i = 0; i < 7; i++) {
      parts.push(box([side * 2.432, .051, -.741 + i * .415], [.048, .32, .401],
        i % 2 ? '#b38c73' : '#c19c7d'));
    }
    // Face trim on the recessed door casing and a small capital return.
    parts.push(box([side*.661,.155,-.974], [.046,1.523,.077], '#8a573c'),
      box([side*.669,.163,-1.012], [.023,1.506,.022], '#d6a575'),
      box([side*.931,1.994,-1.109],[.441,.043,.401],'#deb480'));
  }
  // Brass hanger and the lip of the lamp, tucked below the porch.
  parts.push(box([0,3.039,-1.485],[.114,.049,.106],'#b49357'),
    box([0,2.916,-1.485],[.393,.024,.345],'#85532b'),
    box([0,2.586,-1.485],[.148,.044,.14],'#825136'));
  // Inset boards and latch plate. The engraved plaque uses a raised border, no text or signage.
  for (const x of [-.52, -.32, -.12, .12, .32, .52]) {
    parts.push(box([x, .16, -.956], [.013, .7, .012], '#73412d'));
  }
  parts.push(box([0, .30, -.957], [.71, .36, .023], '#70442e'),
    box([0, .335, -.977], [.63, .286, .023], '#eab974'),
    box([0, .373, -.99], [.547, .21, .012], '#b97042'),
    box([0, .883, -.99], [.84, .061, .085], '#fff1cc'));
  for (const s of [-1, 1]) {
    parts.push(box([s * .94, .31, -1.204], [.091, 1.55, .037], '#fce9c8'),
      box([s * .935, .252, -1.05], [.404, .055, .418], '#a5784b'),
      box([s * .935, 1.875, -1.05], [.364, .058, .369], '#ac7e57'));
    // Short balustrades close the gap from each column to the wing.
    // The lower and upper rails turn back to meet the siding.
    for (const y of [.239,.743]) {
      parts.push(box([s*1.307,y,-1.146],[.473,.068,.109],'#f6dbab'),
        box([s*1.508,y,-1.02],[.082,.068,.213],'#d2af84'));
    }
    for (const x of [1.228,1.368,1.508]) {
      parts.push(box([s*x,.305,-1.146],[.054,.442,.066],'#f6dfb6'));
    }
    // Warm horizontal siding under the two dormers and a dressed foundation course.
    for (let i = 0; i < 4; i++) {
      parts.push(box([s * 1.744, .408 + i * .14, -.891], [1.194, .124, .075],
        i % 2 ? '#e7c194' : '#e1b98d'));
    }
    for (let i = 0; i < 4; i++) {
      parts.push(box([s * (1.327 + i * .313), .072, -.972], [.302, .298, .085],
        i % 2 ? '#ae886f' : '#c19c7d'));
    }
    for (const side of [-1, 1]) {
      parts.push(box([s * 1.985 + side * .317, 1.365, -1.224], [.061, .45, .063], '#fff1cc'),
        box([s * .141, 2.673, -1.485 + side * .126], [.033, .26, .032], '#695238'));
    }
  }
  // Recessed fascia, pale return and short corbels under each eave.
  // Stay within the two original roof lips and porch footprint.
  for (const side of [-1,1]) {
    parts.push(box([side*1.548,1.865,.5],[.109,.057,3.915],'#173e3a'),
      box([side*1.571,1.833,.5],[.127,.034,3.929],'#edcc99'));
    for (let j=0;j<8;j++) {
      const z = -1.335+j*.512;
      parts.push(box([side*1.501,1.727,z],[.18,.11,.085],'#835331'),
        box([side*1.53,1.795,z],[.202,.047,.115],'#eab973'));
    }
    const x = side*.94;
    parts.push(box([x,1.791,-1.121],[.35,.066,.306],'#744425'),
      box([x,1.727,-1.134],[.295,.062,.275],'#ffd997'),
      box([x,.36,-1.112],[.342,.059,.319],'#e8bc7c'));
  }
  // A shallow drip moulding catches light below the glass. Use the same
  // opening as the original door so neither the pane nor handle is covered.
  parts.push(box([0, DOOR_STEP_HEIGHT-.006, -1.376], [1.436, .028, .078], '#ddbe97'),
    box([.48, .785, -.98], [.099, .45, .031], '#895631'),
    box([.48, .826, -1.002], [.058, .373, .038], '#f1bb59'),
    box([.392, 1.065, -1.027], [.27, .053, .074], '#ffc96b'));
  for (const side of [-1, 1]) {
    // The side bays have the same projecting drip edge as the front.
    // A dark return separates the cream sash from the wood under the sill.
    parts.push(box([side * 2.52, .908, .5], [.132, .046, 1.153], '#765134'),
      box([side * 2.526, 1.083, .5], [.143, .033, 1.221], '#ffe7ba'));
    for (const offset of [-.383,.383]) {
      parts.push(box([side * 2.493, 1.127, .5 + offset], [.048,.647,.044], '#fff1cc'),
        box([side * 2.493,.799,.5+offset],[.136,.134,.118],'#996642'));
    }
    const x = side * 1.985;
    parts.push(box([x, 1.375, -1.26], [.775, .035, .153], '#ffe0aa'),
      box([x, 1.292, -1.226], [.684, .027, .133], '#633e2c'));
  }
  // Staggered courses around the chimney, with a darker flashing under the cap.
  parts.push(box([1.62, 2.737, .5], [.776, .059, 1.04], '#59443b'),
    box([1.62, 2.793, .5], [.724, .036, .986], '#987153'),
    box([1.62, 3.203, .5], [.737, .07, 1.014], '#745545'),
    box([1.62, 3.257, .5], [.786, .036, 1.043], '#cca17a'));
  for (let row = 0; row < 3; row++) {
    const y = 2.752 + row * .15;
    for (const sign of [-1, 1]) {
      const tint = (row + sign) % 2 ? '#ba8567' : '#cb9974';
      parts.push(box([1.62 + sign * .167, y, .026], [.323, .139, .036], tint),
        box([1.62 + sign * .332, y, .49], [.031, .139, .943], tint));
      const z = .47 + (row % 2 ? .15 : -.15);
      parts.push(box([1.62 + sign * .349, y, z], [.007, .139, .02], '#936e58'));
    }
  }
  // The front paving ends at -2.4175. A shallow nosing sits below the porch
  // and within the villa's five-cell plot, even when there is no path in front.
  for (let i = -2; i <= 2; i++) {
    parts.push(box([i * .588, .004, -2.441], [.581, .045, .112], i % 2 ? '#ba987b' : '#c5a88e'));
  }
}

export function lampTrim(parts: ModelPart[]): void {
  for (const p of parts) {
    if (p.color === '#3f4c3e') p.color = '#413b33';
    if (p.color === '#4a5848') p.color = '#736044';
    if (p.color === '#eee3b8') p.color = '#ffda81';
  }
  // Keep the thin bands at the foot and shade inside the existing hexagonal envelope.
  for (const [height, diameter] of [[.14, .425], [.545, .299], [1.807, .388], [2.166, .665]] as const) {
    parts.push({ shape: 'cylinder', pos: [0, height, 0], size: [diameter, .022, diameter], color: '#bb8a43', seg: height > 1.8 ? 6 : 8 });
  }
}

export function benchSlats(parts: ModelPart[]): void {
  const palette = ['#b7713e', '#c9854c', '#bc7947', '#ca8650', '#b06b39'];
  // Only the domed heads are visible above the five slats. A shared
  // six-sided fan replaces ten closed cylinders with buried undersides.
  const stud: NonNullable<ModelPart['mesh']> = { vertices: [[0,1,0]], triangles: [] };
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    stud.vertices.push([.5*Math.cos(a),0,.5*Math.sin(a)]);
    stud.triangles.push([0, (i+1)%6+1, i+1]);
  }
  let slat = 0;
  for (const p of [...parts]) {
    if (p.color === '#b87c49') {
      p.color = palette[slat++ % palette.length]!;
      for (const x of [-.55,.55]) parts.push({ shape: 'mesh', mesh: stud, pos: [x, .6, p.pos[2]],
        size: [.038, .007, .038], color: '#644128' });
    }
    if (p.color === '#71716e') p.color = '#3f3936';
    if (p.color === '#626261' || p.color === '#8a8a8a') p.color = '#302f30';
  }
}

/** The span stretches along X only. A six-cell crossing has roughly one-third-cell
 * logs. Split the deck into 16 pitches and reserve the last 5% on each bank for
 * the stakes. Their low lashings connect to the two longitudinal support cords. */
export function plankBridge(parts: ModelPart[]): void {
  const timber = ['#e0ae56', '#dba34f', '#e6b65d', '#e2af56', '#dfaa52'];
  const count = 16, pitch = .9 / count;
  // Only replace the catalog's crosswise cylinders. Keep the authored under-deck cords.
  const supports = parts.filter(p => p.shape !== 'cylinder' || p.rotX !== 90);
  const deck: ModelPart[] = [];
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitch;
    const step = Math.min(i, count - i - 1);
    // Bring the landings above the turf, then ease the run down over the water.
    const y = -.061 + ([.121, .084, .044, .014][step] ?? 0);
    const color = timber[(i * 3 + Math.floor(i / 5)) % timber.length]!;
    const log = (start: number, length: number, width: number, height: number, tint: string): ModelPart =>
      ({ shape: 'cylinder', pos: [x, y, start], size: [width, length, height], color: tint, rotX: 90, seg: 12 });
    deck.push(log(-.445, .89, pitch * .978, .174, color));
    for (const sign of [-1, 1]) {
      deck.push(log(sign * .448 - .004, .008, pitch * .901, .159, '#ffda6b'),
        log(sign * .342 - .012, .024, pitch, .184, '#94612e'));
    }
  }
  // A short timber shoe climbs from the exact span edge to the first log.
  // It sits between the stakes. Local +Z points up the wedge toward mid-span.
  for (const bank of [-1, 1]) {
    for (const strip of [-1, 0, 1]) {
      deck.push({ shape: 'wedge', pos: [bank * .466, 0, strip * .222], size: [.219, .098, .068],
        rotY: -bank * 90, color: strip === 0 ? '#dca653' : '#d3a050' });
    }
  }
  for (const p of supports) {
    if (p.shape !== 'cylinder') continue;
    const [bank, y, z] = p.pos;
    const x = Math.sign(bank) * .471;
    const collar = y > 0;
    const edge = Math.sign(z) * .342;
    p.pos = [x, collar ? .059 : y, edge];
    p.size = collar ? [.046, .036, .218] : [.04, p.size[1] - .006, .191];
    p.color = collar ? '#83501f' : '#dfa74b';
    if (!collar) {
      // Let the rope rise to the top of the first log rather than disappearing
      // underneath it. Both ends enter an existing band and stay inside the span.
      const tie: NonNullable<ModelPart['mesh']> = { vertices: [], triangles: [] };
      const side = Math.sign(bank);
      for (const [u, h] of [[.466,.08], [.45,.113], [.435,.145], [.422,.149]] as const) {
        for (let k = 0; k < 6; k++) {
          const a = k * Math.PI / 3;
          const i = tie.vertices.length;
          const j = k === 5 ? i - 5 : i + 1;
          tie.vertices.push([side * u, h + .012 * Math.cos(a), edge + .017 * Math.sin(a)]);
          if (i >= 6) tie.triangles.push([i - 6, j - 6, i], [i, j - 6, j]);
        }
      }
      deck.push({ shape: 'cylinder', pos: [x, .194, edge], size: [.036, .006, .17], color: '#f6cc75', seg: 12 },
        { shape: 'mesh', mesh: tie, pos: [0, 0, 0], size: [1, 1, 1], color: '#995c25' });
    }
  }
  parts.splice(0, parts.length, ...supports, ...deck);
}
