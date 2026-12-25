import { OUTFITS, OUTFIT_MAP } from '../data/outfits';
import {
  GEM_MAP,
  PETS,
  PET_MAP,
  createConsumableItem,
  createGemItem,
  createOutfitItem,
  createPetItem,
  generateEquipment,
} from '../data/itemsAndPets';
import type {
  ComputedStats,
  EquipQuality,
  EquipSlot,
  GameState,
  InventoryItem,
  StatKey,
} from '../types/game';

export function expForNextLevel(level: number): number {
  return Math.round(100 + level * 65 + Math.pow(level, 1.82) * 17);
}

export function computePlayerStats(state: GameState): ComputedStats {
  const outfitItem =
    state.inventory.find((i) => i.uid === state.equippedOutfitUid) ??
    state.inventory.find((i) => i.kind === 'outfit');
  const outfit = OUTFIT_MAP[outfitItem?.refId ?? 'little_jun'] ?? OUTFITS[0];
  const plus = outfitItem?.plusLevel ?? 0;

  // Base flat stats before BMV scaling
  const flat: Record<StatKey, number> = {
    str: Math.round(16 + state.level * 3.3 + outfit.baseStr + plus * outfit.strGrowth * 8.5),
    agi: Math.round(16 + state.level * 3.3 + outfit.baseAgi + plus * outfit.agiGrowth * 8.5),
    sta: Math.round(16 + state.level * 3.6 + outfit.baseSta + plus * outfit.staGrowth * 8.5),
    minAtk: Math.round(20 + state.level * 4.4),
    maxAtk: Math.round(28 + state.level * 5.8),
    speed: 0,
    hp: Math.round(255 + state.level * 48),
    chakra: Math.round(190 + state.level * 15),
    hit: Math.round(68 + state.level * 12),
    dodge: Math.round(26 + state.level * 6),
    crit: Math.round(34 + state.level * 6),
    const: Math.round(26 + state.level * 6),
    pierce: Math.round(26 + state.level * 5),
    block: Math.round(26 + state.level * 5),
    def: Math.round(28 + state.level * 8),
    defBreak: Math.round(18 + state.level * 5),
  };

  // 外套录 (Outfit Codex) 收集加成：每点亮 1 套动漫外套，全基础三围 +4
  const codexBonus = state.collectedOutfitIds.length * 4;
  flat.str += codexBonus;
  flat.agi += codexBonus;
  flat.sta += codexBonus;

  // 8-Slot Equipment + Forge Enhancement (+14% per enhance level) + Enchant + Affixes + Socketed Gems + Set Counts
  const setCounts: Record<string, number> = {};
  (Object.keys(state.equippedGear) as EquipSlot[]).forEach((slot) => {
    const uid = state.equippedGear[slot];
    if (!uid) return;
    const eq = state.inventory.find((i) => i.uid === uid);
    if (!eq || eq.unidentified) return;

    if (eq.setId) {
      setCounts[eq.setId] = (setCounts[eq.setId] ?? 0) + 1;
    }

    const enhMult = 1 + (eq.enhanceLevel ?? 0) * 0.14;
    if (eq.baseStatType && eq.baseStatVal) {
      const val = Math.round(eq.baseStatVal * enhMult);
      flat[eq.baseStatType] += val;
      if (eq.baseStatType === 'maxAtk') {
        flat.minAtk += Math.round(val * 0.74);
      }
    }

    // 武器流派契合（锐器/钝器/拳套与当前外套匹配时 +12% 武器攻击）
    if (slot === 'weapon' && eq.weaponType === outfit.weaponPreference && eq.baseStatVal) {
      const matchBonus = Math.round(eq.baseStatVal * enhMult * 0.12);
      flat.maxAtk += matchBonus;
      flat.minAtk += Math.round(matchBonus * 0.75);
    }

    if (eq.enchantBonus) {
      flat[eq.enchantBonus.stat] += eq.enchantBonus.value;
      if (eq.enchantBonus.stat === 'maxAtk') flat.minAtk += Math.round(eq.enchantBonus.value * 0.72);
    }

    eq.affixes?.forEach((af) => {
      flat[af.stat] += af.value;
      if (af.stat === 'maxAtk') flat.minAtk += Math.round(af.value * 0.72);
    });

    eq.gems?.forEach((gemId) => {
      const gem = GEM_MAP[gemId];
      if (gem) flat[gem.stat] += gem.value;
    });
  });

  // 绿色英灵殿/竞技套装效果 (2件套 / 4件套)
  Object.entries(setCounts).forEach(([setId, cnt]) => {
    if (setId === 'valhalla_aegis') {
      if (cnt >= 2) {
        flat.sta += 75;
        flat.def += 95;
      }
      if (cnt >= 4) {
        flat.hp += 850;
        flat.block += 160;
        flat.const += 150;
      }
    } else if (setId === 'arena_champion') {
      if (cnt >= 2) {
        flat.str += 65;
        flat.agi += 65;
      }
      if (cnt >= 4) {
        flat.maxAtk += 140;
        flat.minAtk += 100;
        flat.hit += 150;
        flat.defBreak += 150;
      }
    } else {
      if (cnt >= 2) {
        flat.str += 45;
        flat.agi += 45;
        flat.sta += 45;
      }
      if (cnt >= 4) {
        flat.speed += 5;
        flat.crit += 135;
        flat.dodge += 135;
        flat.hp += 480;
      }
    }
  });

  // 出战宠物光环加成（+9二阶、+18三阶额外突破）
  if (state.equippedPetUid) {
    const petItem = state.inventory.find((i) => i.uid === state.equippedPetUid);
    const petDef = petItem ? PET_MAP[petItem.refId] : undefined;
    if (petDef && petItem) {
      const pLv = petItem.plusLevel ?? 0;
      const evoBonus = pLv >= 18 ? 0.65 : pLv >= 9 ? 0.3 : 0;
      const petScale = 1 + pLv * 0.18 + evoBonus;
      flat[petDef.auraStat] += Math.round(petDef.auraValue * petScale);
    }
  }

  // ================= 原版五大国属性加成（新浪2011新手教程真实设定） =================
  let villageAtkDefMult = 1.0;
  let villageSpeedMult = 1.0;
  let damageReductionPct = 0;

  if (state.village === '火之村') {
    damageReductionPct = 6;
  } else if (state.village === '水之村') {
    flat.hit += 75;
  } else if (state.village === '风之村') {
    villageAtkDefMult = 1.06;
  } else if (state.village === '雷之村') {
    villageSpeedMult = 1.08;
  } else if (state.village === '土之村') {
    flat.crit += 65;
  }

  // ================= 原版隐藏 BMV 百分比成长公式 =================
  const strMultPct = Number((flat.str / outfit.bmvStr).toFixed(1));
  const agiMultPct = Number((flat.agi / outfit.bmvAgi).toFixed(1));
  const staMultPct = Number((flat.sta / outfit.bmvSta).toFixed(1));

  const atkMultiplier = (1 + strMultPct / 100) * villageAtkDefMult;
  const hpMultiplier = 1 + staMultPct / 100;
  const speedFromAgi = agiMultPct * 0.012;

  const minAtk = Math.round(flat.minAtk * atkMultiplier);
  const maxAtk = Math.max(minAtk + 6, Math.round(flat.maxAtk * atkMultiplier));
  const hp = Math.round(flat.hp * hpMultiplier);
  const chakra = Math.round(flat.chakra * (1 + staMultPct / 130));
  const speed = Number(((1.05 + speedFromAgi + flat.speed * 0.02) * villageSpeedMult).toFixed(2));
  const def = Math.round(flat.def * villageAtkDefMult);

  const block = Math.round(flat.block + (flat.str / outfit.bmvStr) * 4.5);
  const dodge = Math.round(flat.dodge + (flat.agi / outfit.bmvAgi) * 4.5);

  const combatPower = Math.round(
    (minAtk + maxAtk) * 2.45 +
      hp * 0.38 +
      chakra * 0.3 +
      speed * 270 +
      (flat.hit + dodge + flat.crit + flat.const + flat.pierce + block + def + flat.defBreak) * 0.86 +
      damageReductionPct * 28
  );

  return {
    level: state.level,
    str: flat.str,
    agi: flat.agi,
    sta: flat.sta,
    strMultPct,
    agiMultPct,
    staMultPct,
    minAtk,
    maxAtk,
    hp,
    chakra,
    speed,
    hit: flat.hit,
    dodge,
    crit: flat.crit,
    const: flat.const,
    pierce: flat.pierce,
    block,
    def,
    defBreak: flat.defBreak,
    damageReductionPct,
    combatPower,
  };
}

