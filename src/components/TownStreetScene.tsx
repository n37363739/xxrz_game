import React, { useEffect, useRef, useState } from 'react';
import { ITEM_SPRITES, SCENE_BACKGROUNDS, type SceneBgKey } from '../assets/spriteRegistry';
import type { GameWindowId } from '../data/quests';
import { VALHALLA_STAGES, WORLD_ZONES, getLasNochesEnemy, villageToSceneId } from '../data/worlds';
import { sfx } from '../engine/soundEngine';
import type { ActiveSceneId, EnemyTemplate, VillageId } from '../types/game';
import { ChibiAvatar, PetAvatar } from './ChibiAvatar';

export interface TownHotspot {
  id: string;
  label: string;
  xPct: number;
  yPct: number;
  walkX: number;
  hasExclamation?: boolean;
  badgeText?: string;
  onTrigger: () => void;
}

export function getSceneDisplayTitle(
  activeScene: ActiveSceneId,
  village: VillageId,
  currentZoneId: string
): string {
  switch (activeScene) {
    case 'angel_city':
      return '天使城 (中立主城)';
    case 'fire_village':
      return '火国·火之村';
    case 'wind_village':
      return '风国·风之村';
    case 'water_village':
      return '水国·水之村';
    case 'lightning_village':
      return '雷国·雷之村';
    case 'earth_village':
      return '土国·土之村';
    case 'demon_city':
      return '恶魔城 (副本禁地)';
    case 'valhalla_hub':
      return '恶魔城·英灵神殿';
    case 'las_noches_exterior':
      return '恶魔城·虚夜宫外圈';
    case 'field_zone': {
      const z = WORLD_ZONES.find((wz) => wz.id === currentZoneId) ?? WORLD_ZONES[0];
      return z.name.replace(/（.*）/, '');
    }
    default:
      return `天使城 (${village})`;
  }
}

interface TownStreetSceneProps {
  activeScene: ActiveSceneId;
  currentZoneId: string;
  playerName: string;
  village: VillageId;
  level: number;
  arenaShortStamp: string;
  outfitId: string;
  outfitName: string;
  outfitPlus: number;
  petId?: string;
  petPlus?: number;
  lasNochesFloor: number;
  lasNochesActiveFloor: number;
  lasNochesPendingExp: number;
  fauxBodies: number;
  valhallaDailyLeft: number;
  bossPermitCount: number;
  hasClaimableQuest: boolean;
  onChangeScene: (scene: ActiveSceneId, zoneId?: string) => void;
  onOpenWindow: (win: GameWindowId) => void;
  onSelectValhallaStage: (stageId: string) => void;
  onStartWildBattle: (enemy: EnemyTemplate, zoneId: string, multiCount?: number, useBossPermit?: boolean) => void;
  onOpenBatchAttackModal: (enemy: EnemyTemplate, zoneId: string) => void;
  onStartLasNochesDuel: (floor: number) => void;
  onEatRamenAndShop: (mode: 'ramen' | 'shop') => void;
}

