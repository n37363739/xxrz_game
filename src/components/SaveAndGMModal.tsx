import React, { useRef, useState } from 'react';
import { PETS } from '../data/itemsAndPets';
import { OUTFITS } from '../data/outfits';
import { loadSlotSummary } from '../engine/saveSystem';
import type { GMConfig, GameState } from '../types/game';

interface SaveAndGMModalProps {
  state: GameState;
  initialTab?: 'save' | 'gm' | 'assets';
  onClose: () => void;
  onSwitchSlot: (slot: number) => void;
  onResetSlot: (playerName: string, village: GameState['village']) => void;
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
  const [newVillage, setNewVillage] = useState<GameState['village']>(state.village);
  const [selectedOutfitId, setSelectedOutfitId] = useState('bijuu_naruto');
  const [selectedOutfitPlus, setSelectedOutfitPlus] = useState(12);
  const [selectedPetId, setSelectedPetId] = useState('ice_dragon_pet');
  const [targetFloor, setTargetFloor] = useState(Math.max(10, state.lasNochesFloor));
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xxrz_save_slot${state.slotIndex}_${state.playerName}_Lv${state.level}.json`;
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
        setStatusMsg('✓ 存档文件导入成功！');
      } catch {
        setStatusMsg('✗ 存档文件格式不正确，请导入有效的 xxrz_save JSON 文件。');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>⚙️ 单机存档中心 · GM修改器 · 原版贴图替换</h3>
          <button type="button" className="close-x-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="subtab-bar">
          <button
            type="button"
            className={`subtab-btn ${tab === 'save' ? 'active' : ''}`}
            onClick={() => setTab('save')}
          >
            💾 多槽位本地存档 & 导入导出
          </button>
          <button
            type="button"
            className={`subtab-btn ${tab === 'gm' ? 'active' : ''}`}
            onClick={() => setTab('gm')}
          >
            🛠️ 单机修改器 / GM调试台
          </button>
          <button
            type="button"
            className={`subtab-btn ${tab === 'assets' ? 'active' : ''}`}
            onClick={() => setTab('assets')}
          >
            🎨 原版拆包素材替换指南
          </button>
        </div>

        {statusMsg && <div className="synth-toast ok">{statusMsg}</div>}

        {tab === 'save' && (
          <div className="modal-body-stack">
            <div className="forge-card-block">
              <h4>① 切换本地独立存档槽位（自动实时保存至浏览器/桌面端本地）</h4>
              <div className="slots-three-grid">
                {[1, 2, 3].map((slot) => {
                  const summary = loadSlotSummary(slot);
                  const active = state.slotIndex === slot;
                  return (
                    <div key={slot} className={`save-slot-box ${active ? 'active' : ''}`}>
                      <strong>{summary.label}</strong>
                      <button
                        type="button"
                        className="action-btn primary"
                        disabled={active}
                        onClick={() => {
                          onSwitchSlot(slot);
                          setStatusMsg(`已切换至存档位 #${slot}`);
                        }}
                      >
                        {active ? '当前使用中' : '读取此档位'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="forge-card-block">
              <h4>② 导出 / 导入 JSON 存档备份（永久防丢，跨电脑迁移）</h4>
              <div className="ln-btn-row">
                <button type="button" className="action-btn primary" onClick={handleExportJson}>
                  📥 导出当前存档 (.json)
                </button>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  📤 从本地文件导入存档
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

            <div className="forge-card-block">
              <h4>③ 重置当前档位并重新创角</h4>
              <div className="inline-form-row">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="输入忍者名号"
                  maxLength={12}
                />
                <select
                  value={newVillage}
                  onChange={(e) => setNewVillage(e.target.value as GameState['village'])}
                >
                  {(['火之村', '风之村', '水之村', '雷之村', '土之村'] as const).map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="action-btn danger"
                  onClick={() => {
                    onResetSlot(newName.trim() || '木叶新星', newVillage);
                    setStatusMsg('✓ 已在当前槽位重新创建角色！');
                  }}
                >
                  重新开档
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'gm' && (
          <div className="modal-body-stack">
            <div className="forge-card-block">
              <div className="section-head-inline">
                <div>
                  <h4>🛠️ 内置单机修改器总开关</h4>
                  <p className="muted-sub">
                    关闭时享受原汁原味刷装合宠成长；开启后可随时发放任意神外套、100%合成测试全流派！
                  </p>
                </div>
                <button
                  id="btn-toggle-gm-master"
                  type="button"
                  className={`action-btn ${state.gm.enabled ? 'primary' : ''}`}
                  onClick={() => onUpdateGM({ ...state.gm, enabled: !state.gm.enabled })}
                >
                  {state.gm.enabled ? '🟢 修改器已启用' : '⚪ 点击启用修改器'}
                </button>
              </div>

              {state.gm.enabled && (
                <>
                  <div className="gm-switches-row">
                    <label>
                      <input
                        type="checkbox"
                        checked={state.gm.alwaysSynthSuccess}
                        onChange={(e) =>
                          onUpdateGM({ ...state.gm, alwaysSynthSuccess: e.target.checked })
                        }
                      />
                      合成屋 100% 成功率
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={state.gm.infiniteChakraInBattle}
                        onChange={(e) =>
                          onUpdateGM({ ...state.gm, infiniteChakraInBattle: e.target.checked })
                        }
                      />
                      战斗无限查克拉（免疫抽蓝）
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={state.gm.tripleDropRate}
                        onChange={(e) =>
                          onUpdateGM({ ...state.gm, tripleDropRate: e.target.checked })
                        }
                      />
                      橙装/金装三倍高爆率
                    </label>
                  </div>

                  <div className="gm-buttons-grid">
                    <button
                      type="button"
                      className="action-btn primary"
                      onClick={() => {
                        onGMGrantCurrency();
                        setStatusMsg('✓ 已发放 +50,000石子 / +2,000礼券 / +1,000金子！');
                      }}
                    >
                      💰 发放 5万石子 + 2千礼券 + 1千金子
                    </button>
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => {
                        onGMFullStamina();
                        setStatusMsg('✓ 行动体力已补满！');
                      }}
                    >
                      🍙 补满行动体力
                    </button>
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => {
                        onGMLevelUp(5);
                        setStatusMsg('✓ 角色直升 +5 级！');
                      }}
                    >
                      ⬆️ 角色等级 +5
                    </button>
                    <button
                      type="button"
                      className="action-btn primary"
                      onClick={() => {
                        onGMGiveGoldGearSet();
                        setStatusMsg('✓ 已锻造全套8件当前等级【4S神铸金装】放入背包！');
                      }}
                    >
                      ⚔️ 一键发放全套 8 件 4S 神铸金装
                    </button>
                  </div>

                  <div className="inline-form-row">
                    <span>指定发放外套：</span>
                    <select
                      value={selectedOutfitId}
                      onChange={(e) => setSelectedOutfitId(e.target.value)}
                    >
                      {OUTFITS.map((o) => (
                        <option key={o.id} value={o.id}>
                          [{o.rarity.toUpperCase()}] {o.name} (BMV {o.bmvStr}/{o.bmvAgi}/{o.bmvSta})
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedOutfitPlus}
                      onChange={(e) => setSelectedOutfitPlus(Number(e.target.value))}
                    >
                      {[0, 3, 6, 9, 12, 18, 24, 27].map((p) => (
                        <option key={p} value={p}>
                          +{p}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="action-btn primary"
                      onClick={() => {
                        onGMGiveOutfit(selectedOutfitId, selectedOutfitPlus);
                        setStatusMsg(`✓ 已发放指定 +${selectedOutfitPlus} 外套至行囊！`);
                      }}
                    >
                      发送外套
                    </button>
                  </div>

                  <div className="inline-form-row">
                    <span>指定发放灵宠：</span>
                    <select
                      value={selectedPetId}
                      onChange={(e) => setSelectedPetId(e.target.value)}
                    >
                      {PETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.emoji} {p.name} ({p.aidSkillName})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="action-btn primary"
                      onClick={() => {
                        onGMGivePet(selectedPetId);
                        setStatusMsg('✓ 已发放灵宠至行囊！');
                      }}
                    >
                      发送灵宠
                    </button>

                    <span>跳层虚夜宫：</span>
                    <input
                      type="number"
                      min={1}
                      max={170}
                      value={targetFloor}
                      onChange={(e) => setTargetFloor(Number(e.target.value))}
                      style={{ width: 72 }}
                    />
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => {
                        onGMSetTowerFloor(Math.min(170, Math.max(0, targetFloor)));
                        setStatusMsg(`✓ 虚夜宫进度已设为第 ${targetFloor} 层！`);
                      }}
                    >
                      设定层数
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {tab === 'assets' && (
          <div className="modal-body-stack">
            <div className="forge-card-block">
              <h4>🎨 原版拆包贴图 / 立绘无缝替换接口</h4>
              <p className="sk-desc">
                本工程默认采用高清 Q 版二头身动漫矢量/Canvas 动态渲染，同时已内置<strong>零改代码贴图自动嗅探系统</strong>！只要将原版 PNG 透明立绘放入以下目录并按外套 ID 命名，游戏界面与横版战斗舞台将自动优先渲染原版素材：
              </p>
              <pre className="code-guide-box">{`public/assets/custom/outfits/
  ├── little_jun.png      # 小军（初心者）
  ├── naruto_classic.png  # 漩涡鸣人
  ├── sasuke_hebi.png     # 宇智波佐助
  ├── ichigo_shikai.png   # 黑崎一护
  ├── minato.png          # 波风水门（四代火影）
  ├── itachi.png          # 宇智波鼬
  ├── gaara.png           # 我爱罗
  ├── deidara.png         # 迪达拉
  ├── hitsugaya.png       # 日番谷冬狮郎
  ├── ulquiorra.png       # 乌尔奇奥拉
  ├── grimmjow.png        # 葛力姆乔
  ├── bijuu_naruto.png    # 九尾仙人·鸣人（小忍2金）
  ├── vasto_ichigo.png    # 完全虚化·牛头一护（小忍2金）
  ├── hogyoku_aizen.png   # 崩玉融合·蓝染（小忍2金）
  └── six_paths_pain.png  # 六道佩恩·天道（小忍2金）`}</pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
