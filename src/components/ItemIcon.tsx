import type { InventoryItem } from '../types/game';
import { GEM_MAP } from '../data/itemsAndPets';

// Each atlas is four rows of four, read left to right.
const icons = [
  'weapon', 'helm', 'armor', 'cloak', 'bracer', 'belt', 'boots', 'amulet',
  'lucky_gem', 'enhance_stone', 'recast_talisman', 'socket_drill',
  'anon_card', 'onigiri', 'konoha_potion', 'toad_elixir',
  'exp_seal', 'icha_page_1', 'icha_page_2', 'icha_page_3',
  'icha_volume', 'pet_egg_30', 'blue_outfit_box', 'orange_outfit_box',
  'riceball_pet', 'sunflower_pet', 'bat_pet', 'vulture_pet',
  'gamabunta_pet', 'ice_dragon_pet', 'katsuyu_pet', 'yoruichi_cat',
  'gem_str_1', 'gem_agi_1', 'gem_sta_1', 'gem_crit_1', 'gem_dodge_1', 'gem_hit_1',
  'gem_str_3', 'gem_agi_3', 'gem_sta_3', 'gem_crit_3', 'gem_dodge_3', 'gem_hit_3',
  'robe_gray', 'robe_blue', 'robe_orange', 'arena_jar',
];

export function ItemIcon({ item, size = 36 }: { item: InventoryItem | string; size?: number }) {
  const id = typeof item === 'string' ? item :
    item.kind === 'outfit' ? 'robe_' + item.rarity : item.slot ?? item.refId;
  const index = icons.indexOf(id);
  const gem = GEM_MAP[id];
  const cell = index < 0 ? 8 : index % 16;
  return <span aria-hidden="true" className={index >= 32 ? 'item-icon treasures' : index >= 16 ? 'item-icon extras' : 'item-icon'}
    style={{
      width: size, height: size, borderColor: gem?.color,
      backgroundPosition: `${cell % 4 * 100 / 3}% ${Math.floor(cell / 4) * 100 / 3}%`,
    }} />;
}
