import { ITEM_SPRITES, OUTFIT_SPRITES, PET_SPRITES } from '../assets/spriteRegistry';
import { OUTFIT_MAP } from './outfits';
import type {
  ConsumableDef,
  EquipAffix,
  EquipQuality,
  EquipSlot,
  GemDef,
  InventoryItem,
  ItemRarity,
  PetDef,
  StatKey,
  WeaponType,
} from '../types/game';

export const STAT_LABELS: Record<StatKey, string> = {
  str: '力量',
  agi: '敏捷',
  sta: '耐力',
  minAtk: '最小攻击',
  maxAtk: '最大攻击',
  speed: '速度',
  hp: '体力',
  chakra: '查克拉',
  hit: '命中',
  dodge: '闪避',
  crit: '暴击',
  const: '韧性',
  pierce: '穿透',
  block: '格挡',
  def: '防御',
  defBreak: '破防',
};

// Authentic 2011 PN1 Backpack Paperdoll Slot Watermarks (背包界面 区域1 & 区域3)
export const EQUIP_SLOT_LABELS: Record<EquipSlot, { name: string; shortName: string }> = {
  weapon: { name: '武器', shortName: '武器' },
  bracer: { name: '护手', shortName: '护手' },
  ring: { name: '戒指', shortName: '戒' },
  amulet: { name: '护身符/项链', shortName: '饰' },
  helm: { name: '头盔', shortName: '头盔' },
  armor: { name: '盔甲/胸甲', shortName: '盔甲' },
  belt: { name: '腰带', shortName: '腰带' },
  boots: { name: '腿甲/战靴', shortName: '腿甲' },
  cloak: { name: '披风(旧档兼容)', shortName: '戒' },
};

// ================= 小小忍者1 经典10大宠物图鉴（还原 30/40 合成价值与 +0/+9/+18 三阶进化） =================
export const PETS: PetDef[] = [
  {
    id: 'riceball_pet',
    name: '饭团怪',
    stageNames: ['饭团怪宝宝', '紫菜饭团丸', '暴走御饭团王'],
    category: 'artificial',
    rarity: 'gray',
    synthValue: 30,
    aidSkillName: '饭团投喂',
    aidTriggerChance: 28,
    aidDesc: '主人行动后有概率投喂热气饭团，恢复 9% 最大体力与 6% 查克拉。',
    aidEffect: 'heal',
    auraStat: 'sta',
    auraValue: 18,
    color: '#e5dccb',
  },
  {
    id: 'sunflower_pet',
    name: '向日葵妖',
    stageNames: ['向日葵宝宝', '灿烂太阳花', '烈阳花仙子'],
    category: 'plant',
    rarity: 'gray',
    synthValue: 30,
    aidSkillName: '光合净化',
    aidTriggerChance: 26,
    aidDesc: '主人受击时洒下治愈花粉，驱散1项负面状态并回复 7% 体力。',
    aidEffect: 'dispell',
    auraStat: 'const',
    auraValue: 46,
    color: '#f2c138',
  },
  {
    id: 'bat_pet',
    name: '嗜血蝙蝠',
    stageNames: ['小夜蝠宝宝', '紫翼吸血蝠', '暗夜蝠王'],
    category: 'beast',
    rarity: 'blue',
    synthValue: 30,
    aidSkillName: '超音波噬咬',
    aidTriggerChance: 30,
    aidDesc: '追击撕咬敌人造成 70% 主人攻击伤害并吸取敌方 8% 当前查克拉。',
    aidEffect: 'chakra_burn',
    auraStat: 'dodge',
    auraValue: 56,
    color: '#6b5b7b',
  },
  {
    id: 'ninja_cat',
    name: '黑忍猫',
    stageNames: ['忍猫幼崽', '迅影黑猫', '夜一雷神猫'],
    category: 'beast',
    rarity: 'blue',
    synthValue: 30,
    aidSkillName: '猫爪疾袭',
    aidTriggerChance: 31,
    aidDesc: '灵巧忍猫闪击敌人弱点造成 85% 伤害，并提升主人闪避与敏捷。',
    aidEffect: 'bleed_claw',
    auraStat: 'agi',
    auraValue: 32,
    color: '#343846',
  },
  {
    id: 'vulture_pet',
    name: '食腐秃鹰',
    stageNames: ['秃鹰宝宝', '铁羽猎鹰', '裂空神鹰'],
    category: 'beast',
    rarity: 'blue',
    synthValue: 30,
    aidSkillName: '裂空鹰爪',
    aidTriggerChance: 33,
    aidDesc: '2011全民经典神配方【30宠+匿名名片+匿名名片=100%必出】！俯冲抓伤造成 100% 伤害并附加流血破防！',
    aidEffect: 'bleed_claw',
    auraStat: 'pierce',
    auraValue: 78,
    color: '#9c6b43',
  },
  {
    id: 'akamaru_pet',
    name: '忍犬赤丸',
    stageNames: ['幼年赤丸', '牙通牙·赤丸', '双头狼王·赤丸'],
    category: 'summon',
    rarity: 'blue',
    synthValue: 40,
    aidSkillName: '牙通牙连击',
    aidTriggerChance: 32,
    aidDesc: '通灵忍犬旋风扑咬造成 110% 伤害，并提升主人命中与连击气势。',
    aidEffect: 'bleed_claw',
    auraStat: 'agi',
    auraValue: 44,
    color: '#d97848',
  },
  {
    id: 'katsuyu_slug',
    name: '湿骨林蛞蝓',
    stageNames: ['小蛞蝓', '仙术分裂蛞蝓', '纲手通灵蛞蝓仙'],
    category: 'summon',
    rarity: 'orange',
    synthValue: 40,
    aidSkillName: '舌齿粘酸·治愈',
    aidTriggerChance: 33,
    aidDesc: '纲手姬专属通灵神宠！主人受创后立即包裹全身回复 13% 最大生命并净化毒火。',
    aidEffect: 'heal',
    auraStat: 'hp',
    auraValue: 260,
    color: '#6ec4e8',
  },
  {
    id: 'gamabunta_pet',
    name: '妙木山蛤蟆吉',
    stageNames: ['小蛤蟆吉', '短刀蛤蟆吉', '仁义蛤蟆老大'],
    category: 'summon',
    rarity: 'orange',
    synthValue: 40,
    aidSkillName: '蛤蟆短刀斩',
    aidTriggerChance: 31,
    aidDesc: '通灵助战挥刀猛劈敌人造成 115% 伤害，有概率震晕敌人打断其节奏！',
    aidEffect: 'stun_bite',
    auraStat: 'str',
    auraValue: 46,
    color: '#d45a3b',
  },
  {
    id: 'ice_dragon_pet',
    name: '冰钻龙宝宝',
    stageNames: ['冰钻龙宝宝', '霜翼寒冰龙', '极零冰霜巨龙'],
    category: 'dragon',
    rarity: 'orange',
    synthValue: 40,
    aidSkillName: '极寒龙息',
    aidTriggerChance: 35,
    aidDesc: '小小忍者1人气第一龙宠（40宠+大西瓜×2洗龙经典产物）！喷吐寒霜龙息造成 140% 无视防御伤害并冻结削蓝！',
    aidEffect: 'fire_breath',
    auraStat: 'crit',
    auraValue: 98,
    color: '#3eb8e6',
  },
  {
    id: 'kurama_cub',
    name: '九尾灵狐',
    stageNames: ['九尾幼狐', '赤瞳妖狐', '九尾妖狐·完全体'],
    category: 'tailed_beast',
    rarity: 'orange',
    synthValue: 40,
    aidSkillName: '尾兽炮轰击',
    aidTriggerChance: 36,
    aidDesc: '小小忍者1尾兽活动终极神宠！发射浓缩尾兽玉造成 160% 伤害，并将 35% 伤害转化为生命回复！',
    aidEffect: 'fire_breath',
    auraStat: 'str',
    auraValue: 68,
    color: '#f27824',
  },
];

