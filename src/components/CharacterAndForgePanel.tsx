import React, { useMemo, useState } from 'react';
import {
  CONSUMABLE_MAP,
  EQUIP_SETS,
  EQUIP_SLOT_LABELS,
  GEMS,
  GEM_MAP,
  PET_MAP,
  STAT_LABELS,
  generateEquipment,
  getPetDisplayName,
} from '../data/itemsAndPets';
import { OUTFITS, OUTFIT_MAP, VILLAGE_BONUSES } from '../data/outfits';
import { getArenaRankTitle } from '../data/worlds';
import { sfx } from '../engine/soundEngine';
import { expForNextLevel } from '../engine/statsAndSynth';
import type {
  ComputedStats,
  EquipSlot,
  GameState,
  InventoryItem,
  ItemRarity,
  PetFoodGroup,
  WeaponType,
} from '../types/game';
import { ChibiAvatar, PetAvatar } from './ChibiAvatar';
import { CurrencyIcon, ItemSpriteCell, RARITY_COLOR_HEX } from './GameIcons';

export { RARITY_COLOR_HEX };

export const RARITY_LABEL: Record<ItemRarity, string> = {
  gray: '普通(灰)',
  blue: '精良(蓝)',
  orange: '传说(橙)',
  gold: '神铸(4S金)',
  green: '英灵(绿套)',
};

export function renderInventoryThumb(
  item: InventoryItem,
  size = 40,
  preferChibiOutfit = false
): React.ReactNode {
  return (
    <ItemSpriteCell
      item={item}
      size={size}
      preferChibiOutfit={preferChibiOutfit}
    />
  );
}

export type BagSuiteMode =
  | 'bag'
  | 'character'
  | 'wardrobe'
  | 'forge'
  | 'shop'
  | 'pets'
  | 'codex';

interface CharacterAndForgePanelProps {
  state: GameState;
  stats: ComputedStats;
  mode: BagSuiteMode;
  onClose: () => void;
  onSwitchMode: (next: BagSuiteMode) => void;
  onEquipItem: (item: InventoryItem) => void;
  onUnequipSlot: (slot: EquipSlot) => void;
  onUnequipPet: () => void;
  onUseConsumable: (item: InventoryItem) => void;
  onSellItem: (item: InventoryItem) => void;
  onBulkSellLowGear: () => void;
  onAppraiseItem: (itemUid: string) => void;
  onAppraiseAll: () => void;
  onStoreInWardrobe: (itemUid: string) => void;
  onRetrieveFromWardrobe: (itemUid: string) => void;
  onOpenQuickSynthesis: () => void;
  onEnhanceEquip: (equipUid: string) => void;
  onToggleAffixLock: (equipUid: string, affixId: string) => void;
  onRecastEquip: (equipUid: string) => void;
  onEnchantEquip: (equipUid: string) => void;
  onDrillSocket: (equipUid: string) => void;
  onInlayGem: (equipUid: string, gemItemUid: string) => void;
  onRemoveGem: (equipUid: string, gemIndex: number) => void;
  onFeedPetMeal: (petUid: string, foodUids: string[], comboBonusMult: number) => void;
  onBuyShopItem: (
    payload:
      | { kind: 'consumable' | 'gem'; refId: string; price: number; currency: 'stones' | 'coupons' | 'gold' }
      | { kind: 'equip'; item: InventoryItem; price: number; currency: 'stones' | 'coupons' | 'gold' }
  ) => void;
}

const WEAPON_PREF_LABEL: Record<WeaponType, string> = {
  sharp: '锐器',
  blunt: '钝器',
  fist: '拳套',
};

const FOOD_GROUPS: PetFoodGroup[] = ['药材', '蔬果', '谷物', '肉类', '甜点', '其他'];

