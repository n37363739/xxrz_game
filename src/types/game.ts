import type { SceneBgKey } from '../assets/spriteRegistry';

// Authentic 《小小忍者》1 (Pockie Ninja 1) rarity tiers:
// Outfits are strictly Gray (27), Blue (35), Orange (42);
// Equipment/Sets add Gold (4S) and Green (Valhalla/Arena Sets).
export type OutfitTier = 'gray' | 'blue' | 'orange';
export type ItemRarity = 'gray' | 'blue' | 'orange' | 'gold' | 'green';

export type WeaponType = 'sharp' | 'blunt' | 'fist';

export type VillageId = '火之村' | '水之村' | '风之村' | '雷之村' | '土之村';

export type SkillSchool =
  | 'fire'
  | 'water'
  | 'earth'
  | 'thunder'
  | 'wind'
  | 'taijutsu'
  | 'tools'
  | 'illusion'
  | 'healing'
  | 'seal';

export type SkillTrigger =
  | 'battle_start'      // 开场发动（日落、酒、飞雷神、天之咒印、雾隐）
  | 'before_turn'       // 自己行动前发动（热血、引爆粘土、瞬步、网、尾兽之心）
  | 'on_turn'           // 自己行动时发动（火球、结晶之刃、千鸟、莲花术、炸弹、暗杀、螺旋丸、怪力、五行封印、尸鬼封尽、色诱术、查克拉手术刀、八卦掌）
  | 'on_damaged'        // 受伤害时发动（凤仙火之花、风沙阵、土流壁、八门遁甲、创造再生、阴愈伤灭、祈祷、替身术）
  | 'before_enemy_turn' // 敌人行动前发动（大瀑布、土流大河、静电结界）
  | 'after_attack';     // 攻击追加技能（土牢、落雷、烈风掌、傀儡、奈落见术、黑暗行）

export interface AvatarVisual {
  hairColor: string;
  outfitColor: string;
  accentColor: string;
  auraColor?: string;
}

export interface OutfitDef {
  id: string;
  name: string;
  title: string;
  series: 'naruto' | 'bleach' | 'espada' | 'original';
  rarity: OutfitTier;
  synthValue: number; // Original PN1: 27 gray, 35 blue, 42 orange
  weaponPreference: WeaponType;
  // Base stats at +0
  baseStr: number;
  baseAgi: number;
  baseSta: number;
  // Growth bracket (+X) shown next to outfit stats in PN1, e.g. 力量 24 (+1.25)
  strGrowth: number;
  agiGrowth: number;
  staGrowth: number;
  // Hidden Base Multiplier Values (BMV) - smaller number = higher % conversion!
  // Every bmvStr points of STR = +1% Attack & +1 Block
  // Every bmvAgi points of AGI = +1% Speed & +1 Dodge
  // Every bmvSta points of STA = +1% HP & Chakra
  bmvStr: number;
  bmvAgi: number;
  bmvSta: number;
  specialtySchool: SkillSchool;
  specialtyBonusDesc: string;
  lore: string;
  visual: AvatarVisual;
}

export interface SkillDef {
  id: string;
  name: string;
  school: SkillSchool;
  trigger: SkillTrigger;
  procChance: number;   // Base trigger rate 0-100
  chakraCost: number;   // Chakra consumed
  cooldown: number;     // Turns cooldown
  damageMult?: number;  // Percentage of base attack (e.g., 1.8 = 180%)
  desc: string;
  effectTag: string;    // Short UI tag e.g. '冰封双倍', '反伤60%', '连击追伤'
  iconColor: string;
  iconSymbol: string;
}

export interface BuildPreset {
  id: string;
  name: string;
  archetype: string;
  recommendedOutfitIds: string[];
  skills: string[]; // up to 6 skill IDs
  desc: string;
}

export type EquipSlot =
  | 'weapon'
  | 'helm'
  | 'armor'
  | 'ring'
  | 'cloak'
  | 'bracer'
  | 'belt'
  | 'boots'
  | 'amulet';

export type EquipQuality = 'white' | 'blue_1s' | 'blue_2s' | 'orange_3s' | 'gold_4s' | 'green_set';

export type StatKey =
  | 'str'
  | 'agi'
  | 'sta'
  | 'minAtk'
  | 'maxAtk'
  | 'speed'
  | 'hp'
  | 'chakra'
  | 'hit'
  | 'dodge'
  | 'crit'
  | 'const'
  | 'pierce'
  | 'block'
  | 'def'
  | 'defBreak';

