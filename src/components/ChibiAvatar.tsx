import React, { useEffect, useState } from 'react';
import {
  OUTFIT_SPRITES,
  PET_SPRITES,
  getOutfitImage,
  getPetImage,
} from '../assets/spriteRegistry';
import { OUTFIT_MAP } from '../data/outfits';
import type { FighterStatus } from '../engine/battleEngine';

// Optional user drop-in override support under ./assets/custom/manifest.json
const customSpriteCache: Record<string, HTMLImageElement | 'missing'> = {};
let manifestAllowedIds: Set<string> | null = null;
let manifestPromise: Promise<Set<string>> | null = null;

function ensureManifestLoaded(): Promise<Set<string>> {
  if (manifestAllowedIds) return Promise.resolve(manifestAllowedIds);
  if (!manifestPromise) {
    manifestPromise = fetch('./assets/custom/manifest.json')
      .then((r) => (r.ok ? r.json() : { outfits: [] }))
      .then((data: { outfits?: string[] }) => {
        manifestAllowedIds = new Set(Array.isArray(data?.outfits) ? data.outfits : []);
        return manifestAllowedIds;
      })
      .catch(() => {
        manifestAllowedIds = new Set();
        return manifestAllowedIds;
      });
  }
  return manifestPromise;
}

export function resolveOutfitCanvasImage(outfitId: string): HTMLImageElement {
  if (manifestAllowedIds?.has(outfitId)) {
    const custom = customSpriteCache[outfitId];
    if (custom && custom !== 'missing') return custom;
    if (!custom) {
      const img = new Image();
      img.onload = () => {
        customSpriteCache[outfitId] = img;
      };
      img.onerror = () => {
        customSpriteCache[outfitId] = 'missing';
      };
      img.src = `./assets/custom/outfits/${outfitId}.png`;
    }
  } else if (!manifestAllowedIds) {
    void ensureManifestLoaded();
  }
  return getOutfitImage(outfitId);
}

interface ChibiAvatarProps {
  outfitId: string;
  size?: number;
  flip?: boolean;
  showAura?: boolean;
  mode?: 'full' | 'portrait';
}

