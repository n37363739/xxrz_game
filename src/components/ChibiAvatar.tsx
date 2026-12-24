import React, { useEffect, useState } from 'react';
import { OUTFIT_MAP } from '../data/outfits';
import type { AvatarVisual } from '../types/game';

// Cache registered custom PNG/GIF images from ./assets/custom/manifest.json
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

export function probeCustomOutfitImage(outfitId: string): HTMLImageElement | null {
  if (!manifestAllowedIds) {
    void ensureManifestLoaded();
    return null;
  }
  if (!manifestAllowedIds.has(outfitId)) return null;

  const cached = customSpriteCache[outfitId];
  if (cached === 'missing') return null;
  if (cached) return cached;

  const img = new Image();
  img.onload = () => {
    customSpriteCache[outfitId] = img;
  };
  img.onerror = () => {
    customSpriteCache[outfitId] = 'missing';
  };
  img.src = `./assets/custom/outfits/${outfitId}.png`;
  return null;
}

interface ChibiAvatarProps {
  outfitId: string;
  size?: number;
  flip?: boolean;
  showAura?: boolean;
}

// Reusable SVG Q-version 2-head-tall anime chibi portrait for UI cards, HUD, and wardrobe
export const ChibiAvatar: React.FC<ChibiAvatarProps> = ({
  outfitId,
  size = 84,
  flip = false,
  showAura = true,
}) => {
  const outfit = OUTFIT_MAP[outfitId] ?? OUTFIT_MAP.little_jun;
  const v: AvatarVisual = outfit.visual;
  const [customLoaded, setCustomLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void ensureManifestLoaded().then((allowed) => {
      if (cancelled || !allowed.has(outfitId)) return;
      const cached = customSpriteCache[outfitId];
      if (cached && cached !== 'missing') {
        setCustomLoaded(true);
        return;
      }
      if (cached === 'missing') return;
      const img = new Image();
      img.onload = () => {
        customSpriteCache[outfitId] = img;
        if (!cancelled) setCustomLoaded(true);
      };
      img.onerror = () => {
        customSpriteCache[outfitId] = 'missing';
      };
      img.src = `./assets/custom/outfits/${outfitId}.png`;
    });
    return () => {
      cancelled = true;
    };
  }, [outfitId]);

  if (customLoaded) {
    return (
      <img
        src={`./assets/custom/outfits/${outfitId}.png`}
        alt={outfit.name}
        width={size}
        height={size}
        style={{
          objectFit: 'contain',
          transform: flip ? 'scaleX(-1)' : undefined,
        }}
      />
    );
  }

  const skin = v.skinColor ?? '#fde2c8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{
        transform: flip ? 'scaleX(-1)' : undefined,
        overflow: 'visible',
      }}
      aria-label={outfit.name}
    >
      {/* Aura Halo */}
      {showAura && v.auraColor && (
        <ellipse cx="50" cy="56" rx="38" ry="40" fill={v.auraColor} opacity="0.7" />
      )}

      {/* Ground Shadow */}
      <ellipse cx="50" cy="92" rx="24" ry="5" fill="rgba(0,0,0,0.28)" />

      {/* Back Weapon (Gourd or Giant Zanpakuto) */}
      {v.weaponVisual === 'gourd' && (
        <g transform="rotate(18 66 56)">
          <ellipse cx="68" cy="48" rx="11" ry="13" fill="#c9ab78" stroke="#5c4628" strokeWidth="2" />
          <ellipse cx="68" cy="68" rx="14" ry="15" fill="#bfa06d" stroke="#5c4628" strokeWidth="2" />
          <rect x="57" y="56" width="22" height="4" rx="2" fill="#a82c2c" />
        </g>
      )}
      {v.weaponVisual === 'zanpakuto' && (
        <g transform="rotate(-28 50 58)">
          <polygon points="16,12 24,4 28,74 16,74" fill="#dfe6ef" stroke="#2d3440" strokeWidth="2" />
          <polygon points="16,12 20,8 22,74 16,74" fill="#475163" />
          <rect x="18" y="74" width="6" height="16" fill="#8f2929" stroke="#222" strokeWidth="1.5" />
        </g>
      )}

      {/* Back Long Hair */}
      {(v.hairStyle === 'long' || v.hairStyle === 'ponytail') && (
        <path
          d="M28,36 Q22,64 32,76 L68,76 Q78,64 72,36 Z"
          fill={v.hairColor}
          stroke="#221c1a"
          strokeWidth="2"
        />
      )}

      {/* Chibi Legs */}
      <rect x="38" y="75" width="9" height="14" rx="4" fill="#252934" />
      <rect x="53" y="75" width="9" height="14" rx="4" fill="#252934" />

      {/* Chibi Torso / Ninja Coat */}
      <path
        d="M32,54 Q50,49 68,54 L72,77 Q50,80 28,77 Z"
        fill={v.outfitColor}
        stroke="#221d1a"
        strokeWidth="2.2"
      />
      {/* Outfit Scarf / Trim / Sash */}
      <path d="M43,53 L50,67 L57,53" fill={v.accentColor} stroke="#221d1a" strokeWidth="1.5" />
      <rect x="31" y="70" width="38" height="5" rx="2" fill={v.accentColor} />

      {/* Arms & Handheld Weapon */}
      <circle cx="28" cy="63" r="5.5" fill={skin} stroke="#221d1a" strokeWidth="1.8" />
      <circle cx="72" cy="63" r="5.5" fill={skin} stroke="#221d1a" strokeWidth="1.8" />
      {v.weaponVisual === 'kunai' && (
        <g transform="translate(73, 56) rotate(25)">
          <polygon points="0,-14 5,-3 0,2 -5,-3" fill="#cfd8e3" stroke="#262c36" strokeWidth="1.6" />
          <rect x="-1.5" y="2" width="3" height="7" fill="#7c3626" />
          <circle cx="0" cy="11" r="2.5" fill="none" stroke="#cfd8e3" strokeWidth="1.5" />
        </g>
      )}
      {v.weaponVisual === 'katana' && (
        <g transform="translate(74, 58) rotate(20)">
          <rect x="-1.8" y="-24" width="3.6" height="26" rx="1" fill="#eef3f8" stroke="#2b313d" strokeWidth="1.5" />
          <rect x="-5" y="1" width="10" height="2.6" fill="#d4af37" />
          <rect x="-1.8" y="3.5" width="3.6" height="8" fill="#2c2538" />
        </g>
      )}

      {/* Oversized Q-Version Chibi Head */}
      <ellipse
        cx="50"
        cy="34"
        rx="23"
        ry="21"
        fill={skin}
        stroke="#261e1b"
        strokeWidth="2.2"
      />

      {/* Blush Marks */}
      <ellipse cx="35" cy="41" rx="3.5" ry="1.8" fill="#f4978e" opacity="0.55" />
      <ellipse cx="65" cy="41" rx="3.5" ry="1.8" fill="#f4978e" opacity="0.55" />

      {/* Expressive Anime Eyes (Sharingan / Byakugan / Rinnegan / Hollow / Sage / Normal) */}
      {['left', 'right'].map((side) => {
        const cx = side === 'left' ? 41 : 59;
        const irisColor =
          v.eyeStyle === 'sharingan'
            ? '#d92323'
            : v.eyeStyle === 'byakugan'
            ? '#dfe6f2'
            : v.eyeStyle === 'rinnegan'
            ? '#b39ddb'
            : v.eyeStyle === 'hollow'
            ? '#32e67f'
            : v.eyeStyle === 'sage'
            ? '#f59f00'
            : '#232733';
        return (
          <g key={side}>
            <ellipse
              cx={cx}
              cy="36"
              rx="4.8"
              ry="5.2"
              fill={v.eyeStyle === 'hollow' ? '#14161c' : '#ffffff'}
              stroke="#1f1b1a"
              strokeWidth="1.6"
            />
            <circle cx={cx + 0.5} cy="36.3" r="3.4" fill={irisColor} />
            {v.eyeStyle === 'rinnegan' && (
              <circle cx={cx + 0.5} cy="36.3" r="2" fill="none" stroke="#311b92" strokeWidth="0.9" />
            )}
            {v.eyeStyle === 'sharingan' && (
              <circle cx={cx + 0.5} cy="36.3" r="1.2" fill="#111" />
            )}
            <circle cx={cx - 1} cy="34.5" r="1.3" fill="#ffffff" />
          </g>
        );
      })}

      {/* Confident Chibi Mouth */}
      <path d="M47,45 Q50,47.5 53,45" fill="none" stroke="#59352c" strokeWidth="1.8" strokeLinecap="round" />

      {/* Hair Styles */}
      {v.hairStyle === 'spiky' && (
        <path
          d="M25,31 L20,21 L30,22 L28,10 L41,17 L50,6 L59,17 L72,10 L70,22 L80,21 L75,31 Q64,20 50,21 Q36,20 25,31 Z"
          fill={v.hairColor}
          stroke="#221b18"
          strokeWidth="2"
        />
      )}
      {v.hairStyle === 'sasuke' && (
        <path
          d="M26,35 L18,24 L29,21 L24,10 L42,16 L50,9 L58,16 L76,10 L71,21 L82,24 L74,35 L68,24 L50,28 L32,24 Z"
          fill={v.hairColor}
          stroke="#151821"
          strokeWidth="2"
        />
      )}
      {v.hairStyle === 'bob' && (
        <path
          d="M26,38 Q25,13 50,13 Q75,13 74,38 L69,26 Q50,22 31,26 Z"
          fill={v.hairColor}
          stroke="#221b18"
          strokeWidth="2"
        />
      )}
      {(v.hairStyle === 'long' || v.hairStyle === 'ponytail' || v.hairStyle === 'silver_sweep') && (
        <path
          d="M26,34 Q27,11 50,12 Q73,11 74,34 Q63,21 50,24 Q37,21 26,34 Z"
          fill={v.hairColor}
          stroke="#221b18"
          strokeWidth="2"
        />
      )}
      {v.hairStyle === 'hollow_horns' && (
        <g>
          <path
            d="M26,33 Q28,13 50,14 Q72,13 74,33 Q61,22 50,24 Q39,22 26,33 Z"
            fill={v.hairColor}
            stroke="#1c1e24"
            strokeWidth="2"
          />
          {/* Hollow white bone horns */}
          <path d="M31,21 L21,4 L39,16 Z" fill="#f5f7fa" stroke="#2c303a" strokeWidth="2" />
          <path d="M69,21 L79,4 L61,16 Z" fill="#f5f7fa" stroke="#2c303a" strokeWidth="2" />
        </g>
      )}

      {/* Ninja Forehead Protector Headband */}
      {v.headbandColor && (
        <g>
          <path d="M27,25 Q50,29 73,25 L72,31 Q50,35 28,31 Z" fill={v.headbandColor} stroke="#1a1d24" strokeWidth="1.6" />
          <rect x="42" y="25.5" width="16" height="6.5" rx="1.5" fill="#d3dce6" stroke="#363e4a" strokeWidth="1.2" />
          <path d="M47,29 Q50,26.5 52,29 Q50,31 48,29" fill="none" stroke="#363e4a" strokeWidth="1.1" />
        </g>
      )}
    </svg>
  );
};