export const CharacterAndForgePanel: React.FC<CharacterAndForgePanelProps> = ({
  state,
  stats,
  mode,
  onClose,
  onSwitchMode,
  onEquipItem,
  onUnequipSlot,
  onUnequipPet,
  onUseConsumable,
  onSellItem,
  onBulkSellLowGear,
  onAppraiseItem,
  onAppraiseAll,
  onStoreInWardrobe,
  onRetrieveFromWardrobe,
  onOpenQuickSynthesis,
  onEnhanceEquip,
  onToggleAffixLock,
  onRecastEquip,
  onEnchantEquip,
  onDrillSocket,
  onInlayGem,
  onRemoveGem,
  onFeedPetMeal,
  onBuyShopItem,
}) => {
  // Auxiliary left window toggles when player clicks [能力框] or [我的衣柜] from inside 背包
  const [sidePanel, setSidePanel] = useState<'none' | 'character' | 'wardrobe'>(() =>
    mode === 'wardrobe' ? 'wardrobe' : mode === 'character' ? 'character' : 'none'
  );

  // Sync sidePanel if top-level mode changes
  React.useEffect(() => {
    if (mode === 'wardrobe') setSidePanel('wardrobe');
    else if (mode === 'character') setSidePanel('character');
    else if (mode === 'bag') setSidePanel('none');
  }, [mode]);

  // Backpack 4 Roman-numeral pages (I, II, III, IV), 10x6 = 60 cells per page (02_背包界面_jpg.jpg)
  const [bagPage, setBagPage] = useState<0 | 1 | 2 | 3>(0);
  const [contextItemUid, setContextItemUid] = useState<string | null>(null);
  const [hoveredItem, setHoveredItem] = useState<InventoryItem | null>(null);
  const [pendingGemInlay, setPendingGemInlay] = useState<{
    equip: InventoryItem;
    gem: InventoryItem;
  } | null>(null);

  // Forge state (5 authentic tabs: 强化 | 洗炼 | 附魔 | 打孔 | 摘除/镶嵌)
  const [forgeTab, setForgeTab] = useState<'enhance' | 'recast' | 'enchant' | 'drill' | 'gem'>('enhance');
  const [selectedForgeUid, setSelectedForgeUid] = useState<string | null>(() => {
    const w = state.equippedGear.weapon;
    if (w) return w;
    return state.inventory.find((i) => i.kind === 'equip' && !i.unidentified)?.uid ?? null;
  });

  // Shop 4 authentic tabs: 忍具店 | 黑忍具店 | 神秘商店 | 杂货店 (manual_神秘商店_0.jpg)
  const [shopTab, setShopTab] = useState<'armory' | 'black_armory' | 'mystery' | 'grocery'>('mystery');
  const [shopRefreshSeed, setShopRefreshSeed] = useState(1);
  const [selectedShopIdx, setSelectedShopIdx] = useState<number>(0);

  // Wardrobe & Codex filters
  const [wardrobeTab, setWardrobeTab] = useState<'stored' | 'codex'>(
    mode === 'codex' ? 'codex' : 'stored'
  );
  const [outfitTierFilter, setOutfitTierFilter] = useState<'all' | 'gray' | 'blue' | 'orange'>('all');

  // Pet House state (manual_宠物培养_0.jpg)
  const ownedPets = useMemo(
    () => state.inventory.filter((i) => i.kind === 'pet'),
    [state.inventory]
  );
  const [selectedPetUid, setSelectedPetUid] = useState<string | null>(
    state.equippedPetUid ?? ownedPets[0]?.uid ?? null
  );
  const [mealUids, setMealUids] = useState<(string | null)[]>([null, null, null, null, null, null]);

  const equippedOutfitItem =
    state.inventory.find((i) => i.uid === state.equippedOutfitUid) ??
    state.inventory.find((i) => i.kind === 'outfit');
  const outfitDef = OUTFIT_MAP[equippedOutfitItem?.refId ?? 'little_jun'] ?? OUTFITS[0];

  const equippedPetItem = state.equippedPetUid
    ? state.inventory.find((i) => i.uid === state.equippedPetUid)
    : undefined;

  const equippedUidSet = useMemo(
    () =>
      new Set<string>([
        state.equippedOutfitUid,
        ...(state.equippedPetUid ? [state.equippedPetUid] : []),
        ...(Object.values(state.equippedGear).filter(Boolean) as string[]),
      ]),
    [state.equippedOutfitUid, state.equippedPetUid, state.equippedGear]
  );

  // Unequipped items appear in the 10x6 backpack grid (equipped items sit in the paperdoll slots above, matching original PN1!)
  const bagGridItems = useMemo(
    () => state.inventory.filter((i) => !equippedUidSet.has(i.uid)),
    [state.inventory, equippedUidSet]
  );

  const pageSlice = bagGridItems.slice(bagPage * 60, (bagPage + 1) * 60);
  const contextItem = bagGridItems.find((i) => i.uid === contextItemUid) ?? null;

  const rankInfo = getArenaRankTitle(state.arenaPoints);
  const nextExp = expForNextLevel(state.level);
  const expPct = Math.min(100, Math.round((state.exp / nextExp) * 100));

  // Forge target equipment
  const allEquips = useMemo(
    () => state.inventory.filter((i) => i.kind === 'equip' && !i.unidentified),
    [state.inventory]
  );
  const forgeTarget =
    allEquips.find((e) => e.uid === selectedForgeUid) ?? allEquips[0] ?? null;

  // Dynamic Shop Inventory for the 4 authentic PN1 shop tabs
  const shopEntries = useMemo(() => {
    void shopRefreshSeed;
    if (shopTab === 'grocery') {
      const ids = [
        'small_hp_potion',
        'small_ck_potion',
        'healing_powder',
        'healing_capsule',
        'onigiri',
        'ichiraku_ramen',
        'fresh_beer',
        'chakra_candy',
        'konoha_potion',
        'toad_elixir',
      ];
      return ids
        .map((id) => CONSUMABLE_MAP[id])
        .filter(Boolean)
        .map((c) => ({
          kind: 'consumable' as const,
          refId: c.id,
          previewItem: {
            uid: `shop_${c.id}`,
            kind: 'consumable' as const,
            refId: c.id,
            name: c.name,
            rarity: c.rarity,
            synthValue: c.synthValue,
            count: 1,
            iconKey: c.spriteKey,
          },
          price: c.priceStones,
          currency: 'stones' as const,
          desc: c.desc,
        }));
    }

    if (shopTab === 'armory') {
      const slots: EquipSlot[] = ['weapon', 'weapon', 'weapon', 'helm', 'armor', 'bracer', 'belt', 'boots', 'ring', 'amulet'];
      const wTypes: WeaponType[] = ['sharp', 'blunt', 'fist'];
      return slots.map((sl, idx) => {
        const eq = generateEquipment(
          state.level,
          idx % 3 === 0 ? 'blue_2s' : 'blue_1s',
          sl,
          undefined,
          sl === 'weapon' ? { forcedWeaponType: wTypes[idx % 3] } : undefined
        );
        return {
          kind: 'equip' as const,
          previewItem: eq,
          price: 420 + state.level * 55 + (eq.quality === 'blue_2s' ? 450 : 0),
          currency: 'stones' as const,
          desc: '忍具店直售已鉴定精良兵甲，购买即可直接穿戴或用于三合一合成。',
        };
      });
    }

    if (shopTab === 'black_armory') {
      const slots: EquipSlot[] = ['weapon', 'weapon', 'helm', 'armor', 'bracer', 'belt', 'boots', 'ring', 'amulet', 'weapon'];
      return slots.map((sl, idx) => {
        const eq = generateEquipment(state.level + 2, 'orange_3s', sl, undefined, {
          unidentified: true,
        });
        return {
          kind: 'equip' as const,
          previewItem: eq,
          price: 680 + state.level * 65 + idx * 30,
          currency: 'stones' as const,
          desc: '本店出售尚未鉴定的装备，使用背包【全部鉴定】有机会鉴定出蓝色2S、橙色3S甚至是神铸4S金色品质！',
        };
      });
    }

    // Mystery shop (神秘商店)
    const mysteryCons = [
      'watermelon',
      'anon_card',
      'red_chili',
      'pet_egg_30',
      'faux_body_item',
      'enhance_stone',
      'recast_talisman',
      'socket_drill',
      'lucky_gem',
      'exp_seal',
      'blue_outfit_box',
      'orange_outfit_box',
    ];
    const consList = mysteryCons
      .map((id) => CONSUMABLE_MAP[id])
      .filter(Boolean)
      .map((c) => ({
        kind: 'consumable' as const,
        refId: c.id,
        previewItem: {
          uid: `shop_m_${c.id}`,
          kind: 'consumable' as const,
          refId: c.id,
          name: c.name,
          rarity: c.rarity,
          synthValue: c.synthValue,
          count: 1,
          iconKey: c.spriteKey,
        },
        price: c.priceCoupons ?? c.priceStones,
        currency: (c.priceCoupons ? 'coupons' : 'stones') as 'stones' | 'coupons',
        desc: c.desc,
      }));

    const gemList = GEMS.filter((g) => g.level === 1).map((g) => ({
      kind: 'gem' as const,
      refId: g.id,
      previewItem: {
        uid: `shop_g_${g.id}`,
        kind: 'gem' as const,
        refId: g.id,
        name: g.name,
        rarity: 'blue' as const,
        synthValue: g.synthValue,
        count: 1,
        iconKey: g.spriteKey,
      },
      price: 16,
      currency: 'coupons' as const,
      desc: `原版6大镶嵌宝石之一：镶嵌至已打孔装备后提升 ${STAT_LABELS[g.stat]} +${g.value}（3颗同款可100%合成为3级宝石）。`,
    }));

    return [...consList, ...gemList];
  }, [shopTab, state.level, shopRefreshSeed]);

  const activeShopEntry = shopEntries[selectedShopIdx] ?? shopEntries[0];

  // Helper to render an equipment slot in the Backpack dark-slate paperdoll (supports drag-and-drop equip & gem inlay!)
  const renderPaperdollSlot = (slot: EquipSlot, tall = false, small = false) => {
    const uid = state.equippedGear[slot];
    const eq = uid ? state.inventory.find((i) => i.uid === uid) : undefined;
    const label = EQUIP_SLOT_LABELS[slot]?.shortName ?? slot;

    return (
      <button
        key={slot}
        type="button"
        className={`pn1-doll-slot ${tall ? 'tall' : ''} ${small ? 'small' : ''} ${eq ? 'filled' : ''}`}
        onMouseEnter={() => eq && setHoveredItem(eq)}
        onMouseLeave={() => setHoveredItem(null)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const draggedUid = e.dataTransfer.getData('text/plain');
          const dragged = state.inventory.find((i) => i.uid === draggedUid);
          if (!dragged) return;
          if (dragged.kind === 'equip' && dragged.slot === slot && !dragged.unidentified) {
            sfx.playClick();
            onEquipItem(dragged);
          } else if (dragged.kind === 'gem' && eq) {
            sfx.playClick();
            setPendingGemInlay({ equip: eq, gem: dragged });
          }
        }}
        onClick={() => {
          if (eq) {
            sfx.playClick();
            if (mode === 'forge') {
              setSelectedForgeUid(eq.uid);
            } else {
              onUnequipSlot(slot);
            }
          }
        }}
        title={eq ? `${eq.name}（可拖放装备替换 / 拖放宝石镶嵌 / 点击${mode === 'forge' ? '放入铸造屋' : '卸下'}）` : `${EQUIP_SLOT_LABELS[slot].name}（可将背包装备拖放至此穿戴）`}
      >
        {eq ? (
          <ItemSpriteCell
            item={eq}
            size={small ? 32 : tall ? 52 : 44}
            showRarityBorder
          />
        ) : (
          <span className="pn1-doll-watermark">{label}</span>
        )}
      </button>
    );
  };

  // ================= 1. 角色属性窗口 (xt_img02.jpg) =================
  const renderCharacterAttributeWindow = (showCloseSub = false) => {
    const vInfo = VILLAGE_BONUSES[state.village];
    return (
      <div className="pn1-win-frame pn1-char-attr-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">角色</div>
          <button
            type="button"
            className="pn1-win-close-x"
            onClick={() => {
              sfx.playClick();
              if (showCloseSub) setSidePanel('none');
              else onClose();
            }}
          >
            X
          </button>
        </div>

        <div className="pn1-win-cream-body pn1-attr-sheet">
          <div className="pn1-attr-grid-top">
            <div className="pn1-attr-field">
              <label>名字</label>
              <span className="pn1-olive-val">{state.playerName}</span>
            </div>
            <div className="pn1-attr-field">
              <label>等级</label>
              <span className="pn1-olive-val short">{state.level}</span>
              <em className="pn1-school-stamp" title={`竞技场军阶：${rankInfo.title}`}>
                {rankInfo.shortStamp}
              </em>
            </div>

            <div className="pn1-attr-field">
              <label>村落</label>
              <span className="pn1-olive-val" title={vInfo.summary}>
                {state.village}
              </span>
            </div>
            <div className="pn1-attr-field">
              <label>武器</label>
              <span className="pn1-olive-val">
                {WEAPON_PREF_LABEL[outfitDef.weaponPreference]}
              </span>
            </div>

            <div className="pn1-attr-field">
              <label>状态</label>
              <span className="pn1-olive-val">正常</span>
            </div>
            <div className="pn1-attr-field">
              <label>行动力</label>
              <span className="pn1-olive-val">
                {state.staminaPts} / {state.maxStaminaPts}
              </span>
            </div>
          </div>

          <div className="pn1-attr-exp-row">
            <label>经验</label>
            <div className="pn1-attr-exp-track">
              <div className="pn1-attr-exp-fill" style={{ width: `${expPct}%` }} />
              <span>
                {state.exp} / {nextExp}
              </span>
            </div>
          </div>

          <div className="pn1-slate-divider" />

          {/* 3 Pillar Stats + BMV hover formulas + paired derived stats (xt_img02.jpg) */}
          <div className="pn1-pillar-block">
            <div className="pn1-pillar-row">
              <div
                className="pn1-attr-field"
                title={`隐藏BMV：每 ${outfitDef.bmvStr} 点力量提升 1% 攻击与 1 点格挡（当前 +${stats.strMultPct}% 攻击）`}
              >
                <label>力量</label>
                <span className="pn1-olive-val">
                  {stats.str} <small>(+{stats.strMultPct}%)</small>
                </span>
              </div>
              <div className="pn1-pillar-pair">
                <div className="pn1-attr-field">
                  <label>攻击</label>
                  <span className="pn1-olive-val">
                    {stats.minAtk} - {stats.maxAtk}
                  </span>
                </div>
                <div className="pn1-attr-field">
                  <label>格挡</label>
                  <span className="pn1-olive-val">{stats.block}</span>
                </div>
              </div>
            </div>

            <div className="pn1-pillar-row">
              <div
                className="pn1-attr-field"
                title={`隐藏BMV：每 ${outfitDef.bmvAgi} 点敏捷提升 1% 速度与 1 点闪避（当前 +${stats.agiMultPct}% 速度）`}
              >
                <label>敏捷</label>
                <span className="pn1-olive-val">
                  {stats.agi} <small>(+{stats.agiMultPct}%)</small>
                </span>
              </div>
              <div className="pn1-pillar-pair">
                <div className="pn1-attr-field">
                  <label>速度</label>
                  <span className="pn1-olive-val">{stats.speed}</span>
                </div>
                <div className="pn1-attr-field">
                  <label>闪避</label>
                  <span className="pn1-olive-val">{stats.dodge}</span>
                </div>
              </div>
            </div>

            <div className="pn1-pillar-row">
              <div
                className="pn1-attr-field"
                title={`隐藏BMV：每 ${outfitDef.bmvSta} 点耐力提升 1% 体力与查克拉（当前 +${stats.staMultPct}% 体力）`}
              >
                <label>耐力</label>
                <span className="pn1-olive-val">
                  {stats.sta} <small>(+{stats.staMultPct}%)</small>
                </span>
              </div>
              <div className="pn1-pillar-pair">
                <div className="pn1-attr-field">
                  <label>体力</label>
                  <span className="pn1-olive-val">
                    {stats.hp} / {stats.hp}
                  </span>
                </div>
                <div className="pn1-attr-field">
                  <label>查克拉</label>
                  <span className="pn1-olive-val">
                    {stats.chakra} / {stats.chakra}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pn1-substats-grid">
            <div className="pn1-attr-field">
              <label>穿透</label>
              <span className="pn1-olive-val">{stats.pierce}</span>
            </div>
            <div className="pn1-attr-field">
              <label>命中</label>
              <span className="pn1-olive-val">{stats.hit}</span>
            </div>
            <div className="pn1-attr-field">
              <label>破防</label>
              <span className="pn1-olive-val">{stats.defBreak}</span>
            </div>
            <div className="pn1-attr-field">
              <label>防御</label>
              <span className="pn1-olive-val">{stats.def}</span>
            </div>
            <div className="pn1-attr-field">
              <label>暴击</label>
              <span className="pn1-olive-val">{stats.crit}</span>
            </div>
            <div className="pn1-attr-field">
              <label>韧性</label>
              <span className="pn1-olive-val">{stats.const}</span>
            </div>
          </div>

          <div className="pn1-attr-outfit-note">
            当前装束：<strong>{outfitDef.name} +{equippedOutfitItem?.plusLevel ?? 0}</strong>（BMV 力{outfitDef.bmvStr}/敏{outfitDef.bmvAgi}/耐{outfitDef.bmvSta} · {outfitDef.specialtyBonusDesc}）
          </div>
        </div>
      </div>
    );
  };

  // ================= 2. 我的衣柜 & 72变外套图鉴 (manual_外套衣柜_0.jpg) =================
  const renderWardrobeWindow = (showCloseSub = false) => {
    const filteredCodex = OUTFITS.filter(
      (o) => outfitTierFilter === 'all' || o.rarity === outfitTierFilter
    );
    const filteredStored = state.wardrobe.filter(
      (w) => outfitTierFilter === 'all' || w.rarity === outfitTierFilter
    );

    return (
      <div className="pn1-win-frame pn1-wardrobe-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">我的衣柜</div>
          <button
            type="button"
            className="pn1-win-close-x"
            onClick={() => {
              sfx.playClick();
              if (showCloseSub) setSidePanel('none');
              else onClose();
            }}
          >
            X
          </button>
        </div>

        <div className="pn1-slate-tabbar">
          <button
            type="button"
            className={`pn1-folder-tab ${wardrobeTab === 'stored' ? 'active' : ''}`}
            onClick={() => setWardrobeTab('stored')}
          >
            衣柜存放 ({state.wardrobe.length})
          </button>
          <button
            type="button"
            className={`pn1-folder-tab ${wardrobeTab === 'codex' ? 'active' : ''}`}
            onClick={() => setWardrobeTab('codex')}
          >
            72变图鉴 ({state.collectedOutfitIds.length}/{OUTFITS.length})
          </button>
        </div>

        <div className="pn1-win-cream-body">
          <div className="pn1-wardrobe-filters">
            <span>品质筛选：</span>
            {(['all', 'gray', 'blue', 'orange'] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`pn1-mini-tab ${outfitTierFilter === t ? 'active' : ''}`}
                onClick={() => setOutfitTierFilter(t)}
              >
                {t === 'all' ? '全部' : t === 'gray' ? '灰色(27)' : t === 'blue' ? '蓝色(35)' : '橙色(42)'}
              </button>
            ))}
          </div>

          {wardrobeTab === 'stored' ? (
            <div className="pn1-wardrobe-list">
              {filteredStored.length === 0 ? (
                <div className="pn1-empty-tip">
                  衣柜当前为空。在右侧【背包】点击闲置外套选择【放入衣柜】，即可释放背包空间！
                </div>
              ) : (
                filteredStored.map((w) => (
                  <div key={w.uid} className="pn1-wardrobe-row">
                    <ItemSpriteCell item={w} size={42} />
                    <div className="pn1-wardrobe-meta">
                      <strong style={{ color: RARITY_COLOR_HEX[w.rarity] }}>
                        {w.name} +{w.plusLevel ?? 0}
                      </strong>
                      <span>合成价值 {w.synthValue} · 存放数量: 1/5</span>
                    </div>
                    <button
                      type="button"
                      className="pn1-bronze-btn sm"
                      onClick={() => {
                        sfx.playClick();
                        onRetrieveFromWardrobe(w.uid);
                      }}
                    >
                      取出
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="pn1-codex-scroll">
              {filteredCodex.map((o) => {
                const unlocked = state.collectedOutfitIds.includes(o.id);
                return (
                  <div key={o.id} className={`pn1-wardrobe-row ${unlocked ? '' : 'locked'}`}>
                    <div className="pn1-codex-chibi-box">
                      <ChibiAvatar outfitId={o.id} size={46} mode="portrait" showAura={false} />
                    </div>
                    <div className="pn1-wardrobe-meta">
                      <strong style={{ color: RARITY_COLOR_HEX[o.rarity] }}>
                        {o.name} {unlocked ? '★已激活' : '(未收集)'}
                      </strong>
                      <span>
                        力{o.baseStr}(+{o.strGrowth}) 敏{o.baseAgi}(+{o.agiGrowth}) 耐{o.baseSta}(+{o.staGrowth}) · BMV {o.bmvStr}/{o.bmvAgi}/{o.bmvSta}
                      </span>
                      <small>{o.specialtyBonusDesc}</small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pn1-wardrobe-footer">
            <span>已存入总数：{state.wardrobe.length} / 30</span>
            <span>外套图鉴收集加成：全基础三围 +{state.collectedOutfitIds.length * 4}</span>
          </div>
        </div>
      </div>
    );
  };

  // ================= 3. 铸造屋窗口 (xt_img16.jpg & xt_img17.jpg) =================
  const renderForgeWindow = () => {
    const curEnh = forgeTarget?.enhanceLevel ?? 0;
    const enhRate = Math.max(25, 100 - curEnh * 6);
    const enhCost = 280 + curEnh * 220;
    const lockedCount = forgeTarget?.affixes?.filter((a) => a.locked).length ?? 0;
    const recastStoneCost = 360 + lockedCount * 400;
    const socketGems = state.inventory.filter((i) => i.kind === 'gem');

    return (
      <div className="pn1-win-frame pn1-forge-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">铸造屋</div>
          <button
            type="button"
            className="pn1-win-close-x"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
          >
            X
          </button>
        </div>

        <div className="pn1-slate-tabbar">
          {(
            [
              ['enhance', '强化'],
              ['recast', '洗炼'],
              ['enchant', '附魔'],
              ['drill', '打孔'],
              ['gem', '镶嵌/摘除'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`pn1-folder-tab ${forgeTab === id ? 'active' : ''}`}
              onClick={() => {
                sfx.playClick();
                setForgeTab(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pn1-win-cream-body">
          {/* Quick Equip Selector Ribbon */}
          <div className="pn1-forge-equip-strip">
            {allEquips.map((eq) => (
              <button
                key={eq.uid}
                type="button"
                className={`pn1-dark-cell ${forgeTarget?.uid === eq.uid ? 'active' : ''}`}
                onClick={() => {
                  sfx.playClick();
                  setSelectedForgeUid(eq.uid);
                }}
                title={eq.name}
              >
                <ItemSpriteCell
                  item={eq}
                  size={36}
                  equipped={equippedUidSet.has(eq.uid)}
                  selected={forgeTarget?.uid === eq.uid}
                />
              </button>
            ))}
          </div>

          {forgeTarget ? (
            <>
              {/* Authentic Talisman Parchment Box with 2x3 Center Slot (xt_img17.jpg) */}
              <div
                className="pn1-forge-talisman-banner"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const uid = e.dataTransfer.getData('text/plain');
                  const eq = state.inventory.find((x) => x.uid === uid);
                  if (eq && eq.kind === 'equip' && !eq.unidentified) {
                    sfx.playClick();
                    setSelectedForgeUid(eq.uid);
                  }
                }}
                title="可将右侧背包内的装备直接拖入此处锻造"
              >
                <span className="pn1-talisman-kanji left">炼</span>
                <div className="pn1-forge-slot-2x3">
                  <ItemSpriteCell item={forgeTarget} size={58} showRarityBorder={false} />
                </div>
                <span className="pn1-talisman-kanji right">炼</span>

                {forgeTab === 'enhance' && (
                  <div className="pn1-forge-rate-tag">
                    <span>成功概率</span>
                    <strong>{enhRate}%</strong>
                  </div>
                )}
              </div>

              {/* Dual Black Comparison Screen (xt_img16.jpg & xt_img17.jpg) */}
              <div className="pn1-forge-compare-wrap">
                <div className="pn1-forge-item-headline" style={{ color: RARITY_COLOR_HEX[forgeTarget.rarity] }}>
                  {forgeTarget.name} {curEnh > 0 ? `+${curEnh}` : ''}
                </div>

                {forgeTab === 'enhance' && (
                  <>
                    <div className="pn1-black-compare-row">
                      <div className="pn1-black-stat-box">
                        <div>当前强化：+{curEnh}</div>
                        <div>
                          {STAT_LABELS[forgeTarget.baseStatType ?? 'maxAtk']}：+
                          {Math.round((forgeTarget.baseStatVal ?? 10) * (1 + curEnh * 0.14))}
                        </div>
                      </div>
                      <span className="pn1-compare-arrow">▶</span>
                      <div className="pn1-black-stat-box next">
                        <div>下一级：+{Math.min(16, curEnh + 1)}</div>
                        <div>
                          {STAT_LABELS[forgeTarget.baseStatType ?? 'maxAtk']}：+
                          {Math.round((forgeTarget.baseStatVal ?? 10) * (1 + Math.min(16, curEnh + 1) * 0.14))}
                        </div>
                      </div>
                    </div>
                    <div className="pn1-forge-rule-box">
                      1. 消费强化晶石或石子即可对武器、防具进行强化（+{curEnh} → +{curEnh + 1} 需 {enhCost} 石子）。<br />
                      2. 强化失败不会使装备强化等级下降！
                    </div>
                    <div className="pn1-win-center-actions">
                      <button
                        type="button"
                        className="pn1-bronze-btn"
                        disabled={curEnh >= 16}
                        onClick={() => onEnhanceEquip(forgeTarget.uid)}
                      >
                        {curEnh >= 16 ? '已达 +16 满级' : '强化'}
                      </button>
                    </div>
                  </>
                )}

                {forgeTab === 'recast' && (
                  <>
                    <div className="pn1-black-compare-row">
                      <div className="pn1-black-stat-box full">
                        {forgeTarget.affixes && forgeTarget.affixes.length > 0 ? (
                          forgeTarget.affixes.map((af) => (
                            <label key={af.id} className="pn1-affix-lock-row">
                              <input
                                type="checkbox"
                                checked={Boolean(af.locked)}
                                onChange={() => onToggleAffixLock(forgeTarget.uid, af.id)}
                              />
                              <span>
                                {STAT_LABELS[af.stat]} +{af.value}
                              </span>
                              <em>{af.locked ? '[已锁]' : '[可洗]'}</em>
                            </label>
                          ))
                        ) : (
                          <div>白色品质装备无法进行洗炼。</div>
                        )}
                      </div>
                    </div>
                    <div className="pn1-forge-rule-box">
                      洗炼后装备品质不变，重新生成未锁定的鉴定属性（消耗 1 张洗炼符 + {recastStoneCost} 石子）。
                    </div>
                    <div className="pn1-win-center-actions">
                      <button
                        type="button"
                        className="pn1-bronze-btn"
                        disabled={!forgeTarget.affixes || forgeTarget.affixes.length === 0}
                        onClick={() => onRecastEquip(forgeTarget.uid)}
                      >
                        继续洗炼
                      </button>
                    </div>
                  </>
                )}

                {forgeTab === 'enchant' && (
                  <>
                    <div className="pn1-black-compare-row">
                      <div className="pn1-black-stat-box">
                        <div>当前附魔：</div>
                        <div>
                          {forgeTarget.enchantBonus
                            ? `${STAT_LABELS[forgeTarget.enchantBonus.stat]} +${forgeTarget.enchantBonus.value}`
                            : '尚未附魔'}
                        </div>
                      </div>
                      <span className="pn1-compare-arrow">▶</span>
                      <div className="pn1-black-stat-box next">
                        <div>灵符附魔：</div>
                        <div>随机赋予高额三围/暴击/攻击附魔词条！</div>
                      </div>
                    </div>
                    <div className="pn1-forge-rule-box">
                      消耗 1 张洗炼附魔符（或 25 礼券）+ 480 石子，为装备注入额外附魔属性。
                    </div>
                    <div className="pn1-win-center-actions">
                      <button
                        type="button"
                        className="pn1-bronze-btn"
                        onClick={() => onEnchantEquip(forgeTarget.uid)}
                      >
                        附魔
                      </button>
                    </div>
                  </>
                )}

                {forgeTab === 'drill' && (
                  <>
                    <div className="pn1-forge-rule-box">
                      1. 进行打孔后装备增加一个宝石镶嵌孔（当前孔数：{forgeTarget.maxSockets ?? 0} / 3）。<br />
                      2. 消耗 1 个【金刚打孔锥】（或 35 金子）即可100%开辟新孔位。
                    </div>
                    <div className="pn1-win-center-actions">
                      <button
                        type="button"
                        className="pn1-bronze-btn"
                        disabled={(forgeTarget.maxSockets ?? 0) >= 3}
                        onClick={() => onDrillSocket(forgeTarget.uid)}
                      >
                        {(forgeTarget.maxSockets ?? 0) >= 3 ? '已满3孔' : '打孔'}
                      </button>
                    </div>
                  </>
                )}

                {forgeTab === 'gem' && (
                  <>
                    <div className="pn1-socket-slots-row">
                      {Array.from({ length: 3 }).map((_, idx) => {
                        const unlocked = idx < (forgeTarget.maxSockets ?? 0);
                        const gid = forgeTarget.gems?.[idx];
                        const gDef = gid ? GEM_MAP[gid] : undefined;
                        return (
                          <div key={idx} className={`pn1-socket-pill ${unlocked ? '' : 'locked'}`}>
                            {!unlocked ? (
                              <span>未打孔 #{idx + 1}</span>
                            ) : gDef ? (
                              <>
                                <strong style={{ color: gDef.color }}>{gDef.name}</strong>
                                <button
                                  type="button"
                                  className="pn1-mini-tab"
                                  onClick={() => onRemoveGem(forgeTarget.uid, idx)}
                                >
                                  摘除
                                </button>
                              </>
                            ) : (
                              <span>空镶嵌孔 #{idx + 1}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="pn1-gem-pick-row">
                      {socketGems.length === 0 ? (
                        <span className="pn1-muted">背包暂无宝石，可前往【商店→神秘商店】选购6大宝石。</span>
                      ) : (
                        socketGems.map((gm) => (
                          <button
                            key={gm.uid}
                            type="button"
                            className="pn1-bronze-btn sm"
                            onClick={() => onInlayGem(forgeTarget.uid, gm.uid)}
                          >
                            镶嵌 {gm.name} (×{gm.count})
                          </button>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="pn1-empty-tip">暂无可锻造的已鉴定装备。</div>
          )}
        </div>
      </div>
    );
  };

  // ================= 4. 城市商店窗口 (manual_神秘商店_0.jpg) =================
  const renderShopWindow = () => {
    return (
      <div className="pn1-win-frame pn1-shop-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">商店</div>
          <button
            type="button"
            className="pn1-win-close-x"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
          >
            X
          </button>
        </div>

        <div className="pn1-slate-tabbar">
          {(
            [
              ['armory', '忍具店'],
              ['black_armory', '黑忍具店'],
              ['mystery', '神秘商店'],
              ['grocery', '杂货店'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`pn1-folder-tab ${shopTab === id ? 'active' : ''}`}
              onClick={() => {
                sfx.playClick();
                setShopTab(id);
                setSelectedShopIdx(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pn1-win-cream-body">
          <div className="pn1-shop-refresh-bar">
            <span>距离下次刷新时间还剩：00:29:45</span>
            <button
              type="button"
              className="pn1-bronze-btn sm"
              onClick={() => {
                sfx.playClick();
                setShopRefreshSeed((s) => s + 1);
              }}
            >
              立即刷新
            </button>
          </div>

          {/* Authentic 10x4 Dark-Amber Shop Grid (manual_神秘商店_0.jpg) */}
          <div className="pn1-amber-grid cols-10">
            {Array.from({ length: 40 }).map((_, idx) => {
              const entry = shopEntries[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  className={`pn1-dark-cell ${entry && selectedShopIdx === idx ? 'active' : ''}`}
                  onMouseEnter={() => entry && setHoveredItem(entry.previewItem)}
                  onMouseLeave={() => setHoveredItem(null)}
                  onClick={() => {
                    if (!entry) return;
                    sfx.playClick();
                    setSelectedShopIdx(idx);
                  }}
                  onDoubleClick={() => {
                    if (!entry) return;
                    sfx.playClick();
                    if (entry.kind === 'equip') {
                      onBuyShopItem({
                        kind: 'equip',
                        item: entry.previewItem,
                        price: entry.price,
                        currency: entry.currency,
                      });
                    } else {
                      onBuyShopItem({
                        kind: entry.kind,
                        refId: entry.refId,
                        price: entry.price,
                        currency: entry.currency,
                      });
                    }
                  }}
                >
                  {entry && (
                    <ItemSpriteCell
                      item={entry.previewItem}
                      size={36}
                      selected={selectedShopIdx === idx}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {activeShopEntry && (
            <div className="pn1-shop-detail-box">
              <div className="pn1-shop-detail-top">
                <strong style={{ color: RARITY_COLOR_HEX[activeShopEntry.previewItem.rarity] }}>
                  {activeShopEntry.previewItem.name}
                </strong>
                <span className="pn1-shop-price-tag">
                  <CurrencyIcon kind={activeShopEntry.currency} size={14} />
                  单价：{activeShopEntry.price}{' '}
                  {activeShopEntry.currency === 'coupons' ? '礼券(或金子)' : '石子'}
                </span>
              </div>
              <p>{activeShopEntry.desc}</p>
            </div>
          )}

          <div className="pn1-shop-bottom-btns">
            <button
              id="btn-shop-buy-selected"
              type="button"
              className="pn1-bronze-btn"
              disabled={!activeShopEntry}
              onClick={() => {
                if (!activeShopEntry) return;
                sfx.playClick();
                if (activeShopEntry.kind === 'equip') {
                  onBuyShopItem({
                    kind: 'equip',
                    item: activeShopEntry.previewItem,
                    price: activeShopEntry.price,
                    currency: activeShopEntry.currency,
                  });
                } else {
                  onBuyShopItem({
                    kind: activeShopEntry.kind,
                    refId: activeShopEntry.refId,
                    price: activeShopEntry.price,
                    currency: activeShopEntry.currency,
                  });
                }
              }}
            >
              购买选中道具
            </button>
            <button
              type="button"
              className="pn1-bronze-btn"
              onClick={() => {
                sfx.playSuccessFanfare();
              }}
              title="所有穿戴中装备已自动恢复满耐久"
            >
              全部修理 (免费)
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ================= 5. 宠物小屋窗口 (manual_宠物培养_0.jpg) =================
  const renderPetHouseWindow = () => {
    const petItem = ownedPets.find((p) => p.uid === selectedPetUid) ?? ownedPets[0] ?? null;
    const petDef = petItem ? PET_MAP[petItem.refId] : undefined;
    const foodItems = state.inventory.filter(
      (i) => i.kind === 'consumable' && Boolean(CONSUMABLE_MAP[i.refId]?.satiety)
    );

    const chosenFoods = mealUids
      .map((u) => (u ? foodItems.find((f) => f.uid === u) ?? null : null))
      .filter(Boolean) as InventoryItem[];
    const distinctGroups = new Set(
      chosenFoods.map((f) => CONSUMABLE_MAP[f.refId]?.foodGroup ?? '其他')
    );
    const comboMult = distinctGroups.size >= 3 ? 1.5 : distinctGroups.size === 2 ? 1.25 : 1.0;
    const rawSat = chosenFoods.reduce(
      (acc, f) => acc + (CONSUMABLE_MAP[f.refId]?.satiety ?? 60),
      0
    );
    const totalGain = Math.round(rawSat * comboMult);

    return (
      <div className="pn1-win-frame pn1-pethouse-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">宠物小屋</div>
          <button
            type="button"
            className="pn1-win-close-x"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
          >
            X
          </button>
        </div>

        <div className="pn1-win-cream-body pn1-pethouse-layout">
          {/* Left vertical pet roster */}
          <div className="pn1-pet-sidebar">
            <div className="pn1-pet-side-head">我的宠物</div>
            <div className="pn1-pet-side-list">
              {ownedPets.map((pt) => (
                <button
                  key={pt.uid}
                  type="button"
                  className={`pn1-pet-portrait-slot ${petItem?.uid === pt.uid ? 'active' : ''}`}
                  onClick={() => {
                    sfx.playClick();
                    setSelectedPetUid(pt.uid);
                  }}
                >
                  <ItemSpriteCell
                    item={pt}
                    size={54}
                    equipped={state.equippedPetUid === pt.uid}
                    selected={petItem?.uid === pt.uid}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Right Pet Training & 6-Slot Meal Combo (manual_宠物培养_0.jpg) */}
          {petItem && petDef ? (
            <div className="pn1-pet-main">
              <div className="pn1-pet-header-card">
                <div className="pn1-pet-big-avatar">
                  <PetAvatar petId={petDef.id} plusLevel={petItem.plusLevel} size={68} />
                </div>
                <div className="pn1-pet-title-col">
                  <div className="pn1-pet-name-box">
                    {getPetDisplayName(petDef, petItem.plusLevel)} +{petItem.plusLevel ?? 0}
                  </div>
                  <div className="pn1-pet-sat-bar">
                    <div
                      className="pn1-pet-sat-fill"
                      style={{
                        width: `${Math.min(100, Math.round(((petItem.petSatiety ?? 0) / 500) * 100))}%`,
                      }}
                    />
                    <span>饱食成长：{petItem.petSatiety ?? 0} / 500 (满500自动升+1阶)</span>
                  </div>
                </div>
                <div className="pn1-pet-head-btns">
                  {state.equippedPetUid === petItem.uid ? (
                    <button type="button" className="pn1-bronze-btn sm" onClick={onUnequipPet}>
                      休息
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="pn1-bronze-btn sm"
                      onClick={() => onEquipItem(petItem)}
                    >
                      出战
                    </button>
                  )}
                </div>
              </div>

              {/* 6-Slot Meal Combo Box (套餐) */}
              <div className="pn1-pet-meal-card">
                <div className="pn1-meal-vertical-tag">套餐</div>
                <div className="pn1-meal-slots">
                  {FOOD_GROUPS.map((grp, idx) => {
                    const fUid = mealUids[idx];
                    const fItem = fUid ? foodItems.find((f) => f.uid === fUid) : undefined;
                    return (
                      <div key={grp} className="pn1-meal-col">
                        <span className={`pn1-meal-grp ${fItem ? 'lit' : ''}`}>{grp}</span>
                        <button
                          type="button"
                          className="pn1-dark-cell"
                          onClick={() => {
                            if (fItem) {
                              const next = [...mealUids];
                              next[idx] = null;
                              setMealUids(next);
                            }
                          }}
                        >
                          {fItem && <ItemSpriteCell item={fItem} size={36} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="pn1-meal-action-col">
                  <strong className="pn1-meal-gain">+{totalGain}</strong>
                  {comboMult > 1 && <small>套餐×{comboMult}</small>}
                  <button
                    type="button"
                    className="pn1-bronze-btn sm"
                    disabled={chosenFoods.length === 0}
                    onClick={() => {
                      sfx.playSuccessFanfare();
                      onFeedPetMeal(
                        petItem.uid,
                        chosenFoods.map((f) => f.uid),
                        comboMult
                      );
                      setMealUids([null, null, null, null, null, null]);
                    }}
                  >
                    喂食
                  </button>
                </div>
              </div>

              {/* Available Foods in Bag to put into the 6 Meal Slots */}
              <div className="pn1-pet-food-strip">
                <span>点选背包食物放入套餐（不同种类组合触发套餐加成）：</span>
                <div className="pn1-food-chips">
                  {foodItems.length === 0 ? (
                    <em className="pn1-muted">背包暂无食物，可在杂货店购买饭团/拉面/鲜啤/糖果/药水。</em>
                  ) : (
                    foodItems.map((fd) => {
                      const cDef = CONSUMABLE_MAP[fd.refId];
                      return (
                        <button
                          key={fd.uid}
                          type="button"
                          className="pn1-food-pick-btn"
                          onClick={() => {
                            sfx.playClick();
                            const targetIdx = FOOD_GROUPS.indexOf(cDef?.foodGroup ?? '其他');
                            const slotIdx =
                              mealUids[targetIdx] === null
                                ? targetIdx
                                : mealUids.findIndex((x) => x === null);
                            if (slotIdx !== -1) {
                              const next = [...mealUids];
                              next[slotIdx] = fd.uid;
                              setMealUids(next);
                            }
                          }}
                        >
                          <ItemSpriteCell item={fd} size={28} />
                          <span>
                            {fd.name} (+{cDef?.satiety})
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Pet Skills Rows: 光环 / 援助 / 被动 (manual_宠物培养_0.jpg) */}
              <div className="pn1-pet-skill-rows">
                <div className="pn1-pet-sk-line">
                  <span className="pn1-pet-sk-cat">光环</span>
                  <div className="pn1-pet-sk-desc">
                    主人在场永久提升：{STAT_LABELS[petDef.auraStat]} +
                    {Math.round(petDef.auraValue * (1 + (petItem.plusLevel ?? 0) * 0.18))}
                  </div>
                </div>
                <div className="pn1-pet-sk-line">
                  <span className="pn1-pet-sk-cat">援助</span>
                  <div className="pn1-pet-sk-desc">
                    <strong>【{petDef.aidSkillName}】</strong>（触发率 {petDef.aidTriggerChance}%）：
                    {petDef.aidDesc}
                  </div>
                </div>
                <div className="pn1-pet-sk-line">
                  <span className="pn1-pet-sk-cat">进化</span>
                  <div className="pn1-pet-sk-desc">
                    三阶形态：{petDef.stageNames[0]} → +9 {petDef.stageNames[1]} → +18 {petDef.stageNames[2]}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="pn1-empty-tip">暂无宠物，可在商店购买野生宠物罐或在合成屋合成食腐秃鹰！</div>
          )}
        </div>
      </div>
    );
  };

  // ================= 6. 背包主窗口 (02_背包界面_jpg.jpg & xt_img03.jpg) =================
  const renderBackpackWindow = () => {
    return (
      <div className="pn1-win-frame pn1-backpack-win" onClick={() => setContextItemUid(null)}>
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">背包</div>
          <button
            type="button"
            className="pn1-win-close-x"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
          >
            X
          </button>
        </div>

        {/* Top Half: Dark-Slate Equipment Paperdoll (区域1, 2, 3) */}
        <div className="pn1-bag-paperdoll">
          {/* Left 4 Vertical Slots: 外套, 武器(tall), 护手, 宠物 */}
          <div className="pn1-doll-col left">
            <button
              type="button"
              className="pn1-doll-slot filled"
              onMouseEnter={() => equippedOutfitItem && setHoveredItem(equippedOutfitItem)}
              onMouseLeave={() => setHoveredItem(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dragged = state.inventory.find(
                  (i) => i.uid === e.dataTransfer.getData('text/plain')
                );
                if (dragged && dragged.kind === 'outfit') {
                  sfx.playClick();
                  onEquipItem(dragged);
                }
              }}
              onClick={() => {
                sfx.playClick();
                setWardrobeTab('codex');
                setSidePanel((p) => (p === 'wardrobe' ? 'none' : 'wardrobe'));
              }}
              title={`当前外套：${outfitDef.name} +${equippedOutfitItem?.plusLevel ?? 0}（可拖放外套至此换装）`}
            >
              {equippedOutfitItem ? (
                <ItemSpriteCell item={equippedOutfitItem} size={44} />
              ) : (
                <span className="pn1-doll-watermark">外套</span>
              )}
            </button>

            {renderPaperdollSlot('weapon', true, false)}
            {renderPaperdollSlot('bracer', false, false)}

            <button
              type="button"
              className={`pn1-doll-slot ${equippedPetItem ? 'filled' : ''}`}
              onMouseEnter={() => equippedPetItem && setHoveredItem(equippedPetItem)}
              onMouseLeave={() => setHoveredItem(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dragged = state.inventory.find(
                  (i) => i.uid === e.dataTransfer.getData('text/plain')
                );
                if (dragged && dragged.kind === 'pet') {
                  sfx.playClick();
                  onEquipItem(dragged);
                }
              }}
              onClick={() => {
                if (equippedPetItem) {
                  sfx.playClick();
                  onUnequipPet();
                }
              }}
              title={equippedPetItem ? `${equippedPetItem.name}（可拖放宠物替换 / 点击休息）` : '宠物（可将背包宠物拖放至此出战）'}
            >
              {equippedPetItem ? (
                <ItemSpriteCell item={equippedPetItem} size={44} />
              ) : (
                <span className="pn1-doll-watermark">宠物</span>
              )}
            </button>
          </div>

          {/* Center Dark Spotlight Stage with [能力框] Button & Full-Body Chibi (区域2) */}
          <div className="pn1-doll-stage">
            <button
              id="btn-toggle-ability-box"
              type="button"
              className="pn1-ability-box-btn"
              onClick={() => {
                sfx.playClick();
                setSidePanel((prev) => (prev === 'character' ? 'none' : 'character'));
              }}
            >
              能力框
            </button>
            <div className="pn1-doll-seal-ring" />
            <div className="pn1-doll-chibi-stand">
              <ChibiAvatar outfitId={outfitDef.id} size={136} />
              <div className="pn1-doll-pedestal" />
            </div>
          </div>

          {/* Right 6 Slots: Top mini [戒][饰] pair + 头盔, 盔甲, 腰带, 腿甲 (区域1) */}
          <div className="pn1-doll-col right">
            <div className="pn1-doll-jewelry-pair">
              {renderPaperdollSlot('ring', false, true)}
              {renderPaperdollSlot('amulet', false, true)}
            </div>
            {renderPaperdollSlot('helm', false, false)}
            {renderPaperdollSlot('armor', false, false)}
            {renderPaperdollSlot('belt', false, false)}
            {renderPaperdollSlot('boots', false, false)}
          </div>
        </div>

        {/* Bottom Half: Cream-Gold Panel with Roman Tabs I/II/III/IV + 10x6 Dark-Amber Grid + 4 Right Vertical Buttons */}
        <div className="pn1-win-cream-body pn1-bag-lower">
          <div className="pn1-roman-tabs">
            {(['I', 'II', 'III', 'IV'] as const).map((rom, idx) => (
              <button
                key={rom}
                type="button"
                className={`pn1-roman-tab ${bagPage === idx ? 'active' : ''}`}
                onClick={() => {
                  sfx.playClick();
                  setBagPage(idx as 0 | 1 | 2 | 3);
                }}
              >
                {rom}
              </button>
            ))}
            <span className="pn1-bag-hint">左/右键菜单 · 双击穿戴 · 拖拽穿戴或宝石拖至装备镶嵌</span>
          </div>

          <div className="pn1-bag-grid-and-actions">
            {/* Exact 10x6 = 60 Dark-Amber Square Cells */}
            <div className="pn1-amber-grid cols-10" style={{ position: 'relative' }}>
              {Array.from({ length: 60 }).map((_, idx) => {
                const it = pageSlice[idx];
                return (
                  <button
                    key={it ? it.uid : `empty_${idx}`}
                    type="button"
                    draggable={Boolean(it)}
                    onDragStart={(e) => {
                      if (it) {
                        e.dataTransfer.setData('text/plain', it.uid);
                      }
                    }}
                    onDragOver={(e) => {
                      if (it && it.kind === 'equip' && !it.unidentified) {
                        e.preventDefault();
                      }
                    }}
                    onDrop={(e) => {
                      if (!it || it.kind !== 'equip' || it.unidentified) return;
                      e.preventDefault();
                      const dragged = state.inventory.find(
                        (x) => x.uid === e.dataTransfer.getData('text/plain')
                      );
                      if (dragged && dragged.kind === 'gem') {
                        sfx.playClick();
                        setPendingGemInlay({ equip: it, gem: dragged });
                      }
                    }}
                    className={`pn1-dark-cell ${it && contextItemUid === it.uid ? 'active' : ''}`}
                    onMouseEnter={() => it && setHoveredItem(it)}
                    onMouseLeave={() => setHoveredItem(null)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!it) return;
                      sfx.playClick();
                      setContextItemUid((prev) => (prev === it.uid ? null : it.uid));
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!it) {
                        setContextItemUid(null);
                        return;
                      }
                      sfx.playClick();
                      if (mode === 'forge' && it.kind === 'equip' && !it.unidentified) {
                        setSelectedForgeUid(it.uid);
                      }
                      setContextItemUid((prev) => (prev === it.uid ? null : it.uid));
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (!it) return;
                      sfx.playClick();
                      setContextItemUid(null);
                      if (it.unidentified) onAppraiseItem(it.uid);
                      else if (it.kind === 'outfit' || it.kind === 'equip' || it.kind === 'pet')
                        onEquipItem(it);
                      else if (it.kind === 'consumable') onUseConsumable(it);
                    }}
                  >
                    {it && (
                      <ItemSpriteCell
                        item={it}
                        size={35}
                        selected={contextItemUid === it.uid}
                      />
                    )}
                  </button>
                );
              })}

              {/* Authentic 2011 Gem Drag-to-Inlay Confirmation Dialog (xt_img14.jpg: 提示 确定镶嵌？) */}
              {pendingGemInlay && (
                <div
                  className="pn1-inlay-confirm-dialog"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="pn1-win-titlebar">
                    <div className="pn1-win-gold-tab">提示</div>
                  </div>
                  <div className="pn1-win-cream-body pn1-inlay-confirm-body">
                    确定镶嵌【{pendingGemInlay.gem.name}】至【{pendingGemInlay.equip.name}】？
                  </div>
                  <div className="pn1-win-dark-footer">
                    <button
                      type="button"
                      className="pn1-bronze-btn sm"
                      onClick={() => {
                        sfx.playSuccessFanfare();
                        onInlayGem(pendingGemInlay.equip.uid, pendingGemInlay.gem.uid);
                        setPendingGemInlay(null);
                      }}
                    >
                      确定
                    </button>
                    <button
                      type="button"
                      className="pn1-bronze-btn sm"
                      onClick={() => {
                        sfx.playClick();
                        setPendingGemInlay(null);
                      }}
                    >
                      取消
                    </button>
                  </div>
                </div>
              )}

              {/* Authentic 2011 Black Context Menu (xt_img18.jpg) */}
              {contextItem && (
                <div
                  className="pn1-black-context-menu"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="pn1-ctx-title" style={{ color: RARITY_COLOR_HEX[contextItem.rarity] }}>
                    {contextItem.name}
                  </div>
                  {contextItem.unidentified ? (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playSuccessFanfare();
                        onAppraiseItem(contextItem.uid);
                        setContextItemUid(null);
                      }}
                    >
                      装备鉴定
                    </button>
                  ) : (
                    <>
                      {(contextItem.kind === 'equip' ||
                        contextItem.kind === 'outfit' ||
                        contextItem.kind === 'pet') && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            onEquipItem(contextItem);
                            setContextItemUid(null);
                          }}
                        >
                          {contextItem.kind === 'outfit'
                            ? '外套装备'
                            : contextItem.kind === 'pet'
                              ? '宠物出战'
                              : '装备穿戴'}
                        </button>
                      )}
                      {contextItem.kind === 'consumable' && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            onUseConsumable(contextItem);
                            setContextItemUid(null);
                          }}
                        >
                          使用道具
                        </button>
                      )}
                      {contextItem.kind === 'equip' && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            setSelectedForgeUid(contextItem.uid);
                            onSwitchMode('forge');
                            setContextItemUid(null);
                          }}
                        >
                          铸造强化
                        </button>
                      )}
                      {contextItem.kind === 'outfit' && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            onStoreInWardrobe(contextItem.uid);
                            setSidePanel('wardrobe');
                            setWardrobeTab('stored');
                            setContextItemUid(null);
                          }}
                        >
                          放入衣柜
                        </button>
                      )}
                      {contextItem.kind === 'pet' && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            setSelectedPetUid(contextItem.uid);
                            onSwitchMode('pets');
                            setContextItemUid(null);
                          }}
                        >
                          宠物喂养
                        </button>
                      )}
                      {contextItem.kind === 'gem' && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playClick();
                            setForgeTab('gem');
                            onSwitchMode('forge');
                            setContextItemUid(null);
                          }}
                        >
                          宝石镶嵌
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      sfx.playClick();
                      onSellItem(contextItem);
                      setContextItemUid(null);
                    }}
                  >
                    物品出售 (+{contextItem.synthValue * 18}石)
                  </button>
                </div>
              )}
            </div>

            {/* Right Vertical Column of 4 Gold Buttons (区域6: 快速合成 / 全部鉴定 / 全部出售 / 我的衣柜) */}
            <div className="pn1-bag-side-btns">
              <button
                id="btn-bag-quick-synth"
                type="button"
                className="pn1-gold-tall-btn"
                onClick={() => {
                  sfx.playClick();
                  onOpenQuickSynthesis();
                }}
              >
                快速
                <br />
                合成
              </button>
              <button
                id="btn-bag-appraise-all"
                type="button"
                className="pn1-gold-tall-btn"
                onClick={() => {
                  sfx.playSuccessFanfare();
                  onAppraiseAll();
                }}
              >
                全部
                <br />
                鉴定
              </button>
              <button
                id="btn-bag-sell-all"
                type="button"
                className="pn1-gold-tall-btn"
                onClick={() => {
                  sfx.playClick();
                  onBulkSellLowGear();
                }}
              >
                全部
                <br />
                出售
              </button>
              <button
                id="btn-bag-my-wardrobe"
                type="button"
                className="pn1-gold-tall-btn"
                onClick={() => {
                  sfx.playClick();
                  setWardrobeTab('stored');
                  setSidePanel((p) => (p === 'wardrobe' ? 'none' : 'wardrobe'));
                }}
              >
                我的
                <br />
                衣柜
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Hover Tooltip Overlay (Authentic 2011 Dark Translucent Tooltip)
  const renderHoverTooltip = () => {
    if (!hoveredItem) return null;
    const oDef = hoveredItem.kind === 'outfit' ? OUTFIT_MAP[hoveredItem.refId] : undefined;
    const pDef = hoveredItem.kind === 'pet' ? PET_MAP[hoveredItem.refId] : undefined;
    const cDef = hoveredItem.kind === 'consumable' ? CONSUMABLE_MAP[hoveredItem.refId] : undefined;
    const gDef = hoveredItem.kind === 'gem' ? GEM_MAP[hoveredItem.refId] : undefined;

    return (
      <div className="pn1-floating-tooltip">
        <div className="pn1-tt-head" style={{ color: RARITY_COLOR_HEX[hoveredItem.rarity] }}>
          {hoveredItem.name}
          {(hoveredItem.plusLevel ?? 0) > 0 && ` +${hoveredItem.plusLevel}`}
          {(hoveredItem.enhanceLevel ?? 0) > 0 && ` +${hoveredItem.enhanceLevel}`}
        </div>
        <div className="pn1-tt-sub">
          {RARITY_LABEL[hoveredItem.rarity]} · 合成价值 {hoveredItem.synthValue}
          {hoveredItem.levelReq ? ` · 需求等级 Lv.${hoveredItem.levelReq}` : ''}
        </div>

        {hoveredItem.unidentified && (
          <div className="pn1-tt-warn">未鉴定装备：点击【装备鉴定】或右侧【全部鉴定】揭晓属性！</div>
        )}

        {hoveredItem.kind === 'equip' && !hoveredItem.unidentified && (
          <div className="pn1-tt-stats">
            {hoveredItem.baseStatType && (
              <div>
                基础{STAT_LABELS[hoveredItem.baseStatType]}：+
                {Math.round(
                  (hoveredItem.baseStatVal ?? 0) * (1 + (hoveredItem.enhanceLevel ?? 0) * 0.14)
                )}
              </div>
            )}
            {hoveredItem.enchantBonus && (
              <div className="pn1-tt-enchant">
                [附魔] {STAT_LABELS[hoveredItem.enchantBonus.stat]} +{hoveredItem.enchantBonus.value}
              </div>
            )}
            {hoveredItem.affixes?.map((af) => (
              <div key={af.id} className="pn1-tt-affix">
                ◆ {STAT_LABELS[af.stat]} +{af.value}
              </div>
            ))}
            {(hoveredItem.maxSockets ?? 0) > 0 && (
              <div className="pn1-tt-sockets">
                镶嵌孔 ({hoveredItem.gems?.length ?? 0}/{hoveredItem.maxSockets})
                {hoveredItem.gems?.map((gid, i) => (
                  <div key={i} style={{ color: '#6ee7b7' }}>
                    ● {GEM_MAP[gid]?.name}
                  </div>
                ))}
              </div>
            )}
            {hoveredItem.setId && EQUIP_SETS[hoveredItem.setId] && (
              <div className="pn1-tt-set">
                <strong>{EQUIP_SETS[hoveredItem.setId].name}</strong>
                <div>{EQUIP_SETS[hoveredItem.setId].twoPieceDesc}</div>
                <div>{EQUIP_SETS[hoveredItem.setId].fourPieceDesc}</div>
              </div>
            )}
          </div>
        )}

        {oDef && (
          <div className="pn1-tt-stats">
            <div>
              力量 +{oDef.baseStr} ({oDef.strGrowth}) · 敏捷 +{oDef.baseAgi} ({oDef.agiGrowth}) · 耐力 +{oDef.baseSta} ({oDef.staGrowth})
            </div>
            <div style={{ color: '#fde047' }}>
              隐藏BMV：力{oDef.bmvStr} / 敏{oDef.bmvAgi} / 耐{oDef.bmvSta}
            </div>
            <div style={{ color: '#86efac' }}>{oDef.specialtyBonusDesc}</div>
          </div>
        )}

        {pDef && (
          <div className="pn1-tt-stats">
            <div>光环：{STAT_LABELS[pDef.auraStat]} +{pDef.auraValue}</div>
            <div style={{ color: '#93c5fd' }}>【{pDef.aidSkillName}】{pDef.aidDesc}</div>
          </div>
        )}

        {cDef && <div className="pn1-tt-desc">{cDef.desc}</div>}
        {gDef && (
          <div className="pn1-tt-desc">
            镶嵌属性：{STAT_LABELS[gDef.stat]} +{gDef.value}
          </div>
        )}
      </div>
    );
  };

  // ================= DUAL-WINDOW DESKTOP LAYOUT =================
  if (mode === 'pets') {
    return (
      <div className="pn1-dual-desktop">
        {renderPetHouseWindow()}
        {renderHoverTooltip()}
      </div>
    );
  }

  if (mode === 'codex') {
    return (
      <div className="pn1-dual-desktop">
        {renderWardrobeWindow(false)}
        {renderBackpackWindow()}
        {renderHoverTooltip()}
      </div>
    );
  }

  if (mode === 'character') {
    return (
      <div className="pn1-dual-desktop">
        {renderCharacterAttributeWindow(false)}
        {renderBackpackWindow()}
        {renderHoverTooltip()}
      </div>
    );
  }

  if (mode === 'forge') {
    return (
      <div className="pn1-dual-desktop">
        {renderForgeWindow()}
        {renderBackpackWindow()}
        {renderHoverTooltip()}
      </div>
    );
  }

  if (mode === 'shop') {
    return (
      <div className="pn1-dual-desktop">
        {renderShopWindow()}
        {renderBackpackWindow()}
        {renderHoverTooltip()}
      </div>
    );
  }

  // Default: Bag mode (with optional side-by-side Character [能力框] or Wardrobe [我的衣柜])
  return (
    <div className="pn1-dual-desktop">
      {sidePanel === 'character' && renderCharacterAttributeWindow(true)}
      {sidePanel === 'wardrobe' && renderWardrobeWindow(true)}
      {renderBackpackWindow()}
      {renderHoverTooltip()}
    </div>
  );
};
