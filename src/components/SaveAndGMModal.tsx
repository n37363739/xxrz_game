import React, { useRef, useState } from 'react';
import { PETS } from '../data/itemsAndPets';
import { OUTFITS, VILLAGE_BONUSES } from '../data/outfits';
import { loadSlotSummary } from '../engine/saveSystem';
import { sfx } from '../engine/soundEngine';
import type { GMConfig, GameState, VillageId } from '../types/game';

interface SaveAndGMModalProps {
  state: GameState;
  initialTab?: 'save' | 'gm' | 'assets';
  onClose: () => void;
  onSwitchSlot: (slot: number) => void;
  onResetSlot: (playerName: string, village: VillageId) => void;
  onImportState: (imported: GameState) => void;
  onUpdateGM: (gm: GMConfig) => void;
  onGMGrantCurrency: () => void;
  onGMFullStamina: () => void;
  onGMLevelUp: (delta: number) => void;
  onGMGiveOutfit: (outfitId: string, plus: number) => void;
  onGMGivePet: (petId: string) => void;
  onGMGiveGoldGearSet: () => void;
  onGMSetTowerFloor: (floor: number) => void;
}

export const SaveAndGMModal: React.FC<SaveAndGMModalProps> = ({
  state,
  initialTab = 'save',
  onClose,
  onSwitchSlot,
  onResetSlot,
  onImportState,
  onUpdateGM,
  onGMGrantCurrency,
  onGMFullStamina,
  onGMLevelUp,
  onGMGiveOutfit,
  onGMGivePet,
  onGMGiveGoldGearSet,
  onGMSetTowerFloor,
}) => {
  const [tab, setTab] = useState<'save' | 'gm' | 'assets'>(initialTab);
  const [newName, setNewName] = useState(state.playerName);
  const [newVillage, setNewVillage] = useState<VillageId>(state.village);
  const [selectedOutfitId, setSelectedOutfitId] = useState('minato');
  const [selectedOutfitPlus, setSelectedOutfitPlus] = useState(10);
  const [selectedPetId, setSelectedPetId] = useState('ice_dragon_pet');
  const [targetFloor, setTargetFloor] = useState(Math.max(10, state.lasNochesFloor));
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJson = () => {
    sfx.playClick();
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xxrz_pn1_slot${state.slotIndex}_${state.playerName}_Lv${state.level}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('✓ 存档已成功导出为本地 JSON 文件！');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as GameState;
        if (!parsed.inventory || !parsed.playerName) {
          throw new Error('Invalid format');
        }
        onImportState(parsed);
        sfx.playSuccessFanfare();
        setStatusMsg('✓ 存档文件导入成功！');
      } catch {
        setStatusMsg('✗ 存档文件格式不正确，请导入有效的 xxrz 存档 JSON。');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="pn1-modal-backdrop" onClick={onClose}>
      <div className="pn1-floating-window compact" onClick={(e) => e.stopPropagation()}>
        <div className="pn1-win-titlebar">
          <span className="pn1-win-title">系统设置 · 本地多槽位存档 · 单机GM控制台</span>
          <button type="button" className="pn1-win-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="pn1-win-body">
          <div className="pn1-window-tabs">
            <button
              type="button"
              className={`pn1-wtab ${tab === 'save' ? 'active' : ''}`}
              onClick={() => setTab('save')}
            >
              本地存档 & 重新创角
            </button>
            <button
              type="button"
              className={`pn1-wtab ${tab === 'gm' ? 'active' : ''}`}
              onClick={() => setTab('gm')}
            >
              单机GM修改器
            </button>
            <button
              type="button"
              className={`pn1-wtab ${tab === 'assets' ? 'active' : ''}`}
              onClick={() => setTab('assets')}
            >
              自定义贴图说明
            </button>
          </div>

          {statusMsg && <div className="pn1-banner-notice">{statusMsg}</div>}

          {tab === 'save' && (
            <div className="pn1-modal-stack">
              <div className="pn1-parchment-box">
                <h4>① 切换本地独立存档位（实时自动保存）</h4>
                <div className="pn1-slots-row">
                  {[1, 2, 3].map((slot) => {
                    const summary = loadSlotSummary(slot);
                    const active = state.slotIndex === slot;
                    return (
                      <div key={slot} className={`pn1-slot-card ${active ? 'active' : ''}`}>
                        <strong>{summary.label}</strong>
                        <button
                          type="button"
                          className="pn1-lacquer-btn gold"
                          disabled={active}
                          onClick={() => {
                            sfx.playClick();
                            onSwitchSlot(slot);
                            setStatusMsg(`✓ 已切换至存档位 #${slot}`);
                          }}
                        >
                          {active ? '当前档位' : '读取此档'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pn1-parchment-box">
                <h4>② JSON 存档备份导出 / 导入</h4>
                <div className="pn1-inline-row">
                  <button type="button" className="pn1-lacquer-btn gold" onClick={handleExportJson}>
                    导出当前存档 (.json)
                  </button>
                  <button
                    type="button"
                    className="pn1-lacquer-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    从本地文件导入存档
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              <div className="pn1-parchment-box">
                <h4>③ 选择五大国重新创角开档（还原原版五国特性）</h4>
                <div className="pn1-inline-row">
                  <input
                    type="text"
                    className="pn1-input"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="输入忍者名号"
                    maxLength={12}
                  />
                  <select
                    className="pn1-input"
                    value={newVillage}
                    onChange={(e) => setNewVillage(e.target.value as VillageId)}
                  >
                    {(Object.keys(VILLAGE_BONUSES) as VillageId[]).map((v) => (
                      <option key={v} value={v}>
                        {v}（{VILLAGE_BONUSES[v].summary}）
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="pn1-lacquer-btn danger"
                    onClick={() => {
                      sfx.playSuccessFanfare();
                      onResetSlot(newName.trim() || '木叶新星', newVillage);
                      setStatusMsg(`✓ 已在档位 #${state.slotIndex} 创建【${newVillage}】新角色！`);
                    }}
                  >
                    重新开档
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'gm' && (
            <div className="pn1-modal-stack">
              <div className="pn1-parchment-box">
                <div className="pn1-section-head">
                  <div>
                    <h4>单机修改器总开关</h4>
                    <p className="pn1-muted">关闭时体验原版合成刷罐乐趣；开启后可自由测试全部24套外套与流派。</p>
                  </div>
                  <button
                    id="btn-toggle-gm-master"
                    type="button"
                    className={`pn1-lacquer-btn ${state.gm.enabled ? 'gold' : ''}`}
                    onClick={() => onUpdateGM({ ...state.gm, enabled: !state.gm.enabled })}
                  >
                    {state.gm.enabled ? '修改器：已开启' : '点击开启修改器'}
                  </button>
                </div>

                {state.gm.enabled && (
                  <>
                    <div className="pn1-gm-checks">
                      <label>
                        <input
                          type="checkbox"
                          checked={state.gm.alwaysSynthSuccess}
                          onChange={(e) =>
                            onUpdateGM({ ...state.gm, alwaysSynthSuccess: e.target.checked })
                          }
                        />
                        三合一合成 100% 成功
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={state.gm.infiniteChakraInBattle}
                          onChange={(e) =>
                            onUpdateGM({ ...state.gm, infiniteChakraInBattle: e.target.checked })
                          }
                        />
                        战斗无限查克拉
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={state.gm.tripleDropRate}
                          onChange={(e) =>
                            onUpdateGM({ ...state.gm, tripleDropRate: e.target.checked })
                          }
                        />
                        野外3倍橙金爆率
                      </label>
                    </div>

                    <div className="pn1-inline-row" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="pn1-lacquer-btn gold"
                        onClick={() => {
                          onGMGrantCurrency();
                          setStatusMsg('✓ 已发放 +50000石子 / +2000礼券 / +1000金子 / +200奖牌！');
                        }}
                      >
                        +5万石子/+1000金/+200奖牌
                      </button>
                      <button
                        type="button"
                        className="pn1-lacquer-btn"
                        onClick={() => {
                          onGMFullStamina();
                          setStatusMsg('✓ 行动力已补满 +200！');
                        }}
                      >
                        补满行动力(+200)
                      </button>
                      <button
                        type="button"
                        className="pn1-lacquer-btn"
                        onClick={() => {
                          onGMLevelUp(5);
                          setStatusMsg('✓ 等级提升 +5！');
                        }}
                      >
                        角色连升 5 级
                      </button>
                      <button
                        type="button"
                        className="pn1-lacquer-btn"
                        onClick={() => {
                          onGMGiveGoldGearSet();
                          setStatusMsg('✓ 已发放全套8件当前等级 4S 神铸金装！');
                        }}
                      >
                        发放全套 4S 金装
                      </button>
                    </div>

                    <div className="pn1-inline-row" style={{ marginTop: 10 }}>
                      <select
                        className="pn1-input"
                        value={selectedOutfitId}
                        onChange={(e) => setSelectedOutfitId(e.target.value)}
                      >
                        {OUTFITS.map((o) => (
                          <option key={o.id} value={o.id}>
                            [{o.rarity === 'orange' ? '橙42' : o.rarity === 'blue' ? '蓝35' : '灰27'}]{' '}
                            {o.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        className="pn1-input"
                        min={0}
                        max={27}
                        style={{ width: 76 }}
                        value={selectedOutfitPlus}
                        onChange={(e) => setSelectedOutfitPlus(Number(e.target.value))}
                      />
                      <button
                        type="button"
                        className="pn1-lacquer-btn gold"
                        onClick={() => {
                          onGMGiveOutfit(selectedOutfitId, selectedOutfitPlus);
                          setStatusMsg('✓ 指定外套已发放到背包！');
                        }}
                      >
                        发放外套
                      </button>
                    </div>

                    <div className="pn1-inline-row" style={{ marginTop: 10 }}>
                      <select
                        className="pn1-input"
                        value={selectedPetId}
                        onChange={(e) => setSelectedPetId(e.target.value)}
                      >
                        {PETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            [价值{p.synthValue}] {p.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="pn1-lacquer-btn gold"
                        onClick={() => {
                          onGMGivePet(selectedPetId);
                          setStatusMsg('✓ 灵宠已发放到背包！');
                        }}
                      >
                        发放宠物
                      </button>

                      <input
                        type="number"
                        className="pn1-input"
                        min={1}
                        max={170}
                        style={{ width: 84 }}
                        value={targetFloor}
                        onChange={(e) => setTargetFloor(Number(e.target.value))}
                      />
                      <button
                        type="button"
                        className="pn1-lacquer-btn"
                        onClick={() => {
                          onGMSetTowerFloor(Math.max(0, Math.min(170, targetFloor)));
                          setStatusMsg(`✓ 虚夜宫进度已设为 ${targetFloor} 层！`);
                        }}
                      >
                        跳层虚夜宫
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {tab === 'assets' && (
            <div className="pn1-parchment-box">
              <h4>内置 24 套 Q 版角色立绘 & 外部自定义贴图替换</h4>
              <p className="pn1-muted">
                本单机版已内置 24 套原版风格 2.5 头身高清透明 Q 版角色与 8 只经典灵宠素材。若你想进一步替换自己收藏的拆包贴图：
              </p>
              <p style={{ fontSize: 13, lineHeight: 1.7 }}>
                1. 将角色 PNG 放入 <code>public/assets/custom/outfits/&lt;外套ID&gt;.png</code>（例如{' '}
                <code>naruto_classic.png</code>、<code>minato.png</code>）。
                <br />
                2. 在 <code>public/assets/custom/manifest.json</code> 的 <code>"outfits"</code>{' '}
                数组中填入该外套 ID，刷新即可无损覆盖显示！
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