export const PET_MAP: Record<string, PetDef> = Object.fromEntries(PETS.map((p) => [p.id, p]));

export function getPetDisplayName(petDef: PetDef, plusLevel = 0): string {
  if (plusLevel >= 18) return petDef.stageNames[2];
  if (plusLevel >= 9) return petDef.stageNames[1];
  return petDef.name;
}

// ================= 原版 2011 官网 6 大宝石分类（红宝石/蓝宝石/黄宝石/绿宝石/钻石/玛瑙） =================
export const GEMS: GemDef[] = [
  { id: 'gem_str_1', name: '1级红宝石(力量)', level: 1, stat: 'str', value: 14, color: '#d93b3b', synthValue: 30, spriteKey: 'gem_ruby' },
  { id: 'gem_agi_1', name: '1级蓝宝石(敏捷)', level: 1, stat: 'agi', value: 14, color: '#2b7fd9', synthValue: 30, spriteKey: 'gem_sapphire' },
  { id: 'gem_sta_1', name: '1级黄宝石(耐力)', level: 1, stat: 'sta', value: 14, color: '#d9982b', synthValue: 30, spriteKey: 'gem_topaz' },
  { id: 'gem_crit_1', name: '1级绿宝石(极速)', level: 1, stat: 'speed', value: 3, color: '#2ead6d', synthValue: 30, spriteKey: 'gem_emerald' },
  { id: 'gem_dodge_1', name: '1级钻石(猛攻)', level: 1, stat: 'maxAtk', value: 16, color: '#9ad3f5', synthValue: 30, spriteKey: 'gem_diamond' },
  { id: 'gem_hit_1', name: '1级紫玛瑙(体力)', level: 1, stat: 'hp', value: 95, color: '#a24fd9', synthValue: 30, spriteKey: 'gem_agate' },

  { id: 'gem_str_3', name: '3级红宝石(力量)', level: 3, stat: 'str', value: 36, color: '#d93b3b', synthValue: 38, spriteKey: 'gem_ruby' },
  { id: 'gem_agi_3', name: '3级蓝宝石(敏捷)', level: 3, stat: 'agi', value: 36, color: '#2b7fd9', synthValue: 38, spriteKey: 'gem_sapphire' },
  { id: 'gem_sta_3', name: '3级黄宝石(耐力)', level: 3, stat: 'sta', value: 36, color: '#d9982b', synthValue: 38, spriteKey: 'gem_topaz' },
  { id: 'gem_crit_3', name: '3级绿宝石(极速)', level: 3, stat: 'speed', value: 8, color: '#2ead6d', synthValue: 38, spriteKey: 'gem_emerald' },
  { id: 'gem_dodge_3', name: '3级钻石(猛攻)', level: 3, stat: 'maxAtk', value: 44, color: '#9ad3f5', synthValue: 38, spriteKey: 'gem_diamond' },
  { id: 'gem_hit_3', name: '3级紫玛瑙(体力)', level: 3, stat: 'hp', value: 260, color: '#a24fd9', synthValue: 38, spriteKey: 'gem_agate' },
];

