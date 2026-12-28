/** Lighting colours are sRGB inputs. Three converts once, before the linear scene pass. */
export const daylight = {
  sky: '#77cbe7', horizon: '#e4f3e6', haze: 0xc3e1e6,
  sun: 0xfff1cf, energy: 2.62, skyFill: 0xa3d4ff, bounce: 0xffbb77, fill: .44,
  shadowBias: -.00033, normalBias: .025,
  // Smaller steps for nearby geometry. Distant views retain the whole island.
  focusStart: .96, minimumSpan: 78, span: 2.4,
} as const;

export function hazeRange(distance: number): [number, number] {
  const near = Math.max(3, distance * daylight.focusStart);
  return [near, near + Math.max(daylight.minimumSpan, daylight.span * distance)];
}
