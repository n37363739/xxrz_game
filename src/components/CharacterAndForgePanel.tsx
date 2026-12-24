import { InventoryGrid } from "./InventoryGrid";
import { EquipComparison } from "./EquipComparison";
import { ItemIcon } from "./ItemIcon";
import React, { useState } from 'react';
import {
  CONSUMABLES,
  CONSUMABLE_MAP,
  EQUIP_SLOT_LABELS,
  GEM_MAP,
  PET_MAP,
  STAT_LABELS,
} from '../data/itemsAndPets';
import { OUTFITS, OUTFIT_MAP } from '../data/outfits';
import { expForNextLevel } from '../engine/statsAndSynth';
import type {
  ComputedStats,
  EquipSlot,
  GameState,
  InventoryItem,
} from '../types/game';
import { ChibiAvatar } from './ChibiAvatar';

interface CharacterAndForgePanelProps {
  state: GameState;
  stats: ComputedStats;
  initialSubTab?: 'bag' | 'forge' | 'shop' | 'codex';
  onEquipItem: (item: InventoryItem) => void;
  onUnequipSlot: (slot: EquipSlot) => void;
  onUnequipPet: () => void;
  onUseConsumable: (item: InventoryItem) => void;
  onQuickSynth: (uid: string) => void;
  onSellItem: (item: InventoryItem) => void;
  onEnhanceEquip: (equipUid: string) => void;
  onToggleAffixLock: (equipUid: string, affixId: string) => void;
  onRecastEquip: (equipUid: string) => void;
  onDrillSocket: (equipUid: string) => void;
  onInlayGem: (equipUid: string, gemItemUid: string) => void;
  onRemoveGem: (equipUid: string, gemIndex: number) => void;
  onBuyShopItem: (kind: 'consumable' | 'gem', refId: string, price: number, currency: 'stones' | 'coupons') => void;
}

const RARITY_COLORS: Record<string, string> = {
  gray: '#9e9e9e',
  blue: '#2998e5',
  orange: '#f08524',
  gold: '#e6b422',
};

