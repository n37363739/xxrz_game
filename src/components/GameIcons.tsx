import React from 'react';
import { ITEM_SPRITES, SKILL_SPRITES } from '../assets/spriteRegistry';
import { GEM_MAP, resolveItemSpriteUrl } from '../data/itemsAndPets';
import type { InventoryItem, ItemRarity, SkillSchool } from '../types/game';

export const RARITY_COLOR_HEX: Record<ItemRarity, string> = {
  gray: '#9ea7b3',
  blue: '#2a9df4',
  orange: '#ff8c1a',
  gold: '#f5c518',
  green: '#39c25a',
};

export const CurrencyIcon: React.FC<{
  kind: 'stones' | 'coupons' | 'gold' | 'medals' | 'vp';
  size?: number;
}> = ({ kind, size = 16 }) => {
  if (kind === 'stones') {
    // Silver-bronze coin matching 01_操作界面说明_jpg.jpg top bar #1
    return (
      <svg width={size} height={size} viewBox="0 0 28 28">
        <circle cx="14" cy="14" r="11.5" fill="#cfd6e0" stroke="#232830" strokeWidth="2.2" />
        <circle cx="14" cy="14" r="8.2" fill="#eef3f8" stroke="#7d8794" strokeWidth="1.2" />
        <rect x="10.8" y="10.8" width="6.4" height="6.4" rx="0.8" fill="#464e59" stroke="#ffffff" strokeWidth="1" />
      </svg>
    );
  }
  if (kind === 'gold') {
    // Bright golden coin matching top bar #2
    return (
      <svg width={size} height={size} viewBox="0 0 28 28">
        <circle cx="14" cy="14" r="11.5" fill="#f5b822" stroke="#3b2504" strokeWidth="2.2" />
        <circle cx="14" cy="14" r="8" fill="#ffe47a" stroke="#b87d0e" strokeWidth="1.2" />
        <polygon points="14,7.5 16,12 20.5,12.5 17,15.6 18,20 14,17.6 10,20 11,15.6 7.5,12.5 12,12" fill="#d9870b" />
      </svg>
    );
  }
  if (kind === 'coupons') {
    // Red-gold gift coupon ticket matching top bar #3
    return (
      <svg width={size} height={size} viewBox="0 0 28 28">
        <rect x="2.5" y="6" width="23" height="16" rx="2.5" fill="#e03c28" stroke="#380e0a" strokeWidth="2.2" />
        <rect x="5" y="8.5" width="18" height="11" rx="1" fill="none" stroke="#ffe082" strokeWidth="1.3" />
        <text x="14" y="17.2" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#fff3c4">券</text>
      </svg>
    );
  }
  if (kind === 'medals') {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28">
        <polygon points="9,2.5 14,11 19,2.5" fill="#d93226" stroke="#360d0a" strokeWidth="1.8" />
        <circle cx="14" cy="17" r="8.5" fill="#f5bc2e" stroke="#3b2506" strokeWidth="2" />
        <circle cx="14" cy="17" r="5.2" fill="#fff099" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="11" fill="#32a852" stroke="#10381c" strokeWidth="2" />
      <polygon points="15.5,5 8,15.5 13.5,15.5 12,23 20,12.5 14.5,12.5" fill="#eaff99" />
    </svg>
  );
};

