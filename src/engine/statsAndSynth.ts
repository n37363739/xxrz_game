import { OUTFITS, OUTFIT_MAP } from '../data/outfits';
import {
  BLOODLINES,
  GEM_MAP,
  PETS,
  PET_MAP,
  ZANPAKUTOS,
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
  return Math.round(100 + level * 65 + Math.pow(level, 1.85) * 18);
}

export function computePlayerStats(state: GameState): ComputedStats {
  const outfitItem =
    state.inventory.find((i) => i.uid === state.equippedOutfitUid) ??
    state.inventory.find((i) => i.kind === 'outfit');
  const outfit = OUTFIT_MAP[outfitItem?.refId ?? 'little_jun'] ?? OUTFITS[0];
  const plus = outfitItem?.plusLevel ?? 0;

  // Base flat stats before BMV scaling
  const flat: Record<StatKey, number> = {
    str: Math.round(15 + state.level * 3.2 + outfit.baseStr + plus * outfit.strGrowth * 8),
    agi: Math.round(15 + state.level * 3.2 + outfit.baseAgi + plus * outfit.agiGrowth * 8),
    sta: Math.round(15 + state.level * 3.5 + outfit.baseSta + plus * outfit.staGrowth * 8),
    minAtk: Math.round(18 + state.level * 4.2),
    maxAtk: Math.round(26 + state.level * 5.6),
    speed: 0,
    hp: Math.round(240 + state.level * 46),
    chakra: Math.round(180 + state.level * 14),
    hit: Math.round(64 + state.level * 12),
    dodge: Math.round(24 + state.level * 6),
    crit: Math.round(32 + state.level * 6),
    const: Math.round(24 + state.level * 6),
    pierce: Math.round(24 + state.level * 5),
    block: Math.round(24 + state.level * 5),
    def: Math.round(25 + state.level * 8),
    defBreak: Math.round(16 + state.level * 5),
  };

  // Outfit Collection Codex Bonus (+3 all base stats per collected outfit)
  const codexBonus = state.collectedOutfitIds.length * 3;
  flat.str += codexBonus;
  flat.agi += codexBonus;
  flat.sta += codexBonus;

  // Equipment bonuses + Enhance (+12% base stat per enhance level) + Affixes + Gems + Set counts
  const setCounts: Record<string, number> = {};
  (Object.keys(state.equippedGear) as EquipSlot[]).forEach((slot) => {
    const uid = state.equippedGear[slot];
    if (!uid) return;
    const eq = state.inventory.find((i) => i.uid === uid);
    if (!eq) return;

    if (eq.setId) {
      setCounts[eq.setId] = (setCounts[eq.setId] ?? 0) + 1;
    }

    const enhMult = 1 + (eq.enhanceLevel ?? 0) * 0.14;
    if (eq.baseStatType && eq.baseStatVal) {
      const val = Math.round(eq.baseStatVal * enhMult);
      flat[eq.baseStatType] += val;
      if (eq.baseStatType === 'maxAtk') {
        flat.minAtk += Math.round(val * 0.72);
      }
    }

    // Weapon affinity match with outfit (+10% weapon attack)
    if (slot === 'weapon' && eq.weaponType === outfit.weaponPreference && eq.baseStatVal) {
      const matchBonus = Math.round(eq.baseStatVal * enhMult * 0.12);
      flat.maxAtk += matchBonus;
      flat.minAtk += Math.round(matchBonus * 0.75);
    }

    eq.affixes?.forEach((af) => {
      flat[af.stat] += af.value;
      if (af.stat === 'maxAtk') flat.minAtk += Math.round(af.value * 0.7);
    });

    eq.gems?.forEach((gemId) => {
      const gem = GEM_MAP[gemId];
      if (gem) flat[gem.stat] += gem.value;
    });
  });

  // Valhalla Set Bonuses (2pc / 4pc)
  Object.entries(setCounts).forEach(([, cnt]) => {
    if (cnt >= 2) {
      flat.str += 45;
      flat.agi += 45;
      flat.sta += 45;
    }
    if (cnt >= 4) {
      flat.crit += 128;
      flat.dodge += 128;
      flat.hit += 128;
      flat.hp += 450;
    }
  });

  // Pet Aura
  if (state.equippedPetUid) {
    const petItem = state.inventory.find((i) => i.uid === state.equippedPetUid);
    const petDef = petItem ? PET_MAP[petItem.refId] : undefined;
    if (petDef && petItem) {
      const petScale = 1 + (petItem.plusLevel ?? 0) * 0.18;
      flat[petDef.auraStat] += Math.round(petDef.auraValue * petScale);
    }
  }

  // Pockie Ninja 2: Bloodline Limit & Bloodsouls
  if (state.activeBloodlineId) {
    const bl = BLOODLINES.find((b) => b.id === state.activeBloodlineId);
    const blLv = state.bloodlineLevels[state.activeBloodlineId] ?? 1;
    if (bl) {
      const scale = 1 + (blLv - 1) * 0.22;
      (Object.entries(bl.bonuses) as [StatKey, number][]).forEach(([k, v]) => {
        flat[k] += Math.round(v * scale);
      });
    }
  }
  state.equippedBloodsouls.forEach((bs) => {
    flat[bs.stat] += bs.value;
  });

  // Pockie Ninja 2: Zanpakuto & Bankai Crystals
  const zanDef = ZANPAKUTOS.find((z) => z.id === state.zanpakuto.activeId);
  if (zanDef) {
    const spiritMult = 1 + (state.zanpakuto.spiritLevel - 1) * 0.16;
    (Object.entries(zanDef.baseBonuses) as [StatKey, number][]).forEach(([k, v]) => {
      flat[k] += Math.round(v * spiritMult);
    });
  }
  state.zanpakuto.refineStats.forEach((af) => {
    flat[af.stat] += af.value;
  });
  state.zanpakuto.crystals.forEach((cr) => {
    if (cr.slot <= state.zanpakuto.bankaiLevel) {
      flat[cr.stat] += cr.value;
    }
  });

  // ================= Authentic Pockie Ninja BMV Multiplier Formulas =================
  // (Total Stat / Outfit BMV) = % multiplier & secondary stat conversion
  const strMultPct = Number((flat.str / outfit.bmvStr).toFixed(1));
  const agiMultPct = Number((flat.agi / outfit.bmvAgi).toFixed(1));
  const staMultPct = Number((flat.sta / outfit.bmvSta).toFixed(1));

  const atkMultiplier = 1 + strMultPct / 100;
  const hpMultiplier = 1 + staMultPct / 100;
  const speedFromAgi = agiMultPct * 0.012; // Smooth ATB scaling

  const minAtk = Math.round(flat.minAtk * atkMultiplier);
  const maxAtk = Math.max(minAtk + 6, Math.round(flat.maxAtk * atkMultiplier));
  const hp = Math.round(flat.hp * hpMultiplier);
  const chakra = Math.round(flat.chakra * (1 + staMultPct / 135));
  const speed = Number((1.05 + speedFromAgi + flat.speed * 0.02).toFixed(2));

  // Strength adds Block (1 unit per BMV, scaled to 16pt=1% system), Agility adds Dodge
  const block = Math.round(flat.block + (flat.str / outfit.bmvStr) * 4.5);
  const dodge = Math.round(flat.dodge + (flat.agi / outfit.bmvAgi) * 4.5);

  const combatPower = Math.round(
    (minAtk + maxAtk) * 2.4 +
      hp * 0.38 +
      chakra * 0.3 +
      speed * 260 +
      (flat.hit + dodge + flat.crit + flat.const + flat.pierce + block + flat.def + flat.defBreak) * 0.85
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
    def: flat.def,
    defBreak: flat.defBreak,
    combatPower,
  };
}

