import {
  createConsumableItem,
  createGemItem,
  createOutfitItem,
  createPetItem,
  generateEquipment,
} from '../data/itemsAndPets';
import { SKILLS } from '../data/skills';
import { WORLD_ZONES, villageToSceneId } from '../data/worlds';
import type { EquipQuality, GameState, InventoryItem, SkillSchool, VillageId } from '../types/game';
import { expForNextLevel } from './statsAndSynth';

const SAVE_KEY_PREFIX = 'xxrz_pn1_save_v3_slot_';
const ACTIVE_SLOT_KEY = 'xxrz_pn1_active_slot_v3';

export function createInitialGameState(
  slotIndex = 1,
  playerName = '木叶新星',
  village: VillageId = '火之村'
): GameState {
  const starterOutfit = createOutfitItem('naruto_classic', 1);
  const grayOutfit = createOutfitItem('little_jun', 0);
  const leeOutfit = createOutfitItem('rock_lee', 0);
  const starterPet = createPetItem('riceball_pet', 0);
  const sparePet30 = createPetItem('sunflower_pet', 0);

  const starterWeapon = generateEquipment(5, 'blue_2s', 'weapon', undefined, { forcedWeaponType: 'sharp' });
  const starterArmor = generateEquipment(5, 'blue_1s', 'armor');
  const starterHelm = generateEquipment(5, 'blue_1s', 'helm');
  const starterRing = generateEquipment(5, 'blue_1s', 'ring');
  const spare1sA = generateEquipment(5, 'blue_1s', 'boots');
  const spare2sA = generateEquipment(5, 'blue_2s', 'bracer');
  const unidMistery = generateEquipment(8, 'orange_3s', 'amulet', undefined, { unidentified: true });

  const inventory: InventoryItem[] = [
    starterOutfit,
    grayOutfit,
    leeOutfit,
    starterPet,
    sparePet30,
    starterWeapon,
    starterArmor,
    starterHelm,
    starterRing,
    spare1sA,
    spare2sA,
    unidMistery,
    createConsumableItem('boss_permit', 1), // 2011原版野外挑战场景BOSS通行证
    createConsumableItem('anon_card', 2), // 30宠 + 名片×2 = 100% 食腐秃鹰！
    createConsumableItem('watermelon', 2), // 经典大西瓜催化物
    createConsumableItem('red_chili', 1),  // 辣椒 + 装备×2 = 经验之印
    createConsumableItem('small_hp_potion', 5),
    createConsumableItem('small_ck_potion', 5),
    createConsumableItem('healing_capsule', 3),
    createConsumableItem('onigiri', 4),
    createConsumableItem('fresh_beer', 2),
    createConsumableItem('chakra_candy', 2),
    createConsumableItem('enhance_stone', 6),
    createConsumableItem('recast_talisman', 4),
    createConsumableItem('lucky_gem', 1),
    createConsumableItem('icha_page_1', 1),
    createConsumableItem('icha_page_2', 1),
    createGemItem('gem_str_1', 2),
    createGemItem('gem_agi_1', 2),
    createGemItem('gem_crit_1', 2),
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
    version: 3,
    slotIndex,
    playerName,
    village,
    level: 5,
    exp: 35,
    stones: 8800,
    coupons: 300,
    gold: 150,
    medals: 60, // Enough to immediately smash 小学生彩罐 in Arena!
    staminaPts: 100,
    maxStaminaPts: 100,
    equippedOutfitUid: starterOutfit.uid,
    equippedPetUid: starterPet.uid,
    equippedGear: {
      weapon: starterWeapon.uid,
      armor: starterArmor.uid,
      helm: starterHelm.uid,
      ring: starterRing.uid,
    },
    equippedSkills: ['rasengan', 'gale_palm', 'great_strength', 'balsam', 'mud_wall', 'pre_healing'],
    unlockedSkills: SKILLS.map((s) => s.id),
    schoolMasteryLevels: mastery,
    inventory,
    wardrobe: [],
    activeScene: villageToSceneId(village),
    currentZoneId: 'whispering_forest',
    afkStartedAt: null,
    lastSavedAt: Date.now(),
    lasNochesFloor: 0,
    lasNochesActiveFloor: 0,
    lasNochesPendingExp: 0,
    fauxBodies: 2,
    valhallaDailyLeft: 3,
    hallTraining: null,
    consignedItems: [],
    tournamentWins: 0,
    arenaRank: 13,
    arenaPoints: 52, // 小学四年级 (小四)
    arenaWinStreak: 0,
    arenaDefeatedIds: [],
    servants: [
      {
        id: 'srv_init_konohamaru',
        name: '逃课学徒·木叶丸',
        title: '学前班手下',
        outfitId: 'little_jun',
        level: 3,
        capturedAt: Date.now() - 600_000,
        lastInteractedAt: 0,
        mood: '正在替老大擦拭庖丁刃…',
      },
    ],
    defeatedBossIds: [],
    collectedOutfitIds: ['naruto_classic', 'little_jun', 'rock_lee'],
    questCounters: {
      monstersDefeated: 0,
      explorationsCount: 0,
      cardFlipsCount: 0,
      jarsSmashed: 0,
      synthsCount: 0,
      arenaWins: 0,
      forgesCount: 0,
      servantsInteracted: 0,
    },
    claimedQuestIds: [],
    soundEnabled: true,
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
  try {
    const raw = localStorage.getItem(ACTIVE_SLOT_KEY);
    const parsed = raw ? Number(raw) : 1;
    return [1, 2, 3].includes(parsed) ? parsed : 1;
  } catch {
    return 1;
  }
}

export function setActiveSlotIndex(slot: number) {
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
  } catch {
    // Ignore sandboxed storage restriction
  }
}

