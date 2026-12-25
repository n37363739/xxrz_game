import React, { useState } from 'react';
import { BUILD_PRESETS, SKILLS, SKILL_MAP, SKILL_SCHOOL_INFO } from '../data/skills';
import { sfx } from '../engine/soundEngine';
import type { GameState, SkillDef, SkillSchool, SkillTrigger } from '../types/game';
import { SchoolMasteryTile, SkillIconTile } from './GameIcons';

interface SkillsPanelProps {
  state: GameState;
  onClose: () => void;
  onToggleSkill: (skillId: string) => void;
  onUnequipAllSkills: () => void;
  onApplyPreset: (skillIds: string[]) => void;
  onUpgradeMastery: (school: SkillSchool) => void;
}

// Authentic 10 columns order matching cr_skills_961721096.jpg:
// 火 | 水 | 土 | 雷 | 风 | 体 | 具 | 印 | 幻 | 医
const PN1_SCHOOL_COLUMNS: SkillSchool[] = [
  'fire',
  'water',
  'earth',
  'thunder',
  'wind',
  'taijutsu',
  'tools',
  'seal',
  'illusion',
  'healing',
];

const SHORT_SCHOOL_LABEL: Record<SkillSchool, string> = {
  fire: '火系',
  water: '水系',
  earth: '土系',
  thunder: '雷系',
  wind: '风系',
  taijutsu: '体术',
  tools: '忍具',
  seal: '封印',
  illusion: '幻术',
  healing: '医疗',
};

const TRIGGER_LABELS: Record<SkillTrigger, string> = {
  battle_start: '开场发动',
  before_turn: '行动前发动',
  on_turn: '行动时主动',
  on_damaged: '受伤害反制',
  before_enemy_turn: '敌行动前控制',
  after_attack: '攻击追加技',
};

