import type {
  BloodlineDef,
  ConsumableDef,
  EquipAffix,
  EquipQuality,
  EquipSlot,
  GemDef,
  InventoryItem,
  OutfitRarity,
  PetDef,
  StatKey,
  WeaponType,
  ZanpakutoDef,
} from '../types/game';

export const STAT_LABELS: Record<StatKey, string> = {
  str: '力量',
  agi: '敏捷',
  sta: '耐力',
  minAtk: '最小攻击',
  maxAtk: '最大攻击',
  speed: '速度加成',
  hp: '最大生命',
  chakra: '最大查克拉',
  hit: '命中',
  dodge: '闪避',
  crit: '暴击',
  const: '韧性(防暴)',
  pierce: '破击(破格挡)',
  block: '格挡',
  def: '防御',
  defBreak: '破防',
};

export const EQUIP_SLOT_LABELS: Record<EquipSlot, { name: string; icon: string }> = {
  weapon: { name: '武器', icon: '⚔️' },
  helm: { name: '护额/头饰', icon: '🎗️' },
  armor: { name: '忍装/死霸装', icon: '🥋' },
  cloak: { name: '披风/羽织', icon: '🧥' },
  bracer: { name: '护腕/笼手', icon: '🧤' },
  belt: { name: '忍具袋/腰带', icon: '腰' },
  boots: { name: '木叶战靴', icon: '🥾' },
  amulet: { name: '勾玉护符', icon: '📿' },
};

// ================= 宠物图鉴（还原 30/40/50 合成价值体系） =================
export const PETS: PetDef[] = [
  {
    id: 'riceball_pet',
    name: '饭团宝宝',
    category: 'spirit',
    rarity: 'gray',
    synthValue: 30,
    aidSkillName: '饭团应援',
    aidTriggerChance: 28,
    aidDesc: '主人行动后有概率投喂热腾腾饭团，恢复 9% 最大生命与 6% 查克拉。',
    aidEffect: 'heal',
    auraStat: 'sta',
    auraValue: 18,
    color: '#e5dccb',
    emoji: '🍙',
  },
  {
    id: 'sunflower_pet',
    name: '阳光向日葵',
    category: 'spirit',
    rarity: 'gray',
    synthValue: 30,
    aidSkillName: '光合净化',
    aidTriggerChance: 26,
    aidDesc: '主人受击时洒下花粉，驱散1层负面效果并回复 7% 生命。',
    aidEffect: 'dispell',
    auraStat: 'const',
    auraValue: 45,
    color: '#f2c138',
    emoji: '🌻',
  },
  {
    id: 'bat_pet',
    name: '夜影小蝙蝠',
    category: 'beast',
    rarity: 'blue',
    synthValue: 30,
    aidSkillName: '超音波噬咬',
    aidTriggerChance: 30,
    aidDesc: '追击撕咬敌人造成 65% 主人攻击伤害并吸取部分查克拉。',
    aidEffect: 'chakra_burn',
    auraStat: 'dodge',
    auraValue: 55,
    color: '#6b5b7b',
    emoji: '🦇',
  },
  {
    id: 'vulture_pet',
    name: '食腐秃鹰',
    category: 'beast',
    rarity: 'blue',
    synthValue: 40,
    aidSkillName: '裂空鹰爪',
    aidTriggerChance: 32,
    aidDesc: '经典配方“30宠+名片+名片=100%合成”神宠！俯冲抓伤敌人造成 95% 伤害并附加流血。',
    aidEffect: 'bleed_claw',
    auraStat: 'pierce',
    auraValue: 75,
    color: '#9c6b43',
    emoji: '🦅',
  },
  {
    id: 'gamabunta_pet',
    name: '蛤蟆文太幼体',
    category: 'summon',
    rarity: 'blue',
    synthValue: 40,
    aidSkillName: '蛤蟆短刀斩',
    aidTriggerChance: 30,
    aidDesc: '通灵助战挥刀猛劈敌人造成 110% 伤害，有概率震晕敌人。',
    aidEffect: 'stun_bite',
    auraStat: 'str',
    auraValue: 38,
    color: '#d45a3b',
    emoji: '🐸',
  },
  {
    id: 'ice_dragon_pet',
    name: '冰钻龙宝宝',
    category: 'dragon',
    rarity: 'orange',
    synthValue: 40,
    aidSkillName: '龙息烈焰吐息',
    aidTriggerChance: 35,
    aidDesc: '小小忍者人气第一神宠！喷吐龙息造成 135% 无视防御伤害并灼烧敌方查克拉！',
    aidEffect: 'fire_breath',
    auraStat: 'crit',
    auraValue: 96,
    color: '#3eb8e6',
    emoji: '🐉',
  },
  {
    id: 'katsuyu_pet',
    name: '湿骨林小蛞蝓',
    category: 'summon',
    rarity: 'orange',
    synthValue: 40,
    aidSkillName: '舌齿粘酸护盾',
    aidTriggerChance: 34,
    aidDesc: '为主人包裹治愈粘液护盾，立即恢复 15% 最大生命并提供减伤屏障。',
    aidEffect: 'shield',
    auraStat: 'sta',
    auraValue: 55,
    color: '#6ec9a8',
    emoji: '🐌',
  },
  {
    id: 'yoruichi_cat',
    name: '虚夜黑猫·夜一',
    category: 'spirit',
    rarity: 'orange',
    synthValue: 40,
    aidSkillName: '瞬閧雷猫闪',
    aidTriggerChance: 35,
    aidDesc: '化为金色雷光撕裂敌人造成 125% 伤害，并提升主人敏捷闪避。',
    aidEffect: 'stun_bite',
    auraStat: 'agi',
    auraValue: 56,
    color: '#2c2f3b',
    emoji: '🐈‍⬛',
  },
  {
    id: 'kurama_cub',
    name: '九尾灵狐·九喇嘛',
    category: 'summon',
    rarity: 'gold',
    synthValue: 50,
    aidSkillName: '迷你尾兽玉',
    aidTriggerChance: 38,
    aidDesc: '小忍2传说神宠！凝聚黑紫尾兽玉轰击 175% 毁灭伤害并震碎敌方 15% 查克拉！',
    aidEffect: 'fire_breath',
    auraStat: 'str',
    auraValue: 95,
    color: '#f27824',
    emoji: '🦊',
  },
];

