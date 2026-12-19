import React, { useEffect, useRef, useState } from 'react';
import angelCityBg from '../assets/backgrounds/angel_city.jpg';
import forestArenaBg from '../assets/backgrounds/forest_arena.jpg';
import moonPalaceBg from '../assets/backgrounds/moon_palace.jpg';
import { PET_MAP } from '../data/itemsAndPets';
import { SKILL_MAP } from '../data/skills';
import {
  LiveBattleSession,
  type BattleEvent,
  type BattleFighter,
  type BattleVfxType,
} from '../engine/battleEngine';
import { ChibiAvatar, drawChibiFighterCanvas } from './ChibiAvatar';

interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  alpha: number;
  scale: number;
}

interface ActiveVfx {
  id: number;
  type: BattleVfxType;
  fromX: number;
  toX: number;
  y: number;
  progress: number; // 0 -> 1
}

interface BattleStageProps {
  title: string;
  bgType: 'angel_city' | 'forest_arena' | 'las_noches';
  leftTeam: BattleFighter[];
  rightTeam: BattleFighter[];
  initialSpeed: 1 | 2 | 4;
  onSpeedChange: (spd: 1 | 2 | 4) => void;
  onComplete: (winner: 'left' | 'right', logs: string[]) => void;
  onClose?: () => void;
}

const BG_URLS: Record<string, string> = {
  angel_city: angelCityBg,
  forest_arena: forestArenaBg,
  las_noches: moonPalaceBg,
};

const bgImageCache: Record<string, HTMLImageElement> = {};
function getArenaBg(bgType: string): HTMLImageElement | null {
  if (bgImageCache[bgType]) return bgImageCache[bgType];
  const img = new Image();
  img.src = BG_URLS[bgType] ?? forestArenaBg;
  bgImageCache[bgType] = img;
  return img;
}

