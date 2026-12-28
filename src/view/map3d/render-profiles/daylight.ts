/** Lighting colours are sRGB inputs. Three converts once, before the linear scene pass. */
export const daylight = {
  sky: '#77cbe7', horizon: '#e4f3e6', haze: 0xa6cfd5,
  direction: [-.94, 1.23, .23],
  sun: 0xffefc9, energy: 2.85, skyFill: 0x8fcfff, bounce: 0xffb369, fill: .46,
  shadowBias: -.00057, normalBias: .046,
  // Smaller steps for nearby geometry. Distant views retain the whole island.
  focusStart: .855, minimumSpan: 50, span: 1.99,
} as const;

export function hazeRange(distance: number): [number, number] {
  const near = Math.max(3, distance * daylight.focusStart);
  return [near, near + Math.max(daylight.minimumSpan, daylight.span * distance)];
}
