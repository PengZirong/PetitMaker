import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ModelPart } from '../../../config/catalog/model-spec';
import { hashInts01 } from '../../../core/base/hash';
import { getCatalogItem } from '../../../state/catalog/catalog';
import { addProximityFade, ensureFadeRadius, type ProximityFade } from '../draw/proximity-fade';
import { LAYER_HEIGHT } from '../geometry/coords';
import { buildModel } from '../models/build-model';
import { getSpec } from '../models/registry';
import { applyDepthRank } from '../draw/depth-rank';
import { windBasis } from '../vegetation/wind';

type Mesh = NonNullable<ModelPart['mesh']>;

export function gardenFlower(key: string): boolean {
  return /^m:flower-(rose|violet|daisy)(-[a-z]+)?$/.test(key);
}

// Each petal has a pinched throat, a recessed midrib and two rolled margins.
// Local +Y points away from the receptacle, local -Z faces the blossom.
function blade(leaf: boolean, curl: number, fold = false): Mesh & { petal: boolean } {
  const vertices: Mesh['vertices'] = [[0,0,0]], triangles: Mesh['triangles'] = [];
  const bands: [number,number][] = leaf ? [[.34,.49],[.72,.37]] : [[.29,.349],[.66,.515],[.91,.372]];
  for (const [y,w] of bands) {
    const z = leaf ? -Math.sin(y*Math.PI)*.91 : -curl*y*y;
    const edge = leaf ? .61 : -.61;
    vertices.push([-w,y,z+edge],[0,y,z],[w,y,z+edge*.81]);
  }
  triangles.push([0,1,2],[0,2,3]);
  for (let k = 1; k < vertices.length-3; k += 3) {
    for (const j of [k,k+1]) triangles.push([j,j+3,j+1],[j+1,j+3,j+4]);
  }
  const tip = vertices.length;
  vertices.push([leaf ? .035 : -.04,1,leaf ? .25 : -curl-.17]);
  triangles.push([tip-3,tip,tip-2],[tip-2,tip,tip-1]);
  // Fold the exposed margin back toward the stalk. Both shoulders
  // and the tip are shared with the front, so the edge remains closed
  // when the flower nods or is viewed in profile.
  if (fold) {
    vertices.push([.018,.766,.46-.62*curl]);
    triangles.push([tip-3,tip+1,tip],[tip,tip+1,tip-1]);
  }
  return { vertices, triangles, petal: !leaf };
}

/** Leaves rise in small fans rooted at the individual stalks, leaving open
 * ground between them. New leaves are shorter, paler and more upright. */
function basalLeaves(stem: ModelPart, shoot: number, seed: number): ModelPart[] {
  return Array.from({ length: 3 }, (_, k): ModelPart => {
    const n = hashInts01(39, seed, shoot, k);
    const young = k === 2;
    return {
      shape: 'mesh', mesh: blade(true, 0), proximityGroup: String(shoot),
      pos: [stem.pos[0], .016, stem.pos[2]],
      size: [.095 + n * .051, (young ? .155 : .225) + .078 * n, .035],
      color: young ? '#92b549' : n < .5 ? '#396a36' : '#598635',
      rotY: (stem.rotY ?? 0) + (k - 1) * 68 + 49 * (n - .5),
      rotX: (young ? 33 : 62) + 23 * (n - .5),
    };
  });
}

function closedBud(stem: ModelPart, color: string, blades: ModelPart[]): ModelPart {
  const yaw = THREE.MathUtils.degToRad(stem.rotY ?? 0);
  const pitch = THREE.MathUtils.degToRad(stem.rotX ?? 0);
  const r = stem.size[1] * Math.sin(pitch);
  const pos: ModelPart['pos'] = [stem.pos[0] + Math.sin(yaw) * r,
    stem.pos[1] + stem.size[1] * Math.cos(pitch) - .018, stem.pos[2] + Math.cos(yaw) * r];
  const proximityGroup = stem.proximityGroup;
  for (let k = 0; k < 5; k++) {
    const sepal = k % 2 === 1;
    blades.push({ shape: 'mesh', mesh: blade(sepal, .91), pos, proximityGroup,
      color: sepal ? '#729e3a' : color, rotX: sepal ? 46 : 32, rotY: k * 144,
      size: sepal ? [.083, .096, .019] : [.127, .147, .039] });
  }
  return { shape: 'sphere', size: [.124, .153, .124], pos, color, detail: 0, proximityGroup };
}

