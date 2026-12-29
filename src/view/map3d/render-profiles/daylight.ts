/** Lighting colours are sRGB inputs. Three converts once, before the linear scene pass. */
export const daylight = {
  sky: '#77cbe7', horizon: '#e4f3e6', haze: 0xa6cfd5,
  direction: [-.94, 1.23, .23],
  // Shift direct light toward straw and the sky toward blue. Hold the
  // green channel steady on lit turf while warming recessed timber.
  sun: 0xffedc0, energy: 2.91, skyFill: 0x85c8ff, bounce: 0xffad5c, fill: .50,
  shadowBias: -.00057, normalBias: .046,
  // Smaller steps for nearby geometry. Distant views retain the whole island.
  focusStart: .855, minimumSpan: 50, span: 1.99,
} as const;

export function hazeRange(distance: number, fov = 55): [number, number] {
  const near = Math.max(3, distance * daylight.focusStart);
  // Nearby viewpoints with narrow lenses still resolve silhouettes well
  // past the focus plane. Extend just the far part of their haze curve.
  const telephoto = Math.max(0, Math.min(1, (55 - fov) / 22));
  return [near, near + Math.max(daylight.minimumSpan + 17 * telephoto, daylight.span * distance)];
}