// Authentic 2011 PN1 Dark-Amber Square Inventory Cell Icon (02_背包界面_jpg.jpg & xt_img03.jpg)
export const ItemSpriteCell: React.FC<{
  item: InventoryItem;
  size?: number;
  selected?: boolean;
  equipped?: boolean;
  preferChibiOutfit?: boolean;
  showRarityBorder?: boolean;
}> = ({
  item,
  size = 44,
  selected = false,
  equipped = false,
  preferChibiOutfit = false,
  showRarityBorder = true,
}) => {
  const url = resolveItemSpriteUrl(item, preferChibiOutfit);
  const plus = item.kind === 'equip' ? (item.enhanceLevel ?? 0) : (item.plusLevel ?? 0);
  const borderCol = selected
    ? '#49e6ff'
    : showRarityBorder && item.rarity !== 'gray' && !item.unidentified
      ? RARITY_COLOR_HEX[item.rarity]
      : undefined;

  return (
    <div
      className={`pn1-item-thumb-wrap ${selected ? 'selected' : ''}`}
      style={{
        width: size,
        height: size,
        boxShadow: borderCol ? `inset 0 0 0 1.5px ${borderCol}` : undefined,
      }}
    >
      <img
        src={url}
        alt={item.name}
        className={`pn1-item-png ${item.unidentified ? 'unid' : ''}`}
        draggable={false}
      />

      {equipped && <span className="pn1-badge-eq">装</span>}
      {item.unidentified && <span className="pn1-badge-unid">?</span>}

      {plus > 0 && <span className="pn1-badge-plus">+{plus}</span>}
      {item.count > 1 && <span className="pn1-badge-count">{item.count}</span>}

      {item.gems && item.gems.length > 0 && (
        <div className="pn1-gem-pips">
          {item.gems.map((gid, i) => (
            <i
              key={`${gid}_${i}`}
              style={{ background: GEM_MAP[gid]?.color ?? '#35d475' }}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// Painted 40-Skill Square Icon Tile (cr_skills_961721096.jpg)
export const SkillIconTile: React.FC<{
  skillId: string;
  name?: string;
  size?: number;
  equipped?: boolean;
  dimmed?: boolean;
}> = ({ skillId, name, size = 40, equipped = false, dimmed = false }) => {
  const src = SKILL_SPRITES[skillId] ?? SKILL_SPRITES.rasengan;
  return (
    <div
      className={`pn1-skill-tile-img-wrap ${equipped ? 'equipped' : ''} ${dimmed ? 'dimmed' : ''}`}
      style={{ width: size, height: size }}
      title={name}
    >
      <img src={src} alt={name ?? skillId} draggable={false} />
    </div>
  );
};

// Top Row of 10 School Mastery Emblems in Skills Window (cr_skills_961721096.jpg)
const SCHOOL_REPRESENTATIVE_SKILL: Record<SkillSchool, string> = {
  fire: 'fireball',
  water: 'giant_waterfall',
  earth: 'mud_wall',
  thunder: 'chidori',
  wind: 'rasengan',
  taijutsu: 'great_strength',
  tools: 'bomb',
  illusion: 'death_mirage',
  healing: 'creation_rebirth',
  seal: 'five_elements_seal',
};

export const SchoolMasteryTile: React.FC<{
  school: SkillSchool;
  active?: boolean;
  size?: number;
}> = ({ school, active = false, size = 40 }) => {
  const src = SKILL_SPRITES[SCHOOL_REPRESENTATIVE_SKILL[school]];
  return (
    <div
      className={`pn1-mastery-emblem ${active ? 'active' : ''}`}
      style={{ width: size, height: size }}
    >
      <img src={src} alt={school} draggable={false} />
    </div>
  );
};

// Authentic Painted 2-Handled Ceramic Lottery Jar (21__02_.jpg)
export const TreasureJarArt: React.FC<{
  tier: 'elem' | 'junior' | 'high' | 'mystery';
  smashed?: boolean;
  size?: number;
}> = ({ tier, smashed = false, size = 94 }) => {
  const src = tier === 'mystery' ? ITEM_SPRITES.prop_mystery_jar : ITEM_SPRITES.prop_clay_jar;
  const filter =
    tier === 'high'
      ? 'hue-rotate(195deg) saturate(1.18)'
      : tier === 'junior'
        ? 'brightness(1.08) contrast(1.06)'
        : undefined;
  return (
    <div
      className={`pn1-jar-img-box ${smashed ? 'smashed' : ''}`}
      style={{ width: size, height: size }}
    >
      <img src={src} alt="彩罐" style={{ filter }} draggable={false} />
    </div>
  );
};

// Authentic Painted Matcha-Green Ornate Explore Card Back (manual_翻牌规则_0.jpg)
export const ExploreCardBackArt: React.FC<{ width?: number; height?: number }> = ({
  width = 108,
  height = 148,
}) => (
  <img
    src={ITEM_SPRITES.prop_explore_card}
    alt="忍牌背面"
    style={{ width, height, objectFit: 'contain', display: 'block' }}
    draggable={false}
  />
);

// Authentic Painted Golden Double Gourd
export const SynthesisGourdArt: React.FC<{ size?: number }> = ({ size = 56 }) => (
  <img
    src={ITEM_SPRITES.prop_synth_gourd}
    alt="合成葫芦"
    style={{ width: size, height: size, objectFit: 'contain', display: 'block' }}
    draggable={false}
  />
);
