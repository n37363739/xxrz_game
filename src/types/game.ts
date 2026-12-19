export type OutfitRarity = 'gray' | 'blue' | 'orange' | 'gold';

export type WeaponType = 'sharp' | 'blunt' | 'fist';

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
  hairStyle: 'spiky' | 'sasuke' | 'long' | 'bob' | 'bald_band' | 'ponytail' | 'silver_sweep' | 'hollow_horns';
  outfitColor: string;
  accentColor: string;
  skinColor?: string;
  headbandColor?: string;
  eyeStyle?: 'normal' | 'sharingan' | 'byakugan' | 'rinnegan' | 'hollow' | 'sage';
  weaponVisual: 'kunai' | 'katana' | 'zanpakuto' | 'gourd' | 'fan' | 'scythe' | 'fists';
  auraColor?: string;
  customSprite?: string; // Optional path under /assets/custom/outfits/<id>.png
}

export interface OutfitDef {
  id: string;
  name: string;
  title: string;
  series: 'naruto' | 'bleach' | 'espada' | 'original';
  rarity: OutfitRarity;
  synthValue: number; // 28 gray, 35 blue, 42 orange, 50 gold
  weaponPreference: WeaponType;
  // Base stats at +0
  baseStr: number;
  baseAgi: number;
  baseSta: number;
  // Growth per +1 synthesis level
  strGrowth: number;
  agiGrowth: number;
  staGrowth: number;
  // Hidden Base Multiplier Values (BMV) - smaller number = stronger scaling!
  // (Total Stat / BMV) = % bonus to Attack/Speed/HP&Chakra and flat Block/Dodge
  bmvStr: number; // e.g., 6 ~ 22 points per 1% Attack & +1 Block
  bmvAgi: number; // e.g., 6 ~ 22 points per 1% Speed & +1 Dodge
  bmvSta: number; // e.g., 6 ~ 18 points per 1% HP & Chakra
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
  effectTag: string;    // Short UI pill tag e.g. '冰冻控制', '反伤护盾', '连击追伤'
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
  | 'cloak'
  | 'bracer'
  | 'belt'
  | 'boots'
  | 'amulet';

export type EquipQuality = 'white' | 'blue_1s' | 'blue_2s' | 'orange_3s' | 'gold_4s';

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
}

export interface PetDef {
  id: string;
  name: string;
  category: 'beast' | 'dragon' | 'spirit' | 'summon';
  rarity: OutfitRarity;
  synthValue: number; // 30 common, 40 rare/dragon, 50 mythic
  aidSkillName: string;
  aidTriggerChance: number;
  aidDesc: string;
  aidEffect: 'heal' | 'fire_breath' | 'stun_bite' | 'chakra_burn' | 'shield' | 'bleed_claw' | 'dispell';
  auraStat: StatKey;
  auraValue: number;
  color: string;
  emoji: string;
}

export interface ConsumableDef {
  id: string;
  name: string;
  category: 'material' | 'medicine' | 'book' | 'box' | 'ticket';
  rarity: OutfitRarity;
  synthValue: number;
  desc: string;
  priceStones: number;
  icon: string;
}

export interface InventoryItem {
  uid: string;
  kind: 'outfit' | 'equip' | 'pet' | 'gem' | 'consumable';
  refId: string; // OutfitDef.id, PetDef.id, GemDef.id, ConsumableDef.id, or template id
  name: string;
  rarity: OutfitRarity;
  synthValue: number;
  count: number;
  // Outfit/Pet specific
  plusLevel?: number; // +0 ~ +27
  // Equipment specific
  slot?: EquipSlot;
  quality?: EquipQuality;
  levelReq?: number;
  weaponType?: WeaponType;
  baseStatType?: StatKey;
  baseStatVal?: number;
  enhanceLevel?: number; // +0 ~ +16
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
  speed: number; // e.g., 1.25 attacks/sec equivalent
  hit: number;
  dodge: number;
  crit: number;
  const: number;
  pierce: number;
  block: number;
  def: number;
  defBreak: number;
  combatPower: number;
}

// Pockie Ninja 2 Systems
export interface BloodlineDef {
  id: string;
  name: string;
  clan: string;
  rarity: OutfitRarity;
  passiveDesc: string;
  bonuses: Partial<Record<StatKey, number>>;
  specialSkillBoost?: SkillSchool;
  color: string;
}

export interface BloodsoulItem {
  uid: string;
  name: string;
  stat: StatKey;
  level: number;
  value: number;
  rarity: OutfitRarity;
}

export interface ZanpakutoDef {
  id: string;
  name: string;
  owner: string;
  shikaiQuote: string;
  bankaiName: string;
  color: string;
  baseBonuses: Partial<Record<StatKey, number>>;
  combatProcDesc: string;
}

export interface ZanpakutoState {
  activeId: string;
  unlockedIds: string[];
  spiritLevel: number; // 刀灵等级
  refineStats: EquipAffix[]; // 刀灵洗炼词条（可锁词条洗炼）
  bankaiLevel: number; // 卍解等级 1~10（解锁水晶槽）
  crystals: { slot: number; stat: StatKey; value: number }[];
}

export interface HomesteadWorker {
  id: string;
  name: string;
  outfitId: string;
  power: number;
  task: 'mine_stones' | 'brew_chakra' | 'scribble_scrolls';
  assignedAt: number;
}

export interface HomesteadState {
  level: number;
  treeMaturity: number; // 0-100
  lastHarvestAt: number;
  workers: HomesteadWorker[];
}

export interface MapZone {
  id: string;
  name: string;
  minLevel: number;
  bg: 'angel_city' | 'forest_arena' | 'las_noches';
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

export interface ValhallaStage {
  id: string;
  name: string;
  levelReq: number;
  desc: string;
  waves: EnemyTemplate[][];
  setDropName: string;
  stoneReward: number;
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
  village: '火之村' | '风之村' | '水之村' | '雷之村' | '土之村';
  level: number;
  exp: number;
  stones: number;       // 石子（主货币）
  coupons: number;      // 礼券（单机免费掉落，原商城券）
  gold: number;         // 金子（BOSS/爬塔/竞技场掉落）
  staminaPts: number;   // 行动值 / 体力
  maxStaminaPts: number;

  // Equipped Loadout
  equippedOutfitUid: string;
  equippedPetUid: string | null;
  equippedGear: Partial<Record<EquipSlot, string>>; // EquipSlot -> InventoryItem.uid
  equippedSkills: string[]; // Max 6 SkillDef.id
  unlockedSkills: string[]; // All 40 unlockable or learned via skill scrolls
  schoolMasteryLevels: Record<SkillSchool, number>; // 10 passive masteries Lv.1~20

  // Inventory
  inventory: InventoryItem[];

  // Pockie Ninja 2 Systems
  activeBloodlineId: string | null;
  unlockedBloodlines: string[];
  bloodlineLevels: Record<string, number>;
  equippedBloodsouls: BloodsoulItem[];
  zanpakuto: ZanpakutoState;
  homestead: HomesteadState;

  // Progression & Modes
  currentZoneId: string;
  afkStartedAt: number | null;
  lastSavedAt: number;
  lasNochesFloor: number;      // Highest cleared floor (1 ~ 170)
  arenaRank: number;           // Rank #1 ~ #50
  arenaPoints: number;
  defeatedBossIds: string[];
  collectedOutfitIds: string[]; // 图鉴收集属性加成

  // Settings & GM
  battleSpeed: 1 | 2 | 4;
  gm: GMConfig;
}
