import { computePlayerStats } from '../engine/statsAndSynth';
import type { ComputedStats, GameState, InventoryItem } from '../types/game';

const fields = {
  combatPower: '战力', minAtk: '最小攻击', maxAtk: '最大攻击', hp: '生命',
  chakra: '查克拉', speed: '速度', def: '防御', crit: '暴击', hit: '命中',
  dodge: '闪避', const: '韧性', pierce: '破击', block: '格挡', defBreak: '破防',
};

export function EquipComparison({ state, stats, item }: {
  state: GameState; stats: ComputedStats; item: InventoryItem;
}) {
  const next = { ...state };
  if (item.kind === 'equip' && item.slot) {
    next.equippedGear = { ...state.equippedGear, [item.slot]: item.uid };
  } else if (item.kind === 'pet') next.equippedPetUid = item.uid;
  else if (item.kind === 'outfit') {
    next.equippedOutfitUid = item.uid;
    next.collectedOutfitIds = [...new Set([...state.collectedOutfitIds, item.refId])];
  } else return null;

  const after = computePlayerStats(next);
  const keys = (Object.keys(fields) as (keyof typeof fields)[]).filter(k => after[k] !== stats[k]);
  return <div className="gear-delta">
    {keys.length ? '换装后' : '换装后属性不变'}
    {keys.map(k => {
      const delta = Number((after[k] - stats[k]).toFixed(3));
      return <span key={k} className={delta > 0 ? 'gain' : 'loss'}>
        {fields[k]} {delta > 0 ? '+' : ''}{delta}
      </span>;
    })}
  </div>;
}
