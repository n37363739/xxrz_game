import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { preloadAllCoreSprites, type SceneBgKey } from './assets/spriteRegistry';
import {
  AdventureAndDungeons,
  ValhallaTacticalExpeditionModal,
  type AdventureMode,
  type CardPrizeOption,
  type JarTypeId,
  type ValhallaExpeditionState,
} from './components/AdventureAndDungeons';
import { BattleStage } from './components/BattleStage';
import {
  CharacterAndForgePanel,
  renderInventoryThumb,
  type BagSuiteMode,
} from './components/CharacterAndForgePanel';
import { ChibiAvatar, PetAvatar } from './components/ChibiAvatar';
import { CurrencyIcon } from './components/GameIcons';
import { SaveAndGMModal } from './components/SaveAndGMModal';
import { SkillsPanel } from './components/SkillsPanel';
import { SynthesisHut } from './components/SynthesisHut';
import { TownStreetScene, getSceneDisplayTitle } from './components/TownStreetScene';
import {
  BatchWildAttackModal,
  TownSystemsModal,
  type TownSystemWindowMode,
} from './components/TownSystemsModal';
import {
  ACTIVE_EQUIP_SLOTS,
  CONSUMABLE_MAP,
  PETS,
  PET_MAP,
  STAT_LABELS,
  appraiseEquipmentItem,
  createConsumableItem,
  createGemItem,
  createOutfitItem,
  createPetItem,
  generateEquipment,
  getPetDisplayName,
  rollAffixValue,
} from './data/itemsAndPets';
import { OUTFITS, OUTFIT_MAP } from './data/outfits';
import { PN1_QUESTS, type GameWindowId, type QuestDef } from './data/quests';
import {
  WORLD_ZONES,
  getArenaRankTitle,
  getLasNochesEnemy,
  villageToSceneId,
} from './data/worlds';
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
import { sfx } from './engine/soundEngine';
import {
  computePlayerStats,
  expForNextLevel,
  getSynthesisPreview,
} from './engine/statsAndSynth';
import type {
  ActiveSceneId,
  EnemyTemplate,
  EquipSlot,
  GameState,
  InventoryItem,
  SkillSchool,
  StatKey,
  ValhallaStage,
  VillageId,
} from './types/game';

interface ActiveBattleContext {
  id: string;
  title: string;
  bgType: SceneBgKey;
  leftTeam: BattleFighter[];
  rightTeam: BattleFighter[];
  kind: 'wild' | 'las_noches' | 'valhalla' | 'valhalla_node' | 'arena' | 'tournament';
  meta: {
    enemy?: EnemyTemplate;
    zoneId?: string;
    bonusMult?: number;
    floor?: number;
    valhallaStage?: ValhallaStage;
    valhallaNodeIdx?: number;
    hardMode?: boolean;
    arenaRivalId?: string;
    arenaRank?: number;
    medals?: number;
    coupons?: number;
    tourneyRoundLabel?: string;
    tourneyIsFinal?: boolean;
  };
  result?: {
    winner: 'left' | 'right';
    summary: string;
    lootItems?: InventoryItem[];
  };
}

