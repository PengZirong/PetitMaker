import * as THREE from 'three';
import type { ModelPart } from '../../../config/catalog/model-spec';
import { hashInts01 } from '../../../core/base/hash';
import { getCatalogItem } from '../../../state/catalog/catalog';
import { addProximityFade, ensureFadeRadius, type ProximityFade } from '../draw/proximity-fade';
import { LAYER_HEIGHT } from '../geometry/coords';
import { buildModel } from '../models/build-model';
import { getSpec } from '../models/registry';

type Mesh = NonNullable<ModelPart['mesh']>;

export function gardenFlower(key: string): boolean {
  return /^m:flower-(rose|violet|daisy)(-[a-z]+)?$/.test(key);
}

// Each petal has a pinched throat, a recessed midrib and two rolled margins.
// Local +Y points away from the receptacle, local -Z faces the blossom.
function blade(leaf: boolean, curl: number): Mesh {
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
  return { vertices, triangles };
}

/** Retain authored stems, inflorescence poses, colour variants and calibration.
 * Blades come last so their local root-to-tip gradient survives the merge. */
export function flowerGeometry(key: string): THREE.BufferGeometry | null {
  if (!gardenFlower(key)) return null;
  const id = key.slice(2), spec = getSpec(id);
  if (!spec) return null;
  const base: ModelPart[] = [], blades: ModelPart[] = [];
  const rose = id.startsWith('flower-rose');
  for (const [i, p] of spec.parts.entries()) {
    if (p.shape !== 'petal' && p.shape !== 'leaf') {
      if (p.shape === 'cylinder') base.push({ ...p, size: [.038,p.size[1],.038] });
      else if (p.color === '#baca60') base.push({ ...p,color: '#ecac37' });
      else base.push(p);
      continue;
    }
    const leaf = p.shape === 'leaf' || p.color === '#55913b' || p.color === '#72a84b';
    const noise = hashInts01(i,71);
    const [w,h,d] = p.size;
    blades.push({ ...p,shape: 'mesh', mesh: blade(leaf,(rose ? .94 : .36)+noise*.43),
      rotX: (p.rotX ?? 0) + (noise-.5)*9,
      size: leaf ? [w*1.52,h*1.28,d*1.5] : [w*1.07,h*(.958+.074*noise),d] });
  }
  // Stagger a dark lower rosette and a shorter layer of upward facing leaves.
  for (let i=0;i<14;i++) {
    const n = hashInts01(39,i), upper = i>=8;
    blades.push({ shape: 'mesh',mesh: blade(true,0),pos: [0,.027,0],
      size: [.166+n*.067,(upper ? .29 : .36)+.082*n,.051],
      color: upper ? '#80ae38' : '#53872e',rotY: i*137.51,rotX: (upper ? 47 : 72)+12*(n-.5) });
  }
  const geo = buildModel({ ...spec, parts: base.concat(blades) },getCatalogItem(id),'full',1,spec);
  const colors = geo.getAttribute('color');
  let end = colors.count;
  for (let i=blades.length-1;i>=0;i--) {
    const { vertices, triangles } = blades[i]!.mesh!;
    end -= triangles.length*3;
    let j = end;
    for (const face of triangles) for (const index of face) {
      const [x,y] = vertices[index]!;
      const light = .44 + .66*y + .22*Math.abs(x);
      colors.setXYZ(j, colors.getX(j)*light, colors.getY(j)*light, colors.getZ(j)*light);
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
  ensureFadeRadius(geo);
  return geo;
}

export function flowerMaterial(fade: ProximityFade, breeze = { value: new THREE.Vector2() }): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  addProximityFade(mat,fade);
  const compile = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'garden-flower-v1';
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat,shader,renderer);
    shader.fragmentShader = '#define HQ_SUN\n'+shader.fragmentShader;
    shader.uniforms.uAssetWind = breeze;
    // Bend the whole stem continuously. The lower leaves and origin stay put.
    shader.vertexShader = 'uniform vec2 uAssetWind;\n' + poseFlower(shader.vertexShader)
      .replace('#include <project_vertex>', `
        float gust = sin(dot(instanceMatrix[3].xz,vec2(.48,.32))+uAssetWind.x*1.72);
        float shelter = clamp((.5-length(transformed.xz))/.065,0.,1.);
        transformed.xz += vec2(.052,.024)*shelter*gust*pow(clamp(transformed.y,0.,1.),2.)*uAssetWind.y;
        #include <project_vertex>
      `).replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      objectNormal.xz = turn*objectNormal.xz;
      vColor.rgb *= vec3(.90+.20*plot,.97+.06*plot,1.06-.12*plot);
    `);
  };
  return mat;
}

// Stable per-plot yaw, posture and pigment. Use the same transform when
// rendering the sun shadow without editing an instance or the placement.
function poseFlower(vertex: string): string {
  return vertex.replace('void main() {', `
    void main() {
      float plot = fract(dot(instanceMatrix[3].xz,vec2(.41271,.75487)));
      float spin = (plot-.5)*1.16;
      mat2 turn = mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
  `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.xz = turn*transformed.xz;
      transformed.y *= .88+.12*fract(plot*7.21);
  `);
}

export class FlowerShadows {
  private originals = new WeakMap<THREE.Mesh,THREE.Material | undefined>();
  private depth?: THREE.MeshDepthMaterial;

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
      this.depth.onBeforeCompile = shader => { shader.vertexShader = poseFlower(shader.vertexShader); };
    }
    if (!this.originals.has(mesh)) this.originals.set(mesh,mesh.customDepthMaterial);
    mesh.customDepthMaterial = this.depth;
  }

  dispose(): void { this.depth?.dispose(); }
}