export const SkillsPanel: React.FC<SkillsPanelProps> = ({
  state,
  onClose,
  onToggleSkill,
  onUnequipAllSkills,
  onApplyPreset,
  onUpgradeMastery,
}) => {
  const [hoveredSkill, setHoveredSkill] = useState<SkillDef | null>(
    SKILL_MAP[state.equippedSkills[0]] ?? SKILLS[0]
  );
  const [showPresetsDrawer, setShowPresetsDrawer] = useState(false);

  return (
    <div className="pn1-dual-desktop">
      <div className="pn1-win-frame pn1-skills-1to1-win">
        <div className="pn1-win-titlebar">
          <div className="pn1-win-gold-tab">技能</div>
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

        {/* Upper Cream Panel: 所有技能 + 10 Mastery Icons + 10x4 Skill Columns (cr_skills_961721096.jpg) */}
        <div className="pn1-win-cream-body pn1-skills-upper">
          <div className="pn1-skills-top-bar">
            <button
              type="button"
              className="pn1-bronze-btn sm"
              onClick={() => {
                sfx.playClick();
                setShowPresetsDrawer((v) => !v);
              }}
            >
              {showPresetsDrawer ? '收起流派谱' : '七大流派配招'}
            </button>
            <div className="pn1-center-plaque">所有技能</div>
            <div className="pn1-bronze-pill">点击顶部图标修炼精通</div>
          </div>

          {/* Row of 10 School Mastery Icons */}
          <div className="pn1-ten-cols-row mastery-row">
            {PN1_SCHOOL_COLUMNS.map((sc) => {
              const lv = state.schoolMasteryLevels[sc] ?? 1;
              const info = SKILL_SCHOOL_INFO[sc];
              const hasEquippedInSchool = state.equippedSkills.some(
                (id) => SKILL_MAP[id]?.school === sc
              );
              return (
                <button
                  key={sc}
                  type="button"
                  className="pn1-mastery-col-cell"
                  onClick={() => {
                    sfx.playClick();
                    onUpgradeMastery(sc);
                  }}
                  title={`${info.masteryName} Lv.${lv}（点击消耗 ${lv * 500} 石子升至 Lv.${lv + 1}）\n${info.desc}`}
                >
                  <SchoolMasteryTile school={sc} active={hasEquippedInSchool} size={40} />
                  <span className="pn1-black-pill">
                    {SHORT_SCHOOL_LABEL[sc]} {lv}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 10 Vertical Columns x 4 Painted Skill Icons = 40 Authentic PN1 Skills */}
          <div className="pn1-ten-cols-row matrix-columns">
            {PN1_SCHOOL_COLUMNS.map((sc) => {
              const colSkills = SKILLS.filter((s) => s.school === sc);
              return (
                <div key={sc} className="pn1-skill-vertical-col">
                  {colSkills.map((sk) => {
                    const isEq = state.equippedSkills.includes(sk.id);
                    return (
                      <button
                        key={sk.id}
                        id={`skill-tile-${sk.id}`}
                        type="button"
                        className={`pn1-matrix-skill-btn ${isEq ? 'equipped' : ''}`}
                        onMouseEnter={() => setHoveredSkill(sk)}
                        onClick={() => {
                          sfx.playClick();
                          setHoveredSkill(sk);
                          onToggleSkill(sk.id);
                        }}
                      >
                        <SkillIconTile skillId={sk.id} name={sk.name} size={40} equipped={isEq} />
                        <span className="pn1-black-pill" title={sk.name}>
                          {sk.name.replace(/之术|·莲花术|之花/g, '').slice(0, 4)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Compact Skill Detail Strip */}
          {hoveredSkill && (
            <div className="pn1-skill-hover-bar">
              <SkillIconTile skillId={hoveredSkill.id} size={34} equipped />
              <div className="pn1-skill-hover-meta">
                <div>
                  <strong>【{hoveredSkill.name}】</strong>
                  <span className="pn1-sk-tag">{SHORT_SCHOOL_LABEL[hoveredSkill.school]}</span>
                  <span className="pn1-sk-tag">{TRIGGER_LABELS[hoveredSkill.trigger]}</span>
                  <span className="pn1-sk-stat">
                    发动率{' '}
                    {Math.min(
                      100,
                      Math.round(
                        hoveredSkill.procChance +
                          ((state.schoolMasteryLevels[hoveredSkill.school] ?? 1) - 1) * 0.8
                      )
                    )}
                    % · 查克拉 {hoveredSkill.chakraCost} · 冷却{' '}
                    {hoveredSkill.cooldown >= 99 ? '每战1次' : `${hoveredSkill.cooldown}回合`}
                  </span>
                </div>
                <p>{hoveredSkill.desc}</p>
              </div>
            </div>
          )}
        </div>

        {/* Lower Cream Panel: 已装备技能 (6 Active Slots + 4 Grey Padlock Slots) + [全部卸下] */}
        <div className="pn1-win-cream-body pn1-skills-lower">
          <div className="pn1-skills-top-bar">
            <span className="pn1-muted-small">已装配 {state.equippedSkills.length} / 6 槽</span>
            <div className="pn1-center-plaque">已装备技能</div>
            <button
              id="btn-skills-unequip-all"
              type="button"
              className="pn1-bronze-btn sm"
              onClick={() => {
                sfx.playClick();
                onUnequipAllSkills();
              }}
            >
              全部卸下
            </button>
          </div>

          <div className="pn1-equipped-10-row">
            {Array.from({ length: 10 }).map((_, idx) => {
              if (idx >= 6) {
                // 4 Locked Padlock Slots matching cr_skills_961721096.jpg!
                return (
                  <div
                    key={idx}
                    className="pn1-eq-skill-cell locked"
                    title="原版高级扩展技能栏（需学徒开栏书解锁，当前版本标准6技能对战）"
                  >
                    <div className="pn1-padlock-tile">
                      <svg width="22" height="22" viewBox="0 0 24 24">
                        <path
                          d="M7 10V7a5 5 0 0 1 10 0v3"
                          fill="none"
                          stroke="#3a404d"
                          strokeWidth="2.4"
                        />
                        <rect x="5" y="10" width="14" height="10" rx="2" fill="#525a6b" stroke="#2c313d" strokeWidth="1.8" />
                      </svg>
                    </div>
                    <span className="pn1-black-pill" />
                  </div>
                );
              }
              const skId = state.equippedSkills[idx];
              const sk = skId ? SKILL_MAP[skId] : undefined;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`pn1-eq-skill-cell ${sk ? 'filled' : ''}`}
                  onMouseEnter={() => sk && setHoveredSkill(sk)}
                  onClick={() => {
                    if (sk) {
                      sfx.playClick();
                      onToggleSkill(sk.id);
                    }
                  }}
                  title={sk ? `${sk.name}（点击卸下）` : `空技能槽 #${idx + 1}`}
                >
                  {sk ? (
                    <SkillIconTile skillId={sk.id} size={40} equipped />
                  ) : (
                    <div className="pn1-empty-sk-tile" />
                  )}
                  <span className="pn1-black-pill">
                    {sk ? sk.name.replace(/之术|·莲花术|之花/g, '').slice(0, 4) : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Optional Side Window: 2011 Seven Meta Archetypes One-Click Loadout */}
      {showPresetsDrawer && (
        <div className="pn1-win-frame pn1-presets-side-win">
          <div className="pn1-win-titlebar">
            <div className="pn1-win-gold-tab">流派秘传</div>
            <button
              type="button"
              className="pn1-win-close-x"
              onClick={() => setShowPresetsDrawer(false)}
            >
              X
            </button>
          </div>
          <div className="pn1-win-cream-body pn1-presets-side-list">
            {BUILD_PRESETS.map((pr) => (
              <div key={pr.id} className="pn1-preset-row-card">
                <div className="pn1-preset-row-top">
                  <strong>{pr.name}</strong>
                  <button
                    type="button"
                    className="pn1-bronze-btn sm"
                    onClick={() => {
                      sfx.playSuccessFanfare();
                      onApplyPreset(pr.skills);
                    }}
                  >
                    一键装配
                  </button>
                </div>
                <p>{pr.desc}</p>
                <div className="pn1-preset-icons-mini">
                  {pr.skills.map((sid) => (
                    <SkillIconTile key={sid} skillId={sid} name={SKILL_MAP[sid]?.name} size={28} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
