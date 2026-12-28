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
