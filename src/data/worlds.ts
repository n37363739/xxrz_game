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
  const mult = archetype === 'boss' ? 1.5 : 1.0;
  const hpBase = Math.round((310 + level * 92 + level * level * 2.1) * mult * (archetype === 'tank' ? 1.36 : 1));
  const atkBase = Math.round((32 + level * 10.5 + level * level * 0.24) * mult * (archetype === 'speed' ? 1.14 : 1));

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
      (1.05 + level * 0.014 + (archetype === 'speed' ? 0.3 : archetype === 'tank' ? -0.08 : 0.08)).toFixed(2)
    ),
    hit: Math.round(80 + level * 18 + (archetype === 'boss' ? 110 : 0)),
    dodge: Math.round(40 + level * 14 + (archetype === 'dodge' ? 260 : 0)),
    crit: Math.round(45 + level * 13 + (archetype === 'speed' ? 140 : 0)),
    const: Math.round(40 + level * 12 + (archetype === 'tank' ? 170 : 0)),
    pierce: Math.round(40 + level * 13),
    block: Math.round(40 + level * 13 + (archetype === 'tank' ? 210 : 0)),
    def: Math.round(35 + level * 14 + (archetype === 'tank' ? 180 : 0)),
    defBreak: Math.round(30 + level * 12),
    skills,
    petId,
    expReward: Math.round((52 + level * 28) * (archetype === 'boss' ? 3.2 : 1)),
    stoneReward: Math.round((80 + level * 34) * (archetype === 'boss' ? 3.5 : 1)),
    isBoss: archetype === 'boss',
  };
}

