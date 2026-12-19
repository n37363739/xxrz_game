import React, { useState } from 'react';
import { BLOODLINES, STAT_LABELS, ZANPAKUTOS } from '../data/itemsAndPets';
import type { GameState, StatKey } from '../types/game';
import { ChibiAvatar } from './ChibiAvatar';

interface PN2SystemsPanelProps {
  state: GameState;
  onAwakenOrSelectBloodline: (bloodlineId: string) => void;
  onUpgradeBloodline: (bloodlineId: string) => void;
  onDrawBloodsoul: () => void;
  onRemoveBloodsoul: (uid: string) => void;
  onSelectZanpakuto: (zanId: string) => void;
  onUpgradeZanSpirit: () => void;
  onToggleZanAffixLock: (affixId: string) => void;
  onRefineZanpakuto: () => void;
  onUpgradeBankai: () => void;
  onInlayBankaiCrystal: (slot: number) => void;
  onRecruitHomesteadWorker: () => void;
  onHarvestHomestead: () => void;
}

export const PN2SystemsPanel: React.FC<PN2SystemsPanelProps> = ({
  state,
  onAwakenOrSelectBloodline,
  onUpgradeBloodline,
  onDrawBloodsoul,
  onRemoveBloodsoul,
  onSelectZanpakuto,
  onUpgradeZanSpirit,
  onToggleZanAffixLock,
  onRefineZanpakuto,
  onUpgradeBankai,
  onInlayBankaiCrystal,
  onRecruitHomesteadWorker,
  onHarvestHomestead,
}) => {
  const [tab, setTab] = useState<'bloodline' | 'zanpakuto' | 'homestead'>('bloodline');

  const activeZan =
    ZANPAKUTOS.find((z) => z.id === state.zanpakuto.activeId) ?? ZANPAKUTOS[0];

  const elapsedMinutes = Math.max(
    0,
    Math.floor((Date.now() - state.homestead.lastHarvestAt) / 60000)
  );
  const workerBonus = state.homestead.workers.length * 180;
  const pendingStones = Math.min(28000, (elapsedMinutes + 1) * (160 + workerBonus));
  const pendingCoupons = Math.min(450, (elapsedMinutes + 1) * (4 + state.homestead.workers.length * 2));

  return (
    <div className="pn2-container">
      <div className="subtab-bar">
        <button
          id="pn2-tab-bloodline"
          type="button"
          className={`subtab-btn ${tab === 'bloodline' ? 'active' : ''}`}
          onClick={() => setTab('bloodline')}
        >
          👁️ 血继限界 & 血魂（小忍2）
        </button>
        <button
          id="pn2-tab-zanpakuto"
          type="button"
          className={`subtab-btn ${tab === 'zanpakuto' ? 'active' : ''}`}
          onClick={() => setTab('zanpakuto')}
        >
          🗡️ 斩魄刀 & 卍解水晶（小忍2）
        </button>
        <button
          id="pn2-tab-homestead"
          type="button"
          className={`subtab-btn ${tab === 'homestead' ? 'active' : ''}`}
          onClick={() => setTab('homestead')}
        >
          🏡 忍者家园 & 修行屋（原奴隶系统单机化）
        </button>
      </div>

      {/* 1. BLOODLINE LIMIT & BLOODSOUL */}
      {tab === 'bloodline' && (
        <div className="panel-two-col">
          <div className="paperdoll-card">
            <h3>👁️ 血继限界觉醒</h3>
            <p className="muted-sub">
              觉醒瞳术或自然血继限界获得巨额属性与专精忍术增幅，升级血继可令全词条成倍放大！
            </p>
            <div className="bloodline-grid">
              {BLOODLINES.map((bl) => {
                const unlocked = state.unlockedBloodlines.includes(bl.id);
                const isActive = state.activeBloodlineId === bl.id;
                const lv = state.bloodlineLevels[bl.id] ?? 1;
                const awakenCost = bl.rarity === 'gold' ? 9800 : bl.rarity === 'orange' ? 4500 : 1600;

                return (
                  <div
                    key={bl.id}
                    className={`bloodline-card rarity-border-${bl.rarity} ${isActive ? 'active-bl' : ''}`}
                  >
                    <div className="bl-header">
                      <span className="bl-dot" style={{ background: bl.color }} />
                      <div>
                        <strong>
                          {bl.name} {unlocked ? `Lv.${lv}` : ''}
                        </strong>
                        <span className="muted-sub"> · {bl.clan}</span>
                      </div>
                      {isActive && <span className="equipped-tag">运转中</span>}
                    </div>
                    <p className="sk-desc">{bl.passiveDesc}</p>
                    <div className="bl-actions">
                      {!unlocked ? (
                        <button
                          type="button"
                          className="action-btn primary"
                          onClick={() => onAwakenOrSelectBloodline(bl.id)}
                        >
                          觉醒血脉 ({awakenCost} 石子)
                        </button>
                      ) : (
                        <>
                          {!isActive && (
                            <button
                              type="button"
                              className="action-btn primary"
                              onClick={() => onAwakenOrSelectBloodline(bl.id)}
                            >
                              切换运转
                            </button>
                          )}
                          <button
                            type="button"
                            className="action-btn"
                            disabled={lv >= 12}
                            onClick={() => onUpgradeBloodline(bl.id)}
                          >
                            {lv >= 12 ? '血脉圆满' : `进阶 Lv.${lv + 1} (${lv * 1400}石)`}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="right-work-card">
            <div className="section-head-inline">
              <h3>🔮 八门血魂珠盘（{state.equippedBloodsouls.length} / 8 槽）</h3>
              <button
                id="btn-draw-bloodsoul"
                type="button"
                className="action-btn primary"
                onClick={onDrawBloodsoul}
              >
                凝聚血魂珠 (1200 石子)
              </button>
            </div>
            <p className="muted-sub">
              消耗石子猎魂凝聚高阶血魂珠并自动嵌入空槽，直接享受外套 BMV 百分比乘算加成！
            </p>
            <div className="bloodsoul-slots-grid">
              {Array.from({ length: 8 }).map((_, idx) => {
                const bs = state.equippedBloodsouls[idx];
                return (
                  <div
                    key={idx}
                    className={`bloodsoul-orb-box ${bs ? `rarity-border-${bs.rarity}` : ''}`}
                  >
                    {bs ? (
                      <>
                        <strong>{bs.name}</strong>
                        <span>
                          {STAT_LABELS[bs.stat]} +{bs.value}
                        </span>
                        <button
                          type="button"
                          className="tiny-link-btn"
                          onClick={() => onRemoveBloodsoul(bs.uid)}
                        >
                          分解
                        </button>
                      </>
                    ) : (
                      <span className="muted-sub">◇ 空血魂槽 #{idx + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. ZANPAKUTO & BANKAI CRYSTALS */}
      {tab === 'zanpakuto' && (
        <div className="panel-two-col">
          <div className="paperdoll-card">
            <h3>🗡️ 斩魄刀始解与刀灵重铸</h3>
            <div className="zan-selector-list">
              {ZANPAKUTOS.map((z) => {
                const isSelected = z.id === state.zanpakuto.activeId;
                const unlocked = state.zanpakuto.unlockedIds.includes(z.id);
                return (
                  <button
                    key={z.id}
                    type="button"
                    className={`zan-pill ${isSelected ? 'active' : ''}`}
                    style={{ borderColor: z.color }}
                    onClick={() => onSelectZanpakuto(z.id)}
                  >
                    <strong>{z.name}</strong> ({unlocked ? '已解放' : '3200石解放'})
                  </button>
                );
              })}
            </div>

            <div className="zan-showcase-card" style={{ borderLeftColor: activeZan.color }}>
              <h4>
                【{activeZan.name}】 → 卍解·{activeZan.bankaiName}（刀灵 Lv.{state.zanpakuto.spiritLevel}）
              </h4>
              <p className="zan-quote">“{activeZan.shikaiQuote}”</p>
              <p className="sk-desc">{activeZan.combatProcDesc}</p>
              <div className="zan-stat-tags">
                {(Object.entries(activeZan.baseBonuses) as [StatKey, number][]).map(([k, v]) => (
                  <span key={k} className="synth-val-tag">
                    {STAT_LABELS[k]} +{Math.round(v * (1 + (state.zanpakuto.spiritLevel - 1) * 0.16))}
                  </span>
                ))}
              </div>
              <button
                type="button"
                className="action-btn primary"
                onClick={onUpgradeZanSpirit}
              >
                ⬆️ 注灵升级刀灵 Lv.{state.zanpakuto.spiritLevel + 1} ({state.zanpakuto.spiritLevel * 1500} 石子)
              </button>
            </div>

            {/* Zanpakuto Lock-Refine (exact mechanic from Zanpakuto tutorial!) */}
            <div className="forge-card-block">
              <h4>📜 斩魄刀词条洗炼（锁定保留核心属性后重铸！）</h4>
              <div className="affix-lock-list">
                {state.zanpakuto.refineStats.map((af) => (
                  <div key={af.id} className="affix-lock-item">
                    <span>
                      {STAT_LABELS[af.stat]} <strong>+{af.value}</strong>
                    </span>
                    <button
                      type="button"
                      className={`chip-btn ${af.locked ? 'active' : ''}`}
                      onClick={() => onToggleZanAffixLock(af.id)}
                    >
                      {af.locked ? '🔒 已锁定' : '🔓 未锁'}
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="action-btn primary"
                onClick={onRefineZanpakuto}
              >
                🔄 刀灵洗炼 (800 石子 / 每锁1条+400石)
              </button>
            </div>
          </div>

          <div className="right-work-card">
            <div className="section-head-inline">
              <h3>💎 卍解灵压水晶盘（卍解等级 Lv.{state.zanpakuto.bankaiLevel} / 8）</h3>
              <button
                type="button"
                className="action-btn primary"
                disabled={state.zanpakuto.bankaiLevel >= 8}
                onClick={onUpgradeBankai}
              >
                {state.zanpakuto.bankaiLevel >= 8
                  ? '卍解全槽已开'
                  : `突破卍解 Lv.${state.zanpakuto.bankaiLevel + 1} (${state.zanpakuto.bankaiLevel * 2200}石)`}
              </button>
            </div>
            <p className="muted-sub">
              还原原版卍解水晶机制：每提升1级卍解解锁1枚灵压水晶槽（共8槽），重铸注入高额攻击/力敏耐加成！
            </p>
            <div className="bloodsoul-slots-grid">
              {Array.from({ length: 8 }).map((_, idx) => {
                const slotNum = idx + 1;
                const unlocked = slotNum <= state.zanpakuto.bankaiLevel;
                const crystal = state.zanpakuto.crystals.find((c) => c.slot === slotNum);

                return (
                  <div
                    key={slotNum}
                    className={`bloodsoul-orb-box ${unlocked ? 'rarity-border-orange' : 'locked'}`}
                  >
                    <strong>卍解水晶槽 #{slotNum}</strong>
                    {!unlocked ? (
                      <span className="muted-sub">🔒 需卍解 Lv.{slotNum}</span>
                    ) : (
                      <>
                        <span>
                          {crystal
                            ? `${STAT_LABELS[crystal.stat]} +${crystal.value}`
                            : '未注入水晶'}
                        </span>
                        <button
                          type="button"
                          className="tiny-upgrade-btn"
                          onClick={() => onInlayBankaiCrystal(slotNum)}
                        >
                          {crystal ? '重铸水晶(900石)' : '注入水晶(900石)'}
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. HOMESTEAD & DOJO (Single-player adaptation of Homestead/Apprentice/Slave farm) */}
      {tab === 'homestead' && (
        <div className="panel-two-col">
          <div className="paperdoll-card">
            <h3>🌳 木叶灵树庭院 & 离线聚宝盆</h3>
            <p className="muted-sub">
              将原版网游的“家园种菜 + 抓捕手下打工”完全改造为良心单机离线产出中心，无需氪金源源不断收获石子与礼券！
            </p>
            <div className="homestead-harvest-card">
              <div className="harvest-metrics">
                <div>
                  <span className="muted-sub">当前累计石子产出</span>
                  <strong className="big-metric">🪙 +{pendingStones}</strong>
                </div>
                <div>
                  <span className="muted-sub">当前累计礼券果实</span>
                  <strong className="big-metric">🎟️ +{pendingCoupons}</strong>
                </div>
              </div>
              <button
                id="btn-harvest-homestead"
                type="button"
                className="action-btn primary large"
                onClick={onHarvestHomestead}
              >
                🌾 一键收获庭院与陪练收益
              </button>
            </div>
          </div>

          <div className="right-work-card">
            <div className="section-head-inline">
              <h3>🥷 修行屋陪练门生（{state.homestead.workers.length} / 5 名）</h3>
              <button
                type="button"
                className="action-btn primary"
                disabled={state.homestead.workers.length >= 5}
                onClick={onRecruitHomesteadWorker}
              >
                招募手下败将打工 (1500 石子)
              </button>
            </div>
            <p className="muted-sub">每名陪练忍者每分钟额外提高家园石子与礼券产量！</p>
            <div className="workers-grid">
              {state.homestead.workers.map((w) => (
                <div key={w.id} className="worker-card">
                  <ChibiAvatar outfitId={w.outfitId} size={58} />
                  <div>
                    <strong>{w.name}</strong>
                    <div className="muted-sub">
                      {w.task === 'mine_stones'
                        ? '⛏️ 开采陨铁石矿'
                        : w.task === 'brew_chakra'
                        ? '🧪 熬制妙木山秘药'
                        : '📜 抄写亲热天堂'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
