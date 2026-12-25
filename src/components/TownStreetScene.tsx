import React, { useEffect, useRef, useState } from 'react';
import { SCENE_BACKGROUNDS } from '../assets/spriteRegistry';
import type { GameWindowId } from '../data/quests';
import { sfx } from '../engine/soundEngine';
import { ChibiAvatar, PetAvatar } from './ChibiAvatar';

export interface TownHotspot {
  id: string;
  label: string;
  xPct: number;
  yPct: number;
  walkX: number;
  hasExclamation?: boolean;
  action: 'ramen' | GameWindowId;
}

// Aligned 1:1 with the landmarks on angel_city_panorama.jpg (and safely clear of right-side 快速导航/任务导航!)
const ANGEL_CITY_LANDMARKS: TownHotspot[] = [
  {
    id: 'spot_shop',
    label: '城市商店',
    xPct: 9.5,
    yPct: 48,
    walkX: 24,
    action: 'shop',
  },
  {
    id: 'spot_forge',
    label: '铸造小屋',
    xPct: 19,
    yPct: 67,
    walkX: 26,
    hasExclamation: true,
    action: 'forge',
  },
  {
    id: 'spot_hall',
    label: '火影大厅·技能',
    xPct: 31,
    yPct: 43,
    walkX: 38,
    hasExclamation: true,
    action: 'skills',
  },
  {
    id: 'spot_valhalla',
    label: '英灵神殿',
    xPct: 50.5,
    yPct: 42,
    walkX: 48,
    action: 'valhalla',
  },
  {
    id: 'spot_tower',
    label: '虚夜宫·恶魔城',
    xPct: 62.5,
    yPct: 26,
    walkX: 58,
    hasExclamation: true,
    action: 'las_noches',
  },
  {
    id: 'spot_synth',
    label: '百变合成屋',
    xPct: 63.5,
    yPct: 65,
    walkX: 60,
    hasExclamation: true,
    action: 'synthesis',
  },
  {
    id: 'spot_arena',
    label: '竞技场',
    xPct: 75.5,
    yPct: 39,
    walkX: 70,
    hasExclamation: true,
    action: 'arena',
  },
  {
    id: 'spot_pets',
    label: '宠物小屋',
    xPct: 76.5,
    yPct: 68,
    walkX: 72,
    action: 'pets',
  },
];

interface TownStreetSceneProps {
  playerName: string;
  village: string;
  level: number;
  arenaShortStamp: string;
  outfitId: string;
  outfitName: string;
  outfitPlus: number;
  petId?: string;
  petPlus?: number;
  hasClaimableQuest: boolean;
  onOpenWindow: (win: GameWindowId) => void;
  onEatRamenAndShop: (mode: 'ramen' | 'shop') => void;
}

export const TownStreetScene: React.FC<TownStreetSceneProps> = ({
  playerName,
  village,
  level,
  arenaShortStamp,
  outfitId,
  outfitName,
  outfitPlus,
  petId,
  petPlus = 0,
  hasClaimableQuest,
  onOpenWindow,
  onEatRamenAndShop,
}) => {
  const [playerX, setPlayerX] = useState<number>(46);
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [isWalking, setIsWalking] = useState(false);
  const targetRef = useRef<{ x: number; onArrive?: () => void } | null>(null);
  const posRef = useRef<number>(46);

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
          posRef.current += dir * 42 * dt;
          setPlayerX(posRef.current);
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const walkTo = (destXPct: number, onArrive?: () => void) => {
    const clamped = Math.max(18, Math.min(76, destXPct));
    if (clamped > posRef.current + 0.5) setFacing('right');
    else if (clamped < posRef.current - 0.5) setFacing('left');

    if (Math.abs(clamped - posRef.current) < 2.5) {
      if (onArrive) onArrive();
      return;
    }
    setIsWalking(true);
    targetRef.current = { x: clamped, onArrive };
  };

  const handleCityClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickXPct = ((e.clientX - rect.left) / rect.width) * 100;
    const clickYPct = ((e.clientY - rect.top) / rect.height) * 100;
    if (clickYPct >= 52 && clickXPct <= 80) {
      sfx.playClick();
      walkTo(clickXPct);
    }
  };

  return (
    <div className="pn1-town-viewport" onClick={handleCityClick}>
      <img
        src={SCENE_BACKGROUNDS.angel_city}
        alt="天使城全景"
        className="pn1-town-bg-img"
        draggable={false}
      />

      {/* Subtle Cherry Blossom Petals */}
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

      {/* Authentic 2011 PN1 Floating Outlined Cloud Labels + Golden "!" Markers (01_操作界面说明_jpg.jpg) */}
      {ANGEL_CITY_LANDMARKS.map((spot) => (
        <button
          key={spot.id}
          id={`town-${spot.id}`}
          type="button"
          className="pn1-city-cloud-label"
          style={{ left: `${spot.xPct}%`, top: `${spot.yPct}%` }}
          onClick={(e) => {
            e.stopPropagation();
            sfx.playClick();
            if (spot.action === 'ramen') {
              onEatRamenAndShop('ramen');
            } else {
              walkTo(spot.walkX, () => onOpenWindow(spot.action as GameWindowId));
            }
          }}
        >
          {spot.hasExclamation && <span className="pn1-city-excl">!</span>}
          <span className="pn1-city-label-text">{spot.label}</span>
        </button>
      ))}

      {/* Ichiraku Ramen Quick Stamina NPC + Mentor Kakashi on the central bridge plaza */}
      <button
        id="npc-ramen-recover"
        type="button"
        className="pn1-town-npc"
        style={{ left: '37%', top: '76%' }}
        onClick={(e) => {
          e.stopPropagation();
          sfx.playSuccessFanfare();
          onEatRamenAndShop('ramen');
        }}
        title="点击免费吃一碗一乐拉面补满行动力"
      >
        <span className="pn1-npc-quest-mark">一乐拉面(满VP)</span>
        <ChibiAvatar outfitId="tsunade" size={78} showAura={false} />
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
        <ChibiAvatar outfitId="kakashi" size={78} flip showAura={false} />
        <span className="pn1-npc-name">指导上忍·卡卡西</span>
      </button>

      {/* Player Chibi Avatar + Following Pet on the Stone Plaza */}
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
