import type { EnemyTemplate, MapZone, ValhallaStage } from '../types/game';

export function makeEnemy(
  id: string,
  name: string,
  title: string,
  level: number,
  outfitId: string,
  skills: string[],
  archetype: 'balanced' | 'speed' | 'tank' | 'dodge' | 'boss' = 'balanced',
  petId?: string
): EnemyTemplate {
  const mult = archetype === 'boss' ? 1.55 : 1.0;
  const hpBase = Math.round((320 + level * 95 + level * level * 2.2) * mult * (archetype === 'tank' ? 1.38 : 1));
  const atkBase = Math.round((34 + level * 11 + level * level * 0.25) * mult * (archetype === 'speed' ? 1.15 : 1));

  return {
    id,
    name,
    title,
    level,
    outfitId,
    plusLevel: Math.min(24, Math.floor(level / 4)),
    hp: hpBase,
    chakra: Math.round(220 + level * 16),
    minAtk: Math.round(atkBase * 0.85),
    maxAtk: Math.round(atkBase * 1.18),
    speed: Number(
      (1.05 + level * 0.014 + (archetype === 'speed' ? 0.32 : archetype === 'tank' ? -0.1 : 0.08)).toFixed(2)
    ),
    hit: Math.round(80 + level * 18 + (archetype === 'boss' ? 120 : 0)),
    dodge: Math.round(40 + level * 14 + (archetype === 'dodge' ? 280 : 0)),
    crit: Math.round(45 + level * 13 + (archetype === 'speed' ? 150 : 0)),
    const: Math.round(40 + level * 12 + (archetype === 'tank' ? 180 : 0)),
    pierce: Math.round(40 + level * 13),
    block: Math.round(40 + level * 13 + (archetype === 'tank' ? 220 : 0)),
    def: Math.round(35 + level * 14 + (archetype === 'tank' ? 190 : 0)),
    defBreak: Math.round(30 + level * 12),
    skills,
    petId,
    expReward: Math.round((48 + level * 26) * (archetype === 'boss' ? 3.2 : 1)),
    stoneReward: Math.round((75 + level * 32) * (archetype === 'boss' ? 3.5 : 1)),
    isBoss: archetype === 'boss',
  };
}

