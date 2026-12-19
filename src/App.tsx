import { useCallback, useEffect, useMemo, useState } from 'react';
import angelCityBg from './assets/backgrounds/angel_city.jpg';
import { AdventureAndDungeons } from './components/AdventureAndDungeons';
import { BattleStage } from './components/BattleStage';
import { CharacterAndForgePanel } from './components/CharacterAndForgePanel';
import { ChibiAvatar } from './components/ChibiAvatar';
import { PN2SystemsPanel } from './components/PN2SystemsPanel';
import { SaveAndGMModal } from './components/SaveAndGMModal';
import { SkillsPanel } from './components/SkillsPanel';
import { SynthesisHut } from './components/SynthesisHut';
import {
  BLOODLINES,
  CONSUMABLE_MAP,
  PETS,
  STAT_LABELS,
  ZANPAKUTOS,
  createConsumableItem,
  createGemItem,
  createOutfitItem,
  createPetItem,
  generateEquipment,
  rollAffixValue,
} from './data/itemsAndPets';
import { OUTFITS, OUTFIT_MAP } from './data/outfits';
import { WORLD_ZONES, getLasNochesEnemy } from './data/worlds';
import {
  buildEnemyFighter,
  buildPlayerFighter,
  type BattleFighter,
} from './engine/battleEngine';
import {
  addExpAndLevelUp,
  createInitialGameState,
  getActiveSlotIndex,
  loadGameFromLocal,
  rollZoneEquipQuality,
  saveGameToLocal,
  settleAfkRewards,
} from './engine/saveSystem';
import {
  computePlayerStats,
  expForNextLevel,
  getSynthesisPreview,
} from './engine/statsAndSynth';
import type {
  BloodsoulItem,
  EnemyTemplate,
  EquipSlot,
  GameState,
  InventoryItem,
  SkillSchool,
  StatKey,
  ValhallaStage,
} from './types/game';

type MainTab = 'town' | 'character' | 'skills' | 'synthesis' | 'pn2' | 'adventure';

interface ActiveBattleContext {
  id: string;
  title: string;
  bgType: 'angel_city' | 'forest_arena' | 'las_noches';
  leftTeam: BattleFighter[];
  rightTeam: BattleFighter[];
  kind: 'wild' | 'las_noches' | 'valhalla' | 'arena' | 'boss';
  meta: {
    enemy?: EnemyTemplate;
    zoneId?: string;
    floor?: number;
    valhallaStage?: ValhallaStage;
    hardMode?: boolean;
    arenaRank?: number;
    coupons?: number;
    gold?: number;
    bossId?: string;
  };
  result?: {
    winner: 'left' | 'right';
    summary: string;
  };
}