// ================= 经典 3 合 1 合成屋公式引擎 =================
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
  const items = [slots[0], slots[1], slots[2]];

  const hasLuckyGem = items.some((i) => i.kind === 'consumable' && i.refId === 'lucky_gem');
  const outfits = items.filter((i) => i.kind === 'outfit');
  const pets = items.filter((i) => i.kind === 'pet');
  const equips = items.filter((i) => i.kind === 'equip');
  const gems = items.filter((i) => i.kind === 'gem');
  const consumables = items.filter((i) => i.kind === 'consumable');

  const capRate = (r: number) => (alwaysSuccess ? 100 : Math.min(100, Math.max(15, Math.round(r))));

  // 1. 3个相同外套 -> 外套 +1 突破强化（或 主外套 + 同品质外套 + 幸运宝石）
  if (
    (outfits.length === 3 && outfits[0].refId === outfits[1].refId && outfits[1].refId === outfits[2].refId) ||
    (outfits.length === 2 && hasLuckyGem && outfits[0].rarity === outfits[1].rarity)
  ) {
    const main = [...outfits].sort((a, b) => (b.plusLevel ?? 0) - (a.plusLevel ?? 0))[0];
    const nextPlus = Math.min(27, (main.plusLevel ?? 0) + 1);
    const baseRate = 96 - (main.plusLevel ?? 0) * 4 + (hasLuckyGem ? 20 : 0);
    return {
      recipeTitle: `外套突破强化 (+${nextPlus})`,
      resultDesc: `【${main.name}】突破至 +${nextPlus}（大幅提升力量/敏捷/耐力基础成长）`,
      successRate: capRate(baseRate),
      stoneCost: 600 + nextPlus * 350,
      execute: () => createOutfitItem(main.refId, nextPlus),
    };
  }

  // 2. 亲热天堂残页 1 + 2 + 3 -> 《亲热天堂》珍藏卷
  const pageIds = new Set(consumables.map((c) => c.refId));
  if (pageIds.has('icha_page_1') && pageIds.has('icha_page_2') && pageIds.has('icha_page_3')) {
    return {
      recipeTitle: '名著装订：亲热天堂全卷',
      resultDesc: '100% 合成为【《亲热天堂》珍藏卷】（使用得海量经验+石子+礼券）',
      successRate: 100,
      stoneCost: 300,
      execute: () => createConsumableItem('icha_volume', 1),
    };
  }

  // 3. 3颗同款1级宝石 -> 3级璀璨宝石
  if (gems.length === 3 && gems[0].refId === gems[1].refId && gems[1].refId === gems[2].refId && gems[0].refId.endsWith('_1')) {
    const upgradedId = gems[0].refId.replace('_1', '_3');
    return {
      recipeTitle: '宝石精炼合成',
      resultDesc: `合成为高阶【${GEM_MAP[upgradedId]?.name ?? '3级璀璨宝石'}】`,
      successRate: 100,
      stoneCost: 500,
      execute: () => createGemItem(upgradedId, 1),
    };
  }

  // 4. 原版经典神配方：30价值宠物 + 匿名名片 + 匿名名片 = 100% 食腐秃鹰
  const anonCards = consumables.filter((c) => c.refId === 'anon_card');
  if (pets.length === 1 && pets[0].synthValue === 30 && anonCards.length === 2) {
    return {
      recipeTitle: '经典秘方：召唤食腐秃鹰',
      resultDesc: '【30宠 + 名片 + 名片】100% 必出 40价值稀有神宠【食腐秃鹰】！',
      successRate: 100,
      stoneCost: 500,
      execute: () => createPetItem('vulture_pet', pets[0].plusLevel ?? 0),
    };
  }

  // 5. 3只同款宠物 -> 宠物 +1 进化强化
  if (pets.length === 3 && pets[0].refId === pets[1].refId && pets[1].refId === pets[2].refId) {
    const mainPet = [...pets].sort((a, b) => (b.plusLevel ?? 0) - (a.plusLevel ?? 0))[0];
    const nextPlus = Math.min(18, (mainPet.plusLevel ?? 0) + 1);
    return {
      recipeTitle: `灵宠进化 (+${nextPlus})`,
      resultDesc: `【${mainPet.name}】进化至 +${nextPlus}（光环属性加成大幅增长）`,
      successRate: capRate(92 - (mainPet.plusLevel ?? 0) * 4),
      stoneCost: 700 + nextPlus * 300,
      execute: () => createPetItem(mainPet.refId, nextPlus),
    };
  }

  // 6. 宠物进阶 / 洗冰钻龙宝宝 / 进阶九尾灵狐
  if (pets.length >= 1) {
    const mainPet = [...pets].sort((a, b) => b.synthValue - a.synthValue)[0];
    const others = items.filter((i) => i !== mainPet);
    const avgOtherVal = (others[0].synthValue + others[1].synthValue) / 2;

    if (mainPet.synthValue >= 40 && (hasLuckyGem || others.every((o) => o.synthValue >= 39))) {
      return {
        recipeTitle: '神宠觉醒：九尾灵狐',
        resultDesc: '冲击小忍2最高50价值神话灵宠【九尾灵狐·九喇嘛】！',
        successRate: capRate(hasLuckyGem ? 78 : 55),
        stoneCost: 3200,
        execute: () => createPetItem('kurama_cub', mainPet.plusLevel ?? 0),
      };
    }

    if (
      (mainPet.synthValue === 40 && pets.length === 3) ||
      (mainPet.synthValue === 30 && avgOtherVal >= 31)
    ) {
      return {
        recipeTitle: '灵宠升阶（高概率出冰钻龙宝宝）',
        resultDesc: '进阶为 40 合成价值稀有灵宠（45%直接出人气第一【冰钻龙宝宝】！）',
        successRate: capRate(avgOtherVal >= 38 ? 82 : 65),
        stoneCost: 1500,
        execute: () => {
          if (Math.random() < 0.45) return createPetItem('ice_dragon_pet', 0);
          const pool40 = PETS.filter((p) => p.synthValue === 40);
          const picked = pool40[Math.floor(Math.random() * pool40.length)];
          return createPetItem(picked.id, 0);
        },
      };
    }

    // 宠物 + 1S + 1S = 同阶洗宠（可洗冰钻龙）
    return {
      recipeTitle: '同阶灵宠转换（洗宠配方）',
      resultDesc: `随机转换为另一只 ${mainPet.synthValue} 合成价值宠物（保留强化等级）`,
      successRate: capRate(95),
      stoneCost: 800,
      execute: () => {
        const pool = PETS.filter((p) => p.synthValue === mainPet.synthValue && p.id !== mainPet.refId);
        const picked = pool[Math.floor(Math.random() * pool.length)] ?? PETS[0];
        return createPetItem(picked.id, mainPet.plusLevel ?? 0);
      },
    };
  }

  // 7. 外套升阶与洗外套公式（灰+2S+2S=蓝；蓝+3S+3S=橙；橙+橙/金+幸运=金色神外套；外套+1S+1S=同阶转换）
  if (outfits.length >= 1) {
    const mainOut = [...outfits].sort((a, b) => b.synthValue - a.synthValue)[0];
    const others = items.filter((i) => i !== mainOut);
    const minOtherVal = Math.min(others[0].synthValue, others[1].synthValue);

    if (mainOut.rarity === 'gray' && minOtherVal >= 30) {
      return {
        recipeTitle: '外套进阶：灰色 → 蓝色外套',
        resultDesc: '经典配方【灰外套 + 2S + 2S】随机合成一件蓝色中级外套！',
        successRate: capRate(90),
        stoneCost: 1200,
        execute: () => {
          const pool = OUTFITS.filter((o) => o.rarity === 'blue');
          return createOutfitItem(pool[Math.floor(Math.random() * pool.length)].id, 0);
        },
      };
    }

    if (mainOut.rarity === 'blue' && minOtherVal >= 38) {
      return {
        recipeTitle: '外套进阶：蓝色 → 橙色影级外套',
        resultDesc: '经典配方【蓝外套 + 3S + 3S】随机合成一件橙色高级外套！',
        successRate: capRate(hasLuckyGem ? 95 : 80),
        stoneCost: 2800,
        execute: () => {
          const pool = OUTFITS.filter((o) => o.rarity === 'orange');
          return createOutfitItem(pool[Math.floor(Math.random() * pool.length)].id, 0);
        },
      };
    }

    if (mainOut.rarity === 'orange' && (hasLuckyGem || minOtherVal >= 42)) {
      return {
        recipeTitle: '神装觉醒：橙色 → 小忍2金色神外套',
        resultDesc: '觉醒合成【九尾仙人·鸣人 / 牛头一护 / 崩玉蓝染 / 六道佩恩】之一！',
        successRate: capRate(hasLuckyGem ? 78 : 55),
        stoneCost: 6500,
        execute: () => {
          const pool = OUTFITS.filter((o) => o.rarity === 'gold');
          return createOutfitItem(pool[Math.floor(Math.random() * pool.length)].id, Math.floor((mainOut.plusLevel ?? 0) / 2));
        },
      };
    }

    // 外套 + 任意两件材料 = 同品质外套随机转换（洗角色，保留强化等级！）
    return {
      recipeTitle: '同阶外套转换（洗角色保留+等级）',
      resultDesc: `随机转换为另一件【${mainOut.rarity === 'gold' ? '金色神级' : mainOut.rarity === 'orange' ? '橙色影级' : mainOut.rarity === 'blue' ? '蓝色中级' : '灰色初级'}】外套（保留 +${mainOut.plusLevel ?? 0}）`,
      successRate: capRate(95),
      stoneCost: 1000,
      execute: () => {
        const pool = OUTFITS.filter((o) => o.rarity === mainOut.rarity && o.id !== mainOut.refId);
        const picked = pool[Math.floor(Math.random() * pool.length)] ?? OUTFITS[0];
        return createOutfitItem(picked.id, mainOut.plusLevel ?? 0);
      },
    };
  }

  // 8. 经典药品合成：饭团 + 1S + 1S = 经验之印；木叶秘药 + 1S + 1S = 蛤蟆仙药
  if (consumables.some((c) => c.refId === 'onigiri') && equips.length === 2) {
    return {
      recipeTitle: '秘药调配：经验之印',
      resultDesc: '原版配方【饭团 + 1S + 1S】100% 合成经验之印！',
      successRate: 100,
      stoneCost: 300,
      execute: () => createConsumableItem('exp_seal', 1),
    };
  }
  if (consumables.some((c) => c.refId === 'konoha_potion') && equips.length === 2) {
    return {
      recipeTitle: '妙木山炼药：蛤蟆仙药',
      resultDesc: '原版配方【木叶秘药 + 1S + 1S】100% 合成满体力蛤蟆仙药！',
      successRate: 100,
      stoneCost: 600,
      execute: () => createConsumableItem('toad_elixir', 1),
    };
  }

  // 9. 装备升阶（1S+1S+1S=2S, 2S+2S+2S=3S橙装, 3S+3S+3S=4S金装）与通用合成价值公式
  const avgVal = (items[0].synthValue + items[1].synthValue + items[2].synthValue) / 3;
  let targetQuality: EquipQuality = 'blue_1s';
  let label = '1S精良蓝装';
  let rate = 85;

  if (avgVal >= 38 || (equips.some((e) => e.quality === 'orange_3s') && hasLuckyGem)) {
    targetQuality = 'gold_4s';
    label = '4S神铸金装';
    rate = hasLuckyGem ? 78 : 50;
  } else if (avgVal >= 30) {
    targetQuality = 'orange_3s';
    label = '3S传说橙装';
    rate = hasLuckyGem ? 92 : 62;
  } else if (avgVal >= 21) {
    targetQuality = 'blue_2s';
    label = '2S稀有蓝装';
    rate = items.some((i) => i.synthValue >= 30) ? 100 : 65;
  }

  return {
    recipeTitle: `装备熔炼合成 → ${label}`,
    resultDesc: `基于三件物品合成价值（均值 ${Math.round(avgVal)}），锻造当前等级【${label}】`,
    successRate: capRate(rate),
    stoneCost: Math.round(avgVal * 35),
    execute: (playerLevel: number) => generateEquipment(playerLevel, targetQuality),
  };
}
