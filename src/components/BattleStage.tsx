import { drawImpact } from './impact';
import { BattleClock, contactFrames, dashOffset, dodgeOffset, isMeleeEffect, isProjectileEffect } from '../engine/battleClock';
import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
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

interface EffectTarget {
  targetSide: BattleEvent['targetSide'];
  targetIndex: number;
}

interface FloatingPopup extends EffectTarget {
  freezeNotice: boolean;
  popupDashStart?: number;
  id: number;
  x: number;
  y: number;
  delay: number;
  text: string;
  color: string;
  alpha: number;
  scale: number;
}

type PopupBox = { x: number; y: number; halfWidth: number; halfHeight: number };

// Keep recent hits closest to their targets. Move older lines upward first,
// then into the nearest free column when a long combo fills the stack.
function placePopup(used: PopupBox[], anchor: number, top: number, width: number, size: number, stageWidth: number) {
  const halfWidth = Math.min(stageWidth / 2, width / 2 + 4);
  const halfHeight = size / 2 + 3;
  const x = Math.max(halfWidth, Math.min(stageWidth - halfWidth, anchor));
  let best: PopupBox | undefined;
  for (let y = top; y >= halfHeight; y -= 29) {
    const row = used.filter(b => Math.abs(b.y - y) < b.halfHeight + halfHeight);
    const fits = (cx: number) => row.every(b => Math.abs(b.x - cx) >= b.halfWidth + halfWidth);
    if (fits(x)) return { x, y, halfWidth, halfHeight };
    for (const b of row) {
      const offset = b.halfWidth + halfWidth + 1;
      for (const cx of [b.x - offset, b.x + offset]) {
        if (cx < halfWidth || cx > stageWidth - halfWidth) continue;
        if (best && Math.abs(best.x - x) <= Math.abs(cx - x)) continue;
        if (fits(cx)) best = { x: cx, y, halfWidth, halfHeight };
      }
    }
  }
  return best;
}

