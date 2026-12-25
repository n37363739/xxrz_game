import React, { useEffect, useRef, useState } from 'react';
import { getSceneImage, type SceneBgKey } from '../assets/spriteRegistry';
import { PET_MAP } from '../data/itemsAndPets';
import { SKILL_MAP } from '../data/skills';
import {
  LiveBattleSession,
  type BattleEvent,
  type BattleFighter,
  type BattleVfxType,
  type FighterStatus,
} from '../engine/battleEngine';
import { sfx } from '../engine/soundEngine';
import { ChibiAvatar, PetAvatar, drawChibiFighterCanvas } from './ChibiAvatar';
import { SkillIconTile } from './GameIcons';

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
  progress: number;
}

interface BattleStageProps {
  title: string;
  bgType: SceneBgKey;
  leftTeam: BattleFighter[];
  rightTeam: BattleFighter[];
  initialSpeed: 1 | 2 | 4;
  onSpeedChange: (spd: 1 | 2 | 4) => void;
  onComplete: (winner: 'left' | 'right', logs: string[]) => void;
}

function collectStatusBadges(st: FighterStatus): { label: string; color: string }[] {
  const list: { label: string; color: string }[] = [];
  if (st.eightGates > 0) list.push({ label: `八门×${st.eightGates}`, color: '#2eb85c' });
  if (st.bloodboilTurns > 0) list.push({ label: `热血(${st.bloodboilTurns})`, color: '#e03c28' });
  if (st.sunset) list.push({ label: '日落', color: '#e67e22' });
  if (st.mistTurns > 0) list.push({ label: `雾隐(${st.mistTurns})`, color: '#3498db' });
  if (st.cursedSeal) list.push({ label: '天咒', color: '#8e44ad' });
  if (st.invincibleTurns > 0) list.push({ label: `祈祷(${st.invincibleTurns})`, color: '#f1c40f' });
  if (st.frozenTurns > 0) list.push({ label: `冰封(${st.frozenTurns})`, color: '#00bcd4' });
  if (st.stunTurns > 0) list.push({ label: `眩晕(${st.stunTurns})`, color: '#f39c12' });
  if (st.drunkTurns > 0) list.push({ label: `醉酒(${st.drunkTurns})`, color: '#d35400' });
  if (st.poisonTurns > 0) list.push({ label: `剧毒(${st.poisonTurns})`, color: '#27ae60' });
  if (st.mirageTurns > 0) list.push({ label: `奈落(${st.mirageTurns})`, color: '#e84393' });
  if (st.fiveSealTurns > 0) list.push({ label: `五封(${st.fiveSealTurns})`, color: '#9b59b6' });
  if (st.reaperSealTurns > 0) list.push({ label: `尸鬼(${st.reaperSealTurns})`, color: '#34495e' });
  if (st.paralyzeTurns > 0) list.push({ label: `麻痹(${st.paralyzeTurns})`, color: '#2980b9' });
  return list;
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
  const [logs, setLogs] = useState<string[]>([`【${title}】决斗开始！`]);
  const [cutIn, setCutIn] = useState<{
    side: 'left' | 'right';
    outfitId: string;
    actorName: string;
    skillName: string;
    color: string;
  } | null>(null);

  const [hudSnap, setHudSnap] = useState(() => ({
    left: sessionRef.current.left,
    right: sessionRef.current.right,
    leftIdx: 0,
    rightIdx: 0,
    finished: false,
    winner: null as 'left' | 'right' | null,
  }));

  const animStateRef = useRef({
    leftOffsetX: 0,
    rightOffsetX: 0,
    leftHitTimer: 0,
    rightHitTimer: 0,
    leftSubLogTimer: 0,
    rightSubLogTimer: 0,
    shakeTimer: 0,
    popups: [] as FloatingPopup[],
    vfxs: [] as ActiveVfx[],
    nextId: 1,
    completedSent: false,
  });

  const handleSpeedClick = (s: 1 | 2 | 4) => {
    sfx.playClick();
    setSpeed(s);
    onSpeedChange(s);
  };

  const handleSkip = () => {
    sfx.playClick();
    const sess = sessionRef.current;
    const winner = sess.runToCompletion();
    const allLogs = [`【${title}】快进结算：`, ...sess.events.map((e) => e.logText)];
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
      if (winner === 'left') sfx.playSuccessFanfare();
      else sfx.playFail();
      onComplete(winner, allLogs);
    }
  };

  // Combat ATB Step Loop
  useEffect(() => {
    const intervalMs = Math.round(320 / speed);
    const timer = window.setInterval(() => {
      const sess = sessionRef.current;
      if (sess.finished) {
        if (!animStateRef.current.completedSent && sess.winner) {
          animStateRef.current.completedSent = true;
          if (sess.winner === 'left') sfx.playSuccessFanfare();
          else sfx.playFail();
          onComplete(
            sess.winner,
            [`【${title}】`, ...sess.events.map((e) => e.logText)]
          );
        }
        return;
      }

      const newEvents: BattleEvent[] = sess.stepTick();
      const anim = animStateRef.current;

      newEvents.forEach((ev) => {
        const targetX = ev.targetSide === 'left' ? 275 : 685;
        const fromX = ev.actorSide === 'left' ? 275 : 685;

        if (ev.type === 'skill_banner' && ev.skillName) {
          const actor = ev.actorSide === 'left' ? sess.left : sess.right;
          const skDef = ev.skillId ? SKILL_MAP[ev.skillId] : undefined;
          setCutIn({
            side: ev.actorSide,
            outfitId: actor.outfitId,
            actorName: actor.name,
            skillName: ev.skillName,
            color: skDef?.iconColor ?? '#d9482b',
          });
          if (ev.vfx === 'log_sub') {
            if (ev.actorSide === 'left') anim.leftSubLogTimer = 28;
            else anim.rightSubLogTimer = 28;
          }
        }

        if (ev.type === 'damage') {
          if (ev.actorSide === 'left') anim.leftOffsetX = 165;
          else anim.rightOffsetX = -165;

          if (ev.targetSide === 'left') anim.leftHitTimer = 15;
          else anim.rightHitTimer = 15;

          if (ev.isCrit || ev.vfx === 'bomb') {
            anim.shakeTimer = 12;
          }

          if (ev.vfx === 'fire' || ev.vfx === 'bomb') sfx.playHit('fire');
          else if (ev.vfx === 'thunder') sfx.playHit('thunder');
          else if (ev.vfx === 'ice' || ev.vfx === 'water') sfx.playHit('ice');
          else sfx.playHit('slash');
        } else if (ev.type === 'heal') {
          sfx.playHit('heal');
        }

        if (ev.vfx) {
          anim.vfxs.push({
            id: anim.nextId++,
            type: ev.vfx,
            fromX,
            toX: targetX,
            y: 330,
            progress: 0,
          });
        }

        anim.popups.push({
          id: anim.nextId++,
          x: targetX + (Math.random() - 0.5) * 52,
          y: 235 - (anim.popups.length % 3) * 24,
          vy: -1.35,
          text: ev.floatingText,
          color: ev.floatingColor,
          alpha: 1,
          scale: ev.isCrit ? 1.38 : 1.04,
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

  // Auto-fade Skill Cut-in Banner
  useEffect(() => {
    if (!cutIn) return;
    const t = window.setTimeout(() => setCutIn(null), Math.round(1050 / Math.sqrt(speed)));
    return () => window.clearTimeout(t);
  }, [cutIn, speed]);

  // 60FPS Widescreen Flash Combat Canvas Renderer (960 x 470, zero letterbox!)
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

        ctx.save();
        ctx.clearRect(0, 0, w, h);

        if (anim.shakeTimer > 0) {
          anim.shakeTimer -= 1;
          ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8);
        }

        // 1. Full-bleed cover background draw (zero black bars!)
        const bgImg = getSceneImage(bgType);
        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
          const canvasRatio = w / h;
          let sx = 0,
            sy = 0,
            sw = bgImg.naturalWidth,
            sh = bgImg.naturalHeight;
          if (imgRatio > canvasRatio) {
            sw = bgImg.naturalHeight * canvasRatio;
            sx = (bgImg.naturalWidth - sw) / 2;
          } else {
            sh = bgImg.naturalWidth / canvasRatio;
            sy = (bgImg.naturalHeight - sh) * 0.62; // Keep ground platform aligned at bottom!
          }
          ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, w, h);
        } else {
          const grad = ctx.createLinearGradient(0, 0, 0, h);
          grad.addColorStop(0, '#233654');
          grad.addColorStop(1, '#3d2e22');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        }

        // Subtle atmospheric particles (embers / snow / spirit motes)
        for (let i = 0; i < 16; i++) {
          const mx = (i * 73 + elapsed * 28) % w;
          const my = 95 + Math.sin(elapsed * 1.6 + i) * 32 + ((i * 23) % 240);
          ctx.fillStyle =
            bgType === 'las_noches'
              ? 'rgba(110, 238, 255, 0.42)'
              : 'rgba(255, 224, 178, 0.45)';
          ctx.beginPath();
          ctx.arc(mx, my, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Flying Thunder God Stormcloud Overhead if either fighter equipped it!
        const hasThunderCloud =
          sess.left.skills.includes('flying_thunder_god') ||
          sess.right.skills.includes('flying_thunder_god');
        if (hasThunderCloud) {
          const cloudX = w / 2 + Math.sin(elapsed * 1.3) * 180;
          ctx.save();
          ctx.fillStyle = 'rgba(28, 33, 52, 0.86)';
          ctx.beginPath();
          ctx.arc(cloudX - 28, 125, 22, 0, Math.PI * 2);
          ctx.arc(cloudX, 118, 28, 0, Math.PI * 2);
          ctx.arc(cloudX + 30, 126, 21, 0, Math.PI * 2);
          ctx.fill();
          if (Math.sin(elapsed * 12) > 0.72) {
            ctx.strokeStyle = '#ffe066';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(cloudX, 142);
            ctx.lineTo(cloudX - 12, 172);
            ctx.lineTo(cloudX + 8, 178);
            ctx.lineTo(cloudX - 6, 215);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Smooth ease back from dash attack
        anim.leftOffsetX *= 0.82;
        anim.rightOffsetX *= 0.82;
        if (anim.leftHitTimer > 0) anim.leftHitTimer -= 1;
        if (anim.rightHitTimer > 0) anim.rightHitTimer -= 1;
        if (anim.leftSubLogTimer > 0) anim.leftSubLogTimer -= 1;
        if (anim.rightSubLogTimer > 0) anim.rightSubLogTimer -= 1;

        const floorY = 428;
        const leftX = 255 + anim.leftOffsetX;
        const rightX = 705 + anim.rightOffsetX;

        // 2. Draw Left & Right Chibi Fighters + Companion Pets
        drawChibiFighterCanvas(ctx, sess.left.outfitId, leftX, floorY, 'right', elapsed, {
          scale: 1.08,
          isAttacking: anim.leftOffsetX > 18,
          isHit: anim.leftHitTimer > 0,
          subLogActive: anim.leftSubLogTimer > 0,
          petId: sess.left.petId,
          petPlusLevel: sess.left.petPlusLevel,
          status: sess.left.status,
        });

        drawChibiFighterCanvas(ctx, sess.right.outfitId, rightX, floorY, 'left', elapsed, {
          scale: 1.08,
          isAttacking: anim.rightOffsetX < -18,
          isHit: anim.rightHitTimer > 0,
          subLogActive: anim.rightSubLogTimer > 0,
          petId: sess.right.petId,
          petPlusLevel: sess.right.petPlusLevel,
          status: sess.right.status,
        });

        // 3. Draw Dramatic Jutsu VFX Projectiles & Explosions
        anim.vfxs = anim.vfxs.filter((v) => v.progress < 1);
        anim.vfxs.forEach((v) => {
          v.progress = Math.min(1, v.progress + 0.065 * Math.sqrt(speed));
          const curX = v.fromX + (v.toX - v.fromX) * v.progress;
          const alpha = 1 - Math.pow(v.progress, 2.2) * 0.65;
          ctx.save();
          ctx.globalAlpha = alpha;

          if (v.type === 'fire' || v.type === 'bomb') {
            const rad = v.type === 'bomb' ? 28 + v.progress * 44 : 26 + Math.sin(v.progress * Math.PI) * 20;
            const fg = ctx.createRadialGradient(curX, v.y, 4, curX, v.y, rad);
            fg.addColorStop(0, '#fff9c4');
            fg.addColorStop(0.45, '#ff7043');
            fg.addColorStop(1, 'rgba(216, 42, 20, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(curX, v.y, rad, 0, Math.PI * 2);
            ctx.fill();
          } else if (v.type === 'wind') {
            // Spinning Rasengan / Gale Wind Orb!
            ctx.translate(curX, v.y);
            ctx.rotate(elapsed * 18);
            const wg = ctx.createRadialGradient(0, 0, 3, 0, 0, 34);
            wg.addColorStop(0, '#ffffff');
            wg.addColorStop(0.5, '#4fc3f7');
            wg.addColorStop(1, 'rgba(3, 169, 244, 0)');
            ctx.fillStyle = wg;
            ctx.beginPath();
            ctx.arc(0, 0, 34, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#e1f5fe';
            ctx.lineWidth = 2.5;
            for (let a = 0; a < 3; a++) {
              ctx.beginPath();
              ctx.arc(0, 0, 22, a * 2.1, a * 2.1 + 1.3);
              ctx.stroke();
            }
          } else if (v.type === 'thunder') {
            // Jagged Chidori / Thunderfall lightning beam!
            ctx.strokeStyle = '#80d8ff';
            ctx.shadowColor = '#29b6f6';
            ctx.shadowBlur = 14;
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(v.fromX, v.y - 10);
            const segs = 6;
            for (let s = 1; s <= segs; s++) {
              const lx = v.fromX + ((v.toX - v.fromX) * s) / segs;
              const ly = v.y + (s === segs ? 0 : (Math.random() - 0.5) * 48);
              ctx.lineTo(lx, ly);
            }
            ctx.stroke();
          } else if (v.type === 'ice' || v.type === 'water') {
            ctx.fillStyle = 'rgba(128, 222, 234, 0.82)';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            for (let k = -2; k <= 2; k++) {
              const ix = v.toX + k * 18;
              const ih = 58 * Math.sin(v.progress * Math.PI);
              ctx.beginPath();
              ctx.moveTo(ix - 10, floorY);
              ctx.lineTo(ix, floorY - ih - 24);
              ctx.lineTo(ix + 10, floorY);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          } else if (v.type === 'earth') {
            // Rising Earth Mud Wall Rampart!
            const wallX = (v.fromX + v.toX) / 2;
            const wallH = 105 * Math.sin(v.progress * Math.PI);
            ctx.fillStyle = '#8d6e63';
            ctx.strokeStyle = '#3e2723';
            ctx.lineWidth = 3;
            ctx.fillRect(wallX - 22, floorY - wallH, 44, wallH);
            ctx.strokeRect(wallX - 22, floorY - wallH, 44, wallH);
          } else if (v.type === 'heal') {
            ctx.strokeStyle = '#69f0ae';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(v.toX, floorY - 72, 48 * v.progress + 18, 0, Math.PI * 2);
            ctx.stroke();
          } else if (v.type === 'seal' || v.type === 'illusion') {
            ctx.strokeStyle = v.type === 'seal' ? '#ce93d8' : '#f48fb1';
            ctx.lineWidth = 3;
            ctx.translate(v.toX, floorY - 78);
            ctx.rotate(elapsed * 5);
            ctx.strokeRect(-36, -36, 72, 72);
            ctx.rotate(Math.PI / 4);
            ctx.strokeRect(-36, -36, 72, 72);
          } else {
            // Crescent Weapon Slash Arc
            ctx.strokeStyle = '#fff8e1';
            ctx.shadowColor = '#ffb300';
            ctx.shadowBlur = 10;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(v.toX, v.y, 48, -0.9, 0.9);
            ctx.stroke();
          }
          ctx.restore();
        });

        // 4. Floating Combat Damage & Jutsu Callout Popups
        anim.popups = anim.popups.filter((p) => p.alpha > 0.04);
        anim.popups.forEach((p) => {
          p.y += p.vy;
          p.alpha -= 0.017;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.font = `900 ${Math.round(21 * p.scale)}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 4.5;
          ctx.strokeStyle = '#1b1109';
          ctx.strokeText(p.text, p.x, p.y);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
          ctx.restore();
        });

        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [bgType, speed]);

  const leftHpPct = Math.max(0, Math.min(100, (hudSnap.left.hp / hudSnap.left.maxHp) * 100));
  const leftCkPct = Math.max(0, Math.min(100, (hudSnap.left.chakra / hudSnap.left.maxChakra) * 100));
  const rightHpPct = Math.max(0, Math.min(100, (hudSnap.right.hp / hudSnap.right.maxHp) * 100));
  const rightCkPct = Math.max(0, Math.min(100, (hudSnap.right.chakra / hudSnap.right.maxChakra) * 100));

  const leftBadges = collectStatusBadges(hudSnap.left.status);
  const rightBadges = collectStatusBadges(hudSnap.right.status);
  const leftPet = hudSnap.left.petId ? PET_MAP[hudSnap.left.petId] : undefined;
  const rightPet = hudSnap.right.petId ? PET_MAP[hudSnap.right.petId] : undefined;

  return (
    <div className="pn1-battle-shell">
      {/* Main Widescreen Flash Arena Viewport with Top Overlaid Fighter Portraits & Bars */}
      <div className="pn1-battle-arena-box">
        <canvas ref={canvasRef} width={960} height={470} className="pn1-battle-canvas" />

        {/* Original PN1 Overlaid Top Battle HUD */}
        <div className="pn1-battle-top-hud">
          {/* Left Fighter HUD */}
          <div className="pn1-bf-hud left">
            <div className="pn1-bf-portrait">
              <ChibiAvatar outfitId={hudSnap.left.outfitId} size={62} mode="portrait" />
              <span className="pn1-bf-lv">Lv.{hudSnap.left.level}</span>
              {leftPet && (
                <div className="pn1-bf-pet-mini" title={`出战灵宠：${leftPet.name}`}>
                  <PetAvatar petId={leftPet.id} size={28} />
                </div>
              )}
            </div>
            <div className="pn1-bf-bars">
              <div className="pn1-bf-name-row">
                <strong>
                  {hudSnap.left.name}
                  {hudSnap.left.plusLevel > 0 ? ` +${hudSnap.left.plusLevel}` : ''}
                </strong>
                {leftTeam.length > 1 && (
                  <span className="pn1-team-idx">
                    小队 {hudSnap.leftIdx + 1}/{leftTeam.length}
                  </span>
                )}
              </div>
              <div className="pn1-gloss-bar hp">
                <div className="pn1-gloss-fill hp-left" style={{ width: `${leftHpPct}%` }} />
                <span>
                  HP {Math.max(0, hudSnap.left.hp)} / {hudSnap.left.maxHp}
                </span>
              </div>
              <div className="pn1-gloss-bar ck">
                <div className="pn1-gloss-fill ck-fill" style={{ width: `${leftCkPct}%` }} />
                <span>
                  CK {Math.max(0, hudSnap.left.chakra)} / {hudSnap.left.maxChakra}
                </span>
              </div>
              <div className="pn1-atb-track">
                <div className="pn1-atb-fill" style={{ width: `${Math.min(100, hudSnap.left.atb)}%` }} />
              </div>
              {leftBadges.length > 0 && (
                <div className="pn1-bf-status-row">
                  {leftBadges.map((b) => (
                    <span key={b.label} className="pn1-status-chip" style={{ background: b.color }}>
                      {b.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Center VS & Speed Controls */}
          <div className="pn1-battle-center-vs">
            <div className="pn1-stage-tag">{title}</div>
            <div className="pn1-vs-emblem">VS</div>
            <div className="pn1-speed-group">
              {([1, 2, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`pn1-spd-btn ${speed === s ? 'active' : ''}`}
                  onClick={() => handleSpeedClick(s)}
                >
                  {s}x
                </button>
              ))}
              {!hudSnap.finished && (
                <button
                  id="btn-battle-skip"
                  type="button"
                  className="pn1-spd-btn skip"
                  onClick={handleSkip}
                >
                  跳过
                </button>
              )}
            </div>
          </div>

          {/* Right Fighter HUD */}
          <div className="pn1-bf-hud right">
            <div className="pn1-bf-bars align-right">
              <div className="pn1-bf-name-row right">
                {rightTeam.length > 1 && (
                  <span className="pn1-team-idx">
                    守卫 {hudSnap.rightIdx + 1}/{rightTeam.length}
                  </span>
                )}
                <strong>{hudSnap.right.name}</strong>
              </div>
              <div className="pn1-gloss-bar hp">
                <div className="pn1-gloss-fill hp-right" style={{ width: `${rightHpPct}%` }} />
                <span>
                  HP {Math.max(0, hudSnap.right.hp)} / {hudSnap.right.maxHp}
                </span>
              </div>
              <div className="pn1-gloss-bar ck">
                <div className="pn1-gloss-fill ck-fill" style={{ width: `${rightCkPct}%` }} />
                <span>
                  CK {Math.max(0, hudSnap.right.chakra)} / {hudSnap.right.maxChakra}
                </span>
              </div>
              <div className="pn1-atb-track">
                <div className="pn1-atb-fill" style={{ width: `${Math.min(100, hudSnap.right.atb)}%` }} />
              </div>
              {rightBadges.length > 0 && (
                <div className="pn1-bf-status-row right">
                  {rightBadges.map((b) => (
                    <span key={b.label} className="pn1-status-chip" style={{ background: b.color }}>
                      {b.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="pn1-bf-portrait">
              <ChibiAvatar outfitId={hudSnap.right.outfitId} size={62} mode="portrait" flip />
              <span className="pn1-bf-lv">Lv.{hudSnap.right.level}</span>
              {rightPet && (
                <div className="pn1-bf-pet-mini left" title={`出战灵宠：${rightPet.name}`}>
                  <PetAvatar petId={rightPet.id} size={28} flip />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Anime Jutsu Skill Cut-In Strip */}
        {cutIn && (
          <div
            className={`pn1-jutsu-cutin ${cutIn.side}`}
            style={{ '--cutin-color': cutIn.color } as React.CSSProperties}
          >
            <div className="pn1-cutin-face">
              <ChibiAvatar
                outfitId={cutIn.outfitId}
                size={54}
                mode="portrait"
                flip={cutIn.side === 'right'}
              />
            </div>
            <div className="pn1-cutin-texts">
              <span className="pn1-cutin-actor">{cutIn.actorName} · 奥义发动</span>
              <strong className="pn1-cutin-skill">【{cutIn.skillName}】！</strong>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Equipped 6-Skill Bar + Combat Scroll Log */}
      <div className="pn1-battle-bottom-strip">
        <div className="pn1-battle-skills-strip">
          <span className="pn1-strip-label">出战忍术：</span>
          {hudSnap.left.skills.map((skId) => {
            const sk = SKILL_MAP[skId];
            if (!sk) return null;
            const cd = hudSnap.left.cooldowns[skId] ?? 0;
            return (
              <div
                key={skId}
                className={`pn1-battle-sk-tile-box ${cd > 0 ? 'cooling' : ''}`}
                title={`${sk.name}（查克拉 ${sk.chakraCost}）`}
              >
                <SkillIconTile skillId={skId} name={sk.name} size={34} dimmed={cd > 0} />
                <span className="pn1-battle-sk-name">{sk.name.slice(0, 4)}</span>
                {cd > 0 && <em className="pn1-battle-sk-cd">{cd}T</em>}
              </div>
            );
          })}
        </div>

        <div className="pn1-battle-log-box">
          {logs.slice(-4).map((line, i) => (
            <div key={i} className="pn1-battle-log-line">
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