export const CharacterAndForgePanel: React.FC<CharacterAndForgePanelProps> = ({
  state,
  stats,
  initialSubTab = 'bag',
  onEquipItem,
  onUnequipSlot,
  onUnequipPet,
  onUseConsumable,
  onQuickSynth,
  onSellItem,
  onEnhanceEquip,
  onToggleAffixLock,
  onRecastEquip,
  onDrillSocket,
  onInlayGem,
  onRemoveGem,
  onBuyShopItem,
}) => {
  const [subTab, setSubTab] = useState<'bag' | 'forge' | 'shop' | 'codex'>(initialSubTab);
  const [bagFilter, setBagFilter] = useState<'all' | 'outfit' | 'equip' | 'pet' | 'other'>('all');
  const [selectedForgeUid, setSelectedForgeUid] = useState<string>(() => {
    return state.equippedGear.weapon ?? state.inventory.find((i) => i.kind === 'equip')?.uid ?? '';
  });

  const equippedOutfitItem =
    state.inventory.find((i) => i.uid === state.equippedOutfitUid) ??
    state.inventory.find((i) => i.kind === 'outfit');
  const outfitDef = OUTFIT_MAP[equippedOutfitItem?.refId ?? 'little_jun'] ?? OUTFITS[0];
  const equippedPetItem = state.equippedPetUid
    ? state.inventory.find((i) => i.uid === state.equippedPetUid)
    : undefined;
  const petDef = equippedPetItem ? PET_MAP[equippedPetItem.refId] : undefined;

  const equippedUidSet = new Set<string>([
    state.equippedOutfitUid,
    ...(state.equippedPetUid ? [state.equippedPetUid] : []),
    ...(Object.values(state.equippedGear).filter(Boolean) as string[]),
  ]);

  const filteredBag = state.inventory.filter((it) => {
    if (bagFilter === 'all') return true;
    if (bagFilter === 'other') return it.kind === 'consumable' || it.kind === 'gem';
    return it.kind === bagFilter;
  });

  const allEquips = state.inventory.filter((i) => i.kind === 'equip');
  const targetForgeEq =
    allEquips.find((e) => e.uid === selectedForgeUid) ?? allEquips[0] ?? null;

  const bagGems = state.inventory.filter((i) => i.kind === 'gem' && i.count > 0);
  const countMaterial = (refId: string) =>
    state.inventory
      .filter((i) => i.kind === 'consumable' && i.refId === refId)
      .reduce((acc, cur) => acc + cur.count, 0);

  return (
    <div className="panel-two-col character-layout">
      {/* Left Column: Authentic Character Paperdoll & BMV Stat Breakdown */}
      <div className="paperdoll-card">
        <div className="paperdoll-header">
          <div>
            <h3>
              {state.playerName}{' '}
              <span className="rarity-badge" style={{ background: RARITY_COLORS[outfitDef.rarity] }}>
                {outfitDef.name} +{equippedOutfitItem?.plusLevel ?? 0}
              </span>
            </h3>
            <p className="muted-sub">
              {outfitDef.title} · 武器专精：{outfitDef.weaponPreference === 'sharp' ? '利刃' : outfitDef.weaponPreference === 'blunt' ? '重器' : '拳套'} · 战力 <strong>{stats.combatPower}</strong>
            </p>
          </div>
          <div className="exp-pill">
            Lv.{state.level} ({state.exp}/{expForNextLevel(state.level)} EXP)
          </div>
        </div>

        {/* 8-Slot Equipment Paperdoll + Center Q-Chibi */}
        <div className="paperdoll-stage">
          <div className="equip-col">
            {(['weapon', 'helm', 'armor', 'cloak'] as EquipSlot[]).map((slot) => {
              const uid = state.equippedGear[slot];
              const item = uid ? state.inventory.find((i) => i.uid === uid) : undefined;
              return (
                <div
                  key={slot}
                  className={`equip-slot-box ${item ? `rarity-${item.rarity}` : ''}`}
                  onClick={() => {
                    if (item) {
                      setSelectedForgeUid(item.uid);
                      setSubTab('forge');
                    }
                  }}
                  title={item ? '点击前往铁匠铺强化/洗炼，右键或点卸下按钮卸下' : EQUIP_SLOT_LABELS[slot].name}
                >
                  <ItemIcon item={slot} size={28} />
                  <div className="slot-meta">
                    <span className="slot-title">
                      {item ? `${item.name} ${(item.enhanceLevel ?? 0) > 0 ? `+${item.enhanceLevel}` : ''}` : EQUIP_SLOT_LABELS[slot].name}
                    </span>
                    {item && (
                      <button
                        type="button"
                        className="tiny-link-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnequipSlot(slot);
                        }}
                      >
                        卸下
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="paperdoll-center">
            <ChibiAvatar outfitId={outfitDef.id} size={132} />
            <div className="specialty-banner">{outfitDef.specialtyBonusDesc}</div>
            <div className="pet-companion-slot">
              {petDef ? (
                <span>
                  <ItemIcon item={petDef.id} size={26} /> 出战灵宠：<strong>{petDef.name}</strong> +{equippedPetItem?.plusLevel ?? 0}（{petDef.aidSkillName}）{' '}
                  <button
                    id="btn-unequip-pet"
                    type="button"
                    className="tiny-link-btn"
                    onClick={onUnequipPet}
                  >
                    休息
                  </button>
                </span>
              ) : (
                <span className="muted-sub">未携带出战灵宠（在右侧背包点击出战）</span>
              )}
            </div>
          </div>

          <div className="equip-col">
            {(['bracer', 'belt', 'boots', 'amulet'] as EquipSlot[]).map((slot) => {
              const uid = state.equippedGear[slot];
              const item = uid ? state.inventory.find((i) => i.uid === uid) : undefined;
              return (
                <div
                  key={slot}
                  className={`equip-slot-box ${item ? `rarity-${item.rarity}` : ''}`}
                  onClick={() => {
                    if (item) {
                      setSelectedForgeUid(item.uid);
                      setSubTab('forge');
                    }
                  }}
                >
                  <ItemIcon item={slot} size={28} />
                  <div className="slot-meta">
                    <span className="slot-title">
                      {item ? `${item.name} ${(item.enhanceLevel ?? 0) > 0 ? `+${item.enhanceLevel}` : ''}` : EQUIP_SLOT_LABELS[slot].name}
                    </span>
                    {item && (
                      <button
                        type="button"
                        className="tiny-link-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnequipSlot(slot);
                        }}
                      >
                        卸下
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Authentic BMV Primary & 16pt=1% Secondary Stats Grid */}
        <div className="bmv-stats-panel">
          <div className="bmv-pillars">
            <div className="bmv-box" title={`外套力量BMV=${outfitDef.bmvStr}：每${outfitDef.bmvStr}点力量提升1%攻击力与格挡`}>
              <span className="bmv-label">力量 {stats.str}</span>
              <span className="bmv-sub">BMV {outfitDef.bmvStr} → 攻击+{stats.strMultPct}%</span>
            </div>
            <div className="bmv-box" title={`外套敏捷BMV=${outfitDef.bmvAgi}：每${outfitDef.bmvAgi}点敏捷提升1%攻速与闪避`}>
              <span className="bmv-label">敏捷 {stats.agi}</span>
              <span className="bmv-sub">BMV {outfitDef.bmvAgi} → 速度+{stats.agiMultPct}%</span>
            </div>
            <div className="bmv-box" title={`外套耐力BMV=${outfitDef.bmvSta}：每${outfitDef.bmvSta}点耐力提升1%生命与查克拉`}>
              <span className="bmv-label">耐力 {stats.sta}</span>
              <span className="bmv-sub">BMV {outfitDef.bmvSta} → 血蓝+{stats.staMultPct}%</span>
            </div>
          </div>

          <div className="secondary-stats-grid">
            <div>攻击力：<strong>{stats.minAtk} ~ {stats.maxAtk}</strong></div>
            <div>攻速倍率：<strong>{stats.speed}</strong></div>
            <div>最大生命：<strong>{stats.hp}</strong></div>
            <div>最大查克拉：<strong>{stats.chakra}</strong></div>
            <div>命中：<strong>{stats.hit}</strong> ({(stats.hit / 16).toFixed(1)}%)</div>
            <div>闪避：<strong>{stats.dodge}</strong> ({(stats.dodge / 16).toFixed(1)}%)</div>
            <div>暴击：<strong>{stats.crit}</strong> ({(stats.crit / 16).toFixed(1)}%)</div>
            <div>韧性：<strong>{stats.const}</strong> ({(stats.const / 16).toFixed(1)}%)</div>
            <div>破击：<strong>{stats.pierce}</strong> ({(stats.pierce / 16).toFixed(1)}%)</div>
            <div>格挡：<strong>{stats.block}</strong> ({(stats.block / 16).toFixed(1)}%)</div>
            <div>防御：<strong>{stats.def}</strong></div>
            <div>破防：<strong>{stats.defBreak}</strong></div>
          </div>
        </div>
      </div>

      {/* Right Column: Sub-tabs for Bag / Blacksmith Forge / Shop / Outfit Codex */}
      <div className="right-work-card">
        <div className="subtab-bar">
          <button
            id="subtab-bag"
            type="button"
            className={`subtab-btn ${subTab === 'bag' ? 'active' : ''}`}
            onClick={() => setSubTab('bag')}
          >
            🎒 行囊背包 ({state.inventory.length})
          </button>
          <button
            id="subtab-forge"
            type="button"
            className={`subtab-btn ${subTab === 'forge' ? 'active' : ''}`}
            onClick={() => setSubTab('forge')}
          >
            ⚒️ 铁匠铺（强化/洗炼/镶嵌）
          </button>
          <button
            id="subtab-shop"
            type="button"
            className={`subtab-btn ${subTab === 'shop' ? 'active' : ''}`}
            onClick={() => setSubTab('shop')}
          >
            🏮 木叶杂货铺
          </button>
          <button
            id="subtab-codex"
            type="button"
            className={`subtab-btn ${subTab === 'codex' ? 'active' : ''}`}
            onClick={() => setSubTab('codex')}
          >
            📖 外套图鉴 ({state.collectedOutfitIds.length}/{OUTFITS.length})
          </button>
        </div>

        {/* 1. BAG VIEW */}
        {subTab === 'bag' && (
          <div className="bag-section">
            <div className="filter-row">
              {(
                [
                  ['all', '全部'],
                  ['outfit', '外套变身'],
                  ['equip', '武器防具'],
                  ['pet', '通灵灵宠'],
                  ['other', '秘药/宝石/材料'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={`chip-btn ${bagFilter === k ? 'active' : ''}`}
                  onClick={() => setBagFilter(k)}
                >
                  {label}
                </button>
              ))}
            </div>

            <InventoryGrid key={bagFilter} items={filteredBag} equipped={equippedUidSet}>
              {(item) => {
                const isEquipped = equippedUidSet.has(item.uid);
                const cDef = item.kind === 'consumable' ? CONSUMABLE_MAP[item.refId] : undefined;
                const oDef = item.kind === 'outfit' ? OUTFIT_MAP[item.refId] : undefined;
                const pDef = item.kind === 'pet' ? PET_MAP[item.refId] : undefined;

                return (
                  <div key={item.uid} className={`bag-item-row rarity-border-${item.rarity}`}>
                    <div className="bag-item-info">
                      <div className="bag-item-title">
                        <ItemIcon item={item} size={42} />
                        <strong>
                          {item.name}
                          {(item.plusLevel ?? 0) > 0 ? ` +${item.plusLevel}` : ''}
                          {(item.enhanceLevel ?? 0) > 0 ? ` [强+${item.enhanceLevel}]` : ''}
                        </strong>
                        {item.count > 1 && <span className="stack-badge">×{item.count}</span>}
                        <span className="synth-val-tag">合成价值 {item.synthValue}</span>
                        {isEquipped && <span className="equipped-tag">装备中</span>}
                      </div>

                      {item.kind === 'outfit' && oDef && (
                        <div className="bag-item-desc">
                          BMV 力{oDef.bmvStr}/敏{oDef.bmvAgi}/耐{oDef.bmvSta} · {oDef.specialtyBonusDesc}
                        </div>
                      )}
                      {item.kind === 'equip' && (
                        <div className="bag-item-desc">
                          {item.slot ? EQUIP_SLOT_LABELS[item.slot].name : ''} · 主属性{' '}
                          {item.baseStatType ? STAT_LABELS[item.baseStatType] : ''} +{item.baseStatVal}
                          {item.affixes && item.affixes.length > 0 && (
                            <span>
                              {' '}
                              | 词条：
                              {item.affixes.map((af) => `${STAT_LABELS[af.stat]}+${af.value}`).join('，')}
                            </span>
                          )}
                          {item.gems && item.gems.length > 0 && (
                            <span> | 已镶嵌 {item.gems.length} 颗宝石</span>
                          )}
                        </div>
                      )}
                      {item.kind === 'pet' && pDef && (
                        <div className="bag-item-desc">
                          【{pDef.aidSkillName}】({pDef.aidTriggerChance}%触发) · 光环：{STAT_LABELS[pDef.auraStat]} +{pDef.auraValue}
                        </div>
                      )}
                      {cDef && <div className="bag-item-desc">{cDef.desc}</div>}
                      {item.kind === 'gem' && GEM_MAP[item.refId] && (
                        <div className="bag-item-desc">
                          可镶嵌于装备孔位：{STAT_LABELS[GEM_MAP[item.refId].stat]} +{GEM_MAP[item.refId].value}
                        </div>
                      )}
                    </div>

                    {!isEquipped && <EquipComparison item={item} state={state} stats={stats} />}
                    <div className="bag-item-actions">
                      {!isEquipped && <button type="button" className="action-btn" onClick={() => onQuickSynth(item.uid)}>快速合成</button>}
                      {(item.kind === 'outfit' || item.kind === 'equip' || item.kind === 'pet') && !isEquipped && (
                        <button
                          type="button"
                          className="action-btn primary"
                          onClick={() => onEquipItem(item)}
                        >
                          {item.kind === 'pet' ? '出战' : '穿戴'}
                        </button>
                      )}
                      {item.kind === 'pet' && isEquipped && (
                        <button
                          type="button"
                          className="action-btn"
                          onClick={onUnequipPet}
                        >
                          休息
                        </button>
                      )}
                      {item.kind === 'equip' && (
                        <button
                          type="button"
                          className="action-btn"
                          onClick={() => {
                            setSelectedForgeUid(item.uid);
                            setSubTab('forge');
                          }}
                        >
                          锻造
                        </button>
                      )}
                      {item.kind === 'consumable' &&
                        (cDef?.category === 'medicine' || cDef?.category === 'box' || item.refId === 'icha_volume') && (
                          <button
                            type="button"
                            className="action-btn primary"
                            onClick={() => onUseConsumable(item)}
                          >
                            使用
                          </button>
                        )}
                      {!isEquipped && (
                        <button
                          type="button"
                          className="action-btn subtle"
                          onClick={() => { if (window.confirm(`出售一件【${item.name}】获得 ${item.synthValue * 18} 石子？`)) onSellItem(item); }}
                        >
                          出售一件 · {item.synthValue * 18} 石子
                        </button>
                      )}
                    </div>
                  </div>
                );
              }}
            </InventoryGrid>
          </div>
        )}

        {/* 2. BLACKSMITH FORGE VIEW */}
        {subTab === 'forge' && (
          <div className="forge-section">
            <div className="forge-materials-bar">
              <span>🪨 天外陨铁：<strong>{countMaterial('enhance_stone')}</strong></span>
              <span>📜 洗炼灵符：<strong>{countMaterial('recast_talisman')}</strong></span>
              <span>🔩 金刚打孔锥：<strong>{countMaterial('socket_drill')}</strong></span>
            </div>

            <div className="forge-selector-row">
              <label htmlFor="forge-select">选择打磨装备：</label>
              <select
                id="forge-select"
                value={targetForgeEq?.uid ?? ''}
                onChange={(e) => setSelectedForgeUid(e.target.value)}
              >
                {allEquips.map((eq) => (
                  <option key={eq.uid} value={eq.uid}>
                    {equippedUidSet.has(eq.uid) ? '[已穿戴] ' : ''}
                    {eq.name} (+{eq.enhanceLevel ?? 0})
                  </option>
                ))}
              </select>
            </div>

            {targetForgeEq ? (
              <div className="forge-workbench">
                {/* Enhance Block */}
                <div className="forge-card-block">
                  <h4>① 强化精炼（当前 +{targetForgeEq.enhanceLevel ?? 0} / 最高 +16）</h4>
                  <p className="muted-sub">
                    每+1提升装备主属性 14%！消耗 1 颗天外陨铁 +{' '}
                    {400 + (targetForgeEq.enhanceLevel ?? 0) * 320} 石子
                  </p>
                  <button
                    id="btn-enhance-equip"
                    type="button"
                    className="action-btn primary"
                    onClick={() => onEnhanceEquip(targetForgeEq.uid)}
                  >
                    ⚒️ 强化至 +{Math.min(16, (targetForgeEq.enhanceLevel ?? 0) + 1)}
                  </button>
                </div>

                {/* Recast with Lock Block */}
                <div className="forge-card-block">
                  <h4>② 词条洗炼（支持锁定心仪词条！）</h4>
                  {targetForgeEq.affixes && targetForgeEq.affixes.length > 0 ? (
                    <>
                      <div className="affix-lock-list">
                        {targetForgeEq.affixes.map((af) => (
                          <div key={af.id} className="affix-lock-item">
                            <span>
                              {STAT_LABELS[af.stat]} <strong>+{af.value}</strong>
                            </span>
                            <button
                              type="button"
                              className={`chip-btn ${af.locked ? 'active' : ''}`}
                              onClick={() => onToggleAffixLock(targetForgeEq.uid, af.id)}
                            >
                              {af.locked ? '🔒 已锁定' : '🔓 未锁'}
                            </button>
                          </div>
                        ))}
                      </div>
                      <button
                        id="btn-recast-equip"
                        type="button"
                        className="action-btn primary"
                        onClick={() => onRecastEquip(targetForgeEq.uid)}
                      >
                        📜 消耗洗炼灵符重铸词条
                      </button>
                    </>
                  ) : (
                    <p className="muted-sub">白色无词条装备无法洗炼，请先在合成屋熔炼出1S~4S装备。</p>
                  )}
                </div>

                {/* Socket & Gem Inlay Block */}
                <div className="forge-card-block">
                  <h4>
                    ③ 打孔与宝石镶嵌（孔位 {targetForgeEq.maxSockets ?? 1} / 3）
                  </h4>
                  <div className="socket-slots-row">
                    {Array.from({ length: targetForgeEq.maxSockets ?? 1 }).map((_, idx) => {
                      const gId = targetForgeEq.gems?.[idx];
                      const gDef = gId ? GEM_MAP[gId] : undefined;
                      return (
                        <div key={idx} className="gem-socket-pill">
                          {gDef ? (
                            <>
                              <span style={{ color: gDef.color }}>◆ {gDef.name} (+{gDef.value})</span>
                              <button
                                type="button"
                                className="tiny-link-btn"
                                onClick={() => onRemoveGem(targetForgeEq.uid, idx)}
                              >
                                摘除
                              </button>
                            </>
                          ) : (
                            <span className="muted-sub">◇ 空宝石孔 #{idx + 1}</span>
                          )}
                        </div>
                      );
                    })}
                    {(targetForgeEq.maxSockets ?? 1) < 3 && (
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => onDrillSocket(targetForgeEq.uid)}
                      >
                        🔩 打孔扩槽
                      </button>
                    )}
                  </div>

                  {bagGems.length > 0 ? (
                    <div className="gem-pick-row">
                      {bagGems.map((gm) => (
                        <button
                          key={gm.uid}
                          type="button"
                          className="chip-btn"
                          onClick={() => onInlayGem(targetForgeEq.uid, gm.uid)}
                        >
                          镶嵌 {gm.name} (×{gm.count})
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="muted-sub">行囊暂无闲置宝石，可在木叶杂货铺或副本中获取。</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="muted-sub">当前没有任何装备可供打磨。</p>
            )}
          </div>
        )}

        {/* 3. KONOHA BOUTIQUE SHOP */}
        {subTab === 'shop' && (
          <div className="shop-grid">
            {CONSUMABLES.filter((c) => c.id !== 'icha_volume').map((c) => (
              <div key={c.id} className={`shop-card rarity-border-${c.rarity}`}>
                <div className="shop-card-top">
                  <ItemIcon item={c.id} size={46} />
                  <div>
                    <strong>{c.name}</strong>
                    <span className="synth-val-tag">价值 {c.synthValue}</span>
                  </div>
                </div>
                <p className="shop-desc">{c.desc}</p>
                <div className="shop-buy-row">
                  <button
                    type="button"
                    className="action-btn primary"
                    onClick={() => onBuyShopItem('consumable', c.id, c.priceStones, 'stones')}
                  >
                    🪙 {c.priceStones} 石子购买
                  </button>
                  {c.priceStones >= 1500 && (
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() =>
                        onBuyShopItem('consumable', c.id, Math.max(20, Math.round(c.priceStones / 35)), 'coupons')
                      }
                    >
                      🎟️ {Math.max(20, Math.round(c.priceStones / 35))} 礼券兑换
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 4. OUTFIT COLLECTION CODEX */}
        {subTab === 'codex' && (
          <div className="codex-section">
            <div className="codex-banner">
              已点亮 <strong>{state.collectedOutfitIds.length}</strong> / {OUTFITS.length} 套忍者死神外套，当前提供全图鉴永久加成：
              <strong> 力量/敏捷/耐力 +{state.collectedOutfitIds.length * 3}</strong>！
            </div>
            <div className="codex-grid">
              {OUTFITS.map((o) => {
                const owned = state.collectedOutfitIds.includes(o.id);
                return (
                  <div
                    key={o.id}
                    className={`codex-card rarity-border-${o.rarity} ${owned ? 'owned' : 'locked'}`}
                  >
                    <ChibiAvatar outfitId={o.id} size={68} />
                    <div className="codex-meta">
                      <strong>
                        {o.name} {owned ? '✓' : '🔒'}
                      </strong>
                      <span className="codex-bmv">
                        BMV 力{o.bmvStr} / 敏{o.bmvAgi} / 耐{o.bmvSta}
                      </span>
                      <span className="codex-spec">{o.specialtyBonusDesc}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
