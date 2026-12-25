import React, { useMemo, useState } from 'react';
import { sfx } from '../engine/soundEngine';
import { getSynthesisPreview } from '../engine/statsAndSynth';
import type { GameState, InventoryItem } from '../types/game';
import { RARITY_COLOR_HEX } from './CharacterAndForgePanel';
import { ItemSpriteCell } from './GameIcons';

interface SynthesisHutProps {
  state: GameState;
  onClose: () => void;
  onExecuteSynthesis: (slotUids: [string, string, string]) => {
    success: boolean;
    message: string;
    created?: InventoryItem;
  };
}

const PN1_CLASSIC_RECIPES = [
  {
    id: 'vulture_100',
    title: '100% 必出神宠【食腐秃鹰】',
    formula: '30价值宠物(向日葵/饭团/蝙蝠) + 匿名名片 × 2',
    note: '2011年全服人手一只的零失败流血神宠秘方！',
  },
  {
    id: 'watermelon_dragon',
    title: '大西瓜洗龙【冰钻龙宝宝】',
    formula: '40价值宠物 + 大西瓜(32) + 大西瓜(32)',
    note: '新浪攻略经典100%不掉阶洗40宠配方，高概率出冰钻龙宝宝/九尾灵狐！',
  },
  {
    id: 'pet_up_40',
    title: '30宠升阶 40价值通灵/龙宠',
    formula: '30价值宠物 + (2S蓝装 / 大西瓜 / 3S橙装) × 2',
    note: '突破至40价值档（忍犬赤丸 / 蛞蝓 / 蛤蟆吉 / 冰钻龙宝宝）！',
  },
  {
    id: 'blue_outfit',
    title: '灰外套(27) → 蓝色中级外套(35)',
    formula: '灰色外套 + (2S蓝装 / 大西瓜) × 2',
    note: '合成漩涡鸣人、宇智波佐助、黑崎一护、卡卡西、露琪亚等！',
  },
  {
    id: 'orange_outfit',
    title: '蓝外套(35) → 橙色顶级外套(42)',
    formula: '蓝色外套 + 3S橙装 × 2（或加入幸运宝石）',
    note: '冲击小忍1最高橙阶：水门、鼬、纲手、剑八、冬狮郎、乌尔奇奥拉、蓝染、佩恩！',
  },
  {
    id: 'outfit_plus',
    title: '同款外套 +1 突破升级 (+1~+27)',
    formula: '主外套 + 同款+0外套 × 2（或 同阶外套 + 幸运宝石）',
    note: '+0→+1 原版100%成功！失败仅消耗副料，主外套安全保留！',
  },
  {
    id: 'reroll_outfit',
    title: '同阶变身洗角色（保留+强化等级）',
    formula: '任意外套 + 1S低价值装备 × 2',
    note: '95%转换为同颜色其他动漫人物外套，并继承当前 +N 等级！',
  },
  {
    id: 'chili_exp',
    title: '辣椒速升秘方【经验之印】',
    formula: '火红辣椒(或一乐饭团) + 任意装备 × 2',
    note: '原版冲级视频必用100%成功经验印记配方！',
  },
  {
    id: 'icha_book',
    title: '装订《亲热天堂》珍藏本',
    formula: '亲热天堂·上卷 + 中卷 + 下卷残页',
    note: '100%成功，阅读立得75%升级经验 + 2500石子 + 120礼券！',
  },
  {
    id: 'gear_up',
    title: '装备三合一升阶（1S→2S→3S橙→4S金）',
    formula: '3件同品质装备（或加入幸运宝石）',
    note: '万物皆有合成价值，合成出神铸4S金装！',
  },
];

