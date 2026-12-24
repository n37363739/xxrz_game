import { OUTFIT_MAP } from '../data/outfits';
import {
  PET_MAP,
  createConsumableItem,
  createGemItem,
  createOutfitItem,
  createPetItem,
  generateEquipment,
} from '../data/itemsAndPets';
import { SKILLS } from '../data/skills';
import { WORLD_ZONES } from '../data/worlds';
import type { EquipQuality, GameState, InventoryItem, SkillSchool } from '../types/game';
import { expForNextLevel } from './statsAndSynth';

const SAVE_KEY_PREFIX = 'xxrz_classic_save_v1_slot_';
const ACTIVE_SLOT_KEY = 'xxrz_standalone_active_slot';

export function createInitialGameState(
  slotIndex = 1,
  playerName = '木叶新星',
  village: GameState['village'] = '火之村'
): GameState {
  const starterOutfit = createOutfitItem('naruto_classic', 1);
  const grayOutfit = createOutfitItem('little_jun', 0);
  const starterPet = createPetItem('riceball_pet', 0);
  const sparePet30 = createPetItem('sunflower_pet', 0);

  const starterWeapon = generateEquipment(1, 'blue_2s', 'weapon');
  starterWeapon.weaponType = 'sharp';
  const starterArmor = generateEquipment(1, 'blue_1s', 'armor');
  const spare1sA = generateEquipment(1, 'blue_1s', 'helm');
  const spare1sB = generateEquipment(1, 'blue_1s', 'boots');
  const spare2sA = generateEquipment(1, 'blue_2s', 'bracer');
  const spare2sB = generateEquipment(1, 'blue_2s', 'cloak');

  const inventory: InventoryItem[] = [
    starterOutfit,
    grayOutfit,
    starterPet,
    sparePet30,
    starterWeapon,
    starterArmor,
    spare1sA,
    spare1sB,
    spare2sA,
    spare2sB,
    createConsumableItem('anon_card', 2), // Ready to test 30Pet + Card + Card = 100% Vulture!
    createConsumableItem('onigiri', 3),
    createConsumableItem('enhance_stone', 6),
    createConsumableItem('recast_talisman', 4),
    createConsumableItem('lucky_gem', 1),
    createConsumableItem('icha_page_1', 1),
    createConsumableItem('icha_page_2', 1),
    createGemItem('gem_str_1', 2),
    createGemItem('gem_agi_1', 2),
  ];

  const mastery: Record<SkillSchool, number> = {
    fire: 1,
    water: 1,
    earth: 1,
    thunder: 1,
    wind: 2,
    taijutsu: 1,
    tools: 1,
    illusion: 1,
    healing: 1,
    seal: 1,
  };

  return {
    version: 1,
    slotIndex,
    playerName,
    village,
    level: 5,
    exp: 0,
    stones: 6800,
    coupons: 260,
    gold: 120,
    staminaPts: 100,
    maxStaminaPts: 100,
    equippedOutfitUid: starterOutfit.uid,
    equippedPetUid: starterPet.uid,
    equippedGear: {
      weapon: starterWeapon.uid,
      armor: starterArmor.uid,
    },
    equippedSkills: ['rasengan', 'gale_palm', 'great_strength', 'balsam', 'mud_wall', 'pre_healing'],
    unlockedSkills: SKILLS.map((s) => s.id),
    schoolMasteryLevels: mastery,
    inventory,
    currentZoneId: 'angel_outskirts',
    afkStartedAt: null,
    lastSavedAt: Date.now(),
    lasNochesFloor: 0,
    arenaRank: 13,
    arenaPoints: 0,
    defeatedBossIds: [],
    collectedOutfitIds: ['naruto_classic', 'little_jun'],
    battleSpeed: 2,
    gm: {
      enabled: false,
      alwaysSynthSuccess: false,
      infiniteChakraInBattle: false,
      tripleDropRate: false,
    },
  };
}

export function getActiveSlotIndex(): number {
  const raw = localStorage.getItem(ACTIVE_SLOT_KEY);
  const parsed = raw ? Number(raw) : 1;
  return [1, 2, 3].includes(parsed) ? parsed : 1;
}

export function setActiveSlotIndex(slot: number) {
  localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
}

export function loadSlotSummary(slot: number): { exists: boolean; label: string } {
  const raw = readSlot(slot);
  if (!raw) return { exists: false, label: `存档位 #${slot}（空档位）` };
  try {
    const data = JSON.parse(raw) as GameState;
    return {
      exists: true,
      label: `存档#${slot}：${data.playerName} (Lv.${data.level} · 虚夜宫${data.lasNochesFloor}层)`,
    };
  } catch {
    return { exists: false, label: `存档位 #${slot}（数据损坏）` };
  }
}

