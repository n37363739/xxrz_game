import { ItemIcon } from "./ItemIcon";
import { jarPrices, type JarCurrency } from "../engine/arenaJar";
import React, { useState } from 'react';
import {
  ARENA_RIVALS,
  VALHALLA_COMPANIONS,
  VALHALLA_STAGES,
  WORLD_BOSSES,
  WORLD_ZONES,
  getLasNochesEnemy,
  makeEnemy,
} from '../data/worlds';
import type { EnemyTemplate, GameState, ValhallaStage } from '../types/game';
import { ChibiAvatar } from './ChibiAvatar';

interface AdventureAndDungeonsProps {
  state: GameState;
  initialMode?: 'world' | 'las_noches' | 'valhalla' | 'arena' | 'boss';
  onSelectZone: (zoneId: string) => void;
  onToggleAfk: () => { message: string } | void;
  onStartWildBattle: (enemy: EnemyTemplate, zoneId: string) => void;
  onStartLasNoches: (floor: number) => void;
  onSweepLasNoches: () => void;
  onStartValhalla: (stage: ValhallaStage, companionEnemies: EnemyTemplate[], hardMode: boolean) => void;
  onOpenJar: (currency: JarCurrency) => void;
  onStartArena: (rank: number, enemy: EnemyTemplate, coupons: number, gold: number) => void;
  onStartWorldBoss: (bossId: string, enemy: EnemyTemplate, goldReward: number) => void;
}