export const PET_MAP: Record<string, PetDef> = Object.fromEntries(PETS.map((p) => [p.id, p]));

// ================= 宝石配置表 =================
export const GEMS: GemDef[] = [
  { id: 'gem_str_1', name: '1级红曜石(力)', level: 1, stat: 'str', value: 18, color: '#d93b3b', synthValue: 30 },
  { id: 'gem_agi_1', name: '1级翠风石(敏)', level: 1, stat: 'agi', value: 18, color: '#2ead6d', synthValue: 30 },
  { id: 'gem_sta_1', name: '1级琥珀石(耐)', level: 1, stat: 'sta', value: 18, color: '#d9982b', synthValue: 30 },
  { id: 'gem_crit_1', name: '1级炎晶石(暴)', level: 1, stat: 'crit', value: 42, color: '#e85f2a', synthValue: 30 },
  { id: 'gem_dodge_1', name: '1级幻雾石(闪)', level: 1, stat: 'dodge', value: 42, color: '#3898d4', synthValue: 30 },
  { id: 'gem_hit_1', name: '1级鹰眼石(命)', level: 1, stat: 'hit', value: 42, color: '#829c38', synthValue: 30 },

  { id: 'gem_str_3', name: '3级璀璨红曜(力)', level: 3, stat: 'str', value: 52, color: '#d93b3b', synthValue: 38 },
  { id: 'gem_agi_3', name: '3级璀璨翠风(敏)', level: 3, stat: 'agi', value: 52, color: '#2ead6d', synthValue: 38 },
  { id: 'gem_sta_3', name: '3级璀璨琥珀(耐)', level: 3, stat: 'sta', value: 52, color: '#d9982b', synthValue: 38 },
  { id: 'gem_crit_3', name: '3级璀璨炎晶(暴)', level: 3, stat: 'crit', value: 112, color: '#e85f2a', synthValue: 38 },
  { id: 'gem_dodge_3', name: '3级璀璨幻雾(闪)', level: 3, stat: 'dodge', value: 112, color: '#3898d4', synthValue: 38 },
  { id: 'gem_hit_3', name: '3级璀璨鹰眼(命)', level: 3, stat: 'hit', value: 112, color: '#829c38', synthValue: 38 },
];