export function loadSlotSummary(slot: number): { exists: boolean; label: string } {
  try {
    const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${slot}`);
    if (!raw) return { exists: false, label: `存档位 #${slot}（空白档）` };
    const data = JSON.parse(raw) as GameState;
    return {
      exists: true,
      label: `存档#${slot}：${data.playerName} (${data.village} Lv.${data.level} · 虚夜宫${data.lasNochesFloor}层)`,
    };
  } catch {
    return { exists: false, label: `存档位 #${slot}（空白档）` };
  }
}

export function saveGameToLocal(state: GameState) {
  try {
    const updated: GameState = { ...state, lastSavedAt: Date.now() };
    localStorage.setItem(`${SAVE_KEY_PREFIX}${state.slotIndex}`, JSON.stringify(updated));
    setActiveSlotIndex(state.slotIndex);
  } catch {
    // Ignore sandboxed storage restriction
  }
}

export function loadGameFromLocal(slot: number): GameState {
  try {
    const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${slot}`);
    if (!raw) {
      const fresh = createInitialGameState(slot);
      saveGameToLocal(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const fallback = createInitialGameState(slot, parsed.playerName ?? '木叶新星', parsed.village ?? '火之村');
    // Migrate any legacy 'cloak' items/equippedGear seamlessly to 'ring'
    const migratedInv = Array.isArray(parsed.inventory)
      ? parsed.inventory.map((it) => (it.slot === 'cloak' ? { ...it, slot: 'ring' as const } : it))
      : fallback.inventory;
    const migratedGear = { ...(parsed.equippedGear ?? fallback.equippedGear) };
    if (migratedGear.cloak && !migratedGear.ring) {
      migratedGear.ring = migratedGear.cloak;
    }
    delete migratedGear.cloak;
    return {
      ...fallback,
      ...parsed,
      slotIndex: slot,
      activeScene: parsed.activeScene ?? villageToSceneId(parsed.village ?? '火之村'),
      inventory: migratedInv,
      wardrobe: Array.isArray(parsed.wardrobe) ? parsed.wardrobe : [],
      fauxBodies: typeof parsed.fauxBodies === 'number' ? parsed.fauxBodies : 2,
      lasNochesActiveFloor: typeof parsed.lasNochesActiveFloor === 'number' ? parsed.lasNochesActiveFloor : 0,
      lasNochesPendingExp: typeof parsed.lasNochesPendingExp === 'number' ? parsed.lasNochesPendingExp : 0,
      valhallaDailyLeft: typeof parsed.valhallaDailyLeft === 'number' ? parsed.valhallaDailyLeft : 3,
      hallTraining: parsed.hallTraining ?? null,
      consignedItems: Array.isArray(parsed.consignedItems) ? parsed.consignedItems : [],
      tournamentWins: typeof parsed.tournamentWins === 'number' ? parsed.tournamentWins : 0,
      arenaDefeatedIds: Array.isArray(parsed.arenaDefeatedIds) ? parsed.arenaDefeatedIds : [],
      equippedGear: migratedGear,
      questCounters: {
        ...fallback.questCounters,
        ...(parsed.questCounters ?? {}),
      },
      servants: Array.isArray(parsed.servants) ? parsed.servants : fallback.servants,
      claimedQuestIds: Array.isArray(parsed.claimedQuestIds) ? parsed.claimedQuestIds : [],
    };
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

  const battles = Math.max(1, Math.floor(cappedSeconds / 12));
  const expGained = Math.round(battles * avgMon.expReward * 0.78);
  const stonesGained = Math.round(battles * avgMon.stoneReward * 0.78);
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
    itemsCount: dropCount,
  };
}
