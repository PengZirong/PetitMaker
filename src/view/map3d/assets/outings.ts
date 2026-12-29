import { stall } from './market';
import { blossomTent } from './blossom-tent';
import { campsite } from './campsite';
import type { ModelPart } from '../../../config/catalog/model-spec';

const bazaar = 'm:furniture-bazaar-stall';
const food = 'm:furniture-food-stall';
const tent = 'm:decoration-meadow-nap-tent';
export const blossomKey = 'm:decoration-floradise-tent';
export const bonfireKey = 'm:decoration-wildwood-bonfire';

export function campCraft(key: string): boolean {
  return key===tent || key===blossomKey || key===bonfireKey;
}

export function outingCraft(key: string): boolean {
  return key===bazaar || key===food || campCraft(key);
}

export function dressOuting(key: string, parts: ModelPart[]): ModelPart[] {
  if (key===food || key===bazaar) stall(parts,key===bazaar);
  if (key===blossomKey) return blossomTent(parts);
  if (campCraft(key)) return campsite(parts,key===bonfireKey);
  return parts;
}
