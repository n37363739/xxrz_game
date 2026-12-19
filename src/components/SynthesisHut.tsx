import React, { useMemo, useState } from 'react';
import { getSynthesisPreview } from '../engine/statsAndSynth';
import type { GameState, InventoryItem } from '../types/game';

interface SynthesisHutProps {
  state: GameState;
  onExecuteSynthesis: (slotUids: [string, string, string]) => {
    success: boolean;
    message: string;
    created?: InventoryItem;
  };
}

const CLASSIC_RECIPES_GUIDE = [
  {
    id: 'outfit_plus',
    title: '同款外套强化 (+1~+27)',
    formula: '3件同款外套（或 2件同品质外套 + 幸运宝石）',
    note: '大幅拉高力量/敏捷/耐力基础成长！',
  },
  {
    id: 'blue_outfit',
    title: '合成蓝色中级外套 (90%)',
    formula: '灰色外套(28) + 2S蓝装(31) + 2S蓝装(31)',
    note: '经典出鸣人/佐助/一护/宁次/赤砂之蝎配方',
  },
  {
    id: 'orange_outfit',
    title: '合成橙色影级外套 (80%)',
    formula: '蓝色外套(35) + 3S橙装(39) + 3S橙装(39)',
    note: '出四代水门/宇智波鼬/我爱罗/冬狮郎/乌尔奇奥拉！',
  },
  {
    id: 'gold_outfit',
    title: '觉醒小忍2金色神外套',
    formula: '橙色外套(42) + 4S金装/橙外套 + 幸运宝石',
    note: '出九尾仙人鸣人 / 完全虚化牛头一护 / 崩玉蓝染 / 六道佩恩！',
  },
  {
    id: 'reroll_outfit',
    title: '同阶洗外套（保留+强化等级）',
    formula: '任意外套 + 1S装备(22) + 1S装备(22)',
    note: '95%几率转换为同品质其他动漫角色外套并继承+等级！',
  },
  {
    id: 'vulture_100',
    title: '100% 必出神宠【食腐秃鹰】',
    formula: '30价值宠物(饭团/蝙蝠) + 匿名名片 + 匿名名片',
    note: '2011年全网玩家人手一只的零失败神配方！',
  },
  {
    id: 'ice_dragon',
    title: '进阶【冰钻龙宝宝】',
    formula: '30价值宠物 + 2S/3S装备 ×2（或 40宠+1S+1S洗龙）',
    note: '高概率直接合出人气第一龙息神宠！',
  },
  {
    id: 'icha_book',
    title: '装订《亲热天堂》珍藏卷',
    formula: '亲热天堂残页·壹 + 残页·贰 + 残页·叁',
    note: '100%成功，阅读立得海量经验、石子与礼券！',
  },
  {
    id: 'gear_up',
    title: '装备升阶（1S→2S→3S橙→4S金）',
    formula: '1S×3=2S | 2S×3=3S橙 | 3S×3(或加幸运宝石)=4S神铸金装',
    note: '万物皆有合成价值，高价值垫材可拉满成功率！',
  },
];

