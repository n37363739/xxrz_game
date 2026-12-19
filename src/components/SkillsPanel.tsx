import React, { useState } from 'react';
import { BUILD_PRESETS, SKILLS, SKILL_MAP, SKILL_SCHOOL_INFO } from '../data/skills';
import type { GameState, SkillSchool, SkillTrigger } from '../types/game';

interface SkillsPanelProps {
  state: GameState;
  onToggleSkill: (skillId: string) => void;
  onApplyPreset: (skillIds: string[]) => void;
  onUpgradeMastery: (school: SkillSchool) => void;
}

const TRIGGER_LABELS: Record<SkillTrigger, string> = {
  battle_start: '① 开场发动',
  before_turn: '② 己方行动前',
  on_turn: '③ 己方行动时',
  on_damaged: '④ 受伤害时反制',
  before_enemy_turn: '⑤ 敌方行动前',
  after_attack: '⑥ 攻击追加连击',
};

export const SkillsPanel: React.FC<SkillsPanelProps> = ({
  state,
  onToggleSkill,
  onApplyPreset,
  onUpgradeMastery,
}) => {
  const [schoolFilter, setSchoolFilter] = useState<'all' | SkillSchool>('all');
  const [triggerFilter, setTriggerFilter] = useState<'all' | SkillTrigger>('all');

  const visibleSkills = SKILLS.filter((s) => {
    if (schoolFilter !== 'all' && s.school !== schoolFilter) return false;
    if (triggerFilter !== 'all' && s.trigger !== triggerFilter) return false;
    return true;
  });

  return (
    <div className="skills-page">
      {/* Top 6 Active Jutsu Slots + 7 Classic Meta Build Presets */}
      <div className="skills-top-deck">
        <div className="six-slots-card">
          <div className="section-head-inline">
            <h3>📜 出战忍术秘卷槽（{state.equippedSkills.length} / 6 格）</h3>
            <span className="muted-sub">点击下方任意忍术即可装配或卸下，原版 6 格技能决定你的流派灵魂！</span>
          </div>
          <div className="six-slots-grid">
            {Array.from({ length: 6 }).map((_, idx) => {
              const skId = state.equippedSkills[idx];
              const sk = skId ? SKILL_MAP[skId] : undefined;
              return (
                <div
                  key={idx}
                  className={`active-skill-slot ${sk ? 'filled' : ''}`}
                  style={{ borderColor: sk?.iconColor }}
                  onClick={() => sk && onToggleSkill(sk.id)}
                  title={sk ? '点击卸下该技能' : '空技能格'}
                >
                  {sk ? (
                    <>
                      <div className="slot-emblem" style={{ background: sk.iconColor }}>
                        {sk.iconSymbol}
                      </div>
                      <div className="slot-texts">
                        <strong>{sk.name}</strong>
                        <span>{TRIGGER_LABELS[sk.trigger]}</span>
                        <span className="proc-line">
                          触发 {sk.procChance}% · 查克拉 {sk.chakraCost}
                        </span>
                      </div>
                    </>
                  ) : (
                    <span className="muted-sub">+ 空技能槽 #{idx + 1}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="presets-card">
          <h3>⚡ 原版七大殿堂流派一键配招</h3>
          <div className="presets-list">
            {BUILD_PRESETS.map((pr) => (
              <div key={pr.id} className="preset-row">
                <div>
                  <strong>{pr.name}</strong>
                  <p className="muted-sub">{pr.desc}</p>
                </div>
                <button
                  type="button"
                  className="action-btn primary"
                  onClick={() => onApplyPreset(pr.skills)}
                >
                  一键套用
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 10 Passive Mastery Schools Bar */}
      <div className="mastery-bar-card">
        <h4>🎓 十大基础精通（被动提升对应系子技能触发率 +0.8%/级 与威力 +1.5%/级）</h4>
        <div className="mastery-grid">
          {(Object.keys(SKILL_SCHOOL_INFO) as SkillSchool[]).map((sc) => {
            const info = SKILL_SCHOOL_INFO[sc];
            const lv = state.schoolMasteryLevels[sc] ?? 1;
            const cost = lv * 550;
            return (
              <div key={sc} className="mastery-cell">
                <div className="mastery-top">
                  <span style={{ color: info.color, fontWeight: 700 }}>{info.masteryName}</span>
                  <span className="lv-badge">Lv.{lv}</span>
                </div>
                <button
                  type="button"
                  className="tiny-upgrade-btn"
                  disabled={lv >= 20}
                  onClick={() => onUpgradeMastery(sc)}
                >
                  {lv >= 20 ? '已满级' : `修炼 (${cost}石)`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter by 10 Schools & 6 Trigger Timings */}
      <div className="skills-library-card">
        <div className="filter-row">
          <button
            type="button"
            className={`chip-btn ${schoolFilter === 'all' ? 'active' : ''}`}
            onClick={() => setSchoolFilter('all')}
          >
            全部十系 (40)
          </button>
          {(Object.keys(SKILL_SCHOOL_INFO) as SkillSchool[]).map((sc) => (
            <button
              key={sc}
              type="button"
              className={`chip-btn ${schoolFilter === sc ? 'active' : ''}`}
              onClick={() => setSchoolFilter(sc)}
            >
              {SKILL_SCHOOL_INFO[sc].name}
            </button>
          ))}
        </div>

        <div className="filter-row">
          <button
            type="button"
            className={`chip-btn ${triggerFilter === 'all' ? 'active' : ''}`}
            onClick={() => setTriggerFilter('all')}
          >
            全部发动时机
          </button>
          {(Object.keys(TRIGGER_LABELS) as SkillTrigger[]).map((tr) => (
            <button
              key={tr}
              type="button"
              className={`chip-btn ${triggerFilter === tr ? 'active' : ''}`}
              onClick={() => setTriggerFilter(tr)}
            >
              {TRIGGER_LABELS[tr]}
            </button>
          ))}
        </div>

        <div className="skills-catalog-grid">
          {visibleSkills.map((sk) => {
            const isEquipped = state.equippedSkills.includes(sk.id);
            const masteryLv = state.schoolMasteryLevels[sk.school] ?? 1;
            const effChance = Math.min(100, Number((sk.procChance + (masteryLv - 1) * 0.8).toFixed(1)));

            return (
              <div
                key={sk.id}
                className={`skill-catalog-item ${isEquipped ? 'equipped' : ''}`}
                onClick={() => onToggleSkill(sk.id)}
              >
                <div className="sk-card-head">
                  <div className="slot-emblem" style={{ background: sk.iconColor }}>
                    {sk.iconSymbol}
                  </div>
                  <div className="sk-head-meta">
                    <strong>{sk.name}</strong>
                    <span className="sk-trigger-tag">{TRIGGER_LABELS[sk.trigger]}</span>
                  </div>
                  <span className="sk-effect-pill">{sk.effectTag}</span>
                </div>
                <p className="sk-desc">{sk.desc}</p>
                <div className="sk-foot">
                  <span>触发率：{effChance}% | 耗蓝：{sk.chakraCost} | 冷却：{sk.cooldown}T</span>
                  <span className="sk-equip-hint">{isEquipped ? '✓ 已装配' : '+ 装配'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
