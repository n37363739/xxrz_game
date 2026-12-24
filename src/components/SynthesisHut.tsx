import { InventoryGrid } from './InventoryGrid';
import { ItemIcon } from "./ItemIcon";
import React, { useMemo, useState } from 'react';
import { getSynthesisPreview } from '../engine/statsAndSynth';
import type { GameState, InventoryItem } from '../types/game';

interface SynthesisHutProps {
  state: GameState;
  initialUid?: string;
  onExecuteSynthesis: (slotUids: [string, string, string]) => {
    success: boolean;
    message: string;
    created?: InventoryItem;
    blocked?: boolean;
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
    title: '合成蓝色中级外套 (70%)',
    formula: '灰色外套(28) + 2S蓝装(31) + 2S蓝装(31)',
    note: '经典出鸣人/佐助/一护/宁次/赤砂之蝎配方',
  },
  {
    id: 'orange_outfit',
    title: '合成橙色影级外套 (70%)',
    formula: '蓝色外套(35) + 3S橙装(39) + 3S橙装(39)',
    note: '出四代水门/宇智波鼬/我爱罗/冬狮郎/乌尔奇奥拉！',
  },
  {
    id: 'reroll_outfit',
    title: '同阶洗外套（保留+强化等级）',
    formula: '任意外套 + 1S装备(22) + 1S装备(22)',
    note: '90%几率转换为同品质其他动漫角色外套并继承+等级！',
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

export const SynthesisHut: React.FC<SynthesisHutProps> = ({ state, initialUid, onExecuteSynthesis }) => {
  const [slotKeys, setSlotKeys] = useState<[string | null, string | null, string | null]>([
    initialUid ? initialUid + "#0" : null,
    null,
    null,
  ]);
  const [lastResult, setLastResult] = useState<ReturnType<SynthesisHutProps['onExecuteSynthesis']> | null>(null);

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

  const putIntoSlot = (item: InventoryItem) => {
    const empty = slotKeys.indexOf(null);
    const candidate = expandedCandidates.find(c =>
      c.item.uid === item.uid && !slotKeys.includes(c.virtualKey));
    if (empty < 0) {
      setLastResult({ success: false, message: '三个位置已放满，点击上方物品可取出。' });
      return;
    }
    if (!candidate) return;
    const next: typeof slotKeys = [...slotKeys];
    next[empty] = candidate.virtualKey;
    setSlotKeys(next);
    setLastResult(null);
  };

  const autoFillRecipe = (recipeId: string) => {
    setLastResult(null);
    // Use a matching quick-selected item first. Never auto-spend socketed gear.
    const candidates = expandedCandidates
      .filter(c => !c.item.gems?.length)
      .sort((a, b) => Number(b.virtualKey === slotKeys[0]) - Number(a.virtualKey === slotKeys[0]));
    const pick = (pred: (it: InventoryItem) => boolean, count: number, exclude: Set<string>): string[] => {
      const res: string[] = [];
      for (const cand of candidates) {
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
        ...pick((i) => i.kind === 'equip' && i.quality === 'blue_2s', 2, used),
      ];
    } else if (recipeId === 'orange_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit' && i.rarity === 'blue', 1, used),
        ...pick((i) => i.kind === 'equip' && i.quality === 'orange_3s', 2, used),
      ];
    } else if (recipeId === 'reroll_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit', 1, used),
        ...pick((i) => i.kind === 'equip' && i.quality === 'blue_1s', 2, used),
      ];
    } else if (recipeId === 'ice_dragon') {
      filled = [
        ...pick((i) => i.kind === 'pet' && i.synthValue === 30, 1, used),
        ...pick((i) => i.kind === 'equip' && ['blue_2s','orange_3s'].includes(i.quality ?? ''), 2, used),
      ];
    } else if (recipeId === 'outfit_plus') {
      // Find any outfit with >=3 copies or 2 + lucky gem
      const counts: Record<string, string[]> = {};
      candidates
        .filter((c) => c.item.kind === 'outfit')
        .forEach((c) => {
          counts[c.item.refId] = counts[c.item.refId] ?? [];
          counts[c.item.refId].push(c.virtualKey);
        });
      const triple = Object.values(counts).find((arr) => arr.length >= 3);
      if (triple) filled = triple.slice(0, 3);
      else {
        const pair = candidates.find(a => a.item.kind === 'outfit' &&
          candidates.some(b => b.item.kind === 'outfit' && b.item.rarity === a.item.rarity &&
            b.item.uid !== a.item.uid));
        if (pair) filled = [
          ...pick(i => i.kind === 'outfit' && i.rarity === pair.item.rarity, 2, used),
          ...pick(i => i.refId === 'lucky_gem', 1, used),
        ];
      }
    } else if (recipeId === 'gear_up') {
      for (const q of ['blue_1s', 'blue_2s', 'orange_3s'] as const) {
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
        message: '符合配方的材料不足。自动配料会跳过已穿戴、已镶嵌的物品。',
      });
    }
  };

  const handleSynthClick = () => {
    if (!resolvedSlots[0] || !resolvedSlots[1] || !resolvedSlots[2]) return;
    if (resolvedSlots.some(i => i?.gems?.length) &&
      !window.confirm('已镶嵌的宝石可能随装备一起消耗，确定合成？')) return;
    const res = onExecuteSynthesis([
      resolvedSlots[0].uid,
      resolvedSlots[1].uid,
      resolvedSlots[2].uid,
    ]);
    setLastResult(res);
    if (!res.blocked) {
      setSlotKeys([res.success ? null : resolvedSlots[0].uid + '#0', null, null]);
    }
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
              <button type="button"
                key={idx}
                className={`crucible-slot ${it ? `filled rarity-border-${it.rarity}` : ''}`}
                onClick={() => {
                  if (slotKeys[idx]) {
                    setLastResult(null);
                    const next = [...slotKeys] as [string | null, string | null, string | null];
                    next[idx] = null;
                    setSlotKeys(next);
                  }
                }}
              >
                {it ? (
                  <>
                    <strong>
                      <ItemIcon item={it} />
                      {it.name} {(it.plusLevel ?? 0) > 0 ? `+${it.plusLevel}` : ''}
                    </strong>
                    <span className="synth-val-tag">价值 {it.synthValue}</span>
                    <span className="tiny-hint">点击取出</span>
                  </>
                ) : (
                  <span className="muted-sub">{idx === 0 ? '主物品' : '催化物 ' + idx}</span>
                )}
              </button>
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

          {lastResult?.created && (
            <div className="synth-output">
              <ItemIcon item={lastResult.created} size={48} />
              <strong>{lastResult.created.name}</strong>
              <button type="button" className="action-btn" onClick={() => {
                const result = lastResult.created!;
                const stack = expandedCandidates.find(c => c.item.uid === result.uid ||
                  (['gem','consumable'].includes(result.kind) && c.item.refId === result.refId));
                if (stack) {
                  setSlotKeys([stack.virtualKey, null, null]);
                  setLastResult(null);
                }
              }}>作为主物品</button>
            </div>
          )}
          {lastResult && (
            <div className={`synth-toast ${lastResult.success ? 'ok' : 'fail'}`}>
              {lastResult.message}
            </div>
          )}
        </div>

        <h4>合成材料</h4>
        <p className="muted-sub">每次点击放入一件，点击上方槽位取出。已穿戴物品不会出现在这里。</p>
        <InventoryGrid items={state.inventory.filter(i => !equippedUidSet.has(i.uid))}
          equipped={equippedUidSet} onInsert={putIntoSlot}
          reserved={item => resolvedSlots.filter(i => i?.uid === item.uid).length} />
      </div>

      {/* Right: Classic 2011 Formula Cookbook with One-Click Auto-Fill */}
      <div className="right-work-card">
        <h3>📘 合成配方（点击一键配料）</h3>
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