export const GEM_MAP: Record<string, GemDef> = Object.fromEntries(GEMS.map((g) => [g.id, g]));

// ================= 道具与合成材料 =================
export const CONSUMABLES: ConsumableDef[] = [
  {
    id: 'lucky_gem',
    name: '幸运宝石',
    category: 'material',
    rarity: 'orange',
    synthValue: 40,
    desc: '合成屋至宝！参与橙装/金装/高阶外套3合1合成时大幅提高成功率！',
    priceStones: 3500,
    icon: '💎',
  },
  {
    id: 'enhance_stone',
    name: '天外陨铁(强化石)',
    category: 'material',
    rarity: 'blue',
    synthValue: 25,
    desc: '铁匠铺强化武器与防具等级的核心矿石。',
    priceStones: 450,
    icon: '🪨',
  },
  {
    id: 'recast_talisman',
    name: '洗炼灵符',
    category: 'material',
    rarity: 'blue',
    synthValue: 26,
    desc: '用于重铸洗炼装备或斩魄刀词条，支持锁定心仪属性。',
    priceStones: 600,
    icon: '📜',
  },
  {
    id: 'socket_drill',
    name: '金刚打孔锥',
    category: 'material',
    rarity: 'orange',
    synthValue: 35,
    desc: '在装备上开辟宝石镶嵌孔位（每件装备最多3孔）。',
    priceStones: 1800,
    icon: '🔩',
  },
  {
    id: 'anon_card',
    name: '匿名名片',
    category: 'material',
    rarity: 'gray',
    synthValue: 14,
    desc: '合成价值14：经典配方【30价值宠物 + 名片 + 名片 = 100%食腐秃鹰】必备材料！',
    priceStones: 300,
    icon: '🪪',
  },
  {
    id: 'onigiri',
    name: '一乐饭团',
    category: 'medicine',
    rarity: 'gray',
    synthValue: 16,
    desc: '食用立即恢复 15 点行动体力；也可按原版配方【饭团+1S+1S=经验之印】合成。',
    priceStones: 500,
    icon: '🍙',
  },
  {
    id: 'konoha_potion',
    name: '木叶秘药',
    category: 'medicine',
    rarity: 'blue',
    synthValue: 28,
    desc: '木叶医疗班调配，使用后立即恢复 40 点行动体力！',
    priceStones: 1500,
    icon: '🧪',
  },
  {
    id: 'toad_elixir',
    name: '蛤蟆仙药',
    category: 'medicine',
    rarity: 'orange',
    synthValue: 36,
    desc: '妙木山秘制仙药，使用后立即恢复 100 点满额行动体力！',
    priceStones: 3200,
    icon: '🏺',
  },
  {
    id: 'exp_seal',
    name: '经验之印(双倍)',
    category: 'medicine',
    rarity: 'blue',
    synthValue: 30,
    desc: '使用后直接获得当前等级 35% 修行经验值！',
    priceStones: 1600,
    icon: '🔖',
  },
  {
    id: 'icha_page_1',
    name: '亲热天堂残页·壹',
    category: 'book',
    rarity: 'blue',
    synthValue: 20,
    desc: '自来也名著残页，集齐任意3张不同残页可在合成屋合成《亲热天堂全卷》换取丰厚声望经验与礼券！',
    priceStones: 800,
    icon: '📄',
  },
  {
    id: 'icha_page_2',
    name: '亲热天堂残页·贰',
    category: 'book',
    rarity: 'blue',
    synthValue: 20,
    desc: '自来也名著残页之二，野外与爬塔均会掉落。',
    priceStones: 800,
    icon: '📄',
  },
  {
    id: 'icha_page_3',
    name: '亲热天堂残页·叁',
    category: 'book',
    rarity: 'blue',
    synthValue: 20,
    desc: '自来也名著残页之三，配合残页壹、贰即可3合1装订成册！',
    priceStones: 800,
    icon: '📄',
  },
  {
    id: 'icha_volume',
    name: '《亲热天堂》珍藏卷',
    category: 'book',
    rarity: 'orange',
    synthValue: 38,
    desc: '卡卡西爱不释手的珍藏读物！使用后立即获得海量经验、2000石子与150礼券！',
    priceStones: 4000,
    icon: '📕',
  },
  {
    id: 'pet_egg_30',
    name: '初级通灵灵宠蛋',
    category: 'box',
    rarity: 'blue',
    synthValue: 30,
    desc: '孵化后随机获得一只 30 合成价值灵宠（饭团宝宝/向日葵/夜影小蝙蝠），合成食腐秃鹰与冰钻龙必备！',
    priceStones: 950,
    icon: '🥚',
  },
  {
    id: 'blue_outfit_box',
    name: '中级忍者外套匣',
    category: 'box',
    rarity: 'blue',
    synthValue: 35,
    desc: '开启后随机获得一件【蓝色中级外套】（鸣人、佐助、一护、宁次、赤砂之蝎等）。',
    priceStones: 4200,
    icon: '🎁',
  },
  {
    id: 'orange_outfit_box',
    name: '传说影级外套匣',
    category: 'box',
    rarity: 'orange',
    synthValue: 42,
    desc: '开启后随机获得一件【橙色高级外套】（波风水门、宇智波鼬、我爱罗、冬狮郎、乌尔奇奥拉等）。',
    priceStones: 12800,
    icon: '🧰',
  },
];