export const GEM_MAP: Record<string, GemDef> = Object.fromEntries(GEMS.map((g) => [g.id, g]));

// ================= 原版 2011 道具、药水、食物套餐与合成催化物 =================
export const CONSUMABLES: ConsumableDef[] = [
  {
    id: 'boss_permit',
    name: '恶魔讨伐证',
    category: 'ticket',
    rarity: 'orange',
    synthValue: 26,
    desc: '2011原版野外BOSS通行证：野外探索翻牌获得，可在野外实景地图直接挑战强大的【场景BOSS】赢取橙装与金子！',
    priceStones: 1200,
    priceCoupons: 25,
    spriteKey: 'itm_boss_permit',
    iconType: 'jar_ticket',
  },
  {
    id: 'anon_card',
    name: '匿名名片',
    category: 'material',
    rarity: 'gray',
    synthValue: 14,
    desc: '合成价值14：2011传奇配方【30价值宠物 + 匿名名片×2 = 100%必出食腐秃鹰】核心催化物！',
    priceStones: 260,
    spriteKey: 'itm_anon_card',
    iconType: 'card',
  },
  {
    id: 'watermelon',
    name: '大西瓜',
    category: 'material',
    rarity: 'blue',
    synthValue: 32,
    desc: '合成价值32 · 宠物饱食度+330(蔬果)：【40宠+大西瓜×2】100%不掉阶洗冰钻龙宝宝！【灰外套+大西瓜×2】升蓝外套！',
    priceStones: 760,
    spriteKey: 'itm_watermelon',
    satiety: 330,
    foodGroup: '蔬果',
    iconType: 'watermelon',
  },
  {
    id: 'red_chili',
    name: '火红辣椒',
    category: 'material',
    rarity: 'gray',
    synthValue: 18,
    desc: '合成价值18 · 宠物饱食度+180(蔬果)：【火红辣椒 + 装备×2 = 100%合成经验之印】！',
    priceStones: 340,
    spriteKey: 'itm_red_chili',
    satiety: 180,
    foodGroup: '蔬果',
    iconType: 'chili',
  },
  {
    id: 'small_hp_potion',
    name: '小疗伤药水',
    category: 'medicine',
    rarity: 'gray',
    synthValue: 10,
    desc: '杂货店常备红色药剂（Pockie Wiki: Small Healing Potion），补充 +15 行动力或喂食宠物(+60药材饱食)。',
    priceStones: 150,
    spriteKey: 'itm_hp_potion',
    satiety: 60,
    foodGroup: '药材',
    iconType: 'potion',
  },
  {
    id: 'small_ck_potion',
    name: '小益气药水',
    category: 'medicine',
    rarity: 'gray',
    synthValue: 10,
    desc: '杂货店常备蓝色药剂（Pockie Wiki: Small Tonic Potion），补充 +15 行动力或喂食宠物(+60药材饱食)。',
    priceStones: 150,
    spriteKey: 'itm_ck_potion',
    satiety: 60,
    foodGroup: '药材',
    iconType: 'potion',
  },
  {
    id: 'healing_capsule',
    name: '疗伤胶囊',
    category: 'medicine',
    rarity: 'blue',
    synthValue: 15,
    desc: '原版红黄双色急救胶囊（Healing Capsule），使用恢复 +30 点行动力，亦可作药材喂宠(+100饱食)。',
    priceStones: 290,
    spriteKey: 'itm_healing_capsule',
    satiety: 100,
    foodGroup: '药材',
    iconType: 'potion',
  },
  {
    id: 'healing_powder',
    name: '疗伤药粉',
    category: 'medicine',
    rarity: 'gray',
    synthValue: 8,
    desc: '原版纸包粉色药粉（Healing Powder），恢复 +10 行动力或喂宠(+50药材饱食)。',
    priceStones: 110,
    spriteKey: 'itm_healing_powder',
    satiety: 50,
    foodGroup: '药材',
    iconType: 'potion',
  },
  {
    id: 'onigiri',
    name: '一乐饭团',
    category: 'medicine',
    rarity: 'gray',
    synthValue: 12,
    desc: '紫菜三角饭团（Riceball）：使用恢复 +20 点行动力，或作为【谷物】套餐喂养宠物(+100饱食)。',
    priceStones: 200,
    spriteKey: 'itm_riceball',
    satiety: 100,
    foodGroup: '谷物',
    iconType: 'onigiri',
  },
  {
    id: 'ichiraku_ramen',
    name: '一乐豚骨拉面',
    category: 'medicine',
    rarity: 'blue',
    synthValue: 20,
    desc: '木叶名物热汤拉面：使用恢复 +40 点行动力，或作为【肉类】套餐喂养宠物(+180饱食)。',
    priceStones: 380,
    spriteKey: 'itm_ramen_bowl',
    satiety: 180,
    foodGroup: '肉类',
    iconType: 'onigiri',
  },
  {
    id: 'fresh_beer',
    name: '冰镇鲜啤',
    category: 'medicine',
    rarity: 'blue',
    synthValue: 19,
    desc: '原版背包经典木杯鲜啤（Fresh Beer）：使用恢复 +35 行动力，或作为【其他】套餐喂养宠物(+160饱食)。',
    priceStones: 350,
    spriteKey: 'itm_fresh_beer',
    satiety: 160,
    foodGroup: '其他',
    iconType: 'potion',
  },
  {
    id: 'chakra_candy',
    name: '查克拉糖果',
    category: 'medicine',
    rarity: 'blue',
    synthValue: 18,
    desc: '原版蓝色糖纸硬糖（Chakra Candy）：使用恢复 +28 行动力，或作为【甜点】套餐喂养宠物(+140饱食)。',
    priceStones: 300,
    spriteKey: 'itm_chakra_candy',
    satiety: 140,
    foodGroup: '甜点',
    iconType: 'potion',
  },
  {
    id: 'konoha_potion',
    name: '木叶秘药',
    category: 'medicine',
    rarity: 'blue',
    synthValue: 22,
    desc: '原版 Konoha Arcanum 秘传卷轴药！使用立即恢复 +50 点行动力(VP)。',
    priceStones: 520,
    spriteKey: 'itm_konoha_arcanum',
    satiety: 120,
    foodGroup: '药材',
    iconType: 'potion',
  },
  {
    id: 'toad_elixir',
    name: '蛤蟆秘药',
    category: 'medicine',
    rarity: 'orange',
    synthValue: 36,
    desc: '原版 Toad Arcanum！使用直接恢复 +100 点行动力(VP)，可突破上限储存。',
    priceStones: 1200,
    priceCoupons: 25,
    spriteKey: 'itm_konoha_arcanum',
    satiety: 220,
    foodGroup: '药材',
    iconType: 'elixir',
  },
  {
    id: 'faux_body_item',
    name: '替身义骸',
    category: 'medicine',
    rarity: 'orange',
    synthValue: 30,
    desc: '虚夜宫（恶魔城）必备保命道具！使用后虚夜宫【义骸】数量 +1，战败可免除惩罚原地续战。',
    priceStones: 1500,
    priceCoupons: 20,
    spriteKey: 'itm_faux_body',
    iconType: 'elixir',
  },
  {
    id: 'lucky_gem',
    name: '幸运宝石',
    category: 'material',
    rarity: 'orange',
    synthValue: 40,
    desc: '合成至宝！参与橙色外套、4S金装、高阶+外套合成时大幅提升成功率！',
    priceStones: 3200,
    priceCoupons: 68,
    spriteKey: 'gem_diamond',
    iconType: 'lucky_gem',
  },
  {
    id: 'enhance_stone',
    name: '强化晶石',
    category: 'material',
    rarity: 'blue',
    synthValue: 25,
    desc: '铸造屋强化武器防具 (+1~+16) 的锻造晶石。',
    priceStones: 420,
    spriteKey: 'gem_topaz',
    iconType: 'enhance_stone',
  },
  {
    id: 'recast_talisman',
    name: '洗炼附魔符',
    category: 'material',
    rarity: 'blue',
    synthValue: 26,
    desc: '铸造屋洗炼鉴定属性与装备附魔的通用秘符。',
    priceStones: 520,
    spriteKey: 'itm_exp_seal',
    iconType: 'talisman',
  },
  {
    id: 'socket_drill',
    name: '金刚打孔锥',
    category: 'material',
    rarity: 'orange',
    synthValue: 35,
    desc: '铸造屋【打孔】专用道具，为装备开辟宝石镶嵌孔（最多3孔）。',
    priceStones: 1500,
    priceCoupons: 35,
    spriteKey: 'wpn_pencil_pierce',
    iconType: 'drill',
  },
  {
    id: 'pet_egg_30',
    name: '野生宠物罐',
    category: 'box',
    rarity: 'blue',
    synthValue: 30,
    desc: '开启随机获得一只 30 价值宠物（饭团怪 / 向日葵妖 / 嗜血蝙蝠 / 黑忍猫），方便随时合成食腐秃鹰！',
    priceStones: 880,
    spriteKey: 'prop_clay_jar',
    iconType: 'pet_egg',
  },
  {
    id: 'exp_seal',
    name: '经验之印',
    category: 'book',
    rarity: 'blue',
    synthValue: 28,
    desc: '原版紫色 EXP 修行印记（EXP Seal）：使用立即获得当前等级 40% 升级经验！',
    priceStones: 1100,
    spriteKey: 'itm_exp_seal',
    satiety: 120,
    foodGroup: '其他',
    iconType: 'exp_seal',
  },
  {
    id: 'icha_page_1',
    name: '亲热天堂·上卷残页',
    category: 'material',
    rarity: 'blue',
    synthValue: 24,
    desc: '自来也名著残页之一。集齐上/中/下三卷在合成屋可 100% 装订成《亲热天堂珍藏本》！',
    priceStones: 600,
    spriteKey: 'itm_konoha_arcanum',
    iconType: 'scroll_page',
  },
  {
    id: 'icha_page_2',
    name: '亲热天堂·中卷残页',
    category: 'material',
    rarity: 'blue',
    synthValue: 24,
    desc: '自来也名著残页之二。集齐上/中/下三卷在合成屋可 100% 装订成《亲热天堂珍藏本》！',
    priceStones: 600,
    spriteKey: 'itm_konoha_arcanum',
    iconType: 'scroll_page',
  },
  {
    id: 'icha_page_3',
    name: '亲热天堂·下卷残页',
    category: 'material',
    rarity: 'blue',
    synthValue: 24,
    desc: '自来也名著残页之三。集齐上/中/下三卷在合成屋可 100% 装订成《亲热天堂珍藏本》！',
    priceStones: 600,
    spriteKey: 'itm_konoha_arcanum',
    iconType: 'scroll_page',
  },
  {
    id: 'icha_volume',
    name: '《亲热天堂》珍藏本',
    category: 'book',
    rarity: 'orange',
    synthValue: 40,
    desc: '卡卡西爱不释手的禁断名著！使用获得 75% 当前等级经验 + 2500 石子 + 120 礼券！',
    priceStones: 3600,
    spriteKey: 'itm_exp_seal',
    iconType: 'book',
  },
  {
    id: 'blue_outfit_box',
    name: '蓝色外套彩罐',
    category: 'box',
    rarity: 'blue',
    synthValue: 35,
    desc: '开启随机获得一件蓝色中级动漫角色外套（鸣人/佐助/一护/露琪亚/卡卡西等）。',
    priceStones: 2800,
    priceCoupons: 60,
    spriteKey: 'prop_clay_jar',
    iconType: 'outfit_box_blue',
  },
  {
    id: 'orange_outfit_box',
    name: '神秘橙衣彩罐',
    category: 'box',
    rarity: 'orange',
    synthValue: 42,
    desc: '开启随机获得一件小小忍者1顶级橙色外套（水门/鼬/我爱罗/纲手/剑八/冬狮郎/乌尔奇奥拉/蓝染/佩恩）！',
    priceStones: 7800,
    priceCoupons: 160,
    spriteKey: 'prop_mystery_jar',
    iconType: 'outfit_box_orange',
  },
];

