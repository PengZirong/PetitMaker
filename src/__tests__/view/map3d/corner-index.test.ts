import { expect, it } from 'vitest';
import { detailedModel } from '../../../view/map3d/assets/craft';
import { indexCorners } from '../../../view/map3d/assets/corner-index';
import { loadModels } from '../../../view/map3d/models/registry';

it('reuses exact cabin corners while preserving normals, paint and depth ranks', async () => {
  const ids = ['building-forest-cabin', 'building-pine-cabin', 'building-peach-cabin'];
  await loadModels(ids);
  for (const id of ids) {
    const geo = detailedModel('m:' + id)!;
    expect(indexCorners(geo), id).toBeGreaterThan(0);
    const expanded = geo.toNonIndexed();
    for (const [name, attr] of Object.entries(geo.attributes)) {
      const data = expanded.getAttribute(name);
      const original = new Uint8Array(attr.array.buffer);
      expect(new Uint8Array(data.array.buffer).every((n,i) => n === original[i])).toBe(true);
    }
    expect(indexCorners(geo)).toBe(0);
    expanded.dispose();
    geo.dispose();
  }
});