export const CONSUMABLE_MAP: Record<string, ConsumableDef> = Object.fromEntries(
  CONSUMABLES.map((c) => [c.id, c])
);

// ================= 小小忍者2：血继限界 (Bloodline Limits) =================
export const BLOODLINES: BloodlineDef[] = [
  {
    id: 'sharingan',
    name: '三勾玉写轮眼',
    clan: '宇智波一族',
    rarity: 'blue',
    passiveDesc: '洞察敌方动作，暴击 +96，命中 +80，火系与幻术伤害提升 10%。',
    bonuses: { crit: 96, hit: 80, agi: 35 },
    specialSkillBoost: 'fire',
    color: '#d63333',
  },
  {
    id: 'byakugan',
    name: '宗家白眼',
    clan: '日向一族',
    rarity: 'blue',
    passiveDesc: '360度无死角透视经络，闪避 +96，破击 +80，体术抽蓝效果提升 12%。',
    bonuses: { dodge: 96, pierce: 80, agi: 40 },
    specialSkillBoost: 'taijutsu',
    color: '#a8b8d8',
  },
  {
    id: 'hyoton',
    name: '魔镜冰晶·冰遁',
    clan: '水无月一族',
    rarity: 'orange',
    passiveDesc: '操控极寒冰晶，敏捷 +65，速度加成 +12%，水系冰冻技能触发提升 8%。',
    bonuses: { agi: 65, dodge: 110, speed: 12 },
    specialSkillBoost: 'water',
    color: '#3ec6e8',
  },
  {
    id: 'mokuton',
    name: '森罗万象·木遁',
    clan: '千手初代血脉',
    rarity: 'orange',
    passiveDesc: '磅礴仙人体生命力，耐力 +85，防御 +140，医疗与土系减伤效果提升 12%。',
    bonuses: { sta: 85, def: 140, block: 95 },
    specialSkillBoost: 'earth',
    color: '#3ba65c',
  },
  {
    id: 'mangekyo',
    name: '永恒万花筒写轮眼',
    clan: '宇智波传说',
    rarity: 'gold',
    passiveDesc: '天照与须佐能乎之力，力量 +95，敏捷 +95，暴击 +175，破防 +140！',
    bonuses: { str: 95, agi: 95, crit: 175, defBreak: 140 },
    specialSkillBoost: 'illusion',
    color: '#e0243d',
  },
  {
    id: 'rinnegan',
    name: '六道轮回眼',
    clan: '六道仙人血统',
    rarity: 'gold',
    passiveDesc: '掌控生死与森罗万象，三维全属性 +90，韧性 +160，命中 +160，全系忍术触发 +6%！',
    bonuses: { str: 90, agi: 90, sta: 90, const: 160, hit: 160 },
    specialSkillBoost: 'seal',
    color: '#9b6ee6',
  },
];