interface ActiveVfx extends EffectTarget {
  id: number;
  type: BattleVfxType;
  skillId?: BattleEvent['skillId'];
  fromX: number;
  toX: number;
  y: number;
  age: number;
  flightFrames: number;
  missed: boolean;
  critical: boolean;
  blocked: boolean;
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

const HIT_FRAMES = 12;
const bgImageCache: Record<string, HTMLImageElement> = {};
function getArenaBg(bgType: string): HTMLImageElement | null {
  if (bgImageCache[bgType]) return bgImageCache[bgType];
  const img = new Image();
  img.src = BG_URLS[bgType] ?? forestArenaBg;
  bgImageCache[bgType] = img;
  return img;
}

function snapshot(session: LiveBattleSession) {
  const copy = (f: BattleFighter) => ({ ...f, status: { ...f.status }, cooldowns: { ...f.cooldowns } });
  return {
    loss: { left: 0, right: 0 },
    left: copy(session.left),
    right: copy(session.right),
    leftIdx: session.leftIdx,
    rightIdx: session.rightIdx,
    finished: session.finished,
    winner: session.winner,
  };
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
  const [session] = useState(() =>
    new LiveBattleSession(
      leftTeam.map((f) => ({ ...f, cooldowns: {}, status: { ...f.status } })),
      rightTeam.map((f) => ({ ...f, cooldowns: {}, status: { ...f.status } }))
    )
  );

  const [speed, setSpeed] = useState<1 | 2 | 4>(initialSpeed);
  const [paused, setPaused] = useState(false);
  const [frameNumber, setFrameNumber] = useState(0);
  const steps = useRef(0);
  const [logs, setLogs] = useState<string[]>([`⚔️ 【${title}】战斗正式打响！`]);
  const [banner, setBanner] = useState<{ side: 'left' | 'right'; text: string } | null>(null);
  const [hudSnap, setHudSnap] = useState(() => snapshot(session));

  // Mutable animation state for 60fps canvas loop
  const animStateRef = useRef({
    clock: new BattleClock(),
    leftDodge: 9,
    rightDodge: 9,
    leftDash: 18,
    rightDash: 18,
    bannerFrames: 0,
    koFrame: { left: null, right: null } as Record<'left' | 'right', number | null>,
    leftHitTimer: 0,
    rightHitTimer: 0,
    leftSubLogTimer: 0,
    rightSubLogTimer: 0,
    popups: [] as FloatingPopup[],
    vfxs: [] as ActiveVfx[],
    nextId: 1,
    visible: hudSnap,
    pending: [] as { due: number; events: BattleEvent[]; last: boolean }[],
    completedSent: false,
  });

  const handleSpeedClick = (s: 1 | 2 | 4) => {
    setSpeed(s);
    onSpeedChange(s);
  };

  const handleSkip = () => {
    const sess = session;
    setPaused(false);
    animStateRef.current.pending = [];
    animStateRef.current.koFrame = { left: null, right: null };
    animStateRef.current.leftHitTimer = animStateRef.current.rightHitTimer = 0;
    animStateRef.current.leftSubLogTimer = animStateRef.current.rightSubLogTimer = 0;
    animStateRef.current.leftDodge = animStateRef.current.rightDodge = 9;
    animStateRef.current.leftDash = animStateRef.current.rightDash = 18;
    animStateRef.current.popups = [];
    animStateRef.current.vfxs = [];
    const winner = sess.runToCompletion();
    const allLogs = [`⚔️ 【${title}】战斗快进结算：`, ...sess.events.map((e) => e.logText)];
    setLogs(allLogs.slice(-60));
    animStateRef.current.visible = snapshot(sess);
    setHudSnap(animStateRef.current.visible);
    if (!animStateRef.current.completedSent) {
      animStateRef.current.completedSent = true;
      onComplete(winner, allLogs);
    }
  };

  const showDueEvents = useEffectEvent(() => {
    const anim = animStateRef.current;
    const sess = session;
    while (anim.pending.length && anim.pending[0].due <= anim.clock.frame) {
      const { events, last } = anim.pending.shift()!;
      const before = anim.visible;
      // A later combo hit must not suppress the reaction to an earlier one.
      for (const event of events) {
        if (event.openingStatus || event.weakDefTurns !== undefined || event.mudTurns !== undefined
          || event.frozenTurns !== undefined || event.paralyzeTurns !== undefined || event.poisonTurns !== undefined
          || event.fiveSealTurns !== undefined || event.reaperSealTurns !== undefined || event.eightGates !== undefined
          || event.doubleChakraTurns !== undefined || event.blindTurns !== undefined || event.mirageTurns !== undefined
          || event.drunkTurns !== undefined || event.netTurns !== undefined || event.bloodboilTurns !== undefined) {
          // Show the status at contact, even when a follow-up changes it later.
          const side = event.targetSide;
          const fighter = anim.visible[side];
          const status = { ...fighter.status, ...event.openingStatus };
          if (event.bloodboilTurns !== undefined) status.bloodboilTurns = event.bloodboilTurns;
          if (event.netTurns !== undefined) status.netTurns = event.netTurns;
          if (event.drunkTurns !== undefined) status.drunkTurns = event.drunkTurns;
          if (event.mirageTurns !== undefined) status.mirageTurns = event.mirageTurns;
          if (event.blindTurns !== undefined) {
            status.blindTurns = event.blindTurns;
            if (!status.blindTurns) {
              anim.vfxs = anim.vfxs.filter(fx => fx.skillId !== 'darkness_genjutsu' || fx.targetSide !== side || fx.age < 0);
            }
          }
          if (event.frozenTurns !== undefined) status.frozenTurns = event.frozenTurns;
          if (event.doubleChakraTurns !== undefined) status.doubleChakraTurns = event.doubleChakraTurns;
          if (event.eightGates !== undefined) status.eightGates = event.eightGates;
          if (event.weakDefTurns !== undefined) status.weakDefTurns = event.weakDefTurns;
          if (event.mudTurns !== undefined) status.mudTurns = event.mudTurns;
          if (event.paralyzeTurns !== undefined) status.paralyzeTurns = event.paralyzeTurns;
          if (event.poisonTurns !== undefined) status.poisonTurns = event.poisonTurns;
          if (event.fiveSealTurns !== undefined) status.fiveSealTurns = event.fiveSealTurns;
          if (event.reaperSealTurns !== undefined) status.reaperSealTurns = event.reaperSealTurns;
          anim.visible = { ...anim.visible, [side]: { ...fighter, status } };
          if (event.frozenTurns === 0) {
            anim.popups = anim.popups.filter(p => !p.freezeNotice || p.targetSide !== side || p.delay > 0);
            anim.vfxs = anim.vfxs.filter(fx => fx.type !== 'ice' || fx.targetSide !== side || fx.age < 0);
          }
        }
        if (event.type === 'damage') {
          anim[`${event.targetSide}HitTimer`] = HIT_FRAMES;
          anim[`${event.targetSide}Dodge`] = 9;
        }
        if (event.type === 'dodge') anim[`${event.targetSide}Dodge`] = 0;
        // Lethal damage alone can still be reversed by Creation Rebirth.
        if (event.type === 'ko') anim.koFrame[event.targetSide] = anim.clock.frame;
        if ((event.type === 'skill_banner' || event.type === 'heal' || event.skillId === 'static_field') && event.skillName) {
          const side = event.actorSide;
          anim.bannerFrames = 52;
          setBanner({ side, text: `${anim.visible[side].name} · ${event.skillName}！` });
          if (event.skillId === 'substitution') anim[`${side}SubLogTimer`] = 5;
          if (!last && (event.skillId === 'prayer' || event.skillId === 'creation_rebirth')) {
            // The follow-up can still be in flight when this defense takes effect.
            const fighter = anim.visible[side];
            const status = { ...fighter.status };
            if (event.skillId === 'prayer') status.invincibleTurns = 1;
            else status.creationUsed = true;
            anim.visible = { ...anim.visible, [side]: { ...fighter, status } };
          }
        }
      }
      if (events.length) {
        setLogs(prev => [...prev, ...events.map(e => e.logText)].slice(-55));
      }
      if (last) {
        anim.visible = snapshot(sess);
        for (const event of events) {
          if (event.type !== 'relay') continue;
          const side = event.targetSide;
          const incoming = side === 'left' ? anim.visible.leftIdx : anim.visible.rightIdx;
          const keep = (cue: EffectTarget) => cue.targetSide !== side || cue.targetIndex === incoming;
          anim.popups = anim.popups.filter(keep);
          anim.vfxs = anim.vfxs.filter(keep);
          anim.koFrame[side] = null;
          anim[`${side}HitTimer`] = 0;
          anim[`${side}SubLogTimer`] = 0;
          anim[`${side}Dash`] = 18;
          anim[`${side}Dodge`] = 9;
          setBanner(current => current?.side === side ? null : current);
        }
        if (sess.finished && sess.winner && !anim.completedSent) {
          anim.completedSent = true;
          onComplete(sess.winner, sess.events.map(e => e.logText));
        }
      } else {
        // The engine has already resolved the entire combo (possibly even a relay).
        // The last event includes this frame's cast costs and gauges. Keep HP
        // tied to contact so a later hit cannot appear during the wind-up.
        const frame = events[events.length - 1];
        const hit = events.findLast(e => e.interceptedFrom || e.bloodboilTurns !== undefined || e.type === 'damage' ||
          e.type === 'heal' || e.type === 'chakra' || e.type === 'ko');
        const old = anim.visible;
        anim.visible = {
          ...old,
          left: { ...old.left, atb: frame.leftAtb,
            hp: hit?.leftHp ?? old.left.hp, chakra: frame.leftChakra },
          right: { ...old.right, atb: frame.rightAtb,
            hp: hit?.rightHp ?? old.right.hp, chakra: frame.rightChakra },
        };
      }
      // Track the net HP lost at this contact, excluding overkill and replacements.
      const loss = { ...before.loss };
      for (const side of ['left', 'right'] as const) {
        const index = side === 'left' ? 'leftIdx' : 'rightIdx';
        const delta = before[side].hp - anim.visible[side].hp;
        if (before[index] !== anim.visible[index] || delta < 0) loss[side] = 0;
        else if (delta > 0) {
          loss[side] = delta;
          // A chakra event (Death Mirage) can also start a new HP loss.
          anim[`${side}HitTimer`] = HIT_FRAMES;
        }
      }
      anim.visible = { ...anim.visible, loss };
      setHudSnap(anim.visible);
    }
  });

  const advanceBattle = useEffectEvent(() => {
    const sess = session;
    const anim = animStateRef.current;
    const newEvents: BattleEvent[] = sess.stepTick((leftAtb, rightAtb) => {
      const old = anim.visible;
      anim.visible = {
        ...old,
        left: { ...old.left, atb: leftAtb },
        right: { ...old.right, atb: rightAtb },
      };
    });

    // A late interception must not keep the actor disguised into the next turn.
    anim.leftSubLogTimer = anim.rightSubLogTimer = 0;
    const delays = contactFrames(newEvents);
    // A normal swing has no banner to refresh the HUD before its contact frame.
    if (delays[0] > 0) setHudSnap(anim.visible);
    newEvents.forEach((ev, index) => {
      const delay = delays[index];
      const due = anim.clock.frame + delay;
      const previous = anim.pending[anim.pending.length - 1];
      const last = index === newEvents.length - 1;
      if (previous?.due === due) {
        previous.events.push(ev);
        previous.last = last;
      } else {
        anim.pending.push({ due, events: [ev], last });
      }
      // The engine has already advanced, but the outgoing fighter stays on
      // screen until the relay frame. Only the entry notice belongs to the reserve.
      const targetSide = ev.targetSide;
      const pair = ev.type === 'relay' ? sess : anim.visible;
      const targetIndex = targetSide === 'left' ? pair.leftIdx : pair.rightIdx;
      const sourceSide = ev.interceptedFrom ?? ev.actorSide;
      const targetBase = targetSide === 'left' ? 215 : 645;
      // Both counter projectiles can catch the attacker during recovery.
      const retreat = (ev.vfx === 'fire' || ev.skillId === 'windstorm_array') && sourceSide !== targetSide
        ? dashOffset(anim[`${targetSide}Dash`] + delay) : 0;
      const targetX = targetBase + (targetSide === 'left' ? retreat : -retreat);
      const actorX = sourceSide === 'left' ? 215 : 645;

      const contact = ev.type === 'damage' || !!ev.interceptedFrom;
      const missed = ev.type === 'dodge';
      const melee = (contact || missed) && isMeleeEffect(ev.vfx);
      if (melee && sourceSide !== ev.targetSide) {
        if (sourceSide === 'left') anim.leftDash = 0;
        else anim.rightDash = 0;
      }
      const projectile = isProjectileEffect(ev.vfx);
      // A full-health notice needs only text. Preserve separate cleanse effects.
      const recovery = ev.type === 'heal' && (ev.vfx === 'pet' || ev.vfx === 'heal');
      const effect = recovery ? (ev.value ? 'heal' : undefined) : ev.vfx;
      if (effect && (!missed || projectile || effect === 'boltThrust' || effect === 'thunderfall')) {
        // A counter or follow-up starts at the preceding contact, from the
        // attacker's actual position at that point in the dash.
        const launch = projectile && (contact || missed || effect === 'flashStrike') ? (delays[index - 1] ?? 0) : 0;
        const dash = anim[`${sourceSide}Dash`];
        const offset = launch ? dashOffset(dash + launch) : 0;
        anim.vfxs.push({
          id: anim.nextId++,
          targetSide, targetIndex,
          type: effect,
          skillId: ev.skillId,
          fromX: actorX + (sourceSide === 'left' ? offset : -offset),
          toX: targetX,
          y: 235,
          missed,
          critical: !!ev.isCrit,
          blocked: !!ev.isBlocked,
          // Only travelling attacks need a head start before their contact frame.
          age: projectile ? -launch : -delay,
          flightFrames: ev.skillId === 'prayer' && !projectile ? 0
            : launch || effect === 'flashStrike' ? delay - launch : 13,
        });
      }

      anim.popups.push({
        freezeNotice: !!ev.frozenTurns,
        // Bind to this dash only, so old numbers never follow a later attack.
        popupDashStart: (recovery || ev.skillId === 'lotus' && ev.type === 'status') && anim[`${targetSide}Dash`] === 0 ? anim.clock.frame : undefined,
        id: anim.nextId++,
        targetSide, targetIndex,
        x: targetX + ((anim.nextId % 3) - 1) * 22,
        y: 175,
        delay,
        text: ev.floatingText,
        color: ev.floatingColor,
        alpha: 1,
        scale: ev.isCrit ? 1.28 : 1.0,
      });
      if (ev.chakraTransfer) {
        const { loss, gain } = ev.chakraTransfer;
        // Separate the two lines vertically while the fighters are within melee range.
        const common = { delay, freezeNotice: false, alpha: 1, scale: .9 };
        anim.popups.push({
          ...common, id: anim.nextId++, targetSide, targetIndex,
          x: targetX, y: 107, color: '#80cfff',
          text: loss ? `-${loss}查克拉` : '查克拉未减少',
        }, {
          ...common, id: anim.nextId++, targetSide: sourceSide,
          targetIndex: sourceSide === 'left' ? pair.leftIdx : pair.rightIdx,
          popupDashStart: anim[`${sourceSide}Dash`] === 0 ? anim.clock.frame : undefined,
          x: actorX, y: 84, color: '#74f5dc',
          text: gain ? `+${gain}查克拉` : '查克拉未增加',
        });
      }
    });

    // Empty ticks still refresh the action gauges.
    if (!newEvents.length) anim.pending.push({ due: anim.clock.frame, events: [], last: true });
  });

  const simulate = useEffectEvent((dt: number) => {
    const a = animStateRef.current;
    const frames = a.clock.advance(dt, speed, paused, steps.current > 0);
    if (paused && frames) steps.current--;
    for (let i = 0; i < frames; i++) {
      a.leftDodge++;
      a.rightDodge++;
      a.leftDash++;
      a.rightDash++;
      a.leftHitTimer--;
      a.rightHitTimer--;
      // Share the hit reaction clock. Pausing or stepping also freezes the marker.
      const { left, right } = a.visible.loss;
      if ((left && a.leftHitTimer <= 0) || (right && a.rightHitTimer <= 0)) {
        a.visible = { ...a.visible, loss: {
          left: a.leftHitTimer > 0 ? left : 0,
          right: a.rightHitTimer > 0 ? right : 0,
        } };
        setHudSnap(a.visible);
      }
      a.leftSubLogTimer--;
      a.rightSubLogTimer--;
      if (a.bannerFrames > 0 && --a.bannerFrames === 0) setBanner(null);
      a.vfxs.forEach(effect => { effect.age++; });
      a.popups.forEach(popup => {
        if (popup.delay > 0) popup.delay--;
        else {
          popup.y -= 1.15;
          popup.alpha -= 0.016;
        }
      });
      if (a.clock.step() && !session.finished) advanceBattle();
      if (a.pending.length) showDueEvents();
    }
    if (paused) setFrameNumber(a.clock.frame);
  });

  useEffect(() => {
    let rafId = 0;
    let previous = performance.now();
    const render = (now: number) => {
      simulate(now - previous);
      previous = now;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const elapsed = animStateRef.current.clock.frame / 60;
        const anim = animStateRef.current;
        const sess = anim.visible;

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

        // Only anticipate the next contact. Keep the current dodge until it
        // resolves, compressing the motion if a hit and a miss are close.
        const evade = (side: 'left' | 'right') => {
          const age = anim[`${side}Dodge`];
          for (const { due, events } of anim.pending) {
            const next = events.find(e => e.targetSide === side && (e.type === 'damage' || e.type === 'dodge'));
            if (!next) continue;
            const remaining = due - anim.clock.frame;
            if (next.type === 'damage') {
              // Fit the nine-frame recovery into the gap before impact.
              return dodgeOffset(age * 9 / Math.min(9, age + remaining));
            }
            const sinceHit = HIT_FRAMES - anim[`${side}HitTimer`];
            const lead = Math.min(5, sinceHit + remaining);
            return Math.max(dodgeOffset(age), dodgeOffset(-remaining * 5 / lead));
          }
          return dodgeOffset(age);
        };
        const leftX = 215 + dashOffset(anim.leftDash) - evade('left');
        const rightX = 645 - dashOffset(anim.rightDash) + evade('right');
        const floorY = 248;

        // 2. Draw Left & Right Chibi Fighters + Pets
        const drawSide = (side: 'left' | 'right', x: number) => {
          const fighter = sess[side];
          const facingRight = side === 'left';
          const ko = anim.koFrame[side];
          // Skip can finish a fight without playing its remaining KO events.
          if (sess.finished && fighter.hp <= 0 && ko === null) return;
          const progress = ko === null ? 0 : (anim.clock.frame - ko) / HIT_FRAMES;
          if (progress >= 1) return;

          ctx.save();
          if (ko !== null) {
            const recoil = 1 - (1 - progress) ** 3;
            x += (facingRight ? -1 : 1) * 42 * recoil;
            ctx.globalAlpha = 1 - progress * progress;
          }
          const lift = 44 * progress * (1 - progress);
          drawChibiFighterCanvas(ctx, x, floorY - lift, fighter.outfitId, facingRight, elapsed, {
            isAttacking: ko === null && anim[`${side}Dash`] < 12,
            isHit: anim[`${side}HitTimer`] > 0,
            isFrozen: fighter.status.frozenTurns > 0,
            isSubLog: ko === null && anim[`${side}SubLogTimer`] > 0,
            petEmoji: fighter.petId ? PET_MAP[fighter.petId]?.emoji : undefined,
            eightGates: fighter.status.eightGates,
          });
          ctx.restore();
        };
        drawSide('left', leftX);
        drawSide('right', rightX);

        // 3. Draw Active Jutsu VFX
        anim.vfxs = anim.vfxs.filter(vfx => vfx.age < (
          vfx.type === 'thunderfall' && vfx.missed ? 8 : vfx.flightFrames + 5
        ));
        anim.vfxs.forEach((vfx) => {
          if (vfx.age < 0) {
            // Charge at the moving hand even when the opponent will evade.
            if (vfx.type === 'boltThrust') {
              const left = vfx.targetSide === 'right';
              const x = left ? leftX + 35 : rightX - 35;
              const y = vfx.y - 26;
              const r = 12 + vfx.age;
              ctx.save();
              ctx.shadowColor = '#39aaff';
              ctx.shadowBlur = 14;
              ctx.fillStyle = '#8efaff';
              ctx.beginPath();
              ctx.arc(x, y, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#e3fdff';
              ctx.lineWidth = 2;
              for (let i = 0; i < 5; i++) {
                const a = i * Math.PI * 2 / 5 + vfx.age * 0.7;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + r * 1.6 * Math.cos(a), y + r * 1.6 * Math.sin(a));
                ctx.lineTo(x + r * 3 * Math.cos(a + .4), y + r * 3 * Math.sin(a + .4));
                ctx.stroke();
              }
              ctx.restore();
            }
            return;
          }
          // Keep the five-frame fade and the miss arc for shorter flights.
          const p = (vfx.age < vfx.flightFrames
            ? 13 * (vfx.age / vfx.flightFrames)
            : 13 + vfx.age - vfx.flightFrames) / 18;
          // At the last pre-relay frame there may only be room for impact.
          const cx = vfx.age >= vfx.flightFrames ? vfx.toX
            : vfx.fromX + (vfx.toX - vfx.fromX) * (vfx.age / vfx.flightFrames);
          const cy = vfx.y - 26 - (vfx.missed ? 115 * p * p : 0);

          ctx.save();
          ctx.globalAlpha = Math.min(1, (1 - p) * 4);
          const direction = vfx.toX >= vfx.fromX ? 1 : -1;
          if (vfx.skillId === 'prayer' && vfx.age >= vfx.flightFrames) {
            // Replace the hit flash with a protective arc facing the incoming attack.
            const age = vfx.age - vfx.flightFrames;
            ctx.translate(vfx.toX, cy);
            ctx.scale(direction, 1);
            ctx.globalAlpha = 1 - age / 5;
            ctx.shadowColor = '#ffa726';
            ctx.shadowBlur = 10;
            ctx.strokeStyle = '#ffda72';
            ctx.fillStyle = 'rgba(255, 210, 82, 0.19)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(0, 0, 45 + age * 2, 63, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#fff9d5';
            ctx.lineWidth = 5 - age;
            ctx.beginPath();
            ctx.ellipse(0, 0, 50 + age * 3, 68, 0, Math.PI * 0.72, Math.PI * 1.28);
            ctx.stroke();
          } else if (vfx.type === 'soulBind') {
            // The two strands meet at the leading light. Only a hit closes the binding.
            ctx.shadowColor = '#9b55ee';
            ctx.shadowBlur = 10;
            const age = vfx.age - vfx.flightFrames;
            if (age < 0) {
              const span = cx - vfx.fromX;
              const wave = 34 * Math.sin(vfx.age * .55);
              ctx.lineWidth = 3;
              for (const sign of [-1, 1]) {
                ctx.strokeStyle = sign > 0 ? '#deaaff' : '#9862eb';
                ctx.beginPath();
                ctx.moveTo(vfx.fromX, vfx.y - 26);
                ctx.bezierCurveTo(vfx.fromX + span * .35, cy + wave * sign,
                  cx - span * .35, cy - wave * sign, cx, cy);
                ctx.stroke();
              }
              ctx.fillStyle = '#f7deff';
              ctx.beginPath();
              ctx.arc(cx, cy, 6, 0, Math.PI * 2);
              ctx.fill();
            } else if (!vfx.missed && vfx.skillId !== 'substitution') {
              ctx.strokeStyle = '#ce92ff';
              ctx.lineWidth = 4 - age * .5;
              for (const sign of [-1, 1]) {
                ctx.beginPath();
                ctx.ellipse(cx, cy, 58 - age * 6, 19, sign * (.65 - age * .1), 0, Math.PI * 2);
                ctx.stroke();
              }
            }
          } else if (vfx.type === 'sealPalm') {
            // Five embers close around the imprint, then fade together.
            if (vfx.skillId !== 'substitution') {
              ctx.translate(vfx.toX, cy);
              ctx.scale(direction, 1);
              const settle = Math.min(1, vfx.age / 6);
              const radius = 28 + 22 * (1 - settle) ** 2;
              ctx.rotate(-0.45 * (1 - settle));
              ctx.globalAlpha = 1 - p * p;
              ctx.shadowColor = '#f35418';
              ctx.shadowBlur = 9;
              ctx.strokeStyle = '#ff873e';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(0, 0, radius - 9, 0, Math.PI * 2);
              ctx.stroke();
              for (let i = 0; i < 5; i++) {
                ctx.fillStyle = '#ffcf64';
                ctx.beginPath();
                ctx.arc(0, -radius, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(0, -radius + 5);
                ctx.quadraticCurveTo(12, -radius + 12, 0, -7);
                ctx.stroke();
                ctx.rotate(Math.PI * 2 / 5);
              }
            }
          } else if (vfx.type === 'ambush') {
            // A bright diagonal cut and a shorter return stroke, mirrored for the right side.
            ctx.translate(vfx.toX, cy);
            ctx.scale(direction, 1);
            ctx.globalAlpha = (1 - p) ** 2;
            ctx.shadowColor = '#832fc4';
            ctx.shadowBlur = 8;
            ctx.lineCap = 'round';
            for (const sign of [1, -1]) {
              const reach = (sign === 1 ? 56 : 38) + 26 * p;
              ctx.beginPath();
              ctx.moveTo(-reach + 44 * p, -sign * reach * 0.75);
              ctx.quadraticCurveTo(0, sign * 8, reach, sign * reach * 0.75);
              ctx.lineWidth = (vfx.critical ? 10 : 7) * (1 - p);
              ctx.strokeStyle = vfx.blocked ? '#74dfff' : '#dba6ff';
              ctx.stroke();
              ctx.lineWidth = 2 * (1 - p);
              ctx.strokeStyle = '#fff5ff';
              ctx.stroke();
            }
          } else if (vfx.type === 'scalpel') {
            // A fine edge sweeps upward, leaving two short trails that peel apart.
            ctx.translate(vfx.toX, cy);
            ctx.scale(direction, 1);
            ctx.rotate(-0.86);
            ctx.globalAlpha = (1 - p) ** 2;
            ctx.shadowColor = '#00c5e6';
            ctx.shadowBlur = 9;
            const reach = (vfx.critical ? 84 : 64) + 35 * p;
            const tail = -reach + 95 * p;
            ctx.strokeStyle = '#67f5ff';
            ctx.lineWidth = 2;
            for (const sign of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(tail, sign * (6 + p * 32));
              ctx.quadraticCurveTo(0, sign * (3 + p * 12), reach, 0);
              ctx.stroke();
            }
            ctx.fillStyle = vfx.blocked ? '#9ebaff' : '#f2ffff';
            ctx.beginPath();
            ctx.moveTo(tail, 0);
            ctx.lineTo(0, -4 * (1 - p));
            ctx.lineTo(reach + 12, 0);
            ctx.lineTo(0, 4 * (1 - p));
            ctx.fill();
          } else if (vfx.type === 'slash' || vfx.type === 'taijutsu') {
            const tint = vfx.blocked ? '#74dfff' : vfx.critical ? '#ff992e' : '#ffe5ad';
            drawImpact(ctx, vfx.toX, cy, direction, p, tint, vfx.critical);
          } else if (vfx.type === 'flashStrike') {
            ctx.shadowColor = '#ffaa26';
            ctx.shadowBlur = 10;
            if (vfx.age < vfx.flightFrames) {
              const trail = direction * Math.min(110, Math.abs(cx - vfx.fromX));
              ctx.strokeStyle = '#ffed91';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx - trail * .5, cy + 8);
              ctx.lineTo(cx - trail, cy - 5);
              ctx.stroke();
              ctx.fillStyle = '#fffbe3';
              ctx.beginPath();
              ctx.arc(cx, cy, 6, 0, Math.PI * 2);
              ctx.fill();
            } else {
              drawImpact(ctx, cx, cy, direction, (vfx.age - vfx.flightFrames) / 5, '#ffd54f', false);
            }
          } else if (vfx.type === 'steam') {
            // Steam rises around the moving caster, without a projectile impact.
            const x = vfx.targetSide === 'left' ? leftX : rightX;
            ctx.strokeStyle = '#ff9f54';
            ctx.lineWidth = 2;
            ctx.shadowColor = '#ff5722';
            ctx.shadowBlur = 9;
            ctx.beginPath();
            ctx.ellipse(x, floorY + 34, 24 + 19 * p, 7 + 4 * p, 0, 0, Math.PI * 2);
            ctx.stroke();
            for (let i = 0; i < 6; i++) {
              const rise = (p + (i % 3) / 3) % 1;
              const dx = (i < 3 ? -1 : 1) * (23 + 6 * (i % 3));
              const y = floorY + 36 - rise * 96;
              ctx.globalAlpha = Math.sin(rise * Math.PI) * (1 - p);
              ctx.strokeStyle = '#ffe0b2';
              ctx.lineWidth = 4 - 2 * rise;
              ctx.beginPath();
              ctx.moveTo(x + dx, y);
              ctx.bezierCurveTo(x + dx + 12, y - 10, x + dx - 12, y - 20, x + dx, y - 32);
              ctx.stroke();
            }
          } else if (vfx.type === 'fire') {
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 1; i <= 14; i++) {
              const trail = Math.min(Math.abs(cx - vfx.fromX), i * 8);
              ctx.fillStyle = i % 2 ? '#ff480066' : '#ffae3266';
              ctx.beginPath();
              ctx.arc(cx - direction * trail, cy + Math.sin(i * 2 + p * 15) * i,
                17 - i, 0, Math.PI * 2);
              ctx.fill();
            }
            if (!vfx.missed && vfx.age >= vfx.flightFrames) drawImpact(ctx, cx, cy, direction, (vfx.age - vfx.flightFrames) / 5, '#ff6228', true);
            const rad = 18 + Math.sin(p * Math.PI) * 26;
            const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
            g.addColorStop(0, '#fff59d');
            g.addColorStop(0.5, '#ff5722');
            g.addColorStop(1, 'rgba(216, 67, 21, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
          } else if (vfx.type === 'boltThrust') {
            if (!vfx.missed && vfx.skillId !== 'substitution') {
              ctx.translate(vfx.toX, cy);
              ctx.scale(direction, 1);
              ctx.shadowColor = '#258fff';
              ctx.shadowBlur = 12;
              ctx.strokeStyle = '#b1fcff';
              ctx.globalAlpha = (1 - p) ** 2;
              for (const sign of [-1, 0, 1]) {
                const spread = sign * (30 + 46 * p);
                ctx.lineWidth = (sign ? 2 : 6) * (1 - p);
                ctx.beginPath();
                ctx.moveTo(-65 + p * 70, 0);
                ctx.lineTo(-17, spread * .45);
                ctx.lineTo(-26, spread * .15);
                ctx.lineTo(6, 0);
                ctx.lineTo(28, spread * .8);
                ctx.lineTo(24, spread * .4);
                ctx.lineTo(59 + 26 * p, spread);
                ctx.stroke();
              }
            }
          } else if (vfx.type === 'thunderfall' && vfx.missed) {
            // Ground the miss away from the dodge. The next attack can land
            // three frames later, so only fading ground arcs should remain then.
            const inward = vfx.targetSide === 'left' ? 1 : -1;
            const x = vfx.toX + inward * 24;
            const age = vfx.age;
            ctx.shadowColor = '#429fff';
            ctx.shadowBlur = 8;
            if (age < 3) {
              ctx.globalAlpha = 1 - age / 3;
              ctx.strokeStyle = '#98ceff';
              ctx.lineWidth = 4 - age;
              ctx.beginPath();
              ctx.moveTo(x + inward * 20, floorY - 155);
              ctx.lineTo(x - inward * 9, floorY - 88);
              ctx.lineTo(x + inward * 10, floorY - 94);
              ctx.lineTo(x, floorY);
              ctx.stroke();
            }
            ctx.globalAlpha = 1 - age / 8;
            ctx.strokeStyle = '#69adf5';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (const sign of [-1, 1]) {
              const span = sign * (10 + age * 4);
              ctx.moveTo(x + span * .3, floorY);
              ctx.lineTo(x + span * .65, floorY - 7 + age);
              ctx.lineTo(x + span, floorY);
            }
            ctx.stroke();
          } else if (vfx.skillId === 'static_field') {
            // The shocked fighter can already be dashing. Anchor the field to
            // their current pose and use simulation time so paused arcs stay still.
            const x = vfx.targetSide === 'left' ? leftX : rightX;
            const y = floorY - 9;
            const radius = 36 + 8 * Math.sin(p * Math.PI);
            ctx.shadowColor = '#268bff';
            ctx.shadowBlur = 8;
            ctx.strokeStyle = '#92f4ff';
            ctx.lineWidth = 2.5 - p;
            ctx.beginPath();
            ctx.ellipse(x, y + 40, radius, 9, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            for (const sign of [-1, 1]) {
              ctx.moveTo(x + sign * radius, y + 40);
              for (let i = 1; i <= 8; i++) {
                const jitter = Math.sin(i * 11 + vfx.age * 2 + sign) * 8;
                ctx.lineTo(x + sign * (radius + jitter - i), y + 40 - 11 * i);
              }
            }
            ctx.stroke();
          } else if (vfx.type === 'thunder' || vfx.type === 'thunderfall') {
            ctx.shadowColor = '#429fff';
            ctx.shadowBlur = 14;
            ctx.strokeStyle = '#d2f5ff';
            ctx.lineWidth = 5 * (1 - p);
            ctx.beginPath();
            ctx.moveTo(vfx.toX - 18, cy - 130);
            ctx.lineTo(vfx.toX + 14, cy - 75);
            ctx.lineTo(vfx.toX - 12, cy - 35);
            ctx.lineTo(vfx.toX + 4, cy + 20);
            ctx.stroke();
          } else if (vfx.type === 'wind') {
            const sand = vfx.skillId === 'windstorm_array';
            if (sand) {
              // Frame-based orbits stay fixed while paused.
              for (let i = 0; i < 20; i++) {
                const angle = i * 2.4 + p * 14;
                const radius = 9 + (i * 7) % 31;
                ctx.fillStyle = i % 2 ? '#ffe09c' : '#d89039';
                ctx.fillRect(cx + direction * Math.cos(angle) * radius,
                  cy + Math.sin(angle) * radius * 0.8, 3 + i % 4, 2 + i % 3);
              }
            }
            ctx.strokeStyle = sand ? '#ffc66a' : 'rgba(77, 208, 225, 0.85)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            for (let i = 0; i < 3; i++) {
              const angle = direction * p * 10 + i * Math.PI * 2 / 3;
              ctx.beginPath();
              ctx.ellipse(cx, cy, 23 + p * 16, 31 + p * 24, angle, 0, 1.8);
              ctx.stroke();
            }
          } else if (vfx.type === 'ice') {
            // A single fan of faceted shards rises from the contact point.
            ctx.translate(vfx.toX, cy + 34);
            ctx.scale(direction, 1);
            const rise = 1 - (1 - Math.min(1, p * 4)) ** 3;
            ctx.globalAlpha *= 1 - p;
            for (let k = -2; k <= 2; k++) {
              const x = k * 12;
              const tip = x + k * 13 + 9;
              const height = (82 - 15 * Math.abs(k)) * (0.4 + 0.6 * rise);
              ctx.fillStyle = 'rgba(128, 216, 255, 0.7)';
              ctx.beginPath();
              ctx.moveTo(x - 10, 0);
              ctx.lineTo(tip, -height);
              ctx.lineTo(x + 10, 0);
              ctx.fill();
              ctx.fillStyle = '#dcfaff';
              ctx.beginPath();
              ctx.moveTo(x - 9, 0);
              ctx.lineTo(tip, -height);
              ctx.lineTo(x - 2, -height * 0.18);
              ctx.fill();
            }
          } else if (vfx.type === 'water') {
            ctx.fillStyle = 'rgba(41, 182, 246, 0.65)';
            for (let k = -2; k <= 2; k++) {
              ctx.beginPath();
              ctx.moveTo(vfx.toX + k * 14, cy + 35);
              ctx.lineTo(vfx.toX + k * 14 - 7, cy - 25 * Math.sin(p * Math.PI));
              ctx.lineTo(vfx.toX + k * 14 + 7, cy + 35);
              ctx.fill();
            }
          } else if (vfx.type === 'poisonDart') {
            const age = vfx.age - vfx.flightFrames;
            ctx.shadowColor = '#79cf31';
            ctx.shadowBlur = 6;
            if (age < 0) {
              // A narrow steel needle trails a bright bead of venom.
              ctx.strokeStyle = '#b4dbdc';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(cx - direction * 32, cy);
              ctx.lineTo(cx, cy);
              ctx.stroke();
              ctx.fillStyle = '#6dc943';
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx - direction * 14, cy - 5);
              ctx.lineTo(cx - direction * 14, cy + 5);
              ctx.fill();
              ctx.fillStyle = '#d1ff72';
              ctx.beginPath();
              ctx.arc(cx, cy, 3, 0, Math.PI * 2);
              ctx.fill();
            } else if (!vfx.missed && vfx.skillId !== 'substitution') {
              ctx.strokeStyle = '#a7ee57';
              ctx.lineWidth = 4 - age * .65;
              ctx.beginPath();
              ctx.arc(cx, cy, 11 + age * 6, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = '#c2f56e';
              for (let i = 0; i < 7; i++) {
                const a = i * 2.4;
                const r = 15 + age * (4 + i % 3);
                ctx.beginPath();
                ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r - age * 3,
                  4 - age * .7, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          } else if (vfx.type === 'thrownBomb') {
            const age = vfx.age - vfx.flightFrames;
            if (age < 0 || vfx.missed) {
              // Continue past the dodging fighter instead of exploding on them.
              const t = vfx.age / vfx.flightFrames;
              const x = vfx.fromX + (vfx.toX - vfx.fromX) * t;
              const y = cy - 4 * 86 * t * (1 - t);
              ctx.fillStyle = '#392e49';
              ctx.strokeStyle = '#ffdf94';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(x, y, 10, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.translate(x, y);
              ctx.rotate(direction * vfx.age * .55);
              ctx.fillStyle = '#ff6942';
              ctx.fillRect(-9, -2, 18, 4);
              ctx.beginPath();
              ctx.moveTo(0, -10);
              ctx.lineTo(4, -16);
              ctx.stroke();
              ctx.fillStyle = '#fff5ad';
              ctx.beginPath();
              ctx.arc(4, -16, 2 + vfx.age % 2, 0, Math.PI * 2);
              ctx.fill();
            } else if (vfx.skillId !== 'substitution') {
              const progress = age / 5;
              ctx.globalAlpha = 1 - progress;
              ctx.lineWidth = 6 * (1 - progress);
              ctx.strokeStyle = '#ffb347';
              ctx.beginPath();
              ctx.arc(cx, cy, 17 + 58 * progress, 0, Math.PI * 2);
              ctx.stroke();
              drawImpact(ctx, cx, cy, direction, progress, '#ff7926', true);
            }
          } else if (vfx.type === 'net') {
            // Open above the target, then cinch around the moving fighter.
            const x = vfx.targetSide === 'left' ? leftX : rightX;
            const spread = Math.min(1, vfx.age / 4);
            const settle = Math.min(1, Math.max(0, (vfx.age - 4) / 5));
            const y = floorY - 55 + 46 * spread;
            const rx = 18 + 35 * spread - 14 * settle;
            const ry = 10 + 36 * spread + 3 * settle;
            ctx.strokeStyle = '#ffd28b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.clip();
            ctx.beginPath();
            for (const sign of [-1, 1]) {
              for (let i = -5; i <= 5; i++) {
                const knot = x + rx * i / 3;
                ctx.moveTo(knot - sign * rx, y - ry);
                ctx.quadraticCurveTo(knot, y + 14 * settle, knot + sign * rx, y + ry);
              }
            }
            ctx.strokeStyle = '#49321e';
            ctx.lineWidth = 2.6;
            ctx.stroke();
            ctx.strokeStyle = '#ffdc9c';
            ctx.lineWidth = 1.1;
            ctx.stroke();
          } else if (vfx.skillId === 'darkness_genjutsu') {
            // A closing violet eye follows the blinded fighter through a dodge.
            const x = vfx.targetSide === 'left' ? leftX : rightX;
            const y = floorY - 31;
            const open = Math.max(0, 1 - vfx.age / 10);
            ctx.fillStyle = '#281c49';
            ctx.strokeStyle = '#c9aaff';
            ctx.lineWidth = 2;
            ctx.shadowColor = '#8750d4';
            ctx.shadowBlur = 9;
            ctx.beginPath();
            ctx.ellipse(x, y, 28 + 6 * p, 2 + 11 * open, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (open > 0) {
              ctx.fillStyle = '#dfc7ff';
              ctx.beginPath();
              ctx.ellipse(x, y, 4, 9 * open, 0, 0, Math.PI * 2);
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
            ctx.arc(vfx.targetSide === 'left' ? leftX : rightX, cy + 10, 34 * p + 12, 0, Math.PI * 2);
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
        const used: PopupBox[] = [];
        for (let i = anim.popups.length - 1; i >= 0; i--) {
          const pop = anim.popups[i];
          if (pop.delay > 0) continue;
          ctx.save();
          const size = Math.round(18 * pop.scale);
          ctx.font = `bold ${size}px "Noto Sans SC", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const shift = pop.popupDashStart === undefined ? 0
            : dashOffset(anim.clock.frame - pop.popupDashStart);
          const anchor = pop.x + (pop.targetSide === 'left' ? shift : -shift);
          const width = ctx.measureText(pop.text).width ?? pop.text.length * size;
          const box = placePopup(used, anchor, pop.y, width, size, w);
          if (box) {
            used.push(box);
            ctx.globalAlpha = Math.max(0, pop.alpha);
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(12, 12, 18, 0.9)';
            ctx.strokeText(pop.text, box.x, box.y, w - 8);
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, box.x, box.y, w - 8);
          }
          ctx.restore();
        }
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [bgType, session]);

  const renderStatusBadges = (f: BattleFighter) => {
    const pills: { label: string; color: string }[] = [];
    if (f.status.sunset) pills.push({ label: '日落双倍', color: '#e04f33' });
    if (f.status.cursedSeal) pills.push({ label: '天之咒印', color: '#9c6ade' });
    if (f.status.eightGates > 0) pills.push({ label: `八门×${f.status.eightGates}`, color: '#e65100' });
    if (f.status.bloodboilTurns > 0) pills.push({ label: '热血', color: '#ff5722' });
    if (f.status.mistTurns > 0) pills.push({ label: '雾隐+闪', color: '#26a69a' });
    if (f.status.invincibleTurns > 0) pills.push({ label: '祈祷无敌', color: '#fbc02d' });
    if (f.status.frozenTurns > 0) pills.push({ label: '冰封', color: '#29b6f6' });
    if (f.status.weakDefTurns > 0) pills.push({ label: '防御降低20%', color: '#a14623' });
    if (f.status.mudTurns > 0) pills.push({ label: '泥沼减速', color: '#855022' });
    if (f.status.paralyzeTurns > 0) pills.push({ label: '麻痹', color: '#168eb5' });
    if (f.status.netTurns > 0) pills.push({ label: `网缚·${f.status.netTurns}回合`, color: '#855022' });
    if (f.status.drunkTurns > 0) pills.push({ label: '醉酒', color: '#42a5f5' });
    if (f.status.poisonTurns > 0) pills.push({ label: '剧毒', color: '#ab47bc' });
    if (f.status.blindTurns > 0) pills.push({ label: `致盲·${f.status.blindTurns}回合`, color: '#594099' });
    if (f.status.mirageTurns > 0) pills.push({ label: `奈落·${f.status.mirageTurns}回合`, color: '#ec407a' });
    if (f.status.fiveSealTurns > 0) pills.push({ label: '五行禁反', color: '#ffa726' });
    if (f.status.reaperSealTurns > 0) pills.push({ label: '尸鬼禁技', color: '#7e57c2' });
    if (f.status.doubleChakraTurns > 0) {
      pills.push({ label: `耗蓝×2·${f.status.doubleChakraTurns}回合`, color: '#1565c0' });
    }
    if (f.status.creationUsed) pills.push({ label: '再生已用', color: '#607d8b' });
    return pills;
  };

  const { left, right } = hudSnap;
  const renderHpBar = (side: 'left' | 'right') => {
    const { hp, maxHp } = hudSnap[side];
    const loss = hudSnap.loss[side];
    const percent = (value: number) => Math.max(0, Math.min(100, value / maxHp * 100));
    const current = percent(hp);
    return (
      <div className="bar-track hp">
        <div className={side === 'left' ? 'bar-fill hp' : 'bar-fill hp enemy'}
          style={{ width: `${current}%` }} />
        {loss > 0 && <div className="hp-loss" aria-hidden="true"
          style={{ left: `${current}%`, width: `${percent(hp + loss) - current}%` }} />}
        <span className="bar-text">HP {Math.max(0, hp)} / {maxHp}</span>
      </div>
    );
  };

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
            {renderHpBar('left')}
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
            {(!hudSnap.finished || paused) && (
              <button className="speed-btn" id="battle-pause" type="button"
                onClick={() => { steps.current = 0; setPaused(!paused); }}>
                {paused ? '继续' : '暂停'}
              </button>
            )}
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
            {renderHpBar('right')}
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
        {paused && (
          <div className="frame-control">
            <span>第 {frameNumber} 帧</span>
            <button type="button" className="speed-btn" id="battle-step"
              onClick={() => { steps.current++; }}>下一帧</button>
          </div>
        )}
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
