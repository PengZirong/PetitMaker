// In the fixed weather palettes only the daytime sun exceeds 2.20 in
// linear green radiance. Its colour is independent of cloud occlusion.
// Use the diffuse balance before local detail, then scale the finished
// light equally on all channels. Leave deep shade and highlights alone.
export const daylightReturn = /* glsl */ `
  #if defined(HQ_SUN) && NUM_DIR_LIGHTS > 0
    if (uSceneStyle.x > .5 && uSceneStyle.y < .5 && directionalLights[0].color.g > 2.20) {
      const float gain = .14;
      const vec3 lumaWeights = vec3(.2126,.7152,.0722);
      float sky = max(0.,dot(reflectedLight.indirectDiffuse,lumaWeights));
      float sun = max(0.,dot(reflectedLight.directDiffuse,lumaWeights));
      float total = max(.0001,sky+sun);
      float balance = 4.*(sky/total)*(sun/total);
      float peak = max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      float mid = smoothstep(.036,.125,dot(outgoingLight,lumaWeights))
                * (1.-smoothstep(.315,.575,peak));
      outgoingLight *= 1.+gain*balance*mid;
    }
  #endif
`;