// ================= 小小忍者2：斩魄刀 & 卍解 (Zanpakuto & Bankai) =================
export const ZANPAKUTOS: ZanpakutoDef[] = [
  {
    id: 'zangetsu',
    name: '斩月',
    owner: '黑崎一护',
    shikaiQuote: '斩断天际吧，斩月！',
    bankaiName: '天锁斩月',
    color: '#2c3547',
    baseBonuses: { str: 45, agi: 40, maxAtk: 55, speed: 8 },
    combatProcDesc: '攻击时有 22% 几率挥出黑色【月牙天冲】，额外造成 45% 无视防御斩击伤害。',
  },
  {
    id: 'hyorinmaru',
    name: '冰轮丸',
    owner: '日番谷冬狮郎',
    shikaiQuote: '端坐于霜天吧，冰轮丸！',
    bankaiName: '大红莲冰轮丸',
    color: '#34bed9',
    baseBonuses: { agi: 55, sta: 45, hit: 95, dodge: 80 },
    combatProcDesc: '攻击时有 20% 几率凝聚寒霜冰龙，降低敌方 18% 速度并削减行动条。',
  },
  {
    id: 'senbonzakura',
    name: '千本樱',
    owner: '朽木白哉',
    shikaiQuote: '散落吧，千本樱！',
    bankaiName: '千本樱景严',
    color: '#e8789a',
    baseBonuses: { str: 48, agi: 48, crit: 110, pierce: 95 },
    combatProcDesc: '亿万樱花刀刃攻防一体，攻击附带 35% 破格挡伤害且格挡率 +8%。',
  },
  {
    id: 'shinso',
    name: '神枪',
    owner: '市丸银',
    shikaiQuote: '射杀他，神枪！',
    bankaiName: '神杀枪',
    color: '#9db4cc',
    baseBonuses: { agi: 65, crit: 120, hit: 120, defBreak: 95 },
    combatProcDesc: '十三公里极速伸缩刺击，暴击时附加细胞崩解剧毒（6%最大生命真伤）。',
  },
  {
    id: 'kyoka_suigetsu',
    name: '镜花水月',
    owner: '蓝染惣右介',
    shikaiQuote: '碎裂吧，镜花水月！',
    bankaiName: '完全催眠·崩玉神域',
    color: '#4ea88e',
    baseBonuses: { str: 60, agi: 60, sta: 60, dodge: 135, const: 135 },
    combatProcDesc: '完全催眠扰乱五感，受击时有 18% 几率让对手产生幻觉挥空攻击！',
  },
];

// ================= 随机装备打造生成器（还原 1S/2S/3S/4S 合成价值与词条） =================
const SLOT_BASE_STATS: Record<EquipSlot, StatKey> = {
  weapon: 'maxAtk',
  helm: 'def',
  armor: 'hp',
  cloak: 'dodge',
  bracer: 'hit',
  belt: 'sta',
  boots: 'speed',
  amulet: 'chakra',
};