/** Preserve the catalog stalks and two open flowers. The shortest stalk
 * carries a bud in the same variety's pigment. */
export function flowerGeometry(key: string, compact = false): THREE.BufferGeometry | null {
  if (!gardenFlower(key)) return null;
  const id = key.slice(2), spec = getSpec(id);
  if (!spec) return null;
  const base: ModelPart[] = [], blades: ModelPart[] = [];
  const rose = id.startsWith('flower-rose');
  const seed = rose ? 1 : id.startsWith('flower-violet') ? 2 : 3;
  let shoot = 0;
  let youngest: ModelPart | undefined;
  for (const [i, part] of spec.parts.entries()) {
    if (part.shape === 'cylinder') shoot++;
    const p = { ...part, proximityGroup: String(shoot) };
    if (p.shape === 'cylinder') {
      base.push({ ...p, size: [.026, p.size[1], .026] });
      blades.push(...basalLeaves(p, shoot, seed));
      if (shoot === 3) youngest = p;
      continue;
    }
    const leaf = p.shape === 'leaf' || p.color === '#55913b' || p.color === '#72a84b';
    if (shoot === 3 && (!leaf || p.shape === 'sphere')) {
      if (youngest && p.shape === 'petal') {
        base.push(closedBud(youngest, p.color, blades));
        youngest = undefined;
      }
      continue;
    }
    if (p.shape !== 'petal' && p.shape !== 'leaf') {
      if (p.color === '#baca60') base.push({ ...p,color: '#ecac37' });
      else base.push(p);
      continue;
    }
    const noise = hashInts01(i,71);
    const [w,h,d] = p.size;
    blades.push({ ...p,shape: 'mesh', mesh: blade(leaf,(rose ? .94 : .36)+noise*.43,!leaf),
      rotY: (p.rotY ?? 0) + (leaf ? shoot * 52 : 0),
      rotX: (p.rotX ?? 0) + (leaf ? -17 + (noise-.5)*25 : (noise-.5)*9),
      size: leaf ? [w*1.08,h*1.12,d*1.16] : [w*1.02,h*(.958+.074*noise),d] });
  }
  if (compact) {
    // Keep the outer vertices of each blade and one midrib. Reuse these
    // indices for colour, veins and the depth pass so the wind stays aligned.
    for (const p of blades) {
      const mesh = p.mesh!;
      if (mesh.vertices.length === 8) {
        mesh.triangles = [[0,1,5],[0,5,3],[1,4,5],[3,5,6],[4,7,5],[5,7,6]];
      } else {
        mesh.triangles = [[0,1,5],[0,5,3],[1,4,5],[3,5,6],[4,7,5],[5,9,6],[7,10,5],[5,10,9]];
        if (mesh.vertices.length === 12) mesh.triangles.push([7,11,10],[10,11,9]);
      }
    }
  }
  const geo = buildModel({ ...spec, parts: base.concat(blades) },getCatalogItem(id),'full',1,spec);
  // The builder tracks part groups through the non-indexed merge. Keep a
  // single phase per stalk, then restore the original whole-plant fade.
  const groups = geo.getAttribute('aObjFade');
  const phase = new Uint8Array(groups.count);
  const stalks = new Map<number, number>();
  for (let i = 0; i < groups.count; i++) {
    // Distinct stem centres get well-separated phases even in similar hues.
    const x = groups.getX(i);
    if (!stalks.has(x)) stalks.set(x, (seed * 37 + stalks.size * 71) % 256);
    phase[i] = stalks.get(x)!;
  }
  geo.deleteAttribute('aObjFade');
  geo.setAttribute('aShoot', new THREE.BufferAttribute(phase, 1, true));
  const colors = geo.getAttribute('color');
  // Signed, local blade weight. Stems and pollen stay opaque, positive
  // values mark thin petals and negative values mark the greener sepals.
  const tissue = new Int8Array(colors.count);
  const veins = new Int8Array(colors.count * 2);
  let end = colors.count;
  for (let i=blades.length-1;i>=0;i--) {
    const mesh = blades[i]!.mesh!;
    const { vertices, triangles } = mesh;
    const pigment = 'petal' in mesh && mesh.petal ? 1 : -1;
    const tint = pigment > 0 ? hashInts01(seed, i, 74) - .5 : 0;
    end -= triangles.length*3;
    let j = end;
    for (const face of triangles) for (const index of face) {
      const [x,y] = vertices[index]!;
      const light = (.38 + .72*y + .25*Math.abs(x)) * (1 + .35*tint);
      // Blade coordinates follow each petal's curl. The signed axis
      // crosses the midrib, the other runs from throat to tip.
      veins[j*2] = Math.round(240*x);
      veins[j*2+1] = Math.round(127*y);
      tissue[j] = pigment * Math.round(127 * Math.min(1, .89*y + .55*Math.abs(x)));
      colors.setXYZ(j, colors.getX(j)*light*(1 + .21*tint), colors.getY(j)*light, colors.getZ(j)*light*(1 - .25*tint));
      j++;
    }
  }
  // Thickening a tilted stem can put the lower rim just below zero.
  // Re-seat it and fit every yaw inside the original one-cell footprint.
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const height = max.y-min.y;
  geo.translate(0,-min.y,0);
  const position = geo.getAttribute('position');
  let radius = .5;
  for (let i=0;i<position.count;i++) radius = Math.max(radius,Math.hypot(position.getX(i),position.getZ(i)));
  const scaleY = spec.heightInLayers ? spec.heightInLayers*LAYER_HEIGHT/height : 1;
  geo.scale(.5/radius,scaleY,.5/radius);
  // The generic builder emits one normal per face. Weld only after
  // colouring so folds become smooth without merging distinct shoots or
  // pigments. Indexed vertices also share the wind work across triangles.
  geo.setAttribute('aTissue', new THREE.BufferAttribute(tissue, 1, true));
  geo.setAttribute('aVein', new THREE.BufferAttribute(veins, 2, true));
  geo.deleteAttribute('normal');
  const indexed = mergeVertices(geo, 1e-6);
  geo.dispose();
  indexed.computeVertexNormals();
  ensureFadeRadius(indexed);
  return indexed;
}