export function App() {
  const [state, setState] = useState<GameState>(() => {
    const slot = getActiveSlotIndex();
    return loadGameFromLocal(slot);
  });

  const [openWindow, setOpenWindow] = useState<GameWindowId | null>(null);
  const [selectedValhallaStageId, setSelectedValhallaStageId] = useState<string | null>(null);
  const [valhallaExpedition, setValhallaExpedition] = useState<ValhallaExpeditionState | null>(null);
  const [batchWildTarget, setBatchWildTarget] = useState<{
    enemy: EnemyTemplate;
    zoneId: string;
  } | null>(null);
  const [quickNavCollapsed, setQuickNavCollapsed] = useState(false);
  const [questNavCollapsed, setQuestNavCollapsed] = useState(false);
  const [questNavTab, setQuestNavTab] = useState<'active' | 'daily' | 'all'>('active');
  const [selectedQuestId, setSelectedQuestId] = useState<string>(PN1_QUESTS[0].id);

  // Chat / Log state (Zone 4)
  const [chatChannel, setChatChannel] = useState<'all' | 'sys' | 'battle' | 'synth'>('all');
  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [worldLog, setWorldLog] = useState<string[]>([
    '[系统] 欢迎来到《小小忍者》1 单机复刻版！五大忍村、天使城、恶魔城、虚夜宫与英灵殿已全实景开放！',
    '[提示] 点击右上【世界地图】或城内【前往恶魔城(副本)】可亲临虚夜宫荒漠与英灵殿迷雾尖塔！',
  ]);

  const [battleCtx, setBattleCtx] = useState<ActiveBattleContext | null>(null);
  const [modalOpen, setModalOpen] = useState<'save' | 'gm' | 'assets' | null>(null);

  // Draggable floating window offset (authentic 2010 Flash movable window desktop!)
  const [winOffset, setWinOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );

  const stats = useMemo(() => computePlayerStats(state), [state]);
  const rankMeta = useMemo(() => getArenaRankTitle(state.arenaPoints), [state.arenaPoints]);

  const pushLog = useCallback((msg: string) => {
    setWorldLog((prev) => [...prev.slice(-28), msg]);
  }, []);

  // Reset drag position when switching primary window category
  const openOrSwitchWindow = useCallback((win: GameWindowId | null) => {
    setWinOffset({ x: 0, y: 0 });
    setOpenWindow(win);
  }, []);

  useEffect(() => {
    preloadAllCoreSprites();
  }, []);

  useEffect(() => {
    sfx.enabled = state.soundEnabled;
    saveGameToLocal(state);
  }, [state]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modalOpen) setModalOpen(null);
        else if (openWindow) setOpenWindow(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, openWindow]);

  // Pointer-drag window titlebars across the Flash stage
  const handleDesktopMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input')) return;
    if (
      target.closest('.pn1-win-titlebar') ||
      target.closest('.pn1-scroll-roller.top') ||
      target.closest('.pn1-sakura-banner')
    ) {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: winOffset.x,
        origY: winOffset.y,
      };
    }
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setWinOffset({
        x: Math.max(-420, Math.min(420, dragRef.current.origX + dx)),
        y: Math.max(-240, Math.min(240, dragRef.current.origY + dy)),
      });
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Settle offline AFK rewards
  useEffect(() => {
    if (state.afkStartedAt && Date.now() - state.afkStartedAt > 15000) {
      const res = settleAfkRewards(state, state.afkStartedAt);
      setState(res.updatedState);
      pushLog(
        `[挂机结算] 连续攻击修行 ${res.seconds} 秒：经验 +${res.expGained}、石子 +${res.stonesGained}、获得 ${res.itemsCount} 件装备！`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const equippedOutfitItem =
    state.inventory.find((i) => i.uid === state.equippedOutfitUid) ??
    state.inventory.find((i) => i.kind === 'outfit');
  const outfitDef = OUTFIT_MAP[equippedOutfitItem?.refId ?? 'little_jun'] ?? OUTFITS[0];

  const equippedPetItem = state.equippedPetUid
    ? state.inventory.find((i) => i.uid === state.equippedPetUid)
    : undefined;
  const petDef = equippedPetItem ? PET_MAP[equippedPetItem.refId] : undefined;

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

  const consumeOneItem = (inv: InventoryItem[], uid: string): InventoryItem[] => {
    const idx = inv.findIndex((i) => i.uid === uid);
    if (idx === -1) return inv;
    const copy = [...inv];
    if (copy[idx].count > 1) {
      copy[idx] = { ...copy[idx], count: copy[idx].count - 1 };
    } else {
      copy.splice(idx, 1);
    }
    return copy;
  };

  // ================= CHARACTER, BAG, WARDROBE, PET HOUSE, FORGE & SHOP =================
  const handleEquipItem = (item: InventoryItem) => {
    if (item.unidentified) {
      pushLog('[提示] 该装备尚未鉴定，请先点击【装备鉴定】或【全部鉴定】！');
      return;
    }
    if (item.kind === 'outfit') {
      pushLog(`[换装变身] 穿戴外套【${item.name} +${item.plusLevel ?? 0}】！`);
      setState((prev) => ({
        ...prev,
        equippedOutfitUid: item.uid,
        collectedOutfitIds: prev.collectedOutfitIds.includes(item.refId)
          ? prev.collectedOutfitIds
          : [...prev.collectedOutfitIds, item.refId],
      }));
      return;
    }
    if (item.kind === 'pet') {
      pushLog(`[宠物随行] 灵宠【${item.name}】已出战！`);
      setState((prev) => ({ ...prev, equippedPetUid: item.uid }));
      return;
    }
    if (item.kind === 'equip' && item.slot) {
      const targetSlot: EquipSlot = item.slot === 'cloak' ? 'ring' : item.slot;
      pushLog(`[装备] 已穿戴【${item.name}】！`);
      setState((prev) => ({
        ...prev,
        equippedGear: { ...prev.equippedGear, [targetSlot]: item.uid },
      }));
    }
  };

  const handleUnequipSlot = (slot: EquipSlot) => {
    setState((prev) => {
      const nextGear = { ...prev.equippedGear };
      delete nextGear[slot];
      return { ...prev, equippedGear: nextGear };
    });
    pushLog('[装备] 已将装备卸回背包。');
  };

  const handleUnequipPet = () => {
    setState((prev) => ({ ...prev, equippedPetUid: null }));
    pushLog('[宠物] 出战宠物已收回背包休息，现在可放入合成屋或喂养套餐。');
  };

  const handleAppraiseItem = (itemUid: string) => {
    const target = state.inventory.find((i) => i.uid === itemUid);
    if (!target || !target.unidentified) return;
    const appraised = appraiseEquipmentItem(target, state.level);
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((i) => (i.uid === itemUid ? appraised : i)),
    }));
    pushLog(`[鉴定成功] 揭晓属性：获得【${appraised.name}】！`);
  };

  const handleAppraiseAll = () => {
    const unidCount = state.inventory.filter((i) => i.unidentified).length;
    if (unidCount === 0) {
      pushLog('[鉴定] 背包内当前没有未鉴定的装备（可在商店→黑忍具店选购神秘未鉴定装备）。');
      return;
    }
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((i) =>
        i.unidentified ? appraiseEquipmentItem(i, prev.level) : i
      ),
    }));
    pushLog(`[全部鉴定] 成功鉴定 ${unidCount} 件神秘装备！`);
  };

  const handleStoreInWardrobe = (itemUid: string) => {
    if (itemUid === state.equippedOutfitUid) {
      pushLog('[衣柜] 当前穿戴中的外套不可存入衣柜。');
      return;
    }
    const target = state.inventory.find((i) => i.uid === itemUid && i.kind === 'outfit');
    if (!target) return;
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((i) => i.uid !== itemUid),
      wardrobe: [target, ...prev.wardrobe],
    }));
    pushLog(`[我的衣柜] 已将【${target.name} +${target.plusLevel ?? 0}】存入衣柜！`);
  };

  const handleRetrieveFromWardrobe = (itemUid: string) => {
    const target = state.wardrobe.find((i) => i.uid === itemUid);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      wardrobe: prev.wardrobe.filter((i) => i.uid !== itemUid),
      inventory: [target, ...prev.inventory],
    }));
    pushLog(`[我的衣柜] 已将【${target.name}】取出至背包！`);
  };

  const handleUseConsumable = (item: InventoryItem) => {
    const vpRestoreMap: Record<string, number> = {
      small_hp_potion: 15,
      small_ck_potion: 15,
      healing_powder: 10,
      healing_capsule: 30,
      onigiri: 20,
      ichiraku_ramen: 40,
      fresh_beer: 35,
      chakra_candy: 28,
      konoha_potion: 50,
      toad_elixir: 100,
    };

    if (vpRestoreMap[item.refId]) {
      const gainVp = vpRestoreMap[item.refId];
      setState((prev) => ({
        ...prev,
        staminaPts: Math.min(prev.maxStaminaPts + 100, prev.staminaPts + gainVp),
        inventory: prev.inventory
          .map((i) => (i.uid === item.uid ? { ...i, count: i.count - 1 } : i))
          .filter((i) => i.count > 0),
      }));
      pushLog(`[恢复] 使用【${item.name}】，行动力 +${gainVp}！`);
      return;
    }

    if (item.refId === 'faux_body_item') {
      setState((prev) => ({
        ...prev,
        fauxBodies: prev.fauxBodies + 1,
        inventory: prev.inventory
          .map((i) => (i.uid === item.uid ? { ...i, count: i.count - 1 } : i))
          .filter((i) => i.count > 0),
      }));
      pushLog('[虚夜宫] 使用替身义骸，虚夜宫保命义骸 +1！');
      return;
    }

    if (item.refId === 'exp_seal') {
      const gain = Math.round(expForNextLevel(state.level) * 0.4);
      setState((prev) => {
        const lv = addExpAndLevelUp(prev, gain);
        return {
          ...prev,
          level: lv.nextLevel,
          exp: lv.nextExp,
          inventory: prev.inventory
            .map((i) => (i.uid === item.uid ? { ...i, count: i.count - 1 } : i))
            .filter((i) => i.count > 0),
        };
      });
      pushLog(`[修行] 使用经验之印，获得 +${gain} 经验！`);
      return;
    }

    if (item.refId === 'icha_volume') {
      const gain = Math.round(expForNextLevel(state.level) * 0.75);
      setState((prev) => {
        const lv = addExpAndLevelUp(prev, gain);
        return {
          ...prev,
          level: lv.nextLevel,
          exp: lv.nextExp,
          stones: prev.stones + 2500,
          coupons: prev.coupons + 120,
          inventory: prev.inventory
            .map((i) => (i.uid === item.uid ? { ...i, count: i.count - 1 } : i))
            .filter((i) => i.count > 0),
        };
      });
      pushLog(`[名著] 研读《亲热天堂》珍藏本：经验 +${gain}、石子 +2500、礼券 +120！`);
      return;
    }

    if (item.refId === 'pet_egg_30') {
      const pool30 = PETS.filter((p) => p.synthValue === 30 && p.id !== 'vulture_pet');
      const picked = pool30[Math.floor(Math.random() * pool30.length)] ?? PETS[0];
      const petItem = createPetItem(picked.id, 0);
      setState((prev) => ({
        ...prev,
        inventory: [
          petItem,
          ...prev.inventory
            .map((i) => (i.uid === item.uid ? { ...i, count: i.count - 1 } : i))
            .filter((i) => i.count > 0),
        ],
      }));
      pushLog(`[宠物罐] 开启获得 30价值灵宠【${picked.name}】！`);
      return;
    }

    if (item.refId === 'blue_outfit_box' || item.refId === 'orange_outfit_box') {
      const targetRarity = item.refId === 'orange_outfit_box' ? 'orange' : 'blue';
      const pool = OUTFITS.filter((o) => o.rarity === targetRarity);
      const picked = pool[Math.floor(Math.random() * pool.length)];
      const outItem = createOutfitItem(picked.id, 0);
      setState((prev) => ({
        ...prev,
        collectedOutfitIds: prev.collectedOutfitIds.includes(picked.id)
          ? prev.collectedOutfitIds
          : [...prev.collectedOutfitIds, picked.id],
        inventory: [
          outItem,
          ...prev.inventory
            .map((i) => (i.uid === item.uid ? { ...i, count: i.count - 1 } : i))
            .filter((i) => i.count > 0),
        ],
      }));
      pushLog(`[彩罐] 开启获得【${outItem.name}】！`);
      return;
    }

    pushLog(`[道具] 【${item.name}】为合成/铸造专用素材，请前往合成屋或铸造屋使用。`);
  };

  const handleFeedPetMeal = (petUid: string, foodUids: string[], comboMult: number) => {
    const pet = state.inventory.find((i) => i.uid === petUid && i.kind === 'pet');
    if (!pet || foodUids.length === 0) return;

    let rawSat = 0;
    const consumeCounts: Record<string, number> = {};
    foodUids.forEach((u) => {
      consumeCounts[u] = (consumeCounts[u] ?? 0) + 1;
      const f = state.inventory.find((x) => x.uid === u);
      if (f) rawSat += CONSUMABLE_MAP[f.refId]?.satiety ?? 60;
    });

    const totalGain = Math.round(rawSat * comboMult);
    const curSat = (pet.petSatiety ?? 0) + totalGain;
    const plusGain = Math.floor(curSat / 500);
    const remSat = curSat % 500;
    const nextPlus = Math.min(18, (pet.plusLevel ?? 0) + plusGain);
    const pDef = PET_MAP[pet.refId];

    setState((prev) => {
      const nextInv = prev.inventory
        .map((it) => {
          if (it.uid === petUid) {
            return {
              ...it,
              plusLevel: nextPlus,
              petSatiety: remSat,
              name: pDef ? getPetDisplayName(pDef, nextPlus) : it.name,
            };
          }
          if (consumeCounts[it.uid]) {
            return { ...it, count: it.count - consumeCounts[it.uid] };
          }
          return it;
        })
        .filter((it) => it.count > 0);
      return { ...prev, inventory: nextInv };
    });

    pushLog(
      `[宠物小屋] 套餐喂食【${pet.name}】饱食度 +${totalGain}${
        comboMult > 1 ? ` (营养套餐×${comboMult}加成!)` : ''
      }${plusGain > 0 ? `，灵宠突破至 +${nextPlus}！` : '！'}`
    );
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
    pushLog(`[出售] 卖出【${item.name}】，获得 +${unitPrice} 石子。`);
  };

  const handleBulkSellLowGear = () => {
    const equippedSet = new Set<string>([
      state.equippedOutfitUid,
      ...(state.equippedPetUid ? [state.equippedPetUid] : []),
      ...(Object.values(state.equippedGear).filter(Boolean) as string[]),
    ]);
    let gained = 0;
    let soldCnt = 0;
    state.inventory.forEach((it) => {
      if (
        it.kind === 'equip' &&
        !it.unidentified &&
        !equippedSet.has(it.uid) &&
        (it.quality === 'white' || it.quality === 'blue_1s') &&
        (it.enhanceLevel ?? 0) === 0
      ) {
        gained += it.synthValue * 18;
        soldCnt += 1;
      }
    });
    if (soldCnt === 0) {
      pushLog('[背包] 当前没有闲置未强化的白装/1S装可批量出售。');
      return;
    }
    setState((prev) => ({
      ...prev,
      stones: prev.stones + gained,
      inventory: prev.inventory.filter(
        (it) =>
          !(
            it.kind === 'equip' &&
            !it.unidentified &&
            !equippedSet.has(it.uid) &&
            (it.quality === 'white' || it.quality === 'blue_1s') &&
            (it.enhanceLevel ?? 0) === 0
          )
      ),
    }));
    pushLog(`[全部出售] 一键出售 ${soldCnt} 件闲置低阶装备，获得 +${gained} 石子！`);
  };

  const handleEnhanceEquip = (equipUid: string) => {
    const eq = state.inventory.find((i) => i.uid === equipUid);
    if (!eq) return;
    const curEnh = eq.enhanceLevel ?? 0;
    if (curEnh >= 16) {
      pushLog('[铸造屋] 该装备已达最高 +16 强化！');
      return;
    }
    const stoneFee = 280 + curEnh * 220;
    if (state.stones < stoneFee) {
      pushLog(`[铸造屋] 石子不足（需要 ${stoneFee} 石子）！`);
      return;
    }
    const nextInv = consumeOneByRef(state.inventory, 'enhance_stone');
    if (!nextInv) {
      pushLog('[铸造屋] 缺少【强化晶石】，可在商店→神秘商店购买！');
      return;
    }
    const rate = Math.max(25, 100 - curEnh * 6);
    const ok = (state.gm.enabled && state.gm.alwaysSynthSuccess) || Math.random() * 100 <= rate;
    if (ok) sfx.playSuccessFanfare();
    else sfx.playFail();

    setState((prev) => {
      const invAfterConsume = consumeOneByRef(prev.inventory, 'enhance_stone') ?? prev.inventory;
      return {
        ...prev,
        stones: prev.stones - stoneFee,
        inventory: invAfterConsume.map((i) =>
          i.uid === equipUid ? { ...i, enhanceLevel: ok ? curEnh + 1 : curEnh } : i
        ),
        questCounters: {
          ...prev.questCounters,
          forgesCount: prev.questCounters.forgesCount + 1,
        },
      };
    });
    pushLog(
      ok
        ? `[铸造成功] 【${eq.name}】强化升至 +${curEnh + 1}！`
        : `[铸造失手] 强化未成功（原版保护：强化等级保留 +${curEnh}）。`
    );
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
    const eq = state.inventory.find((i) => i.uid === equipUid);
    if (!eq || !eq.affixes || eq.affixes.length === 0) return;
    const lockedCnt = eq.affixes.filter((a) => a.locked).length;
    if (lockedCnt === eq.affixes.length) {
      pushLog('[洗炼] 所有词条均已锁定，请至少解锁一条词条再洗炼！');
      return;
    }
    const stoneFee = 360 + lockedCnt * 400;
    if (state.stones < stoneFee) {
      pushLog(`[洗炼] 石子不足（需要 ${stoneFee} 石子）！`);
      return;
    }
    if (!consumeOneByRef(state.inventory, 'recast_talisman')) {
      pushLog('[洗炼] 缺少【洗炼附魔符】，可在商店→神秘商店购买！');
      return;
    }
    const statPool: StatKey[] = [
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
    const mult =
      eq.quality === 'gold_4s' || eq.quality === 'green_set'
        ? 1.5
        : eq.quality === 'orange_3s'
          ? 1.32
          : 1.15;
    const newAffixes = eq.affixes.map((af, idx) => {
      if (af.locked) return af;
      const st = statPool[Math.floor(Math.random() * statPool.length)];
      return {
        id: `af_${idx}_${st}_${Date.now() % 999}`,
        stat: st,
        value: rollAffixValue(st, state.level, mult),
        locked: false,
      };
    });

    sfx.playSuccessFanfare();
    setState((prev) => {
      const nextInv = consumeOneByRef(prev.inventory, 'recast_talisman') ?? prev.inventory;
      return {
        ...prev,
        stones: prev.stones - stoneFee,
        inventory: nextInv.map((i) => (i.uid === equipUid ? { ...i, affixes: newAffixes } : i)),
        questCounters: {
          ...prev.questCounters,
          forgesCount: prev.questCounters.forgesCount + 1,
        },
      };
    });
    pushLog(`[洗炼完成] 【${eq.name}】鉴定属性已重铸！`);
  };

  const handleEnchantEquip = (equipUid: string) => {
    const eq = state.inventory.find((i) => i.uid === equipUid);
    if (!eq) return;
    if (state.stones < 480) {
      pushLog('[附魔] 石子不足 480！');
      return;
    }
    const hasTalisman = Boolean(consumeOneByRef(state.inventory, 'recast_talisman'));
    if (!hasTalisman && state.coupons < 25) {
      pushLog('[附魔] 缺少洗炼附魔符（且礼券不足 25）！');
      return;
    }
    const pool: StatKey[] = ['str', 'agi', 'sta', 'maxAtk', 'crit', 'dodge', 'hit', 'hp'];
    const st = pool[Math.floor(Math.random() * pool.length)];
    const val = rollAffixValue(st, state.level + 3, 0.95);
    sfx.playSuccessFanfare();
    setState((prev) => {
      const nextInv = hasTalisman
        ? consumeOneByRef(prev.inventory, 'recast_talisman') ?? prev.inventory
        : prev.inventory;
      return {
        ...prev,
        stones: prev.stones - 480,
        coupons: hasTalisman ? prev.coupons : prev.coupons - 25,
        inventory: nextInv.map((i) =>
          i.uid === equipUid ? { ...i, enchantBonus: { stat: st, value: val } } : i
        ),
        questCounters: {
          ...prev.questCounters,
          forgesCount: prev.questCounters.forgesCount + 1,
        },
      };
    });
    pushLog(`[装备附魔] 【${eq.name}】注入附魔：${STAT_LABELS[st]} +${val}！`);
  };

  const handleDrillSocket = (equipUid: string) => {
    const eq = state.inventory.find((i) => i.uid === equipUid);
    if (!eq || (eq.maxSockets ?? 0) >= 3) return;
    const hasDrill = Boolean(consumeOneByRef(state.inventory, 'socket_drill'));
    if (!hasDrill && state.gold < 35) {
      pushLog('[打孔] 缺少【金刚打孔锥】（且金子不足 35）！');
      return;
    }
    sfx.playSuccessFanfare();
    setState((prev) => {
      const nextInv = hasDrill
        ? consumeOneByRef(prev.inventory, 'socket_drill') ?? prev.inventory
        : prev.inventory;
      return {
        ...prev,
        gold: hasDrill ? prev.gold : prev.gold - 35,
        inventory: nextInv.map((i) =>
          i.uid === equipUid ? { ...i, maxSockets: (i.maxSockets ?? 0) + 1 } : i
        ),
        questCounters: {
          ...prev.questCounters,
          forgesCount: prev.questCounters.forgesCount + 1,
        },
      };
    });
    pushLog(`[打孔成功] 【${eq.name}】成功开辟第 ${(eq.maxSockets ?? 0) + 1} 个宝石镶嵌孔！`);
  };

  const handleInlayGem = (equipUid: string, gemItemUid: string) => {
    const eq = state.inventory.find((i) => i.uid === equipUid);
    const gemItem = state.inventory.find((i) => i.uid === gemItemUid);
    if (!eq || !gemItem) return;
    const maxS = eq.maxSockets ?? 0;
    const curGems = eq.gems ?? [];
    if (curGems.length >= maxS) {
      pushLog('[镶嵌] 该装备暂无空余宝石孔，请先前往【铸造屋→打孔】开孔！');
      return;
    }
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory
        .map((i) => {
          if (i.uid === gemItemUid) return { ...i, count: i.count - 1 };
          if (i.uid === equipUid) return { ...i, gems: [...curGems, gemItem.refId] };
          return i;
        })
        .filter((i) => i.count > 0),
    }));
    pushLog(`[宝石镶嵌] 已将【${gemItem.name}】镶嵌至【${eq.name}】！`);
  };

  const handleRemoveGem = (equipUid: string, gemIndex: number) => {
    const eq = state.inventory.find((i) => i.uid === equipUid);
    if (!eq || !eq.gems || !eq.gems[gemIndex]) return;
    const removedGemId = eq.gems[gemIndex];
    setState((prev) => {
      const nextGems = (eq.gems ?? []).filter((_, idx) => idx !== gemIndex);
      let nextInv = prev.inventory.map((i) =>
        i.uid === equipUid ? { ...i, gems: nextGems } : i
      );
      nextInv = addOrStackItem(nextInv, createGemItem(removedGemId, 1));
      return { ...prev, inventory: nextInv };
    });
    pushLog('[宝石摘除] 宝石已摘除并退回背包。');
  };

  const handleBuyShopItem = (
    payload:
      | { kind: 'consumable' | 'gem'; refId: string; price: number; currency: 'stones' | 'coupons' | 'gold' }
      | { kind: 'equip'; item: InventoryItem; price: number; currency: 'stones' | 'coupons' | 'gold' }
  ) => {
    const { price, currency } = payload;
    if (currency === 'stones' && state.stones < price) {
      pushLog(`[商店] 石子不足（需要 ${price} 石子）！`);
      return;
    }
    if (currency === 'coupons' && state.coupons < price && state.gold < price) {
      pushLog(`[商店] 礼券不足（需要 ${price} 礼券）！`);
      return;
    }
    const created =
      payload.kind === 'equip'
        ? { ...payload.item, uid: `eq_shop_${Date.now()}_${Math.floor(Math.random() * 999)}` }
        : payload.kind === 'gem'
          ? createGemItem(payload.refId, 1)
          : createConsumableItem(payload.refId, 1);

    setState((prev) => {
      const useGoldFallback = currency === 'coupons' && prev.coupons < price;
      return {
        ...prev,
        stones: currency === 'stones' ? prev.stones - price : prev.stones,
        coupons: currency === 'coupons' && !useGoldFallback ? prev.coupons - price : prev.coupons,
        gold:
          currency === 'gold' || useGoldFallback ? prev.gold - price : prev.gold,
        inventory: addOrStackItem(prev.inventory, created),
      };
    });
    pushLog(`[商店] 成功购入【${created.name}】！`);
  };

  // ================= SKILLS =================
  const handleToggleSkill = (skillId: string) => {
    if (state.equippedSkills.includes(skillId)) {
      setState((prev) => ({
        ...prev,
        equippedSkills: prev.equippedSkills.filter((id) => id !== skillId),
      }));
      return;
    }
    if (state.equippedSkills.length >= 6) {
      pushLog('[技能] 已装备技能栏已满 6 格，请先点击下方已装备技能或【全部卸下】！');
      return;
    }
    setState((prev) => ({
      ...prev,
      equippedSkills: [...prev.equippedSkills, skillId],
    }));
  };

  const handleUnequipAllSkills = () => {
    setState((prev) => ({ ...prev, equippedSkills: [] }));
    pushLog('[技能] 已全部卸下出战忍术，请重新点选技能装配。');
  };

  const handleApplyPreset = (skillIds: string[]) => {
    setState((prev) => ({ ...prev, equippedSkills: skillIds.slice(0, 6) }));
    pushLog('[技能] 已一键装配经典 6 槽流派忍术！');
  };

  const handleUpgradeMastery = (school: SkillSchool) => {
    const cur = state.schoolMasteryLevels[school] ?? 1;
    if (cur >= 20) return;
    const cost = cur * 500;
    if (state.stones < cost) {
      pushLog(`[精通] 石子不足（修炼需要 ${cost} 石子）！`);
      return;
    }
    setState((prev) => ({
      ...prev,
      stones: prev.stones - cost,
      schoolMasteryLevels: { ...prev.schoolMasteryLevels, [school]: cur + 1 },
    }));
    pushLog(`[忍术精通] 精通等级提升至 Lv.${cur + 1}！`);
  };

  // ================= 3-IN-1 SYNTHESIS =================
  const handleExecuteSynthesis = (
    slotUids: [string, string, string]
  ): { success: boolean; message: string; created?: InventoryItem } => {
    const items = slotUids.map((u) => state.inventory.find((i) => i.uid === u) ?? null) as [
      InventoryItem | null,
      InventoryItem | null,
      InventoryItem | null
    ];
    const preview = getSynthesisPreview(
      items,
      state.gm.enabled && state.gm.alwaysSynthSuccess
    );
    if (!preview || !items[0] || !items[1] || !items[2]) {
      return { success: false, message: '合成材料无效，请重新放入3件道具。' };
    }
    if (state.stones < preview.stoneCost) {
      return { success: false, message: `石子不足（需要 ${preview.stoneCost} 石子）！` };
    }

    const ok = Math.random() * 100 <= preview.successRate;
    if (ok) {
      const created = preview.execute(state.level);
      setState((prev) => {
        let inv = [...prev.inventory];
        for (const uid of slotUids) {
          const idx = inv.findIndex((x) => x.uid === uid);
          if (idx >= 0) {
            if (inv[idx].count > 1) inv[idx] = { ...inv[idx], count: inv[idx].count - 1 };
            else inv.splice(idx, 1);
          }
        }
        inv = addOrStackItem(inv, created);
        const collected =
          created.kind === 'outfit' && !prev.collectedOutfitIds.includes(created.refId)
            ? [...prev.collectedOutfitIds, created.refId]
            : prev.collectedOutfitIds;
        return {
          ...prev,
          stones: prev.stones - preview.stoneCost,
          collectedOutfitIds: collected,
          inventory: inv,
          questCounters: {
            ...prev.questCounters,
            synthsCount: prev.questCounters.synthsCount + 1,
          },
        };
      });
      const msg = `合成大成功！获得【${created.name}${
        (created.plusLevel ?? 0) > 0 ? ` +${created.plusLevel}` : ''
      }】！`;
      pushLog(`[合成] ${msg}`);
      return { success: true, message: msg, created };
    }

    // Failure: Main Item (slot 0) kept safely!
    setState((prev) => {
      const inv = [...prev.inventory];
      for (const uid of [slotUids[1], slotUids[2]]) {
        const idx = inv.findIndex((x) => x.uid === uid);
        if (idx >= 0) {
          if (inv[idx].count > 1) inv[idx] = { ...inv[idx], count: inv[idx].count - 1 };
          else inv.splice(idx, 1);
        }
      }
      return {
        ...prev,
        stones: prev.stones - preview.stoneCost,
        inventory: inv,
        questCounters: {
          ...prev.questCounters,
          synthsCount: prev.questCounters.synthsCount + 1,
        },
      };
    });
    const failMsg = `合成未能成功（主物品【${items[0].name}】已安全保留）。`;
    pushLog(`[合成] ${failMsg}`);
    return { success: false, message: failMsg };
  };

  // ================= EXPLORE 5-CARD FLIP, JARS & SLAVES =================
  const handleRollExploreCards = (zoneId: string): CardPrizeOption[] | null => {
    if (state.staminaPts < 4) {
      pushLog('[行动力不足] 野外探索需 4 点行动力，点击顶部行动力条右侧 [+] 或回城找纲手吃拉面补满！');
      return null;
    }
    const zone = WORLD_ZONES.find((z) => z.id === zoneId) ?? WORLD_ZONES[0];
    setState((prev) => ({
      ...prev,
      staminaPts: prev.staminaPts - 4,
      questCounters: {
        ...prev.questCounters,
        explorationsCount: prev.questCounters.explorationsCount + 1,
      },
    }));

    const eq1 = generateEquipment(
      state.level,
      rollZoneEquipQuality(zone.dropRarityWeights, true)
    );
    const eq2 = generateEquipment(state.level, 'blue_2s', undefined, undefined, {
      unidentified: Math.random() < 0.35,
    });
    const poolMats = ['watermelon', 'red_chili', 'anon_card', 'icha_page_3', 'pet_egg_30', 'healing_capsule'];
    const matA = createConsumableItem(poolMats[Math.floor(Math.random() * poolMats.length)], 1);
    const rareRoll = Math.random();
    const rareOutOrBox =
      rareRoll < 0.45
        ? createConsumableItem('boss_permit', 1)
        : rareRoll < 0.72
          ? createConsumableItem('blue_outfit_box', 1)
          : createConsumableItem('exp_seal', 1);

    return [
      { label: eq1.name, subLabel: `价值${eq1.synthValue} 装备`, item: eq1 },
      { label: `${matA.name} ×1`, subLabel: `价值${matA.synthValue} 道具`, item: matA },
      {
        label: `石子 +${380 + state.level * 45}`,
        subLabel: '野外发现钱袋',
        stones: 380 + state.level * 45,
      },
      { label: rareOutOrBox.name, subLabel: '稀有秘宝', item: rareOutOrBox },
      { label: eq2.name, subLabel: eq2.unidentified ? '神秘未鉴定装备' : '稀有2S装备', item: eq2 },
    ].sort(() => Math.random() - 0.5);
  };

  const handlePeekExploreCard = (): boolean => {
    if (state.stones < 50) {
      pushLog('[偷看] 石子不足 50，无法偷看忍牌！');
      return false;
    }
    setState((prev) => ({ ...prev, stones: prev.stones - 50 }));
    pushLog('[野外探索] 花费 50 石子发动白眼偷看了一张忍牌！');
    return true;
  };

  const handleClaimExploreCard = (picked: CardPrizeOption) => {
    setState((prev) => ({
      ...prev,
      stones: prev.stones + (picked.stones ?? 0),
      medals: prev.medals + (picked.medals ?? 0),
      inventory: picked.item ? addOrStackItem(prev.inventory, picked.item) : prev.inventory,
      questCounters: {
        ...prev.questCounters,
        cardFlipsCount: prev.questCounters.cardFlipsCount + 1,
      },
    }));
    pushLog(`[野外翻牌] 翻开绿牌获得【${picked.label}】！`);
  };

  const handleBuyFauxBody = () => {
    if (state.gold < 20) {
      pushLog('[虚夜宫] 金子不足 20 枚！');
      return;
    }
    setState((prev) => ({
      ...prev,
      gold: prev.gold - 20,
      fauxBodies: prev.fauxBodies + 1,
    }));
    pushLog('[虚夜宫] 购入 1 具替身义骸！');
  };

  const handleSmashJar = (
    jarType: JarTypeId,
    batchCount: number
  ): { ok: boolean; rewards: { text: string; item?: InventoryItem }[]; errorMsg?: string } => {
    const unitCost =
      jarType === 'mystery' ? 18 : jarType === 'high' ? 80 : jarType === 'junior' ? 45 : 20;
    const isGold = jarType === 'mystery';
    const totalCost = unitCost * batchCount;

    if (isGold && state.gold < totalCost) {
      const err = `金子不足 ${totalCost} 枚！挑战虚夜宫领主或完成任务可赢取金子。`;
      pushLog(`[抽奖罐子] ${err}`);
      return { ok: false, rewards: [], errorMsg: err };
    }
    if (!isGold && state.medals < totalCost) {
      const err = `奖牌不足 ${totalCost} 枚！去竞技场击败对手或压榨奴隶可获取奖牌。`;
      pushLog(`[抽奖罐子] ${err}`);
      return { ok: false, rewards: [], errorMsg: err };
    }

    const rewards: { text: string; item?: InventoryItem }[] = [];
    const createdItems: InventoryItem[] = [];
    let bonusStones = 0;

    for (let b = 0; b < batchCount; b++) {
      const roll = Math.random();
      let created: InventoryItem | undefined;
      let text = '';

      if (jarType === 'mystery' || jarType === 'high') {
        if (roll < 0.3) {
          const oranges = OUTFITS.filter((o) => o.rarity === 'orange');
          const o = oranges[Math.floor(Math.random() * oranges.length)];
          created = createOutfitItem(o.id, 0);
          text = `★橙衣【${created.name}】`;
        } else if (roll < 0.55) {
          const p40 = PETS.filter((p) => p.synthValue === 40);
          const p = p40[Math.floor(Math.random() * p40.length)];
          created = createPetItem(p.id, 0);
          text = `★神宠【${p.name}】`;
        } else if (roll < 0.84) {
          created = generateEquipment(state.level, roll < 0.68 ? 'gold_4s' : 'orange_3s');
          text = created.name;
        } else {
          created = createConsumableItem('lucky_gem', 1);
          text = '幸运宝石 ×1';
        }
      } else if (jarType === 'junior') {
        if (roll < 0.28) {
          const blues = OUTFITS.filter((o) => o.rarity === 'blue');
          const o = blues[Math.floor(Math.random() * blues.length)];
          created = createOutfitItem(o.id, 0);
          text = `蓝衣【${created.name}】`;
        } else if (roll < 0.4) {
          const oranges = OUTFITS.filter((o) => o.rarity === 'orange');
          const o = oranges[Math.floor(Math.random() * oranges.length)];
          created = createOutfitItem(o.id, 0);
          text = `★欧皇橙衣【${created.name}】`;
        } else if (roll < 0.72) {
          created = generateEquipment(state.level, 'orange_3s');
          text = created.name;
        } else {
          created = createConsumableItem('pet_egg_30', 1);
          text = '野生宠物罐 ×1';
        }
      } else {
        // 小学生彩罐
        if (roll < 0.22) {
          const blues = OUTFITS.filter((o) => o.rarity === 'blue');
          const o = blues[Math.floor(Math.random() * blues.length)];
          created = createOutfitItem(o.id, 0);
          text = `蓝衣【${created.name}】`;
        } else if (roll < 0.52) {
          created = generateEquipment(state.level, roll < 0.36 ? 'orange_3s' : 'blue_2s');
          text = created.name;
        } else if (roll < 0.84) {
          const mats = ['watermelon', 'anon_card', 'pet_egg_30', 'enhance_stone', 'recast_talisman', 'exp_seal'];
          created = createConsumableItem(mats[Math.floor(Math.random() * mats.length)], 1);
          text = `${created.name} ×1`;
        } else {
          bonusStones += 1000;
          text = '石子 +1000';
        }
      }

      if (created) createdItems.push(created);
      rewards.push({ text, item: created });
    }

    setState((prev) => {
      let inv = prev.inventory;
      let collected = [...prev.collectedOutfitIds];
      createdItems.forEach((ci) => {
        inv = addOrStackItem(inv, ci);
        if (ci.kind === 'outfit' && !collected.includes(ci.refId)) {
          collected = [...collected, ci.refId];
        }
      });
      return {
        ...prev,
        medals: isGold ? prev.medals : prev.medals - totalCost,
        gold: isGold ? prev.gold - totalCost : prev.gold,
        stones: prev.stones + bonusStones,
        collectedOutfitIds: collected,
        inventory: inv,
        questCounters: {
          ...prev.questCounters,
          jarsSmashed: prev.questCounters.jarsSmashed + batchCount,
        },
      };
    });

    pushLog(`[抽奖罐子] 砸开彩罐×${batchCount}：获得 ${rewards.map((r) => r.text).join('、')}！`);
    return { ok: true, rewards };
  };

  const handleCaptureRivalServant = (
    name: string,
    title: string,
    outfitId: string,
    level: number
  ) => {
    if (state.servants.some((s) => s.name === name)) {
      pushLog(`[奴隶小屋] 【${name}】已经是你的奴隶了！`);
      return;
    }
    const nextServant = {
      id: `srv_${Date.now()}`,
      name,
      title,
      outfitId,
      level,
      capturedAt: Date.now(),
      lastInteractedAt: 0,
      mood: '技不如人甘拜下风，主人饶命！',
    };
    setState((prev) => ({
      ...prev,
      servants: [nextServant, ...prev.servants].slice(0, 3),
    }));
    pushLog(`[奴隶抓捕] 成功将手下败将【${name}】关入奴隶小屋！`);
  };

  const handleInteractServant = (
    servantId: string,
    action: 'comfort' | 'torment' | 'tax' | 'release'
  ) => {
    const sv = state.servants.find((s) => s.id === servantId);
    if (!sv) return;

    if (action === 'release') {
      setState((prev) => ({
        ...prev,
        servants: prev.servants.filter((s) => s.id !== servantId),
      }));
      pushLog(`[奴隶小屋] 你释放了【${sv.name}】。`);
      return;
    }

    if (action === 'comfort') {
      const expGain = 95 + sv.level * 18;
      setState((prev) => {
        const lv = addExpAndLevelUp(prev, expGain);
        return {
          ...prev,
          level: lv.nextLevel,
          exp: lv.nextExp,
          servants: prev.servants.map((s) =>
            s.id === servantId ? { ...s, mood: '主人赏的一乐拉面真香！' } : s
          ),
          questCounters: {
            ...prev.questCounters,
            servantsInteracted: prev.questCounters.servantsInteracted + 1,
          },
        };
      });
      pushLog(`[奴隶互动] 安抚【${sv.name}】，获得经验 +${expGain}！`);
      return;
    }

    if (action === 'torment') {
      const stoneGain = 420 + sv.level * 35;
      setState((prev) => ({
        ...prev,
        stones: prev.stones + stoneGain,
        servants: prev.servants.map((s) =>
          s.id === servantId ? { ...s, mood: '正在天使城满头大汗搬砖劳作中…' } : s
        ),
        questCounters: {
          ...prev.questCounters,
          servantsInteracted: prev.questCounters.servantsInteracted + 1,
        },
      }));
      pushLog(`[奴隶苦力] 派【${sv.name}】打工，收获 +${stoneGain} 石子！`);
      return;
    }

    const stoneTax = 260 + sv.level * 22;
    const medalTax = 8;
    setState((prev) => ({
      ...prev,
      stones: prev.stones + stoneTax,
      medals: prev.medals + medalTax,
      servants: prev.servants.map((s) =>
        s.id === servantId ? { ...s, mood: '私房奖牌都被主人收走砸罐子啦…' } : s
      ),
      questCounters: {
        ...prev.questCounters,
        servantsInteracted: prev.questCounters.servantsInteracted + 1,
      },
    }));
    pushLog(`[压榨收贡] 从【${sv.name}】处收缴：+${stoneTax} 石子、+${medalTax} 奖牌！`);
  };

  // ================= QUESTS CLAIM =================
  const handleQuestClick = (q: QuestDef) => {
    const prog = q.getProgress(state);
    const done = prog.current >= prog.target;
    const claimed = state.claimedQuestIds.includes(q.id);
    if (claimed) return;

    if (!done) {
      sfx.playClick();
      openOrSwitchWindow(q.targetWindow);
      return;
    }

    sfx.playSuccessFanfare();
    setState((prev) => {
      const lv = addExpAndLevelUp(prev, q.rewards.exp);
      let inv = prev.inventory;
      if (q.rewards.itemRefId) {
        inv = addOrStackItem(
          inv,
          createConsumableItem(q.rewards.itemRefId, q.rewards.itemCount ?? 1)
        );
      }
      return {
        ...prev,
        level: lv.nextLevel,
        exp: lv.nextExp,
        stones: prev.stones + q.rewards.stones,
        medals: prev.medals + (q.rewards.medals ?? 0),
        gold: prev.gold + (q.rewards.gold ?? 0),
        inventory: inv,
        claimedQuestIds: [...prev.claimedQuestIds, q.id],
      };
    });
    pushLog(
      `[任务领奖] 完成【${q.title}】：+${q.rewards.exp}经验、+${q.rewards.stones}石子！`
    );
  };

  // ================= LIVE MULTI-SCENE SWITCHING =================
  const handleChangeScene = useCallback(
    (scene: ActiveSceneId, zoneId?: string) => {
      setState((prev) => ({
        ...prev,
        activeScene: scene,
        currentZoneId: zoneId ?? prev.currentZoneId,
      }));
      const nextTitle = getSceneDisplayTitle(
        scene,
        state.village,
        zoneId ?? state.currentZoneId
      );
      pushLog(`[场景切换] 已抵达【${nextTitle}】！`);
    },
    [pushLog, state.currentZoneId, state.village]
  );

  // ================= BATTLES LAUNCH & SETTLEMENT =================
  const handleStartWildBattle = (
    enemy: EnemyTemplate,
    zoneId: string,
    bonusMult = 1,
    useBossPermit = false
  ) => {
    if (useBossPermit) {
      const permitItem = state.inventory.find(
        (it) => it.kind === 'consumable' && it.refId === 'boss_permit' && it.count > 0
      );
      if (!permitItem) {
        pushLog('[场景BOSS] 需要消耗 1 张【恶魔讨伐证】才能挑战场景BOSS！可在野外探索翻牌或交易市场获取。');
        return;
      }
      setState((prev) => ({
        ...prev,
        inventory: consumeOneItem(prev.inventory, permitItem.uid),
      }));
      pushLog(`[场景BOSS] 已使用 1 张【恶魔讨伐证】，向场景统领【${enemy.name}】发起讨伐！`);
    } else {
      const cost = bonusMult > 1 ? 5 : 3;
      if (state.staminaPts < cost) {
        pushLog(`[行动力不足] 需要 ${cost} 点行动力，点击左上角行动力条 [+] 即可快速补满！`);
        return;
      }
      setState((prev) => ({ ...prev, staminaPts: prev.staminaPts - cost }));
    }

    const effectiveMult = useBossPermit ? Math.max(2.4, bonusMult) : bonusMult;
    const zone = WORLD_ZONES.find((z) => z.id === zoneId) ?? WORLD_ZONES[0];
    const playerF = buildPlayerFighter(state, stats);
    const enemyF = buildEnemyFighter(enemy, 'right');
    setBattleCtx({
      id: `bat_wild_${Date.now()}`,
      title: `${zone.name.split('（')[0]} · ${useBossPermit ? '★场景BOSS ' : ''}${enemy.name}`,
      bgType: zone.bg,
      leftTeam: [playerF],
      rightTeam: [enemyF],
      kind: 'wild',
      meta: { enemy, zoneId, bonusMult: effectiveMult },
    });
  };

  const handleConfirmBatchWildAttack = (
    enemy: EnemyTemplate,
    zoneId: string,
    count: number
  ) => {
    const vpCost = count * 2;
    const stoneFee = count * 20;
    if (state.staminaPts < vpCost || state.stones < stoneFee) return;
    const zone = WORLD_ZONES.find((z) => z.id === zoneId) ?? WORLD_ZONES[0];
    const expGain = enemy.expReward * count;
    const stoneGain = enemy.stoneReward * count - stoneFee;
    const drops: InventoryItem[] = [];
    const equipCount = Math.max(1, Math.floor(count / 3));
    for (let i = 0; i < equipCount; i++) {
      drops.push(
        generateEquipment(
          state.level,
          rollZoneEquipQuality(zone.dropRarityWeights, state.gm.enabled && state.gm.tripleDropRate)
        )
      );
    }
    if (Math.random() < 0.65) {
      drops.push(createConsumableItem('boss_permit', 1));
    }

    setState((prev) => {
      const lv = addExpAndLevelUp(prev, expGain);
      let inv = prev.inventory;
      drops.forEach((d) => {
        inv = addOrStackItem(inv, d);
      });
      return {
        ...prev,
        staminaPts: prev.staminaPts - vpCost,
        level: lv.nextLevel,
        exp: lv.nextExp,
        stones: prev.stones + stoneGain,
        inventory: inv,
        questCounters: {
          ...prev.questCounters,
          monstersDefeated: prev.questCounters.monstersDefeated + count,
        },
      };
    });
    setBatchWildTarget(null);
    pushLog(
      `[连续攻击] 连续讨伐【${enemy.name}】×${count}次完成！获得 +${expGain}经验、净得 +${stoneGain}石子与 ${drops.length} 件战利品！`
    );
  };

  // 2011 浦原喜助虚夜宫跳层入场 & 150层累进经验池
  const handleEnterLasNochesAtFloor = (startFloor: 1 | 51 | 101) => {
    if (startFloor === 1) {
      const fee = state.stones >= 1000 ? 1000 : 0;
      setState((prev) => ({
        ...prev,
        activeScene: 'las_noches_exterior',
        stones: prev.stones - fee,
        lasNochesActiveFloor: 0,
        lasNochesPendingExp: Math.max(prev.lasNochesPendingExp ?? 0, 120),
      }));
      pushLog('[虚夜宫] 浦原喜助已打开黑腔通道，抵达【虚夜宫外圈】第 1 层起点！');
      return;
    }
    const goldCost = startFloor === 51 ? 20 : 50;
    if (state.gold < goldCost) {
      pushLog(`[虚夜宫] 金子不足 ${goldCost} 枚，无法直通第 ${startFloor} 层！`);
      return;
    }
    const baseFloor = startFloor - 1;
    let retainedExp = 0;
    for (let f = 1; f <= baseFloor; f++) {
      retainedExp += Math.round(getLasNochesEnemy(f).expReward * 0.45);
    }
    setState((prev) => ({
      ...prev,
      activeScene: 'las_noches_exterior',
      gold: prev.gold - goldCost,
      lasNochesActiveFloor: baseFloor,
      lasNochesPendingExp: (prev.lasNochesPendingExp ?? 0) + retainedExp,
    }));
    pushLog(
      `[虚夜宫] 浦原喜助开启直通传送至第 ${startFloor} 层，并保底注入前 ${baseFloor} 层累积经验 +${retainedExp}！`
    );
  };

  const handleStartLasNoches = (floor: number) => {
    const clamped = Math.max(1, Math.min(150, floor));
    const enemy = getLasNochesEnemy(clamped);
    const playerF = buildPlayerFighter(state, stats);
    setBattleCtx({
      id: `bat_ln_${clamped}_${Date.now()}`,
      title: `虚夜宫内殿 · 第 ${clamped} / 150 层`,
      bgType: 'las_noches',
      leftTeam: [playerF],
      rightTeam: [buildEnemyFighter(enemy, 'right')],
      kind: 'las_noches',
      meta: { floor: clamped, enemy },
    });
  };

  const handleAutoClimbLasNoches = (tier: 1 | 2 | 3) => {
    const goldCost = tier === 1 ? 28 : tier === 2 ? 58 : 91;
    const reqFaux = tier === 1 ? 0 : tier === 2 ? 1 : 2;
    const climbCount = tier === 1 ? 5 : tier === 2 ? 10 : 20;

    if (state.fauxBodies < reqFaux) {
      sfx.playFail();
      pushLog(`[虚夜宫自动挑战] 自动挑战${tier}次要求身上至少拥有 ${reqFaux} 个【义骸】！`);
      return;
    }
    if (state.gold < goldCost) {
      sfx.playFail();
      pushLog(`[虚夜宫自动挑战] 金子不足 ${goldCost} 枚！`);
      return;
    }

    const startFl = (state.lasNochesActiveFloor ?? 0) > 0 ? (state.lasNochesActiveFloor ?? 0) : state.lasNochesFloor;
    const targetFl = Math.min(150, startFl + climbCount);
    if (targetFl <= startFl) {
      pushLog('[虚夜宫] 已抵达虚夜宫 150 层之巅，请点击【领奖走人】结算全额经验！');
      return;
    }

    sfx.playSuccessFanfare();
    let totalPoolExp = 0;
    let totalStones = 0;
    const drops: InventoryItem[] = [];
    for (let f = startFl + 1; f <= targetFl; f++) {
      const en = getLasNochesEnemy(f);
      totalPoolExp += en.expReward;
      totalStones += en.stoneReward;
      if (f % 10 === 0) {
        drops.push(createConsumableItem(f >= 40 ? 'orange_outfit_box' : 'blue_outfit_box', 1));
      }
    }

    setState((prev) => {
      let inv = prev.inventory;
      drops.forEach((d) => {
        inv = addOrStackItem(inv, d);
      });
      return {
        ...prev,
        activeScene: 'las_noches_exterior',
        gold: prev.gold - goldCost,
        stones: prev.stones + totalStones,
        lasNochesActiveFloor: targetFl,
        lasNochesFloor: Math.max(prev.lasNochesFloor, targetFl),
        lasNochesPendingExp: (prev.lasNochesPendingExp ?? 0) + totalPoolExp,
        inventory: inv,
      };
    });
    pushLog(
      `[虚夜宫自动挂机] 一路连破至第 ${targetFl} 层！累积经验池新增 +${totalPoolExp} EXP、获得 +${totalStones} 石子！`
    );
  };

  const handleClaimLasNochesExp = () => {
    const pool = state.lasNochesPendingExp ?? 0;
    if (pool <= 0) return;
    setState((prev) => {
      const lv = addExpAndLevelUp(prev, pool);
      return {
        ...prev,
        level: lv.nextLevel,
        exp: lv.nextExp,
        lasNochesActiveFloor: 0,
        lasNochesPendingExp: 0,
      };
    });
    pushLog(`[虚夜宫领奖走人] 成功全额提取虚夜宫累积经验 +${pool.toLocaleString()} EXP！`);
  };

  // 2011 英灵殿多据点推进战术地图
  const handleStartValhalla = (
    stage: ValhallaStage,
    companions: EnemyTemplate[],
    hardMode: boolean
  ) => {
    const playerF = buildPlayerFighter(state, stats);
    const allyFighters = companions.map((c) => buildEnemyFighter(c, 'left'));
    setOpenWindow(null);
    setValhallaExpedition({
      stage,
      hardMode,
      clearedNodeIdx: 0,
      party: [playerF, ...allyFighters],
    });
    pushLog(
      `[英灵殿] 率领三人小队踏入【${stage.name}】关卡地图（共 ${stage.strongholds?.length ?? 1} 个据点），请点击绿色双剑据点推进！`
    );
  };

  const handleChallengeValhallaStronghold = (nodeIdx: number) => {
    if (!valhallaExpedition) return;
    const sh = valhallaExpedition.stage.strongholds?.[nodeIdx];
    if (!sh) return;
    const aliveParty = valhallaExpedition.party
      .filter((p) => p.hp > 0)
      .map((p) => ({ ...p, cooldowns: {}, status: { ...p.status } }));
    if (aliveParty.length === 0) return;

    const enemyFighters = sh.enemies.map((e) => {
      const scaled = valhallaExpedition.hardMode
        ? {
            ...e,
            hp: Math.round(e.hp * 1.32),
            minAtk: Math.round(e.minAtk * 1.25),
            maxAtk: Math.round(e.maxAtk * 1.25),
          }
        : e;
      return buildEnemyFighter(scaled, 'right');
    });

    setBattleCtx({
      id: `bat_vhnode_${nodeIdx}_${Date.now()}`,
      title: `${valhallaExpedition.stage.name} · ${sh.name}`,
      bgType: valhallaExpedition.stage.bg,
      leftTeam: aliveParty,
      rightTeam: enemyFighters,
      kind: 'valhalla_node',
      meta: {
        valhallaStage: valhallaExpedition.stage,
        valhallaNodeIdx: nodeIdx,
        hardMode: valhallaExpedition.hardMode,
      },
    });
  };

  const handlePromoteValhallaPartyMember = (memberIdx: number) => {
    setValhallaExpedition((prev) => {
      if (!prev || memberIdx <= 0 || memberIdx >= prev.party.length) return prev;
      const nextParty = [...prev.party];
      const [picked] = nextParty.splice(memberIdx, 1);
      nextParty.unshift(picked);
      return { ...prev, party: nextParty };
    });
    pushLog('[英灵殿编队] 队长已调整下一据点小队先锋出场顺序！');
  };

  // ================= 4 NEW 2011 TOWN SYSTEMS HANDLERS =================
  const handleStartTraining = (hours: number, enhanced: boolean) => {
    const stoneCost = hours * 100 * Math.max(1, Math.floor(state.level / 4));
    const baseExp = Math.round(hours * (320 + state.level * 145));
    if (enhanced) {
      if (state.coupons < 20) {
        sfx.playFail();
        pushLog('[训练大厅] 礼券不足 20，无法开启双倍强化训练！');
        return;
      }
      setState((prev) => ({
        ...prev,
        coupons: prev.coupons - 20,
        hallTraining: {
          startedAt: Date.now(),
          durationHours: hours,
          enhanced: true,
          expReward: baseExp * 2,
        },
      }));
      pushLog(`[训练大厅] 开启 ${hours} 小时★双倍强化修炼（预计收获 +${baseExp * 2} 经验）！`);
      return;
    }
    if (state.stones < stoneCost) {
      sfx.playFail();
      pushLog(`[训练大厅] 石子不足 ${stoneCost}！`);
      return;
    }
    setState((prev) => ({
      ...prev,
      stones: prev.stones - stoneCost,
      hallTraining: {
        startedAt: Date.now(),
        durationHours: hours,
        enhanced: false,
        expReward: baseExp,
      },
    }));
    pushLog(`[训练大厅] 开启 ${hours} 小时普通修炼（预计收获 +${baseExp} 经验）！`);
  };

  const handleFinishTrainingNow = () => {
    const sess = state.hallTraining;
    if (!sess) return;
    setState((prev) => {
      const lv = addExpAndLevelUp(prev, sess.expReward);
      return {
        ...prev,
        level: lv.nextLevel,
        exp: lv.nextExp,
        hallTraining: null,
      };
    });
    pushLog(`[训练完成] 大厅修炼圆满结束，获得经验 +${sess.expReward.toLocaleString()} EXP！`);
  };

  const handleCancelTraining = () => {
    setState((prev) => ({ ...prev, hallTraining: null }));
    pushLog('[训练大厅] 已放弃当前修炼。');
  };

  const handleBuyMarketItem = (
    item: InventoryItem,
    priceStones: number,
    priceGold: number
  ): boolean => {
    if (state.stones < priceStones || state.gold < priceGold) return false;
    setState((prev) => {
      const collected =
        item.kind === 'outfit' && !prev.collectedOutfitIds.includes(item.refId)
          ? [...prev.collectedOutfitIds, item.refId]
          : prev.collectedOutfitIds;
      return {
        ...prev,
        stones: prev.stones - priceStones,
        gold: prev.gold - priceGold,
        collectedOutfitIds: collected,
        inventory: addOrStackItem(prev.inventory, item),
      };
    });
    pushLog(`[交易市场] 购入【${item.name}】！`);
    return true;
  };

  const handleConsignItem = (
    itemUid: string,
    priceStones: number,
    priceGold: number
  ): boolean => {
    const target = state.inventory.find((i) => i.uid === itemUid);
    if (!target) return false;
    const singleCopy: InventoryItem = { ...target, uid: `csn_it_${Date.now()}`, count: 1 };
    setState((prev) => ({
      ...prev,
      inventory: consumeOneItem(prev.inventory, itemUid),
      consignedItems: [
        ...(prev.consignedItems ?? []),
        {
          id: `lst_${Date.now()}`,
          item: singleCopy,
          priceStones,
          priceGold,
          listedAt: Date.now(),
        },
      ],
    }));
    pushLog(`[交易市场] 已将【${target.name}】以 ${priceStones} 石子挂牌寄售！`);
    return true;
  };

  const handleCancelOrSettleConsign = (listingId: string, simulateSold: boolean) => {
    const entry = (state.consignedItems ?? []).find((c) => c.id === listingId);
    if (!entry) return;
    setState((prev) => ({
      ...prev,
      stones: simulateSold ? prev.stones + entry.priceStones : prev.stones,
      gold: simulateSold ? prev.gold + entry.priceGold : prev.gold,
      inventory: simulateSold ? prev.inventory : addOrStackItem(prev.inventory, entry.item),
      consignedItems: (prev.consignedItems ?? []).filter((c) => c.id !== listingId),
    }));
    if (simulateSold) {
      pushLog(`[市场收入] 寄售的【${entry.item.name}】成交，入账 +${entry.priceStones} 石子！`);
    }
  };

  const handleFightTournamentMatch = (
    enemy: EnemyTemplate,
    roundLabel: string,
    isFinal: boolean
  ) => {
    const playerF = buildPlayerFighter(state, stats);
    setBattleCtx({
      id: `bat_tourney_${Date.now()}`,
      title: `世界比武大会 · ${roundLabel}`,
      bgType: 'arena_dojo',
      leftTeam: [playerF],
      rightTeam: [buildEnemyFighter(enemy, 'right')],
      kind: 'tournament',
      meta: { enemy, tourneyRoundLabel: roundLabel, tourneyIsFinal: isFinal },
    });
  };

  const handleBetTournament = (costStones: number, won: boolean, fighterName: string) => {
    setState((prev) => ({
      ...prev,
      stones: won ? prev.stones + costStones : prev.stones - costStones,
    }));
    pushLog(
      won
        ? `[比武押注] 押中【${fighterName}】晋级，净赚 +${costStones} 石子！`
        : `[比武押注] 押注【${fighterName}】未中，损失 ${costStones} 石子。`
    );
  };

  const handleStartArena = (
    rivalId: string,
    rank: number,
    enemy: EnemyTemplate,
    medals: number,
    coupons: number
  ) => {
    const playerF = buildPlayerFighter(state, stats);
    setBattleCtx({
      id: `bat_arena_${rank}_${Date.now()}`,
      title: `竞技场 · 挑战 ${enemy.name}`,
      bgType: 'arena_dojo',
      leftTeam: [playerF],
      rightTeam: [buildEnemyFighter(enemy, 'right')],
      kind: 'arena',
      meta: { arenaRivalId: rivalId, arenaRank: rank, enemy, medals, coupons },
    });
  };

  const handleBattleComplete = useCallback(
    (winner: 'left' | 'right') => {
      setBattleCtx((curr) => {
        if (!curr || curr.result) return curr;

        if (winner === 'right') {
          let loseMsg =
            '战斗惜败！建议前往【合成屋】提升外套/灵宠、去【铸造屋】强化兵甲或调整【技能克制流派】后再战！';
          if (curr.kind === 'las_noches') {
            if (state.fauxBodies > 0) {
              loseMsg =
                '虚夜宫挑战失利！已自动消耗 1 具【义骸】保住全部累积经验池与当前层数，可调整技能后继续冲层！';
              setState((prev) => ({ ...prev, fauxBodies: Math.max(0, prev.fauxBodies - 1) }));
            } else {
              const halfExp = Math.floor((state.lasNochesPendingExp ?? 0) * 0.5);
              loseMsg = `虚夜宫挑战失利且无【义骸】替死！按原版规则本次闯关截止，累积经验减半结算 (+${halfExp} EXP)，已退回入口！`;
              setState((prev) => {
                const lv = addExpAndLevelUp(prev, halfExp);
                return {
                  ...prev,
                  level: lv.nextLevel,
                  exp: lv.nextExp,
                  lasNochesActiveFloor: 0,
                  lasNochesPendingExp: 0,
                };
              });
            }
          } else if (curr.kind === 'valhalla_node') {
            loseMsg = '英灵殿小队全员力竭！按原版离开规则已被传送回主城，请强化装备后再率队闯关！';
            setValhallaExpedition(null);
            setState((prev) => ({ ...prev, activeScene: villageToSceneId(prev.village) }));
          } else if (curr.kind === 'arena') {
            setState((prev) => ({ ...prev, arenaWinStreak: 0 }));
          }
          pushLog(`[战斗] ${loseMsg}`);
          return { ...curr, result: { winner, summary: loseMsg } };
        }

        // Compute deterministic rewards once outside setState updater!
        let summary = '';
        const lootItems: InventoryItem[] = [];

        if (curr.kind === 'wild' && curr.meta.enemy && curr.meta.zoneId) {
          const mult = curr.meta.bonusMult ?? 1;
          const zone = WORLD_ZONES.find((z) => z.id === curr.meta.zoneId) ?? WORLD_ZONES[0];
          const expGain = Math.round(curr.meta.enemy.expReward * mult);
          const stoneGain = Math.round(curr.meta.enemy.stoneReward * mult);
          const eqDrop = generateEquipment(
            state.level,
            rollZoneEquipQuality(
              zone.dropRarityWeights,
              (state.gm.enabled && state.gm.tripleDropRate) || mult > 1.5
            )
          );
          lootItems.push(eqDrop);
          if (Math.random() < 0.42) {
            const matPool = ['boss_permit', 'watermelon', 'red_chili', 'icha_page_3', 'anon_card', 'enhance_stone'];
            lootItems.push(
              createConsumableItem(matPool[Math.floor(Math.random() * matPool.length)], 1)
            );
          }
          summary = `讨伐大捷！经验 +${expGain}、石子 +${stoneGain}，战利品：【${eqDrop.name}】！`;

          setState((prev) => {
            const lv = addExpAndLevelUp(prev, expGain);
            let inv = prev.inventory;
            lootItems.forEach((li) => {
              inv = addOrStackItem(inv, li);
            });
            return {
              ...prev,
              level: lv.nextLevel,
              exp: lv.nextExp,
              stones: prev.stones + stoneGain,
              inventory: inv,
              questCounters: {
                ...prev.questCounters,
                monstersDefeated: prev.questCounters.monstersDefeated + 1,
              },
            };
          });
        } else if (curr.kind === 'las_noches' && curr.meta.floor && curr.meta.enemy) {
          const f = curr.meta.floor;
          const isBoss = f % 10 === 0;
          const expGain = curr.meta.enemy.expReward;
          const stoneGain = curr.meta.enemy.stoneReward + f * 45;
          const couponGain = isBoss ? 90 : 18;
          const goldGain = isBoss ? 35 : 5;
          if (isBoss) {
            lootItems.push(
              createConsumableItem(f >= 30 ? 'orange_outfit_box' : 'blue_outfit_box', 1)
            );
          } else {
            lootItems.push(generateEquipment(state.level, f >= 30 ? 'orange_3s' : 'blue_2s'));
          }
          const nextPool = (state.lasNochesPendingExp ?? 0) + expGain;
          summary = `突破虚夜宫第 ${f} 层！本层 +${expGain} 经验已滚入累积池（共 ${nextPool} EXP，可继续冲层或领奖走人）· 石子 +${stoneGain} · 金子 +${goldGain}！`;

          setState((prev) => {
            let inv = prev.inventory;
            lootItems.forEach((li) => {
              inv = addOrStackItem(inv, li);
            });
            return {
              ...prev,
              stones: prev.stones + stoneGain,
              coupons: prev.coupons + couponGain,
              gold: prev.gold + goldGain,
              lasNochesActiveFloor: f,
              lasNochesFloor: Math.max(prev.lasNochesFloor, f),
              lasNochesPendingExp: (prev.lasNochesPendingExp ?? 0) + expGain,
              inventory: inv,
            };
          });
        } else if (
          curr.kind === 'valhalla_node' &&
          curr.meta.valhallaStage &&
          typeof curr.meta.valhallaNodeIdx === 'number'
        ) {
          const st = curr.meta.valhallaStage;
          const nodeIdx = curr.meta.valhallaNodeIdx;
          const totalNodes = st.strongholds?.length ?? 1;
          const isFinalNode = nodeIdx + 1 >= totalNodes;
          const hard = Boolean(curr.meta.hardMode);

          if (!isFinalNode) {
            summary = `攻克【据点 ${nodeIdx + 1}/${totalNodes}】！小队全体存活成员已自动恢复 +20% 体力与 +50% 查克拉，请在关卡地图继续进攻下一据点！`;
            setValhallaExpedition((prev) => {
              if (!prev) return null;
              const recoveredParty = prev.party.map((pf) => {
                if (pf.hp <= 0) return pf;
                return {
                  ...pf,
                  hp: Math.min(pf.maxHp, pf.hp + Math.round(pf.maxHp * 0.2)),
                  chakra: Math.min(pf.maxChakra, pf.chakra + Math.round(pf.maxChakra * 0.5)),
                };
              });
              return {
                ...prev,
                clearedNodeIdx: nodeIdx + 1,
                party: recoveredParty,
              };
            });
          } else {
            const setPiece = generateEquipment(state.level, 'green_set', undefined, st.setId);
            lootItems.push(setPiece);
            if (hard) {
              lootItems.push(generateEquipment(state.level, 'gold_4s'));
            }
            const stoneGain = Math.round(st.stoneReward * (hard ? 1.6 : 1));
            const expGain = st.expReward ?? 3000;
            summary = `★ 英灵殿【${st.name}】全据点通关！获得 +${expGain} 经验、+${stoneGain} 石子与绿色套装【${setPiece.name}】！`;
            setValhallaExpedition(null);

            setState((prev) => {
              const lv = addExpAndLevelUp(prev, expGain);
              let inv = prev.inventory;
              lootItems.forEach((li) => {
                inv = addOrStackItem(inv, li);
              });
              return {
                ...prev,
                level: lv.nextLevel,
                exp: lv.nextExp,
                stones: prev.stones + stoneGain,
                coupons: prev.coupons + 55,
                valhallaDailyLeft: Math.max(0, (prev.valhallaDailyLeft ?? 3) - 1),
                inventory: inv,
                questCounters: {
                  ...prev.questCounters,
                  monstersDefeated: prev.questCounters.monstersDefeated + totalNodes * 2,
                },
              };
            });
          }
        } else if (curr.kind === 'tournament' && curr.meta.enemy) {
          const isFinal = Boolean(curr.meta.tourneyIsFinal);
          const expGain = curr.meta.enemy.expReward;
          const stoneGain = curr.meta.enemy.stoneReward;
          const goldBonus = isFinal ? 60 : 12;
          if (isFinal) {
            lootItems.push(createConsumableItem('orange_outfit_box', 1));
          }
          summary = isFinal
            ? `★ 荣登本届【世界比武大会·总冠军】！赢取 +${expGain} 经验、+${stoneGain} 石子、+${goldBonus} 金子与传说橙衣礼盒！`
            : `世界比武大会【${curr.meta.tourneyRoundLabel}】晋级！获得 +${expGain} 经验、+${stoneGain} 石子、+${goldBonus} 金子！`;

          setState((prev) => {
            const lv = addExpAndLevelUp(prev, expGain);
            let inv = prev.inventory;
            lootItems.forEach((li) => {
              inv = addOrStackItem(inv, li);
            });
            return {
              ...prev,
              level: lv.nextLevel,
              exp: lv.nextExp,
              stones: prev.stones + stoneGain,
              gold: prev.gold + goldBonus,
              medals: prev.medals + (isFinal ? 50 : 20),
              tournamentWins: isFinal ? (prev.tournamentWins ?? 0) + 1 : prev.tournamentWins,
              inventory: inv,
            };
          });
        } else if (curr.kind === 'arena' && curr.meta.arenaRank) {
          const newRank = Math.min(state.arenaRank, curr.meta.arenaRank);
          const streak = state.arenaWinStreak + 1;
          const medals = (curr.meta.medals ?? 15) + Math.min(20, streak * 3);
          const coupons = curr.meta.coupons ?? 40;
          const rivalId = curr.meta.arenaRivalId;
          summary = `竞技场获胜（${streak}连胜）！已盖章【已击败】，晋升排名 #${newRank}，赢取 +${medals} 奖牌、+30 军阶积分！`;

          setState((prev) => ({
            ...prev,
            arenaRank: Math.min(prev.arenaRank, curr.meta.arenaRank!),
            arenaPoints: prev.arenaPoints + 30,
            arenaWinStreak: prev.arenaWinStreak + 1,
            arenaDefeatedIds:
              rivalId && !prev.arenaDefeatedIds.includes(rivalId)
                ? [...prev.arenaDefeatedIds, rivalId]
                : prev.arenaDefeatedIds,
            medals: prev.medals + medals,
            coupons: prev.coupons + coupons,
            questCounters: {
              ...prev.questCounters,
              arenaWins: prev.questCounters.arenaWins + 1,
            },
          }));
        }

        pushLog(`[战报] ${summary}`);
        return { ...curr, result: { winner, summary, lootItems } };
      });
    },
    [
      pushLog,
      state.arenaRank,
      state.arenaWinStreak,
      state.fauxBodies,
      state.gm.enabled,
      state.gm.tripleDropRate,
      state.lasNochesPendingExp,
      state.level,
    ]
  );

  // Chat submit handler
  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    sfx.playClick();
    pushLog(`[当前] ${state.playerName}：${txt}`);
    setChatInput('');
  };

  // Filtered quests for Zone 7 Task Navigation
  const visibleTrackerQuests = useMemo(() => {
    const unClaimed = PN1_QUESTS.filter((q) => !state.claimedQuestIds.includes(q.id));
    if (questNavTab === 'daily') return unClaimed.filter((q) => q.category === 'daily');
    if (questNavTab === 'active') return unClaimed.slice(0, 4);
    return unClaimed;
  }, [state.claimedQuestIds, questNavTab]);

  const hasClaimableQuest = useMemo(
    () =>
      PN1_QUESTS.some((q) => {
        if (state.claimedQuestIds.includes(q.id)) return false;
        const p = q.getProgress(state);
        return p.current >= p.target;
      }),
    [state]
  );

  const filteredLogs = useMemo(() => {
    if (chatChannel === 'sys') return worldLog.filter((l) => l.startsWith('[系统]') || l.startsWith('[任务') || l.startsWith('[商店'));
    if (chatChannel === 'battle') return worldLog.filter((l) => l.startsWith('[战报]') || l.startsWith('[战斗]') || l.startsWith('[竞技'));
    if (chatChannel === 'synth') return worldLog.filter((l) => l.startsWith('[合成]') || l.startsWith('[铸造') || l.startsWith('[鉴定'));
    return worldLog;
  }, [worldLog, chatChannel]);

  const expNeeded = expForNextLevel(state.level);
  const expPct = Math.min(100, Math.round((state.exp / expNeeded) * 100));
  const vpPct = Math.min(100, Math.round((state.staminaPts / state.maxStaminaPts) * 100));

  const isBagSuiteWindow =
    openWindow === 'bag' ||
    openWindow === 'character' ||
    openWindow === 'wardrobe' ||
    openWindow === 'forge' ||
    openWindow === 'shop' ||
    openWindow === 'pets' ||
    openWindow === 'codex';

  const isAdventureWindow =
    openWindow === 'world_map' ||
    openWindow === 'explore' ||
    openWindow === 'las_noches' ||
    openWindow === 'valhalla' ||
    openWindow === 'arena' ||
    openWindow === 'jars' ||
    openWindow === 'slaves';

  const isTownSystemWindow =
    openWindow === 'training' ||
    openWindow === 'market' ||
    openWindow === 'tournament' ||
    openWindow === 'rankings';

  const activeScene: ActiveSceneId =
    state.activeScene ?? villageToSceneId(state.village);

  const isTownOrVillageScene =
    activeScene === 'angel_city' ||
    activeScene === 'fire_village' ||
    activeScene === 'wind_village' ||
    activeScene === 'water_village' ||
    activeScene === 'lightning_village' ||
    activeScene === 'earth_village';

  const bossPermitCount = state.inventory
    .filter((it) => it.kind === 'consumable' && it.refId === 'boss_permit')
    .reduce((acc, it) => acc + it.count, 0);

  const activeQuestDetail =
    PN1_QUESTS.find((q) => q.id === selectedQuestId) ?? PN1_QUESTS[0];

  return (
    <div className="pn1-client-root">
      <div className="pn1-flash-stage">
        {/* ================= LIVE MULTI-SCENE STAGE (2大主城 + 5大忍村 + 野外实景 + 虚夜宫外圈 + 英灵神殿) ================= */}
        <TownStreetScene
          activeScene={activeScene}
          currentZoneId={state.currentZoneId}
          playerName={state.playerName}
          village={state.village}
          level={state.level}
          arenaShortStamp={rankMeta.shortStamp}
          outfitId={outfitDef.id}
          outfitName={outfitDef.name}
          outfitPlus={equippedOutfitItem?.plusLevel ?? 0}
          petId={petDef?.id}
          petPlus={equippedPetItem?.plusLevel ?? 0}
          lasNochesFloor={state.lasNochesFloor}
          lasNochesActiveFloor={state.lasNochesActiveFloor ?? 0}
          lasNochesPendingExp={state.lasNochesPendingExp ?? 0}
          fauxBodies={state.fauxBodies}
          valhallaDailyLeft={state.valhallaDailyLeft ?? 3}
          bossPermitCount={bossPermitCount}
          hasClaimableQuest={hasClaimableQuest}
          onChangeScene={handleChangeScene}
          onOpenWindow={(w) => openOrSwitchWindow(w)}
          onSelectValhallaStage={(stgId) => {
            setSelectedValhallaStageId(stgId);
            openOrSwitchWindow('valhalla');
          }}
          onStartWildBattle={handleStartWildBattle}
          onOpenBatchAttackModal={(en, zId) =>
            setBatchWildTarget({ enemy: en, zoneId: zId })
          }
          onStartLasNochesDuel={handleStartLasNoches}
          onEatRamenAndShop={(act) => {
            if (act === 'ramen') {
              setState((prev) => ({
                ...prev,
                staminaPts: Math.max(prev.staminaPts, prev.maxStaminaPts),
              }));
              pushLog('[一乐拉面] 纲手请客享用特大碗豚骨拉面，行动力恢复至 100！');
            } else {
              openOrSwitchWindow('shop');
            }
          }}
        />

        {/* ================= ZONES 1 & 2: FULL-WIDTH TOP METALLIC BAR (01_操作界面说明_jpg.jpg) ================= */}
        <header className="pn1-topbar-strip">
          {/* Zone 1: Currencies + Gift/VIP micro buttons */}
          <div className="pn1-topbar-left">
            <div className="pn1-top-curr-box" title="石子：强化、合成与商店主货币">
              <CurrencyIcon kind="stones" size={15} />
              <span className="pn1-curr-num">{state.stones.toLocaleString()}</span>
            </div>
            <div className="pn1-top-curr-box" title="金子：砸神秘彩罐与购买义骸">
              <CurrencyIcon kind="gold" size={15} />
              <span className="pn1-curr-num gold">{state.gold.toLocaleString()}</span>
            </div>
            <div className="pn1-top-curr-box" title="礼券：神秘商店与附魔">
              <CurrencyIcon kind="coupons" size={15} />
              <span className="pn1-curr-num">{state.coupons.toLocaleString()}</span>
            </div>
            <div className="pn1-top-curr-box" title="竞技场奖牌：砸小学生/初中生/高中生彩罐">
              <CurrencyIcon kind="medals" size={15} />
              <span className="pn1-curr-num">{state.medals.toLocaleString()}</span>
            </div>

            <button
              type="button"
              className="pn1-top-orange-btn"
              onClick={() => {
                sfx.playSuccessFanfare();
                setState((p) => ({
                  ...p,
                  stones: p.stones + 1500,
                  medals: p.medals + 20,
                  staminaPts: Math.max(p.staminaPts, p.maxStaminaPts),
                }));
                pushLog('[新手礼包] 领取单机补给礼包：+1500石子、+20奖牌、行动力补满！');
              }}
            >
              礼包
            </button>
            <button
              type="button"
              className="pn1-top-orange-btn"
              onClick={() => openOrSwitchWindow('jars')}
            >
              彩罐
            </button>
            <button
              type="button"
              className="pn1-top-vip-btn"
              onClick={() => setModalOpen('gm')}
              title="单机VIP与GM控制台"
            >
              VIP
            </button>
          </div>

          {/* Zone 2: Operations & System Links */}
          <div className="pn1-topbar-right">
            <button
              type="button"
              className="pn1-top-util-btn"
              onClick={() =>
                setState((p) => ({ ...p, soundEnabled: !p.soundEnabled }))
              }
            >
              音效:{state.soundEnabled ? '开' : '关'}
            </button>
            <button
              type="button"
              className="pn1-top-util-btn"
              onClick={() => openOrSwitchWindow('rankings')}
            >
              排行榜
            </button>
            <button
              type="button"
              className="pn1-top-util-btn"
              onClick={() => openOrSwitchWindow('codex')}
            >
              72变图鉴
            </button>
            <button
              id="btn-open-save-modal"
              type="button"
              className="pn1-top-util-btn"
              onClick={() => {
                sfx.playClick();
                setModalOpen('save');
              }}
            >
              存档#{state.slotIndex}
            </button>
            <button
              type="button"
              className="pn1-top-util-btn"
              onClick={() => {
                sfx.playClick();
                setModalOpen('assets');
              }}
            >
              帮助
            </button>
            <button
              id="btn-open-gm-modal"
              type="button"
              className={`pn1-top-util-btn ${state.gm.enabled ? 'gm-active' : ''}`}
              onClick={() => {
                sfx.playClick();
                setModalOpen('gm');
              }}
            >
              设置/GM
            </button>
          </div>
        </header>

        {/* ================= ZONE 3: TOP-LEFT SLANTED CHARACTER HUD (01_操作界面说明_jpg.jpg #3) ================= */}
        <div className="pn1-zone3-charhud">
          <button
            id="hud-portrait-btn"
            type="button"
            className="pn1-z3-portrait-sq"
            onClick={() => {
              sfx.playClick();
              openOrSwitchWindow('character');
            }}
            title="点击打开角色属性与背包"
          >
            <ChibiAvatar outfitId={outfitDef.id} size={58} mode="portrait" showAura={false} />
            {petDef && (
              <span className="pn1-z3-pet-mini" title={`出战灵宠：${petDef.name}`}>
                <PetAvatar petId={petDef.id} size={24} />
              </span>
            )}
          </button>

          <div className="pn1-z3-bars-wing">
            <div className="pn1-z3-name-plate">
              <strong>{state.playerName}</strong>
              <span className="pn1-z3-rank">{rankMeta.shortStamp}</span>
            </div>

            <div className="pn1-z3-slant-row">
              <em className="pn1-z3-lbl">HP</em>
              <div className="pn1-z3-slant-track">
                <div className="pn1-z3-slant-fill hp" style={{ width: '100%' }} />
                <span>{stats.hp}/{stats.hp}</span>
              </div>
            </div>

            <div className="pn1-z3-slant-row">
              <em className="pn1-z3-lbl">CK</em>
              <div className="pn1-z3-slant-track">
                <div className="pn1-z3-slant-fill ck" style={{ width: '100%' }} />
                <span>{stats.chakra}/{stats.chakra}</span>
              </div>
            </div>

            <div className="pn1-z3-slant-row">
              <em className="pn1-z3-lbl">VP</em>
              <div className="pn1-z3-slant-track">
                <div className="pn1-z3-slant-fill vp" style={{ width: `${vpPct}%` }} />
                <span>{state.staminaPts}/{state.maxStaminaPts}</span>
              </div>
              <button
                id="btn-quick-refill-vp"
                type="button"
                className="pn1-z3-plus-sq"
                title="免费补满行动力(VP)"
                onClick={() => {
                  sfx.playSuccessFanfare();
                  setState((prev) => ({
                    ...prev,
                    staminaPts: Math.max(prev.staminaPts, prev.maxStaminaPts),
                  }));
                  pushLog('[快速补充] 行动力已恢复至 100！');
                }}
              >
                +
              </button>
            </div>

            <div className="pn1-z3-lv-under">
              <span>Lv. {state.level}</span>
              <small>{state.village} · 战力 {stats.combatPower}</small>
            </div>
          </div>
        </div>

        {/* ================= ZONE 5: TOP-RIGHT MAP INFO BOX (01_操作界面说明_jpg.jpg #5) ================= */}
        <div className="pn1-zone5-mapbox">
          <div className="pn1-z5-icons-col">
            <button
              type="button"
              className="pn1-z5-mail-btn"
              title="查看任务书信"
              onClick={() => openOrSwitchWindow('quests')}
            >
              ✉
            </button>
          </div>
          <div className="pn1-z5-main-col">
            <div className="pn1-z5-title-plate">
              {getSceneDisplayTitle(activeScene, state.village, state.currentZoneId)}
            </div>
            <div className="pn1-z5-btn-pair">
              <button
                id="hud-btn-explore"
                type="button"
                className="pn1-bronze-btn xs"
                onClick={() => {
                  sfx.playClick();
                  if (isTownOrVillageScene) {
                    setOpenWindow(null);
                    handleChangeScene('field_zone', state.currentZoneId);
                  } else {
                    setOpenWindow(null);
                    handleChangeScene(villageToSceneId(state.village));
                  }
                }}
              >
                {isTownOrVillageScene ? '出村' : '回城'}
              </button>
              <button
                id="hud-btn-worldmap"
                type="button"
                className="pn1-bronze-btn xs"
                onClick={() => {
                  sfx.playClick();
                  openOrSwitchWindow('world_map');
                }}
              >
                世界地图
              </button>
            </div>
          </div>
        </div>

        {/* ================= ZONE 6: RIGHT-SIDE QUICK NAVIGATION (01_操作界面说明_jpg.jpg #6 快速导航) ================= */}
        <aside className="pn1-zone6-quicknav">
          <div
            className="pn1-sidebox-head"
            onClick={() => setQuickNavCollapsed((v) => !v)}
          >
            <span>快速导航</span>
            <em className="pn1-collapse-sq">{quickNavCollapsed ? '+' : '-'}</em>
          </div>
          {!quickNavCollapsed && (
            <div className="pn1-z6-btn-stack">
              <button
                id="qnav-demon-city"
                type="button"
                className="pn1-z6-nav-btn"
                onClick={() => {
                  sfx.playClick();
                  setOpenWindow(null);
                  handleChangeScene('demon_city');
                }}
              >
                恶魔城(副本)
              </button>
              {(
                [
                  ['las_noches', `虚夜宫(${state.lasNochesFloor}层)`],
                  ['valhalla', '挑战英灵殿'],
                  ['explore', '野外探索牌'],
                  ['arena', '竞技场'],
                  ['tournament', '世界比武'],
                  ['market', '交易市场'],
                  ['training', '训练大厅'],
                  ['slaves', '奴隶小屋'],
                  ['rankings', '排行榜'],
                ] as [GameWindowId, string][]
              ).map(([wId, label]) => (
                <button
                  key={wId}
                  id={`qnav-${wId}`}
                  type="button"
                  className="pn1-z6-nav-btn"
                  onClick={() => {
                    sfx.playClick();
                    openOrSwitchWindow(wId);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* ================= ZONE 7: LOWER-RIGHT TASK TRACKER (01_操作界面说明_jpg.jpg #7 任务导航) ================= */}
        <aside className="pn1-zone7-tasknav">
          <div
            className="pn1-sidebox-head"
            onClick={() => setQuestNavCollapsed((v) => !v)}
          >
            <span>任务导航</span>
            <em className="pn1-collapse-sq">{questNavCollapsed ? '+' : '-'}</em>
          </div>
          {!questNavCollapsed && (
            <>
              <div className="pn1-z7-tabs">
                {(
                  [
                    ['active', '已接任务'],
                    ['daily', '每日活动'],
                    ['all', '全部列表'],
                  ] as const
                ).map(([tid, lb]) => (
                  <button
                    key={tid}
                    type="button"
                    className={`pn1-z7-tab ${questNavTab === tid ? 'active' : ''}`}
                    onClick={() => setQuestNavTab(tid)}
                  >
                    {lb}
                  </button>
                ))}
              </div>
              <div className="pn1-z7-list">
                {visibleTrackerQuests.map((q) => {
                  const prog = q.getProgress(state);
                  const ready = prog.current >= prog.target;
                  return (
                    <div key={q.id} className={`pn1-z7-card ${ready ? 'ready' : ''}`}>
                      <div className="pn1-z7-card-main">
                        <div className="pn1-z7-card-title">
                          <span className="pn1-orange-bang">!</span>
                          <strong>{q.title}</strong>
                          <small>
                            ({Math.min(prog.current, prog.target)}/{prog.target})
                          </small>
                        </div>
                        <p>{q.desc}</p>
                      </div>
                      <button
                        type="button"
                        className={`pn1-bronze-btn xs ${ready ? 'glow' : ''}`}
                        onClick={() => handleQuestClick(q)}
                      >
                        {ready ? '领奖' : '前往'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </aside>

        {/* ================= ZONE 4: BOTTOM-LEFT CHAT & LOG PANEL (01_操作界面说明_jpg.jpg #4) ================= */}
        <section className={`pn1-zone4-chat ${chatCollapsed ? 'collapsed' : ''}`}>
          <div className="pn1-z4-tabs">
            {(
              [
                ['all', '全部'],
                ['sys', '系统'],
                ['battle', '战斗'],
                ['synth', '合成'],
              ] as const
            ).map(([cid, lb]) => (
              <button
                key={cid}
                type="button"
                className={`pn1-z4-tab ${chatChannel === cid ? 'active' : ''}`}
                onClick={() => {
                  setChatChannel(cid);
                  setChatCollapsed(false);
                }}
              >
                {lb}
              </button>
            ))}
            <button
              type="button"
              className="pn1-z4-collapse"
              onClick={() => setChatCollapsed((v) => !v)}
            >
              {chatCollapsed ? '+' : '-'}
            </button>
          </div>

          {!chatCollapsed && (
            <div className="pn1-z4-messages">
              {filteredLogs.slice(-4).map((msg, idx) => (
                <div key={idx} className="pn1-z4-line">
                  {msg}
                </div>
              ))}
            </div>
          )}

          <form className="pn1-z4-input-row" onSubmit={handleSendChat}>
            <span className="pn1-z4-chan-tag">当前</span>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="输入忍者喊话..."
            />
            <button type="submit" className="pn1-bronze-btn xs">
              发送
            </button>
          </form>
        </section>

        {/* ================= ZONES 8 & 9: BOTTOM EXP BAR + ALERT ICONS + 8 FUNCTION BUTTONS ================= */}
        <div className="pn1-bottom-hud-bar">
          {/* Zone 8: Alert Badges + EXP Green Bar */}
          <div className="pn1-zone8-exp-wrap">
            <div className="pn1-z8-alerts">
              <button
                type="button"
                className={`pn1-z8-alert-sq ${hasClaimableQuest ? 'pulse' : ''}`}
                title="可领奖/进行中任务"
                onClick={() => openOrSwitchWindow('quests')}
              >
                !
              </button>
              <button
                type="button"
                className="pn1-z8-alert-sq"
                title="忍术技能配置"
                onClick={() => openOrSwitchWindow('skills')}
              >
                技
              </button>
              <button
                type="button"
                className="pn1-z8-alert-sq"
                title="抽奖砸罐子"
                onClick={() => openOrSwitchWindow('jars')}
              >
                罐
              </button>
            </div>
            <div className="pn1-z8-exp-bar" title={`等级经验：${state.exp} / ${expNeeded}`}>
              <span className="pn1-z8-exp-lbl">EXP</span>
              <div className="pn1-z8-exp-track">
                <div className="pn1-z8-exp-fill" style={{ width: `${expPct}%` }} />
                <em>
                  {state.exp} / {expNeeded} ({expPct}%)
                </em>
              </div>
            </div>
          </div>

          {/* Zone 9: 8 Classic Golden-Tan Beveled Function Buttons (01_操作界面说明_jpg.jpg #9) */}
          <nav className="pn1-zone9-buttons" aria-label="底部功能区">
            {(
              [
                ['bag', '背包'],
                ['character', '角色'],
                ['skills', '技能'],
                ['quests', '任务'],
                ['pets', '宠物'],
                ['synthesis', '合成'],
                ['forge', '铸造'],
                ['shop', '商城'],
              ] as [GameWindowId, string][]
            ).map(([winId, label]) => (
              <button
                key={winId}
                id={`dock-btn-${winId}`}
                type="button"
                className={`pn1-z9-btn ${openWindow === winId ? 'active' : ''}`}
                onClick={() => {
                  sfx.playClick();
                  openOrSwitchWindow(openWindow === winId ? null : winId);
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        {/* ================= NON-MODAL DRAGGABLE 2011 PN1 DESKTOP WINDOWS ================= */}
        {openWindow && !battleCtx && (
          <div
            className="pn1-desktop-float-layer"
            style={{
              transform: `translate(${winOffset.x}px, ${winOffset.y}px)`,
            }}
            onMouseDown={handleDesktopMouseDown}
          >
            {isBagSuiteWindow && (
              <CharacterAndForgePanel
                mode={openWindow as BagSuiteMode}
                state={state}
                stats={stats}
                onClose={() => setOpenWindow(null)}
                onSwitchMode={(next) => setOpenWindow(next)}
                onEquipItem={handleEquipItem}
                onUnequipSlot={handleUnequipSlot}
                onUnequipPet={handleUnequipPet}
                onUseConsumable={handleUseConsumable}
                onSellItem={handleSellItem}
                onBulkSellLowGear={handleBulkSellLowGear}
                onAppraiseItem={handleAppraiseItem}
                onAppraiseAll={handleAppraiseAll}
                onStoreInWardrobe={handleStoreInWardrobe}
                onRetrieveFromWardrobe={handleRetrieveFromWardrobe}
                onOpenQuickSynthesis={() => setOpenWindow('synthesis')}
                onEnhanceEquip={handleEnhanceEquip}
                onToggleAffixLock={handleToggleAffixLock}
                onRecastEquip={handleRecastEquip}
                onEnchantEquip={handleEnchantEquip}
                onDrillSocket={handleDrillSocket}
                onInlayGem={handleInlayGem}
                onRemoveGem={handleRemoveGem}
                onFeedPetMeal={handleFeedPetMeal}
                onBuyShopItem={handleBuyShopItem}
              />
            )}

            {openWindow === 'skills' && (
              <SkillsPanel
                state={state}
                onClose={() => setOpenWindow(null)}
                onToggleSkill={handleToggleSkill}
                onUnequipAllSkills={handleUnequipAllSkills}
                onApplyPreset={handleApplyPreset}
                onUpgradeMastery={handleUpgradeMastery}
              />
            )}

            {openWindow === 'synthesis' && (
              <SynthesisHut
                state={state}
                onClose={() => setOpenWindow(null)}
                onExecuteSynthesis={handleExecuteSynthesis}
              />
            )}

            {isAdventureWindow && (
              <AdventureAndDungeons
                state={state}
                mode={openWindow as AdventureMode}
                initialValhallaStageId={selectedValhallaStageId}
                onSwitchMode={(next) => setOpenWindow(next)}
                onOpenExternalWindow={(w) => setOpenWindow(w)}
                onTravelToScene={handleChangeScene}
                onClose={() => setOpenWindow(null)}
                onSelectZone={(zId) =>
                  setState((p) => ({ ...p, currentZoneId: zId }))
                }
                onToggleAfk={() => {
                  if (state.afkStartedAt) {
                    const res = settleAfkRewards(state, state.afkStartedAt);
                    setState(res.updatedState);
                    pushLog(
                      `[连续攻击结算] 修行 ${res.seconds} 秒：+${res.expGained}经验、+${res.stonesGained}石子、+${res.itemsCount}件装备！`
                    );
                  } else {
                    setState((p) => ({ ...p, afkStartedAt: Date.now() }));
                    pushLog('[连续攻击] 已开启野外自动连续攻击修炼！');
                  }
                }}
                onStartWildBattle={handleStartWildBattle}
                onRollExploreCards={handleRollExploreCards}
                onClaimExploreCard={handleClaimExploreCard}
                onPeekExploreCard={handlePeekExploreCard}
                onEnterLasNochesAtFloor={handleEnterLasNochesAtFloor}
                onStartLasNoches={handleStartLasNoches}
                onAutoClimbLasNoches={handleAutoClimbLasNoches}
                onClaimLasNochesExp={handleClaimLasNochesExp}
                onBuyFauxBody={handleBuyFauxBody}
                onStartValhalla={handleStartValhalla}
                onStartArena={handleStartArena}
                onResetArenaBoard={() => {
                  setState((p) => ({ ...p, arenaDefeatedIds: [] }));
                  pushLog('[竞技场] 已刷新全部三排竞技场对手！');
                }}
                onSmashJar={handleSmashJar}
                onCaptureRivalServant={handleCaptureRivalServant}
                onInteractServant={handleInteractServant}
              />
            )}

            {isTownSystemWindow && (
              <TownSystemsModal
                state={state}
                mode={openWindow as TownSystemWindowMode}
                onClose={() => setOpenWindow(null)}
                onStartTraining={handleStartTraining}
                onFinishTrainingNow={handleFinishTrainingNow}
                onCancelTraining={handleCancelTraining}
                onBuyMarketItem={handleBuyMarketItem}
                onConsignItem={handleConsignItem}
                onCancelOrSettleConsign={handleCancelOrSettleConsign}
                onFightTournamentMatch={handleFightTournamentMatch}
                onBetTournament={handleBetTournament}
              />
            )}

            {/* 1:1 Replica of 2011 任务界面 (d06_img26.jpg) */}
            {openWindow === 'quests' && (
              <div className="pn1-win-frame pn1-quest-1to1-win">
                <div className="pn1-win-titlebar">
                  <div className="pn1-win-gold-tab">任务界面</div>
                  <button
                    type="button"
                    className="pn1-win-close-x"
                    onClick={() => setOpenWindow(null)}
                  >
                    X
                  </button>
                </div>

                <div className="pn1-quest-2col-body">
                  <div className="pn1-win-cream-body pn1-quest-tree">
                    <div className="pn1-qtree-cat">[-] 主线任务</div>
                    {PN1_QUESTS.filter((q) => q.category === 'main').map((q) => {
                      const claimed = state.claimedQuestIds.includes(q.id);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          className={`pn1-qtree-item ${selectedQuestId === q.id ? 'active' : ''}`}
                          onClick={() => setSelectedQuestId(q.id)}
                        >
                          {q.title} | {claimed ? '已完成' : '已接受'}
                        </button>
                      );
                    })}

                    <div className="pn1-qtree-cat" style={{ marginTop: 8 }}>
                      [-] 每日活动
                    </div>
                    {PN1_QUESTS.filter((q) => q.category === 'daily').map((q) => {
                      const claimed = state.claimedQuestIds.includes(q.id);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          className={`pn1-qtree-item ${selectedQuestId === q.id ? 'active' : ''}`}
                          onClick={() => setSelectedQuestId(q.id)}
                        >
                          {q.title} | {claimed ? '已完成' : '进行中'}
                        </button>
                      );
                    })}
                  </div>

                  {(() => {
                    const q = activeQuestDetail;
                    const prog = q.getProgress(state);
                    const claimed = state.claimedQuestIds.includes(q.id);
                    const ready = !claimed && prog.current >= prog.target;
                    return (
                      <div className="pn1-win-cream-body pn1-quest-detail-pane">
                        <div className="pn1-qdetail-header">
                          📜 {q.title} {claimed ? '（已领奖）' : ready ? '（可领奖！）' : '（未完成）'}
                        </div>
                        <p className="pn1-qdetail-desc">{q.desc}</p>

                        <div className="pn1-qdetail-header">
                          <span className="pn1-orange-bang">!</span> 进行情况
                        </div>
                        <div className="pn1-qdetail-prog-row">
                          <span>
                            当前进度：({Math.min(prog.current, prog.target)} / {prog.target})
                          </span>
                          <button
                            type="button"
                            className="pn1-bronze-btn sm"
                            disabled={claimed}
                            onClick={() => handleQuestClick(q)}
                          >
                            {claimed ? '已完成' : ready ? '立即领奖' : '传送前往'}
                          </button>
                        </div>

                        <div className="pn1-qdetail-header">
                          <span className="pn1-orange-bang">!</span> 任务奖励
                        </div>
                        <div className="pn1-qdetail-rewards">
                          <span className="pn1-olive-val">经验 +{q.rewards.exp}</span>
                          <span className="pn1-olive-val">石子 +{q.rewards.stones}</span>
                          {q.rewards.medals && (
                            <span className="pn1-olive-val">奖牌 +{q.rewards.medals}</span>
                          )}
                          {q.rewards.gold && (
                            <span className="pn1-olive-val">金子 +{q.rewards.gold}</span>
                          )}
                          {q.rewards.itemRefId && (
                            <span className="pn1-olive-val">
                              {CONSUMABLE_MAP[q.rewards.itemRefId]?.name} ×{q.rewards.itemCount ?? 1}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= VALHALLA MULTI-STRONGHOLD TACTICAL EXPEDITION BOARD (1:1 xt_img09.jpg) ================= */}
        {valhallaExpedition && !battleCtx && (
          <ValhallaTacticalExpeditionModal
            expedition={valhallaExpedition}
            onChallengeStronghold={handleChallengeValhallaStronghold}
            onPromotePartyMember={handlePromoteValhallaPartyMember}
            onAbortExpedition={() => {
              setValhallaExpedition(null);
              pushLog('[英灵殿] 小队已撤离当前英灵关卡地图。');
            }}
          />
        )}

        {/* ================= FIELD BATCH WILD ATTACK MODAL (1:1 xt_img11.jpg 连续攻击) ================= */}
        {batchWildTarget && !battleCtx && (
          <BatchWildAttackModal
            enemy={batchWildTarget.enemy}
            zoneId={batchWildTarget.zoneId}
            staminaPts={state.staminaPts}
            stones={state.stones}
            onConfirmBatch={handleConfirmBatchWildAttack}
            onClose={() => setBatchWildTarget(null)}
          />
        )}

        {/* ================= FULL-BLEED BATTLE STAGE OVERLAY (xt_img07.jpg) ================= */}
        {battleCtx && (
          <div className="pn1-battle-overlay">
            <div className="pn1-battle-modal">
              <BattleStage
                key={battleCtx.id}
                title={battleCtx.title}
                bgType={battleCtx.bgType}
                leftTeam={battleCtx.leftTeam}
                rightTeam={battleCtx.rightTeam}
                initialSpeed={state.battleSpeed}
                onSpeedChange={(spd) => setState((p) => ({ ...p, battleSpeed: spd }))}
                onComplete={handleBattleComplete}
              />

              {battleCtx.result && (
                <div
                  className={`pn1-battle-result-bar ${
                    battleCtx.result.winner === 'left' ? 'win' : 'lose'
                  }`}
                >
                  <div className="pn1-br-left">
                    <span className="pn1-br-stamp">
                      {battleCtx.result.winner === 'left' ? '胜' : '败'}
                    </span>
                    <div>
                      <strong>{battleCtx.result.summary}</strong>
                      {battleCtx.result.lootItems && battleCtx.result.lootItems.length > 0 && (
                        <div className="pn1-br-loots">
                          {battleCtx.result.lootItems.map((it) => (
                            <span key={it.uid} className="pn1-br-loot-chip">
                              {renderInventoryThumb(it, 28)} {it.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pn1-br-actions">
                    {battleCtx.kind === 'las_noches' &&
                      battleCtx.result.winner === 'left' &&
                      (battleCtx.meta.floor ?? 0) < 150 && (
                        <button
                          type="button"
                          className="pn1-bronze-btn"
                          onClick={() => handleStartLasNoches((battleCtx.meta.floor ?? 0) + 1)}
                        >
                          继续挑战第 {(battleCtx.meta.floor ?? 0) + 1} 层
                        </button>
                      )}
                    {battleCtx.kind === 'wild' && battleCtx.meta.enemy && battleCtx.meta.zoneId && (
                      <button
                        type="button"
                        className="pn1-bronze-btn"
                        onClick={() =>
                          handleStartWildBattle(
                            battleCtx.meta.enemy!,
                            battleCtx.meta.zoneId!,
                            1
                          )
                        }
                      >
                        再次讨伐 (-3VP)
                      </button>
                    )}
                    <button
                      id="btn-close-battle"
                      type="button"
                      className="pn1-red-battle-btn"
                      onClick={() => setBattleCtx(null)}
                    >
                      结束战斗返回
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Save / GM / Custom Sprite Guide Modal */}
      {modalOpen && (
        <SaveAndGMModal
          state={state}
          initialTab={modalOpen}
          onClose={() => setModalOpen(null)}
          onSwitchSlot={(slot) => {
            const loaded = loadGameFromLocal(slot);
            setState(loaded);
          }}
          onResetSlot={(playerName: string, village: VillageId) => {
            const fresh = createInitialGameState(state.slotIndex, playerName, village);
            setState(fresh);
          }}
          onImportState={(imported) => {
            setState({ ...imported, slotIndex: state.slotIndex });
          }}
          onUpdateGM={(gm) => setState((p) => ({ ...p, gm }))}
          onGMGrantCurrency={() =>
            setState((p) => ({
              ...p,
              stones: p.stones + 50000,
              coupons: p.coupons + 2000,
              gold: p.gold + 1000,
              medals: p.medals + 300,
            }))
          }
          onGMFullStamina={() =>
            setState((p) => ({ ...p, staminaPts: Math.max(200, p.staminaPts + 200) }))
          }
          onGMLevelUp={(delta) =>
            setState((p) => ({ ...p, level: Math.min(100, p.level + delta) }))
          }
          onGMGiveOutfit={(outfitId, plus) =>
            setState((p) => {
              const out = createOutfitItem(outfitId, plus);
              const collected = p.collectedOutfitIds.includes(outfitId)
                ? p.collectedOutfitIds
                : [...p.collectedOutfitIds, outfitId];
              return {
                ...p,
                collectedOutfitIds: collected,
                inventory: [out, ...p.inventory],
              };
            })
          }
          onGMGivePet={(petId) =>
            setState((p) => ({
              ...p,
              inventory: [createPetItem(petId, 0), ...p.inventory],
            }))
          }
          onGMGiveGoldGearSet={() =>
            setState((p) => {
              const gears = ACTIVE_EQUIP_SLOTS.map((s) =>
                generateEquipment(p.level, 'gold_4s', s)
              );
              return { ...p, inventory: [...gears, ...p.inventory] };
            })
          }
          onGMSetTowerFloor={(floor) =>
            setState((p) => ({ ...p, lasNochesFloor: floor }))
          }
        />
      )}
    </div>
  );
}

export default App;