export function App() {
  const [state, setState] = useState<GameState>(() => {
    const slot = getActiveSlotIndex();
    return loadGameFromLocal(slot);
  });

  const [activeTab, setActiveTab] = useState<MainTab>('town');
  const [charSubTab, setCharSubTab] = useState<'bag' | 'forge' | 'shop' | 'codex'>('bag');
  const [advInitialMode, setAdvInitialMode] = useState<
    'world' | 'las_noches' | 'valhalla' | 'arena' | 'boss'
  >('world');
  const [toast, setToast] = useState<string>(
    '欢迎来到《小小忍者·单机完全复刻版》！主城建筑可直接点击进入，所有进度实时保存在本地。'
  );
  const [battleCtx, setBattleCtx] = useState<ActiveBattleContext | null>(null);
  const [modalOpen, setModalOpen] = useState<'save' | 'gm' | 'assets' | null>(null);

  const stats = useMemo(() => computePlayerStats(state), [state]);

  // Auto-save whenever state changes & check offline AFK on mount
  useEffect(() => {
    saveGameToLocal(state);
  }, [state]);

  useEffect(() => {
    if (state.afkStartedAt && Date.now() - state.afkStartedAt > 15000) {
      const res = settleAfkRewards(state, state.afkStartedAt);
      setState(res.updatedState);
      setToast(
        `🌙 离线修行结算（${res.seconds}秒）：获得 +${res.expGained} 经验、+${res.stonesGained} 石子及 ${res.itemsCount} 件战利品装备！`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const equippedOutfitItem =
    state.inventory.find((i) => i.uid === state.equippedOutfitUid) ??
    state.inventory.find((i) => i.kind === 'outfit');
  const outfitDef = OUTFIT_MAP[equippedOutfitItem?.refId ?? 'little_jun'] ?? OUTFITS[0];

  const addOrStackItem = (inv: InventoryItem[], newItem: InventoryItem): InventoryItem[] => {
    if (newItem.kind === 'consumable' || newItem.kind === 'gem') {
      const idx = inv.findIndex((i) => i.kind === newItem.kind && i.refId === newItem.refId);
      if (idx >= 0) {
        const copy = [...inv];
        copy[idx] = { ...copy[idx], count: copy[idx].count + newItem.count };
        return copy;
      }
    }
    return [newItem, ...inv];
  };

  const consumeOneByRef = (inv: InventoryItem[], refId: string): InventoryItem[] | null => {
    const idx = inv.findIndex((i) => i.kind === 'consumable' && i.refId === refId && i.count > 0);
    if (idx === -1) return null;
    const copy = [...inv];
    if (copy[idx].count > 1) {
      copy[idx] = { ...copy[idx], count: copy[idx].count - 1 };
    } else {
      copy.splice(idx, 1);
    }
    return copy;
  };

  // ================= CHARACTER, BAG, FORGE & SHOP HANDLERS =================
  const handleEquipItem = (item: InventoryItem) => {
    setState((prev) => {
      if (item.kind === 'outfit') {
        const collected = prev.collectedOutfitIds.includes(item.refId)
          ? prev.collectedOutfitIds
          : [...prev.collectedOutfitIds, item.refId];
        setToast(`✨ 变身换装成功：已穿戴【${item.name} +${item.plusLevel ?? 0}】！`);
        return { ...prev, equippedOutfitUid: item.uid, collectedOutfitIds: collected };
      }
      if (item.kind === 'pet') {
        setToast(`🐾 灵宠【${item.name}】已随行出战！`);
        return { ...prev, equippedPetUid: item.uid };
      }
      if (item.kind === 'equip' && item.slot) {
        setToast(`⚔️ 已装备【${item.name}】！`);
        return {
          ...prev,
          equippedGear: { ...prev.equippedGear, [item.slot]: item.uid },
        };
      }
      return prev;
    });
  };

  const handleUnequipSlot = (slot: EquipSlot) => {
    setState((prev) => {
      const nextGear = { ...prev.equippedGear };
      delete nextGear[slot];
      return { ...prev, equippedGear: nextGear };
    });
  };

  const handleUseConsumable = (item: InventoryItem) => {
    setState((prev) => {
      const afterConsume = prev.inventory
        .map((i) => (i.uid === item.uid ? { ...i, count: i.count - 1 } : i))
        .filter((i) => i.count > 0);

      if (item.refId === 'onigiri') {
        setToast('🍙 享用了美味一乐饭团，恢复 +15 行动体力！');
        return {
          ...prev,
          staminaPts: Math.min(prev.maxStaminaPts + 40, prev.staminaPts + 15),
          inventory: afterConsume,
        };
      }
      if (item.refId === 'konoha_potion') {
        setToast('🧪 饮用木叶秘药，恢复 +40 行动体力！');
        return {
          ...prev,
          staminaPts: Math.min(prev.maxStaminaPts + 60, prev.staminaPts + 40),
          inventory: afterConsume,
        };
      }
      if (item.refId === 'toad_elixir') {
        setToast('🏺 饮用妙木山蛤蟆仙药，行动体力恢复 +100！');
        return { ...prev, staminaPts: prev.staminaPts + 100, inventory: afterConsume };
      }
      if (item.refId === 'exp_seal') {
        const gain = Math.round(expForNextLevel(prev.level) * 0.38);
        const lv = addExpAndLevelUp(prev, gain);
        setToast(`🔖 使用经验之印，获得 +${gain} 修行经验！`);
        return { ...prev, level: lv.nextLevel, exp: lv.nextExp, inventory: afterConsume };
      }
      if (item.refId === 'icha_volume') {
        const gain = Math.round(expForNextLevel(prev.level) * 0.65);
        const lv = addExpAndLevelUp(prev, gain);
        setToast(`📕 研读《亲热天堂》珍藏卷：经验 +${gain}、石子 +2000、礼券 +150！`);
        return {
          ...prev,
          level: lv.nextLevel,
          exp: lv.nextExp,
          stones: prev.stones + 2000,
          coupons: prev.coupons + 150,
          inventory: afterConsume,
        };
      }
      if (item.refId === 'pet_egg_30') {
        const pool30 = PETS.filter((p) => p.synthValue === 30);
        const picked = pool30[Math.floor(Math.random() * pool30.length)] ?? PETS[0];
        const petItem = createPetItem(picked.id, 0);
        setToast(`🥚 灵宠蛋孵化成功：获得 30价值灵宠【${picked.name}】！`);
        return {
          ...prev,
          inventory: [petItem, ...afterConsume],
        };
      }
      if (item.refId === 'blue_outfit_box' || item.refId === 'orange_outfit_box') {
        const targetRarity = item.refId === 'orange_outfit_box' ? 'orange' : 'blue';
        const pool = OUTFITS.filter((o) => o.rarity === targetRarity);
        const picked = pool[Math.floor(Math.random() * pool.length)];
        const outItem = createOutfitItem(picked.id, 0);
        const collected = prev.collectedOutfitIds.includes(picked.id)
          ? prev.collectedOutfitIds
          : [...prev.collectedOutfitIds, picked.id];
        setToast(`🎁 开启外套匣获得：【${picked.name}】！`);
        return {
          ...prev,
          collectedOutfitIds: collected,
          inventory: [outItem, ...afterConsume],
        };
      }
      return prev;
    });
  };

  const handleSellItem = (item: InventoryItem) => {
    const unitPrice = item.synthValue * 18;
    setState((prev) => ({
      ...prev,
      stones: prev.stones + unitPrice,
      inventory: prev.inventory
        .map((i) => (i.uid === item.uid ? { ...i, count: i.count - 1 } : i))
        .filter((i) => i.count > 0),
    }));
    setToast(`🪙 出售【${item.name}】获得 +${unitPrice} 石子。`);
  };

  const handleEnhanceEquip = (equipUid: string) => {
    setState((prev) => {
      const eq = prev.inventory.find((i) => i.uid === equipUid);
      if (!eq || (eq.enhanceLevel ?? 0) >= 16) return prev;
      const cost = 400 + (eq.enhanceLevel ?? 0) * 320;
      if (prev.stones < cost) {
        setToast('⚠️ 石子不足，无法强化装备！');
        return prev;
      }
      const nextInv = consumeOneByRef(prev.inventory, 'enhance_stone');
      if (!nextInv) {
        setToast('⚠️ 缺少【天外陨铁(强化石)】，可在木叶杂货铺或副本中获取！');
        return prev;
      }
      const nextLv = (eq.enhanceLevel ?? 0) + 1;
      setToast(`⚒️ 强化大成功！【${eq.name}】已强化至 +${nextLv}！`);
      return {
        ...prev,
        stones: prev.stones - cost,
        inventory: nextInv.map((i) => (i.uid === equipUid ? { ...i, enhanceLevel: nextLv } : i)),
      };
    });
  };

  const handleToggleAffixLock = (equipUid: string, affixId: string) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((i) =>
        i.uid === equipUid
          ? {
              ...i,
              affixes: i.affixes?.map((a) =>
                a.id === affixId ? { ...a, locked: !a.locked } : a
              ),
            }
          : i
      ),
    }));
  };

  const handleRecastEquip = (equipUid: string) => {
    setState((prev) => {
      const eq = prev.inventory.find((i) => i.uid === equipUid);
      if (!eq || !eq.affixes || eq.affixes.length === 0) return prev;
      const nextInv = consumeOneByRef(prev.inventory, 'recast_talisman');
      if (!nextInv) {
        setToast('⚠️ 缺少【洗炼灵符】，可在木叶杂货铺购买！');
        return prev;
      }
      const pool: StatKey[] = [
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
      ];
      const mult = eq.quality === 'gold_4s' ? 2.1 : eq.quality === 'orange_3s' ? 1.6 : 1.25;
      const rerolled = eq.affixes.map((af) => {
        if (af.locked) return af;
        const st = pool[Math.floor(Math.random() * pool.length)];
        return { ...af, stat: st, value: rollAffixValue(st, prev.level, mult) };
      });
      setToast(`📜 【${eq.name}】未锁定词条已重新洗炼！`);
      return {
        ...prev,
        inventory: nextInv.map((i) => (i.uid === equipUid ? { ...i, affixes: rerolled } : i)),
      };
    });
  };

  const handleDrillSocket = (equipUid: string) => {
    setState((prev) => {
      const eq = prev.inventory.find((i) => i.uid === equipUid);
      if (!eq || (eq.maxSockets ?? 1) >= 3) return prev;
      const nextInv = consumeOneByRef(prev.inventory, 'socket_drill');
      if (!nextInv) {
        setToast('⚠️ 缺少【金刚打孔锥】，可在木叶杂货铺购买！');
        return prev;
      }
      const nextS = (eq.maxSockets ?? 1) + 1;
      setToast(`🔩 打孔成功！【${eq.name}】已扩展至 ${nextS} 孔！`);
      return {
        ...prev,
        inventory: nextInv.map((i) => (i.uid === equipUid ? { ...i, maxSockets: nextS } : i)),
      };
    });
  };

  const handleInlayGem = (equipUid: string, gemItemUid: string) => {
    setState((prev) => {
      const eq = prev.inventory.find((i) => i.uid === equipUid);
      const gemItem = prev.inventory.find((i) => i.uid === gemItemUid);
      if (!eq || !gemItem) return prev;
      const curGems = eq.gems ?? [];
      if (curGems.length >= (eq.maxSockets ?? 1)) {
        setToast('⚠️ 该装备宝石孔位已满，请先打孔或摘除旧宝石！');
        return prev;
      }
      const nextInv = prev.inventory
        .map((i) => {
          if (i.uid === equipUid) return { ...i, gems: [...curGems, gemItem.refId] };
          if (i.uid === gemItemUid) return { ...i, count: i.count - 1 };
          return i;
        })
        .filter((i) => i.count > 0);
      setToast(`💎 成功将【${gemItem.name}】镶嵌至【${eq.name}】！`);
      return { ...prev, inventory: nextInv };
    });
  };

  const handleRemoveGem = (equipUid: string, gemIndex: number) => {
    setState((prev) => {
      const eq = prev.inventory.find((i) => i.uid === equipUid);
      if (!eq || !eq.gems || !eq.gems[gemIndex]) return prev;
      const removedGemId = eq.gems[gemIndex];
      const remaining = eq.gems.filter((_, idx) => idx !== gemIndex);
      let nextInv = prev.inventory.map((i) =>
        i.uid === equipUid ? { ...i, gems: remaining } : i
      );
      nextInv = addOrStackItem(nextInv, createGemItem(removedGemId, 1));
      setToast('💎 已无损摘除宝石并退回行囊！');
      return { ...prev, inventory: nextInv };
    });
  };

  const handleBuyShopItem = (
    kind: 'consumable' | 'gem',
    refId: string,
    price: number,
    currency: 'stones' | 'coupons'
  ) => {
    setState((prev) => {
      if (currency === 'stones' && prev.stones < price) {
        setToast('⚠️ 石子不足！可通过野外刷怪、家园收菜或虚夜宫获取。');
        return prev;
      }
      if (currency === 'coupons' && prev.coupons < price) {
        setToast('⚠️ 礼券不足！可通过竞技场、家园果实或《亲热天堂》获取。');
        return prev;
      }
      const newItem =
        kind === 'consumable' ? createConsumableItem(refId, 1) : createGemItem(refId, 1);
      setToast(`🏮 购买成功：获得【${newItem.name}】！`);
      return {
        ...prev,
        stones: currency === 'stones' ? prev.stones - price : prev.stones,
        coupons: currency === 'coupons' ? prev.coupons - price : prev.coupons,
        inventory: addOrStackItem(prev.inventory, newItem),
      };
    });
  };

  // ================= 3-IN-1 SYNTHESIS EXECUTION =================
  const handleExecuteSynthesis = (slotUids: [string, string, string]) => {
    const items = slotUids.map((id) => state.inventory.find((i) => i.uid === id) ?? null) as [
      InventoryItem | null,
      InventoryItem | null,
      InventoryItem | null,
    ];
    const preview = getSynthesisPreview(items, state.gm.enabled && state.gm.alwaysSynthSuccess);
    if (!preview || !items[0] || !items[1] || !items[2]) {
      return { success: false, message: '合成材料无效！' };
    }
    if (state.stones < preview.stoneCost) {
      return { success: false, message: `石子不足（需要 ${preview.stoneCost} 石子）！` };
    }

    const rollOk = Math.random() * 100 <= preview.successRate;

    // Deduct 1 count from each of the 3 uids (if失败, preserve highest synthValue main item!)
    const sortedByValue = [...items].sort((a, b) => (b?.synthValue ?? 0) - (a?.synthValue ?? 0));
    const preservedUidOnFail = sortedByValue[0]?.uid;

    let nextInv = [...state.inventory];
    slotUids.forEach((uid, idx) => {
      if (!rollOk && idx === 0 && uid === preservedUidOnFail) return;
      const pos = nextInv.findIndex((x) => x.uid === uid);
      if (pos >= 0) {
        if (nextInv[pos].count > 1) {
          nextInv[pos] = { ...nextInv[pos], count: nextInv[pos].count - 1 };
        } else {
          nextInv.splice(pos, 1);
        }
      }
    });

    if (!rollOk) {
      setState((prev) => ({
        ...prev,
        stones: prev.stones - preview.stoneCost,
        inventory: nextInv,
      }));
      return {
        success: false,
        message: `💨 合成炉冒出一缕黑烟……熔炼失败！主材料已为你自动保护留存。`,
      };
    }

    const created = preview.execute(state.level);
    nextInv = addOrStackItem(nextInv, created);
    const nextCollected =
      created.kind === 'outfit' && !state.collectedOutfitIds.includes(created.refId)
        ? [...state.collectedOutfitIds, created.refId]
        : state.collectedOutfitIds;

    setState((prev) => ({
      ...prev,
      stones: prev.stones - preview.stoneCost,
      collectedOutfitIds: nextCollected,
      inventory: nextInv,
    }));
    const msg = `🎉 三合一金光乍现！成功炼成【${created.name}${(created.plusLevel ?? 0) > 0 ? ` +${created.plusLevel}` : ''}】！`;
    setToast(msg);
    return { success: true, message: msg, created };
  };

  // ================= BATTLE LAUNCH & REWARD SETTLEMENT =================
  const launchBattle = (ctx: ActiveBattleContext, staminaCost = 0) => {
    if (staminaCost > 0 && state.staminaPts < staminaCost) {
      setToast('⚠️ 行动体力不足！可回天使城【一乐拉面馆】免费吃面或使用饭团/木叶秘药补充。');
      return;
    }
    if (staminaCost > 0) {
      setState((prev) => ({ ...prev, staminaPts: prev.staminaPts - staminaCost }));
    }
    setBattleCtx(ctx);
  };

  const handleBattleComplete = useCallback(
    (winner: 'left' | 'right') => {
      setBattleCtx((prevCtx) => {
        if (!prevCtx || prevCtx.result) return prevCtx;

        if (winner === 'right') {
          return {
            ...prevCtx,
            result: {
              winner: 'right',
              summary: '惜败收场！建议前往【忍术馆】切换克制流派预设，或在【合成屋 / 铁匠铺】提升外套与装备后再战！',
            },
          };
        }

        // Player Victory Rewards!
        let summaryText = '';
        setState((prev) => {
          let expGain = 0;
          let stoneGain = 0;
          let couponGain = 0;
          let goldGain = 0;
          let nextFloor = prev.lasNochesFloor;
          let nextRank = prev.arenaRank;
          let nextArenaPts = prev.arenaPoints;
          let nextInv = [...prev.inventory];
          let nextCollected = [...prev.collectedOutfitIds];
          const lootNames: string[] = [];

          if (prevCtx.kind === 'wild' && prevCtx.meta.enemy) {
            expGain = prevCtx.meta.enemy.expReward;
            stoneGain = prevCtx.meta.enemy.stoneReward;
            const zone =
              WORLD_ZONES.find((z) => z.id === prevCtx.meta.zoneId) ?? WORLD_ZONES[0];
            if (Math.random() < 0.72) {
              const q = rollZoneEquipQuality(
                zone.dropRarityWeights,
                prev.gm.enabled && prev.gm.tripleDropRate
              );
              const eq = generateEquipment(prev.level, q);
              nextInv = [eq, ...nextInv];
              lootNames.push(eq.name);
            }
            if (Math.random() < 0.35) {
              const pageIds = ['icha_page_1', 'icha_page_2', 'icha_page_3', 'enhance_stone'];
              const pid = pageIds[Math.floor(Math.random() * pageIds.length)];
              nextInv = addOrStackItem(nextInv, createConsumableItem(pid, 1));
              lootNames.push(CONSUMABLE_MAP[pid].name);
            }
          } else if (prevCtx.kind === 'las_noches' && prevCtx.meta.floor) {
            const fl = prevCtx.meta.floor;
            const foe = getLasNochesEnemy(fl);
            expGain = Math.round(foe.expReward * 1.4);
            stoneGain = Math.round(foe.stoneReward * 1.5);
            couponGain = fl % 5 === 0 ? 90 : 25;
            goldGain = fl % 5 === 0 ? 35 : 8;
            if (fl > nextFloor) nextFloor = fl;

            const eqQuality = fl >= 90 ? 'gold_4s' : fl >= 35 || fl % 5 === 0 ? 'orange_3s' : 'blue_2s';
            const eq = generateEquipment(Math.max(prev.level, Math.round(fl * 0.65)), eqQuality);
            nextInv = [eq, ...nextInv];
            lootNames.push(eq.name);
            if (fl % 5 === 0) {
              const boxId = fl >= 50 ? 'orange_outfit_box' : 'blue_outfit_box';
              nextInv = addOrStackItem(nextInv, createConsumableItem(boxId, 1));
              lootNames.push(CONSUMABLE_MAP[boxId].name);
            }
          } else if (prevCtx.kind === 'valhalla' && prevCtx.meta.valhallaStage) {
            const st = prevCtx.meta.valhallaStage;
            const hard = Boolean(prevCtx.meta.hardMode);
            expGain = st.levelReq * (hard ? 75 : 50);
            stoneGain = Math.round(st.stoneReward * (hard ? 1.6 : 1));
            couponGain = hard ? 85 : 45;
            const setEq = generateEquipment(
              Math.max(prev.level, st.levelReq),
              hard || st.levelReq >= 45 ? 'gold_4s' : 'orange_3s',
              undefined,
              st.setDropName
            );
            nextInv = [setEq, ...nextInv];
            nextInv = addOrStackItem(nextInv, createConsumableItem('enhance_stone', hard ? 4 : 2));
            lootNames.push(setEq.name, `天外陨铁×${hard ? 4 : 2}`);
          } else if (prevCtx.kind === 'arena' && prevCtx.meta.arenaRank) {
            expGain = 120 + prev.level * 22;
            stoneGain = 900;
            couponGain = prevCtx.meta.coupons ?? 80;
            goldGain = prevCtx.meta.gold ?? 25;
            nextArenaPts += 35;
            if (prevCtx.meta.arenaRank < nextRank) {
              nextRank = prevCtx.meta.arenaRank;
            }
          } else if (prevCtx.kind === 'boss' && prevCtx.meta.enemy) {
            expGain = prevCtx.meta.enemy.expReward;
            stoneGain = prevCtx.meta.enemy.stoneReward;
            goldGain = prevCtx.meta.gold ?? 120;
            const eq = generateEquipment(
              Math.max(prev.level, prevCtx.meta.enemy.level),
              prevCtx.meta.enemy.level >= 55 ? 'gold_4s' : 'orange_3s'
            );
            nextInv = [eq, ...nextInv];
            nextInv = addOrStackItem(nextInv, createConsumableItem('lucky_gem', 1));
            lootNames.push(eq.name, '幸运宝石×1');
            if (Math.random() < 0.42) {
              const bossOutfit = createOutfitItem(prevCtx.meta.enemy.outfitId, 0);
              nextInv = [bossOutfit, ...nextInv];
              if (!nextCollected.includes(bossOutfit.refId)) {
                nextCollected.push(bossOutfit.refId);
              }
              lootNames.push(`★外套【${bossOutfit.name}】`);
            }
          }

          const lvRes = addExpAndLevelUp(prev, expGain);
          summaryText = `🏆 战斗胜利！经验 +${expGain}${lvRes.leveledUp > 0 ? `（升级至 Lv.${lvRes.nextLevel}！）` : ''} · 石子 +${stoneGain}${couponGain > 0 ? ` · 礼券 +${couponGain}` : ''}${goldGain > 0 ? ` · 金子 +${goldGain}` : ''}${lootNames.length > 0 ? ` · 战利品：${lootNames.join('、')}` : ''}`;

          return {
            ...prev,
            level: lvRes.nextLevel,
            exp: lvRes.nextExp,
            stones: prev.stones + stoneGain,
            coupons: prev.coupons + couponGain,
            gold: prev.gold + goldGain,
            lasNochesFloor: nextFloor,
            arenaRank: nextRank,
            arenaPoints: nextArenaPts,
            collectedOutfitIds: nextCollected,
            inventory: nextInv.slice(0, 140),
          };
        });

        return {
          ...prevCtx,
          result: {
            winner: 'left',
            summary: summaryText,
          },
        };
      });
    },
    []
  );

  return (
    <div className="app-shell">
      {/* TOP NINJA HUD */}
      <header className="top-hud-bar">
        <div className="hud-player-cluster">
          <div
            className="hud-avatar-ring"
            onClick={() => setActiveTab('character')}
            title="点击查看角色纸娃娃与BMV面板"
          >
            <ChibiAvatar outfitId={outfitDef.id} size={52} showAura={false} />
          </div>
          <div className="hud-title-block">
            <h1>
              {state.playerName} · {outfitDef.name} +
              {equippedOutfitItem?.plusLevel ?? 0}
            </h1>
            <div className="hud-sub-row">
              <span>
                {state.village} · <strong>Lv.{state.level}</strong>
              </span>
              <span className="power-tag">综合战力 {stats.combatPower}</span>
              <span>虚夜宫 {state.lasNochesFloor}/170层</span>
            </div>
          </div>
        </div>

        <div className="hud-currencies">
          <div className="currency-pill" title="主货币：强化、合成、杂货铺购买">
            🪙 石子 <strong>{state.stones.toLocaleString()}</strong>
          </div>
          <div className="currency-pill" title="竞技场、家园与亲热天堂产出">
            🎟️ 礼券 <strong>{state.coupons.toLocaleString()}</strong>
          </div>
          <div className="currency-pill" title="世界BOSS、竞技场与虚夜宫领主掉落">
            💰 金子 <strong>{state.gold.toLocaleString()}</strong>
          </div>
          <div className="currency-pill" title="挑战副本消耗，可在天使城一乐拉面馆免费补满">
            🍙 体力 <strong>{state.staminaPts}</strong>/{state.maxStaminaPts}
          </div>
        </div>

        <div className="hud-right-tools">
          <button
            id="btn-open-save-modal"
            type="button"
            className="action-btn"
            onClick={() => setModalOpen('save')}
          >
            💾 存档#{state.slotIndex}
          </button>
          <button
            id="btn-open-gm-modal"
            type="button"
            className="action-btn primary"
            onClick={() => setModalOpen('gm')}
          >
            🛠️ 修改器 {state.gm.enabled ? 'ON' : ''}
          </button>
        </div>
      </header>

      {/* MAIN NAVIGATION SCROLL DOCK */}
      <nav className="nav-dock" aria-label="主导航">
        {(
          [
            ['town', '🏯 天使城主城'],
            ['character', '🥷 角色·背包·铁匠铺'],
            ['skills', '📜 十大系50忍术'],
            ['synthesis', '⚗️ 三合一合成屋'],
            ['pn2', '👁️ 血继·斩魄·家园'],
            ['adventure', '🌙 野外·虚夜宫·英灵殿·竞技场'],
          ] as [MainTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            id={`nav-tab-${key}`}
            type="button"
            className={`nav-tab-btn ${activeTab === key && !battleCtx ? 'active' : ''}`}
            onClick={() => {
              setBattleCtx(null);
              setActiveTab(key);
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* STATUS TOAST */}
      {toast && (
        <div className="toast-banner" role="status">
          <span>🔔 {toast}</span>
          <button
            type="button"
            className="tiny-link-btn"
            style={{ color: '#ffd573' }}
            onClick={() => setToast('')}
          >
            收起
          </button>
        </div>
      )}

      {/* LIVE 2D CANVAS BATTLE VIEW (when in combat) */}
      {battleCtx ? (
        <section className="battle-modal-shell">
          <BattleStage
            key={battleCtx.id}
            title={battleCtx.title}
            bgType={battleCtx.bgType}
            leftTeam={battleCtx.leftTeam}
            rightTeam={battleCtx.rightTeam}
            initialSpeed={state.battleSpeed}
            onSpeedChange={(spd) => setState((p) => ({ ...p, battleSpeed: spd }))}
            onComplete={(winner) => handleBattleComplete(winner)}
          />

          {battleCtx.result && (
            <div className="battle-result-strip">
              <div>
                <strong>{battleCtx.result.summary}</strong>
              </div>
              <div className="ln-btn-row">
                {battleCtx.kind === 'las_noches' &&
                  battleCtx.result.winner === 'left' &&
                  (battleCtx.meta.floor ?? 1) < 170 && (
                    <button
                      id="btn-next-lasnoches-floor"
                      type="button"
                      className="action-btn primary"
                      onClick={() => {
                        const nf = (battleCtx.meta.floor ?? 1) + 1;
                        const foe = getLasNochesEnemy(nf);
                        setBattleCtx({
                          id: `bt_ln_${nf}_${Date.now()}`,
                          title: `虚夜宫·第 ${nf} 层`,
                          bgType: 'las_noches',
                          leftTeam: [buildPlayerFighter(state, stats)],
                          rightTeam: [buildEnemyFighter(foe)],
                          kind: 'las_noches',
                          meta: { floor: nf, enemy: foe },
                        });
                      }}
                    >
                      ⚡ 继续挑战第 {(battleCtx.meta.floor ?? 1) + 1} 层
                    </button>
                  )}

                {battleCtx.kind === 'wild' && battleCtx.meta.enemy && (
                  <button
                    type="button"
                    className="action-btn primary"
                    onClick={() => {
                      const foe = battleCtx.meta.enemy!;
                      launchBattle(
                        {
                          id: `bt_wild_${Date.now()}`,
                          title: `野外历练 · ${foe.name}`,
                          bgType:
                            WORLD_ZONES.find((z) => z.id === battleCtx.meta.zoneId)?.bg ??
                            'forest_arena',
                          leftTeam: [buildPlayerFighter(state, stats)],
                          rightTeam: [buildEnemyFighter(foe)],
                          kind: 'wild',
                          meta: battleCtx.meta,
                        },
                        3
                      );
                    }}
                  >
                    🔄 再战一次 (-3体力)
                  </button>
                )}

                <button
                  id="btn-exit-battle"
                  type="button"
                  className="action-btn"
                  onClick={() => setBattleCtx(null)}
                >
                  返回场景
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <main>
          {/* 1. ANGEL CITY PAINTED VISUAL HUB */}
          {activeTab === 'town' && (
            <section
              className="town-panorama"
              style={{ backgroundImage: `url(${angelCityBg})` }}
            >
              <div className="town-vignette" />
              <div className="town-welcome-placard">
                <strong>🏯 天使城（木叶中心街区）</strong> · 点击场景建筑直接进入对应功能屋
              </div>

              {/* Synthesis Scroll Hut (Left) */}
              <button
                id="hotspot-synthesis"
                type="button"
                className="town-hotspot"
                style={{ left: '14%', top: '47%' }}
                onClick={() => setActiveTab('synthesis')}
              >
                <strong>⚗️ 三合一合成屋</strong>
                <span>外套/神宠/橙金装熔炼</span>
              </button>

              {/* Ichiraku Ramen Stall (Center-Left) */}
              <button
                id="hotspot-ramen"
                type="button"
                className="town-hotspot"
                style={{ left: '36%', top: '57%' }}
                onClick={() => {
                  setState((prev) => ({
                    ...prev,
                    staminaPts: Math.max(prev.staminaPts, prev.maxStaminaPts),
                  }));
                  setToast('🍜 一乐大叔热情招待了一碗豚骨叉烧拉面！你的行动体力已免费补满至 100！');
                }}
              >
                <strong>🍜 一乐拉面馆</strong>
                <span>免费吃面补满100体力</span>
              </button>

              {/* Blacksmith Forge (Center-Right) */}
              <button
                id="hotspot-forge"
                type="button"
                className="town-hotspot"
                style={{ left: '59%', top: '55%' }}
                onClick={() => {
                  setCharSubTab('forge');
                  setActiveTab('character');
                }}
              >
                <strong>⚒️ 铁匠锻造铺</strong>
                <span>强化 · 锁词条洗炼 · 宝石</span>
              </button>

              {/* Cliff Monument -> Pockie Ninja 2 Shrine */}
              <button
                id="hotspot-pn2"
                type="button"
                className="town-hotspot"
                style={{ left: '29%', top: '24%' }}
                onClick={() => setActiveTab('pn2')}
              >
                <strong>👁️ 影岩·血继斩魄殿</strong>
                <span>血继限界 · 卍解 · 家园收菜</span>
              </button>

              {/* Right Dojo Mansion -> 50 Jutsu Academy */}
              <button
                id="hotspot-skills"
                type="button"
                className="town-hotspot"
                style={{ left: '84%', top: '38%' }}
                onClick={() => setActiveTab('skills')}
              >
                <strong>📜 忍术修行馆</strong>
                <span>十大系50技 · 7大流派预设</span>
              </button>

              {/* Wooden Bridge Gate -> Las Noches, Valhalla & Arena */}
              <button
                id="hotspot-adventure"
                type="button"
                className="town-hotspot"
                style={{ left: '83%', top: '72%' }}
                onClick={() => {
                  setAdvInitialMode('las_noches');
                  setActiveTab('adventure');
                }}
              >
                <strong>🌙 出城 · 虚夜宫 & 竞技场</strong>
                <span>170层爬塔 · 英灵殿 · 野外挂机</span>
              </button>

              {/* Live Player Avatar Standing in Angel City Square */}
              <div className="town-player-stand">
                <ChibiAvatar outfitId={outfitDef.id} size={108} />
                <span className="town-player-nameplate">
                  {state.playerName} ({outfitDef.name} +{equippedOutfitItem?.plusLevel ?? 0})
                </span>
              </div>
            </section>
          )}

          {/* 2. CHARACTER PAPERDOLL, BAG, FORGE, SHOP & CODEX */}
          {activeTab === 'character' && (
            <CharacterAndForgePanel
              state={state}
              stats={stats}
              initialSubTab={charSubTab}
              onEquipItem={handleEquipItem}
              onUnequipSlot={handleUnequipSlot}
              onUnequipPet={() => {
                setState((prev) => ({ ...prev, equippedPetUid: null }));
                setToast('🐾 出战灵宠已回窝休息，现在可自由投入合成炉！');
              }}
              onUseConsumable={handleUseConsumable}
              onSellItem={handleSellItem}
              onEnhanceEquip={handleEnhanceEquip}
              onToggleAffixLock={handleToggleAffixLock}
              onRecastEquip={handleRecastEquip}
              onDrillSocket={handleDrillSocket}
              onInlayGem={handleInlayGem}
              onRemoveGem={handleRemoveGem}
              onBuyShopItem={handleBuyShopItem}
            />
          )}

          {/* 3. 10-SCHOOL 50-SKILL JUTSU DECK */}
          {activeTab === 'skills' && (
            <SkillsPanel
              state={state}
              onToggleSkill={(skillId) => {
                setState((prev) => {
                  if (prev.equippedSkills.includes(skillId)) {
                    return {
                      ...prev,
                      equippedSkills: prev.equippedSkills.filter((id) => id !== skillId),
                    };
                  }
                  if (prev.equippedSkills.length >= 6) {
                    setToast('⚠️ 技能槽最多装配 6 个忍术，请先点击上方已装配的技能卸下！');
                    return prev;
                  }
                  return { ...prev, equippedSkills: [...prev.equippedSkills, skillId] };
                });
              }}
              onApplyPreset={(skillIds) => {
                setState((prev) => ({ ...prev, equippedSkills: [...skillIds].slice(0, 6) }));
                setToast('⚡ 已一键套用殿堂流派 6 技能配招！');
              }}
              onUpgradeMastery={(school: SkillSchool) => {
                setState((prev) => {
                  const cur = prev.schoolMasteryLevels[school] ?? 1;
                  const cost = cur * 550;
                  if (prev.stones < cost) {
                    setToast('⚠️ 石子不足，无法升级该系精通！');
                    return prev;
                  }
                  setToast(`🎓 精通升级成功（Lv.${cur + 1}），对应系触发率与伤害永久提高！`);
                  return {
                    ...prev,
                    stones: prev.stones - cost,
                    schoolMasteryLevels: { ...prev.schoolMasteryLevels, [school]: cur + 1 },
                  };
                });
              }}
            />
          )}

          {/* 4. 3-IN-1 SYNTHESIS HUT */}
          {activeTab === 'synthesis' && (
            <SynthesisHut state={state} onExecuteSynthesis={handleExecuteSynthesis} />
          )}

          {/* 5. POCKIE NINJA 2: BLOODLINE, ZANPAKUTO & HOMESTEAD */}
          {activeTab === 'pn2' && (
            <PN2SystemsPanel
              state={state}
              onAwakenOrSelectBloodline={(blId) => {
                setState((prev) => {
                  if (prev.unlockedBloodlines.includes(blId)) {
                    setToast('👁️ 已切换运转血继限界！');
                    return { ...prev, activeBloodlineId: blId };
                  }
                  const bl = BLOODLINES.find((b) => b.id === blId);
                  const cost =
                    bl?.rarity === 'gold' ? 9800 : bl?.rarity === 'orange' ? 4500 : 1600;
                  if (prev.stones < cost) {
                    setToast(`⚠️ 石子不足（觉醒需要 ${cost} 石子）！`);
                    return prev;
                  }
                  setToast(`👁️ 成功觉醒血继限界【${bl?.name}】！`);
                  return {
                    ...prev,
                    stones: prev.stones - cost,
                    activeBloodlineId: blId,
                    unlockedBloodlines: [...prev.unlockedBloodlines, blId],
                    bloodlineLevels: { ...prev.bloodlineLevels, [blId]: 1 },
                  };
                });
              }}
              onUpgradeBloodline={(blId) => {
                setState((prev) => {
                  const lv = prev.bloodlineLevels[blId] ?? 1;
                  const cost = lv * 1400;
                  if (prev.stones < cost) {
                    setToast('⚠️ 石子不足！');
                    return prev;
                  }
                  setToast(`👁️ 血继限界进阶至 Lv.${lv + 1}！`);
                  return {
                    ...prev,
                    stones: prev.stones - cost,
                    bloodlineLevels: { ...prev.bloodlineLevels, [blId]: lv + 1 },
                  };
                });
              }}
              onDrawBloodsoul={() => {
                setState((prev) => {
                  if (prev.equippedBloodsouls.length >= 8) {
                    setToast('⚠️ 八门血魂槽已满，可先分解低数值血魂珠再猎魂！');
                    return prev;
                  }
                  if (prev.stones < 1200) {
                    setToast('⚠️ 猎魂需要 1200 石子！');
                    return prev;
                  }
                  const pool: StatKey[] = ['str', 'agi', 'sta', 'crit', 'dodge', 'hit', 'maxAtk'];
                  const st = pool[Math.floor(Math.random() * pool.length)];
                  const roll = Math.random();
                  const rarity = roll > 0.85 ? 'gold' : roll > 0.45 ? 'orange' : 'blue';
                  const mult = rarity === 'gold' ? 2.2 : rarity === 'orange' ? 1.5 : 1.0;
                  const orb: BloodsoulItem = {
                    uid: `bs_${Date.now()}`,
                    name: `${rarity === 'gold' ? '神威' : rarity === 'orange' ? '真红' : '凝翠'}·${STAT_LABELS[st]}魂`,
                    stat: st,
                    level: 1,
                    value: rollAffixValue(st, Math.max(15, prev.level), mult),
                    rarity,
                  };
                  setToast(`🔮 凝聚出【${orb.name}】(${STAT_LABELS[st]} +${orb.value})！`);
                  return {
                    ...prev,
                    stones: prev.stones - 1200,
                    equippedBloodsouls: [...prev.equippedBloodsouls, orb],
                  };
                });
              }}
              onRemoveBloodsoul={(uid) => {
                setState((prev) => ({
                  ...prev,
                  stones: prev.stones + 350,
                  equippedBloodsouls: prev.equippedBloodsouls.filter((b) => b.uid !== uid),
                }));
              }}
              onSelectZanpakuto={(zanId) => {
                setState((prev) => {
                  if (prev.zanpakuto.unlockedIds.includes(zanId)) {
                    return { ...prev, zanpakuto: { ...prev.zanpakuto, activeId: zanId } };
                  }
                  if (prev.stones < 3200) {
                    setToast('⚠️ 解放新斩魄刀需要 3200 石子！');
                    return prev;
                  }
                  const z = ZANPAKUTOS.find((x) => x.id === zanId);
                  setToast(`🗡️ 始解解放！【${z?.name}】已认主！`);
                  return {
                    ...prev,
                    stones: prev.stones - 3200,
                    zanpakuto: {
                      ...prev.zanpakuto,
                      activeId: zanId,
                      unlockedIds: [...prev.zanpakuto.unlockedIds, zanId],
                    },
                  };
                });
              }}
              onUpgradeZanSpirit={() => {
                setState((prev) => {
                  const cost = prev.zanpakuto.spiritLevel * 1500;
                  if (prev.stones < cost) {
                    setToast('⚠️ 石子不足！');
                    return prev;
                  }
                  return {
                    ...prev,
                    stones: prev.stones - cost,
                    zanpakuto: {
                      ...prev.zanpakuto,
                      spiritLevel: prev.zanpakuto.spiritLevel + 1,
                    },
                  };
                });
              }}
              onToggleZanAffixLock={(affixId) => {
                setState((prev) => ({
                  ...prev,
                  zanpakuto: {
                    ...prev.zanpakuto,
                    refineStats: prev.zanpakuto.refineStats.map((a) =>
                      a.id === affixId ? { ...a, locked: !a.locked } : a
                    ),
                  },
                }));
              }}
              onRefineZanpakuto={() => {
                setState((prev) => {
                  const lockedCount = prev.zanpakuto.refineStats.filter((a) => a.locked).length;
                  const cost = 800 + lockedCount * 400;
                  if (prev.stones < cost) {
                    setToast(`⚠️ 石子不足（需 ${cost} 石子）！`);
                    return prev;
                  }
                  const pool: StatKey[] = ['str', 'agi', 'sta', 'maxAtk', 'crit', 'dodge', 'hit', 'pierce'];
                  const nextStats = prev.zanpakuto.refineStats.map((af) => {
                    if (af.locked) return af;
                    const st = pool[Math.floor(Math.random() * pool.length)];
                    return { ...af, stat: st, value: rollAffixValue(st, Math.max(20, prev.level), 1.6) };
                  });
                  setToast('🗡️ 斩魄刀灵压重铸完成！');
                  return {
                    ...prev,
                    stones: prev.stones - cost,
                    zanpakuto: { ...prev.zanpakuto, refineStats: nextStats },
                  };
                });
              }}
              onUpgradeBankai={() => {
                setState((prev) => {
                  const lv = prev.zanpakuto.bankaiLevel;
                  const cost = lv * 2200;
                  if (lv >= 8 || prev.stones < cost) {
                    setToast('⚠️ 石子不足或已达满级！');
                    return prev;
                  }
                  setToast(`💎 卍解突破至 Lv.${lv + 1}，新灵压水晶槽已开启！`);
                  return {
                    ...prev,
                    stones: prev.stones - cost,
                    zanpakuto: { ...prev.zanpakuto, bankaiLevel: lv + 1 },
                  };
                });
              }}
              onInlayBankaiCrystal={(slot) => {
                setState((prev) => {
                  if (prev.stones < 900) {
                    setToast('⚠️ 注入卍解水晶需 900 石子！');
                    return prev;
                  }
                  const pool: StatKey[] = ['maxAtk', 'str', 'agi', 'sta', 'crit', 'dodge'];
                  const st = pool[Math.floor(Math.random() * pool.length)];
                  const val = rollAffixValue(st, Math.max(25, prev.level), 1.8);
                  const others = prev.zanpakuto.crystals.filter((c) => c.slot !== slot);
                  setToast(`💎 卍解水晶槽 #${slot} 注入【${STAT_LABELS[st]} +${val}】（享外套BMV乘算）！`);
                  return {
                    ...prev,
                    stones: prev.stones - 900,
                    zanpakuto: {
                      ...prev.zanpakuto,
                      crystals: [...others, { slot, stat: st, value: val }],
                    },
                  };
                });
              }}
              onRecruitHomesteadWorker={() => {
                setState((prev) => {
                  if (prev.homestead.workers.length >= 5 || prev.stones < 1500) {
                    setToast('⚠️ 石子不足或修行屋人数已满！');
                    return prev;
                  }
                  const roster = [
                    { name: '打工忍者·洛克李', outfitId: 'rock_lee', task: 'mine_stones' as const },
                    { name: '砂隐傀儡学徒', outfitId: 'sasori', task: 'brew_chakra' as const },
                    { name: '尸魂界十一番队士', outfitId: 'ichigo_shikai', task: 'mine_stones' as const },
                    { name: '木叶图书管理员', outfitId: 'shikamaru', task: 'scribble_scrolls' as const },
                  ];
                  const pick = roster[prev.homestead.workers.length % roster.length];
                  setToast(`🏡 已招募【${pick.name}】进入家园修行屋提升离线产出！`);
                  return {
                    ...prev,
                    stones: prev.stones - 1500,
                    homestead: {
                      ...prev.homestead,
                      workers: [
                        ...prev.homestead.workers,
                        {
                          id: `wk_${Date.now()}`,
                          name: pick.name,
                          outfitId: pick.outfitId,
                          power: 500,
                          task: pick.task,
                          assignedAt: Date.now(),
                        },
                      ],
                    },
                  };
                });
              }}
              onHarvestHomestead={() => {
                setState((prev) => {
                  const mins = Math.max(
                    0,
                    Math.floor((Date.now() - prev.homestead.lastHarvestAt) / 60000)
                  );
                  const stonesGain = Math.min(
                    28000,
                    (mins + 1) * (160 + prev.homestead.workers.length * 180)
                  );
                  const couponsGain = Math.min(
                    450,
                    (mins + 1) * (4 + prev.homestead.workers.length * 2)
                  );
                  setToast(`🌾 家园丰收：获得 +${stonesGain} 石子、+${couponsGain} 礼券！`);
                  return {
                    ...prev,
                    stones: prev.stones + stonesGain,
                    coupons: prev.coupons + couponsGain,
                    homestead: { ...prev.homestead, lastHarvestAt: Date.now() },
                  };
                });
              }}
            />
          )}

          {/* 6. WORLD AFK, LAS NOCHES 170, VALHALLA 3-TEAM, ARENA & WORLD BOSSES */}
          {activeTab === 'adventure' && (
            <AdventureAndDungeons
              state={state}
              initialMode={advInitialMode}
              onSelectZone={(zoneId) => setState((p) => ({ ...p, currentZoneId: zoneId }))}
              onToggleAfk={() => {
                if (!state.afkStartedAt) {
                  setState((p) => ({ ...p, afkStartedAt: Date.now() }));
                  setToast('⏳ 已开启野外自动挂机历练！支持后台与离线跨天结算。');
                } else {
                  const res = settleAfkRewards(state, state.afkStartedAt);
                  setState(res.updatedState);
                  setToast(
                    `🎉 挂机历练结算（${res.seconds}秒）：经验 +${res.expGained}、石子 +${res.stonesGained}、装备 +${res.itemsCount}件！`
                  );
                }
              }}
              onStartWildBattle={(enemy, zoneId) => {
                const z = WORLD_ZONES.find((x) => x.id === zoneId);
                launchBattle(
                  {
                    id: `bt_wild_${Date.now()}`,
                    title: `${z?.name ?? '野外'} · ${enemy.name}`,
                    bgType: z?.bg ?? 'forest_arena',
                    leftTeam: [buildPlayerFighter(state, stats)],
                    rightTeam: [buildEnemyFighter(enemy)],
                    kind: 'wild',
                    meta: { enemy, zoneId },
                  },
                  3
                );
              }}
              onStartLasNoches={(floor) => {
                const foe = getLasNochesEnemy(floor);
                launchBattle({
                  id: `bt_ln_${floor}_${Date.now()}`,
                  title: `恶魔城·虚夜宫 第 ${floor} 层`,
                  bgType: 'las_noches',
                  leftTeam: [buildPlayerFighter(state, stats)],
                  rightTeam: [buildEnemyFighter(foe)],
                  kind: 'las_noches',
                  meta: { floor, enemy: foe },
                });
              }}
              onSweepLasNoches={() => {
                if (state.lasNochesFloor <= 0) return;
                if (state.staminaPts < 10) {
                  setToast('⚠️ 扫荡需 10 点体力！可回天使城一乐拉面馆免费补满。');
                  return;
                }
                const fl = state.lasNochesFloor;
                const expG = fl * 55;
                const stG = fl * 85;
                const cpG = Math.max(15, Math.floor(fl * 1.2));
                const eq = generateEquipment(
                  state.level,
                  fl >= 80 ? 'gold_4s' : fl >= 25 ? 'orange_3s' : 'blue_2s'
                );
                const lvRes = addExpAndLevelUp(state, expG);
                setState((prev) => ({
                  ...prev,
                  staminaPts: prev.staminaPts - 10,
                  level: lvRes.nextLevel,
                  exp: lvRes.nextExp,
                  stones: prev.stones + stG,
                  coupons: prev.coupons + cpG,
                  inventory: [eq, ...prev.inventory],
                }));
                setToast(
                  `⚡ 虚夜宫 ${fl} 层扫荡完成：经验 +${expG}、石子 +${stG}、礼券 +${cpG}，获得【${eq.name}】！`
                );
              }}
              onStartValhalla={(stage, companionEnemies, hardMode) => {
                const allyFighters = [
                  buildPlayerFighter(state, stats),
                  ...companionEnemies.map((ce) => buildEnemyFighter(ce, 'left')),
                ];
                const flattenedFoes = stage.waves.flat().map((e) => {
                  const f = buildEnemyFighter(e, 'right');
                  if (hardMode) {
                    f.maxHp = Math.round(f.maxHp * 1.35);
                    f.hp = f.maxHp;
                    f.minAtk = Math.round(f.minAtk * 1.3);
                    f.maxAtk = Math.round(f.maxAtk * 1.3);
                  }
                  return f;
                });
                launchBattle(
                  {
                    id: `bt_vh_${stage.id}_${Date.now()}`,
                    title: `英灵殿${hardMode ? '(困难)' : ''} · ${stage.name}`,
                    bgType: 'las_noches',
                    leftTeam: allyFighters,
                    rightTeam: flattenedFoes,
                    kind: 'valhalla',
                    meta: { valhallaStage: stage, hardMode },
                  },
                  8
                );
              }}
              onStartArena={(rank, enemy, coupons, gold) => {
                launchBattle({
                  id: `bt_arena_${rank}_${Date.now()}`,
                  title: `忍界竞技场 #${rank} · ${enemy.name}`,
                  bgType: 'forest_arena',
                  leftTeam: [buildPlayerFighter(state, stats)],
                  rightTeam: [buildEnemyFighter(enemy)],
                  kind: 'arena',
                  meta: { arenaRank: rank, enemy, coupons, gold },
                });
              }}
              onStartWorldBoss={(bossId, enemy, goldReward) => {
                launchBattle({
                  id: `bt_wb_${bossId}_${Date.now()}`,
                  title: `讨伐战 · ${enemy.name}`,
                  bgType: 'las_noches',
                  leftTeam: [buildPlayerFighter(state, stats)],
                  rightTeam: [buildEnemyFighter(enemy)],
                  kind: 'boss',
                  meta: { bossId, enemy, gold: goldReward },
                });
              }}
            />
          )}
        </main>
      )}

      {/* SAVE MANAGER & GM MODIFIER MODAL */}
      {modalOpen && (
        <SaveAndGMModal
          state={state}
          initialTab={modalOpen}
          onClose={() => setModalOpen(null)}
          onSwitchSlot={(slot) => {
            saveGameToLocal(state);
            const loaded = loadGameFromLocal(slot);
            setState(loaded);
          }}
          onResetSlot={(playerName, village) => {
            const fresh = createInitialGameState(state.slotIndex, playerName, village);
            saveGameToLocal(fresh);
            setState(fresh);
          }}
          onImportState={(imported) => {
            const merged = { ...imported, slotIndex: state.slotIndex };
            saveGameToLocal(merged);
            setState(merged);
          }}
          onUpdateGM={(gm) => setState((p) => ({ ...p, gm }))}
          onGMGrantCurrency={() =>
            setState((p) => ({
              ...p,
              stones: p.stones + 50000,
              coupons: p.coupons + 2000,
              gold: p.gold + 1000,
            }))
          }
          onGMFullStamina={() => setState((p) => ({ ...p, staminaPts: 200 }))}
          onGMLevelUp={(delta) =>
            setState((p) => ({ ...p, level: Math.min(100, p.level + delta) }))
          }
          onGMGiveOutfit={(outfitId, plus) =>
            setState((p) => {
              const out = createOutfitItem(outfitId, plus);
              const col = p.collectedOutfitIds.includes(outfitId)
                ? p.collectedOutfitIds
                : [...p.collectedOutfitIds, outfitId];
              return { ...p, collectedOutfitIds: col, inventory: [out, ...p.inventory] };
            })
          }
          onGMGivePet={(petId) =>
            setState((p) => ({ ...p, inventory: [createPetItem(petId, 3), ...p.inventory] }))
          }
          onGMGiveGoldGearSet={() =>
            setState((p) => {
              const slots: EquipSlot[] = [
                'weapon',
                'helm',
                'armor',
                'cloak',
                'bracer',
                'belt',
                'boots',
                'amulet',
              ];
              const setItems = slots.map((s) =>
                generateEquipment(p.level, 'gold_4s', s, '六道神铸套')
              );
              return { ...p, inventory: [...setItems, ...p.inventory] };
            })
          }
          onGMSetTowerFloor={(floor) => setState((p) => ({ ...p, lasNochesFloor: floor }))}
        />
      )}
    </div>
  );
}

export default App;
