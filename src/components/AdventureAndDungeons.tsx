import React, { useState } from 'react';
import { SCENE_BACKGROUNDS } from '../assets/spriteRegistry';
import {
  ARENA_RIVALS,
  VALHALLA_COMPANIONS,
  VALHALLA_STAGES,
  WORLD_ZONES,
  getArenaRankTitle,
  getLasNochesEnemy,
  makeEnemy,
} from '../data/worlds';
import { sfx } from '../engine/soundEngine';
import type { EnemyTemplate, GameState, InventoryItem, ValhallaStage } from '../types/game';
import { RARITY_COLOR_HEX } from './CharacterAndForgePanel';
import { ChibiAvatar } from './ChibiAvatar';
import {
  CurrencyIcon,
  ExploreCardBackArt,
  ItemSpriteCell,
  TreasureJarArt,
} from './GameIcons';

export interface CardPrizeOption {
  label: string;
  subLabel: string;
  stones?: number;
  medals?: number;
  item?: InventoryItem;
}

export type AdventureMode =
  | 'world_map'
  | 'explore'
  | 'las_noches'
  | 'valhalla'
  | 'arena'
  | 'jars'
  | 'slaves';

export type JarTypeId = 'elem' | 'junior' | 'high' | 'mystery';

interface AdventureAndDungeonsProps {
  state: GameState;
  mode: AdventureMode;
  onSwitchMode: (next: AdventureMode) => void;
  onOpenExternalWindow: (win: 'bag' | 'skills') => void;
  onClose: () => void;
  onSelectZone: (zoneId: string) => void;
  onToggleAfk: () => void;
  onStartWildBattle: (enemy: EnemyTemplate, zoneId: string, bonusMult?: number) => void;
  onRollExploreCards: (zoneId: string) => CardPrizeOption[] | null;
  onClaimExploreCard: (picked: CardPrizeOption) => void;
  onPeekExploreCard: () => boolean;
  onStartLasNoches: (floor: number) => void;
  onSweepLasNoches: () => void;
  onBuyFauxBody: () => void;
  onStartValhalla: (
    stage: ValhallaStage,
    companionEnemies: EnemyTemplate[],
    hardMode: boolean
  ) => void;
  onStartArena: (
    rivalId: string,
    rank: number,
    enemy: EnemyTemplate,
    medals: number,
    coupons: number
  ) => void;
  onResetArenaBoard: () => void;
  onSmashJar: (
    jarType: JarTypeId,
    batchCount: number
  ) => {
    ok: boolean;
    rewards: { text: string; item?: InventoryItem }[];
    errorMsg?: string;
  };
  onCaptureRivalServant: (name: string, title: string, outfitId: string, level: number) => void;
  onInteractServant: (servantId: string, action: 'comfort' | 'torment' | 'tax' | 'release') => void;
}

const JAR_CONFIGS: {
  id: JarTypeId;
  name: string;
  cost: number;
  currency: 'medals' | 'gold';
  reqText: string;
  reqTier: 'elem' | 'junior' | 'high' | 'any';
  previewDesc: string;
}[] = [
  {
    id: 'elem',
    name: '小学生彩罐',
    cost: 20,
    currency: 'medals',
    reqText: '没有军阶要求',
    reqTier: 'elem',
    previewDesc: '可开出大西瓜、匿名名片、蓝色外套、2S精良兵甲与1级宝石',
  },
  {
    id: 'junior',
    name: '初中生彩罐',
    cost: 45,
    currency: 'medals',
    reqText: '军阶在初中一年级以上才能使用',
    reqTier: 'junior',
    previewDesc: '高概率开出蓝色名人外套、3S传说橙装、野生宠物罐与洗炼符',
  },
  {
    id: 'high',
    name: '高中生彩罐',
    cost: 80,
    currency: 'medals',
    reqText: '军阶在高中一年级以上才能使用',
    reqTier: 'high',
    previewDesc: '高概率开出橙色顶级外套、40价值神宠与神铸4S金装',
  },
  {
    id: 'mystery',
    name: '神秘彩罐',
    cost: 18,
    currency: 'gold',
    reqText: '没有军阶要求（金子尊享高爆罐）',
    reqTier: 'any',
    previewDesc: '极高概率爆出波风水门/蓝染/纲手/剑八橙色外套、冰钻龙宝宝与4S金装！',
  },
];