// ================= 原版【樱之大陆】世界大地图（坐标精准对齐 sakura_continent_map.jpg 群岛） =================
export const WORLD_ZONES: MapZone[] = [
  {
    id: 'whispering_forest',
    name: '耳语森林（Lv.1~10）',
    minLevel: 1,
    bg: 'forest_arena',
    mapX: 35,
    mapY: 66,
    desc: '天使城外的新手林地，吃人饭团与逃课下忍出没，可进行【野外探索】与【5张绿牌翻牌】！',
    monsters: [
      makeEnemy('m_genin', '木叶见习下忍', '逃课少年', 2, 'little_jun', ['fireball', 'balsam'], 'balanced', 'riceball_pet'),
      makeEnemy('m_lee', '热血体术生·李', '青春修行者', 5, 'rock_lee', ['great_strength', 'lotus'], 'speed'),
      makeEnemy('m_shika', '中忍考官·鹿丸', '森林守卫头目', 8, 'shikamaru', ['mud_wall', 'earth_prison', 'five_elements_seal'], 'boss', 'sunflower_pet'),
    ],
    dropRarityWeights: { white: 30, blue_1s: 46, blue_2s: 21, orange_3s: 3, gold_4s: 0, green_set: 0 },
  },
  {
    id: 'dragontame_cavern',
    name: '苍空谷·伏龙通道（Lv.8~20）',
    minLevel: 8,
    bg: 'forest_arena',
    mapX: 52,
    mapY: 56,
    desc: '17173评测经典前期摸奖地图！盛产2S蓝装、火红辣椒、大西瓜与亲热天堂残页。',
    monsters: [
      makeEnemy('m_sakura', '怪力医疗忍·樱', '纲手亲传', 10, 'sakura', ['great_strength', 'pre_healing', 'chakra_blade'], 'balanced'),
      makeEnemy('m_hinata', '白眼少女·雏田', '柔步修行', 13, 'hinata', ['eight_trigrams', 'pre_healing', 'mud_wall'], 'dodge', 'akamaru_pet'),
      makeEnemy('m_naruto', '影分身鸣人', '伏龙通道守将', 17, 'naruto_classic', ['rasengan', 'gale_palm', 'tailed_beast_heart'], 'boss', 'gamabunta_pet'),
    ],
    dropRarityWeights: { white: 12, blue_1s: 42, blue_2s: 36, orange_3s: 10, gold_4s: 0, green_set: 0 },
  },
  {
    id: 'crossroads',
    name: '十字路口（Lv.18~32）',
    minLevel: 18,
    bg: 'valley_waterfall',
    mapX: 20,
    mapY: 43,
    desc: '风之沙漠与五大国交汇要道，设有组队石与强力叛忍，高概率掉落2S/3S橙装与宠物罐！',
    monsters: [
      makeEnemy('m_sasuke', '咒印佐助', '千鸟雷鸣', 20, 'sasuke_hebi', ['chidori', 'fireball', 'cursed_seal', 'balsam'], 'speed'),
      makeEnemy('m_neji', '日向宁次', '回天绝对防御', 24, 'neji', ['eight_trigrams', 'substitution', 'chakra_blade', 'gale_palm'], 'dodge'),
      makeEnemy('m_kakashi', '拷贝忍者·卡卡西', '十字路口督军', 29, 'kakashi', ['chidori', 'mud_wall', 'giant_waterfall', 'quickstep'], 'boss', 'akamaru_pet'),
    ],
    dropRarityWeights: { white: 4, blue_1s: 28, blue_2s: 45, orange_3s: 21, gold_4s: 2, green_set: 0 },
  },
  {
    id: 'eerie_passage',
    name: '怪异通道（Lv.28~44）',
    minLevel: 28,
    bg: 'valley_waterfall',
    mapX: 73,
    mapY: 32,
    desc: '暗黑针叶林深处的晓组织秘道，原版老虎机刷橙装圣地！盛产3S橙装与蓝色外套彩罐！',
    monsters: [
      makeEnemy('m_rukia', '冰雪死神·露琪亚', '初舞月白', 31, 'rukia', ['mist_hide', 'crystal_blade', 'giant_waterfall'], 'dodge'),
      makeEnemy('m_sasori', '赤砂之蝎', '百机剧毒操演', 36, 'sasori', ['puppet', 'bomb', 'assassinate', 'mud_wall'], 'tank', 'bat_pet'),
      makeEnemy('m_deidara', '爆破鬼才·迪达拉', 'C3十八号起爆', 41, 'deidara', ['quickstep', 'detonating_clay', 'bomb', 'mud_river'], 'boss', 'vulture_pet'),
    ],
    dropRarityWeights: { white: 0, blue_1s: 16, blue_2s: 45, orange_3s: 33, gold_4s: 6, green_set: 0 },
  },
  {
    id: 'valley_of_end',
    name: '曙光荒野·终结之谷（Lv.40~58）',
    minLevel: 40,
    bg: 'valley_waterfall',
    mapX: 81,
    mapY: 57,
    desc: '熔岩火山与轰鸣瀑布交界的影级战场，纲手姬、剑八与宇智波鼬坐镇，高产3S/4S金装！',
    monsters: [
      makeEnemy('m_tsunade', '五代火影·纲手', '百豪怪力', 44, 'tsunade', ['great_strength', 'pre_healing', 'creation_rebirth', 'lotus'], 'tank', 'katsuyu_slug'),
      makeEnemy('m_kenpachi', '十一番队长·更木剑八', '狂战剑鬼', 49, 'kenpachi', ['bloodboil', 'great_strength', 'eight_gates', 'assassinate'], 'speed'),
      makeEnemy('m_itachi', '宇智波鼬', '月读天照领主', 54, 'itachi', ['liquor', 'sunset', 'fireball', 'death_mirage', 'substitution'], 'boss'),
    ],
    dropRarityWeights: { white: 0, blue_1s: 6, blue_2s: 36, orange_3s: 45, gold_4s: 13, green_set: 0 },
  },
  {
    id: 'hueco_mundo',
    name: '恶魔城·虚圈雪巅（Lv.52~100）',
    minLevel: 52,
    bg: 'las_noches',
    mapX: 49,
    mapY: 23,
    desc: '樱之大陆极北雪山之巅的恶魔城与虚夜宫遗迹，护廷队长与十刃巅峰决战地，高爆4S神铸金装与橙衣彩罐！',
    monsters: [
      makeEnemy('m_hitsugaya', '十番队长·冬狮郎', '大红莲冰轮丸', 56, 'hitsugaya', ['crystal_blade', 'giant_waterfall', 'bomb', 'prayer'], 'balanced', 'ice_dragon_pet'),
      makeEnemy('m_grimmjow', '第六十刃·葛力姆乔', '豹王虚闪', 63, 'grimmjow', ['bloodboil', 'lotus', 'great_strength', 'eight_gates', 'assassinate'], 'speed'),
      makeEnemy('m_ulquiorra', '第四十刃·乌尔奇奥拉', '黑翼雷霆之枪', 72, 'ulquiorra', ['cursed_seal', 'chidori', 'static_field', 'creation_rebirth', 'reaper_death_seal'], 'boss', 'ice_dragon_pet'),
    ],
    dropRarityWeights: { white: 0, blue_1s: 0, blue_2s: 22, orange_3s: 54, gold_4s: 24, green_set: 0 },
  },
];

