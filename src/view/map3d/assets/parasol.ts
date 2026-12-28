import type { ModelPart } from '../../../config/catalog/model-spec';

/** Eight sewn gores over radial spars. Keep the catalog's scalloped valance, finial,
 * support pole and ballast. Only the opaque discs and rigid cone are replaced. */
export function patioUmbrella(parts: ModelPart[]): void {
  const base = parts.filter(p => p.shape !== 'cylinder' || p.size[0] < 2);
  const count = 8;
  const step = 360 / count;
  // The ridge is highest over the spars. The fabric sags between them, then
  // meets the rim at its fixed height so it cannot expose gaps in the valance.
  const mesh: NonNullable<ModelPart['mesh']> = { vertices: [], triangles: [] };
  const bands = 4;
  for (let row = 0; row <= bands; row++) {
    const t = row / bands;
    const radius = .032 + .468 * t;
    for (let column = 0; column <= bands; column++) {
      const u = column / bands;
      const angle = u * Math.PI * 2 / count;
      const dip = Math.sin(Math.PI * u) * (.014 + .093 * Math.sin(Math.PI * t));
      mesh.vertices.push([radius * Math.sin(angle), 1 - t + .04 * Math.sin(Math.PI * t) - dip, radius * Math.cos(angle)]);
      if (row && column) {
        const i = mesh.vertices.length - 1;
        const j = i - bands - 1;
        mesh.triangles.push([j - 1, i - 1, j], [j, i - 1, i]);
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const rotY = i * step;
    const color = i % 2 ? '#679951' : '#86ae5e';
    base.push({ shape: 'mesh', mesh, pos: [0, 2.109, 0], size: [2.5, .745, 2.5], color, rotY },
      // The rib slopes from the mast to the rim. A shorter arm braces its midpoint.
      { shape: 'cylinder', pos: [0, 2.868, 0], size: [.033, 1.454, .033], seg: 6, rotX: 121.4, rotY, color: '#aac170' },
      { shape: 'cylinder', pos: [0, 2.014, 0], size: [.036, .807, .036], seg: 6, rotX: 52, rotY, color: '#94613a' });
  }
  // Ferrule and a low wooden lip distinguish the ballast from its contact shadow.
  base.push({ shape: 'cylinder', pos: [0, .137, 0], size: [.834, .034, .834], taper: .94, seg: 12, color: '#b68055' },
    { shape: 'cylinder', pos: [0, .273, 0], size: [.298, .046, .298], taper: .82, seg: 12, color: '#c99055' },
    { shape: 'cylinder', pos: [0, .423, 0], size: [.205, .038, .205], seg: 12, color: '#a87237' });
  base.push({ shape: 'cylinder', pos: [0, 2.82, 0], size: [.208, .064, .208], taper: .62, seg: 12, color: '#e8d499' });
  for (const p of base) {
    if (p.shape === 'mesh' && p.mesh !== mesh) p.color = p.color === '#557a4f' ? '#507e42' : '#679149';
    if (p.shape === 'cylinder' && p.size[1] > 2) p.size = [.096, p.size[1], .096];
  }
  parts.splice(0, parts.length, ...base);
}

/** Contrast piping follows the two hinged sections of the sunflower cushion.
 * The six feet retain their original bearing plane and gain a small sand shoe. */
export function lounger(parts: ModelPart[]): void {
  for (const p of parts) {
    if (p.color === '#eab587') p.color = '#f6d499';
    if (p.color === '#845549') p.color = '#975637';
    if (p.color === '#f59c4d') p.color = '#ffc42c';
  }
  for (const side of [-1, 1]) {
    const x = side * .271;
    parts.push({ shape: 'cylinder', pos: [x, .336, -.529], size: [.018, .582, .018], seg: 6, rotX: 90, color: '#fff3d6' },
      { shape: 'cylinder', pos: [x, .34, .048], size: [.018, .508, .018], seg: 6, rotX: 63.435, color: '#fff3d6' });
    for (const z of [-.55, .015, .55]) {
      parts.push({ shape: 'box', pos: [side * .24, 0, z], size: [.089, .026, .099], color: '#563526' },
        { shape: 'cylinder', pos: [side * .291, .158, z * .97], size: [.036, .008, .036], rotZ: -side * 90, seg: 6, color: '#f7c462' });
    }
  }
}