export const TownStreetScene: React.FC<TownStreetSceneProps> = ({
  activeScene,
  currentZoneId,
  playerName,
  village,
  level,
  arenaShortStamp,
  outfitId,
  outfitName,
  outfitPlus,
  petId,
  petPlus = 0,
  lasNochesFloor,
  lasNochesActiveFloor,
  lasNochesPendingExp,
  fauxBodies,
  valhallaDailyLeft,
  bossPermitCount,
  hasClaimableQuest,
  onChangeScene,
  onOpenWindow,
  onSelectValhallaStage,
  onStartWildBattle,
  onOpenBatchAttackModal,
  onStartLasNochesDuel,
  onEatRamenAndShop,
}) => {
  const [playerX, setPlayerX] = useState<number>(45);
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [isWalking, setIsWalking] = useState(false);
  const targetRef = useRef<{ x: number; onArrive?: () => void } | null>(null);
  const posRef = useRef<number>(45);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const tgt = targetRef.current;
      if (tgt) {
        const diff = tgt.x - posRef.current;
        if (Math.abs(diff) <= 0.9) {
          posRef.current = tgt.x;
          setPlayerX(tgt.x);
          setIsWalking(false);
          const cb = tgt.onArrive;
          targetRef.current = null;
          if (cb) cb();
        } else {
          const dir = diff > 0 ? 1 : -1;
          posRef.current += dir * 44 * dt;
          setPlayerX(posRef.current);
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const walkTo = (destXPct: number, onArrive?: () => void) => {
    const clamped = Math.max(16, Math.min(75, destXPct));
    if (clamped > posRef.current + 0.5) setFacing('right');
    else if (clamped < posRef.current - 0.5) setFacing('left');

    if (Math.abs(clamped - posRef.current) < 2.5) {
      if (onArrive) onArrive();
      return;
    }
    setIsWalking(true);
    targetRef.current = { x: clamped, onArrive };
  };

  const handleGroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickXPct = ((e.clientX - rect.left) / rect.width) * 100;
    const clickYPct = ((e.clientY - rect.top) / rect.height) * 100;
    if (clickYPct >= 50 && clickXPct <= 79) {
      sfx.playClick();
      walkTo(clickXPct);
    }
  };

  const currentZone = WORLD_ZONES.find((z) => z.id === currentZoneId) ?? WORLD_ZONES[0];
  const isTownOrVillage =
    activeScene === 'angel_city' ||
    activeScene === 'fire_village' ||
    activeScene === 'wind_village' ||
    activeScene === 'water_village' ||
    activeScene === 'lightning_village' ||
    activeScene === 'earth_village';

  const resolveBgKey = (): SceneBgKey => {
    if (activeScene === 'demon_city') return 'demon_city';
    if (activeScene === 'valhalla_hub') return 'valhalla_sanctum';
    if (activeScene === 'las_noches_exterior') return 'las_noches_desert';
    if (activeScene === 'field_zone') return currentZone.bg;
    return activeScene;
  };

  const bgUrl = SCENE_BACKGROUNDS[resolveBgKey()] ?? SCENE_BACKGROUNDS.angel_city;
  const homeVillageScene = villageToSceneId(village);

  // Build scene-specific floating cloud hotspots (all xPct <= 75.5% so right-side HUD never overlaps!)
  let hotspots: TownHotspot[] = [];

  if (isTownOrVillage) {
    hotspots = [
      {
        id: 'spot_shop',
        label: '城市商店',
        xPct: 10.5,
        yPct: 48,
        walkX: 22,
        onTrigger: () => onOpenWindow('shop'),
      },
      {
        id: 'spot_forge',
        label: '铸造小屋',
        xPct: 19.5,
        yPct: 66,
        walkX: 25,
        hasExclamation: true,
        onTrigger: () => onOpenWindow('forge'),
      },
      {
        id: 'spot_training',
        label: '训练大厅',
        xPct: 26,
        yPct: 31,
        walkX: 30,
        onTrigger: () => onOpenWindow('training'),
      },
      {
        id: 'spot_skills',
        label: activeScene === 'angel_city' ? '天使圣殿·技能' : '忍术大厅·技能',
        xPct: 38,
        yPct: 41,
        walkX: 40,
        hasExclamation: true,
        onTrigger: () => onOpenWindow('skills'),
      },
      {
        id: 'spot_market',
        label: '交易市场',
        xPct: 47,
        yPct: 58,
        walkX: 46,
        onTrigger: () => onOpenWindow('market'),
      },
      {
        id: 'spot_tournament',
        label: '世界比武大会',
        xPct: 54,
        yPct: 28,
        walkX: 52,
        hasExclamation: true,
        onTrigger: () => onOpenWindow('tournament'),
      },
      {
        id: 'spot_synth',
        label: '百变合成屋',
        xPct: 62.5,
        yPct: 63,
        walkX: 60,
        hasExclamation: true,
        onTrigger: () => onOpenWindow('synthesis'),
      },
      {
        id: 'spot_arena',
        label: '竞技场',
        xPct: 73.5,
        yPct: 38,
        walkX: 69,
        hasExclamation: true,
        onTrigger: () => onOpenWindow('arena'),
      },
      {
        id: 'spot_pets',
        label: '宠物小屋',
        xPct: 74.5,
        yPct: 67,
        walkX: 71,
        onTrigger: () => onOpenWindow('pets'),
      },
      {
        id: 'spot_demon_gate',
        label: '前往恶魔城(副本)',
        xPct: 66,
        yPct: 24,
        walkX: 64,
        hasExclamation: true,
        onTrigger: () => onChangeScene('demon_city'),
      },
      {
        id: 'spot_switch_capital',
        label: activeScene === 'angel_city' ? `回${village}` : '前往天使城',
        xPct: 14,
        yPct: 74,
        walkX: 18,
        onTrigger: () =>
          onChangeScene(activeScene === 'angel_city' ? homeVillageScene : 'angel_city'),
      },
    ];
  } else if (activeScene === 'demon_city') {
    // 1:1 恶魔城 (audit_国家介绍_6.jpg + audit_虚夜进入_0.jpg + audit_英灵进入_0.jpg)
    hotspots = [
      {
        id: 'demon_las_noches',
        label: `勇破虚夜宫 (最高${lasNochesFloor}/150层)`,
        xPct: 32,
        yPct: 48,
        walkX: 33,
        hasExclamation: true,
        onTrigger: () => {
          onChangeScene('las_noches_exterior');
          onOpenWindow('las_noches');
        },
      },
      {
        id: 'demon_valhalla',
        label: `挑战英灵殿 (今日剩${valhallaDailyLeft}次)`,
        xPct: 69,
        yPct: 34,
        walkX: 66,
        hasExclamation: true,
        onTrigger: () => onChangeScene('valhalla_hub'),
      },
      {
        id: 'demon_rankings',
        label: '虚夜宫排行榜',
        xPct: 50,
        yPct: 27,
        walkX: 49,
        onTrigger: () => onOpenWindow('rankings'),
      },
      {
        id: 'demon_back_angel',
        label: '返回天使城',
        xPct: 15,
        yPct: 73,
        walkX: 18,
        onTrigger: () => onChangeScene('angel_city'),
      },
    ];
  } else if (activeScene === 'valhalla_hub') {
    // 1:1 英灵殿迷雾大厅 (manual_英灵界面_0.jpg: 5 Gothic Spire Dungeons)
    hotspots = [
      ...VALHALLA_STAGES.map((stg) => ({
        id: `vh_spire_${stg.id}`,
        label: stg.shortName ?? stg.name,
        xPct: Math.min(74.5, stg.hubPos?.xPct ?? 50),
        yPct: stg.hubPos?.yPct ?? 50,
        walkX: Math.min(72, stg.hubPos?.xPct ?? 50),
        hasExclamation: level >= stg.levelReq,
        onTrigger: () => onSelectValhallaStage(stg.id),
      })),
      {
        id: 'vh_back_demon',
        label: '返回恶魔城',
        xPct: 14,
        yPct: 77,
        walkX: 18,
        onTrigger: () => onChangeScene('demon_city'),
      },
    ];
  } else if (activeScene === 'las_noches_exterior') {
    const nextFl = Math.min(150, (lasNochesActiveFloor > 0 ? lasNochesActiveFloor : lasNochesFloor) + 1);
    hotspots = [
      {
        id: 'ln_palace_dome',
        label: `虚夜宫内殿·第${nextFl}层决战`,
        xPct: 60,
        yPct: 33,
        walkX: 58,
        hasExclamation: true,
        onTrigger: () => onStartLasNochesDuel(nextFl),
      },
      {
        id: 'ln_urahara_panel',
        label: '浦原喜助·冲层/自动挂机/领奖',
        xPct: 31,
        yPct: 47,
        walkX: 33,
        hasExclamation: lasNochesPendingExp > 0,
        onTrigger: () => onOpenWindow('las_noches'),
      },
      {
        id: 'ln_rank_board',
        label: '虚夜宫150层排行',
        xPct: 46,
        yPct: 24,
        walkX: 46,
        onTrigger: () => onOpenWindow('rankings'),
      },
      {
        id: 'ln_back_demon',
        label: '返回恶魔城',
        xPct: 15,
        yPct: 75,
        walkX: 18,
        onTrigger: () => onChangeScene('demon_city'),
      },
    ];
  } else if (activeScene === 'field_zone') {
    hotspots = [
      {
        id: 'field_explore_monument',
        label: '野外探索·翻5张绿忍牌',
        xPct: 29,
        yPct: 52,
        walkX: 31,
        hasExclamation: true,
        onTrigger: () => onOpenWindow('explore'),
      },
      {
        id: 'field_world_map',
        label: '切换区域·樱之大陆',
        xPct: 49,
        yPct: 34,
        walkX: 48,
        onTrigger: () => onOpenWindow('world_map'),
      },
      {
        id: 'field_back_town',
        label: `回城 (${village})`,
        xPct: 14,
        yPct: 74,
        walkX: 18,
        onTrigger: () => onChangeScene(homeVillageScene),
      },
    ];
  }

  const nextLnFloor = Math.min(
    150,
    (lasNochesActiveFloor > 0 ? lasNochesActiveFloor : lasNochesFloor) + 1
  );
  const lnGuardian = getLasNochesEnemy(nextLnFloor);

  return (
    <div className="pn1-town-viewport" onClick={handleGroundClick}>
      <img
        src={bgUrl}
        alt={getSceneDisplayTitle(activeScene, village, currentZoneId)}
        className="pn1-town-bg-img"
        draggable={false}
      />

      {/* Ambient Atmospheric Layer: Sakura Petals in Towns, Eerie Mist Sparks in Demon City / Valhalla */}
      {isTownOrVillage && (
        <div className="pn1-sakura-layer" aria-hidden="true">
          {Array.from({ length: 10 }).map((_, idx) => (
            <span
              key={idx}
              className="pn1-petal"
              style={{
                left: `${(idx * 9.5) % 95}%`,
                animationDelay: `${(idx * 0.9) % 8}s`,
                animationDuration: `${8 + (idx % 4) * 1.5}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* ================= 2011 Official Field Map Top Monster Portrait Strip (英灵普通: 怪物头像在游戏界面顶部按等级排列) ================= */}
      {activeScene === 'field_zone' && (
        <div className="pn1-field-top-monster-bar" onClick={(e) => e.stopPropagation()}>
          <div className="pn1-field-zone-badge">
            <strong>{currentZone.name}</strong>
            <span>恶魔讨伐证：{bossPermitCount} 张</span>
          </div>
          <div className="pn1-field-monster-cards">
            {currentZone.monsters.map((mon) => (
              <div key={mon.id} className={`pn1-field-mon-chip ${mon.isBoss ? 'boss' : ''}`}>
                <div className="pn1-field-mon-face">
                  <ChibiAvatar outfitId={mon.outfitId} size={40} mode="portrait" showAura={false} />
                  <em>Lv.{mon.level}</em>
                </div>
                <div className="pn1-field-mon-meta">
                  <strong>
                    {mon.isBoss ? '★BOSS ' : ''}
                    {mon.name}
                  </strong>
                  <div className="pn1-field-mon-btns">
                    <button
                      type="button"
                      className="pn1-red-battle-btn xs"
                      onClick={() => {
                        sfx.playClick();
                        onStartWildBattle(mon, currentZone.id, 1, Boolean(mon.isBoss));
                      }}
                      title={
                        mon.isBoss
                          ? '挑战场景BOSS（消耗1张恶魔讨伐证，必掉丰厚经验石子与高阶装备！）'
                          : '单独攻击 (-3VP)'
                      }
                    >
                      {mon.isBoss ? '讨伐令战' : '攻击'}
                    </button>
                    {!mon.isBoss && (
                      <button
                        type="button"
                        className="pn1-bronze-btn xs"
                        onClick={() => {
                          sfx.playClick();
                          onOpenBatchAttackModal(mon, currentZone.id);
                        }}
                        title="打开2011原版【连续攻击】挂机次数窗口"
                      >
                        连续
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= Las Noches Exterior Top Status Ribbon ================= */}
      {activeScene === 'las_noches_exterior' && (
        <div className="pn1-field-top-monster-bar las-noches-strip" onClick={(e) => e.stopPropagation()}>
          <div className="pn1-field-zone-badge">
            <strong>虚夜宫外圈 · 150层单人试炼</strong>
            <span>
              当前进度：第 {lasNochesActiveFloor} 层（历史最高 {lasNochesFloor} 层） · 累积经验池：
              <b style={{ color: '#ffe375' }}> {lasNochesPendingExp} EXP</b> · 替身义骸：{fauxBodies} 个
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="pn1-red-battle-btn small"
              onClick={() => {
                sfx.playClick();
                onStartLasNochesDuel(nextLnFloor);
              }}
            >
              挑战第 {nextLnFloor} 层
            </button>
            <button
              type="button"
              className="pn1-bronze-btn small"
              onClick={() => {
                sfx.playClick();
                onOpenWindow('las_noches');
              }}
            >
              浦原喜助面板
            </button>
          </div>
        </div>
      )}

      {/* ================= Floating Outlined Cloud Labels ================= */}
      {hotspots.map((spot) => (
        <button
          key={spot.id}
          id={`town-${spot.id}`}
          type="button"
          className="pn1-city-cloud-label"
          style={{ left: `${spot.xPct}%`, top: `${spot.yPct}%` }}
          onClick={(e) => {
            e.stopPropagation();
            sfx.playClick();
            walkTo(spot.walkX, spot.onTrigger);
          }}
        >
          {spot.hasExclamation && <span className="pn1-city-excl">!</span>}
          <span className="pn1-city-label-text">{spot.label}</span>
        </button>
      ))}

      {/* ================= Scene-Specific Standing NPCs & Monsters ================= */}
      {isTownOrVillage && (
        <>
          <button
            id="npc-ramen-recover"
            type="button"
            className="pn1-town-npc"
            style={{ left: '35%', top: '77%' }}
            onClick={(e) => {
              e.stopPropagation();
              sfx.playSuccessFanfare();
              onEatRamenAndShop('ramen');
            }}
            title="点击免费吃一碗一乐拉面补满行动力"
          >
            <span className="pn1-npc-quest-mark">一乐拉面(满VP)</span>
            <ChibiAvatar outfitId="tsunade" size={76} showAura={false} />
            <span className="pn1-npc-name">五代火影·纲手</span>
          </button>

          <button
            id="npc-kakashi-quests"
            type="button"
            className="pn1-town-npc"
            style={{ left: '54%', top: '78%' }}
            onClick={(e) => {
              e.stopPropagation();
              sfx.playClick();
              walkTo(51, () => onOpenWindow('quests'));
            }}
            title="点击查看任务界面"
          >
            <span className={`pn1-npc-quest-mark ${hasClaimableQuest ? 'claimable' : ''}`}>
              {hasClaimableQuest ? '？领奖' : '！任务'}
            </span>
            <ChibiAvatar outfitId="kakashi" size={76} flip showAura={false} />
            <span className="pn1-npc-name">指导上忍·卡卡西</span>
          </button>
        </>
      )}

      {(activeScene === 'demon_city' || activeScene === 'las_noches_exterior') && (
        <button
          id="npc-urahara-guide"
          type="button"
          className="pn1-town-npc"
          style={{ left: '33%', top: '76%' }}
          onClick={(e) => {
            e.stopPropagation();
            sfx.playClick();
            walkTo(36, () => onOpenWindow('las_noches'));
          }}
          title="浦原喜助：虚夜宫跳层支援与累积经验结算"
        >
          <span className="pn1-npc-quest-mark claimable">虚夜宫向导</span>
          <img
            src={ITEM_SPRITES.npc_urahara}
            alt="浦原喜助"
            style={{ width: 76, height: 76, objectFit: 'contain' }}
            draggable={false}
          />
          <span className="pn1-npc-name">浦原喜助</span>
        </button>
      )}

      {(activeScene === 'demon_city' || activeScene === 'valhalla_hub') && (
        <button
          id="npc-oni-gatekeeper"
          type="button"
          className="pn1-town-npc"
          style={{ left: activeScene === 'demon_city' ? '64%' : '45%', top: '76%' }}
          onClick={(e) => {
            e.stopPropagation();
            sfx.playClick();
            if (activeScene === 'demon_city') {
              walkTo(62, () => onChangeScene('valhalla_hub'));
            } else {
              onOpenWindow('valhalla');
            }
          }}
          title="恶魔城看守：进入英灵殿多人组队副本"
        >
          <span className="pn1-npc-quest-mark">英灵殿看守(剩{valhallaDailyLeft}次)</span>
          <img
            src={ITEM_SPRITES.npc_oni_keeper}
            alt="恶魔城看守"
            style={{ width: 74, height: 74, objectFit: 'contain' }}
            draggable={false}
          />
          <span className="pn1-npc-name">恶魔城看守</span>
        </button>
      )}

      {activeScene === 'las_noches_exterior' && (
        <button
          id="npc-lasnoches-floor-boss"
          type="button"
          className="pn1-town-npc"
          style={{ left: '63%', top: '77%' }}
          onClick={(e) => {
            e.stopPropagation();
            sfx.playClick();
            walkTo(57, () => onStartLasNochesDuel(nextLnFloor));
          }}
          title={`点击直接挑战 ${lnGuardian.name} (${lnGuardian.title})`}
        >
          <span className="pn1-npc-quest-mark claimable">{lnGuardian.title}</span>
          <ChibiAvatar outfitId={lnGuardian.outfitId} size={86} flip />
          <span className="pn1-npc-name">{lnGuardian.name}</span>
        </button>
      )}

      {activeScene === 'field_zone' && (
        <>
          {/* Standing Field Slot Machine Prop */}
          <button
            id="field-slot-machine-prop"
            type="button"
            className="pn1-town-npc"
            style={{ left: '34%', top: '77%' }}
            onClick={(e) => {
              e.stopPropagation();
              sfx.playClick();
              walkTo(34, () => onOpenWindow('explore'));
            }}
            title="野外拉杆老虎机与探索翻牌"
          >
            <span className="pn1-npc-quest-mark">拉杆老虎机</span>
            <img
              src={ITEM_SPRITES.prop_slot_machine}
              alt="拉杆老虎机"
              style={{ width: 72, height: 72, objectFit: 'contain' }}
              draggable={false}
            />
            <span className="pn1-npc-name">幸运摇奖机</span>
          </button>

          {/* Standing Scene Patrol Monster */}
          {currentZone.monsters[0] && (
            <button
              id="field-patrol-monster"
              type="button"
              className="pn1-town-npc"
              style={{ left: '61%', top: '78%' }}
              onClick={(e) => {
                e.stopPropagation();
                sfx.playClick();
                walkTo(56, () => onStartWildBattle(currentZone.monsters[0], currentZone.id, 1, false));
              }}
            >
              <span className="pn1-npc-quest-mark">Lv.{currentZone.monsters[0].level} 巡逻怪</span>
              <ChibiAvatar outfitId={currentZone.monsters[0].outfitId} size={78} flip showAura={false} />
              <span className="pn1-npc-name">{currentZone.monsters[0].name}</span>
            </button>
          )}

          {/* Standing Scene BOSS (audit_英灵BOSS_0.jpg: requires 恶魔讨伐证) */}
          {currentZone.monsters[currentZone.monsters.length - 1] && (
            <button
              id="field-scene-boss"
              type="button"
              className="pn1-town-npc"
              style={{ left: '74%', top: '77%' }}
              onClick={(e) => {
                e.stopPropagation();
                sfx.playClick();
                const boss = currentZone.monsters[currentZone.monsters.length - 1];
                walkTo(69, () => onStartWildBattle(boss, currentZone.id, 1, true));
              }}
              title="消耗 1 张【恶魔讨伐证】讨伐场景BOSS！"
            >
              <span className="pn1-npc-quest-mark claimable">
                ★场景BOSS (需讨伐证)
              </span>
              <ChibiAvatar
                outfitId={currentZone.monsters[currentZone.monsters.length - 1].outfitId}
                size={90}
                flip
              />
              <span className="pn1-npc-name">
                {currentZone.monsters[currentZone.monsters.length - 1].name}
              </span>
            </button>
          )}
        </>
      )}

      {/* ================= Walkable Player Chibi Avatar + Following Pet ================= */}
      <div
        className={`pn1-town-player ${isWalking ? 'walking' : 'idle'}`}
        style={{ left: `${playerX}%`, top: '81%' }}
      >
        <div className="pn1-player-overhead">
          <span className="pn1-overhead-rank">[{arenaShortStamp}]</span>{' '}
          <span className="pn1-overhead-village">{village}</span>{' '}
          <strong>{playerName}</strong>
          <div className="pn1-overhead-outfit">
            Lv.{level} · {outfitName.replace(/外套$/, '')}
            {outfitPlus > 0 ? `+${outfitPlus}` : ''}
          </div>
        </div>

        <div className="pn1-player-body-row">
          {petId && facing === 'right' && (
            <div className="pn1-following-pet left">
              <PetAvatar petId={petId} plusLevel={petPlus} size={52} />
            </div>
          )}
          <ChibiAvatar outfitId={outfitId} size={102} flip={facing === 'left'} />
          {petId && facing === 'left' && (
            <div className="pn1-following-pet right">
              <PetAvatar petId={petId} plusLevel={petPlus} size={52} flip />
            </div>
          )}
        </div>
        <div className="pn1-ground-shadow" />
      </div>
    </div>
  );
};