const SLOT_NAME_POOL: Record<EquipSlot, string[]> = {
  weapon: ['苦无·疾风', '草薙太刀', '斩魄浅打', '风魔手里剑', '金刚铁碎棍', '六道黑棒'],
  helm: ['木叶精钢护额', '暗部狐面具', '破面虚白假面', '影级斗笠'],
  armor: ['上忍战术背心', '晓之红云风衣', '死霸装·队长羽织', '虚夜银白战衣'],
  cloak: ['金色闪光御神袍', '十刃破面披风', '妙木山仙人羽衣'],
  bracer: ['锁链铁笼手', '瞬閧雷鸣护腕', '百豪查克拉手甲'],
  belt: ['起爆符战术腰带', '灵压束腰白绸', '封印卷轴腰封'],
  boots: ['瞬步草履战靴', '疾风暗部忍靴', '响转白闪长靴'],
  amulet: ['八尺琼勾玉', '初代结晶项链', '崩玉碎片吊坠'],
};

const AFFIX_POOL: StatKey[] = [
  'str',
  'agi',
  'sta',
  'maxAtk',
  'hp',
  'chakra',
  'hit',
  'dodge',
  'crit',
  'const',
  'pierce',
  'block',
  'def',
  'defBreak',
];

export function rollAffixValue(stat: StatKey, level: number, qualityMult: number): number {
  const scale = Math.max(1, level / 10) * qualityMult;
  switch (stat) {
    case 'str':
    case 'agi':
    case 'sta':
      return Math.round((8 + Math.random() * 10) * scale);
    case 'maxAtk':
    case 'minAtk':
      return Math.round((12 + Math.random() * 14) * scale);
    case 'hp':
      return Math.round((85 + Math.random() * 90) * scale);
    case 'chakra':
      return Math.round((35 + Math.random() * 35) * scale);
    case 'speed':
      return Math.max(2, Math.round((2 + Math.random() * 3) * Math.sqrt(scale)));
    default:
      // Secondary stats (16 pts = 1%)
      return Math.round((26 + Math.random() * 30) * scale);
  }
}

