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
  base.push({ shape: 'cylinder', pos: [0, 2.82, 0], size: [.208, .064, .208], taper: .62, seg: 12, color: '#e8d499' });
  for (const p of base) {
    if (p.shape === 'mesh' && p.mesh !== mesh) p.color = p.color === '#557a4f' ? '#507e42' : '#679149';
    if (p.shape === 'cylinder' && p.size[1] > 2) p.size = [.096, p.size[1], .096];
  }
  parts.splice(0, parts.length, ...base);
}