export const SynthesisHut: React.FC<SynthesisHutProps> = ({
  state,
  onClose,
  onExecuteSynthesis,
}) => {
  const [slotKeys, setSlotKeys] = useState<[string | null, string | null, string | null]>([
    null,
    null,
    null,
  ]);
  const [rightTab, setRightTab] = useState<'bag' | 'recipes'>('recipes');
  const [lastResult, setLastResult] = useState<{
    success: boolean;
    message: string;
    created?: InventoryItem;
  } | null>(null);

  const equippedUidSet = useMemo(
    () =>
      new Set<string>([
        state.equippedOutfitUid,
        ...(state.equippedPetUid ? [state.equippedPetUid] : []),
        ...(Object.values(state.equippedGear).filter(Boolean) as string[]),
      ]),
    [state.equippedOutfitUid, state.equippedPetUid, state.equippedGear]
  );

  const expandedCandidates = useMemo(() => {
    const list: { virtualKey: string; item: InventoryItem; stackIdx: number }[] = [];
    state.inventory.forEach((it) => {
      if (equippedUidSet.has(it.uid) || it.unidentified) return;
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
    sfx.playClick();
    setLastResult(null);
    if (slotKeys.includes(vKey)) {
      setSlotKeys(
        slotKeys.map((k) => (k === vKey ? null : k)) as [string | null, string | null, string | null]
      );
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
    sfx.playClick();
    setLastResult(null);
    const pick = (
      pred: (it: InventoryItem) => boolean,
      count: number,
      exclude: Set<string>
    ): string[] => {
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
    } else if (recipeId === 'watermelon_dragon') {
      filled = [
        ...pick((i) => i.kind === 'pet' && i.synthValue === 40, 1, used),
        ...pick((i) => i.kind === 'consumable' && i.refId === 'watermelon', 2, used),
      ];
    } else if (recipeId === 'pet_up_40') {
      filled = [
        ...pick((i) => i.kind === 'pet' && i.synthValue === 30, 1, used),
        ...pick((i) => i.synthValue >= 30 && i.kind !== 'outfit', 2, used),
      ];
    } else if (recipeId === 'blue_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit' && i.rarity === 'gray', 1, used),
        ...pick((i) => i.synthValue >= 30 && i.kind !== 'outfit', 2, used),
      ];
    } else if (recipeId === 'orange_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit' && i.rarity === 'blue', 1, used),
        ...pick((i) => (i.kind === 'equip' && i.synthValue >= 38) || i.refId === 'lucky_gem', 2, used),
      ];
    } else if (recipeId === 'outfit_plus') {
      const counts: Record<string, string[]> = {};
      expandedCandidates
        .filter((c) => c.item.kind === 'outfit')
        .forEach((c) => {
          counts[c.item.refId] = counts[c.item.refId] ?? [];
          counts[c.item.refId].push(c.virtualKey);
        });
      const triple = Object.values(counts).find((arr) => arr.length >= 3);
      if (triple) {
        filled = triple.slice(0, 3);
      } else {
        const baseOut = pick((i) => i.kind === 'outfit', 1, used);
        if (baseOut.length > 0) {
          const baseRarity = expandedCandidates.find((c) => c.virtualKey === baseOut[0])?.item.rarity;
          filled = [
            ...baseOut,
            ...pick((i) => i.kind === 'outfit' && i.rarity === baseRarity, 1, used),
            ...pick((i) => i.refId === 'lucky_gem', 1, used),
          ];
        }
      }
    } else if (recipeId === 'reroll_outfit') {
      filled = [
        ...pick((i) => i.kind === 'outfit', 1, used),
        ...pick((i) => i.kind === 'equip' && i.synthValue <= 25, 2, used),
      ];
    } else if (recipeId === 'chili_exp') {
      filled = [
        ...pick((i) => i.refId === 'red_chili' || i.refId === 'onigiri', 1, used),
        ...pick((i) => i.kind === 'equip', 2, used),
      ];
    } else if (recipeId === 'icha_book') {
      filled = [
        ...pick((i) => i.refId === 'icha_page_1', 1, used),
        ...pick((i) => i.refId === 'icha_page_2', 1, used),
        ...pick((i) => i.refId === 'icha_page_3', 1, used),
      ];
    } else if (recipeId === 'gear_up') {
      filled = pick((i) => i.kind === 'equip', 3, used);
    }

    if (filled.length < 3) {
      setLastResult({
        success: false,
        message: '背包闲置材料不足以凑齐该配方（穿戴中的外套/宠物/装备已自动保护）。',
      });
      setSlotKeys([filled[0] ?? null, filled[1] ?? null, null]);
      return;
    }
    setSlotKeys([filled[0], filled[1], filled[2]]);
  };

  const handleRunSynth = () => {
    if (!slotKeys[0] || !slotKeys[1] || !slotKeys[2]) return;
    const uids: [string, string, string] = [
      slotKeys[0].split('#')[0],
      slotKeys[1].split('#')[0],
      slotKeys[2].split('#')[0],
    ];
    const res = onExecuteSynthesis(uids);
    if (res.success) sfx.playSuccessFanfare();
    else sfx.playFail();
    setLastResult(res);
    setSlotKeys([null, null, null]);
  };

  const render2x3Box = (slotIdx: 0 | 1 | 2) => {
    const it = resolvedSlots[slotIdx];
    return (
      <button
        type="button"
        className={`pn1-synth-2x3-grid ${it ? 'filled' : ''}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const vKey = e.dataTransfer.getData('text/plain');
          if (!vKey) return;
          sfx.playClick();
          setLastResult(null);
          const next = slotKeys.map((k) => (k === vKey ? null : k)) as [
            string | null,
            string | null,
            string | null
          ];
          next[slotIdx] = vKey;
          setSlotKeys(next);
        }}
        onClick={() => {
          if (slotKeys[slotIdx]) {
            sfx.playClick();
            const next = [...slotKeys] as [string | null, string | null, string | null];
            next[slotIdx] = null;
            setSlotKeys(next);
          }
        }}
        title={it ? `${it.name} (价值${it.synthValue}，点击取下)` : '从右侧点击或拖拽道具放入'}
      >
        {/* 2x3 background grid lines matching cr_synth_1181517308.jpg */}
        <div className="pn1-2x3-cells-bg">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} />
          ))}
        </div>
        {it && (
          <div className="pn1-2x3-item-overlay">
            <ItemSpriteCell item={it} size={60} showRarityBorder={false} />
            <small className="pn1-2x3-name">{it.name}</small>
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="pn1-dual-desktop">
      {/* Left Window: 1:1 Replica of cr_synth_1181517308.jpg */}
      <div className="pn1-win-frame pn1-synth-1to1-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">合成</div>
          <button
            type="button"
            className="pn1-win-close-x"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
          >
            X
          </button>
        </div>

        <div className="pn1-win-cream-body">
          <div className="pn1-synth-equation-row">
            {/* 主物品 */}
            <div className="pn1-synth-group-card">
              <div className="pn1-synth-group-head">主物品</div>
              {render2x3Box(0)}
            </div>

            <div className="pn1-synth-math-sign">+</div>

            {/* 催化素材 x2 */}
            <div className="pn1-synth-group-card catalysts">
              <div className="pn1-synth-group-head">催化素材</div>
              <div className="pn1-synth-catalysts-pair">
                {render2x3Box(1)}
                {render2x3Box(2)}
              </div>
            </div>

            <div className="pn1-synth-math-sign">=</div>

            {/* 合成结果 ? Box */}
            <div className="pn1-synth-group-card">
              <div className="pn1-synth-group-head">合成结果</div>
              <div className={`pn1-synth-result-card ${lastResult?.created ? 'revealed' : ''}`}>
                {lastResult?.created ? (
                  <div className="pn1-2x3-item-overlay">
                    <ItemSpriteCell item={lastResult.created} size={60} />
                    <small
                      className="pn1-2x3-name"
                      style={{ color: RARITY_COLOR_HEX[lastResult.created.rarity] }}
                    >
                      {lastResult.created.name}
                    </small>
                  </div>
                ) : (
                  <span className="pn1-mystery-qmark">?</span>
                )}
              </div>
            </div>
          </div>

          <div className="pn1-synth-status-pill">
            {preview
              ? `${preview.recipeTitle}（成功率 ${preview.successRate}% · 费用 ${preview.stoneCost} 石子）`
              : lastResult
                ? lastResult.message
                : '合成将会得到随机道具'}
          </div>
        </div>

        <div className="pn1-win-cream-body pn1-synth-rules-panel">
          {preview ? (
            <p className="pn1-synth-preview-detail">{preview.resultDesc}</p>
          ) : (
            <>
              <p>1. 某些珍稀物品要照固定的方式合成，游戏中会得到这些固定配方；</p>
              <p>2. 如果没有按照固定配方放入物品，则会得到随机的合成产物；</p>
            </>
          )}
        </div>

        <div className="pn1-win-dark-footer">
          <button
            id="btn-execute-synthesis"
            type="button"
            className="pn1-bronze-btn lg"
            disabled={!preview}
            onClick={handleRunSynth}
          >
            开始合成
          </button>
          <button
            id="btn-toggle-synth-recipes"
            type="button"
            className="pn1-bronze-btn lg"
            onClick={() => {
              sfx.playClick();
              setRightTab((t) => (t === 'recipes' ? 'bag' : 'recipes'));
            }}
          >
            {rightTab === 'recipes' ? '背包选材' : '查看配方'}
          </button>
        </div>
      </div>

      {/* Right Side Window: Switch between Recipe Book (一键填入) & 10x6 Bag Material Picker */}
      <div className="pn1-win-frame pn1-synth-side-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">
            {rightTab === 'recipes' ? '合成配方' : '背包素材'}
          </div>
          <div className="pn1-slate-inline-tabs">
            <button
              type="button"
              className={`pn1-mini-tab ${rightTab === 'recipes' ? 'active' : ''}`}
              onClick={() => setRightTab('recipes')}
            >
              经典配方谱
            </button>
            <button
              type="button"
              className={`pn1-mini-tab ${rightTab === 'bag' ? 'active' : ''}`}
              onClick={() => setRightTab('bag')}
            >
              闲置道具 ({expandedCandidates.length})
            </button>
          </div>
        </div>

        <div className="pn1-win-cream-body pn1-synth-side-body">
          {rightTab === 'recipes' ? (
            <div className="pn1-recipe-scroll-list">
              {PN1_CLASSIC_RECIPES.map((rc) => (
                <div key={rc.id} className="pn1-recipe-item-card">
                  <div className="pn1-recipe-item-info">
                    <strong>{rc.title}</strong>
                    <span className="pn1-recipe-formula">{rc.formula}</span>
                    <small>{rc.note}</small>
                  </div>
                  <button
                    id={`recipe-fill-${rc.id}`}
                    type="button"
                    className="pn1-bronze-btn sm"
                    onClick={() => autoFillRecipe(rc.id)}
                  >
                    一键填入
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="pn1-muted-small" style={{ marginBottom: 6 }}>
                点击闲置道具依次放入【主物品 → 催化素材#1 → 催化素材#2】（穿戴中物品已自动保护）：
              </div>
              <div className="pn1-amber-grid cols-8">
                {Array.from({ length: Math.max(48, Math.ceil(expandedCandidates.length / 8) * 8) }).map(
                  (_, idx) => {
                    const cand = expandedCandidates[idx];
                    const pickedPos = cand ? slotKeys.indexOf(cand.virtualKey) : -1;
                    return (
                      <button
                        key={cand ? cand.virtualKey : `empty_${idx}`}
                        type="button"
                        draggable={Boolean(cand)}
                        onDragStart={(e) => {
                          if (cand) e.dataTransfer.setData('text/plain', cand.virtualKey);
                        }}
                        className={`pn1-dark-cell ${pickedPos >= 0 ? 'active' : ''}`}
                        onClick={() => cand && putIntoSlot(cand.virtualKey)}
                        title={
                          cand
                            ? `${cand.item.name}（合成价值 ${cand.item.synthValue}）`
                            : undefined
                        }
                      >
                        {cand && (
                          <>
                            <ItemSpriteCell
                              item={{ ...cand.item, count: 1 }}
                              size={36}
                              selected={pickedPos >= 0}
                            />
                            {pickedPos >= 0 && (
                              <span className="pn1-picked-tag">
                                {pickedPos === 0 ? '主' : `副${pickedPos}`}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  }
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