// Direct high-FPS 2D Canvas Q-Chibi Fighter drawer for the live side-scrolling battle arena
export function drawChibiFighterCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outfitId: string,
  facingRight: boolean,
  animTime: number,
  options?: {
    isAttacking?: boolean;
    isHit?: boolean;
    isFrozen?: boolean;
    isSubLog?: boolean;
    petEmoji?: string;
    eightGates?: number;
  }
) {
  const outfit = OUTFIT_MAP[outfitId] ?? OUTFIT_MAP.little_jun;
  const v = outfit.visual;
  const customImg = probeCustomOutfitImage(outfitId);

  ctx.save();
  const bob = Math.sin(animTime * 4.5) * 3;
  const hitShake = options?.isHit ? Math.sin(animTime * 91) * 5 : 0;
  ctx.translate(x + hitShake, y + bob);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 44 - bob, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!facingRight) {
    ctx.scale(-1, 1);
  }

  // Substitution Wooden Log state!
  if (options?.isSubLog) {
    ctx.fillStyle = '#8d5b34';
    ctx.strokeStyle = '#3e2513';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-18, -16, 36, 54, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d7b38c';
    ctx.beginPath();
    ctx.ellipse(0, -16, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Leaf twig on log
    ctx.fillStyle = '#4caf50';
    ctx.beginPath();
    ctx.ellipse(16, -6, 8, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Aura / Eight Gates Red Steam
  if (v.auraColor || (options?.eightGates && options.eightGates > 0)) {
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
    grad.addColorStop(
      0,
      options?.eightGates ? 'rgba(255, 72, 48, 0.55)' : (v.auraColor ?? 'rgba(255,215,64,0.35)')
    );
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 2, 56, 0, Math.PI * 2);
    ctx.fill();
  }

  if (customImg) {
    ctx.drawImage(customImg, -48, -56, 96, 96);
  } else {
    const skin = v.skinColor ?? '#fde2c8';
    const lean = options?.isAttacking ? 0.22 : 0;
    ctx.rotate(lean);

    // Back Gourd or Zanpakuto
    if (v.weaponVisual === 'gourd') {
      ctx.fillStyle = '#c8aa76';
      ctx.strokeStyle = '#4a371d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-22, -4, 13, 0, Math.PI * 2);
      ctx.arc(-24, 16, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (v.weaponVisual === 'zanpakuto' && !options?.isAttacking) {
      ctx.save();
      ctx.rotate(-0.55);
      ctx.fillStyle = '#e3eaf2';
      ctx.strokeStyle = '#252b36';
      ctx.lineWidth = 2;
      ctx.fillRect(-26, -46, 10, 62);
      ctx.strokeRect(-26, -46, 10, 62);
      ctx.restore();
    }

    // Legs
    ctx.fillStyle = '#232733';
    ctx.fillRect(-13, 24, 10, 17);
    ctx.fillRect(4, 24, 10, 17);

    // Body / Coat
    ctx.fillStyle = v.outfitColor;
    ctx.strokeStyle = '#1d1918';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-20, 2);
    ctx.lineTo(20, 2);
    ctx.lineTo(24, 27);
    ctx.lineTo(-24, 27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent belt & collar
    ctx.fillStyle = v.accentColor;
    ctx.fillRect(-21, 19, 42, 6);
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.lineTo(0, 15);
    ctx.lineTo(9, 2);
    ctx.closePath();
    ctx.fill();

    // Weapon Slash / Hand
    ctx.save();
    ctx.translate(22, 11);
    if (options?.isAttacking) ctx.rotate(0.75);
    if (v.weaponVisual === 'katana' || v.weaponVisual === 'zanpakuto') {
      ctx.fillStyle = '#f0f5fa';
      ctx.strokeStyle = '#2b3240';
      ctx.lineWidth = 2;
      const wLen = v.weaponVisual === 'zanpakuto' ? 46 : 34;
      ctx.fillRect(-2, -wLen, 6, wLen);
      ctx.strokeRect(-2, -wLen, 6, wLen);
    } else if (v.weaponVisual === 'kunai') {
      ctx.fillStyle = '#d7e0ea';
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(6, -6);
      ctx.lineTo(0, 2);
      ctx.lineTo(-6, -6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Oversized Chibi Head
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#241c19';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -20, 26, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    const irisColor =
      v.eyeStyle === 'sharingan'
        ? '#e52424'
        : v.eyeStyle === 'rinnegan'
        ? '#b39ddb'
        : v.eyeStyle === 'byakugan'
        ? '#dce4f2'
        : v.eyeStyle === 'hollow'
        ? '#2ce67c'
        : v.eyeStyle === 'sage'
        ? '#f59f00'
        : '#1e222e';

    [-8, 11].forEach((ex) => {
      ctx.fillStyle = v.eyeStyle === 'hollow' ? '#14161c' : '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, -18, 5, 5.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = irisColor;
      ctx.beginPath();
      ctx.arc(ex + 1, -18, 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.5, -20, 1.4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Spiky / Styled Anime Hair
    ctx.fillStyle = v.hairColor;
    ctx.strokeStyle = '#1f1917';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-27, -23);
    ctx.lineTo(-33, -36);
    ctx.lineTo(-20, -35);
    ctx.lineTo(-22, -49);
    ctx.lineTo(-8, -40);
    ctx.lineTo(1, -53);
    ctx.lineTo(10, -40);
    ctx.lineTo(24, -48);
    ctx.lineTo(21, -34);
    ctx.lineTo(32, -35);
    ctx.lineTo(26, -22);
    ctx.quadraticCurveTo(0, -34, -27, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (v.hairStyle === 'hollow_horns') {
      ctx.fillStyle = '#f5f7fa';
      ctx.beginPath();
      ctx.moveTo(-18, -36);
      ctx.lineTo(-30, -56);
      ctx.lineTo(-8, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(18, -36);
      ctx.lineTo(30, -56);
      ctx.lineTo(8, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Headband
    if (v.headbandColor) {
      ctx.fillStyle = v.headbandColor;
      ctx.fillRect(-25, -31, 50, 7);
      ctx.strokeRect(-25, -31, 50, 7);
      ctx.fillStyle = '#d8e1eb';
      ctx.fillRect(-8, -31, 18, 7);
    }
  }

  // Frozen Crystal Block Overlay!
  if (options?.isFrozen) {
    ctx.fillStyle = 'rgba(110, 222, 255, 0.48)';
    ctx.strokeStyle = '#e0f7fa';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-36, 42);
    ctx.lineTo(-28, -46);
    ctx.lineTo(0, -62);
    ctx.lineTo(30, -44);
    ctx.lineTo(36, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Companion Pet floating beside character!
  if (options?.petEmoji) {
    ctx.save();
    const petX = facingRight ? x - 56 : x + 56;
    const petY = y - 16 + Math.sin(animTime * 6 + 1.2) * 6;
    ctx.font = '28px serif';
    ctx.textAlign = 'center';
    ctx.fillText(options.petEmoji, petX, petY);
    ctx.restore();
  }
}
