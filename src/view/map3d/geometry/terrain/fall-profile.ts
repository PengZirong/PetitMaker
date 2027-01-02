/** Minimum separation from the cliff at the upper edge of the curtain. */
export const FALL_PROUD = .04;

/** One transverse discharge profile per lip. Its width and bias depend on the
 * ledge, not the cell or bucket, so stacked drops can have different rhythms. */
export function fallPulse(across: number, lip: number, top: number): number {
  const seed = top * 4.18 + lip * 1.82;
  const bias = Math.sin(top * 2.28 - lip * .72);
  const phase = across * (2.64 + .86 * bias) + seed;
  const wave = .51 + .13 * bias + .33 * Math.sin(phase + .56 * Math.sin(across * 1.17 + seed))
    + .16 * Math.cos(across * 6.1 - seed);
  return Math.min(1, Math.max(0, wave));
}

// Horizontal throw scales with flight time. Use the same speed scale
// at the crown and foot so even short end jets never fold back.
function throwScale(height: number): number {
  return Math.min(.49, .46 * Math.sqrt(height));
}

/** The broadest ribbons roll past the quieter water. The crown advances
 * less than the foot for every discharge, including the tucked ends. */
export function crownOffset(height: number, pulse: number): number {
  return throwScale(height) * (.11 + .204 * pulse);
}

/** Unconstrained forward throw shared by sheet and foam. The outermost
 * columns of a sheet tuck inward where a bank closes the flow. */
export function landingOffset(height: number, pulse: number): number {
  return throwScale(height) * (.17 + .83 * pulse);
}
