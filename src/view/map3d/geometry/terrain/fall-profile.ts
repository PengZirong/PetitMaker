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

/** Unconstrained forward throw shared by sheet and foam. The outermost
 * columns of a sheet tuck inward where a bank closes the flow. */
export function landingOffset(height: number, pulse: number): number {
  return Math.min(.49, .46 * Math.sqrt(height)) * (.17 + .83 * pulse);
}