// ================= 恶魔城 / 虚夜宫 (Las Noches) 1~170 层原版爬塔 =================
const LAS_NOCHES_BOSS_ROSTER: {
  outfitId: string;
  name: string;
  title: string;
  skills: string[];
  arch: 'speed' | 'tank' | 'dodge' | 'boss';
}[] = [
  { outfitId: 'rock_lee', name: '八门洛克李', title: '虚夜阶梯守卫', skills: ['lotus', 'great_strength', 'eight_gates'], arch: 'speed' },
  { outfitId: 'hinata', name: '柔拳日向雏田', title: '白眼封穴卫士', skills: ['eight_trigrams', 'pre_healing', 'mud_wall'], arch: 'dodge' },
  { outfitId: 'sasori', name: '赤砂之蝎', title: '百机傀儡统领', skills: ['puppet', 'bomb', 'mud_wall', 'death_mirage'], arch: 'tank' },
  { outfitId: 'rukia', name: '袖白雪·露琪亚', title: '极寒回廊守卫', skills: ['crystal_blade', 'giant_waterfall', 'mist_hide', 'bomb'], arch: 'dodge' },
  { outfitId: 'kakashi', name: '雷切卡卡西', title: '暗部拷贝统领', skills: ['chidori', 'mud_wall', 'quickstep', 'substitution'], arch: 'speed' },
  { outfitId: 'deidara', name: '起爆迪达拉', title: '迦楼罗爆破手', skills: ['quickstep', 'detonating_clay', 'bomb', 'balsam'], arch: 'speed' },
  { outfitId: 'gaara', name: '守鹤我爱罗', title: '叹息绝对砂壁', skills: ['windstorm_array', 'mud_wall', 'static_field', 'pre_healing'], arch: 'tank' },
  { outfitId: 'gin_ichimaru', name: '神枪市丸银', title: '虚夜行宫副官', skills: ['assassinate', 'puppet', 'quickstep', 'safety_net'], arch: 'speed' },
  { outfitId: 'tsunade', name: '五代火影·纲手', title: '百豪再生守将', skills: ['great_strength', 'lotus', 'pre_healing', 'creation_rebirth'], arch: 'tank' },
  { outfitId: 'grimmjow', name: '第六十刃·葛力姆乔', title: '虚夜宫80层领主', skills: ['bloodboil', 'lotus', 'assassinate', 'eight_gates', 'thunderfall'], arch: 'speed' },
  { outfitId: 'kenpachi', name: '十一番队长·更木剑八', title: '虚夜修罗剑鬼', skills: ['bloodboil', 'great_strength', 'eight_gates', 'lotus', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'itachi', name: '宇智波鼬', title: '天照幻月领主', skills: ['liquor', 'sunset', 'fireball', 'death_mirage', 'substitution', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'hitsugaya', name: '卍解·冬狮郎', title: '冰天百华葬', skills: ['crystal_blade', 'giant_waterfall', 'bomb', 'prayer', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'ulquiorra', name: '第四十刃·乌尔奇奥拉', title: '天顶黑翼领主', skills: ['flying_thunder_god', 'static_field', 'chidori', 'windstorm_array', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'minato', name: '四代火影·波风水门', title: '金色飞雷神', skills: ['flying_thunder_god', 'quickstep', 'rasengan', 'substitution', 'gale_palm', 'creation_rebirth'], arch: 'dodge' },
  { outfitId: 'sage_naruto', name: '妙木山·仙人鸣人', title: '仙法螺旋连丸', skills: ['rasengan', 'gale_palm', 'great_strength', 'tailed_beast_heart', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'hollow_ichigo', name: '完全虚化·假面一护', title: '虚夜150层暴君', skills: ['bloodboil', 'quickstep', 'chidori', 'rasengan', 'eight_gates', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'six_paths_pain', name: '佩恩·天道', title: '虚夜160层轮回神', skills: ['cursed_seal', 'five_elements_seal', 'reaper_death_seal', 'windstorm_array', 'mud_wall', 'creation_rebirth'], arch: 'boss' },
  { outfitId: 'hogyoku_aizen', name: '虚圈之主·蓝染惣右介', title: '虚夜170层终焉王座', skills: ['flying_thunder_god', 'quickstep', 'detonating_clay', 'five_elements_seal', 'prayer', 'creation_rebirth'], arch: 'boss' },
];

export function getLasNochesEnemy(floor: number): EnemyTemplate {
  const isBossFloor = floor % 5 === 0;
  const idx = Math.min(
    LAS_NOCHES_BOSS_ROSTER.length - 1,
    Math.floor(((floor - 1) / 170) * LAS_NOCHES_BOSS_ROSTER.length)
  );
  const entry = LAS_NOCHES_BOSS_ROSTER[idx];
  const scaledLevel = Math.max(3, Math.round(floor * 0.62));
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

// ================= 英灵殿 (Valhalla) 单机化 3人组队闯关（必掉绿色英灵套装！） =================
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
    name: '风影·我爱罗',
    title: '前排反伤铁壁',
    outfitId: 'gaara',
    levelOffset: 2,
    archetype: 'tank',
    skills: ['windstorm_array', 'mud_wall', 'pre_healing', 'static_field', 'creation_rebirth'],
    desc: '超高血量与双反伤护盾，替小队扛下首轮猛攻。',
  },
  {
    id: 'comp_minato',
    name: '闪光·波风水门',
    title: '高速连击先锋',
    outfitId: 'minato',
    levelOffset: 2,
    archetype: 'speed',
    skills: ['flying_thunder_god', 'quickstep', 'rasengan', 'thunderfall', 'substitution'],
    desc: '极速先手高频压制，快速收割残血守卫。',
  },
  {
    id: 'comp_hitsugaya',
    name: '冰轮·冬狮郎',
    title: '寒冰控场队长',
    outfitId: 'hitsugaya',
    levelOffset: 2,
    archetype: 'dodge',
    skills: ['crystal_blade', 'giant_waterfall', 'bomb', 'prayer', 'mist_hide'],
    desc: '冰封+大瀑布双控场，为队友创造翻倍输出窗口。',
  },
  {
    id: 'comp_tsunade',
    name: '五代·纲手姬',
    title: '百豪怪力医忍',
    outfitId: 'tsunade',
    levelOffset: 2,
    archetype: 'tank',
    skills: ['great_strength', 'pre_healing', 'chakra_blade', 'creation_rebirth'],
    desc: '百豪不死回血配合怪力重拳，持久战稳如泰山。',
  },
];

export const VALHALLA_STAGES: ValhallaStage[] = [
  {
    id: 'vh_16',
    name: '16级英灵营地·枯木巢穴',
    levelReq: 5,
    bg: 'arena_dojo',
    desc: '原版英灵殿第一关！每场战斗后自动回复 20% 体力与 50% 查克拉，通关掉落绿色【英灵·疾风影套装】。',
    setDropName: '英灵·疾风影套装',
    setId: 'valhalla_gale',
    stoneReward: 1300,
    waves: [
      [
        makeEnemy('vh16_1', '木叶铁卫·李', '据点1守卫', 7, 'rock_lee', ['lotus', 'eight_gates'], 'speed'),
        makeEnemy('vh16_2', '影子秘术师·鹿丸', '据点2守卫', 8, 'shikamaru', ['mud_wall', 'earth_prison'], 'tank'),
        makeEnemy('vh16_boss', '拷贝教官·卡卡西', '★终焉据点统领', 10, 'kakashi', ['chidori', 'quickstep', 'substitution'], 'boss', 'akamaru_pet'),
      ],
    ],
  },
  {
    id: 'vh_26',
    name: '26级挑战关卡·血色草原',
    levelReq: 18,
    bg: 'valley_waterfall',
    desc: '复刻新浪2011【血色草原】卷轴关卡！击败赤砂之蝎、迪达拉与嗜血魔魂·鼬，掉落【英灵·不动明王套装】！',
    setDropName: '英灵·不动明王套装',
    setId: 'valhalla_aegis',
    stoneReward: 2800,
    waves: [
      [
        makeEnemy('vh26_1', '傀儡宗师·蝎', '据点1先锋', 22, 'sasori', ['puppet', 'mud_wall'], 'tank'),
        makeEnemy('vh26_2', '爆破艺术·迪达拉', '据点2中坚', 24, 'deidara', ['detonating_clay', 'bomb'], 'speed'),
        makeEnemy('vh26_boss', '嗜血魔魂·宇智波鼬', '★第4据点首领', 27, 'itachi', ['liquor', 'fireball', 'death_mirage', 'substitution'], 'boss'),
      ],
    ],
  },
  {
    id: 'vh_46',
    name: '46级挑战关卡·虚夜十刃神殿',
    levelReq: 38,
    bg: 'las_noches',
    desc: '挑战剑八、乌尔奇奥拉与蓝染三人车轮战！必掉高阶绿色套装与幸运宝石！',
    setDropName: '竞技·天下第一武道套',
    setId: 'arena_champion',
    stoneReward: 6200,
    waves: [
      [
        makeEnemy('vh46_1', '十一番队长·剑八', '狂战剑鬼', 43, 'kenpachi', ['bloodboil', 'great_strength', 'eight_gates'], 'speed'),
        makeEnemy('vh46_2', '黑翼·乌尔奇奥拉', '第四十刃', 46, 'ulquiorra', ['chidori', 'static_field', 'creation_rebirth'], 'tank'),
        makeEnemy('vh46_boss', '镜花水月·蓝染', '★虚圈统帅', 50, 'hogyoku_aizen', ['flying_thunder_god', 'five_elements_seal', 'prayer', 'creation_rebirth'], 'boss', 'kurama_cub'),
      ],
    ],
  },
];

// ================= 原版 2011 竞技场【年级军阶】设定（学前班→小学→初中→高中→博士，对应小学生/初中生/高中生彩罐！） =================
export function getArenaRankTitle(points: number): {
  title: string;
  shortStamp: string;
  tier: 'elem' | 'junior' | 'high' | 'master';
  nextPts: number;
  bonusMedals: number;
} {
  if (points >= 900) return { title: '忍界博士后', shortStamp: '博士', tier: 'master', nextPts: 9999, bonusMedals: 40 };
  if (points >= 560) return { title: '高中三年级', shortStamp: '高三', tier: 'high', nextPts: 900, bonusMedals: 30 };
  if (points >= 360) return { title: '高中一年级', shortStamp: '高一', tier: 'high', nextPts: 560, bonusMedals: 24 };
  if (points >= 210) return { title: '初中三年级', shortStamp: '初三', tier: 'junior', nextPts: 360, bonusMedals: 18 };
  if (points >= 100) return { title: '初中一年级', shortStamp: '初一', tier: 'junior', nextPts: 210, bonusMedals: 14 };
  if (points >= 50) return { title: '小学四年级', shortStamp: '小四', tier: 'elem', nextPts: 100, bonusMedals: 10 };
  if (points >= 20) return { title: '小学一年级', shortStamp: '小一', tier: 'elem', nextPts: 50, bonusMedals: 8 };
  return { title: '学前班新生', shortStamp: '学前', tier: 'elem', nextPts: 20, bonusMedals: 6 };
}

export const ARENA_RIVALS: {
  id: string;
  rowTier: 1 | 2 | 3; // 1: 绿阶下层, 2: 蓝阶中层, 3: 紫阶上层（还原 xt_img05 三排6人盖章挑战！）
  rank: number;
  name: string;
  title: string;
  level: number;
  outfitId: string;
  arch: 'balanced' | 'speed' | 'tank' | 'dodge' | 'boss';
  skills: string[];
  petId?: string;
  medalReward: number;
  couponReward: number;
}[] = [
  // Row 1 (Green bar - Lv.3 ~ Lv.11)
  { id: 'ar_1_1', rowTier: 1, rank: 18, name: '木叶丸学徒', title: '学前班', level: 3, outfitId: 'little_jun', arch: 'balanced', skills: ['fireball'], medalReward: 10, couponReward: 15 },
  { id: 'ar_1_2', rowTier: 1, rank: 17, name: '热血凯门徒', title: '小学一年级', level: 5, outfitId: 'rock_lee', arch: 'speed', skills: ['lotus', 'great_strength'], medalReward: 12, couponReward: 20 },
  { id: 'ar_1_3', rowTier: 1, rank: 16, name: '怪力小樱', title: '小学二年级', level: 6, outfitId: 'sakura', arch: 'balanced', skills: ['great_strength', 'pre_healing'], medalReward: 13, couponReward: 22 },
  { id: 'ar_1_4', rowTier: 1, rank: 15, name: '影子鹿丸', title: '小学三年级', level: 7, outfitId: 'shikamaru', arch: 'tank', skills: ['mud_wall', 'earth_prison'], medalReward: 14, couponReward: 25 },
  { id: 'ar_1_5', rowTier: 1, rank: 14, name: '螺旋丸鸣人', title: '小学四年级', level: 9, outfitId: 'naruto_classic', arch: 'balanced', skills: ['rasengan', 'balsam'], petId: 'riceball_pet', medalReward: 16, couponReward: 30 },
  { id: 'ar_1_6', rowTier: 1, rank: 12, name: '柔拳大小姐', title: '小学六年级', level: 11, outfitId: 'hinata', arch: 'dodge', skills: ['eight_trigrams', 'pre_healing'], petId: 'ninja_cat', medalReward: 18, couponReward: 35 },

  // Row 2 (Blue bar - Lv.14 ~ Lv.28)
  { id: 'ar_2_1', rowTier: 2, rank: 11, name: '千鸟佐助', title: '初中一年级', level: 14, outfitId: 'sasuke_hebi', arch: 'speed', skills: ['chidori', 'fireball', 'cursed_seal'], medalReward: 22, couponReward: 42 },
  { id: 'ar_2_2', rowTier: 2, rank: 10, name: '代理死神一护', title: '初中一年级', level: 16, outfitId: 'ichigo_shikai', arch: 'speed', skills: ['bloodboil', 'great_strength'], medalReward: 25, couponReward: 48 },
  { id: 'ar_2_3', rowTier: 2, rank: 9, name: '白眼回天宁次', title: '初中二年级', level: 19, outfitId: 'neji', arch: 'dodge', skills: ['eight_trigrams', 'substitution', 'chakra_blade'], medalReward: 28, couponReward: 55 },
  { id: 'ar_2_4', rowTier: 2, rank: 8, name: '袖白雪露琪亚', title: '初中二年级', level: 21, outfitId: 'rukia', arch: 'dodge', skills: ['crystal_blade', 'mist_hide', 'giant_waterfall'], medalReward: 32, couponReward: 62 },
  { id: 'ar_2_5', rowTier: 2, rank: 7, name: '神枪市丸银', title: '初中三年级', level: 24, outfitId: 'gin_ichimaru', arch: 'speed', skills: ['assassinate', 'puppet', 'quickstep'], medalReward: 36, couponReward: 70 },
  { id: 'ar_2_6', rowTier: 2, rank: 6, name: '雷切卡卡西', title: '初中三年级', level: 27, outfitId: 'kakashi', arch: 'speed', skills: ['chidori', 'quickstep', 'mud_wall', 'substitution'], petId: 'akamaru_pet', medalReward: 40, couponReward: 80 },

  // Row 3 (Purple bar - Lv.32 ~ Lv.65)
  { id: 'ar_3_1', rowTier: 3, rank: 5, name: '冰轮丸冬狮郎', title: '高中一年级', level: 32, outfitId: 'hitsugaya', arch: 'dodge', skills: ['crystal_blade', 'bomb', 'giant_waterfall', 'prayer'], petId: 'ice_dragon_pet', medalReward: 48, couponReward: 95 },
  { id: 'ar_3_2', rowTier: 3, rank: 4, name: '五代火影·纲手', title: '高中二年级', level: 38, outfitId: 'tsunade', arch: 'tank', skills: ['great_strength', 'lotus', 'pre_healing', 'creation_rebirth'], petId: 'katsuyu_slug', medalReward: 56, couponReward: 115 },
  { id: 'ar_3_3', rowTier: 3, rank: 3, name: '狂战更木剑八', title: '高中二年级', level: 44, outfitId: 'kenpachi', arch: 'speed', skills: ['bloodboil', 'great_strength', 'eight_gates', 'assassinate'], medalReward: 66, couponReward: 140 },
  { id: 'ar_3_4', rowTier: 3, rank: 2, name: '金色闪光·水门', title: '高中三年级', level: 50, outfitId: 'minato', arch: 'speed', skills: ['flying_thunder_god', 'quickstep', 'rasengan', 'thunderfall', 'substitution'], petId: 'gamabunta_pet', medalReward: 78, couponReward: 175 },
  { id: 'ar_3_5', rowTier: 3, rank: 2, name: '轮回天道·佩恩', title: '高中三年级', level: 58, outfitId: 'six_paths_pain', arch: 'boss', skills: ['cursed_seal', 'five_elements_seal', 'reaper_death_seal', 'windstorm_array', 'creation_rebirth'], medalReward: 95, couponReward: 220 },
  { id: 'ar_3_6', rowTier: 3, rank: 1, name: '虚圈之主·蓝染', title: '忍界博士后', level: 68, outfitId: 'hogyoku_aizen', arch: 'boss', skills: ['flying_thunder_god', 'quickstep', 'chidori', 'five_elements_seal', 'prayer', 'creation_rebirth'], petId: 'kurama_cub', medalReward: 125, couponReward: 300 },
];