export function flowerMaterial(fade: ProximityFade | undefined, breeze = { value: new THREE.Vector2() }): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (fade) addProximityFade(mat,fade);
  else mat.onBeforeCompile = applyDepthRank;
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => fade ? 'garden-flower-v4' : 'solid-garden-flower-v4';
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat,shader,renderer);
    // Three finishes Lambert's direct light loop with the scene's sun.
    // Reuse its filtered irradiance, so the glow follows the cast shadow.
    shader.fragmentShader = '#define HQ_SUN\n#define CLOUD_TIME uAssetWind.x\nuniform vec2 uAssetWind;\nvarying float vTissue;\nvarying vec2 vVein;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        float petal = max(0.,vTissue);
        float sepal = max(0.,-vTissue);
        outgoingLight += reflectedLight.indirectDiffuse *
          (petal * vec3(.52,.38,.57) + sepal * vec3(-.15,.05,.19));
        #if NUM_DIR_LIGHTS > 0
          float back = smoothstep(-.15,.87,-dot(normal,directLight.direction));
          vec3 light = diffuseColor.rgb * directLight.color;
          outgoingLight += light * (.022+.32*back) *
            (vec3(1.,.94,.83)*petal + vec3(.65,.75,.29)*sepal);
        #endif
        // Thin forked veins fade out before the blade spans a few pixels.
        float side = abs(vVein.x);
        float radius = fwidth(vVein.x);
        float strand = min(side, .027 + abs(side - .57*vVein.y));
        float vein = 1. - smoothstep(.015, .075+radius, strand);
        outgoingLight += petal * (1.-smoothstep(.12,.42,radius)) *
          mix(vec3(1.),diffuseColor.rgb,.31) *
          (vein*vec3(.095,.081,.088) + side*side*vec3(.071,.055,.043));
        #include <opaque_fragment>
      `);
    shader.uniforms.uAssetWind = breeze;
    // Bend the whole stem continuously. The lower leaves and origin stay put.
    shader.vertexShader = `
      uniform vec2 uAssetWind;
      attribute float aTissue;
      attribute vec2 aVein;
      varying float vTissue;
      varying vec2 vVein;
    ` + poseFlower(shader.vertexShader)
      .replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        objectNormal.y = (objectNormal.y-dot(objectNormal.xz,lean))/growth;
        objectNormal.xz = turn*objectNormal.xz;
        vColor.rgb *= vec3(.86+.28*maturity,.94+.12*plot,1.12-.24*maturity);
        vTissue = aTissue;
        vVein = aVein;
        vec2 sway = vec2(0.);
        float gust = 0.;
        float lift = clamp(position.y*growth,0.,1.);
        if (uAssetWind.y > 0.) {
          ${windBasis}
          float phase = dot(instanceMatrix[3].xz,vec2(.48,.32))+uAssetWind.x*1.72;
          gust = sin(phase + .48*aShoot);
          float nod = sin(phase*1.87 + aShoot*6.28);
          sway = windToLocal * (vec2(.054,.024)*gust + vec2(-.006,.014)*nod);
          // Follow the slope of the quadratic bend with the petal normal.
          objectNormal.y -= 2.*lift*dot(objectNormal.xz,sway);
        }
      `).replace('#include <project_vertex>', `
        if (uAssetWind.y > 0.) {
          float shelter = clamp((.5-length(transformed.xz))/.076,0.,1.);
          transformed.xz += sway*shelter*lift*lift;
          transformed.y *= 1. - .019*gust*gust*lift;
        }
        #include <project_vertex>
      `);
  };
  return mat;
}