export interface EquipAffix {
  id: string;
  stat: StatKey;
  value: number;
  locked?: boolean;
}

export interface GemDef {
  id: string;
  name: string;
  level: number;
  stat: StatKey;
  value: number;
  color: string;
  synthValue: number;
  spriteKey: string;
}

export interface PetDef {
  id: string;
  name: string;
  // PN1 3-stage evolution names (+0 幼年 -> +9 成长 -> +18 究极)
  stageNames: [string, string, string];
  category: 'artificial' | 'plant' | 'beast' | 'summon' | 'dragon' | 'tailed_beast';
  rarity: OutfitTier;
  synthValue: number; // PN1: 30 wild/artificial/plant/beast, 40 summon/dragon/tailed
  aidSkillName: string;
  aidTriggerChance: number;
  aidDesc: string;
  aidEffect: 'heal' | 'fire_breath' | 'stun_bite' | 'chakra_burn' | 'shield' | 'bleed_claw' | 'dispell';
  auraStat: StatKey;
  auraValue: number;
  color: string;
}

export type PetFoodGroup = '药材' | '蔬果' | '谷物' | '肉类' | '甜点' | '其他';

export interface ConsumableDef {
  id: string;
  name: string;
  category: 'material' | 'medicine' | 'book' | 'box' | 'ticket';
  rarity: ItemRarity;
  synthValue: number;
  desc: string;
  priceStones: number;
  priceCoupons?: number;
  spriteKey: string;
  satiety?: number;
  foodGroup?: PetFoodGroup;
  iconType:
    | 'lucky_gem'
    | 'enhance_stone'
    | 'talisman'
    | 'drill'
    | 'card'
    | 'watermelon'
    | 'chili'
    | 'onigiri'
    | 'potion'
    | 'elixir'
    | 'scroll_page'
    | 'book'
    | 'exp_seal'
    | 'pet_egg'
    | 'jar_ticket'
    | 'outfit_box_blue'
    | 'outfit_box_orange'
    | 'reset_stone';
}

export interface InventoryItem {
  uid: string;
  kind: 'outfit' | 'equip' | 'pet' | 'gem' | 'consumable';
  refId: string;
  name: string;
  rarity: ItemRarity;
  synthValue: number;
  count: number;
  iconKey?: string;
  // Outfit/Pet synthesis enhancement (+0 ~ +27)
  plusLevel?: number;
  petSatiety?: number;
  learnedPetSkills?: string[];
  // Equipment specific
  slot?: EquipSlot;
  quality?: EquipQuality;
  levelReq?: number;
  weaponType?: WeaponType;
  baseStatType?: StatKey;
  baseStatVal?: number;
  enhanceLevel?: number; // +0 ~ +16
  unidentified?: boolean; // 原版黑忍具店/野外掉落未鉴定装备
  enchantBonus?: { stat: StatKey; value: number }; // 铸造屋【附魔】加成
  affixes?: EquipAffix[];
  maxSockets?: number;
  gems?: string[]; // GemDef.id[]
  setId?: string;
}

export interface ComputedStats {
  level: number;
  str: number;
  agi: number;
  sta: number;
  strMultPct: number;
  agiMultPct: number;
  staMultPct: number;
  minAtk: number;
  maxAtk: number;
  hp: number;
  chakra: number;
  speed: number;
  hit: number;
  dodge: number;
  crit: number;
  const: number;
  pierce: number;
  block: number;
  def: number;
  defBreak: number;
  damageReductionPct: number; // 火之村减伤特性
  combatPower: number;
}

export interface MapZone {
  id: string;
  name: string;
  minLevel: number;
  bg: SceneBgKey;
  mapX: number; // Percentage coordinate on World Map (0-100)
  mapY: number;
  desc: string;
  monsters: EnemyTemplate[];
  dropRarityWeights: Record<EquipQuality, number>;
}

export interface EnemyTemplate {
  id: string;
  name: string;
  title: string;
  level: number;
  outfitId: string;
  plusLevel: number;
  hp: number;
  chakra: number;
  minAtk: number;
  maxAtk: number;
  speed: number;
  hit: number;
  dodge: number;
  crit: number;
  const: number;
  pierce: number;
  block: number;
  def: number;
  defBreak: number;
  skills: string[];
  petId?: string;
  expReward: number;
  stoneReward: number;
  isBoss?: boolean;
}

export interface ValhallaStronghold {
  index: number;
  name: string;
  levelRange: string;
  xPct: number;
  yPct: number;
  enemies: EnemyTemplate[];
}

