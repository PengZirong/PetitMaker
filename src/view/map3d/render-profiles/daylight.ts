/** Lighting colours are sRGB inputs. Three converts once, before the linear scene pass. */
export const daylight = {
  sky: '#77cbe7', horizon: '#ffefd2', haze: 0xfff3d9,
  sun: 0xfff2d5, energy: 2.44, skyFill: 0xc1ddff, bounce: 0xffc389, fill: .48,
  shadowBias: -.00017, normalBias: .018,
  // Smaller steps for nearby geometry. Distant views retain the whole island.
  focusStart: .78, minimumSpan: 46, span: 1.72,
} as const;

export function hazeRange(distance: number): [number, number] {
  const near = Math.max(3, distance * daylight.focusStart);
  return [near, near + Math.max(daylight.minimumSpan, daylight.span * distance)];
}
