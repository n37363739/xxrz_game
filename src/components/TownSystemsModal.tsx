import React, { useMemo, useState } from 'react';
import {
  createConsumableItem,
  createGemItem,
  createOutfitItem,
  createPetItem,
  generateEquipment,
} from '../data/itemsAndPets';
import { OUTFIT_MAP } from '../data/outfits';
import { ARENA_RIVALS } from '../data/worlds';
import { sfx } from '../engine/soundEngine';
import type {
  EnemyTemplate,
  GameState,
  InventoryItem,
  VillageId,
} from '../types/game';
import { ChibiAvatar } from './ChibiAvatar';
import { ItemSpriteCell } from './GameIcons';

export type TownSystemWindowMode = 'training' | 'market' | 'tournament' | 'rankings';

interface MarketNpcListing {
  id: string;
  seller: string;
  category: 'weapon' | 'armor' | 'outfit' | 'gem' | 'pet' | 'item';
  item: InventoryItem;
  priceStones: number;
  priceGold: number;
  timeLeft: string;
}

function buildNpcMarketListings(playerLevel: number, seed: number): MarketNpcListing[] {
  const lv = Math.max(8, playerLevel);
  return [
    {
      id: `mk_1_${seed}`,
      seller: '晓の飞段',
      category: 'outfit',
      item: createOutfitItem('sasuke_hebi', 0),
      priceStones: 6800,
      priceGold: 0,
      timeLeft: '16:39',
    },
    {
      id: `mk_2_${seed}`,
      seller: '炽焰草帽',
      category: 'outfit',
      item: createOutfitItem('ichigo_shikai', 1),
      priceStones: 0,
      priceGold: 55,
      timeLeft: '14:12',
    },
    {
      id: `mk_3_${seed}`,
      seller: '四代水门迷',
      category: 'outfit',
      item: createOutfitItem('tsunade', 0),
      priceStones: 0,
      priceGold: 138,
      timeLeft: '09:45',
    },
    {
      id: `mk_4_${seed}`,
      seller: '木叶铁匠凯',
      category: 'weapon',
      item: generateEquipment(lv, 'orange_3s', 'weapon'),
      priceStones: 5200,
      priceGold: 0,
      timeLeft: '11:20',
    },
    {
      id: `mk_5_${seed}`,
      seller: '尸魂界夜一',
      category: 'armor',
      item: generateEquipment(lv, 'orange_3s', 'armor'),
      priceStones: 4600,
      priceGold: 0,
      timeLeft: '08:15',
    },
    {
      id: `mk_6_${seed}`,
      seller: '虚圈十刃',
      category: 'weapon',
      item: generateEquipment(lv + 4, 'gold_4s', 'weapon'),
      priceStones: 0,
      priceGold: 95,
      timeLeft: '06:50',
    },
    {
      id: `mk_7_${seed}`,
      seller: '砂隐手鞠',
      category: 'pet',
      item: createPetItem('vulture_pet', 0),
      priceStones: 4900,
      priceGold: 0,
      timeLeft: '15:02',
    },
    {
      id: `mk_8_${seed}`,
      seller: '冰轮冬狮郎',
      category: 'pet',
      item: createPetItem('ice_dragon_pet', 0),
      priceStones: 0,
      priceGold: 120,
      timeLeft: '05:33',
    },
    {
      id: `mk_9_${seed}`,
      seller: '宝石商宁次',
      category: 'gem',
      item: createGemItem('gem_agi_3', 1),
      priceStones: 3600,
      priceGold: 0,
      timeLeft: '12:40',
    },
    {
      id: `mk_10_${seed}`,
      seller: '恶魔猎人',
      category: 'item',
      item: createConsumableItem('boss_permit', 2),
      priceStones: 2100,
      priceGold: 0,
      timeLeft: '17:55',
    },
  ];
}

interface TownSystemsModalProps {
  state: GameState;
  mode: TownSystemWindowMode;
  onClose: () => void;
  onStartTraining: (hours: number, enhanced: boolean) => void;
  onFinishTrainingNow: () => void;
  onCancelTraining: () => void;
  onBuyMarketItem: (item: InventoryItem, priceStones: number, priceGold: number) => boolean;
  onConsignItem: (itemUid: string, priceStones: number, priceGold: number) => boolean;
  onCancelOrSettleConsign: (listingId: string, simulateSold: boolean) => void;
  onFightTournamentMatch: (enemy: EnemyTemplate, roundLabel: string, isFinal: boolean) => void;
  onBetTournament: (costStones: number, won: boolean, fighterName: string) => void;
}

