/** The 3D view's sky, fog colour, lights and shadow frustum. */
import type { RenderProfile } from '../../../state/display/render-profile';
import { cloudSky, weather } from '../atmosphere/weather';
import { filterSun } from '../lighting/solar-penumbra';
import { daylight } from '../render-profiles/daylight';
import * as THREE from 'three';
import { USES_LIGHT_PICTURE } from '../../../platform/build/edition';
import { maxRenderScale } from '../../../platform/device/device-quality';
import type { MapBounds } from '../camera/controls';

const SKY_TOP = '#cfe9fb';   // soft sky blue
export const HORIZON = '#dfeede';   // pale green-cream haze where land meets sky (also the fog colour)

/** A vertical sky→horizon gradient as a scene-background texture. */
function gradientTexture(top: string, bottom: string): THREE.Texture {
  const cnv = document.createElement('canvas');
  cnv.width = 2; cnv.height = 256;
  const ctx = cnv.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The sky as a scene background; the caller owns its disposal. */
export function skyBackground(): THREE.Texture {
  return gradientTexture(SKY_TOP, HORIZON);
}

// The scene's daylight. Three divides every light by pi on Lambert surfaces, so a face's colour is its albedo times
// (hemisphere + sun x ramp) / pi: a top face in full sun gets 1.0, showing its albedo as the 2D map paints it.
/** Hemisphere sky colour (sRGB) and intensity: an upward face gets 0.222 of its albedo from the sky. */
const SKY = { color: 0xffffff, intensity: 0.696 };
/** Hemisphere ground colour, linear sRGB: a downward face gets 0.124 of the sky's light, a wall their mean. */
const GROUND_LINEAR: readonly [number, number, number] = [0.1145, 0.1288, 0.0989];
/** The sun's colour (sRGB) and intensity: a face gets 0.778 of its albedo from the sun times the ramp. */
const SUN = { color: 0xfff6e6, intensity: 2.632 };
/** The ramp's floor, a share of the sun (0 to 1): a face turned from the sun still gets this much of it. */
const SHADE_SHARE = 1 / 2;
/** A share of the sun (0 to 1): a face in a cast shadow still gets this much of it. A face both turned from the sun
 *  and in a shadow gets the smaller of the two shares, never their product. */
const SHADOW_SHARE = 2 / 3;
/** Half-Lambert (0 facing away, 1 facing the sun) where the ramp leaves its floor and where it reaches full sun. */
const RAMP_SPAN = [1 / 3, 2 / 3] as const;

const RAMP_DOT = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
const RAMP_SHADOW = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow(';

/** Gives every Lambert surface on the page the scene's soft ramp in place of the plain cosine, with the cast shadow
 *  taking the sun down to its own share; three compiles a program from these chunks at its first use, so this runs
 *  before the first frame, and a second call changes nothing. */
function softenLambert(): void {
  const chunks = THREE.ShaderChunk;
  chunks.shadowmap_pars_fragment = filterSun(chunks.shadowmap_pars_fragment);
  // Separate the first band of distant trees before the far haze takes
  // over. Only materials opting into HQ and linear fog use this shoulder.
  if (!chunks.fog_fragment.includes('petitDistance')) {
    const fogLine = 'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );';
    const fogMix = 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );';
    // Three r169 emits the same -mvPosition.z twice for Lambert. Keep
    // only the view-space interpolant live in the HQ linear fog path.
    chunks.fog_fragment = chunks.fog_fragment.replace(fogLine, `
      #if defined(HQ_SUN) && defined(LAMBERT)
        float petitFogDepth = vViewPosition.z;
      #else
        float petitFogDepth = vFogDepth;
      #endif
      float fogFactor = smoothstep( fogNear, fogFar, petitFogDepth );
      #ifdef HQ_SUN
        #ifdef PETIT_AERIAL_SHADE
          vec3 petitHaze = fogColor;
        #endif
        // Both corrections are zero at the endpoints, and no term
        // below depends on derivatives from the neighbouring fragment.
        if (fogFactor > 0. && fogFactor < 1.) {
          float petitDistance = (petitFogDepth - fogNear) / max(.001, fogFar-fogNear);
          // Ground humidity pools below the crowns. The upper canopy
          // keeps its silhouette until it reaches the distant mist.
          #if defined(HQ_TURF) || defined(HQ_SHELF)
            float hazeHeight = vGridW.y;
          #else
            float hazeHeight = cameraPosition.y - dot(vViewPosition, viewMatrix[1].xyz);
          #endif
          float lowMist = 1.-smoothstep(.35,4.7,hazeHeight);
          float nearVeil = smoothstep(.062,.276,petitDistance)
                         * (1.-smoothstep(.33,.72,petitDistance));
          // Fade the near half of the linear fog shoulder more slowly.
          // A smooth remap fixes both endpoints, including the sea horizon.
          fogFactor *= 1.-.46*(1.-fogFactor)*(1.-.46*lowMist);
          fogFactor += (.017+.081*lowMist) * nearVeil * (1.-fogFactor);
          #ifdef HQ_SHELF
            // Water below the low mist still needs contrast between the
            // bright crests. Preserve the near and far endpoints exactly.
            fogFactor -= .94*seaSpray*fogFactor*(1.-fogFactor);
          #endif
          #ifdef HQ_PIER
            // Fade the vertical veil up from the wet end of the piles,
            // including the lower half of the ramp in the dry-air band.
            // Preserve the horizon and the immediate foreground.
            float pierAir = smoothstep(-.42,.63,hazeHeight);
            fogFactor -= (.65+.32*pierAir)*fogFactor*(1.-fogFactor);
          #endif
          #if NUM_DIR_LIGHTS > 0
            // In daylight the first rows of distant roofs and trees lose
            // contrast well before the horizon. Clear part of this veil
            // after the local height, pier and spray terms. At both ends
            // the response has unit slope, with no change to the fog tint.
            if (directionalLights[0].color.g > 2.20) {
              float clearAir = max(0.,fogFactor-.10)*(1.-fogFactor);
              // Increase the existing clearance only in the deeper half
              // of the veil. The gain starts with zero slope. clearAir
              // still goes to zero at the horizon and shades clouds once.
              float farVeil = max(0.,fogFactor-.50);
              fogFactor -= (3.+48.*farVeil*farVeil)*clearAir*clearAir;
              #ifdef PETIT_AERIAL_SHADE
                // Cloud cover shades the daylight scattered into the ray.
                // Keep the same transmittance for the surface underneath.
                // Both the foreground and the horizon retain their colours.
                petitHaze *= 1.-vec3(6.6,5.8,4.8)*(petitCloud*clearAir*clearAir);
                // Approximate less in-scattering next to shaded receivers.
                // Fade before the horizon, where most of the air column
                // lies outside the local shadow. Keep transmission intact.
                float localAir = clearAir*(1.-fogFactor);
                petitHaze *= 1.-mix(21.,12.,petitCloud)*petitShelter*localAir*localAir;
              #endif
            }
          #endif
        }
      #endif
    `).replace(fogMix, `
      #ifdef PETIT_AERIAL_SHADE
        gl_FragColor.rgb = mix( gl_FragColor.rgb, petitHaze, fogFactor );
      #else
        ${fogMix}
      #endif
    `);
  }
  const [shade, shadowShare, from, to] = [SHADE_SHARE, SHADOW_SHARE, ...RAMP_SPAN].map((v) => v.toFixed(4));
  const rampTerm = `${shade} + ( 1.0 - ${shade} ) * smoothstep( ${from}, ${to}, 0.5 * dot( geometryNormal, directLight.direction ) + 0.5 )`;
  // A separate directional response for preview materials. The stock ramp is
  // intentionally flat for editing, but compresses nearly all canopy modelling.
  const ramp = `
#ifdef HQ_SUN
  float dotNL = 0.14 + 0.93 * smoothstep(-0.29, 0.90, dot(geometryNormal, directLight.direction));
#else
  float dotNL = ${rampTerm};
#endif
`;
  chunks.lights_lambert_pars_fragment = chunks.lights_lambert_pars_fragment.replace(RAMP_DOT, ramp);
  // The directional light's shadow line; RE_Direct then multiplies by the ramp, so the light takes min / ramp.
  const line = chunks.lights_fragment_begin.split('\n').find((l) => l.includes(RAMP_SHADOW) && l.includes('directionalShadowMap'));
  if (line) {
    const lit = line.slice(line.indexOf('getShadow('), line.lastIndexOf(':')).trim();
    // This local bridges two chunks in the same fragment. Declare it
    // outside the unrolled light loop. Only the single preview sun
    // supplies a cloud field shared by the surface and the air.
    chunks.lights_fragment_begin = `
#if defined(HQ_SUN) && defined(USE_FOG) && !defined(FOG_EXP2) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHTS == 1 && NUM_DIR_LIGHT_SHADOWS == 1
  #define PETIT_AERIAL_SHADE
  float petitCloud = 0.;
  float petitShelter = 0.;
#endif
` + chunks.lights_fragment_begin.replace(line, `
#ifdef HQ_SUN
    // Keep skylight when occluded. Shift the remaining direct contribution
    // towards blue in penumbrae instead of multiplying the final pixel.
    {
      float up = dot(geometryNormal, viewMatrix[1].xyz);
      float visibility = ( directLight.visible && receiveShadow ) ? ${lit} : 1.0;
      // Recover the narrow shadow cores lost to the wide map-space PCF
      // kernel. Full sun and fully occluded surfaces keep their end values.
      #ifdef HQ_TURF
        // Only break the penumbra. The fully lit and occluded endpoints
        // remain exact, even on the sunlit side of a passing shadow.
        visibility = clamp(visibility + 3.6*bladeShade*visibility*(1.-visibility),0.,1.);
      #endif
      visibility = mix(visibility, smoothstep(.06, .97, visibility), .41);
      // Project a broad, broken sky shadow through the actual sun vector.
      // Compute in world space so roof, path, water and crown agree while
      // orbiting. Cool skylight remains visible even in the deeper pockets.
      // The terrain and water grid already carries the exact displaced site.
      // Other materials can have local animation or instancing transforms.
      #if defined(HQ_TURF) || defined(HQ_SHELF)
        vec3 site = vGridW;
      #else
        vec3 site = cameraPosition - vViewPosition * mat3(viewMatrix);
      #endif
      vec2 cloud = site.xz - site.y * vec2(-.94,.23) / 1.23;
      // Move the same front over roofs, trees, terrain and roads. Anchor
      // in world space, independent of camera and pause on the scene clock.
      #ifdef CLOUD_TIME
        cloud -= vec2(.171,.068) * CLOUD_TIME;
      #endif
      float bands = sin(dot(cloud,vec2(.255,.136))) + .64*cos(dot(cloud,vec2(-.22,.325)))
        + .37*sin(dot(cloud,vec2(.612,.37)));
      float veil = smoothstep(.19,1.71,bands);
      #ifdef PETIT_AERIAL_SHADE
        petitCloud = veil;
      #endif
      #ifdef HQ_TURF
        // Keep the filtered shadow separate from the wall's own
        // orientation. A back face alone says nothing about the landing.
        landingVisibility = visibility;
        // A receiver turned away from the sun cannot gain direct light
        // through gaps between shadow texels. Preserve its warm bounce.
        float incidence = dot(geometryNormal,directLight.direction);
        float steep = 1.-smoothstep(.22,.77,abs(up));
        visibility *= 1.-steep*(1.-smoothstep(-.1,.23,incidence));
        // Keep the projected front and the actual receiver visibility
        // for the lawn. Do not reconstruct shadows from surface colour.
        turfSun = vec3(bands, veil, visibility);
      #endif
      #ifdef PETIT_AERIAL_SHADE
        // Match the existing broad Lambert ramp and filtered visibility.
        // Do not infer shelter from the surface texture or colour.
        petitShelter = 1.-visibility*smoothstep(-.29,.90,dot(geometryNormal,directLight.direction));
      #endif
      // Light grazes the tips and a soft warm return bounces from soil
      // onto protected vertical faces. Avoid tinting fully lit planes.
      float shelter = (1.-visibility) * (1.-abs(up));
      #if defined(HQ_RIGID_SUN) && NUM_DIR_LIGHTS == 1
        // Thin rails and eaves can sit inside the shadow bias. Limit
        // wrapped sunlight on back faces without changing the sky,
        // ground bounce or the visibility used by the aerial pass.
        if (directionalLights[0].color.g > 2.20) {
          float reception = smoothstep(-.24,.37,dot(geometryNormal,directLight.direction));
          visibility *= mix(.34,1.,reception);
        }
      #endif
      directLight.color *= (1.084 - veil * vec3(.544,.458,.308))
        * (mix(vec3(.026,.058,.128),vec3(1.),visibility)
          + vec3(.161,.077,.028)*shelter);
    }
#else
    { float sunRamp = ${rampTerm}; `
      + `float sunCast = ( directLight.visible && receiveShadow ) ? ${shadowShare} + ( 1.0 - ${shadowShare} ) * ${lit} : 1.0; `
      + 'directLight.color *= min( sunRamp, sunCast ) / sunRamp; }\n#endif\n');
  }
  // A three release that rewords either line would otherwise leave the plain cosine in place without a word.
  if (import.meta.env.DEV && !(chunks.lights_lambert_pars_fragment.includes(ramp) && chunks.lights_fragment_begin.includes('min( sunRamp, sunCast )'))) {
    throw new Error('The soft ramp did not reach three\'s Lambert shader');
  }
}

/** Adds the hemisphere fill and the sun to `scene`; returns the sun, which casts the shadows. */
export function addLights(scene: THREE.Scene): THREE.DirectionalLight {
  softenLambert();
  const ground = new THREE.Color().setRGB(...GROUND_LINEAR, THREE.LinearSRGBColorSpace);
  const hemi = new THREE.HemisphereLight(SKY.color, ground, SKY.intensity);
  const sun = new THREE.DirectionalLight(SUN.color, SUN.intensity);
  sun.position.set(6, 12, 8);
  scene.add(hemi, sun);
  return sun;
}

/** Configures the sun to cast soft shadows across the whole map (ortho frustum sized to the bounds). */
export function setupShadows(scene: THREE.Scene, sun: THREE.DirectionalLight, b: MapBounds): void {
  sun.castShadow = true;
  const r = Math.max(b.halfX, b.halfZ) * 1.25 + 2;
  sun.position.set((b.centerX ?? 0) + r * 0.7, r * 1.6 + b.maxY, (b.centerZ ?? 0) + r * 0.55);
  sun.target.position.set(b.centerX ?? 0, 0, b.centerZ ?? 0);
  scene.add(sun.target);
  const cam = sun.shadow.camera as THREE.OrthographicCamera;
  cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
  cam.near = 0.5; cam.far = r * 4 + b.maxY * 2;
  cam.updateProjectionMatrix();
  // The shadow map spans the whole map, so a small object gets few texels and its contact reads as
  // a vague, slightly-detached blob (the object looks to float). The map is frozen after the first
  // frame (autoUpdate off), so a bigger map is a one-time cost — use 4096² on capable devices for a
  // crisper contact; low-end stays 2048². normalBias pins the shadow to the object's base (kills the
  // peter-pan gap between object and shadow that reads as floating).
  const shadowRes = USES_LIGHT_PICTURE ? 1024 : maxRenderScale() >= 2 ? 4096 : 2048;
  sun.shadow.mapSize.set(shadowRes, shadowRes);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
}

/** Per-scene lighting so a simultaneous export keeps its own original sky and fill. */
export function previewDaylight(scene: THREE.Scene, sun: THREE.DirectionalLight, profile: RenderProfile): () => void {
  const background = scene.background, fog = scene.fog;
  const tint = sun.color.clone(), intensity = sun.intensity;
  const palette = weather[profile.environment];
  const sky = profile.sky ? cloudSky(profile.environment) : null;
  const hemi = scene.children.find((child): child is THREE.HemisphereLight => child instanceof THREE.HemisphereLight);
  const ambient = hemi?.intensity ?? 0;
  // Both fills use the same up direction. The Lambert hemisphere response is a
  // linear interpolation, so add their sky and ground radiances once per switch.
  // Preserve a separately oriented light if a caller supplied one.
  const bounce = new THREE.HemisphereLight(palette.skyFill, palette.bounce, palette.fill);
  const combine = hemi?.visible && hemi.position.equals(bounce.position) && hemi.layers.mask === bounce.layers.mask;
  const skyColor = hemi?.color.clone(), groundColor = hemi?.groundColor.clone();
  if (hemi) hemi.intensity *= palette.ambient;
  if (hemi && combine) {
    hemi.color.multiplyScalar(hemi.intensity).add(bounce.color.multiplyScalar(bounce.intensity));
    hemi.groundColor.multiplyScalar(hemi.intensity).add(bounce.groundColor.multiplyScalar(bounce.intensity));
    hemi.intensity = 1;
  } else scene.add(bounce);
  const { bias, normalBias } = sun.shadow;
  const original = sun.position.clone();
  // Preserve the light-to-target distance and hence the padded shadow range.
  const reach = original.distanceTo(sun.target.position);
  // Rake across paths so a crown casts beyond its own outline. A slight
  // southerly component keeps eaves readable from a front-facing camera.
  sun.position.set(...daylight.direction).setLength(reach).add(sun.target.position);
  sun.shadow.bias = daylight.shadowBias;
  sun.shadow.normalBias = daylight.normalBias;
  scene.background = sky ?? background;
  if (fog instanceof THREE.Fog) scene.fog = profile.fog ? new THREE.Fog(palette.haze, fog.near, fog.far) : null;
  sun.color.setHex(palette.sun);
  sun.intensity = palette.energy;
  return () => {
    scene.remove(bounce);
    scene.background = background;
    scene.fog = fog;
    sun.position.copy(original);
    sun.shadow.bias = bias;
    sun.shadow.normalBias = normalBias;
    sun.color.copy(tint);
    sun.intensity = intensity;
    if (hemi) {
      hemi.intensity = ambient;
      hemi.color.copy(skyColor!);
      hemi.groundColor.copy(groundColor!);
    }
    sky?.dispose();
  };
}
