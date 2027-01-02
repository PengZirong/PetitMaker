import * as THREE from 'three';

/** Use Three's own background program, but test the untouched far samples
 * after opaque land and before overlays and transparent water. This keeps
 * the strip under the offshore fade and between blades on MSAA edges. */
export class Backdrop {
  private readonly plane: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly strip = { value: null as THREE.Texture | null };
  private readonly uvTransform = { value: new THREE.Matrix3() };
  private readonly intensity = { value: 1 };

  constructor(quad: THREE.PlaneGeometry) {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.background;
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, depthWrite: false, depthTest: true, toneMapped: false,
      uniforms: { t2D: this.strip, uvTransform: this.uvTransform, backgroundIntensity: this.intensity },
    });
    this.plane = new THREE.Mesh(quad,material);
    this.plane.frustumCulled = false;
    this.plane.renderOrder = 1.5;
    this.plane.raycast = () => {};
  }

  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    const sky = scene.background;
    if (!(sky instanceof THREE.Texture) || sky.name !== 'preview-sky-strip' || scene.overrideMaterial) {
      renderer.render(scene,camera);
      return;
    }
    if (sky.matrixAutoUpdate) sky.updateMatrix();
    this.strip.value = sky;
    this.uvTransform.value.copy(sky.matrix);
    this.intensity.value = scene.backgroundIntensity;
    scene.background = null;
    scene.add(this.plane);
    try {
      renderer.render(scene,camera);
    } finally {
      scene.remove(this.plane);
      scene.background = sky;
      this.strip.value = null;
    }
  }

  dispose(): void { this.plane.material.dispose(); }
}
