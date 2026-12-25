import type { GameState } from '../types/game';

export type GameWindowId =
  | 'bag'
  | 'character'
  | 'wardrobe'
  | 'pets'
  | 'skills'
  | 'synthesis'
  | 'forge'
  | 'shop'
  | 'world_map'
  | 'explore'
  | 'las_noches'
  | 'valhalla'
  | 'arena'
  | 'jars'
  | 'slaves'
  | 'codex'
  | 'quests'
  | 'training'
  | 'market'
  | 'tournament'
  | 'rankings';

export interface QuestDef {
  id: string;
  category: 'main' | 'daily';
  title: string;
  desc: string;
  targetWindow: GameWindowId;
  getProgress: (state: GameState) => { current: number; target: number };
  rewards: {
    exp: number;
    stones: number;
    medals?: number;
    gold?: number;
    itemRefId?: string;
    itemCount?: number;
  };
}

export const PN1_QUESTS: QuestDef[] = [
  {
    id: 'q_first_explore',
    category: 'main',
    title: '野外探索·翻开忍牌',
    desc: '前往樱之大陆（耳语森林或伏龙通道），点击【野外探索】触发5张绿牌摸奖！',
    targetWindow: 'explore',
    getProgress: (s) => ({ current: s.questCounters.cardFlipsCount, target: 1 }),
    rewards: { exp: 180, stones: 1200, itemRefId: 'watermelon', itemCount: 2 },
  },
  {
    id: 'q_first_jar',
    category: 'daily',
    title: '抽奖罐子',
    desc: '打开抽奖罐子（小学生彩罐/神秘彩罐）砸碎2个罐子获得奖品！',
    targetWindow: 'jars',
    getProgress: (s) => ({ current: s.questCounters.jarsSmashed, target: 2 }),
    rewards: { exp: 340, stones: 2200, gold: 45 },
  },
  {
    id: 'q_arena_slave',
    category: 'daily',
    title: '挑战竞技场',
    desc: '挑战竞技场对手提升你的军阶（学前班→小学→初中→高中）并抓捕奴隶！',
    targetWindow: 'arena',
    getProgress: (s) => ({ current: s.questCounters.arenaWins, target: 1 }),
    rewards: { exp: 420, stones: 2600, medals: 40 },
  },
  {
    id: 'q_first_hunt',
    category: 'daily',
    title: '挑战英灵殿与野怪',
    desc: '在野外探索、老虎机或英灵殿中击败 3 名敌人。',
    targetWindow: 'valhalla',
    getProgress: (s) => ({ current: s.questCounters.monstersDefeated, target: 3 }),
    rewards: { exp: 260, stones: 1600, itemRefId: 'icha_page_3', itemCount: 1 },
  },
  {
    id: 'q_vulture_synth',
    category: 'main',
    title: '百变合成·召唤食腐秃鹰',
    desc: '点击背包【快速合成】或合成屋（向日葵 + 匿名名片×2 = 100%必出食腐秃鹰！）。',
    targetWindow: 'synthesis',
    getProgress: (s) => ({ current: s.questCounters.synthsCount, target: 1 }),
    rewards: { exp: 300, stones: 2000, medals: 30, itemRefId: 'blue_outfit_box', itemCount: 1 },
  },
  {
    id: 'q_first_forge',
    category: 'main',
    title: '铸造屋·强化与洗炼',
    desc: '打开天使城【铸造屋】对装备进行强化、洗炼、附魔或打孔 2 次。',
    targetWindow: 'forge',
    getProgress: (s) => ({ current: s.questCounters.forgesCount, target: 2 }),
    rewards: { exp: 320, stones: 1800, itemRefId: 'socket_drill', itemCount: 1 },
  },
  {
    id: 'q_las_noches_5',
    category: 'main',
    title: '恶魔城·突破虚夜宫第5层',
    desc: '携带义骸进入虚夜宫连续闯关，击败第 5 层守关领主。',
    targetWindow: 'las_noches',
    getProgress: (s) => ({ current: s.lasNochesFloor, target: 5 }),
    rewards: { exp: 650, stones: 4500, gold: 80, itemRefId: 'orange_outfit_box', itemCount: 1 },
  },
  {
    id: 'q_collect_6_outfits',
    category: 'main',
    title: '看我72变·点亮6套外套',
    desc: '通过合成、砸彩罐或开启许愿罐收集 6 种不同动漫人物外套。',
    targetWindow: 'codex',
    getProgress: (s) => ({ current: s.collectedOutfitIds.length, target: 6 }),
    rewards: { exp: 900, stones: 6000, gold: 120, itemRefId: 'lucky_gem', itemCount: 2 },
  },
  {
    id: 'q_las_noches_20',
    category: 'main',
    title: '十刃讨伐·虚夜宫第20层',
    desc: '搭配你的6槽忍术流派（如冰封炸弹或风沙反伤），登上虚夜宫第 20 层！',
    targetWindow: 'las_noches',
    getProgress: (s) => ({ current: s.lasNochesFloor, target: 20 }),
    rewards: { exp: 1800, stones: 12000, gold: 200, itemRefId: 'orange_outfit_box', itemCount: 1 },
  },
];
