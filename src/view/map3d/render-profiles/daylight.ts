/** Lighting colours are sRGB inputs. Three converts once, before the linear scene pass. */
export const daylight = {
  sky: '#77cbe7', horizon: '#e4f3e6', haze: 0xc3e1e6,
  direction: [-.94, 1.23, .23],
  sun: 0xfff0cb, energy: 2.84, skyFill: 0x94cfff, bounce: 0xffbe77, fill: .42,
  shadowBias: -.00057, normalBias: .046,
  // Smaller steps for nearby geometry. Distant views retain the whole island.
  focusStart: .90, minimumSpan: 58, span: 2.14,
} as const;

export function hazeRange(distance: number): [number, number] {
  const near = Math.max(3, distance * daylight.focusStart);
  return [near, near + Math.max(daylight.minimumSpan, daylight.span * distance)];
}