// ================= 《小小忍者》1 百变合成（三合一公式引擎） =================
export interface SynthesisPreview {
  recipeTitle: string;
  resultDesc: string;
  successRate: number;
  stoneCost: number;
  execute: (playerLevel: number) => InventoryItem;
}

export function getSynthesisPreview(
  slots: [InventoryItem | null, InventoryItem | null, InventoryItem | null],
  alwaysSuccess = false
): SynthesisPreview | null {
  if (!slots[0] || !slots[1] || !slots[2]) return null;
  // Slot 0 is Main Item (主物品), Slot 1 & 2 are Catalysts (催化副料), matching Sina 2011 Synthesis rules!
  const mainSlot = slots[0];
  const items = [slots[0], slots[1], slots[2]];

  const hasLuckyGem = items.some((i) => i.kind === 'consumable' && i.refId === 'lucky_gem');
  const outfits = items.filter((i) => i.kind === 'outfit');
  const pets = items.filter((i) => i.kind === 'pet');
  const equips = items.filter((i) => i.kind === 'equip');
  const gems = items.filter((i) => i.kind === 'gem');
  const consumables = items.filter((i) => i.kind === 'consumable');

  const capRate = (r: number) => (alwaysSuccess ? 100 : Math.min(100, Math.max(18, Math.round(r))));

  // 1. 外套突破升级：3件同款外套（或 主外套 + 同品阶外套 + 幸运宝石） -> +1（0->+1 原版100%成功！）
  if (
    (outfits.length === 3 && outfits[0].refId === outfits[1].refId && outfits[1].refId === outfits[2].refId) ||
    (outfits.length === 2 && hasLuckyGem && outfits[0].rarity === outfits[1].rarity)
  ) {
    const main = [...outfits].sort((a, b) => (b.plusLevel ?? 0) - (a.plusLevel ?? 0))[0];
    const curPlus = main.plusLevel ?? 0;
    const nextPlus = Math.min(27, curPlus + 1);
    const baseRate = curPlus === 0 ? 100 : 95 - curPlus * 4.2 + (hasLuckyGem ? 22 : 0);
    return {
      recipeTitle: `外套升级合成 (+${nextPlus})`,
      resultDesc: `主外套【${main.name}】突破至 +${nextPlus}（+0→+1 必定100%成功；失败保留主外套）`,
      successRate: curPlus === 0 ? 100 : capRate(baseRate),
      stoneCost: 500 + nextPlus * 320,
      execute: () => createOutfitItem(main.refId, nextPlus),
    };
  }

  // 2. 亲热天堂上+中+下三卷残页 -> 《亲热天堂》珍藏本
  const pageIds = new Set(consumables.map((c) => c.refId));
  if (pageIds.has('icha_page_1') && pageIds.has('icha_page_2') && pageIds.has('icha_page_3')) {
    return {
      recipeTitle: '配方合成：《亲热天堂》珍藏本',
      resultDesc: '集齐上/中/下三卷残页，100% 装订成《亲热天堂》珍藏本！',
      successRate: 100,
      stoneCost: 300,
      execute: () => createConsumableItem('icha_volume', 1),
    };
  }

  // 3. 3颗同款1级宝石 -> 3级璀璨宝石
  if (gems.length === 3 && gems[0].refId === gems[1].refId && gems[1].refId === gems[2].refId && gems[0].refId.endsWith('_1')) {
    const upgradedId = gems[0].refId.replace('_1', '_3');
    return {
      recipeTitle: '宝石三合一精炼',
      resultDesc: `100% 合成为高阶【${GEM_MAP[upgradedId]?.name ?? '3级璀璨宝石'}】`,
      successRate: 100,
      stoneCost: 450,
      execute: () => createGemItem(upgradedId, 1),
    };
  }

  // 4. 原版2011神配方：30价值宠物 + 匿名名片 + 匿名名片 = 100% 必出【食腐秃鹰】
  const anonCards = consumables.filter((c) => c.refId === 'anon_card');
  if (pets.length === 1 && pets[0].synthValue === 30 && anonCards.length === 2) {
    return {
      recipeTitle: '传奇配方：100% 召唤【食腐秃鹰】',
      resultDesc: '2011全服流传秘方【30宠 + 匿名名片×2】零失败合出流血神宠【食腐秃鹰】！',
      successRate: 100,
      stoneCost: 480,
      execute: () => createPetItem('vulture_pet', pets[0].plusLevel ?? 0),
    };
  }

  // 5. 3只同款宠物 -> 宠物 +1 进化（+9 二段形态进化，+18 三段究极形态！）
  if (pets.length === 3 && pets[0].refId === pets[1].refId && pets[1].refId === pets[2].refId) {
    const mainPet = [...pets].sort((a, b) => (b.plusLevel ?? 0) - (a.plusLevel ?? 0))[0];
    const curPlus = mainPet.plusLevel ?? 0;
    const nextPlus = Math.min(18, curPlus + 1);
    const evoHint = nextPlus === 9 ? ' ★触发二阶形态进化！' : nextPlus === 18 ? ' ★触发三阶究极形态进化！' : '';
    return {
      recipeTitle: `宠物强化进化 (+${nextPlus})`,
      resultDesc: `【${mainPet.name}】提升至 +${nextPlus}${evoHint}`,
      successRate: curPlus === 0 ? 100 : capRate(93 - curPlus * 4),
      stoneCost: 600 + nextPlus * 280,
      execute: () => createPetItem(mainPet.refId, nextPlus),
    };
  }

  // 6. 新浪2011攻略宠物升阶与大西瓜洗龙配方：
  // - 40宠 + 大西瓜(32)×2 (或30+价值副料×2) = 100%不掉阶转换 40价值龙/通灵/尾兽宠（高概率出冰钻龙宝宝/九尾灵狐）
  // - 30宠 + 30+价值副料×2 = 进阶为 40价值稀有宠物！
  if (pets.length >= 1 && (mainSlot.kind === 'pet' || outfits.length === 0)) {
    const mainPet = mainSlot.kind === 'pet' ? mainSlot : [...pets].sort((a, b) => b.synthValue - a.synthValue)[0];
    const others = items.filter((i) => i !== mainPet);
    const minOtherVal = Math.min(others[0].synthValue, others[1].synthValue);
    const watermelons = consumables.filter((c) => c.refId === 'watermelon').length;

    if (mainPet.synthValue === 40 && (watermelons === 2 || minOtherVal >= 30)) {
      return {
        recipeTitle: watermelons === 2 ? '西瓜洗龙秘方：40阶神宠转换' : '40阶稀有神宠转换',
        resultDesc: '原版不掉阶洗宠配方！高概率直接洗出【冰钻龙宝宝】或【九尾灵狐】（保留+等级）！',
        successRate: watermelons === 2 ? 100 : capRate(92),
        stoneCost: 1400,
        execute: () => {
          const pool40 = PETS.filter((p) => p.synthValue === 40 && p.id !== mainPet.refId);
          if (Math.random() < 0.45 && mainPet.refId !== 'ice_dragon_pet') {
            return createPetItem('ice_dragon_pet', mainPet.plusLevel ?? 0);
          }
          const picked = pool40[Math.floor(Math.random() * pool40.length)] ?? PETS[PETS.length - 1];
          return createPetItem(picked.id, mainPet.plusLevel ?? 0);
        },
      };
    }

    if (mainPet.synthValue === 30 && minOtherVal >= 30) {
      return {
        recipeTitle: '宠物品质飞跃：30价值 → 40价值神宠',
        resultDesc: '【30宠 + 高价值副料×2】升阶为 40价值通灵/龙系神宠（赤丸 / 蛤蟆吉 / 冰钻龙宝宝 / 九尾灵狐）！',
        successRate: capRate(minOtherVal >= 35 || hasLuckyGem ? 86 : 72),
        stoneCost: 1350,
        execute: () => {
          const pool40 = PETS.filter((p) => p.synthValue === 40);
          const picked = pool40[Math.floor(Math.random() * pool40.length)];
          return createPetItem(picked.id, 0);
        },
      };
    }

    return {
      recipeTitle: '同阶宠物随机转换',
      resultDesc: `转换为另一只 ${mainPet.synthValue} 价值宠物（保留 +${mainPet.plusLevel ?? 0}）`,
      successRate: capRate(95),
      stoneCost: 700,
      execute: () => {
        const pool = PETS.filter((p) => p.synthValue === mainPet.synthValue && p.id !== mainPet.refId);
        const picked = pool[Math.floor(Math.random() * pool.length)] ?? PETS[0];
        return createPetItem(picked.id, mainPet.plusLevel ?? 0);
      },
    };
  }

  // 7. 纯正《小小忍者》1 外套三阶合成规则（灰27 -> 蓝35 -> 橙42）
  if (outfits.length >= 1) {
    const mainOut = mainSlot.kind === 'outfit' ? mainSlot : [...outfits].sort((a, b) => b.synthValue - a.synthValue)[0];
    const others = items.filter((i) => i !== mainOut);
    const minOtherVal = Math.min(others[0].synthValue, others[1].synthValue);

    if (mainOut.rarity === 'gray' && (minOtherVal >= 30 || hasLuckyGem)) {
      return {
        recipeTitle: '外套进阶：灰色(27) → 蓝色外套(35)',
        resultDesc: '原版配方【灰外套 + 2S蓝装/大西瓜×2】进阶为蓝色动漫角色外套（鸣人/佐助/一护/卡卡西/露琪亚等）！',
        successRate: capRate(hasLuckyGem ? 98 : 88),
        stoneCost: 1100,
        execute: () => {
          const pool = OUTFITS.filter((o) => o.rarity === 'blue');
          return createOutfitItem(pool[Math.floor(Math.random() * pool.length)].id, 0);
        },
      };
    }

    if (mainOut.rarity === 'blue' && (minOtherVal >= 36 || hasLuckyGem)) {
      return {
        recipeTitle: '外套进阶：蓝色(35) → 橙色顶级外套(42)',
        resultDesc: '原版配方【蓝外套 + 3S橙装×2】冲击小小忍者1最高品阶【橙色外套】（水门/鼬/我爱罗/冬狮郎/乌尔奇奥拉/蓝染/佩恩等）！',
        successRate: capRate(hasLuckyGem ? 95 : 80),
        stoneCost: 2600,
        execute: () => {
          const pool = OUTFITS.filter((o) => o.rarity === 'orange');
          return createOutfitItem(pool[Math.floor(Math.random() * pool.length)].id, 0);
        },
      };
    }

    // 同阶外套转换（灰+1S×2=灰；蓝+2S×2=蓝；橙+3S/2S×2=橙）并保留 +强化等级
    const tierLabel =
      mainOut.rarity === 'orange' ? '橙色高级(42)' : mainOut.rarity === 'blue' ? '蓝色中级(35)' : '灰色初级(27)';
    return {
      recipeTitle: `同阶变身转换（洗${tierLabel}角色）`,
      resultDesc: `随机转换为另一件【${tierLabel}】动漫人物外套，完整保留当前 +${mainOut.plusLevel ?? 0} 等级！`,
      successRate: capRate(95),
      stoneCost: 950,
      execute: () => {
        const pool = OUTFITS.filter((o) => o.rarity === mainOut.rarity && o.id !== mainOut.refId);
        const picked = pool[Math.floor(Math.random() * pool.length)] ?? OUTFITS[0];
        return createOutfitItem(picked.id, mainOut.plusLevel ?? 0);
      },
    };
  }

  // 8. 经典冲级与药品合成：辣椒/饭团 + 任意装备×2 = 经验之印；木叶秘药 + 装备×2 = 妙木山仙药
  if (consumables.some((c) => c.refId === 'red_chili' || c.refId === 'onigiri') && equips.length === 2) {
    return {
      recipeTitle: '速升配方：炼制【经验之印】',
      resultDesc: '原版冲级秘方【火红辣椒/饭团 + 装备×2】100% 合成经验之印！',
      successRate: 100,
      stoneCost: 280,
      execute: () => createConsumableItem('exp_seal', 1),
    };
  }
  if (consumables.some((c) => c.refId === 'konoha_potion') && equips.length === 2) {
    return {
      recipeTitle: '仙药调配：妙木山仙药',
      resultDesc: '【木叶秘药 + 装备×2】100% 合成 +100 行动力妙木山仙药！',
      successRate: 100,
      stoneCost: 520,
      execute: () => createConsumableItem('toad_elixir', 1),
    };
  }

  // 9. 装备升阶（1S×3=2S, 2S×3=3S橙装, 3S×3=4S神铸金装）
  const avgVal = (items[0].synthValue + items[1].synthValue + items[2].synthValue) / 3;
  let targetQuality: EquipQuality = 'blue_1s';
  let label = '精良(1S)蓝装';
  let rate = 88;

  if (avgVal >= 38 || (equips.some((e) => e.quality === 'orange_3s') && hasLuckyGem)) {
    targetQuality = 'gold_4s';
    label = '神铸(4S)金装';
    rate = hasLuckyGem ? 82 : 55;
  } else if (avgVal >= 30) {
    targetQuality = 'orange_3s';
    label = '传说(3S)橙装';
    rate = hasLuckyGem ? 94 : 68;
  } else if (avgVal >= 21) {
    targetQuality = 'blue_2s';
    label = '稀有(2S)蓝装';
    rate = items.some((i) => i.synthValue >= 30) ? 100 : 72;
  }

  return {
    recipeTitle: `装备三合一锻造 → ${label}`,
    resultDesc: `基于三件材料价值（均值 ${Math.round(avgVal)}），合成为当前等级【${label}】`,
    successRate: capRate(rate),
    stoneCost: Math.round(avgVal * 32),
    execute: (playerLevel: number) => generateEquipment(playerLevel, targetQuality),
  };
}