// ================= 7 大野外探索与离线挂机地图 =================
export const WORLD_ZONES: MapZone[] = [
  {
    id: 'angel_outskirts',
    name: '天使城郊外（Lv.1~10）',
    minLevel: 1,
    bg: 'forest_arena',
    desc: '初心者试炼林地，出没逃课下忍与野生饭团怪，掉落1S/2S装备与基础食物。',
    monsters: [
      makeEnemy('m_genin', '木叶实习生', '下忍试炼者', 2, 'little_jun', ['fireball', 'balsam'], 'balanced'),
      makeEnemy('m_lee', '热血体术生', '青春修行者', 5, 'rock_lee', ['great_strength', 'lotus'], 'speed'),
      makeEnemy('m_shika', '奈良鹿丸(影)', '中忍考官', 8, 'shikamaru', ['mud_wall', 'earth_prison', 'five_elements_seal'], 'tank'),
    ],
    dropRarityWeights: { white: 35, blue_1s: 45, blue_2s: 18, orange_3s: 2, gold_4s: 0 },
  },
  {
    id: 'fire_forest',
    name: '火之森林（Lv.10~22）',
    minLevel: 8,
    bg: 'forest_arena',
    desc: '木叶腹地密林，盛产2S蓝装、亲热天堂残页与初级外套匣。',
    monsters: [
      makeEnemy('m_sakura', '怪力医疗忍', '纲手弟子', 11, 'sakura', ['great_strength', 'pre_healing', 'chakra_blade'], 'balanced'),
      makeEnemy('m_naruto', '影分身鸣人', '螺旋修行', 15, 'naruto_classic', ['rasengan', 'gale_palm', 'tailed_beast_heart'], 'balanced', 'gamabunta_pet'),
      makeEnemy('m_sasuke', '咒印佐助', '千鸟雷鸣', 19, 'sasuke_hebi', ['chidori', 'fireball', 'cursed_seal', 'balsam'], 'speed'),
    ],
    dropRarityWeights: { white: 15, blue_1s: 42, blue_2s: 34, orange_3s: 9, gold_4s: 0 },
  },
  {
    id: 'wave_bridge',
    name: '波之国大桥（Lv.20~35）',
    minLevel: 18,
    bg: 'forest_arena',
    desc: '浓雾弥漫的跨海大桥，冰遁与雾隐暗杀者聚集地，高概率出产2S/3S装备！',
    monsters: [
      makeEnemy('m_rukia', '冰雪死神·露琪亚', '初舞月白', 23, 'rukia', ['mist_hide', 'crystal_blade', 'giant_waterfall'], 'dodge'),
      makeEnemy('m_neji', '日向宁次', '回天白眼', 27, 'neji', ['eight_trigrams', 'substitution', 'chakra_blade', 'gale_palm'], 'dodge'),
      makeEnemy('m_sasori', '赤砂之蝎', '百机操演', 32, 'sasori', ['puppet', 'bomb', 'assassinate', 'mud_wall'], 'boss', 'vulture_pet'),
    ],
    dropRarityWeights: { white: 5, blue_1s: 30, blue_2s: 44, orange_3s: 19, gold_4s: 2 },
  },
  {
    id: 'final_valley',
    name: '终结之谷（Lv.32~50）',
    minLevel: 30,
    bg: 'las_noches',
    desc: '初代与斑决战的瀑布深谷，晓组织核心成员出没，掉落3S橙装与影级外套匣！',
    monsters: [
      makeEnemy('m_deidara', '迪达拉', '起爆艺术', 36, 'deidara', ['quickstep', 'detonating_clay', 'bomb', 'mud_river'], 'speed', 'vulture_pet'),
      makeEnemy('m_gaara', '五代风影·我爱罗', '砂瀑送葬', 41, 'gaara', ['windstorm_array', 'mud_wall', 'static_field', 'pre_healing'], 'tank'),
      makeEnemy('m_itachi', '宇智波鼬', '月读天照', 46, 'itachi', ['liquor', 'sunset', 'fireball', 'death_mirage', 'substitution'], 'boss'),
    ],
    dropRarityWeights: { white: 0, blue_1s: 18, blue_2s: 45, orange_3s: 31, gold_4s: 6 },
  },
  {
    id: 'seireitei',
    name: '瀞灵廷·双殛之丘（Lv.45~65）',
    minLevel: 42,
    bg: 'las_noches',
    desc: '护廷十三队队长镇守之地，高产3S橙装、4S金装与斩魄刀洗炼灵符！',
    monsters: [
      makeEnemy('m_gin', '市丸银', '射杀他神枪', 49, 'gin_ichimaru', ['assassinate', 'puppet', 'quickstep', 'safety_net'], 'speed'),
      makeEnemy('m_toshiro', '日番谷冬狮郎', '千年冰牢', 54, 'hitsugaya', ['crystal_blade', 'giant_waterfall', 'bomb', 'prayer'], 'balanced', 'ice_dragon_pet'),
      makeEnemy('m_minato', '四代火影·水门', '黄色闪光', 60, 'minato', ['flying_thunder_god', 'quickstep', 'rasengan', 'substitution', 'thunderfall'], 'boss', 'gamabunta_pet'),
    ],
    dropRarityWeights: { white: 0, blue_1s: 8, blue_2s: 38, orange_3s: 42, gold_4s: 12 },
  },
  {
    id: 'hueco_mundo',
    name: '虚圈·虚夜王座（Lv.60~100）',
    minLevel: 55,
    bg: 'las_noches',
    desc: '十刃与六道神话级禁区，极高概率爆出4S神铸金装、幸运宝石与小忍2金色神外套材料！',
    monsters: [
      makeEnemy('m_grimmjow', '葛力姆乔', '豹王归刃', 64, 'grimmjow', ['bloodboil', 'lotus', 'great_strength', 'eight_gates', 'assassinate'], 'speed'),
      makeEnemy('m_ulquiorra', '二段归刃·乌尔奇奥拉', '雷霆之枪', 72, 'ulquiorra', ['cursed_seal', 'chidori', 'static_field', 'creation_rebirth', 'reaper_death_seal'], 'tank', 'yoruichi_cat'),
      makeEnemy('m_aizen', '崩玉蓝染', '破碎镜花水月', 82, 'hogyoku_aizen', ['flying_thunder_god', 'five_elements_seal', 'death_mirage', 'chidori', 'prayer', 'creation_rebirth'], 'boss', 'kurama_cub'),
    ],
    dropRarityWeights: { white: 0, blue_1s: 0, blue_2s: 25, orange_3s: 52, gold_4s: 23 },
  },
];