export const BattleStage: React.FC<BattleStageProps> = ({
  title,
  bgType,
  leftTeam,
  rightTeam,
  initialSpeed,
  onSpeedChange,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<LiveBattleSession>(
    new LiveBattleSession(
      leftTeam.map((f) => ({ ...f, cooldowns: {}, status: { ...f.status } })),
      rightTeam.map((f) => ({ ...f, cooldowns: {}, status: { ...f.status } }))
    )
  );

  const [speed, setSpeed] = useState<1 | 2 | 4>(initialSpeed);
  const [logs, setLogs] = useState<string[]>([`⚔️ 【${title}】战斗正式打响！`]);
  const [banner, setBanner] = useState<{ side: 'left' | 'right'; text: string } | null>(null);
  const [hudSnap, setHudSnap] = useState(() => ({
    left: sessionRef.current.left,
    right: sessionRef.current.right,
    leftIdx: 0,
    rightIdx: 0,
    finished: false,
    winner: null as 'left' | 'right' | null,
  }));

  // Mutable animation state for 60fps canvas loop
  const animStateRef = useRef({
    leftOffsetX: 0,
    rightOffsetX: 0,
    leftHitTimer: 0,
    rightHitTimer: 0,
    leftSubLogTimer: 0,
    rightSubLogTimer: 0,
    popups: [] as FloatingPopup[],
    vfxs: [] as ActiveVfx[],
    nextId: 1,
    completedSent: false,
  });

  const handleSpeedClick = (s: 1 | 2 | 4) => {
    setSpeed(s);
    onSpeedChange(s);
  };

  const handleSkip = () => {
    const sess = sessionRef.current;
    const winner = sess.runToCompletion();
    const allLogs = [`⚔️ 【${title}】战斗快进结算：`, ...sess.events.map((e) => e.logText)];
    setLogs(allLogs.slice(-60));
    setHudSnap({
      left: { ...sess.left },
      right: { ...sess.right },
      leftIdx: sess.leftIdx,
      rightIdx: sess.rightIdx,
      finished: true,
      winner,
    });
    if (!animStateRef.current.completedSent) {
      animStateRef.current.completedSent = true;
      onComplete(winner, allLogs);
    }
  };

  // Combat ATB Step Timer
  useEffect(() => {
    const intervalMs = Math.round(310 / speed);
    const timer = window.setInterval(() => {
      const sess = sessionRef.current;
      if (sess.finished) {
        if (!animStateRef.current.completedSent && sess.winner) {
          animStateRef.current.completedSent = true;
          onComplete(
            sess.winner,
            [`⚔️ 【${title}】`, ...sess.events.map((e) => e.logText)]
          );
        }
        return;
      }

      const newEvents: BattleEvent[] = sess.stepTick();
      const anim = animStateRef.current;

      newEvents.forEach((ev) => {
        const targetX = ev.targetSide === 'left' ? 215 : 645;
        const fromX = ev.actorSide === 'left' ? 215 : 645;

        if (ev.type === 'skill_banner' && ev.skillName) {
          setBanner({
            side: ev.actorSide,
            text: `${ev.actorSide === 'left' ? sess.left.name : sess.right.name} · ${ev.skillName}！`,
          });
          if (ev.vfx === 'log_sub') {
            if (ev.actorSide === 'left') anim.leftSubLogTimer = 28;
            else anim.rightSubLogTimer = 28;
          }
        }

        if (ev.type === 'damage') {
          if (ev.actorSide === 'left') anim.leftOffsetX = 95;
          else anim.rightOffsetX = -95;

          if (ev.targetSide === 'left') anim.leftHitTimer = 14;
          else anim.rightHitTimer = 14;
        }

        if (ev.vfx) {
          anim.vfxs.push({
            id: anim.nextId++,
            type: ev.vfx,
            fromX,
            toX: targetX,
            y: 235,
            progress: 0,
          });
        }

        anim.popups.push({
          id: anim.nextId++,
          x: targetX + (Math.random() - 0.5) * 44,
          y: 175 - (anim.popups.length % 3) * 20,
          vy: -1.15,
          text: ev.floatingText,
          color: ev.floatingColor,
          alpha: 1,
          scale: ev.isCrit ? 1.28 : 1.0,
        });
      });

      if (newEvents.length > 0) {
        setLogs((prev) => [...prev, ...newEvents.map((e) => e.logText)].slice(-55));
      }

      setHudSnap({
        left: { ...sess.left, status: { ...sess.left.status } },
        right: { ...sess.right, status: { ...sess.right.status } },
        leftIdx: sess.leftIdx,
        rightIdx: sess.rightIdx,
        finished: sess.finished,
        winner: sess.winner,
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [speed, title, onComplete]);

  // 60FPS Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();

    const render = (now: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const elapsed = (now - startTime) / 1000;
        const sess = sessionRef.current;
        const anim = animStateRef.current;

        ctx.clearRect(0, 0, w, h);

        // 1. Painted Anime Stage Background
        const bgImg = getArenaBg(bgType);
        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          ctx.drawImage(bgImg, 0, 0, w, h);
          ctx.fillStyle = 'rgba(14, 16, 24, 0.16)';
          ctx.fillRect(0, 0, w, h);
        } else {
          const grad = ctx.createLinearGradient(0, 0, 0, h);
          grad.addColorStop(0, '#1f2b44');
          grad.addColorStop(1, '#362d26');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        }

        // Subtle atmospheric chakra motes
        for (let i = 0; i < 12; i++) {
          const mx = ((i * 89 + elapsed * 24) % w);
          const my = 60 + Math.sin(elapsed * 1.5 + i) * 35 + (i * 19) % 190;
          ctx.fillStyle = bgType === 'las_noches' ? 'rgba(120, 235, 255, 0.35)' : 'rgba(255, 224, 178, 0.4)';
          ctx.beginPath();
          ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Decay dash & hit timers
        anim.leftOffsetX *= 0.82;
        anim.rightOffsetX *= 0.82;
        if (anim.leftHitTimer > 0) anim.leftHitTimer--;
        if (anim.rightHitTimer > 0) anim.rightHitTimer--;
        if (anim.leftSubLogTimer > 0) anim.leftSubLogTimer--;
        if (anim.rightSubLogTimer > 0) anim.rightSubLogTimer--;

        const leftX = 215 + anim.leftOffsetX;
        const rightX = 645 + anim.rightOffsetX;
        const floorY = 248;

        // 2. Draw Left & Right Chibi Fighters + Pets
        drawChibiFighterCanvas(ctx, leftX, floorY, sess.left.outfitId, true, elapsed, {
          isAttacking: anim.leftOffsetX > 18,
          isHit: anim.leftHitTimer > 0,
          isFrozen: sess.left.status.frozenTurns > 0,
          isSubLog: anim.leftSubLogTimer > 0,
          petEmoji: sess.left.petId ? PET_MAP[sess.left.petId]?.emoji : undefined,
          eightGates: sess.left.status.eightGates,
        });

        drawChibiFighterCanvas(ctx, rightX, floorY, sess.right.outfitId, false, elapsed, {
          isAttacking: anim.rightOffsetX < -18,
          isHit: anim.rightHitTimer > 0,
          isFrozen: sess.right.status.frozenTurns > 0,
          isSubLog: anim.rightSubLogTimer > 0,
          petEmoji: sess.right.petId ? PET_MAP[sess.right.petId]?.emoji : undefined,
          eightGates: sess.right.status.eightGates,
        });

        // 3. Draw Active Jutsu VFX
        anim.vfxs = anim.vfxs.filter((vfx) => vfx.progress < 1);
        anim.vfxs.forEach((vfx) => {
          vfx.progress += 0.055 * Math.sqrt(speed);
          const p = Math.min(1, vfx.progress);
          const cx = vfx.fromX + (vfx.toX - vfx.fromX) * p;
          const cy = vfx.y;

          ctx.save();
          if (vfx.type === 'fire') {
            const rad = 18 + Math.sin(p * Math.PI) * 26;
            const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
            g.addColorStop(0, '#fff59d');
            g.addColorStop(0.5, '#ff5722');
            g.addColorStop(1, 'rgba(216, 67, 21, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
          } else if (vfx.type === 'thunder') {
            ctx.strokeStyle = '#80d8ff';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(vfx.toX - 18, cy - 130);
            ctx.lineTo(vfx.toX + 14, cy - 75);
            ctx.lineTo(vfx.toX - 12, cy - 35);
            ctx.lineTo(vfx.toX + 4, cy + 20);
            ctx.stroke();
          } else if (vfx.type === 'wind') {
            ctx.strokeStyle = 'rgba(77, 208, 225, 0.85)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(cx, cy, 24 + p * 18, 0, Math.PI * 3.2);
            ctx.stroke();
          } else if (vfx.type === 'water' || vfx.type === 'ice') {
            ctx.fillStyle = vfx.type === 'ice' ? 'rgba(128, 216, 255, 0.7)' : 'rgba(41, 182, 246, 0.65)';
            for (let k = -2; k <= 2; k++) {
              ctx.beginPath();
              ctx.moveTo(vfx.toX + k * 14, cy + 35);
              ctx.lineTo(vfx.toX + k * 14 - 7, cy - 25 * Math.sin(p * Math.PI));
              ctx.lineTo(vfx.toX + k * 14 + 7, cy + 35);
              ctx.fill();
            }
          } else if (vfx.type === 'earth' || vfx.type === 'bomb') {
            ctx.fillStyle = vfx.type === 'bomb' ? 'rgba(255, 160, 0, 0.75)' : 'rgba(189, 139, 76, 0.8)';
            ctx.beginPath();
            ctx.arc(vfx.toX, cy + 8, 15 + Math.sin(p * Math.PI) * 30, 0, Math.PI * 2);
            ctx.fill();
          } else if (vfx.type === 'heal') {
            ctx.strokeStyle = 'rgba(105, 240, 174, 0.85)';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(vfx.toX, cy + 10, 34 * p + 12, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            // Slash / Seal / Illusion arc
            ctx.strokeStyle = vfx.type === 'illusion' ? '#f48fb1' : '#fff8e1';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(vfx.toX, cy, 34, -0.8, 1.3);
            ctx.stroke();
          }
          ctx.restore();
        });

        // 4. Floating Damage / Status Popups
        anim.popups = anim.popups.filter((pop) => pop.alpha > 0.04);
        anim.popups.forEach((pop) => {
          pop.y += pop.vy;
          pop.alpha -= 0.016;
          ctx.save();
          ctx.globalAlpha = Math.max(0, pop.alpha);
          ctx.font = `bold ${Math.round(18 * pop.scale)}px "Noto Sans SC", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(12, 12, 18, 0.9)';
          ctx.strokeText(pop.text, pop.x, pop.y);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
          ctx.restore();
        });
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [bgType, speed]);

  const renderStatusBadges = (f: BattleFighter) => {
    const pills: { label: string; color: string }[] = [];
    if (f.status.sunset) pills.push({ label: '日落双倍', color: '#e04f33' });
    if (f.status.cursedSeal) pills.push({ label: '天之咒印', color: '#9c6ade' });
    if (f.status.eightGates > 0) pills.push({ label: `八门×${f.status.eightGates}`, color: '#e65100' });
    if (f.status.bloodboilTurns > 0) pills.push({ label: '热血', color: '#ff5722' });
    if (f.status.mistTurns > 0) pills.push({ label: '雾隐+闪', color: '#26a69a' });
    if (f.status.invincibleTurns > 0) pills.push({ label: '祈祷无敌', color: '#fbc02d' });
    if (f.status.frozenTurns > 0) pills.push({ label: '冰封', color: '#29b6f6' });
    if (f.status.drunkTurns > 0) pills.push({ label: '醉酒', color: '#42a5f5' });
    if (f.status.poisonTurns > 0) pills.push({ label: '剧毒', color: '#ab47bc' });
    if (f.status.mirageTurns > 0) pills.push({ label: '奈落烧蓝', color: '#ec407a' });
    if (f.status.fiveSealTurns > 0) pills.push({ label: '五行禁反', color: '#ffa726' });
    if (f.status.reaperSealTurns > 0) pills.push({ label: '尸鬼禁技', color: '#7e57c2' });
    return pills;
  };

  const { left, right } = hudSnap;

  return (
    <div className="battle-wrapper">
      {/* Top Pockie Ninja Classic Versus HUD */}
      <div className="battle-hud">
        {/* Left Fighter HUD */}
        <div className="fighter-hud left">
          <div className="fighter-portrait-box">
            <ChibiAvatar outfitId={left.outfitId} size={62} />
            {leftTeam.length > 1 && (
              <span className="team-count-tag">
                小队 {hudSnap.leftIdx + 1}/{leftTeam.length}
              </span>
            )}
          </div>
          <div className="fighter-bars">
            <div className="fighter-name-row">
              <strong>
                {left.name} {left.plusLevel > 0 ? `+${left.plusLevel}` : ''}
              </strong>
              <span className="fighter-lvl">Lv.{left.level}</span>
            </div>
            <div className="bar-track hp">
              <div
                className="bar-fill hp"
                style={{ width: `${Math.max(0, Math.min(100, (left.hp / left.maxHp) * 100))}%` }}
              />
              <span className="bar-text">
                HP {Math.max(0, left.hp)} / {left.maxHp}
              </span>
            </div>
            <div className="bar-track chakra">
              <div
                className="bar-fill chakra"
                style={{ width: `${Math.max(0, Math.min(100, (left.chakra / left.maxChakra) * 100))}%` }}
              />
              <span className="bar-text">
                CK {Math.max(0, left.chakra)} / {left.maxChakra}
              </span>
            </div>
            <div className="bar-track atb">
              <div className="bar-fill atb" style={{ width: `${Math.min(100, left.atb)}%` }} />
            </div>
            <div className="status-pill-row">
              {renderStatusBadges(left).map((p, idx) => (
                <span key={idx} className="status-pill" style={{ background: p.color }}>
                  {p.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Center VS & Speed Controls */}
        <div className="battle-center-controls">
          <div className="battle-stage-title">{title}</div>
          <div className="vs-emblem">VS</div>
          <div className="speed-btn-group">
            {([1, 2, 4] as const).map((s) => (
              <button
                key={s}
                id={`btn-battle-speed-${s}`}
                type="button"
                className={`speed-btn ${speed === s ? 'active' : ''}`}
                onClick={() => handleSpeedClick(s)}
              >
                {s}x
              </button>
            ))}
            {!hudSnap.finished && (
              <button
                id="btn-battle-skip"
                type="button"
                className="speed-btn skip"
                onClick={handleSkip}
              >
                跳过
              </button>
            )}
          </div>
        </div>

        {/* Right Fighter HUD */}
        <div className="fighter-hud right">
          <div className="fighter-bars align-right">
            <div className="fighter-name-row">
              <span className="fighter-lvl">Lv.{right.level}</span>
              <strong>
                {right.name} {right.plusLevel > 0 ? `+${right.plusLevel}` : ''}
              </strong>
            </div>
            <div className="bar-track hp">
              <div
                className="bar-fill hp enemy"
                style={{ width: `${Math.max(0, Math.min(100, (right.hp / right.maxHp) * 100))}%` }}
              />
              <span className="bar-text">
                HP {Math.max(0, right.hp)} / {right.maxHp}
              </span>
            </div>
            <div className="bar-track chakra">
              <div
                className="bar-fill chakra"
                style={{ width: `${Math.max(0, Math.min(100, (right.chakra / right.maxChakra) * 100))}%` }}
              />
              <span className="bar-text">
                CK {Math.max(0, right.chakra)} / {right.maxChakra}
              </span>
            </div>
            <div className="bar-track atb">
              <div className="bar-fill atb" style={{ width: `${Math.min(100, right.atb)}%` }} />
            </div>
            <div className="status-pill-row right">
              {renderStatusBadges(right).map((p, idx) => (
                <span key={idx} className="status-pill" style={{ background: p.color }}>
                  {p.label}
                </span>
              ))}
            </div>
          </div>
          <div className="fighter-portrait-box">
            <ChibiAvatar outfitId={right.outfitId} size={62} flip />
            {rightTeam.length > 1 && (
              <span className="team-count-tag">
                敌阵 {hudSnap.rightIdx + 1}/{rightTeam.length}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main 2D Side-Scrolling Canvas Stage */}
      <div className="canvas-arena-box">
        <canvas ref={canvasRef} width={860} height={320} className="battle-canvas" />
        {banner && !hudSnap.finished && (
          <div className={`jutsu-cutin-banner ${banner.side}`}>⚡ {banner.text}</div>
        )}
      </div>

      {/* Bottom Equipped 6-Skill Bar & Scrollable Combat Log */}
      <div className="battle-footer-grid">
        <div className="equipped-mini-skills">
          <span className="mini-label">己方6槽忍术：</span>
          {Array.from({ length: 6 }).map((_, i) => {
            const sk = left.skills[i] ? SKILL_MAP[left.skills[i]] : undefined;
            const cd = sk ? (left.cooldowns[sk.id] ?? 0) : 0;
            return (
              <div
                key={i}
                className="mini-skill-chip"
                style={{ borderColor: sk?.iconColor ?? '#6d5c48' }}
                title={sk ? `${sk.name}：${sk.desc}` : '空技能槽'}
              >
                {sk ? (
                  <>
                    <span className="sk-sym" style={{ background: sk.iconColor }}>
                      {sk.iconSymbol}
                    </span>
                    <span className="sk-nm">{sk.name}</span>
                    {cd > 0 && <span className="sk-cd">{cd}T</span>}
                  </>
                ) : (
                  <span className="sk-empty">空槽</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="combat-log-box">
          {logs.slice(-4).map((line, i) => (
            <div key={i} className="combat-log-line">
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