export function generateEquipment(
  level: number,
  quality: EquipQuality,
  forcedSlot?: EquipSlot,
  setId?: string
): InventoryItem {
  const slots: EquipSlot[] = ['weapon', 'helm', 'armor', 'cloak', 'bracer', 'belt', 'boots', 'amulet'];
  const slot = forcedSlot ?? slots[Math.floor(Math.random() * slots.length)];
  const names = SLOT_NAME_POOL[slot];
  const baseName = names[Math.floor(Math.random() * names.length)];

  const config: Record<
    EquipQuality,
    { affixCount: number; rarity: OutfitRarity; synthValue: number; prefix: string; mult: number }
  > = {
    white: { affixCount: 0, rarity: 'gray', synthValue: 14, prefix: '普通', mult: 0.8 },
    blue_1s: { affixCount: 1, rarity: 'blue', synthValue: 22, prefix: '1S精良', mult: 1.0 },
    blue_2s: { affixCount: 2, rarity: 'blue', synthValue: 31, prefix: '2S稀有', mult: 1.25 },
    orange_3s: { affixCount: 3, rarity: 'orange', synthValue: 39, prefix: '3S传说', mult: 1.6 },
    gold_4s: { affixCount: 4, rarity: 'gold', synthValue: 46, prefix: '4S神铸', mult: 2.1 },
  };

  const cfg = config[quality];
  const baseStatType = SLOT_BASE_STATS[slot];
  const baseStatVal = rollAffixValue(baseStatType, level, cfg.mult * 1.35);

  const chosenStats = [...AFFIX_POOL].sort(() => Math.random() - 0.5).slice(0, cfg.affixCount);
  const affixes: EquipAffix[] = chosenStats.map((st, idx) => ({
    id: `aff_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    stat: st,
    value: rollAffixValue(st, level, cfg.mult),
    locked: false,
  }));

  const weaponTypes: WeaponType[] = ['sharp', 'blunt', 'fist'];
  const weaponType = slot === 'weapon' ? weaponTypes[Math.floor(Math.random() * 3)] : undefined;

  return {
    uid: `eq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind: 'equip',
    refId: `${slot}_${quality}`,
    name: `${ setId ? `【${setId}】` : `${cfg.prefix}·` }${baseName}`,
    rarity: cfg.rarity,
    synthValue: cfg.synthValue,
    count: 1,
    slot,
    quality,
    levelReq: level,
    weaponType,
    baseStatType,
    baseStatVal,
    enhanceLevel: 0,
    affixes,
    maxSockets: quality === 'gold_4s' ? 3 : quality === 'orange_3s' ? 2 : 1,
    gems: [],
    setId,
  };
}

export function createOutfitItem(outfitId: string, plusLevel = 0): InventoryItem {
  // Dynamically look up from OUTFITS at runtime or via passed parameters; avoid circular import by simple table or lazy import
  const metaMap: Record<string, { name: string; rarity: OutfitRarity; synth: number }> = {
    little_jun: { name: '小军（初心者）', rarity: 'gray', synth: 28 },
    rock_lee: { name: '李洛克', rarity: 'gray', synth: 28 },
    sakura: { name: '春野樱', rarity: 'gray', synth: 28 },
    shikamaru: { name: '奈良鹿丸', rarity: 'gray', synth: 28 },
    naruto_classic: { name: '漩涡鸣人', rarity: 'blue', synth: 35 },
    sasuke_hebi: { name: '宇智波佐助', rarity: 'blue', synth: 35 },
    ichigo_shikai: { name: '黑崎一护', rarity: 'blue', synth: 35 },
    neji: { name: '日向宁次', rarity: 'blue', synth: 35 },
    sasori: { name: '赤砂之蝎', rarity: 'blue', synth: 35 },
    gin_ichimaru: { name: '市丸银', rarity: 'blue', synth: 35 },
    rukia: { name: '朽木露琪亚', rarity: 'blue', synth: 35 },
    minato: { name: '波风水门', rarity: 'orange', synth: 42 },
    itachi: { name: '宇智波鼬', rarity: 'orange', synth: 42 },
    gaara: { name: '我爱罗', rarity: 'orange', synth: 42 },
    deidara: { name: '迪达拉', rarity: 'orange', synth: 42 },
    hitsugaya: { name: '日番谷冬狮郎', rarity: 'orange', synth: 42 },
    ulquiorra: { name: '乌尔奇奥拉', rarity: 'orange', synth: 42 },
    grimmjow: { name: '葛力姆乔', rarity: 'orange', synth: 42 },
    tsunade: { name: '千手纲手', rarity: 'orange', synth: 42 },
    bijuu_naruto: { name: '九尾仙人·鸣人', rarity: 'gold', synth: 50 },
    vasto_ichigo: { name: '完全虚化·牛头一护', rarity: 'gold', synth: 50 },
    hogyoku_aizen: { name: '崩玉融合·蓝染', rarity: 'gold', synth: 50 },
    six_paths_pain: { name: '六道佩恩·天道', rarity: 'gold', synth: 50 },
  };
  const info = metaMap[outfitId] ?? { name: outfitId, rarity: 'blue', synth: 35 };
  return {
    uid: `out_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind: 'outfit',
    refId: outfitId,
    name: info.name,
    rarity: info.rarity,
    synthValue: info.synth,
    count: 1,
    plusLevel,
  };
}

export function createPetItem(petId: string, plusLevel = 0): InventoryItem {
  const pet = PET_MAP[petId] ?? PETS[0];
  return {
    uid: `pet_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind: 'pet',
    refId: pet.id,
    name: pet.name,
    rarity: pet.rarity,
    synthValue: pet.synthValue,
    count: 1,
    plusLevel,
  };
}

export function createConsumableItem(consumableId: string, count = 1): InventoryItem {
  const c = CONSUMABLE_MAP[consumableId] ?? CONSUMABLES[0];
  return {
    uid: `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind: 'consumable',
    refId: c.id,
    name: c.name,
    rarity: c.rarity,
    synthValue: c.synthValue,
    count,
  };
}

export function createGemItem(gemId: string, count = 1): InventoryItem {
  const g = GEM_MAP[gemId] ?? GEMS[0];
  return {
    uid: `gem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind: 'gem',
    refId: g.id,
    name: g.name,
    rarity: g.level >= 3 ? 'orange' : 'blue',
    synthValue: g.synthValue,
    count,
  };
}