export const CONSUMABLE_MAP: Record<string, ConsumableDef> = Object.fromEntries(
  CONSUMABLES.map((c) => [c.id, c])
);

// ================= 物品工厂函数 =================
let uidSeq = 1;
function nextUid(prefix: string): string {
  uidSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidSeq}_${Math.floor(Math.random() * 999)}`;
}

export function createOutfitItem(outfitId: string, plusLevel = 0): InventoryItem {
  const def = OUTFIT_MAP[outfitId] ?? OUTFIT_MAP.little_jun;
  const suitIcon =
    def.rarity === 'orange' ? 'suit_orange' : def.rarity === 'blue' ? 'suit_blue' : 'suit_gray';
  return {
    uid: nextUid('out'),
    kind: 'outfit',
    refId: def.id,
    name: `${def.name}外套`,
    rarity: def.rarity,
    synthValue: def.synthValue,
    count: 1,
    plusLevel,
    iconKey: suitIcon,
  };
}

export function createPetItem(petId: string, plusLevel = 0): InventoryItem {
  const def = PET_MAP[petId] ?? PET_MAP.riceball_pet;
  return {
    uid: nextUid('pet'),
    kind: 'pet',
    refId: def.id,
    name: getPetDisplayName(def, plusLevel),
    rarity: def.rarity,
    synthValue: def.synthValue,
    count: 1,
    plusLevel,
    petSatiety: 0,
    learnedPetSkills: [def.aidSkillName],
  };
}

export function createGemItem(gemId: string, count = 1): InventoryItem {
  const def = GEM_MAP[gemId] ?? GEMS[0];
  return {
    uid: nextUid('gem'),
    kind: 'gem',
    refId: def.id,
    name: def.name,
    rarity: def.level >= 3 ? 'orange' : 'blue',
    synthValue: def.synthValue,
    count,
    iconKey: def.spriteKey,
  };
}

export function createConsumableItem(consumableId: string, count = 1): InventoryItem {
  const def = CONSUMABLE_MAP[consumableId] ?? CONSUMABLES[0];
  return {
    uid: nextUid('item'),
    kind: 'consumable',
    refId: def.id,
    name: def.name,
    rarity: def.rarity,
    synthValue: def.synthValue,
    count,
    iconKey: def.spriteKey,
  };
}

// ================= 原版 2011 真实装备名称与图标池（1:1 复刻新浪官网资料库！） =================
interface EquipArchetype {
  name: string;
  iconKey: string;
}

const WEAPON_ARCHETYPES: Record<WeaponType, EquipArchetype[]> = {
  sharp: [
    { name: '庖丁刃', iconKey: 'wpn_kitchen_blade' },
    { name: '大头刺', iconKey: 'wpn_pencil_pierce' },
    { name: '透骨刺', iconKey: 'wpn_umbrella_spear' },
    { name: '流云剑', iconKey: 'wpn_cloud_katana' },
    { name: '血域刀', iconKey: 'wpn_blood_saber' },
  ],
  blunt: [
    { name: '祛秽锤', iconKey: 'wpn_plunger_club' },
    { name: '饕餮棒', iconKey: 'wpn_meat_club' },
    { name: '拳击棒', iconKey: 'wpn_boxing_club' },
    { name: '万钧锤', iconKey: 'wpn_100t_hammer' },
    { name: '震天万钧锤', iconKey: 'wpn_100t_hammer' },
  ],
  fist: [
    { name: '挠挠拳套', iconKey: 'wpn_cat_mitt' },
    { name: '香蕉拳套', iconKey: 'wpn_banana_glove' },
    { name: '暴熊爪', iconKey: 'wpn_bear_claw' },
    { name: '银鲨爪', iconKey: 'wpn_shark_katar' },
    { name: '钦原银鲨爪', iconKey: 'wpn_shark_katar' },
  ],
};

const ARMOR_ARCHETYPES: Record<Exclude<EquipSlot, 'weapon'>, EquipArchetype[]> = {
  helm: [
    { name: '铁锅帽', iconKey: 'arm_wok_hat' },
    { name: '轻皮帽', iconKey: 'arm_hunter_cap' },
    { name: '火云猎帽', iconKey: 'arm_hunter_cap' },
    { name: '奔豹战盔', iconKey: 'arm_emerald_helm' },
    { name: '寒幽战盔', iconKey: 'arm_emerald_helm' },
  ],
  armor: [
    { name: '龟仙胸甲', iconKey: 'arm_turtle_armor' },
    { name: '隐匿束身', iconKey: 'arm_stealth_suit' },
    { name: '火云战甲', iconKey: 'arm_flame_armor' },
    { name: '风来之衣', iconKey: 'arm_wind_vest' },
    { name: '苍灵战甲', iconKey: 'arm_dragon_armor' },
  ],
  bracer: [
    { name: '猫爪护手', iconKey: 'wpn_cat_mitt' },
    { name: '轻革笼手', iconKey: 'arm_steel_gauntlets' },
    { name: '暴熊护腕', iconKey: 'wpn_bear_claw' },
    { name: '火云精钢腕', iconKey: 'arm_steel_gauntlets' },
    { name: '苍灵龙护手', iconKey: 'arm_steel_gauntlets' },
  ],
  belt: [
    { name: '铆钉皮带', iconKey: 'arm_studded_belt' },
    { name: '绿野战术腰带', iconKey: 'arm_studded_belt' },
    { name: '隐匿忍具带', iconKey: 'arm_studded_belt' },
    { name: '火云金扣带', iconKey: 'arm_studded_belt' },
    { name: '苍灵御神带', iconKey: 'arm_studded_belt' },
  ],
  boots: [
    { name: '系带轻皮靴', iconKey: 'arm_laced_boots' },
    { name: '赤毛雪地靴', iconKey: 'arm_fur_boots' },
    { name: '隐匿瞬步靴', iconKey: 'arm_laced_boots' },
    { name: '火云重战靴', iconKey: 'arm_fur_boots' },
    { name: '苍灵踏风靴', iconKey: 'arm_laced_boots' },
  ],
  ring: [
    { name: '黄玉戒指', iconKey: 'acc_gold_ring' },
    { name: '炽烈佩戒', iconKey: 'acc_gold_ring' },
    { name: '苍邃佩戒', iconKey: 'acc_sapphire_ring' },
    { name: '郁金佩戒', iconKey: 'acc_gold_ring' },
    { name: '寒星佩戒', iconKey: 'acc_sapphire_ring' },
  ],
  amulet: [
    { name: '蓝碧玺', iconKey: 'acc_jade_amulet' },
    { name: '凝碧勾玉', iconKey: 'acc_jade_amulet' },
    { name: '玫瑰心结', iconKey: 'acc_heart_key' },
    { name: '罗兰心结', iconKey: 'acc_heart_key' },
    { name: '寒星护符', iconKey: 'acc_jade_amulet' },
  ],
  cloak: [
    { name: '黄玉戒指', iconKey: 'acc_gold_ring' },
    { name: '苍邃佩戒', iconKey: 'acc_sapphire_ring' },
  ],
};

const SLOT_BASE_STATS: Record<EquipSlot, StatKey> = {
  weapon: 'maxAtk',
  helm: 'def',
  armor: 'def',
  bracer: 'hit',
  belt: 'hp',
  boots: 'dodge',
  ring: 'crit',
  amulet: 'chakra',
  cloak: 'crit',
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

export function rollAffixValue(stat: StatKey, level: number, qualityMult = 1): number {
  const lv = Math.max(1, level);
  switch (stat) {
    case 'str':
    case 'agi':
    case 'sta':
      return Math.max(4, Math.round((5 + lv * 1.45) * qualityMult * (0.88 + Math.random() * 0.28)));
    case 'maxAtk':
    case 'minAtk':
      return Math.max(6, Math.round((8 + lv * 2.1) * qualityMult * (0.88 + Math.random() * 0.28)));
    case 'hp':
      return Math.max(30, Math.round((45 + lv * 14) * qualityMult * (0.9 + Math.random() * 0.25)));
    case 'chakra':
      return Math.max(15, Math.round((20 + lv * 5.5) * qualityMult * (0.9 + Math.random() * 0.25)));
    case 'speed':
      return Math.max(2, Math.round((2 + lv * 0.35) * qualityMult));
    default:
      return Math.max(10, Math.round((14 + lv * 3.1) * qualityMult * (0.88 + Math.random() * 0.28)));
  }
}

const QUALITY_META: Record<
  EquipQuality,
  { affixCount: number; rarity: ItemRarity; synthValue: number; prefix: string; mult: number }
> = {
  white: { affixCount: 0, rarity: 'gray', synthValue: 16, prefix: '普通', mult: 0.85 },
  blue_1s: { affixCount: 1, rarity: 'blue', synthValue: 22, prefix: '精良', mult: 1.0 },
  blue_2s: { affixCount: 2, rarity: 'blue', synthValue: 31, prefix: '坚固轻巧', mult: 1.15 },
  orange_3s: { affixCount: 3, rarity: 'orange', synthValue: 39, prefix: '坚固轻巧柔韧的', mult: 1.32 },
  gold_4s: { affixCount: 4, rarity: 'gold', synthValue: 46, prefix: '神铸无双的', mult: 1.52 },
  green_set: { affixCount: 4, rarity: 'green', synthValue: 44, prefix: '英灵套装·', mult: 1.45 },
};

export const EQUIP_SETS: Record<string, { name: string; twoPieceDesc: string; fourPieceDesc: string }> = {
  valhalla_gale: {
    name: '英灵·疾风影套装',
    twoPieceDesc: '2件套：力量/敏捷/耐力 +45',
    fourPieceDesc: '4件套：攻速 +10%，暴击 +135，闪避 +135，最大体力 +480',
  },
  valhalla_aegis: {
    name: '英灵·不动明王套装',
    twoPieceDesc: '2件套：耐力 +75，防御 +95',
    fourPieceDesc: '4件套：最大体力 +850，格挡 +160，韧性 +150',
  },
  arena_champion: {
    name: '竞技·天下第一武道套',
    twoPieceDesc: '2件套：力量 +65，敏捷 +65',
    fourPieceDesc: '4件套：最大攻击 +140，命中 +150，破防 +150',
  },
};

export const ACTIVE_EQUIP_SLOTS: EquipSlot[] = [
  'weapon',
  'bracer',
  'ring',
  'amulet',
  'helm',
  'armor',
  'belt',
  'boots',
];

export function generateEquipment(
  playerLevel: number,
  quality: EquipQuality,
  forcedSlot?: EquipSlot,
  setId?: string,
  options?: { unidentified?: boolean; forcedWeaponType?: WeaponType }
): InventoryItem {
  const normalizedSlot: EquipSlot =
    forcedSlot === 'cloak'
      ? 'ring'
      : forcedSlot ?? ACTIVE_EQUIP_SLOTS[Math.floor(Math.random() * ACTIVE_EQUIP_SLOTS.length)];
  const meta = QUALITY_META[setId ? 'green_set' : quality];
  const lv = Math.max(1, playerLevel);
  const tierIdx = Math.min(4, Math.floor(lv / 13));

  let weaponType: WeaponType | undefined;
  let arch: EquipArchetype;

  if (normalizedSlot === 'weapon') {
    const wTypes: WeaponType[] = ['sharp', 'blunt', 'fist'];
    weaponType = options?.forcedWeaponType ?? wTypes[Math.floor(Math.random() * wTypes.length)];
    const pool = WEAPON_ARCHETYPES[weaponType];
    arch = pool[Math.min(pool.length - 1, tierIdx)];
  } else {
    const pool = ARMOR_ARCHETYPES[normalizedSlot];
    arch = pool[Math.min(pool.length - 1, tierIdx)];
  }

  const baseStatType = SLOT_BASE_STATS[normalizedSlot];
  const baseStatVal = rollAffixValue(baseStatType, lv, meta.mult * 1.35);

  const pickedStats = [...AFFIX_POOL].sort(() => Math.random() - 0.5).slice(0, meta.affixCount);
  const affixes: EquipAffix[] = pickedStats.map((st, idx) => ({
    id: `af_${idx}_${st}`,
    stat: st,
    value: rollAffixValue(st, lv, meta.mult),
    locked: false,
  }));

  const isUnid = Boolean(options?.unidentified);
  const setPrefix =
    setId && EQUIP_SETS[setId]
      ? `【${EQUIP_SETS[setId].name.slice(0, 5)}】`
      : meta.affixCount >= 3
        ? meta.prefix
        : `${meta.prefix}·`;

  return {
    uid: nextUid('eq'),
    kind: 'equip',
    refId: `eq_${normalizedSlot}_${lv}`,
    name: isUnid ? `未鉴定的${arch.name}` : `${setPrefix}${arch.name}`,
    rarity: isUnid ? 'gray' : meta.rarity,
    synthValue: meta.synthValue,
    count: 1,
    iconKey: arch.iconKey,
    slot: normalizedSlot,
    quality: setId ? 'green_set' : quality,
    levelReq: Math.max(1, Math.floor(lv / 5) * 5 || 1),
    weaponType,
    baseStatType,
    baseStatVal,
    enhanceLevel: 0,
    unidentified: isUnid,
    affixes,
    maxSockets: meta.affixCount >= 3 ? 2 : meta.affixCount >= 2 ? 1 : 0,
    gems: [],
    setId,
  };
}

export function appraiseEquipmentItem(item: InventoryItem, playerLevel: number): InventoryItem {
  if (!item.unidentified || item.kind !== 'equip') return item;
  const r = Math.random();
  const rolledQuality: EquipQuality =
    r < 0.08 ? 'gold_4s' : r < 0.32 ? 'orange_3s' : r < 0.72 ? 'blue_2s' : 'blue_1s';
  const fresh = generateEquipment(
    Math.max(item.levelReq ?? 1, playerLevel),
    rolledQuality,
    item.slot,
    undefined,
    { forcedWeaponType: item.weaponType }
  );
  return {
    ...fresh,
    uid: item.uid,
    iconKey: item.iconKey ?? fresh.iconKey,
  };
}

// Resolve 100% painted 2010 Pockie Ninja 1 PNG sprite for any inventory item (including legacy save items)
export function resolveItemSpriteUrl(
  item: InventoryItem,
  preferChibiForOutfit = false
): string {
  if (item.kind === 'outfit') {
    if (preferChibiForOutfit) {
      return OUTFIT_SPRITES[item.refId] ?? OUTFIT_SPRITES.little_jun;
    }
    const suitKey =
      item.rarity === 'orange' ? 'suit_orange' : item.rarity === 'blue' ? 'suit_blue' : 'suit_gray';
    return ITEM_SPRITES[item.iconKey ?? suitKey] ?? OUTFIT_SPRITES[item.refId] ?? ITEM_SPRITES.suit_gray;
  }

  if (item.kind === 'pet') {
    return PET_SPRITES[item.refId] ?? PET_SPRITES.riceball_pet;
  }

  if (item.iconKey && ITEM_SPRITES[item.iconKey]) {
    return ITEM_SPRITES[item.iconKey];
  }

  if (item.kind === 'gem') {
    const g = GEM_MAP[item.refId];
    return ITEM_SPRITES[g?.spriteKey ?? 'gem_emerald'] ?? ITEM_SPRITES.gem_emerald;
  }

  if (item.kind === 'consumable') {
    const c = CONSUMABLE_MAP[item.refId];
    return ITEM_SPRITES[c?.spriteKey ?? 'itm_riceball'] ?? ITEM_SPRITES.itm_riceball;
  }

  // Legacy equipment fallback by slot & weaponType
  if (item.slot === 'weapon') {
    if (item.weaponType === 'blunt') {
      return item.rarity === 'orange' || item.rarity === 'gold'
        ? ITEM_SPRITES.wpn_100t_hammer
        : ITEM_SPRITES.wpn_meat_club;
    }
    if (item.weaponType === 'fist') {
      return item.rarity === 'orange' || item.rarity === 'gold'
        ? ITEM_SPRITES.wpn_shark_katar
        : ITEM_SPRITES.wpn_bear_claw;
    }
    return item.rarity === 'orange' || item.rarity === 'gold'
      ? ITEM_SPRITES.wpn_blood_saber
      : ITEM_SPRITES.wpn_cloud_katana;
  }
  if (item.slot === 'helm') {
    return item.rarity === 'gray' ? ITEM_SPRITES.arm_wok_hat : ITEM_SPRITES.arm_hunter_cap;
  }
  if (item.slot === 'armor') {
    return item.rarity === 'orange' || item.rarity === 'gold'
      ? ITEM_SPRITES.arm_flame_armor
      : ITEM_SPRITES.arm_turtle_armor;
  }
  if (item.slot === 'bracer') return ITEM_SPRITES.arm_steel_gauntlets;
  if (item.slot === 'belt') return ITEM_SPRITES.arm_studded_belt;
  if (item.slot === 'boots') return ITEM_SPRITES.arm_laced_boots;
  if (item.slot === 'ring' || item.slot === 'cloak') return ITEM_SPRITES.acc_gold_ring;
  return ITEM_SPRITES.acc_heart_key;
}
