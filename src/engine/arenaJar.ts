import { OUTFITS } from '../data/outfits';
import { createOutfitItem } from '../data/itemsAndPets';
import type { GameState } from '../types/game';

export const jarPrices = { arenaPoints: 200, gold: 18 } as const;
export type JarCurrency = keyof typeof jarPrices;
const pool = OUTFITS.filter(o => o.rarity === 'gray');

export function openArenaJar(state: GameState, currency: JarCurrency) {
  const cost = jarPrices[currency];
  if (state[currency] < cost) return null;
  const item = createOutfitItem(pool[Math.floor(Math.random() * pool.length)].id);
  const next = {
    ...state,
    [currency]: state[currency] - cost,
    inventory: [item, ...state.inventory],
    collectedOutfitIds: [...new Set([...state.collectedOutfitIds, item.refId])],
  };
  return { item, next };
}