export const TownSystemsModal: React.FC<TownSystemsModalProps> = ({
  state,
  mode,
  onClose,
  onStartTraining,
  onFinishTrainingNow,
  onCancelTraining,
  onBuyMarketItem,
  onConsignItem,
  onCancelOrSettleConsign,
  onFightTournamentMatch,
  onBetTournament,
}) => {
  // 1. 训练大厅 state (audit_大厅挂机_0.jpg)
  const [trainHours, setTrainHours] = useState<number>(4);

  // 2. 交易市场 state (d07_img28.jpg & d07_img29.jpg)
  const [marketTab, setMarketTab] = useState<'buy' | 'consigned' | 'sell'>('buy');
  const [marketCat, setMarketCat] = useState<'all' | 'weapon' | 'armor' | 'outfit' | 'gem' | 'pet' | 'item'>('all');
  const [marketSeed, setMarketSeed] = useState(1);
  const [boughtIds, setBoughtIds] = useState<string[]>([]);
  const [sellUid, setSellUid] = useState<string>('');
  const [sellStones, setSellStones] = useState<number>(2500);
  const [marketMsg, setMarketMsg] = useState<string | null>(null);

  // 3. 世界比武大会 state (xt_img12.jpg)
  const [tourneyTab, setTourneyTab] = useState<'bracket' | 'bet' | 'rules'>('bracket');
  const [tourneyRound, setTourneyRound] = useState<0 | 1 | 2 | 3>(0); // 0=16强, 1=8强, 2=半决赛, 3=决赛
  const [betMsg, setBetMsg] = useState<string | null>(null);

  // 4. 排行榜 state (manual_虚夜宫排行_0.jpg)
  const [rankCategory, setRankCategory] = useState<
    'las_noches' | 'arena' | 'level' | 'wealth' | 'jars' | 'tourney'
  >('las_noches');

  const npcListings = useMemo(
    () => buildNpcMarketListings(state.level, marketSeed),
    [state.level, marketSeed]
  );

  // ================= 1. 训练大厅 (audit_大厅挂机_0.jpg) =================
  if (mode === 'training') {
    const stoneCost = trainHours * 100 * Math.max(1, Math.floor(state.level / 4));
    const baseExp = Math.round(trainHours * (320 + state.level * 145));
    const active = state.hallTraining;

    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-win-frame" style={{ width: 470 }}>
          <div className="pn1-win-titlebar">
            <div className="pn1-win-gold-tab">训练</div>
            <button type="button" className="pn1-win-close-x" onClick={onClose}>
              X
            </button>
          </div>

          <div className="pn1-win-cream-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="pn1-parchment-box" style={{ lineHeight: 1.6 }}>
              <div>训练结束后将会获得大量角色经验！</div>
              <div>训练不受下线影响（单机版支持实时挂机或一键加速完成）。</div>
              <div>
                选择 <strong style={{ color: '#237804' }}>强化训练（消耗20礼券）</strong> 可以获得{' '}
                <strong>双倍的经验</strong>！
              </div>
            </div>

            {active ? (
              <div className="pn1-parchment-box" style={{ background: '#e7d792' }}>
                <h4 style={{ margin: '0 0 6px' }}>
                  正在进行【{active.enhanced ? '★双倍强化训练' : '普通大厅训练'}】（{active.durationHours} 小时）
                </h4>
                <div>完成后可领取经验：<strong>+{active.expReward.toLocaleString()} EXP</strong></div>
                <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                  <button
                    id="btn-finish-training-now"
                    type="button"
                    className="pn1-bronze-btn gold"
                    onClick={() => {
                      sfx.playSuccessFanfare();
                      onFinishTrainingNow();
                    }}
                  >
                    立即完成修炼并领经验
                  </button>
                  <button
                    type="button"
                    className="pn1-slate-btn"
                    onClick={() => {
                      sfx.playClick();
                      onCancelTraining();
                    }}
                  >
                    放弃训练
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="pn1-olive-val"
                  style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 10px' }}
                >
                  <span>请选择你进行训练的时长：</span>
                  <select
                    className="pn1-input"
                    value={trainHours}
                    onChange={(e) => setTrainHours(Number(e.target.value))}
                  >
                    {[1, 2, 4, 6, 8, 10, 12].map((h) => (
                      <option key={h} value={h}>
                        {h} 小时
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pn1-parchment-box">
                  <div>本次普通训练需要花费石子：<strong>{stoneCost}</strong></div>
                  <div>普通训练完成得到经验：<strong>{baseExp.toLocaleString()}</strong></div>
                  <div style={{ color: '#1d6e0c', fontWeight: 800 }}>
                    强化训练（20礼券）双倍经验：{(baseExp * 2).toLocaleString()}
                  </div>
                </div>
              </>
            )}
          </div>

          {!active && (
            <div className="pn1-win-dark-footer" style={{ justifyContent: 'center', gap: 10 }}>
              <button
                id="btn-start-normal-training"
                type="button"
                className="pn1-bronze-btn"
                onClick={() => {
                  sfx.playClick();
                  onStartTraining(trainHours, false);
                }}
              >
                开始普通训练
              </button>
              <button
                id="btn-start-enhanced-training"
                type="button"
                className="pn1-bronze-btn gold"
                onClick={() => {
                  sfx.playClick();
                  onStartTraining(trainHours, true);
                }}
              >
                开始强化训练(双倍)
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ================= 2. 交易市场 (d07_img28.jpg & d07_img29.jpg) =================
  if (mode === 'market') {
    const filteredMarket = npcListings.filter(
      (m) => !boughtIds.includes(m.id) && (marketCat === 'all' || m.category === marketCat)
    );
    const sellableInv = state.inventory.filter((it) => {
      if (it.uid === state.equippedOutfitUid || it.uid === state.equippedPetUid) return false;
      if (Object.values(state.equippedGear).includes(it.uid)) return false;
      return true;
    });
    const consigned = state.consignedItems ?? [];

    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-win-frame" style={{ width: 660 }}>
          <div className="pn1-win-titlebar">
            <div className="pn1-win-gold-tab">交易市场</div>
            <button type="button" className="pn1-win-close-x" onClick={onClose}>
              X
            </button>
          </div>

          <div className="pn1-slate-tabbar">
            {(
              [
                ['buy', '购买商品'],
                ['consigned', `寄售商品 (${consigned.length})`],
                ['sell', '我要出售'],
              ] as const
            ).map(([tid, lb]) => (
              <button
                key={tid}
                type="button"
                className={`pn1-folder-tab ${marketTab === tid ? 'active' : ''}`}
                onClick={() => {
                  sfx.playClick();
                  setMarketTab(tid);
                  setMarketMsg(null);
                }}
              >
                {lb}
              </button>
            ))}
          </div>

          <div className="pn1-win-cream-body" style={{ minHeight: 330 }}>
            {marketMsg && <div className="pn1-slot-toast">{marketMsg}</div>}

            {marketTab === 'buy' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, gap: 4 }}>
                  <div className="pn1-slate-inline-tabs">
                    {(
                      [
                        ['all', '全部'],
                        ['weapon', '武器'],
                        ['armor', '防具'],
                        ['outfit', '外套'],
                        ['gem', '宝石'],
                        ['pet', '宠物'],
                        ['item', '道具'],
                      ] as const
                    ).map(([cid, lb]) => (
                      <button
                        key={cid}
                        type="button"
                        className={`pn1-mini-tab ${marketCat === cid ? 'active' : ''}`}
                        onClick={() => setMarketCat(cid)}
                      >
                        {lb}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="pn1-bronze-btn sm"
                    onClick={() => {
                      sfx.playClick();
                      setMarketSeed((s) => s + 1);
                      setBoughtIds([]);
                    }}
                  >
                    刷新市场摊位
                  </button>
                </div>

                <div className="pn1-market-table">
                  <div className="pn1-market-thead">
                    <span>道具名称</span>
                    <span>卖家</span>
                    <span>石子单价</span>
                    <span>金子单价</span>
                    <span>剩余时间</span>
                    <span>操作功能</span>
                  </div>
                  {filteredMarket.map((row) => (
                    <div key={row.id} className="pn1-market-trow">
                      <span className="pn1-market-item-cell">
                        <ItemSpriteCell item={row.item} size={28} />
                        <strong>
                          {row.item.name}
                          {row.item.count > 1 ? ` ×${row.item.count}` : ''}
                        </strong>
                      </span>
                      <span>{row.seller}</span>
                      <span>{row.priceStones > 0 ? row.priceStones.toLocaleString() : '--'}</span>
                      <span style={{ color: '#9e5208', fontWeight: 800 }}>
                        {row.priceGold > 0 ? `${row.priceGold} 金` : '--'}
                      </span>
                      <span>{row.timeLeft}</span>
                      <span>
                        <button
                          type="button"
                          className="pn1-bronze-btn xs"
                          onClick={() => {
                            const ok = onBuyMarketItem(row.item, row.priceStones, row.priceGold);
                            if (ok) {
                              sfx.playSuccessFanfare();
                              setBoughtIds((prev) => [...prev, row.id]);
                              setMarketMsg(`成功从【${row.seller}】处购得【${row.item.name}】！`);
                            } else {
                              sfx.playFail();
                              setMarketMsg('石子或金子不足，无法购买该寄售商品！');
                            }
                          }}
                        >
                          购买
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {marketTab === 'consigned' && (
              <div className="pn1-market-table">
                <div className="pn1-market-thead">
                  <span>寄售道具</span>
                  <span>数量</span>
                  <span>石子标价</span>
                  <span>金子标价</span>
                  <span>状态</span>
                  <span>操作功能</span>
                </div>
                {consigned.length === 0 ? (
                  <div className="pn1-empty-tip">当前没有寄售中的商品，可前往【我要出售】挂牌闲置装备或外套。</div>
                ) : (
                  consigned.map((c) => (
                    <div key={c.id} className="pn1-market-trow">
                      <span className="pn1-market-item-cell">
                        <ItemSpriteCell item={c.item} size={28} />
                        <strong>{c.item.name}</strong>
                      </span>
                      <span>{c.item.count}</span>
                      <span>{c.priceStones > 0 ? c.priceStones : '--'}</span>
                      <span>{c.priceGold > 0 ? c.priceGold : '--'}</span>
                      <span style={{ color: '#21750f', fontWeight: 700 }}>已有买家询价</span>
                      <span style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          className="pn1-bronze-btn xs gold"
                          onClick={() => {
                            sfx.playSuccessFanfare();
                            onCancelOrSettleConsign(c.id, true);
                            setMarketMsg(`【${c.item.name}】已被忍界买家秒拍成交，货款已入账！`);
                          }}
                        >
                          成交收款
                        </button>
                        <button
                          type="button"
                          className="pn1-bronze-btn xs"
                          onClick={() => {
                            sfx.playClick();
                            onCancelOrSettleConsign(c.id, false);
                            setMarketMsg(`已下架【${c.item.name}】并退回背包。`);
                          }}
                        >
                          下架
                        </button>
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {marketTab === 'sell' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="pn1-parchment-box">
                  点击下方闲置道具并设定石子价格即可上架交易市场（单机版上架后可在【寄售商品】随时与NPC买家成交收款）：
                </div>
                <div className="pn1-amber-grid cols-10" style={{ justifyContent: 'center' }}>
                  {sellableInv.slice(0, 30).map((it) => (
                    <button
                      key={it.uid}
                      type="button"
                      className={`pn1-dark-cell ${sellUid === it.uid ? 'selected' : ''}`}
                      onClick={() => {
                        setSellUid(it.uid);
                        setSellStones(Math.max(500, it.synthValue * 95));
                      }}
                      title={it.name}
                    >
                      <ItemSpriteCell item={it} size={32} selected={sellUid === it.uid} />
                    </button>
                  ))}
                </div>
                <div className="pn1-inline-row" style={{ justifyContent: 'space-between' }}>
                  <span>
                    选中商品：
                    <strong>
                      {sellableInv.find((x) => x.uid === sellUid)?.name ?? '请点击上方格子选择'}
                    </strong>
                  </span>
                  <div className="pn1-inline-row">
                    <span>标价(石子)：</span>
                    <input
                      type="number"
                      className="pn1-input"
                      style={{ width: 96 }}
                      min={100}
                      max={99999}
                      value={sellStones}
                      onChange={(e) => setSellStones(Math.max(100, Number(e.target.value) || 500))}
                    />
                    <button
                      type="button"
                      className="pn1-bronze-btn gold"
                      disabled={!sellUid}
                      onClick={() => {
                        if (onConsignItem(sellUid, sellStones, 0)) {
                          sfx.playSuccessFanfare();
                          setSellUid('');
                          setMarketTab('consigned');
                          setMarketMsg('商品已成功挂牌上架！');
                        }
                      }}
                    >
                      确认上架寄售
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ================= 3. 世界比武大会 16强对阵图 (xt_img12.jpg) =================
  if (mode === 'tournament') {
    const roundLabels = ['十六强赛', '八强赛', '半决赛', '总决赛'] as const;
    const roundOpponents = [
      ARENA_RIVALS[7],  // 千鸟佐助 / 宁次
      ARENA_RIVALS[11], // 雷切卡卡西
      ARENA_RIVALS[14], // 狂战更木剑八
      ARENA_RIVALS[17], // 虚圈之主·蓝染
    ];
    const nextOpp = roundOpponents[tourneyRound] ?? roundOpponents[3];

    return (
      <div className="pn1-dual-desktop">
        <div className="pn1-win-frame" style={{ width: 710 }}>
          <div className="pn1-win-titlebar">
            <div className="pn1-win-gold-tab">第 {(state.tournamentWins ?? 0) + 1} 届 世界比武大会</div>
            <button type="button" className="pn1-win-close-x" onClick={onClose}>
              X
            </button>
          </div>

          <div className="pn1-arena-scroll-layout" style={{ gridTemplateColumns: '108px 1fr' }}>
            {/* Left Blue-Cloud Menu (xt_img12.jpg) */}
            <div className="pn1-arena-left-nav">
              <button
                type="button"
                className={`pn1-blue-cloud-btn ${tourneyTab === 'bracket' ? 'active' : ''}`}
                onClick={() => setTourneyTab('bracket')}
              >
                我的比武
              </button>
              <button
                type="button"
                className={`pn1-blue-cloud-btn ${tourneyTab === 'bet' ? 'active' : ''}`}
                onClick={() => setTourneyTab('bet')}
              >
                我的投注
              </button>
              <button
                type="button"
                className={`pn1-blue-cloud-btn ${tourneyTab === 'rules' ? 'active' : ''}`}
                onClick={() => setTourneyTab('rules')}
              >
                比武规则
              </button>
            </div>

            <div className="pn1-win-cream-body">
              {betMsg && <div className="pn1-slot-toast">{betMsg}</div>}

              {tourneyTab === 'bracket' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {/* Visual 8->4->2->1 Championship Bracket matching xt_img12.jpg */}
                  <div className="pn1-tourney-bracket-grid">
                    <div className="pn1-bracket-col">
                      <div className="pn1-bracket-box active">
                        <small>十六强 A组</small>
                        <strong>{state.playerName} VS 千鸟佐助</strong>
                      </div>
                      <div className="pn1-bracket-box">
                        <small>十六强 B组</small>
                        <span>雷切卡卡西 VS 袖白雪露琪亚</span>
                      </div>
                      <div className="pn1-bracket-box">
                        <small>十六强 C组</small>
                        <span>更木剑八 VS 五代纲手</span>
                      </div>
                      <div className="pn1-bracket-box">
                        <small>十六强 D组</small>
                        <span>波风水门 VS 蓝染惣右介</span>
                      </div>
                    </div>

                    <div className="pn1-bracket-col">
                      <div className={`pn1-bracket-box ${tourneyRound >= 1 ? 'active' : ''}`}>
                        <small>八强 / 半决赛 上半区</small>
                        <strong>
                          {tourneyRound >= 1 ? `${state.playerName} VS 雷切卡卡西` : '??? VS ???'}
                        </strong>
                      </div>
                      <div className={`pn1-bracket-box ${tourneyRound >= 2 ? 'active' : ''}`}>
                        <small>八强 / 半决赛 下半区</small>
                        <strong>
                          {tourneyRound >= 2 ? `${state.playerName} VS 更木剑八` : '更木剑八 VS 蓝染'}
                        </strong>
                      </div>
                    </div>

                    <div className="pn1-bracket-col">
                      <div className="pn1-champion-seal-card">
                        <div className="pn1-champion-header">今日冠军宝座</div>
                        <ChibiAvatar
                          outfitId={
                            (state.tournamentWins ?? 0) > 0
                              ? OUTFIT_MAP[
                                  state.inventory.find((i) => i.uid === state.equippedOutfitUid)?.refId ??
                                    'naruto_classic'
                                ]?.id ?? 'naruto_classic'
                              : 'hogyoku_aizen'
                          }
                          size={62}
                          mode="portrait"
                          showAura={false}
                        />
                        <strong>
                          {(state.tournamentWins ?? 0) > 0
                            ? `${state.playerName} (${state.tournamentWins}冠)`
                            : '卫冕霸主·蓝染'}
                        </strong>
                      </div>

                      <div className={`pn1-bracket-box final ${tourneyRound === 3 ? 'active' : ''}`}>
                        <small>★ 巅峰总决赛</small>
                        <strong>
                          {tourneyRound === 3 ? `${state.playerName} VS 虚圈之主·蓝染` : '待晋级决出'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div
                    className="pn1-parchment-box"
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <div>
                      <strong>当前赛程：{roundLabels[tourneyRound]}</strong> — 迎战对手：
                      <span style={{ color: '#a8220c', fontWeight: 900 }}>
                        {' '}
                        {nextOpp.name} (Lv.{nextOpp.level})
                      </span>
                    </div>
                    <button
                      id="btn-fight-tournament"
                      type="button"
                      className="pn1-red-battle-btn"
                      onClick={() => {
                        sfx.playClick();
                        const enemy: EnemyTemplate = {
                          id: `tourney_${tourneyRound}`,
                          name: nextOpp.name,
                          title: `世界比武·${roundLabels[tourneyRound]}`,
                          level: Math.max(5, Math.min(nextOpp.level, state.level + 3 + tourneyRound * 4)),
                          outfitId: nextOpp.outfitId,
                          plusLevel: tourneyRound + 1,
                          hp: 580 + state.level * 120 + tourneyRound * 420,
                          chakra: 300 + tourneyRound * 80,
                          minAtk: 55 + state.level * 11 + tourneyRound * 22,
                          maxAtk: 78 + state.level * 14 + tourneyRound * 30,
                          speed: 1.2 + tourneyRound * 0.12,
                          hit: 140 + tourneyRound * 35,
                          dodge: 90 + tourneyRound * 28,
                          crit: 110 + tourneyRound * 30,
                          const: 80 + tourneyRound * 25,
                          pierce: 90 + tourneyRound * 25,
                          block: 85 + tourneyRound * 25,
                          def: 85 + tourneyRound * 28,
                          defBreak: 75 + tourneyRound * 22,
                          skills: nextOpp.skills,
                          petId: nextOpp.petId,
                          expReward: 900 + tourneyRound * 850,
                          stoneReward: 1200 + tourneyRound * 1100,
                          isBoss: tourneyRound === 3,
                        };
                        const isFinal = tourneyRound === 3;
                        setTourneyRound((r) => (r >= 3 ? 0 : ((r + 1) as 0 | 1 | 2 | 3)));
                        onFightTournamentMatch(enemy, roundLabels[tourneyRound], isFinal);
                      }}
                    >
                      出战【{roundLabels[tourneyRound]}】
                    </button>
                  </div>
                </div>
              )}

              {tourneyTab === 'bet' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="pn1-parchment-box">
                    <strong>每日比武押注（1:1 复刻赛程竞猜）：</strong> 押注心仪热门种子选手，若其晋级即可当场赢取双倍石子彩金！
                  </div>
                  {[
                    { name: '金色闪光·波风水门', odds: '胜率 68%', cost: 600, winRate: 0.68, outfit: 'minato' },
                    { name: '冰轮队长·冬狮郎', odds: '胜率 60%', cost: 1000, winRate: 0.62, outfit: 'hitsugaya' },
                    { name: '十一番队长·更木剑八', odds: '胜率 55%', cost: 1600, winRate: 0.58, outfit: 'kenpachi' },
                  ].map((cand) => (
                    <div
                      key={cand.name}
                      className="pn1-parchment-box"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <ChibiAvatar outfitId={cand.outfit} size={44} mode="portrait" showAura={false} />
                        <div>
                          <strong>{cand.name}</strong>
                          <div className="pn1-muted-small">{cand.odds} · 投注 {cand.cost} 石子（猜中返还 {cand.cost * 2} 石子）</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="pn1-bronze-btn gold"
                        onClick={() => {
                          if (state.stones < cand.cost) {
                            sfx.playFail();
                            setBetMsg('石子不足，无法下注！');
                            return;
                          }
                          const won = Math.random() < cand.winRate;
                          if (won) sfx.playSuccessFanfare();
                          else sfx.playFail();
                          onBetTournament(cand.cost, won, cand.name);
                          setBetMsg(
                            won
                              ? `恭喜！【${cand.name}】强势晋级，赢得双倍彩金 +${cand.cost * 2} 石子！`
                              : `惜败！【${cand.name}】遭遇冷门淘汰，再接再厉！`
                          );
                        }}
                      >
                        押注 {cand.cost} 石子
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {tourneyTab === 'rules' && (
                <div className="pn1-parchment-box" style={{ lineHeight: 1.65 }}>
                  <div>1. 世界比武大会分为预选赛、十六强赛、八强赛、半决赛与总决赛。</div>
                  <div>2. 每晋级一轮均可获得丰厚经验、石子与竞技奖牌，夺得【总决赛冠军】额外奖励金子与限定称号荣誉！</div>
                  <div>3. 非参赛轮次可在【我的投注】对十六强/八强/四强/决赛种子忍者进行石子竞猜。</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ================= 4. 六大排行榜 (manual_虚夜宫排行_0.jpg) =================
  const playerOutfitName =
    OUTFIT_MAP[
      state.inventory.find((i) => i.uid === state.equippedOutfitUid)?.refId ?? 'naruto_classic'
    ]?.name ?? '漩涡鸣人外套';

  const buildLeaderboard = () => {
    const legends: {
      name: string;
      outfit: string;
      level: number;
      village: VillageId;
      lnFloor: number;
      arenaPts: number;
      wealth: number;
      jars: number;
      tourney: number;
    }[] = [
      { name: 'xiaoye', outfit: '四代火影外套+9', level: 58, village: '火之村', lnFloor: 143, arenaPts: 920, wealth: 285000, jars: 186, tourney: 5 },
      { name: '去无影', outfit: '虚圈统帅·蓝染+7', level: 55, village: '风之村', lnFloor: 138, arenaPts: 760, wealth: 241000, jars: 152, tourney: 4 },
      { name: '上上签', outfit: '四代火影外套+6', level: 52, village: '火之村', lnFloor: 135, arenaPts: 640, wealth: 198000, jars: 134, tourney: 3 },
      { name: '斗战圣佛', outfit: '更木剑八外套+5', level: 48, village: '雷之村', lnFloor: 126, arenaPts: 510, wealth: 154000, jars: 108, tourney: 2 },
      { name: '沙の罗', outfit: '风影我爱罗外套+4', level: 45, village: '土之村', lnFloor: 112, arenaPts: 420, wealth: 118000, jars: 88, tourney: 2 },
      { name: '冰天雪女', outfit: '冬狮郎外套+4', level: 39, village: '水之村', lnFloor: 92, arenaPts: 310, wealth: 86000, jars: 64, tourney: 1 },
      { name: '纲手姬传人', outfit: '五代纲手外套+3', level: 32, village: '火之村', lnFloor: 68, arenaPts: 215, wealth: 52000, jars: 42, tourney: 1 },
      { name: '疾风剑豪', outfit: '黑崎一护外套+2', level: 22, village: '风之村', lnFloor: 35, arenaPts: 120, wealth: 26000, jars: 19, tourney: 0 },
      { name: '木叶丸班长', outfit: '李洛克外套+1', level: 10, village: '火之村', lnFloor: 8, arenaPts: 45, wealth: 7500, jars: 4, tourney: 0 },
      {
        name: state.playerName,
        outfit: `${playerOutfitName}+${state.inventory.find((i) => i.uid === state.equippedOutfitUid)?.plusLevel ?? 0}`,
        level: state.level,
        village: state.village,
        lnFloor: state.lasNochesFloor,
        arenaPts: state.arenaPoints,
        wealth: state.stones + state.gold * 100,
        jars: state.questCounters.jarsSmashed,
        tourney: state.tournamentWins ?? 0,
      },
    ];

    const metric = (row: (typeof legends)[number]) => {
      if (rankCategory === 'las_noches') return row.lnFloor;
      if (rankCategory === 'arena') return row.arenaPts;
      if (rankCategory === 'level') return row.level;
      if (rankCategory === 'wealth') return row.wealth;
      if (rankCategory === 'jars') return row.jars;
      return row.tourney;
    };

    return legends
      .sort((a, b) => metric(b) - metric(a))
      .map((r, idx) => ({ ...r, rank: idx + 1, score: metric(r) }));
  };

  const rows = buildLeaderboard();
  const scoreHeader =
    rankCategory === 'las_noches'
      ? '挑战成功层数'
      : rankCategory === 'arena'
        ? '军阶积分'
        : rankCategory === 'level'
          ? '忍者等级'
          : rankCategory === 'wealth'
            ? '综合财力'
            : rankCategory === 'jars'
              ? '砸罐总数'
              : '比武夺冠';

  return (
    <div className="pn1-dual-desktop">
      <div className="pn1-win-frame" style={{ width: 650 }}>
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">排行榜</div>
          <button type="button" className="pn1-win-close-x" onClick={onClose}>
            X
          </button>
        </div>

        <div className="pn1-win-cream-body" style={{ display: 'grid', gridTemplateColumns: '144px 1fr', gap: 8 }}>
          {/* Left Tree matching manual_虚夜宫排行_0.jpg */}
          <div className="pn1-quest-tree">
            {(
              [
                ['las_noches', '[-] 虚夜宫排名'],
                ['arena', '[+] 竞技场排名'],
                ['level', '[+] 角色等级榜'],
                ['wealth', '[+] 财富排行榜'],
                ['jars', '[+] 砸罐子排名'],
                ['tourney', '[+] 世界比武榜'],
              ] as const
            ).map(([cid, lb]) => (
              <button
                key={cid}
                type="button"
                className={`pn1-qtree-item ${rankCategory === cid ? 'active' : ''}`}
                onClick={() => {
                  sfx.playClick();
                  setRankCategory(cid);
                }}
              >
                {lb}
              </button>
            ))}
          </div>

          <div className="pn1-market-table">
            <div className="pn1-market-thead">
              <span>排名</span>
              <span>{scoreHeader}</span>
              <span>玩家名称</span>
              <span>外套名称</span>
              <span>等级</span>
              <span>国家</span>
            </div>
            {rows.map((r) => {
              const isMe = r.name === state.playerName;
              return (
                <div
                  key={`${r.name}_${r.rank}`}
                  className="pn1-market-trow"
                  style={isMe ? { background: '#ffe58f', fontWeight: 900 } : undefined}
                >
                  <span>#{r.rank}</span>
                  <span style={{ color: '#a8250a', fontWeight: 800 }}>
                    {r.score.toLocaleString()}
                  </span>
                  <span>
                    {r.name} {isMe ? '(我)' : ''}
                  </span>
                  <span style={{ color: '#b85c08' }}>{r.outfit}</span>
                  <span>Lv.{r.level}</span>
                  <span>{r.village.slice(0, 1)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// ================= 5. 野外【连续攻击】弹窗 (1:1 xt_img11.jpg) =================
export const BatchWildAttackModal: React.FC<{
  enemy: EnemyTemplate;
  zoneId: string;
  staminaPts: number;
  stones: number;
  onConfirmBatch: (enemy: EnemyTemplate, zoneId: string, count: number) => void;
  onClose: () => void;
}> = ({ enemy, zoneId, staminaPts, stones, onConfirmBatch, onClose }) => {
  const maxByVp = Math.max(1, Math.floor(staminaPts / 2));
  const [count, setCount] = useState<number>(Math.min(5, maxByVp));
  const vpCost = count * 2;
  const stoneFee = count * 20;
  const totalExp = enemy.expReward * count;

  return (
    <div className="pn1-modal-backdrop" onClick={onClose}>
      <div className="pn1-win-frame" style={{ width: 430 }} onClick={(e) => e.stopPropagation()}>
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">连续攻击 · {enemy.name}</div>
          <button type="button" className="pn1-win-close-x" onClick={onClose}>
            X
          </button>
        </div>

        <div className="pn1-win-cream-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="pn1-parchment-box" style={{ lineHeight: 1.55 }}>
            <div>1. 连续攻击不消耗HP和CK，但需要消耗少量石子与行动力。</div>
            <div>2. 连续攻击结束你将一次性获得全部经验、石子及怪物随机掉落装备！</div>
            <div>3. 单机版支持即时完成连续讨伐结算。</div>
          </div>

          <div
            className="pn1-olive-val"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span>请选择连续攻击该怪物的次数：</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <select
                className="pn1-input"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              >
                {[3, 5, 8, 12, 16]
                  .filter((n) => n <= Math.max(3, maxByVp))
                  .map((n) => (
                    <option key={n} value={n}>
                      {n} 次
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className="pn1-link-action"
                onClick={() => setCount(Math.min(16, maxByVp))}
              >
                最大次数
              </button>
            </div>
          </div>

          <div className="pn1-parchment-box">
            <div>1. 讨伐完成后你将获得：<strong>+{totalExp} 经验</strong> 及多次战利品掉落！</div>
            <div>2. 本次连续攻击消耗：<strong>{vpCost} 行动力</strong>（当前 {staminaPts}）。</div>
            <div>3. 本次补给消耗石子：<strong>{stoneFee}</strong>（当前 {stones}）。</div>
          </div>
        </div>

        <div className="pn1-win-dark-footer" style={{ justifyContent: 'center', gap: 12 }}>
          <button
            id="btn-confirm-batch-attack"
            type="button"
            className="pn1-bronze-btn gold"
            disabled={staminaPts < vpCost || stones < stoneFee}
            onClick={() => {
              sfx.playSuccessFanfare();
              onConfirmBatch(enemy, zoneId, count);
            }}
          >
            确定连续讨伐
          </button>
          <button type="button" className="pn1-slate-btn" onClick={onClose}>
            取消
          </button>
        </div>
      </div>
    </div>
  );
};