export const AdventureAndDungeons: React.FC<AdventureAndDungeonsProps> = ({
  state,
  initialMode = 'world',
  onSelectZone,
  onToggleAfk,
  onStartWildBattle,
  onStartLasNoches,
  onSweepLasNoches,
  onStartValhalla,
  onOpenJar,
  onStartArena,
  onStartWorldBoss,
}) => {
  const [mode, setMode] = useState<'world' | 'las_noches' | 'valhalla' | 'arena' | 'boss'>(
    initialMode
  );
  const [selectedCompIds, setSelectedCompIds] = useState<string[]>(['comp_gaara', 'comp_minato']);
  const [vhHard, setVhHard] = useState(false);

  const currentZone =
    WORLD_ZONES.find((z) => z.id === state.currentZoneId) ?? WORLD_ZONES[0];

  const nextFloor = Math.min(170, state.lasNochesFloor + 1);
  const floorEnemy = getLasNochesEnemy(nextFloor);

  const toggleCompanion = (id: string) => {
    if (selectedCompIds.includes(id)) {
      setSelectedCompIds(selectedCompIds.filter((x) => x !== id));
    } else if (selectedCompIds.length < 2) {
      setSelectedCompIds([...selectedCompIds, id]);
    }
  };

  return (
    <div className="dungeons-container">
      <div className="subtab-bar">
        <button
          id="adv-tab-world"
          type="button"
          className={`subtab-btn ${mode === 'world' ? 'active' : ''}`}
          onClick={() => setMode('world')}
        >
          🗺️ 世界野外探索 & 离线挂机
        </button>
        <button
          id="adv-tab-lasnoches"
          type="button"
          className={`subtab-btn ${mode === 'las_noches' ? 'active' : ''}`}
          onClick={() => setMode('las_noches')}
        >
          🌙 恶魔城·虚夜宫 (第 {state.lasNochesFloor}/170 层)
        </button>
        <button
          id="adv-tab-valhalla"
          type="button"
          className={`subtab-btn ${mode === 'valhalla' ? 'active' : ''}`}
          onClick={() => setMode('valhalla')}
        >
          🏛️ 英灵殿（3人AI小队副本）
        </button>
        <button
          id="adv-tab-arena"
          type="button"
          className={`subtab-btn ${mode === 'arena' ? 'active' : ''}`}
          onClick={() => setMode('arena')}
        >
          🏆 忍界竞技场 (当前第 #{state.arenaRank} 名)
        </button>
        <button
          id="adv-tab-boss"
          type="button"
          className={`subtab-btn ${mode === 'boss' ? 'active' : ''}`}
          onClick={() => setMode('boss')}
        >
          🦊 尾兽与虚圈讨伐
        </button>
      </div>

      {/* 1. WORLD WILDERNESS & AFK */}
      {mode === 'world' && (
        <div className="panel-two-col">
          <div className="paperdoll-card">
            <h3>🗺️ 忍界与尸魂界大地图</h3>
            <div className="zones-list">
              {WORLD_ZONES.map((z) => {
                const active = z.id === currentZone.id;
                const locked = state.level < z.minLevel;
                return (
                  <button
                    key={z.id}
                    type="button"
                    className={`zone-select-btn ${active ? 'active' : ''}`}
                    disabled={locked}
                    onClick={() => onSelectZone(z.id)}
                  >
                    <div>
                      <strong>{z.name}</strong>
                      <div className="muted-sub">{z.desc}</div>
                    </div>
                    <span className="lv-badge">{locked ? `需Lv.${z.minLevel}` : active ? '当前驻扎' : '前往'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="right-work-card">
            <div className="section-head-inline">
              <div>
                <h3>⚔️ {currentZone.name}</h3>
                <p className="muted-sub">{currentZone.desc}</p>
              </div>
              <button
                id="btn-toggle-afk"
                type="button"
                className={`action-btn ${state.afkStartedAt ? 'danger' : 'primary'}`}
                onClick={() => onToggleAfk()}
              >
                {state.afkStartedAt ? '⏹️ 结算并领取挂机收益' : '⏳ 开启本地/离线自动修行挂机'}
              </button>
            </div>

            {state.afkStartedAt && (
              <div className="afk-live-banner">
                🟢 正在【{currentZone.name}】挂机历练中（已持续{' '}
                {Math.max(1, Math.floor((Date.now() - state.afkStartedAt) / 1000))} 秒）！即使关闭网页，下次读档也会自动按真实离线时长结算经验、石子与装备掉落！
              </div>
            )}

            <div className="monsters-grid">
              {currentZone.monsters.map((m) => (
                <div key={m.id} className="monster-card">
                  <ChibiAvatar outfitId={m.outfitId} size={74} flip />
                  <div className="monster-meta">
                    <strong>
                      {m.name} (Lv.{m.level}) {m.isBoss ? '★区域头目' : ''}
                    </strong>
                    <span className="muted-sub">
                      HP {m.hp} · 攻击 {m.minAtk}~{m.maxAtk} · 速度 {m.speed}
                    </span>
                    <span className="reward-hint">
                      掉落：+{m.expReward} EXP / +{m.stoneReward} 石子 / 随机装备材料
                    </span>
                  </div>
                  <button
                    type="button"
                    className="action-btn primary"
                    onClick={() => onStartWildBattle(m, currentZone.id)}
                  >
                    挑战 (-3体力)
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. LAS NOCHES 1~170 TOWER */}
      {mode === 'las_noches' && (
        <div className="las-noches-panel">
          <div className="ln-hero-card">
            <div className="ln-info">
              <h3>🌙 恶魔城·虚夜宫无尽试炼（1 ~ 170 层）</h3>
              <p className="muted-sub">
                《小小忍者》最核心PVE爬塔圣地！每5层由晓组织/护廷队长/十刃领主坐镇，首通奖励丰厚石子、礼券、3S橙装/4S金装及高级外套匣！推荐使用【冰封炸弹爬塔流】或【血牛风沙反伤流】越级推塔。
              </p>
              <div className="ln-progress-strip">
                <span>当前最高通关：<strong>第 {state.lasNochesFloor} 层</strong></span>
                <span>下一目标：<strong>第 {nextFloor} 层</strong></span>
              </div>
              <div className="ln-btn-row">
                <button
                  id="btn-challenge-lasnoches"
                  type="button"
                  className="action-btn primary large"
                  onClick={() => onStartLasNoches(nextFloor)}
                >
                  ⚔️ 挑战第 {nextFloor} 层守卫
                </button>
                {state.lasNochesFloor > 0 && (
                  <button
                    id="btn-sweep-lasnoches"
                    type="button"
                    className="action-btn"
                    onClick={onSweepLasNoches}
                  >
                    ⚡ 扫荡已通关 {state.lasNochesFloor} 层 (-10体力)
                  </button>
                )}
              </div>
            </div>

            <div className="ln-boss-preview">
              <ChibiAvatar outfitId={floorEnemy.outfitId} size={112} flip />
              <strong>{floorEnemy.name}</strong>
              <span className="rarity-badge" style={{ background: '#e07a2b' }}>
                {floorEnemy.title}
              </span>
              <span className="muted-sub">
                HP {floorEnemy.hp} | 攻 {floorEnemy.minAtk}~{floorEnemy.maxAtk} | 速 {floorEnemy.speed}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3. VALHALLA 3-NINJA CO-OP GAUNTLET */}
      {mode === 'valhalla' && (
        <div className="panel-two-col">
          <div className="paperdoll-card">
            <h3>🤝 招募英灵殿 AI 传奇队友（已选 {selectedCompIds.length} / 2 人）</h3>
            <p className="muted-sub">
              还原原版英灵殿规则：组建最多 3 人小队车轮接力迎战多波敌军，每击败一名敌人恢复 20% 生命与 50% 查克拉！
            </p>
            <div className="companions-list">
              {VALHALLA_COMPANIONS.map((c) => {
                const picked = selectedCompIds.includes(c.id);
                return (
                  <div
                    key={c.id}
                    className={`companion-card ${picked ? 'picked' : ''}`}
                    onClick={() => toggleCompanion(c.id)}
                  >
                    <ChibiAvatar outfitId={c.outfitId} size={62} />
                    <div className="comp-meta">
                      <strong>
                        {c.name} · <span className="muted-sub">{c.title}</span>
                      </strong>
                      <p className="sk-desc">{c.desc}</p>
                    </div>
                    <span className="sk-equip-hint">{picked ? '✓ 已入队' : '+ 邀请'}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="right-work-card">
            <div className="section-head-inline">
              <h3>🏛️ 选择英灵殿副本章节</h3>
              <label className="hard-toggle">
                <input
                  type="checkbox"
                  checked={vhHard}
                  onChange={(e) => setVhHard(e.target.checked)}
                />
                🔥 困难模式（敌方属性×1.35，必爆高阶套装！）
              </label>
            </div>

            <div className="valhalla-stages-list">
              {VALHALLA_STAGES.map((st) => {
                const locked = state.level < st.levelReq;
                return (
                  <div key={st.id} className="valhalla-stage-card">
                    <div>
                      <strong>
                        {st.name} · 掉落套装：【{st.setDropName}】
                      </strong>
                      <p className="sk-desc">{st.desc}</p>
                      <span className="reward-hint">
                        波次：{st.waves.reduce((a, w) => a + w.length, 0)} 名连续敌将 | 通关奖励：{vhHard ? Math.round(st.stoneReward * 1.6) : st.stoneReward} 石子 + 强化石 + 套装部件
                      </span>
                    </div>
                    <button
                      type="button"
                      className="action-btn primary"
                      disabled={locked}
                      onClick={() => {
                        const allies = selectedCompIds
                          .map((cid) => VALHALLA_COMPANIONS.find((x) => x.id === cid))
                          .filter(Boolean)
                          .map((comp) =>
                            makeEnemy(
                              comp!.id,
                              comp!.name,
                              comp!.title,
                              state.level + comp!.levelOffset,
                              comp!.outfitId,
                              comp!.skills,
                              comp!.archetype
                            )
                          );
                        onStartValhalla(st, allies, vhHard);
                      }}
                    >
                      {locked ? `需 Lv.${st.levelReq}` : '组队出征 (-8体力)'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. SINGLE-PLAYER AI ARENA */}
      {mode === 'arena' && (
        <div className="arena-section">
          <div className="codex-banner">
            🏆 忍界竞技场当前排名：<strong>第 #{state.arenaRank} 名</strong>（声望积分：{state.arenaPoints}） · 击败排名高于你的经典流派 AI 忍者即可晋升段位并赢取丰厚【礼券】与【金子】！
          </div>
          <div className="arena-jar">
            <ItemIcon item="arena_jar" size={50} />
            <strong>外套陶罐 · 随机一件灰色外套</strong>
            <button className="action-btn" disabled={state.arenaPoints < jarPrices.arenaPoints} onClick={() => onOpenJar("arenaPoints")}>{jarPrices.arenaPoints} 积分开罐</button>
            <button className="action-btn primary" disabled={state.gold < jarPrices.gold} onClick={() => onOpenJar("gold")}>{jarPrices.gold} 金子开罐</button>
          </div>
          <div className="arena-grid">
            {ARENA_RIVALS.map((rv) => {
              const beaten = state.arenaRank <= rv.rank;
              return (
                <div key={rv.rank} className={`arena-card ${beaten ? 'beaten' : ''}`}>
                  <div className="arena-rank-badge">#{rv.rank}</div>
                  <ChibiAvatar outfitId={rv.enemy.outfitId} size={68} flip />
                  <div className="arena-meta">
                    <strong>
                      {rv.name} (Lv.{rv.enemy.level})
                    </strong>
                    <span className="sk-effect-pill">{rv.archetypeLabel}</span>
                    <span className="muted-sub">
                      奖励：🎟️{rv.rewardCoupons}礼券 + 💰{rv.rewardGold}金子
                    </span>
                  </div>
                  <button
                    type="button"
                    className="action-btn primary"
                    onClick={() =>
                      onStartArena(rv.rank, rv.enemy, rv.rewardCoupons, rv.rewardGold)
                    }
                  >
                    {beaten ? '切磋再战' : '挑战晋级'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. WORLD TAILED BEAST & WORLD BOSSES */}
      {mode === 'boss' && (
        <div className="arena-section">
          <div className="codex-banner">
            🦊 尾兽与虚圈神话讨伐战：将原版限时抢伤害的世界BOSS改为单机随时无限次挑战，直接掉落金子、幸运宝石与首领外套！
          </div>
          <div className="boss-grid">
            {WORLD_BOSSES.map((wb) => (
              <div key={wb.id} className="boss-card">
                <ChibiAvatar outfitId={wb.enemy.outfitId} size={90} flip />
                <div className="boss-meta">
                  <h4>
                    {wb.name} <span className="lv-badge">推荐 Lv.{wb.recLevel}</span>
                  </h4>
                  <span className="muted-sub">{wb.subtitle} · HP {wb.enemy.hp}</span>
                  <p className="sk-desc">{wb.dropDesc}</p>
                </div>
                <button
                  type="button"
                  className="action-btn primary large"
                  onClick={() => onStartWorldBoss(wb.id, wb.enemy, wb.goldReward)}
                >
                  🔥 讨伐 (💰+{wb.goldReward}金)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