export interface ValhallaStage {
  id: string;
  name: string;
  shortName?: string;
  levelReq: number;
  bg: SceneBgKey;
  hubPos?: { xPct: number; yPct: number };
  desc: string;
  bossName?: string;
  expReward?: number;
  waves: EnemyTemplate[][];
  strongholds?: ValhallaStronghold[];
  setDropName: string;
  setId: string;
  stoneReward: number;
}

export type ActiveSceneId =
  | 'angel_city'
  | 'fire_village'
  | 'wind_village'
  | 'water_village'
  | 'lightning_village'
  | 'earth_village'
  | 'demon_city'
  | 'valhalla_hub'
  | 'las_noches_exterior'
  | 'field_zone';

export interface HallTrainingSession {
  startedAt: number;
  durationHours: number;
  enhanced: boolean;
  expReward: number;
}

export interface ConsignedListing {
  id: string;
  item: InventoryItem;
  priceStones: number;
  priceGold: number;
  listedAt: number;
}

// Authentic PN1 Slave/Apprentice Capture system (竞技场手下败将抓捕互动)
export interface CapturedServant {
  id: string;
  name: string;
  title: string;
  outfitId: string;
  level: number;
  capturedAt: number;
  lastInteractedAt: number;
  mood: string;
}

export interface QuestCounters {
  monstersDefeated: number;
  explorationsCount: number;
  cardFlipsCount: number;
  jarsSmashed: number;
  synthsCount: number;
  arenaWins: number;
  forgesCount: number;
  servantsInteracted: number;
}

export interface GMConfig {
  enabled: boolean;
  alwaysSynthSuccess: boolean;
  infiniteChakraInBattle: boolean;
  tripleDropRate: boolean;
}

export interface GameState {
  version: number;
  slotIndex: number;
  playerName: string;
  village: VillageId;
  level: number;
  exp: number;
  stones: number;       // 石子（主货币）
  coupons: number;      // 礼券（绑定点券）
  gold: number;         // 金子（打BOSS/竞技/任务获得）
  medals: number;       // 竞技场奖牌（用于砸罐子 & 军衔）
  staminaPts: number;   // 行动力 VP（野外探索/打怪消耗）
  maxStaminaPts: number;

  // Equipped Loadout
  equippedOutfitUid: string;
  equippedPetUid: string | null;
  equippedGear: Partial<Record<EquipSlot, string>>;
  equippedSkills: string[]; // Max 6 SkillDef.id
  unlockedSkills: string[];
  schoolMasteryLevels: Record<SkillSchool, number>;

  // Inventory & Wardrobe (我的衣柜)
  inventory: InventoryItem[];
  wardrobe: InventoryItem[];

  // Progression & PN1 Modes
  activeScene?: ActiveSceneId;       // 当前所处主场景（天使城/五大忍村/恶魔城/英灵殿/虚夜宫外圈/野外地图）
  currentZoneId: string;
  afkStartedAt: number | null;
  lastSavedAt: number;
  lasNochesFloor: number;            // 恶魔城/虚夜宫历史最高层数 (0 ~ 150)
  lasNochesActiveFloor?: number;     // 当前轮次虚夜宫已闯到的层数 (0 = 未进入)
  lasNochesPendingExp?: number;      // 当前轮次虚夜宫累积待领经验池
  fauxBodies: number;                // 虚夜宫替身义骸数量
  valhallaDailyLeft?: number;        // 英灵殿每日剩余进入次数 (默认 3)
  hallTraining?: HallTrainingSession | null; // 主城训练大厅离线修炼
  consignedItems?: ConsignedListing[];       // 交易市场我的寄售
  tournamentWins?: number;           // 世界比武大会夺冠次数
  arenaRank: number;                 // 竞技场排名 #1 ~ #30
  arenaPoints: number;               // 军阶积分（学前班→小学→初中→高中→博士）
  arenaWinStreak: number;            // 连胜次数
  arenaDefeatedIds: string[];        // 本轮竞技场已击败盖章对手
  servants: CapturedServant[];       // 奴隶/手下栏（最多3名）
  defeatedBossIds: string[];
  collectedOutfitIds: string[];      // 外套录图鉴收集

  // Ninja Log & Quests
  questCounters: QuestCounters;
  claimedQuestIds: string[];

  // Audio & Battle Settings & GM
  soundEnabled: boolean;
  battleSpeed: 1 | 2 | 4;
  gm: GMConfig;
}