export const AdventureAndDungeons: React.FC<AdventureAndDungeonsProps> = ({
  state,
  mode,
  onSwitchMode,
  onOpenExternalWindow,
  onClose,
  onSelectZone,
  onToggleAfk,
  onStartWildBattle,
  onRollExploreCards,
  onClaimExploreCard,
  onPeekExploreCard,
  onStartLasNoches,
  onSweepLasNoches,
  onBuyFauxBody,
  onStartValhalla,
  onStartArena,
  onResetArenaBoard,
  onSmashJar,
  onCaptureRivalServant,
  onInteractServant,
}) => {
  // 5-Card Flip state (manual_翻牌规则_0.jpg)
  const [exploreCards, setExploreCards] = useState<CardPrizeOption[] | null>(null);
  const [pickedCardIdx, setPickedCardIdx] = useState<number | null>(null);
  const [peekedIndices, setPeekedIndices] = useState<number[]>([]);
  const [exploreNotice, setExploreNotice] = useState<string | null>(null);

  // Jar Lottery filter & recent drops (21__02_.jpg)
  const [jarFilter, setJarFilter] = useState<'all' | 'medals' | 'gold'>('all');
  const [jarLootToast, setJarLootToast] = useState<{
    title: string;
    rewards: { text: string; item?: InventoryItem }[];
  } | null>(null);

  // Valhalla scroll stage selection (manual_英灵界面_1.jpg)
  const [vhStageIdx, setVhStageIdx] = useState(0);
  const [selectedCompIds, setSelectedCompIds] = useState<string[]>(['comp_gaara', 'comp_minato']);
  const [vhHard, setVhHard] = useState(false);

  const currentZone =
    WORLD_ZONES.find((z) => z.id === state.currentZoneId) ?? WORLD_ZONES[0];
  const nextFloor = Math.min(170, state.lasNochesFloor + 1);
  const floorEnemy = getLasNochesEnemy(nextFloor);
  const rankMeta = getArenaRankTitle(state.arenaPoints);

  const handleTriggerExplore = () => {
    sfx.playClick();
    const rolled = onRollExploreCards(currentZone.id);
    if (rolled) {
      setExploreCards(rolled);
      setPickedCardIdx(null);
      setPeekedIndices([]);
      setExploreNotice(null);
    }
  };

  const handleFlipCard = (idx: number) => {
    if (!exploreCards || pickedCardIdx !== null) return;
    sfx.playCardFlip();
    setPickedCardIdx(idx);
    onClaimExploreCard(exploreCards[idx]);
  };

  const handlePeekCard = (idx: number) => {
    if (!exploreCards || pickedCardIdx !== null || peekedIndices.includes(idx)) return;
    if (onPeekExploreCard()) {
      sfx.playClick();
      setPeekedIndices((prev) => [...prev, idx]);
    }
  };

  const handlePullSlotMachine = () => {
    sfx.playClick();
    const roll = Math.random();
    const mon =
      roll > 0.55
        ? currentZone.monsters[currentZone.monsters.length - 1]
        : currentZone.monsters[Math.floor(Math.random() * currentZone.monsters.length)];
    const mult = roll > 0.7 ? 2.0 : 1.35;
    setExploreNotice(
      roll > 0.7
        ? `老虎机摇出【★★★头目暴走】！迎战【${mon.name}】享双倍奖励！`
        : `老虎机摇出【★★精英奇袭】！迎战强化【${mon.name}】！`
    );
    window.setTimeout(() => {
      setExploreNotice(null);
      onStartWildBattle(mon, currentZone.id, mult);
    }, 380);
  };

  // ================= 1. 樱之大陆·世界地图 (manual_世界地图_0.jpg) =================
  if (mode === 'world_map') {
    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-win-frame pn1-sakura-map-win">
          <div className="pn1-sakura-map-canvas">
            <img
              src={SCENE_BACKGROUNDS.sakura_map}
              alt="樱之大陆世界地图"
              className="pn1-sakura-map-bg"
              draggable={false}
            />
            <div className="pn1-sakura-banner">樱之大陆</div>
            <button
              type="button"
              className="pn1-map-close-x"
              onClick={() => {
                sfx.playClick();
                onClose();
              }}
            >
              X
            </button>

            {/* Angel City Home Pin */}
            <button
              type="button"
              className="pn1-continent-pin home"
              style={{ left: '42%', top: '79%' }}
              onClick={() => {
                sfx.playClick();
                onClose();
              }}
            >
              <span className="pn1-pin-orb home" />
              <span className="pn1-pin-tag">天使城 (主城)</span>
            </button>

            {/* 6 Authentic Zone Pins across Sakura Continent */}
            {WORLD_ZONES.map((zn) => {
              const unlocked = state.level >= zn.minLevel;
              const active = zn.id === currentZone.id;
              return (
                <button
                  key={zn.id}
                  id={`map-zone-${zn.id}`}
                  type="button"
                  disabled={!unlocked}
                  className={`pn1-continent-pin ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}`}
                  style={{ left: `${zn.mapX}%`, top: `${zn.mapY}%` }}
                  onClick={() => {
                    sfx.playClick();
                    onSelectZone(zn.id);
                    onSwitchMode('explore');
                  }}
                >
                  <span className="pn1-pin-orb" />
                  <span className="pn1-pin-tag">
                    {zn.name.split('（')[0]} {!unlocked ? `(需Lv.${zn.minLevel})` : ''}
                  </span>
                </button>
              );
            })}

            <div className="pn1-map-bottom-bar">
              <span>
                当前驻扎：<strong>{currentZone.name}</strong> — 点击地图圆点即可前往该区域【野外探索翻牌 / 讨伐怪物】
              </span>
              <button
                id="btn-enter-zone-explore"
                type="button"
                className="pn1-bronze-btn sm"
                onClick={() => {
                  sfx.playClick();
                  onSwitchMode('explore');
                }}
              >
                进入当前探索区
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ================= 2. 野外探索 & 5张绿牌偷看翻牌 (22__03_.jpg & manual_翻牌规则_0.jpg) =================
  if (mode === 'explore') {
    const starPct = Math.min(100, (state.questCounters.cardFlipsCount % 10) * 10);
    const starsFilled = Math.min(5, Math.floor(starPct / 20));

    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-win-frame pn1-explore-1to1-win">
          <div className="pn1-win-titlebar">
            <div className="pn1-win-gold-tab">野外探索</div>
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

          {/* Sub-header matching 22__03_.jpg */}
          <div className="pn1-explore-subbar">
            <strong>{currentZone.name.split('（')[0]}探索区</strong>
            <div className="pn1-explore-sub-right">
              <span>
                当前行动力：<b>{state.staminaPts}</b> / {state.maxStaminaPts}
              </span>
              <button
                type="button"
                className="pn1-bronze-btn sm"
                onClick={() => onSwitchMode('world_map')}
              >
                樱之大陆地图
              </button>
              <button
                id="btn-pull-slot-machine"
                type="button"
                className="pn1-bronze-btn sm"
                onClick={handlePullSlotMachine}
              >
                拉杆老虎机 (-5VP)
              </button>
              <button
                type="button"
                className="pn1-bronze-btn sm"
                onClick={() => {
                  sfx.playClick();
                  onToggleAfk();
                }}
              >
                {state.afkStartedAt ? '结算连续攻击' : '连续攻击挂机'}
              </button>
            </div>
          </div>

          {exploreNotice && <div className="pn1-slot-toast">{exploreNotice}</div>}

          {/* When 5-Card Flip is active, show 1:1 manual_翻牌规则_0.jpg 5 Green Tarot Cards! */}
          {exploreCards ? (
            <div className="pn1-five-cards-stage">
              <div className="pn1-five-cards-headline">
                {pickedCardIdx === null
                  ? '赶快翻开一张看看吧～！'
                  : `恭喜翻得【${exploreCards[pickedCardIdx].label}】！`}
              </div>

              <div className="pn1-five-cards-row">
                {exploreCards.map((c, idx) => {
                  const isPicked = pickedCardIdx === idx;
                  const isRevealed = pickedCardIdx !== null || peekedIndices.includes(idx);
                  return (
                    <div key={idx} className="pn1-tarot-col">
                      <button
                        id={`explore-card-${idx}`}
                        type="button"
                        className={`pn1-tarot-card-btn ${isPicked ? 'picked' : ''} ${
                          pickedCardIdx !== null && !isPicked ? 'unpicked-dim' : ''
                        }`}
                        onClick={() => handleFlipCard(idx)}
                      >
                        {!isRevealed ? (
                          <ExploreCardBackArt width={114} height={156} />
                        ) : (
                          <div className="pn1-tarot-front">
                            {isPicked && <span className="pn1-tarot-won-tag">抽中</span>}
                            {!isPicked && peekedIndices.includes(idx) && pickedCardIdx === null && (
                              <span className="pn1-tarot-peek-tag">已偷看</span>
                            )}
                            <div className="pn1-tarot-prize-icon">
                              {c.item ? (
                                <ItemSpriteCell item={c.item} size={46} />
                              ) : c.medals ? (
                                <CurrencyIcon kind="medals" size={36} />
                              ) : (
                                <CurrencyIcon kind="stones" size={36} />
                              )}
                            </div>
                            <strong
                              style={{
                                color: c.item ? RARITY_COLOR_HEX[c.item.rarity] : '#5c3310',
                              }}
                            >
                              {c.label}
                            </strong>
                            <small>{c.subLabel}</small>
                          </div>
                        )}
                      </button>

                      {pickedCardIdx === null && (
                        <div className="pn1-tarot-under-btns">
                          <button
                            type="button"
                            className="pn1-cloud-peek-btn"
                            onClick={() => handleFlipCard(idx)}
                          >
                            翻开
                          </button>
                          {!peekedIndices.includes(idx) && (
                            <button
                              type="button"
                              className="pn1-cloud-peek-btn"
                              onClick={() => handlePeekCard(idx)}
                              title="花费 50 石子提前偷看这张牌底下的宝物！"
                            >
                              偷看
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {pickedCardIdx !== null && (
                <div className="pn1-five-cards-actions">
                  <button
                    id="btn-explore-again"
                    type="button"
                    className="pn1-bronze-btn"
                    onClick={handleTriggerExplore}
                  >
                    继续探索翻牌 (-4行动力)
                  </button>
                  <button
                    type="button"
                    className="pn1-bronze-btn"
                    onClick={() => setExploreCards(null)}
                  >
                    返回探索界面
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Exact 22__03_.jpg Two-Column Exploration Panel */
            <div className="pn1-explore-2col">
              {/* Left Big Green Card */}
              <div className="pn1-win-cream-body pn1-explore-left-card">
                <div className="pn1-big-green-card">
                  <span className="pn1-big-card-lv">LV:{currentZone.minLevel}</span>
                  <ExploreCardBackArt width={150} height={204} />
                  <button
                    id="btn-trigger-explore"
                    type="button"
                    className="pn1-bronze-btn pn1-on-card-btn"
                    onClick={handleTriggerExplore}
                  >
                    点击探索一下 (-4VP)
                  </button>
                </div>
                <div className="pn1-explore-green-bar">
                  <div className="pn1-explore-green-fill" style={{ width: `${starPct || 35}%` }} />
                </div>
              </div>

              {/* Right Event Tiles + Completion Stars + Zone Monsters */}
              <div className="pn1-explore-right-stack">
                <div className="pn1-win-cream-body">
                  <div className="pn1-section-strip">每次探索可以遇到以下事件中的一种</div>
                  <div className="pn1-six-events-row">
                    {['遇到\n怪物', '发现\n钱袋', '遇到\nBoss', '遇到\n宠物', '神秘\n翻牌', '捡到\n物品'].map(
                      (ev) => (
                        <div key={ev} className="pn1-event-tile">
                          {ev}
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div className="pn1-win-cream-body">
                  <div className="pn1-section-strip">
                    达成星星与讨伐驻地怪物（完成度：{'★'.repeat(starsFilled)}
                    {'☆'.repeat(5 - starsFilled)} {starPct}%）
                  </div>
                  <div className="pn1-zone-monsters-compact">
                    {currentZone.monsters.map((mon) => (
                      <div key={mon.id} className="pn1-mon-mini-row">
                        <ChibiAvatar outfitId={mon.outfitId} size={46} mode="portrait" showAura={false} />
                        <div className="pn1-mon-mini-info">
                          <strong>
                            {mon.isBoss ? '★BOSS ' : ''}
                            {mon.name} (Lv.{mon.level})
                          </strong>
                          <span>
                            HP {mon.hp} · 攻 {mon.minAtk}~{mon.maxAtk} · 掉落 +{mon.expReward}经验 / +{mon.stoneReward}石子
                          </span>
                        </div>
                        <button
                          type="button"
                          className="pn1-bronze-btn sm"
                          onClick={() => {
                            sfx.playClick();
                            onStartWildBattle(mon, currentZone.id, 1);
                          }}
                        >
                          讨伐 (-3VP)
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ================= 3. 恶魔城·虚夜宫 1~170层 (xt_img12.jpg) =================
  if (mode === 'las_noches') {
    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-win-frame pn1-lasnoches-1to1-win">
          <div className="pn1-win-titlebar">
            <div className="pn1-win-gold-tab">虚夜宫</div>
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

          <div className="pn1-lasnoches-body">
            {/* Left Gold-Framed Guardian Portrait Card (xt_img12.jpg) */}
            <div className="pn1-ln-portrait-card">
              <ChibiAvatar outfitId={floorEnemy.outfitId} size={146} />
              <div className="pn1-ln-guardian-name">{floorEnemy.name}</div>
              <div className="pn1-ln-guardian-sub">{floorEnemy.title}</div>
            </div>

            {/* Right Briefing & Stats Table (xt_img12.jpg) */}
            <div className="pn1-ln-right-col">
              <div className="pn1-win-cream-body pn1-ln-lore-box">
                这里就是恶魔城·虚夜宫！前方由十刃与护廷强者层层把守（共 170 层），冰封炸弹流或反伤流可越级冲层，每突破 5 层必爆高阶装备与橙衣秘宝！
              </div>

              <div className="pn1-win-cream-body pn1-ln-stats-table">
                <div className="pn1-ln-stat-row">
                  <span>
                    最高通关：<b className="red">{state.lasNochesFloor}</b> 层
                  </span>
                  <span>
                    下关挑战：第 <b className="red">{nextFloor}</b> 层 (Lv.{floorEnemy.level})
                  </span>
                </div>
                <div className="pn1-ln-stat-row">
                  <span>下一层经验奖励：{floorEnemy.expReward}</span>
                  <span>下一层石子奖励：{floorEnemy.stoneReward}</span>
                </div>
                <div className="pn1-ln-stat-row">
                  <span>守卫体力：{floorEnemy.hp}</span>
                  <span>
                    守卫攻击：{floorEnemy.minAtk}~{floorEnemy.maxAtk} (速 {floorEnemy.speed})
                  </span>
                </div>
                <div className="pn1-ln-stat-row faux-row">
                  <span>
                    当前拥有义骸：<b className="red">{state.fauxBodies}</b> 个（战败免惩罚保命）
                  </span>
                  <button
                    type="button"
                    className="pn1-bronze-btn sm"
                    onClick={() => {
                      sfx.playClick();
                      onBuyFauxBody();
                    }}
                  >
                    购买义骸 (20金)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="pn1-win-dark-footer">
            <button
              id="btn-start-las-noches"
              type="button"
              className="pn1-red-battle-btn"
              onClick={() => {
                sfx.playClick();
                onStartLasNoches(nextFloor);
              }}
            >
              开始挑战
            </button>
            <button
              type="button"
              className="pn1-bronze-btn lg"
              disabled={state.lasNochesFloor < 1}
              onClick={() => {
                sfx.playSuccessFanfare();
                onSweepLasNoches();
              }}
            >
              自动挑战扫荡
            </button>
            <button
              type="button"
              className="pn1-slate-btn"
              onClick={() => {
                sfx.playClick();
                onClose();
              }}
            >
              领奖走人
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ================= 4. 英灵殿·绿色忍卷挑战关卡 (manual_英灵界面_1.jpg) =================
  if (mode === 'valhalla') {
    const stg = VALHALLA_STAGES[vhStageIdx] ?? VALHALLA_STAGES[0];
    const unlocked = state.level >= stg.levelReq;

    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-green-scroll-win">
          {/* Top Green Bamboo Scroll Roller */}
          <div className="pn1-scroll-roller top">
            <div className="pn1-scroll-cap left" />
            <div className="pn1-scroll-cloud-title">挑战关卡 · 英灵殿</div>
            <button
              type="button"
              className="pn1-scroll-close-blue"
              onClick={() => {
                sfx.playClick();
                onClose();
              }}
            >
              X
            </button>
            <div className="pn1-scroll-cap right" />
          </div>

          <div className="pn1-scroll-parchment-body">
            {/* Stage Selector Tabs + Easy/Hard */}
            <div className="pn1-vh-stage-tabs">
              {VALHALLA_STAGES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  className={`pn1-mini-tab ${vhStageIdx === idx ? 'active' : ''}`}
                  onClick={() => {
                    sfx.playClick();
                    setVhStageIdx(idx);
                  }}
                >
                  {s.name.split('·')[1] ?? s.name} (Lv.{s.levelReq}+)
                </button>
              ))}
              <button
                type="button"
                className={`pn1-mini-tab ${vhHard ? 'active' : ''}`}
                onClick={() => setVhHard((v) => !v)}
              >
                {vhHard ? '★困难模式(双倍绿套)' : '普通模式'}
              </button>
            </div>

            {/* Map Preview Card matching manual_英灵界面_1.jpg */}
            <div className="pn1-vh-map-preview">
              <img src={SCENE_BACKGROUNDS[stg.bg]} alt={stg.name} draggable={false} />
              <span className="pn1-vh-map-ribbon">{stg.name}</span>
              <div className="pn1-vh-boss-lineup">
                {stg.waves[0].map((w) => (
                  <div key={w.id} className="pn1-vh-enemy-chip">
                    <ChibiAvatar outfitId={w.outfitId} size={42} mode="portrait" showAura={false} />
                    <span>{w.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pn1-vh-brown-notice">
              关卡内每场次战斗后小队成员自动回复 20% 体力与 50% 查克拉！可挑选 2 名上忍伙伴组成 3 人小队车轮出战：
            </div>

            {/* 2 AI Companion Picker */}
            <div className="pn1-vh-comp-strip">
              {VALHALLA_COMPANIONS.map((cp) => {
                const picked = selectedCompIds.includes(cp.id);
                return (
                  <button
                    key={cp.id}
                    type="button"
                    className={`pn1-comp-pill ${picked ? 'picked' : ''}`}
                    onClick={() => {
                      sfx.playClick();
                      setSelectedCompIds((prev) =>
                        prev.includes(cp.id)
                          ? prev.filter((x) => x !== cp.id)
                          : [...prev.slice(-1), cp.id]
                      );
                    }}
                  >
                    <ChibiAvatar outfitId={cp.outfitId} size={32} mode="portrait" showAura={false} />
                    <span>{cp.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="pn1-vh-info-rows">
              <div className="pn1-vh-info-line">
                <label>据点数量</label>
                <span>{stg.waves[0].length} 连续车轮战</span>
              </div>
              <div className="pn1-vh-info-line">
                <label>通关条件</label>
                <span>击败终焉首领【{stg.waves[0][stg.waves[0].length - 1].name}】</span>
              </div>
              <div className="pn1-vh-info-line">
                <label>通关奖励</label>
                <span>
                  +{stg.stoneReward} 石子 · 必掉绿色套装【{stg.setDropName}】部件！
                </span>
              </div>
            </div>

            <div className="pn1-vh-bottom-btns">
              <button
                id="btn-start-valhalla"
                type="button"
                className="pn1-scroll-action-btn"
                disabled={!unlocked}
                onClick={() => {
                  sfx.playClick();
                  const allies = VALHALLA_COMPANIONS.filter((c) =>
                    selectedCompIds.includes(c.id)
                  ).map((c) =>
                    makeEnemy(
                      c.id,
                      c.name,
                      c.title,
                      Math.max(5, state.level + c.levelOffset),
                      c.outfitId,
                      c.skills,
                      c.archetype
                    )
                  );
                  onStartValhalla(stg, allies, vhHard);
                }}
              >
                {unlocked ? '开始挑战' : `需达到 Lv.${stg.levelReq}`}
              </button>
              <button
                type="button"
                className="pn1-scroll-action-btn"
                onClick={() => onOpenExternalWindow('bag')}
              >
                套装整备
              </button>
            </div>
          </div>

          <div className="pn1-scroll-roller bottom">
            <div className="pn1-scroll-cap left" />
            <div className="pn1-scroll-cap right" />
          </div>
        </div>
      </div>
    );
  }

  // ================= 5. 抽奖罐子窗口 (21__02_.jpg: 小学生/初中生/高中生/神秘彩罐) =================
  if (mode === 'jars') {
    const visibleJars = JAR_CONFIGS.filter(
      (j) => jarFilter === 'all' || j.currency === jarFilter
    );

    const canUseJar = (reqTier: 'elem' | 'junior' | 'high' | 'any') => {
      if (reqTier === 'any' || reqTier === 'elem') return true;
      if (reqTier === 'junior')
        return ['junior', 'high', 'master'].includes(rankMeta.tier);
      return ['high', 'master'].includes(rankMeta.tier);
    };

    const triggerOpenJar = (jId: JarTypeId, jName: string, count: number) => {
      const res = onSmashJar(jId, count);
      if (!res.ok) {
        sfx.playFail();
        setJarLootToast({
          title: res.errorMsg ?? '奖牌或金子不足！',
          rewards: [],
        });
        return;
      }
      sfx.playJarSmash();
      setJarLootToast({
        title: `砸碎【${jName}】×${count} 获得奖品：`,
        rewards: res.rewards,
      });
    };

    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-win-frame pn1-jars-1to1-win">
          <div className="pn1-win-titlebar">
            <div className="pn1-slate-inline-tabs">
              {(
                [
                  ['all', '热门罐子'],
                  ['medals', '用奖牌砸'],
                  ['gold', '用金子砸'],
                ] as const
              ).map(([id, lb]) => (
                <button
                  key={id}
                  type="button"
                  className={`pn1-folder-tab ${jarFilter === id ? 'active' : ''}`}
                  onClick={() => {
                    sfx.playClick();
                    setJarFilter(id);
                  }}
                >
                  {lb}
                </button>
              ))}
            </div>

            <div className="pn1-jars-currency-pills">
              <span className="pn1-cream-currency-pill">奖牌：{state.medals}</span>
              <span className="pn1-cream-currency-pill">金子：{state.gold}</span>
              <button
                type="button"
                className="pn1-bronze-btn sm"
                onClick={() => onSwitchMode('arena')}
              >
                回竞技场
              </button>
              <button type="button" className="pn1-win-close-x" onClick={onClose}>
                X
              </button>
            </div>
          </div>

          <div className="pn1-win-cream-body">
            {jarLootToast && (
              <div className="pn1-jar-loot-banner">
                <strong>{jarLootToast.title}</strong>
                <div className="pn1-jar-loot-chips">
                  {jarLootToast.rewards.map((rw, idx) => (
                    <div key={idx} className="pn1-jar-loot-chip">
                      {rw.item && <ItemSpriteCell item={rw.item} size={30} />}
                      <span>{rw.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Exact 2x2 Grid of Two-Handled Ceramic Jars with Diagonal Gold Ribbon (21__02_.jpg) */}
            <div className="pn1-jars-2x2-grid">
              {visibleJars.map((jc) => {
                const rankOk = canUseJar(jc.reqTier);
                return (
                  <div key={jc.id} className="pn1-jar-showcase-card">
                    <div className="pn1-jar-art-box">
                      <span className="pn1-jar-price-ribbon">
                        {jc.currency === 'gold' ? '金' : '牌'} {jc.cost}
                      </span>
                      <TreasureJarArt tier={jc.id} size={96} />
                    </div>

                    <div className="pn1-jar-info-col">
                      <div className="pn1-jar-title">▶ {jc.name}</div>
                      <div className="pn1-jar-unit-price">
                        单价：{jc.cost} {jc.currency === 'gold' ? '金子' : '奖牌'}
                      </div>
                      <div className={`pn1-jar-req ${rankOk ? 'ok' : 'warn'}`}>
                        {jc.reqText}（当前：{rankMeta.title}）
                      </div>
                      <small className="pn1-jar-preview-note">{jc.previewDesc}</small>

                      <div className="pn1-jar-btn-row">
                        <button
                          id={`btn-open-jar-${jc.id}`}
                          type="button"
                          className="pn1-bronze-btn sm"
                          disabled={!rankOk}
                          onClick={() => triggerOpenJar(jc.id, jc.name, 1)}
                        >
                          打开一个
                        </button>
                        <button
                          id={`btn-batch-jar-${jc.id}`}
                          type="button"
                          className="pn1-bronze-btn sm"
                          disabled={!rankOk}
                          onClick={() => triggerOpenJar(jc.id, jc.name, 3)}
                        >
                          批量打开×3
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ================= 6. 奴隶小屋窗口 (xt_img13.jpg) =================
  if (mode === 'slaves') {
    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-win-frame pn1-slaves-1to1-win">
          <div className="pn1-win-titlebar">
            <div className="pn1-win-gold-tab">奴隶小屋</div>
            <button type="button" className="pn1-win-close-x" onClick={onClose}>
              X
            </button>
          </div>

          <div className="pn1-win-cream-body pn1-slave-status-top">
            <div>
              <strong>我的身份：</strong>自由身（奴隶主） · <strong>军阶：</strong>
              {rankMeta.title}
            </div>
            <div>
              <strong>人气值：</strong>★★★☆☆ · <strong>拥有奴隶数量：</strong>
              {state.servants.length} / 3
            </div>
            <div className="pn1-slave-time-row">
              <strong>剩余效力时间：</strong>
              <div className="pn1-attr-exp-track">
                <div className="pn1-attr-exp-fill" style={{ width: '78%' }} />
              </div>
              <button
                type="button"
                className="pn1-bronze-btn sm"
                onClick={() => onSwitchMode('arena')}
              >
                去竞技场抓奴隶
              </button>
            </div>
          </div>

          <div className="pn1-win-cream-body pn1-slave-list-box">
            {state.servants.length === 0 ? (
              <div className="pn1-empty-tip">
                当前没有手下奴隶。前往【竞技场】击败或点击对手下方的【抓捕】即可关入奴隶小屋收贡！
              </div>
            ) : (
              state.servants.map((sv) => (
                <div key={sv.id} className="pn1-slave-row-card">
                  <div className="pn1-slave-avatar-sq">
                    <ChibiAvatar outfitId={sv.outfitId} size={56} mode="portrait" showAura={false} />
                  </div>
                  <div className="pn1-slave-meta">
                    <strong>
                      奴隶：{sv.name} (Lv.{sv.level} · {sv.title})
                    </strong>
                    <span>人气值：★★☆☆☆</span>
                    <em className="pn1-slave-mood">“{sv.mood}”</em>
                  </div>
                  <div className="pn1-slave-links">
                    <button
                      type="button"
                      className="pn1-link-action"
                      onClick={() => {
                        sfx.playClick();
                        onInteractServant(sv.id, 'comfort');
                      }}
                    >
                      安抚赏面 (+经验)
                    </button>
                    <button
                      type="button"
                      className="pn1-link-action"
                      onClick={() => {
                        sfx.playClick();
                        onInteractServant(sv.id, 'torment');
                      }}
                    >
                      派去苦力 (+石子)
                    </button>
                    <button
                      type="button"
                      className="pn1-link-action"
                      onClick={() => {
                        sfx.playClick();
                        onInteractServant(sv.id, 'tax');
                      }}
                    >
                      压榨收贡 (+奖牌)
                    </button>
                    <button
                      type="button"
                      className="pn1-link-action muted"
                      onClick={() => {
                        sfx.playClick();
                        onInteractServant(sv.id, 'release');
                      }}
                    >
                      释放自由
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // ================= 7. 竞技场主界面 (xt_img05.jpg & xt_img06.jpg: 左蓝云菜单 + 绿卷轴轴心 + 3排6人盖章挑战) =================
  const rowConfigs: { tier: 3 | 2 | 1; cls: string; badge: string }[] = [
    { tier: 3, cls: 'tier-purple', badge: '3' },
    { tier: 2, cls: 'tier-blue', badge: '2' },
    { tier: 1, cls: 'tier-green', badge: '1' },
  ];

  return (
    <div className="pn1-dual-desktop">
      <div className="pn1-win-frame pn1-arena-1to1-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">竞技场</div>
          <div className="pn1-arena-top-stats">
            <span>
              军阶：<b className="gold">{rankMeta.title}</b> ({state.arenaPoints}/{rankMeta.nextPts})
            </span>
            <span>排名：#{state.arenaRank}</span>
            <span>奖牌：{state.medals}</span>
            <span>连胜：{state.arenaWinStreak}</span>
          </div>
          <button type="button" className="pn1-win-close-x" onClick={onClose}>
            X
          </button>
        </div>

        <div className="pn1-arena-scroll-layout">
          {/* Left Blue-Cloud Menu + Green Bamboo Ninja Scroll Spine (xt_img06.jpg) */}
          <div className="pn1-arena-left-nav">
            <button
              type="button"
              className="pn1-blue-cloud-btn"
              onClick={() => onOpenExternalWindow('skills')}
            >
              更换技能
            </button>
            <button
              type="button"
              className="pn1-blue-cloud-btn"
              onClick={() => onOpenExternalWindow('bag')}
            >
              更换装备
            </button>
            <button
              id="btn-arena-open-jars"
              type="button"
              className="pn1-blue-cloud-btn highlight"
              onClick={() => {
                sfx.playClick();
                onSwitchMode('jars');
              }}
            >
              抽奖罐子！
            </button>
            <button
              id="btn-arena-open-slaves"
              type="button"
              className="pn1-blue-cloud-btn"
              onClick={() => {
                sfx.playClick();
                onSwitchMode('slaves');
              }}
            >
              我的奴隶 ({state.servants.length}/3)
            </button>
            <button
              type="button"
              className="pn1-blue-cloud-btn"
              onClick={() => {
                sfx.playClick();
                onResetArenaBoard();
              }}
            >
              刷新对手
            </button>
          </div>

          <div className="pn1-arena-green-roller">
            <span>忍</span>
          </div>

          {/* Right 3 Tiered Portrait Strips with Red [已击败] Seal (xt_img05.jpg) */}
          <div className="pn1-arena-board-main">
            <div className="pn1-arena-blue-banner">
              <span>今日可无限挑战对手赢取【奖牌】与【军阶积分】！击败后可抓捕为奴隶或前往砸彩罐！</span>
              <button
                type="button"
                className="pn1-bronze-btn sm"
                onClick={() => onSwitchMode('jars')}
              >
                抽奖砸罐！
              </button>
            </div>

            <div className="pn1-arena-three-rows">
              {rowConfigs.map((rc) => {
                const rowRivals = ARENA_RIVALS.filter((r) => r.rowTier === rc.tier);
                return (
                  <div key={rc.tier} className={`pn1-arena-tier-strip ${rc.cls}`}>
                    <div className="pn1-arena-tier-card">
                      <ExploreCardBackArt width={48} height={66} />
                      <em className="pn1-tier-num">{rc.badge}</em>
                    </div>

                    <div className="pn1-arena-six-portraits">
                      {rowRivals.map((rv) => {
                        const defeated = state.arenaDefeatedIds.includes(rv.id);
                        return (
                          <div key={rv.id} className="pn1-rival-slot">
                            <button
                              id={`arena-rival-${rv.id}`}
                              type="button"
                              className={`pn1-rival-portrait-btn ${defeated ? 'defeated' : ''}`}
                              onClick={() => {
                                sfx.playClick();
                                const enemy = makeEnemy(
                                  `arena_${rv.id}`,
                                  rv.name,
                                  rv.title,
                                  rv.level,
                                  rv.outfitId,
                                  rv.skills,
                                  rv.arch,
                                  rv.petId
                                );
                                onStartArena(rv.id, rv.rank, enemy, rv.medalReward, rv.couponReward);
                              }}
                              title={`${rv.name} (${rv.title} · Lv.${rv.level})\n胜利奖励：+${rv.medalReward} 奖牌、+${rv.couponReward} 礼券`}
                            >
                              <ChibiAvatar
                                outfitId={rv.outfitId}
                                size={56}
                                mode="portrait"
                                showAura={false}
                              />
                              <span className="pn1-rival-lv">LV.{rv.level}</span>
                              {defeated && <span className="pn1-defeated-stamp">已击败</span>}
                            </button>
                            <div className="pn1-rival-sub-row">
                              <span className="pn1-rival-mini-name">{rv.name.slice(0, 4)}</span>
                              {defeated && state.servants.length < 3 && (
                                <button
                                  type="button"
                                  className="pn1-capture-mini-btn"
                                  onClick={() => {
                                    sfx.playSuccessFanfare();
                                    onCaptureRivalServant(rv.name, rv.title, rv.outfitId, rv.level);
                                  }}
                                  title="将手下败将抓入奴隶小屋"
                                >
                                  抓捕
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