export const SynthesisHut: React.FC<SynthesisHutProps> = ({ state, onExecuteSynthesis }) => {
  const [slotKeys, setSlotKeys] = useState<[string | null, string | null, string | null]>([
    null,
    null,
    null,
  ]);
  const [lastResult, setLastResult] = useState<{ success: boolean; message: string } | null>(null);

  const equippedUidSet = useMemo(
    () =>
      new Set<string>([
        state.equippedOutfitUid,
        ...(state.equippedPetUid ? [state.equippedPetUid] : []),
        ...(Object.values(state.equippedGear).filter(Boolean) as string[]),
      ]),
    [state.equippedOutfitUid, state.equippedPetUid, state.equippedGear]
  );

  // Expand stackable items conceptually so player can put 2 anonymous cards or 3 gems from a stack into separate slots!
  const expandedCandidates = useMemo(() => {
    const list: { virtualKey: string; item: InventoryItem; stackIdx: number }[] = [];
    state.inventory.forEach((it) => {
      if (equippedUidSet.has(it.uid)) return;
      const copies = Math.min(3, it.count);
      for (let c = 0; c < copies; c++) {
        list.push({
          virtualKey: `${it.uid}#${c}`,
          item: it,
          stackIdx: c,
        });
      }
    });
    return list;
  }, [state.inventory, equippedUidSet]);

  const resolvedSlots: [InventoryItem | null, InventoryItem | null, InventoryItem | null] = [
    expandedCandidates.find((x) => x.virtualKey === slotKeys[0])?.item ?? null,
    expandedCandidates.find((x) => x.virtualKey === slotKeys[1])?.item ?? null,
    expandedCandidates.find((x) => x.virtualKey === slotKeys[2])?.item ?? null,
  ];

  const preview = getSynthesisPreview(
    resolvedSlots,
    state.gm.enabled && state.gm.alwaysSynthSuccess
  );

  const putIntoSlot = (vKey: string) => {
    if (slotKeys.includes(vKey)) {
      setSlotKeys(slotKeys.map((k) => (k === vKey ? null : k)) as [string | null, string | null, string | null]);
      return;
    }
    const emptyIdx = slotKeys.findIndex((k) => k === null);
    if (emptyIdx !== -1) {
      const next = [...slotKeys] as [string | null, string | null, string | null];
      next[emptyIdx] = vKey;
      setSlotKeys(next);
    }
  };

  const autoFillRecipe = (recipeId: string) => {
    setLastResult(null);
    const pick = (pred: (it: InventoryItem) => boolean, count: number, exclude: Set<string>): string[] => {
      const res: string[] = [];
      for (const cand of expandedCandidates) {
        if (exclude.has(cand.virtualKey)) continue;
        if (pred(cand.item)) {
          res.push(cand.virtualKey);
          exclude.add(cand.virtualKey);
          if (res.length === count) break;
        }
      }
      return res;
    };

    const used = new Set<string>();
    let filled: string[] = [];

    if (recipeId === 'vulture_100') {
      filled = [
        ...pick((i) => i.kind === 'pet' && i.synthValue === 30, 1, used),
        ...pick((i) => i.kind === 'consumable' && i.refId === 'anon_card', 2, used),
      ];
    } else if (recipeId === 'icha_book') {
      filled = [
        ...pick((i) => i.refId === 'icha_page_1', 1, used),
        ...pick((i) => i.refId === 'icha_page_2', 1, used),
        ...pick((i) => i.refId === 'icha_page_3', 1, used),
      ];
    } else if (recipeId === 'blue_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit' && i.rarity === 'gray', 1, used),
        ...pick((i) => i.kind === 'equip' && i.synthValue >= 30, 2, used),
      ];
    } else if (recipeId === 'orange_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit' && i.rarity === 'blue', 1, used),
        ...pick((i) => i.kind === 'equip' && i.synthValue >= 38, 2, used),
      ];
    } else if (recipeId === 'gold_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit' && i.rarity === 'orange', 1, used),
        ...pick((i) => i.synthValue >= 42, 1, used),
        ...pick((i) => i.refId === 'lucky_gem' || i.synthValue >= 42, 1, used),
      ];
    } else if (recipeId === 'reroll_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit', 1, used),
        ...pick((i) => i.kind === 'equip' && i.synthValue <= 31, 2, used),
      ];
    } else if (recipeId === 'ice_dragon') {
      filled = [
        ...pick((i) => i.kind === 'pet' && i.synthValue === 30, 1, used),
        ...pick((i) => i.synthValue >= 31, 2, used),
      ];
    } else if (recipeId === 'outfit_plus') {
      // Find any outfit with >=3 copies or 2 + lucky gem
      const counts: Record<string, string[]> = {};
      expandedCandidates
        .filter((c) => c.item.kind === 'outfit')
        .forEach((c) => {
          counts[c.item.refId] = counts[c.item.refId] ?? [];
          counts[c.item.refId].push(c.virtualKey);
        });
      const triple = Object.values(counts).find((arr) => arr.length >= 3);
      if (triple) filled = triple.slice(0, 3);
    } else if (recipeId === 'gear_up') {
      for (const q of ['orange_3s', 'blue_2s', 'blue_1s'] as const) {
        const set3 = pick((i) => i.kind === 'equip' && i.quality === q, 3, new Set());
        if (set3.length === 3) {
          filled = set3;
          break;
        }
      }
    }

    if (filled.length === 3) {
      setSlotKeys([filled[0], filled[1], filled[2]]);
    } else {
      setLastResult({
        success: false,
        message: '行囊中未穿戴的对应配方材料不足3件（已穿戴中的外套/装备不会放入熔炉）。',
      });
    }
  };

  const handleSynthClick = () => {
    if (!resolvedSlots[0] || !resolvedSlots[1] || !resolvedSlots[2]) return;
    const res = onExecuteSynthesis([
      resolvedSlots[0].uid,
      resolvedSlots[1].uid,
      resolvedSlots[2].uid,
    ]);
    setLastResult({ success: res.success, message: res.message });
    setSlotKeys([null, null, null]);
  };

  return (
    <div className="panel-two-col">
      {/* Left: 3-in-1 Alchemy Crucible */}
      <div className="synth-crucible-card">
        <h3>⚗️ 天使城·三合一神秘合成屋</h3>
        <p className="muted-sub">
          还原 2011 原版“万物皆有合成价值”核心机制：1S蓝装(22) · 2S蓝装(31) · 蓝外套(35) · 3S橙装(39) · 橙外套(42) · 4S金装(46)
        </p>

        <div className="crucible-triangle">
          {[0, 1, 2].map((idx) => {
            const it = resolvedSlots[idx];
            return (
              <div
                key={idx}
                className={`crucible-slot ${it ? `filled rarity-border-${it.rarity}` : ''}`}
                onClick={() => {
                  if (slotKeys[idx]) {
                    const next = [...slotKeys] as [string | null, string | null, string | null];
                    next[idx] = null;
                    setSlotKeys(next);
                  }
                }}
              >
                {it ? (
                  <>
                    <strong>
                      {it.name} {(it.plusLevel ?? 0) > 0 ? `+${it.plusLevel}` : ''}
                    </strong>
                    <span className="synth-val-tag">价值 {it.synthValue}</span>
                    <span className="tiny-hint">点击取出</span>
                  </>
                ) : (
                  <span className="muted-sub">材料槽 #{idx + 1}</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Formula Preview Box */}
        <div className="synth-preview-box">
          {preview ? (
            <>
              <div className="preview-title-row">
                <strong>🔮 {preview.recipeTitle}</strong>
                <span className="rate-pill">成功率 {preview.successRate}%</span>
              </div>
              <p>{preview.resultDesc}</p>
              <div className="synth-action-row">
                <span>消耗：{preview.stoneCost} 石子（失败保留主材料，仅消耗副材料）</span>
                <button
                  id="btn-execute-synthesis"
                  type="button"
                  className="action-btn primary large"
                  onClick={handleSynthClick}
                >
                  🔥 立即三合一熔炼
                </button>
              </div>
            </>
          ) : (
            <p className="muted-sub">请从下方闲置材料或右侧【一键填入经典配方】中选择 3 件物品放入合成炉。</p>
          )}

          {lastResult && (
            <div className={`synth-toast ${lastResult.success ? 'ok' : 'fail'}`}>
              {lastResult.message}
            </div>
          )}
        </div>

        {/* Candidate Bag Items */}
        <h4>🎒 可投入合成的闲置物品（已自动保护穿戴中物品）</h4>
        <div className="synth-candidates-grid">
          {expandedCandidates.map((cand) => {
            const selected = slotKeys.includes(cand.virtualKey);
            return (
              <button
                key={cand.virtualKey}
                type="button"
                className={`synth-cand-chip rarity-border-${cand.item.rarity} ${selected ? 'selected' : ''}`}
                onClick={() => putIntoSlot(cand.virtualKey)}
              >
                <span className="cand-name">
                  {cand.item.name}
                  {(cand.item.plusLevel ?? 0) > 0 ? `+${cand.item.plusLevel}` : ''}
                </span>
                <span className="cand-val">值{cand.item.synthValue}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Classic 2011 Formula Cookbook with One-Click Auto-Fill */}
      <div className="right-work-card">
        <h3>📘 2011原版合成秘籍宝典（点击一键配料）</h3>
        <div className="recipe-guide-list">
          {CLASSIC_RECIPES_GUIDE.map((rc) => (
            <div key={rc.id} className="recipe-guide-item">
              <div>
                <strong>{rc.title}</strong>
                <div className="recipe-formula-line">{rc.formula}</div>
                <div className="muted-sub">{rc.note}</div>
              </div>
              <button
                type="button"
                className="action-btn"
                onClick={() => autoFillRecipe(rc.id)}
              >
                一键填入
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