// ================= 恶魔城 / 虚夜宫 1~170 层动态爬塔生成器 =================
const LAS_NOCHES_BOSS_ROSTER: { outfitId: string; name: string; title: string; skills: string[]; arch: 'speed' | 'tank' | 'dodge' | 'boss' }[] = [
  { outfitId: 'rock_lee', name: '八门洛克李', title: '虚夜守卫·体术', skills: ['lotus', 'great_strength', 'eight_gates'], arch: 'speed' },
  { outfitId: 'sasori', name: '赤砂之蝎', title: '虚夜十刃候补', skills: ['puppet', 'bomb', 'mud_wall', 'death_mirage'], arch: 'tank' },
  { outfitId: 'rukia', name: '袖白雪·露琪亚', title: '极寒阶梯守卫', skills: ['crystal_blade', 'giant_waterfall', 'mist_hide', 'bomb'], arch: 'dodge' },
  { outfitId: 'deidara', name: '爆破迪达拉', title: 'C4迦楼罗', skills: ['quickstep', 'detonating_clay', 'bomb', 'balsam'], arch: 'speed' },
  { outfitId: 'gaara', name: '守鹤我爱罗', title: '叹息之砂壁', skills: ['windstorm_array', 'mud_wall', 'static_field', 'pre_healing'], arch: 'tank' },
  { outfitId: 'neji', name: '宗家日向宁次', title: '绝命封穴师', skills: ['eight_trigrams', 'chakra_blade', 'substitution', 'earth_prison'], arch: 'dodge' },
  { outfitId: 'grimmjow', name: '第六十刃·葛力姆乔', title: '虚夜宫60层领主', skills: ['bloodboil', 'lotus', 'assassinate', 'eight_gates', 'thunderfall'], arch: 'speed' },
  { outfitId: 'itachi', name: '宇智波鼬', title: '须佐十拳剑', skills: ['liquor', 'sunset', 'fireball', 'death_mirage', 'substitution', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'hitsugaya', name: '卍解·冬狮郎', title: '冰天百华葬', skills: ['crystal_blade', 'giant_waterfall', 'bomb', 'prayer', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'ulquiorra', name: '第四十刃·乌尔奇奥拉', title: '黑翼大魔领主', skills: ['flying_thunder_god', 'static_field', 'chidori', 'windstorm_array', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'minato', name: '四代火影·波风水门', title: '时空飞雷神', skills: ['flying_thunder_god', 'quickstep', 'rasengan', 'substitution', 'gale_palm', 'creation_rebirth'], arch: 'dodge' },
  { outfitId: 'six_paths_pain', name: '佩恩六道·天道', title: '超·神罗天征', skills: ['cursed_seal', 'five_elements_seal', 'reaper_death_seal', 'windstorm_array', 'mud_wall', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'vasto_ichigo', name: '完全虚化·牛头一护', title: '虚夜宫150层暴君', skills: ['bloodboil', 'quickstep', 'chidori', 'rasengan', 'eight_gates', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'hogyoku_aizen', name: '虚圈之王·崩玉蓝染', title: '虚夜宫170层终焉神明', skills: ['flying_thunder_god', 'quickstep', 'detonating_clay', 'five_elements_seal', 'prayer', 'creation_rebirth'], arch: 'boss' },
];

export function getLasNochesEnemy(floor: number): EnemyTemplate {
  const isBossFloor = floor % 5 === 0;
  const idx = Math.min(
    LAS_NOCHES_BOSS_ROSTER.length - 1,
    Math.floor(((floor - 1) / 170) * LAS_NOCHES_BOSS_ROSTER.length)
  );
  const entry = LAS_NOCHES_BOSS_ROSTER[idx];
  const scaledLevel = Math.max(3, Math.round(floor * 0.65));
  return makeEnemy(
    `ln_floor_${floor}`,
    `[第${floor}层] ${entry.name}`,
    isBossFloor ? `★守关领主·${entry.title}` : entry.title,
    scaledLevel,
    entry.outfitId,
    entry.skills,
    isBossFloor ? 'boss' : entry.arch,
    isBossFloor ? 'ice_dragon_pet' : undefined
  );
}

// ================= 英灵殿 (Valhalla) 单机化 3人组队副本 =================
export interface AICompanion {
  id: string;
  name: string;
  title: string;
  outfitId: string;
  levelOffset: number;
  archetype: 'tank' | 'speed' | 'dodge';
  skills: string[];
  desc: string;
}

export const VALHALLA_COMPANIONS: AICompanion[] = [
  {
    id: 'comp_gaara',
    name: '护卫·我爱罗',
    title: '前排反伤肉盾',
    outfitId: 'gaara',
    levelOffset: 2,
    archetype: 'tank',
    skills: ['windstorm_array', 'mud_wall', 'pre_healing', 'static_field', 'creation_rebirth'],
    desc: '高耐高防，替小队吸收并反弹首轮成吨火力。',
  },
  {
    id: 'comp_minato',
    name: '闪光·波风水门',
    title: '极速先手收割',
    outfitId: 'minato',
    levelOffset: 2,
    archetype: 'speed',
    skills: ['flying_thunder_god', 'quickstep', 'rasengan', 'thunderfall', 'substitution'],
    desc: '超高攻速连动，迅速清理残血英灵守卫。',
  },
  {
    id: 'comp_tsunade',
    name: '纲手姬',
    title: '百豪不死战神',
    outfitId: 'tsunade',
    levelOffset: 2,
    archetype: 'tank',
    skills: ['great_strength', 'prayer', 'pre_healing', 'creation_rebirth', 'lotus'],
    desc: '怪力退条配合双治疗+春哥复活，持久车轮战专家。',
  },
  {
    id: 'comp_itachi',
    name: '宇智波鼬',
    title: '幻火控蓝大师',
    outfitId: 'itachi',
    levelOffset: 3,
    archetype: 'dodge',
    skills: ['liquor', 'sunset', 'fireball', 'death_mirage', 'reaper_death_seal'],
    desc: '沉默与烧蓝并重，专治英灵殿高难度狂暴BOSS。',
  },
];

export const VALHALLA_STAGES: ValhallaStage[] = [
  {
    id: 'vh_11',
    name: '颓废之巢 (Lv.11)',
    levelReq: 10,
    desc: '英灵殿入门试炼，共2波敌军车轮战，通关奖励强化陨铁与木叶套装。',
    setDropName: '疾风下忍套',
    stoneReward: 1800,
    waves: [
      [
        makeEnemy('vh1_1', '叛忍斥候·甲', '颓废之巢', 11, 'little_jun', ['fireball', 'balsam'], 'balanced'),
        makeEnemy('vh1_2', '音隐体术师', '颓废之巢', 12, 'rock_lee', ['great_strength', 'eight_gates'], 'speed'),
      ],
      [
        makeEnemy('vh1_boss', '咒印首领·佐助', '巢穴统领', 14, 'sasuke_hebi', ['cursed_seal', 'chidori', 'fireball'], 'boss'),
      ],
    ],
  },
  {
    id: 'vh_26',
    name: '英灵营地 (Lv.26)',
    levelReq: 22,
    desc: '雾隐鬼人与砂隐傀儡师驻扎的要塞，通关必掉稀有3S套装部件！',
    setDropName: '晓之朱红套',
    stoneReward: 4600,
    waves: [
      [
        makeEnemy('vh2_1', '雾隐暗部', '无声暗杀', 25, 'rukia', ['mist_hide', 'assassinate', 'crystal_blade'], 'dodge'),
        makeEnemy('vh2_2', '砂隐傀儡卫', '剧毒机关', 26, 'sasori', ['puppet', 'bomb', 'mud_wall'], 'tank'),
      ],
      [
        makeEnemy('vh2_boss', '爆破鬼才·迪达拉', '营地督军', 29, 'deidara', ['quickstep', 'detonating_clay', 'bomb', 'balsam'], 'boss'),
      ],
    ],
  },
  {
    id: 'vh_46',
    name: '虚夜回廊 (Lv.46)',
    levelReq: 40,
    desc: '十刃破面镇守的月光回廊，掉落顶级橙色/金色破面神装与幸运宝石！',
    setDropName: '十刃破面套',
    stoneReward: 9800,
    waves: [
      [
        makeEnemy('vh3_1', '市丸银·幻影', '神枪守卫', 45, 'gin_ichimaru', ['quickstep', 'assassinate', 'puppet', 'safety_net'], 'speed'),
        makeEnemy('vh3_2', '豹王·葛力姆乔', '第六十刃', 47, 'grimmjow', ['bloodboil', 'lotus', 'great_strength', 'eight_gates'], 'speed'),
      ],
      [
        makeEnemy('vh3_boss', '黑翼·乌尔奇奥拉', '回廊主宰', 50, 'ulquiorra', ['flying_thunder_god', 'static_field', 'chidori', 'prayer', 'creation_rebirth'], 'boss'),
      ],
    ],
  },
  {
    id: 'vh_66',
    name: '六道神殿 (Lv.66)',
    levelReq: 58,
    desc: '小小忍者2终极组队秘境！车轮迎战九尾鸣人与崩玉蓝染，必出4S金装套装！',
    setDropName: '六道神铸套',
    stoneReward: 22000,
    waves: [
      [
        makeEnemy('vh4_1', '六道佩恩·天道', '轮回神罚', 65, 'six_paths_pain', ['cursed_seal', 'five_elements_seal', 'windstorm_array', 'mud_wall'], 'tank'),
        makeEnemy('vh4_2', '九尾仙人·鸣人', '金色闪耀', 67, 'bijuu_naruto', ['quickstep', 'rasengan', 'gale_palm', 'tailed_beast_heart', 'creation_rebirth'], 'speed'),
      ],
      [
        makeEnemy('vh4_boss', '崩玉神明·蓝染', '英灵之巅', 72, 'hogyoku_aizen', ['flying_thunder_god', 'detonating_clay', 'reaper_death_seal', 'death_mirage', 'prayer', 'creation_rebirth'], 'boss', 'kurama_cub'),
      ],
    ],
  },
];

// ================= 单机竞技场：12 位高拟真经典流派 AI 玩家 =================
export interface ArenaRival {
  rank: number;
  name: string;
  guild: string;
  archetypeLabel: string;
  enemy: EnemyTemplate;
  rewardCoupons: number;
  rewardGold: number;
}

export const ARENA_RIVALS: ArenaRival[] = [
  {
    rank: 12,
    name: '木叶丸军团长',
    guild: '天使城新手村',
    archetypeLabel: '色诱控制流',
    enemy: makeEnemy('ar_12', '木叶丸军团长', '竞技场#12', 8, 'little_jun', ['sexy_jutsu', 'fireball', 'great_strength'], 'balanced'),
    rewardCoupons: 40,
    rewardGold: 10,
  },
  {
    rank: 11,
    name: '八门凯皇传人',
    guild: '苍蓝青春',
    archetypeLabel: '体术莲花流',
    enemy: makeEnemy('ar_11', '八门凯皇传人', '竞技场#11', 14, 'rock_lee', ['lotus', 'great_strength', 'eight_gates', 'balsam'], 'speed'),
    rewardCoupons: 60,
    rewardGold: 15,
  },
  {
    rank: 10,
    name: '傀儡毒师·百机',
    guild: '砂隐暗部',
    archetypeLabel: '忍具叠毒流',
    enemy: makeEnemy('ar_10', '傀儡毒师·百机', '竞技场#10', 20, 'sasori', ['puppet', 'bomb', 'assassinate', 'mud_wall'], 'tank', 'vulture_pet'),
    rewardCoupons: 80,
    rewardGold: 20,
  },
  {
    rank: 9,
    name: '笼中白眼·宗家',
    guild: '日向一族',
    archetypeLabel: '八卦抽蓝流',
    enemy: makeEnemy('ar_9', '笼中白眼·宗家', '竞技场#9', 26, 'neji', ['eight_trigrams', 'chakra_blade', 'earth_prison', 'substitution', 'death_mirage'], 'dodge'),
    rewardCoupons: 100,
    rewardGold: 25,
  },
  {
    rank: 8,
    name: '霜天冰轮·十番',
    guild: '护廷十三队',
    archetypeLabel: '冰封炸弹流',
    enemy: makeEnemy('ar_8', '霜天冰轮·十番', '竞技场#8', 32, 'hitsugaya', ['crystal_blade', 'bomb', 'giant_waterfall', 'puppet', 'prayer'], 'balanced', 'ice_dragon_pet'),
    rewardCoupons: 130,
    rewardGold: 35,
  },
  {
    rank: 7,
    name: '砂瀑绝对防御',
    guild: '风影阁',
    archetypeLabel: '血牛反伤罐子',
    enemy: makeEnemy('ar_7', '砂瀑绝对防御', '竞技场#7', 38, 'gaara', ['flying_thunder_god', 'static_field', 'windstorm_array', 'mud_wall', 'pre_healing', 'creation_rebirth'], 'tank', 'katsuyu_pet'),
    rewardCoupons: 160,
    rewardGold: 45,
  },
  {
    rank: 6,
    name: '艺术就是派大星',
    guild: '晓·青龙',
    archetypeLabel: '瞬步粘土秒杀',
    enemy: makeEnemy('ar_6', '艺术就是派大星', '竞技场#6', 44, 'deidara', ['quickstep', 'detonating_clay', 'chidori', 'thunderfall', 'mud_river', 'gale_palm'], 'speed', 'ice_dragon_pet'),
    rewardCoupons: 200,
    rewardGold: 60,
  },
  {
    rank: 5,
    name: '月读乌鸦·朱雀',
    guild: '晓·宇智波',
    archetypeLabel: '醉酒残阳火暴',
    enemy: makeEnemy('ar_5', '月读乌鸦·朱雀', '竞技场#5', 50, 'itachi', ['liquor', 'sunset', 'bloodboil', 'fireball', 'balsam', 'creation_rebirth'], 'speed', 'ice_dragon_pet'),
    rewardCoupons: 250,
    rewardGold: 80,
  },
  {
    rank: 4,
    name: '金色闪光·永不命中',
    guild: '历代火影殿',
    archetypeLabel: '极限闪避替身',
    enemy: makeEnemy('ar_4', '金色闪光·永不命中', '竞技场#4', 56, 'minato', ['mist_hide', 'substitution', 'assassinate', 'darkness_genjutsu', 'great_strength', 'creation_rebirth'], 'dodge', 'yoruichi_cat'),
    rewardCoupons: 320,
    rewardGold: 100,
  },
  {
    rank: 3,
    name: '神罗天征·痛楚',
    guild: '雨隐之神',
    archetypeLabel: '天咒双封反制',
    enemy: makeEnemy('ar_3', '神罗天征·痛楚', '竞技场#3', 63, 'six_paths_pain', ['cursed_seal', 'five_elements_seal', 'reaper_death_seal', 'windstorm_array', 'great_strength', 'creation_rebirth'], 'tank', 'kurama_cub'),
    rewardCoupons: 400,
    rewardGold: 140,
  },
  {
    rank: 2,
    name: '牛头虚化·王虚闪',
    guild: '假面军势',
    archetypeLabel: '双6力敏狂暴',
    enemy: makeEnemy('ar_2', '牛头虚化·王虚闪', '竞技场#2', 70, 'vasto_ichigo', ['bloodboil', 'quickstep', 'chidori', 'rasengan', 'assassinate', 'creation_rebirth'], 'speed', 'kurama_cub'),
    rewardCoupons: 520,
    rewardGold: 190,
  },
  {
    rank: 1,
    name: '立于天顶·镜花水月',
    guild: '虚夜至尊殿',
    archetypeLabel: '全能六边形神王',
    enemy: makeEnemy('ar_1', '立于天顶·镜花水月', '竞技场魁首#1', 80, 'hogyoku_aizen', ['flying_thunder_god', 'quickstep', 'detonating_clay', 'five_elements_seal', 'prayer', 'creation_rebirth'], 'boss', 'kurama_cub'),
    rewardCoupons: 800,
    rewardGold: 300,
  },
];

// ================= 单机世界尾兽 & 虚圈讨伐战 =================
export const WORLD_BOSSES: {
  id: string;
  name: string;
  subtitle: string;
  recLevel: number;
  enemy: EnemyTemplate;
  dropDesc: string;
  goldReward: number;
}[] = [
  {
    id: 'wb_shukaku',
    name: '一尾·砂之守鹤',
    subtitle: '风沙磁遁巨兽',
    recLevel: 18,
    enemy: makeEnemy('wb_1', '一尾·守鹤', '尾兽讨伐BOSS', 20, 'gaara', ['windstorm_array', 'mud_wall', 'mud_river', 'great_strength'], 'boss', 'gamabunta_pet'),
    dropDesc: '必掉金子、强化石与2S/3S装备，概率掉【我爱罗】橙外套！',
    goldReward: 80,
  },
  {
    id: 'wb_matatabi',
    name: '四尾·熔遁孙悟空 & 晓之鬼鲛',
    subtitle: '熔岩火海领主',
    recLevel: 35,
    enemy: makeEnemy('wb_4', '熔遁尾兽化身', '尾兽讨伐BOSS', 38, 'itachi', ['liquor', 'sunset', 'fireball', 'balsam', 'eight_gates'], 'boss', 'ice_dragon_pet'),
    dropDesc: '必掉金子、幸运宝石与3S橙装，概率掉【冰钻龙宝宝】！',
    goldReward: 160,
  },
  {
    id: 'wb_kurama',
    name: '九尾妖狐·九喇嘛暴走',
    subtitle: '毁天灭地尾兽玉',
    recLevel: 55,
    enemy: makeEnemy('wb_9', '暴走九尾·九喇嘛', '终极尾兽BOSS', 60, 'bijuu_naruto', ['flying_thunder_god', 'bloodboil', 'rasengan', 'great_strength', 'tailed_beast_heart', 'creation_rebirth'], 'boss', 'kurama_cub'),
    dropDesc: '必掉大量金子、4S神铸金装，有几率直接掉落【九尾仙人·鸣人】金色神装或【九尾灵狐】宠物！',
    goldReward: 320,
  },
  {
    id: 'wb_espada_zero',
    name: '崩玉虚皇·终焉审判',
    subtitle: '小忍2最高难单机世界BOSS',
    recLevel: 75,
    enemy: makeEnemy('wb_aizen', '崩玉虚皇·蓝染', '神话世界BOSS', 85, 'hogyoku_aizen', ['flying_thunder_god', 'quickstep', 'detonating_clay', 'five_elements_seal', 'reaper_death_seal', 'creation_rebirth'], 'boss', 'kurama_cub'),
    dropDesc: '必掉海量金子、4S神铸套装，高概率掉落【崩玉融合·蓝染】或【完全虚化·牛头一护】！',
    goldReward: 550,
  },
];
