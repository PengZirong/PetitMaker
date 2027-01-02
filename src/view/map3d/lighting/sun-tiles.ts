import * as THREE from 'three';

// A live editor and an export have different WebGL contexts, even on the
// same page. Register once per renderer, before any HQ programs compile.
const bindings = new WeakMap<THREE.WebGLRenderer, {
  uSunTiles: THREE.IUniform<THREE.Texture | null>;
  uTilesReady: THREE.IUniform<boolean>;
}>();

export function bindSunTiles(shader: Parameters<THREE.Material['onBeforeCompile']>[0],
  renderer: THREE.WebGLRenderer, preview = true): void {
  const uniforms = bindings.get(renderer);
  if (!uniforms) return;
  // Roads retain their last uniform table when switching back to a
  // cached program. Keep the references even on the Classic side.
  Object.assign(shader.uniforms, uniforms);
  if (preview) shader.fragmentShader = /* glsl */ `
    #define PETIT_SUN_TILES
    uniform highp sampler2D uSunTiles;
    uniform bool uTilesReady;
  ` + shader.fragmentShader;
}

/** Repackage four original RGBA8 shadow depths into each RGBA32F
 * texel. Preserve the original texture for stock receivers, editing
 * and Classic. This target contains no image from the main camera. */
export class SunTiles {
  private readonly uniforms = {
    uSunTiles: { value: null as THREE.Texture | null },
    uTilesReady: { value: false },
  };
  private readonly packed = { value: null as THREE.Texture | null };
  private readonly decode = new THREE.ShaderMaterial({
    uniforms: { uPacked: this.packed },
    depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `
      #include <packing>
      uniform highp sampler2D uPacked;
      float depthAt(ivec2 at) {
        ivec2 p = clamp(at, ivec2(0), textureSize(uPacked,0)-1);
        return unpackRGBAToDepth(texelFetch(uPacked,p,0));
      }
      void main() {
        // Two consecutive shadow rows share one four-deep column.
        // Even centres read xyz, odd centres read yzw.
        ivec2 t = ivec2(gl_FragCoord.xy);
        ivec2 p = ivec2(t.x-1, 2*t.y-1);
        gl_FragColor = vec4(depthAt(p), depthAt(p+ivec2(0,1)),
                            depthAt(p+ivec2(0,2)), depthAt(p+ivec2(0,3)));
      }
    `,
  });
  private readonly scene = new THREE.Scene();
  private map?: THREE.WebGLRenderTarget;
  private packedWidth = 0;
  private packedHeight = 0;
  private packedVersion = -1;
  // Some drivers advertise float colour attachments but reject a particular
  // extent. Retry on a size change or a new preview, never every frame.
  private rejectedWidth = 0;
  private rejectedHeight = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer, quad: THREE.PlaneGeometry,
    private readonly camera: THREE.Camera) {
    bindings.set(renderer, this.uniforms);
    const plane = new THREE.Mesh(quad, this.decode);
    plane.frustumCulled = false;
    this.scene.add(plane);
  }

  invalidate(): void {
    this.packed.value = null;
    this.uniforms.uSunTiles.value = null;
    this.uniforms.uTilesReady.value = false;
  }

  prepare(source: THREE.WebGLRenderTarget | null): void {
    const renderer = this.renderer, shadows = renderer.shadowMap;
    // Three recasts *inside* the upcoming scene pass, before drawing
    // receivers. An in-place update need not change texture identity.
    if (!source || !shadows.enabled || shadows.needsUpdate || shadows.autoUpdate ||
        shadows.type !== THREE.PCFSoftShadowMap || source.texture.format !== THREE.RGBAFormat ||
        source.texture.type !== THREE.UnsignedByteType || source.width > 2048 || source.height > 2048) {
      this.invalidate();
      return;
    }
    // At UV 1 the centre is (W,H). The last column read is W+2,
    // and the last group of four rows starts at floor(H/2) in the atlas.
    const width = source.width+3, height = Math.floor(source.height/2)+1;
    if (Math.max(width,height) > renderer.capabilities.maxTextureSize) {
      this.invalidate();
      return;
    }
    if (this.rejectedWidth === width && this.rejectedHeight === height) {
      this.invalidate();
      return;
    }
    this.rejectedWidth = this.rejectedHeight = 0;
    const { texture } = source;
    if (this.packed.value === texture && this.packedVersion === texture.version &&
        this.packedWidth === source.width && this.packedHeight === source.height) return;
    this.uniforms.uTilesReady.value = false;
    this.map ??= new THREE.WebGLRenderTarget(width, height, {
      format: THREE.RGBAFormat, type: THREE.FloatType,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
      depthBuffer: false, generateMipmaps: false,
    });
    this.map.setSize(width, height);
    this.packed.value = texture;
    const previous = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
    try {
      renderer.setRenderTarget(this.map);
      const gl = renderer.getContext();
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        if (!gl.isContextLost()) {
          this.rejectedWidth = width;
          this.rejectedHeight = height;
        }
        return;
      }
      renderer.render(this.scene, this.camera);
      if (gl.isContextLost()) return;
      this.packedWidth = source.width;
      this.packedHeight = source.height;
      this.packedVersion = texture.version;
      this.uniforms.uSunTiles.value = this.map.texture;
      this.uniforms.uTilesReady.value = true;
    } finally {
      if (!this.uniforms.uTilesReady.value) this.invalidate();
      renderer.setRenderTarget(previous,face,level);
      if (this.rejectedWidth) {
        this.map.dispose();
        this.map = undefined;
      }
    }
  }

  rest(): void {
    this.rejectedWidth = this.rejectedHeight = 0;
    this.uniforms.uTilesReady.value = false;
    this.uniforms.uSunTiles.value = this.packed.value = null;
    this.map?.dispose();
    this.map = undefined;
  }

  dispose(): void {
    bindings.delete(this.renderer);
    this.rest();
    this.decode.dispose();
  }
}