export const ChibiAvatar: React.FC<ChibiAvatarProps> = ({
  outfitId,
  size = 96,
  flip = false,
  showAura = true,
  mode = 'full',
}) => {
  const outfit = OUTFIT_MAP[outfitId] ?? OUTFIT_MAP.little_jun;
  const [customUrl, setCustomUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void ensureManifestLoaded().then((allowed) => {
      if (cancelled || !allowed.has(outfitId)) return;
      const url = `./assets/custom/outfits/${outfitId}.png`;
      const img = new Image();
      img.onload = () => {
        customSpriteCache[outfitId] = img;
        if (!cancelled) setCustomUrl(url);
      };
      img.onerror = () => {
        customSpriteCache[outfitId] = 'missing';
      };
      img.src = url;
    });
    return () => {
      cancelled = true;
    };
  }, [outfitId]);

  const src = customUrl ?? OUTFIT_SPRITES[outfitId] ?? OUTFIT_SPRITES.little_jun;

  if (mode === 'portrait') {
    // Zoom into upper head & torso for crisp HUD / Arena / Battle portraits
    return (
      <div
        style={{
          width: size,
          height: size,
          overflow: 'hidden',
          borderRadius: 'inherit',
          position: 'relative',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          background:
            outfit.rarity === 'orange'
              ? 'radial-gradient(circle at 50% 35%, #ffe6a3, #c97a2b)'
              : outfit.rarity === 'blue'
              ? 'radial-gradient(circle at 50% 35%, #cfeaff, #3b7cc4)'
              : 'radial-gradient(circle at 50% 35%, #ebe6dc, #8c8275)',
        }}
      >
        <img
          src={src}
          alt={outfit.name}
          draggable={false}
          style={{
            width: size * 1.48,
            height: size * 1.48,
            objectFit: 'contain',
            marginTop: -size * 0.04,
            transform: flip ? 'scaleX(-1)' : undefined,
            pointerEvents: 'none',
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="chibi-sprite-wrap"
      style={{
        width: size,
        height: size,
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {showAura && outfit.visual.auraColor && (
        <div
          style={{
            position: 'absolute',
            inset: '10%',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${outfit.visual.auraColor} 0%, transparent 72%)`,
            pointerEvents: 'none',
          }}
        />
      )}
      <img
        src={src}
        alt={outfit.name}
        width={size}
        height={size}
        draggable={false}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          transform: flip ? 'scaleX(-1)' : undefined,
          filter: 'drop-shadow(0 4px 5px rgba(20, 12, 6, 0.35))',
          pointerEvents: 'none',
          position: 'relative',
          zIndex: 1,
        }}
      />
    </div>
  );
};

export const PetAvatar: React.FC<{
  petId: string;
  plusLevel?: number;
  size?: number;
  flip?: boolean;
}> = ({ petId, plusLevel = 0, size = 64, flip = false }) => {
  const src = PET_SPRITES[petId] ?? PET_SPRITES.riceball_pet;
  const evolvedAura =
    plusLevel >= 18
      ? 'drop-shadow(0 0 8px rgba(255, 165, 36, 0.85))'
      : plusLevel >= 9
      ? 'drop-shadow(0 0 6px rgba(72, 198, 255, 0.75))'
      : 'drop-shadow(0 3px 4px rgba(20, 12, 6, 0.32))';

  return (
    <img
      src={src}
      alt={petId}
      width={size}
      height={size}
      draggable={false}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        transform: flip ? 'scaleX(-1)' : undefined,
        filter: evolvedAura,
        pointerEvents: 'none',
      }}
    />
  );
};

// ================= 60FPS Canvas Fighter & Pet Renderer (Battle Stage & Town Street) =================
export function drawChibiFighterCanvas(
  ctx: CanvasRenderingContext2D,
  outfitId: string,
  footX: number,
  footY: number,
  facing: 'right' | 'left',
  elapsedSec: number,
  opts?: {
    scale?: number;
    isMoving?: boolean;
    isHit?: boolean;
    isAttacking?: boolean;
    subLogActive?: boolean;
    petId?: string;
    petPlusLevel?: number;
    status?: FighterStatus;
  }
) {
  const scale = opts?.scale ?? 1.0;
  const spriteH = 162 * scale;
  const spriteW = 162 * scale;

  // Ground perspective shadow
  ctx.save();
  ctx.fillStyle = 'rgba(15, 10, 6, 0.36)';
  ctx.beginPath();
  ctx.ellipse(footX, footY - 3, 44 * scale, 11 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Companion Pet hovering/trotting behind fighter!
  if (opts?.petId) {
    const petImg = getPetImage(opts.petId);
    if (petImg && petImg.complete && petImg.naturalWidth > 0) {
      const petOffsetDir = facing === 'right' ? -1 : 1;
      const px = footX + petOffsetDir * 76 * scale;
      const floatBob = Math.sin(elapsedSec * 5.2) * 6;
      const py = footY - 14 * scale + floatBob;
      const pw = 74 * scale;
      const ph = 74 * scale;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 10, 6, 0.24)';
      ctx.beginPath();
      ctx.ellipse(px, footY - 4, 20 * scale, 5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(px, py);
      if (facing === 'left') ctx.scale(-1, 1);
      if ((opts.petPlusLevel ?? 0) >= 9) {
        ctx.shadowColor = (opts.petPlusLevel ?? 0) >= 18 ? '#ff9d1c' : '#4ad4ff';
        ctx.shadowBlur = 12;
      }
      ctx.drawImage(petImg, -pw / 2, -ph, pw, ph);
      ctx.restore();
    }
  }

  // Substitution Wooden Log (`替身术` smoke & wood block!)
  if (opts?.subLogActive) {
    ctx.save();
    ctx.translate(footX, footY - 48 * scale);
    ctx.rotate(Math.sin(elapsedSec * 22) * 0.22);
    ctx.fillStyle = '#8b5a2b';
    ctx.strokeStyle = '#2d1a0a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-18 * scale, -36 * scale, 36 * scale, 72 * scale, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#deb887';
    ctx.beginPath();
    ctx.ellipse(0, -34 * scale, 17 * scale, 6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Smoke puffs
    ctx.fillStyle = 'rgba(245, 245, 250, 0.78)';
    for (let i = 0; i < 4; i++) {
      const ang = elapsedSec * 4 + i * 1.57;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 28 * scale, Math.sin(ang) * 22 * scale, 14 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const outfit = OUTFIT_MAP[outfitId] ?? OUTFIT_MAP.little_jun;
  const img = resolveOutfitCanvasImage(outfitId);

  // Authentic 2010 Flash 12fps stepped keyframe cadence + squash & stretch
  const steppedT = Math.floor(elapsedSec * 12) / 12;
  const speedFreq = opts?.isMoving ? 15 : 4.2;
  const bobY = opts?.isMoving
    ? -Math.abs(Math.sin(steppedT * speedFreq)) * 11 * scale
    : Math.round(Math.sin(steppedT * speedFreq) * 3) * scale;
  const squashX = opts?.isAttacking
    ? 1.09
    : 1 + Math.sin(steppedT * speedFreq) * (opts?.isMoving ? 0.045 : 0.02);
  const stretchY = opts?.isAttacking
    ? 0.93
    : 1 - Math.sin(steppedT * speedFreq) * (opts?.isMoving ? 0.045 : 0.02);
  const hitShakeX = opts?.isHit ? (Math.floor(elapsedSec * 30) % 2 === 0 ? -7 : 7) : 0;

  ctx.save();
  ctx.translate(footX + hitShakeX, footY + bobY);

  // Status under-auras (Eight Gates green/crimson steam, Bloodboil flame, Orange outfit aura)
  if (opts?.status?.eightGates && opts.status.eightGates > 0) {
    const gateGrad = ctx.createRadialGradient(0, -spriteH * 0.45, 10, 0, -spriteH * 0.45, 86 * scale);
    gateGrad.addColorStop(0, opts.status.eightGates >= 5 ? 'rgba(255,64,64,0.58)' : 'rgba(56,230,115,0.52)');
    gateGrad.addColorStop(1, 'rgba(56,230,115,0)');
    ctx.fillStyle = gateGrad;
    ctx.beginPath();
    ctx.arc(0, -spriteH * 0.45, 86 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfit.visual.auraColor) {
    const auraGrad = ctx.createRadialGradient(0, -spriteH * 0.45, 8, 0, -spriteH * 0.45, 76 * scale);
    auraGrad.addColorStop(0, outfit.visual.auraColor);
    auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, -spriteH * 0.45, 76 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dash ghost afterimage when attacking!
  if (opts?.isAttacking && img.complete && img.naturalWidth > 0) {
    ctx.save();
    const trailDir = facing === 'right' ? -28 : 28;
    ctx.translate(trailDir * scale, 0);
    if (facing === 'left') ctx.scale(-1, 1);
    ctx.globalAlpha = 0.36;
    ctx.drawImage(img, -spriteW / 2, -spriteH, spriteW, spriteH);
    ctx.restore();
  }

  ctx.save();
  if (facing === 'left') ctx.scale(-1, 1);
  ctx.scale(squashX, stretchY);
  if (opts?.isHit) {
    ctx.filter = 'brightness(1.85) contrast(1.15)';
    ctx.rotate(-0.14);
  } else if (opts?.isAttacking) {
    ctx.filter = 'contrast(1.06) saturate(1.08)';
    ctx.rotate(0.09);
  } else {
    ctx.filter = 'contrast(1.04) saturate(1.05)';
  }

  if (img.complete && img.naturalWidth > 0) {
    ctx.shadowColor = 'rgba(12, 8, 4, 0.42)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.drawImage(img, -spriteW / 2, -spriteH, spriteW, spriteH);
  }

  // Flash weapon slash crescent arc on attack frames!
  if (opts?.isAttacking) {
    ctx.strokeStyle = 'rgba(255, 244, 180, 0.92)';
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.arc(18 * scale, -spriteH * 0.48, 56 * scale, -0.85, 0.75);
    ctx.stroke();
  }
  ctx.restore();

  // Skid dust puffs when hit
  if (opts?.isHit) {
    ctx.save();
    ctx.fillStyle = 'rgba(232, 214, 181, 0.72)';
    for (let d = -1; d <= 1; d += 2) {
      ctx.beginPath();
      ctx.arc(d * 28 * scale, -6 * scale, 10 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Foreground status visual overlays (Crystal Blade Ice Prism, Prayer Invincible Halo, Drunk Bubbles, Poison Mist)
  if (opts?.status?.frozenTurns && opts.status.frozenTurns > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(130, 232, 255, 0.46)';
    ctx.strokeStyle = 'rgba(230, 252, 255, 0.92)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-48 * scale, -4 * scale);
    ctx.lineTo(-36 * scale, -118 * scale);
    ctx.lineTo(0, -148 * scale);
    ctx.lineTo(38 * scale, -112 * scale);
    ctx.lineTo(48 * scale, -4 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (opts?.status?.invincibleTurns && opts.status.invincibleTurns > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -spriteH - 6 * scale, 26 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 236, 153, 0.5)';
    ctx.beginPath();
    ctx.arc(0, -spriteH * 0.48, 72 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (opts?.status?.stunTurns && opts.status.stunTurns > 0) {
    for (let s = 0; s < 3; s++) {
      const a = elapsedSec * 5 + (s * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 26 * scale;
      const sy = -spriteH - 4 * scale + Math.sin(a) * 6 * scale;
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