export function saveGameToLocal(state: GameState) {
  const updated: GameState = { ...state, lastSavedAt: Date.now() };
  localStorage.setItem(`${SAVE_KEY_PREFIX}${state.slotIndex}`, JSON.stringify(updated));
  setActiveSlotIndex(state.slotIndex);
}

export function loadGameFromLocal(slot: number): GameState {
  const raw = readSlot(slot);
  if (!raw) {
    const fresh = createInitialGameState(slot);
    saveGameToLocal(fresh);
    return fresh;
  }
  try {
    const parsed = JSON.parse(raw) as GameState;
    parsed.slotIndex = slot;
    return migrateClassicSave(parsed);
  } catch {
    return createInitialGameState(slot);
  }
}

export function addExpAndLevelUp(
  state: GameState,
  gainedExp: number
): { nextLevel: number; nextExp: number; leveledUp: number } {
  let lv = state.level;
  let exp = state.exp + gainedExp;
  let ups = 0;
  while (lv < 100 && exp >= expForNextLevel(lv)) {
    exp -= expForNextLevel(lv);
    lv++;
    ups++;
  }
  return { nextLevel: lv, nextExp: exp, leveledUp: ups };
}

export function rollZoneEquipQuality(
  weights: Record<EquipQuality, number>,
  tripleRate = false
): EquipQuality {
  const w = { ...weights };
  if (tripleRate) {
    w.orange_3s *= 3;
    w.gold_4s = Math.max(8, w.gold_4s * 3);
  }
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const [q, val] of Object.entries(w) as [EquipQuality, number][]) {
    r -= val;
    if (r <= 0) return q;
  }
  return 'blue_1s';
}

export function settleAfkRewards(
  state: GameState,
  fromTimestamp: number
): {
  updatedState: GameState;
  seconds: number;
  expGained: number;
  stonesGained: number;
  itemsCount: number;
} {
  const now = Date.now();
  const cappedSeconds = Math.min(86400, Math.max(5, Math.floor((now - fromTimestamp) / 1000)));
  const zone = WORLD_ZONES.find((z) => z.id === state.currentZoneId) ?? WORLD_ZONES[0];
  const avgMon = zone.monsters[Math.min(zone.monsters.length - 1, 1)];

  // 1 simulated battle every 12 seconds
  const battles = Math.max(1, Math.floor(cappedSeconds / 12));
  const expGained = Math.round(battles * avgMon.expReward * 0.75);
  const stonesGained = Math.round(battles * avgMon.stoneReward * 0.75);
  const dropCount = Math.min(8, Math.floor(battles / 4));

  const newDrops: InventoryItem[] = [];
  for (let i = 0; i < dropCount; i++) {
    const q = rollZoneEquipQuality(
      zone.dropRarityWeights,
      state.gm.enabled && state.gm.tripleDropRate
    );
    newDrops.push(generateEquipment(state.level, q));
  }

  const lvRes = addExpAndLevelUp(state, expGained);
  const updatedState: GameState = {
    ...state,
    level: lvRes.nextLevel,
    exp: lvRes.nextExp,
    stones: state.stones + stonesGained,
    inventory: [...newDrops, ...state.inventory].slice(0, 120),
    afkStartedAt: null,
    lastSavedAt: now,
  };

  return {
    updatedState,
    seconds: cappedSeconds,
    expGained,
    stonesGained,
    itemsCount: newDrops.length,
  };
}

// New writes never overwrite a mixed-edition save.
function readSlot(slot: number) {
  return localStorage.getItem(`${SAVE_KEY_PREFIX}${slot}`) ??
    localStorage.getItem(`xxrz_standalone_save_v1_slot_${slot}`);
}

export function migrateClassicSave(input: GameState): GameState {
  const state = { ...input };
  for (const key of ['activeBloodlineId', 'unlockedBloodlines', 'bloodlineLevels',
    'equippedBloodsouls', 'zanpakuto', 'homestead']) {
    Reflect.deleteProperty(state, key);
  }
  state.inventory = input.inventory.filter(item =>
    item.kind === 'outfit' ? Object.hasOwn(OUTFIT_MAP, item.refId) :
    item.kind === 'pet' ? Object.hasOwn(PET_MAP, item.refId) : true);
  const outfits = state.inventory.filter(i => i.kind === 'outfit');
  const equipped = outfits.find(i => i.uid === input.equippedOutfitUid) ??
    outfits[0] ?? createOutfitItem('little_jun');
  if (!outfits.length) state.inventory.push(equipped);
  state.equippedOutfitUid = equipped.uid;
  if (!state.inventory.some(i => i.kind === 'pet' && i.uid === input.equippedPetUid)) {
    state.equippedPetUid = null;
  }
  state.collectedOutfitIds = [...new Set([...input.collectedOutfitIds, equipped.refId])]
    .filter(id => Object.hasOwn(OUTFIT_MAP, id));
  return state;
}