// Stable per-plot yaw, posture and pigment. Use the same transform when
// rendering the sun shadow without editing an instance or the placement.
function poseFlower(vertex: string): string {
  return vertex.replace('void main() {', `
    attribute float aShoot;
    void main() {
      float plot = fract(dot(instanceMatrix[3].xz,vec2(.41271,.75487)));
      float maturity = fract(plot*3.71+aShoot);
      float growth = .8+.20*maturity;
      vec2 lean = .19*(fract(vec2(2.83,5.47)*plot + vec2(1.31,2.37)*aShoot)-.5);
      float spin = (plot-.5)*2.78;
      mat2 turn = mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
  `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.xz += lean*transformed.y;
      transformed.xz = turn*transformed.xz;
      transformed.xz *= .5/max(.5,length(transformed.xz));
      transformed.y *= growth;
  `);
}

export class FlowerShadows {
  private originals = new WeakMap<THREE.Mesh,THREE.Material | undefined>();
  private depth?: THREE.MeshDepthMaterial;

  constructor(private pose = poseFlower) {}

  update(mesh: THREE.Mesh, enabled: boolean): void {
    if (!enabled) {
      if (this.originals.has(mesh)) {
        mesh.customDepthMaterial = this.originals.get(mesh);
        this.originals.delete(mesh);
      }
      return;
    }
    if (!this.depth) {
      this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking,side: THREE.DoubleSide });
      this.depth.customProgramCacheKey = ()=>this.pose===poseFlower ? 'garden-depth' : 'basket-depth';
      this.depth.onBeforeCompile = shader => { shader.vertexShader = this.pose(shader.vertexShader); };
    }
    if (!this.originals.has(mesh)) this.originals.set(mesh,mesh.customDepthMaterial);
    mesh.customDepthMaterial = this.depth;
  }

  dispose(): void { this.depth?.dispose(); }
}
