import { OUTFIT_MAP } from '../data/outfits';
import { PET_MAP } from '../data/itemsAndPets';
import { SKILL_MAP } from '../data/skills';
import type {
  ComputedStats,
  EnemyTemplate,
  GameState,
  SkillDef,
  SkillSchool,
} from '../types/game';

export interface FighterStatus {
  sunset: boolean;        // 日落：五行35%双倍
  cursedSeal: boolean;    // 天之咒印：残血加攻
  eightGates: number;     // 八门遁甲层数 0~8
  creationUsed: boolean;  // 创造再生已触发
  drunkTurns: number;     // 醉酒
  mistTurns: number;      // 雾隐(+22%闪避)
  bloodboilTurns: number; // 热血(+18%触发,+25%攻)
  frozenTurns: number;    // 结晶之刃冻结
  stunTurns: number;      // 眩晕/色诱跳过回合
  mudTurns: number;       // 土流大河只减速，不改变闪避
  paralyzeTurns: number;  // 麻痹(降速降闪)
  poisonTurns: number;    // 傀儡剧毒
  mirageTurns: number;    // 奈落见术(烧血烧蓝)
  blindTurns: number;     // 黑暗行(降命中)
  netTurns: number;       // 铁网(降闪避)
  invincibleTurns: number;// 祈祷无敌
  fiveSealTurns: number;  // 五行封印(禁受击技)
  reaperSealTurns: number;// 尸鬼封尽(禁主动技)
  doubleChakraTurns: number; // 八卦掌耗蓝翻倍
  weakDefTurns: number;   // 莲花虚弱
}

// Apply and publish the same status changes at the instant of each cleanse.
const heartCleanse = { mudTurns: 0, drunkTurns: 0, poisonTurns: 0, paralyzeTurns: 0, blindTurns: 0 } as const;
const preHealCleanse = { ...heartCleanse, mirageTurns: 0 } as const;

export interface BattleFighter {
  id: string;
  name: string;
  title: string;
  side: 'left' | 'right';
  outfitId: string;
  plusLevel: number;
  level: number;
  maxHp: number;
  hp: number;
  maxChakra: number;
  chakra: number;
  minAtk: number;
  maxAtk: number;
  speed: number;
  hit: number;
  dodge: number;
  crit: number;
  const: number;
  pierce: number;
  block: number;
  def: number;
  defBreak: number;
  skills: string[];
  cooldowns: Record<string, number>;
  schoolMastery: Partial<Record<SkillSchool, number>>;
  petId?: string;
  infiniteChakra?: boolean;
  atb: number; // 0 ~ 100
  status: FighterStatus;
}

export type BattleVfxType =
  | 'slash'
  | 'scalpel'
  | 'ambush'
  | 'fire'
  | 'water'
  | 'ice'
  | 'earth'
  | 'thunder'
  | 'thunderfall'
  | 'boltThrust'
  | 'wind'
  | 'taijutsu'
  | 'bomb'
  | 'thrownBomb'
  | 'poisonDart'
  | 'net'
  | 'steam'
  | 'flashStrike'
  | 'illusion'
  | 'heal'
  | 'seal'
  | 'sealPalm'
  | 'soulBind'
  | 'pet';

export interface BattleEvent {
  tick: number;
  actorSide: 'left' | 'right';
  targetSide: 'left' | 'right';
  type: 'skill_banner' | 'damage' | 'heal' | 'chakra' | 'dodge' | 'status' | 'ko' | 'relay';
  skillId?: string;
  skillName?: string;
  vfx?: BattleVfxType;
  interceptedFrom?: 'left' | 'right';
  value?: number;
  isCrit?: boolean;
  isBlocked?: boolean;
  frozenTurns?: number;
  eightGates?: number;
  doubleChakraTurns?: number;
  drunkTurns?: number;
  netTurns?: number;
  bloodboilTurns?: number;
  blindTurns?: number;
  mirageTurns?: number;
  openingStatus?: Partial<Pick<FighterStatus, 'sunset' | 'mistTurns' | 'cursedSeal'>>;
  weakDefTurns?: number;
  mudTurns?: number;
  paralyzeTurns?: number;
  poisonTurns?: number;
  chakraTransfer?: { loss: number; gain: number };
  fiveSealTurns?: number;
  reaperSealTurns?: number;
  floatingText: string;
  floatingColor: string;
  logText: string;
  leftAtb: number;
  rightAtb: number;
  leftHp: number;
  leftChakra: number;
  rightHp: number;
  rightChakra: number;
}

export function createEmptyStatus(): FighterStatus {
  return {
    sunset: false,
    cursedSeal: false,
    eightGates: 0,
    creationUsed: false,
    drunkTurns: 0,
    mistTurns: 0,
    bloodboilTurns: 0,
    frozenTurns: 0,
    stunTurns: 0,
    mudTurns: 0,
    paralyzeTurns: 0,
    poisonTurns: 0,
    mirageTurns: 0,
    blindTurns: 0,
    netTurns: 0,
    invincibleTurns: 0,
    fiveSealTurns: 0,
    reaperSealTurns: 0,
    doubleChakraTurns: 0,
    weakDefTurns: 0,
  };
}

export function buildPlayerFighter(state: GameState, stats: ComputedStats): BattleFighter {
  const outfitItem =
    state.inventory.find((i) => i.uid === state.equippedOutfitUid) ??
    state.inventory.find((i) => i.kind === 'outfit');
  const petItem = state.equippedPetUid
    ? state.inventory.find((i) => i.uid === state.equippedPetUid)
    : undefined;

  return {
    id: 'player',
    name: state.playerName,
    title: `${state.village}·Lv.${state.level}`,
    side: 'left',
    outfitId: outfitItem?.refId ?? 'little_jun',
    plusLevel: outfitItem?.plusLevel ?? 0,
    level: state.level,
    maxHp: stats.hp,
    hp: stats.hp,
    maxChakra: stats.chakra,
    chakra: stats.chakra,
    minAtk: stats.minAtk,
    maxAtk: stats.maxAtk,
    speed: stats.speed,
    hit: stats.hit,
    dodge: stats.dodge,
    crit: stats.crit,
    const: stats.const,
    pierce: stats.pierce,
    block: stats.block,
    def: stats.def,
    defBreak: stats.defBreak,
    skills: [...state.equippedSkills],
    cooldowns: {},
    schoolMastery: { ...state.schoolMasteryLevels },
    petId: petItem?.refId,
    infiniteChakra: state.gm.enabled && state.gm.infiniteChakraInBattle,
    atb: 0,
    status: createEmptyStatus(),
  };
}

export function buildEnemyFighter(enemy: EnemyTemplate, side: 'left' | 'right' = 'right'): BattleFighter {
  return {
    id: enemy.id,
    name: enemy.name,
    title: enemy.title,
    side,
    outfitId: enemy.outfitId,
    plusLevel: enemy.plusLevel,
    level: enemy.level,
    maxHp: enemy.hp,
    hp: enemy.hp,
    maxChakra: enemy.chakra,
    chakra: enemy.chakra,
    minAtk: enemy.minAtk,
    maxAtk: enemy.maxAtk,
    speed: enemy.speed,
    hit: enemy.hit,
    dodge: enemy.dodge,
    crit: enemy.crit,
    const: enemy.const,
    pierce: enemy.pierce,
    block: enemy.block,
    def: enemy.def,
    defBreak: enemy.defBreak,
    skills: [...enemy.skills],
    cooldowns: {},
    schoolMastery: {},
    petId: enemy.petId,
    atb: 0,
    status: createEmptyStatus(),
  };
}

function schoolToVfx(school: SkillSchool): BattleVfxType {
  switch (school) {
    case 'fire':
      return 'fire';
    case 'water':
      return 'water';
    case 'earth':
      return 'earth';
    case 'thunder':
      return 'thunder';
    case 'wind':
      return 'wind';
    case 'taijutsu':
      return 'taijutsu';
    case 'tools':
      return 'bomb';
    case 'illusion':
      return 'illusion';
    case 'healing':
      return 'heal';
    case 'seal':
      return 'seal';
  }
}

function canCastSkill(actor: BattleFighter, skill: SkillDef): boolean {
  if ((actor.cooldowns[skill.id] ?? 0) > 0) return false;
  if (actor.status.reaperSealTurns > 0 && skill.trigger !== 'on_damaged') return false;
  if (actor.status.fiveSealTurns > 0 && skill.trigger === 'on_damaged') return false;

  const costMult = actor.status.doubleChakraTurns > 0 ? 2 : 1;
  const cost = skill.chakraCost * costMult;
  if (!actor.infiniteChakra && actor.chakra < cost) return false;

  const outfit = OUTFIT_MAP[actor.outfitId];
  const masteryLv = actor.schoolMastery[skill.school] ?? 1;
  let chance = skill.procChance + (masteryLv - 1) * 0.8;
  if (outfit?.specialtySchool === skill.school) chance += 10;
  if (actor.status.bloodboilTurns > 0) chance += 18;

  return Math.random() * 100 <= Math.min(100, chance);
}

// Report only the HP that fits, without suppressing other effects at full HP.
function restoreHp(fighter: BattleFighter, amount: number) {
  const before = fighter.hp;
  fighter.hp = Math.min(fighter.maxHp, before + Math.round(amount));
  return fighter.hp - before;
}

// Keep the event, popup and log consistent when a drain is capped or ignored.
function drainChakra(target: BattleFighter, amount: number) {
  const loss = target.infiniteChakra ? 0 : Math.min(target.chakra, Math.round(amount));
  target.chakra -= loss;
  return {
    loss,
    popup: loss ? `-${loss}查克拉` : '查克拉未减少',
    log: loss ? `损失 ${loss} 点查克拉` : '查克拉未减少',
  };
}

function spendSkillCost(actor: BattleFighter, skill: SkillDef) {
  const costMult = actor.status.doubleChakraTurns > 0 ? 2 : 1;
  if (!actor.infiniteChakra) {
    actor.chakra = Math.max(0, actor.chakra - skill.chakraCost * costMult);
  }
  actor.cooldowns[skill.id] = skill.cooldown;
}

// Authentic 16 points = 1% secondary stat difference combat check
function rollAttackDamage(
  attacker: BattleFighter,
  defender: BattleFighter,
  mult: number,
  options?: {
    ignoreDef?: boolean;
    ignoreBlock?: boolean;
    isFiveElement?: boolean;
    isFire?: boolean;
  }
): { hit: boolean; dmg: number; isCrit: boolean; isBlocked: boolean } {
  // Hit vs Dodge (base 88% + (Hit - Dodge)/16 %)
  let hitPct = 88 + (attacker.hit - defender.dodge) / 16;
  if (attacker.status.drunkTurns > 0) hitPct -= 15;
  if (attacker.status.blindTurns > 0) hitPct -= 35;
  if (defender.status.mistTurns > 0) hitPct -= 22;
  if (defender.status.paralyzeTurns > 0) hitPct += 25;
  if (defender.status.netTurns > 0) hitPct += 40;

  const clampedHit = Math.max(22, Math.min(100, hitPct));
  if (Math.random() * 100 > clampedHit) {
    return { hit: false, dmg: 0, isCrit: false, isBlocked: false };
  }

  let raw = attacker.minAtk + Math.random() * (attacker.maxAtk - attacker.minAtk);
  raw *= mult;

  // Status multipliers
  if (attacker.status.bloodboilTurns > 0) raw *= 1.25;
  if (attacker.status.eightGates > 0) raw *= 1 + attacker.status.eightGates * 0.1;
  if (attacker.status.cursedSeal) {
    const missingRatio = 1 - attacker.hp / attacker.maxHp;
    raw *= 1 + missingRatio * 0.65;
  }
  if (options?.isFire && defender.status.drunkTurns > 0) {
    raw *= 1.4;
  }
  if (options?.isFiveElement && attacker.status.sunset && Math.random() < 0.35) {
    raw *= 2.0;
  }

  // Defence vs Defence Break
  if (!options?.ignoreDef) {
    let effDef = Math.max(0, defender.def - attacker.defBreak);
    if (defender.status.weakDefTurns > 0) effDef *= 0.8;
    const defRedPct = Math.min(68, effDef / 20);
    raw *= 1 - defRedPct / 100;
  }

  // Crit vs Const (16 pts = 1%)
  const critChance = Math.max(5, Math.min(75, 12 + (attacker.crit - defender.const) / 16));
  const isCrit = Math.random() * 100 <= critChance;
  if (isCrit) raw *= 1.65;

  // Block vs Pierce (Block reduces damage by 40%)
  let isBlocked = false;
  if (!options?.ignoreBlock) {
    const blockChance = Math.max(0, Math.min(65, 10 + (defender.block - attacker.pierce) / 16));
    if (Math.random() * 100 <= blockChance) {
      isBlocked = true;
      raw *= 0.6;
    }
  }

  return {
    hit: true,
    dmg: Math.max(1, Math.round(raw)),
    isCrit,
    isBlocked,
  };
}

// Execute a single step of an ongoing battle state so live Canvas animation AND instant skip use identical deterministic logic!
export class LiveBattleSession {
  leftTeam: BattleFighter[];
  rightTeam: BattleFighter[];
  leftIdx = 0;
  rightIdx = 0;
  tick = 0;
  turnCount = 0;
  startedPair = false;
  finished = false;
  winner: 'left' | 'right' | null = null;
  events: BattleEvent[] = [];

  constructor(leftTeam: BattleFighter[], rightTeam: BattleFighter[]) {
    this.leftTeam = leftTeam;
    this.rightTeam = rightTeam;
  }

  get left(): BattleFighter {
    return this.leftTeam[this.leftIdx];
  }

  get right(): BattleFighter {
    return this.rightTeam[this.rightIdx];
  }

  private pushEvent(ev: Omit<BattleEvent, 'tick' | 'leftAtb' | 'rightAtb' | 'leftHp' | 'leftChakra' | 'rightHp' | 'rightChakra'>) {
    this.events.push({
      ...ev,
      tick: this.tick,
      leftAtb: this.left.atb,
      rightAtb: this.right.atb,
      leftHp: Math.max(0, Math.round(this.left.hp)),
      leftChakra: Math.max(0, Math.round(this.left.chakra)),
      rightHp: Math.max(0, Math.round(this.right.hp)),
      rightChakra: Math.max(0, Math.round(this.right.chakra)),
    });
  }

  private checkDeathAndRelay(): boolean {
    if (this.left.hp <= 0) {
      this.left.hp = 0;
      this.pushEvent({
        actorSide: 'right',
        targetSide: 'left',
        type: 'ko',
        floatingText: '战败!',
        floatingColor: '#ff5252',
        logText: `💀 【${this.left.name}】力竭倒下！`,
      });
      if (this.leftIdx + 1 < this.leftTeam.length) {
        this.leftIdx++;
        this.startedPair = false;
        this.pushEvent({
          actorSide: 'left',
          targetSide: 'left',
          type: 'relay',
          floatingText: `${this.left.name} 登场!`,
          floatingColor: '#ffd54f',
          logText: `⚡ 英灵小队接力！【${this.left.name}】跃入战场！`,
        });
        return true;
      }
      this.finished = true;
      this.winner = 'right';
      return true;
    }

    if (this.right.hp <= 0) {
      this.right.hp = 0;
      this.pushEvent({
        actorSide: 'left',
        targetSide: 'right',
        type: 'ko',
        floatingText: '击破!',
        floatingColor: '#ffd54f',
        logText: `🏆 成功击败【${this.right.name}】！`,
      });
      if (this.rightIdx + 1 < this.rightTeam.length) {
        this.rightIdx++;
        this.startedPair = false;
        // Original Valhalla rule: recover 20% HP & 50% Chakra between waves/enemies!
        this.left.hp = Math.min(this.left.maxHp, Math.round(this.left.hp + this.left.maxHp * 0.2));
        this.left.chakra = Math.min(
          this.left.maxChakra,
          Math.round(this.left.chakra + this.left.maxChakra * 0.5)
        );
        this.pushEvent({
          actorSide: 'right',
          targetSide: 'right',
          type: 'relay',
          floatingText: `${this.right.name} 降临!`,
          floatingColor: '#ff8a65',
          logText: `🔥 下一名强敌【${this.right.name}】登场！（己方恢复20%体力与50%查克拉）`,
        });
        return true;
      }
      this.finished = true;
      this.winner = 'left';
      return true;
    }
    return false;
  }

  private applyDamageWithReactions(
    attacker: BattleFighter,
    defender: BattleFighter,
    rawDmg: number,
    label: string,
    vfx: BattleVfxType,
    options?: {
      isCrit?: boolean;
      isBlocked?: boolean;
      noReflect?: boolean;
      paralyze?: boolean;
      doesNotBreakFreeze?: boolean;
      onConnect?: () => BattleEvent['chakraTransfer'];
    }
  ): number {
    if (this.finished) return 0;

    // Prayer invincible check
    if (defender.status.invincibleTurns > 0) {
      this.pushEvent({
        actorSide: defender.side,
        targetSide: defender.side,
        type: 'status',
        skillId: 'prayer',
        interceptedFrom: attacker.side,
        vfx,
        floatingText: '祈祷无敌!',
        floatingColor: '#ffe082',
        logText: `✨ 【${defender.name}】处于祈祷金身无敌状态，免疫了【${label}】！`,
      });
      return 0;
    }

    // Check defender's on_damaged skills (Substitution, Prayer, Mud Wall, Windstorm Array, Balsam, Eight Gates, Pre-Healing, Creation Rebirth)
    const defDamagedSkills = defender.skills
      .map((id) => SKILL_MAP[id])
      .filter((s): s is SkillDef => Boolean(s && s.trigger === 'on_damaged'));

    // 1) Substitution or Prayer (100% negate!)
    const subSkill = defDamagedSkills.find((s) => s.id === 'substitution');
    const prayerSkill = defDamagedSkills.find((s) => s.id === 'prayer');

    if (subSkill && canCastSkill(defender, subSkill)) {
      spendSkillCost(defender, subSkill);
      defender.atb = Math.min(100, defender.atb + 30);
      this.pushEvent({
        actorSide: defender.side,
        targetSide: defender.side,
        type: 'skill_banner',
        skillId: subSkill.id,
        skillName: subSkill.name,
        // The defender owns the announcement, the attacker owns the motion.
        interceptedFrom: attacker.side,
        vfx,
        floatingText: '替身木桩! 免伤',
        floatingColor: '#ffb74d',
        logText: `🪵 【${defender.name}】发动【替身术】化作木桩完全躲开了攻击，行动条推进30%！`,
      });
      return 0;
    }

    if (prayerSkill && canCastSkill(defender, prayerSkill)) {
      spendSkillCost(defender, prayerSkill);
      defender.status.invincibleTurns = 1;
      this.pushEvent({
        actorSide: defender.side,
        targetSide: defender.side,
        type: 'skill_banner',
        skillId: prayerSkill.id,
        skillName: prayerSkill.name,
        interceptedFrom: attacker.side,
        vfx,
        floatingText: '祈祷圣光! 无敌',
        floatingColor: '#ffda72',
        logText: `🙏 【${defender.name}】发动【祈祷】圣光庇护，完全免疫伤害并进入无敌状态！`,
      });
      return 0;
    }

    // Full defenses have passed. Apply on-hit effects before mitigation,
    // damage snapshots and any subsequent cleansing or relay.
    const chakraTransfer = options?.onConnect?.();
    // A one-turn follow-up cannot overwrite a longer existing paralysis.
    const previousTurns = defender.status.paralyzeTurns;
    const paralyzeTurns = options?.paralyze ? Math.max(previousTurns, 1) : undefined;
    if (paralyzeTurns !== undefined) defender.status.paralyzeTurns = paralyzeTurns;
    let transferLog = '';
    if (chakraTransfer) {
      const { loss, gain } = chakraTransfer;
      const debit = loss ? `损失 ${loss} 点查克拉` : '查克拉未减少';
      const credit = gain ? `恢复 ${gain} 点查克拉` : '查克拉未增加';
      transferLog = `【${defender.name}】${debit}，【${attacker.name}】${credit}。`;
    }
    let finalDmg = rawDmg;

    // 2) Mud Wall (65% damage reduction + reflect)
    const mudWall = defDamagedSkills.find((s) => s.id === 'mud_wall');
    const wallActive = mudWall && canCastSkill(defender, mudWall);
    let reflected = 0;
    if (wallActive) {
      spendSkillCost(defender, mudWall);
      const mitigated = Math.round(finalDmg * 0.65);
      finalDmg = Math.max(1, finalDmg - mitigated);
      if (!options?.noReflect) {
        reflected = Math.min(Math.max(0, attacker.hp - 1), Math.round(mitigated * 0.5));
      }
    }

    // Apply main damage
    defender.hp -= finalDmg;

    const poisonTurns = vfx === 'poisonDart' ? defender.status.poisonTurns : undefined;
    const statusNotice = poisonTurns ? ` · 剧毒 ${poisonTurns}回合`
      : paralyzeTurns ? ` · ${previousTurns ? '保留' : ''}麻痹 ${paralyzeTurns}回合` : '';
    const prefix = options?.isCrit ? '暴击! ' : options?.isBlocked ? '格挡 ' : '';
    this.pushEvent({
      actorSide: attacker.side,
      targetSide: defender.side,
      type: 'damage',
      vfx,
      value: finalDmg,
      isCrit: options?.isCrit,
      isBlocked: options?.isBlocked,
      poisonTurns,
      paralyzeTurns,
      chakraTransfer,
      floatingText: `${prefix}-${finalDmg}${statusNotice}`,
      floatingColor: options?.isCrit ? '#ffca28' : '#ff6e6e',
      logText: `⚔️ 【${attacker.name}】的【${label}】命中【${defender.name}】，造成 ${prefix}${finalDmg} 点伤害${statusNotice}！${transferLog}`,
    });

    // Break freeze if hit by direct normal/non-bomb attack
    if (defender.status.frozenTurns > 0 && !options?.doesNotBreakFreeze) {
      defender.status.frozenTurns = 0;
      this.pushEvent({
        actorSide: attacker.side,
        targetSide: defender.side,
        type: 'status',
        frozenTurns: 0,
        floatingText: '碎冰惊醒!',
        floatingColor: '#81d4fa',
        logText: `❄️ 【${defender.name}】身上的冰晶碎裂苏醒！`,
      });
    }

    // Queue the wall after the hit so both use the same contact frame.
    if (wallActive) {
      this.pushEvent({
        actorSide: defender.side,
        targetSide: defender.side,
        type: 'skill_banner',
        skillId: mudWall.id,
        skillName: mudWall.name,
        vfx: 'earth',
        floatingText: '土流壁 减伤',
        floatingColor: '#d4a359',
        logText: `🧱 【${defender.name}】用【土流壁】抵消了 ${rawDmg - finalDmg} 点伤害！`,
      });
      if (reflected > 0) {
        attacker.hp -= reflected;
        this.pushEvent({
          actorSide: defender.side,
          targetSide: attacker.side,
          type: 'damage',
          skillId: mudWall.id,
          value: reflected,
          floatingText: `反震 -${reflected}`,
          floatingColor: '#ff6e6e',
          logText: `🧱 【土流壁】对【${attacker.name}】造成 ${reflected} 点反震伤害！`,
        });
      }
    }

    // 3) Creation Rebirth (春哥复活) if lethal!
    if (defender.hp <= 0) {
      const rebirth = defDamagedSkills.find((s) => s.id === 'creation_rebirth');
      const cost = (rebirth?.chakraCost ?? 60) * (defender.status.doubleChakraTurns > 0 ? 2 : 1);
      if (
        rebirth &&
        !defender.status.creationUsed &&
        defender.status.fiveSealTurns <= 0 &&
        (defender.infiniteChakra || defender.chakra >= cost)
      ) {
        defender.status.creationUsed = true;
        if (!defender.infiniteChakra) defender.chakra -= cost;
        const healAmt = Math.round(defender.maxHp * 0.42);
        defender.hp = healAmt;
        this.pushEvent({
          actorSide: defender.side,
          targetSide: defender.side,
          // Publish the restored HP even if a later hit is already queued.
          type: 'heal',
          skillId: rebirth.id,
          skillName: rebirth.name,
          vfx: 'heal',
          value: healAmt,
          floatingText: `创造再生! +${healAmt}`,
          floatingColor: '#69f0ae',
          logText: `🌸 百豪解印！【${defender.name}】发动【创造再生】浴火重生，瞬间恢复 ${healAmt} 生命！`,
        });
      }
    }

    if (this.checkDeathAndRelay()) return finalDmg;

    // 4) Post-hit defender counter/recovery skills: Windstorm Array, Balsam, Eight Gates, Pre-Healing
    const windstorm = defDamagedSkills.find((s) => s.id === 'windstorm_array');
    if (!options?.noReflect && windstorm && canCastSkill(defender, windstorm)) {
      spendSkillCost(defender, windstorm);
      const rebound = Math.round(finalDmg * 0.75 + defender.minAtk * 0.45);
      this.pushEvent({
        actorSide: defender.side,
        targetSide: defender.side,
        type: 'skill_banner',
        skillId: windstorm.id,
        skillName: windstorm.name,
        floatingText: windstorm.name,
        floatingColor: '#ffd486',
        logText: `🌪️ 【${defender.name}】发动【${windstorm.name}】反击！`,
      });
      // Direct reflection cannot trigger a second round of defensive skills.
      attacker.hp -= rebound;
      this.pushEvent({
        actorSide: defender.side,
        targetSide: attacker.side,
        type: 'damage',
        skillId: windstorm.id,
        vfx: 'wind',
        value: rebound,
        floatingText: `反伤 -${rebound}`,
        floatingColor: '#ffb853',
        logText: `🌪️ 【${windstorm.name}】对【${attacker.name}】造成 ${rebound} 点反伤！`,
      });
      if (this.checkDeathAndRelay()) return finalDmg;
    }

    const balsam = defDamagedSkills.find((s) => s.id === 'balsam');
    if (!options?.noReflect && balsam && canCastSkill(defender, balsam)) {
      spendSkillCost(defender, balsam);
      const res = rollAttackDamage(defender, attacker, balsam.damageMult ?? 0.95, {
        isFiveElement: true,
        isFire: true,
      });
      this.pushEvent({
        actorSide: defender.side,
        targetSide: defender.side,
        type: 'skill_banner',
        skillId: balsam.id,
        skillName: balsam.name,
        floatingText: '凤仙火反击',
        floatingColor: '#ff7043',
        logText: `🔥 【${defender.name}】发动【${balsam.name}】反击！`,
      });
      // Direct counter damage must not trigger another round of reactions.
      if (res.hit) attacker.hp -= res.dmg;
      this.pushEvent({
        actorSide: defender.side,
        targetSide: attacker.side,
        type: res.hit ? 'damage' : 'dodge',
        vfx: 'fire',
        value: res.hit ? res.dmg : undefined,
        isCrit: res.isCrit,
        isBlocked: res.isBlocked,
        floatingText: res.hit ? `${res.isCrit ? '暴击! ' : res.isBlocked ? '格挡 ' : ''}-${res.dmg}` : '闪避 MISS!',
        floatingColor: res.hit ? '#ff7043' : '#80cbc4',
        logText: res.hit
          ? `🔥 【${balsam.name}】灼烧【${attacker.name}】${res.dmg} 点生命！`
          : `💨 【${attacker.name}】闪避了【${balsam.name}】的反击！`,
      });
      if (res.hit && this.checkDeathAndRelay()) return finalDmg;
    }

    const eightGates = defDamagedSkills.find((s) => s.id === 'eight_gates');
    if (eightGates && defender.status.eightGates < 8 && canCastSkill(defender, eightGates)) {
      spendSkillCost(defender, eightGates);
      defender.status.eightGates += 1;
      const gateNames = ['开门', '休门', '生门', '伤门', '杜门', '景门', '惊门', '死门'];
      const gName = gateNames[defender.status.eightGates - 1];
      this.pushEvent({
        actorSide: defender.side,
        targetSide: defender.side,
        type: 'skill_banner',
        skillId: eightGates.id,
        eightGates: defender.status.eightGates,
        skillName: `八门遁甲·${gName}`,
        vfx: 'taijutsu',
        floatingText: `八门·${gName}开启!`,
        floatingColor: '#ff8a65',
        logText: `💢 【${defender.name}】冲破【八门遁甲·第${defender.status.eightGates}门(${gName})】，攻速与攻击暴涨！`,
      });
    }

    const preHeal = defDamagedSkills.find((s) => s.id === 'pre_healing');
    if (preHeal && defender.hp < defender.maxHp * 0.82 && canCastSkill(defender, preHeal)) {
      spendSkillCost(defender, preHeal);
      const healAmt = restoreHp(defender, defender.maxHp * 0.22);
      Object.assign(defender.status, preHealCleanse);
      this.pushEvent({
        actorSide: defender.side,
        targetSide: defender.side,
        type: 'heal',
        ...preHealCleanse,
        skillId: preHeal.id,
        skillName: preHeal.name,
        vfx: 'heal',
        value: healAmt,
        floatingText: `阴愈净化 +${healAmt}`,
        floatingColor: '#69f0ae',
        logText: `💚 【${defender.name}】发动【阴愈伤灭】回复 ${healAmt} 生命并净化醉酒、剧毒、泥沼、麻痹、致盲和奈落！`,
      });
    }

    return finalDmg;
  }

  private runBattleStartSkills() {
    this.startedPair = true;
    const order = this.left.speed >= this.right.speed ? [this.left, this.right] : [this.right, this.left];

    for (const actor of order) {
      if (this.finished) break;
      const foe = actor.side === 'left' ? this.right : this.left;
      const startSkills = actor.skills
        .map((id) => SKILL_MAP[id])
        .filter((s): s is SkillDef => Boolean(s && s.trigger === 'battle_start'));

      for (const sk of startSkills) {
        if (!canCastSkill(actor, sk)) continue;
        spendSkillCost(actor, sk);

        if (sk.id === 'sunset') {
          actor.status.sunset = true;
          this.pushEvent({
            actorSide: actor.side,
            targetSide: actor.side,
            type: 'skill_banner',
            openingStatus: { sunset: actor.status.sunset },
            skillId: sk.id,
            skillName: sk.name,
            vfx: 'fire',
            floatingText: '残阳结界!',
            floatingColor: '#ff7043',
            logText: `🌅 【${actor.name}】开场发动【日落】，五行忍术获得双倍暴烈伤害加持！`,
          });
        } else if (sk.id === 'liquor') {
          foe.status.drunkTurns = 4;
          this.pushEvent({
            actorSide: actor.side,
            targetSide: foe.side,
            type: 'skill_banner',
            drunkTurns: foe.status.drunkTurns,
            skillId: sk.id,
            skillName: sk.name,
            vfx: 'water',
            floatingText: '醉酒! 火伤加深',
            floatingColor: '#4fc3f7',
            logText: `🍶 【${actor.name}】开场泼洒【酒】，【${foe.name}】陷入醉酒状态！`,
          });
        } else if (sk.id === 'mist_hide') {
          actor.status.mistTurns = 5;
          this.pushEvent({
            actorSide: actor.side,
            targetSide: actor.side,
            type: 'skill_banner',
            openingStatus: { mistTurns: actor.status.mistTurns },
            skillId: sk.id,
            skillName: sk.name,
            vfx: 'water',
            floatingText: '浓雾隐身 +闪避',
            floatingColor: '#80deea',
            logText: `🌫️ 【${actor.name}】开场布下【雾隐之术】，闪避率大幅提升！`,
          });
        } else if (sk.id === 'cursed_seal') {
          actor.status.cursedSeal = true;
          this.pushEvent({
            actorSide: actor.side,
            targetSide: actor.side,
            type: 'skill_banner',
            openingStatus: { cursedSeal: actor.status.cursedSeal },
            skillId: sk.id,
            skillName: sk.name,
            vfx: 'seal',
            floatingText: '天之咒印觉醒!',
            floatingColor: '#ce93d8',
            logText: `🔯 【${actor.name}】激活【天之咒印】，体力越低攻击力越狂暴！`,
          });
        } else if (sk.id === 'flying_thunder_god') {
          const cut = Math.min(Math.round(actor.maxAtk * 3.5), Math.round(foe.hp * 0.2));
          const beforeAtb = actor.atb;
          actor.atb = Math.min(100, actor.atb + 25);
          const gain = Number((actor.atb - beforeAtb).toFixed(2));
          this.pushEvent({
            actorSide: actor.side,
            targetSide: actor.side,
            type: 'skill_banner',
            skillId: sk.id,
            skillName: sk.name,
            floatingText: gain > 0 ? `飞雷神 行动条 +${gain}` : '飞雷神 行动条已满',
            floatingColor: '#ffd54f',
            logText: `【${actor.name}】开场发动【飞雷神之术】，行动条达到 ${Number(actor.atb.toFixed(2))} 点。`,
          });
          const beforeHp = foe.hp;
          foe.hp = Math.max(1, beforeHp - cut);
          const loss = beforeHp - foe.hp;
          this.pushEvent({
            actorSide: actor.side,
            targetSide: foe.side,
            type: loss ? 'damage' : 'status',
            skillId: sk.id,
            vfx: 'flashStrike',
            value: loss,
            floatingText: loss ? `飞雷神闪击 -${loss}!` : '飞雷神 · 生命未减少',
            floatingColor: '#ffd54f',
            logText: `【飞雷神之术】闪击【${foe.name}】，${loss ? `造成 ${loss} 点伤害` : '生命未减少'}。`,
          });
        }
      }
    }
  }

  private executeTurn(actor: BattleFighter, defender: BattleFighter) {
    this.turnCount++;
    if (this.turnCount > 140) {
      // Tie-breaker after 140 turns
      this.finished = true;
      this.winner = this.left.hp / this.left.maxHp >= this.right.hp / this.right.maxHp ? 'left' : 'right';
      return;
    }

    let triggeredQuickstep = false;
    const finishAction = () => {
      this.decrementEndTurnBuffs(actor);
      if (triggeredQuickstep) {
        const before = actor.atb;
        actor.atb = Math.min(100, before + 85);
        const gain = Math.max(0, Number((actor.atb - before).toFixed(2)));
        this.pushEvent({
          actorSide: actor.side,
          targetSide: actor.side,
          type: 'status',
          skillId: 'quickstep',
          floatingText: gain ? `瞬步 行动条 +${gain}` : '瞬步 行动条已满',
          floatingColor: '#80ebd8',
          logText: gain ? `【${actor.name}】瞬步结算，行动条增加 ${gain} 点。` : `【${actor.name}】瞬步结算，行动条已满。`,
        });
      }
    };
    // A relay invalidates this turn's fighter references. Finish the surviving
    // actor's action once, but never send more attacks to a retired target.
    const pairEnded = () => {
      if (this.finished) return true;
      if (this.startedPair) return false;
      if (actor.hp > 0) finishAction();
      return true;
    };

    // Tick down cooldowns
    Object.keys(actor.cooldowns).forEach((k) => {
      if (actor.cooldowns[k] > 0) actor.cooldowns[k]--;
    });

    // Ongoing DoTs (Poison, Death Mirage)
    if (actor.status.poisonTurns > 0) {
      actor.status.poisonTurns--;
      const pDmg = Math.max(1, Math.round(actor.maxHp * 0.06));
      actor.hp -= pDmg;
      this.pushEvent({
        actorSide: defender.side,
        targetSide: actor.side,
        type: 'damage',
        vfx: 'illusion',
        value: pDmg,
        floatingText: `剧毒 -${pDmg}`,
        floatingColor: '#ab47bc',
        logText: `☠️ 【${actor.name}】傀儡剧毒发作，损失 ${pDmg} 生命！`,
      });
      if (this.checkDeathAndRelay()) return;
    }

    if (actor.status.mirageTurns > 0) {
      actor.status.mirageTurns--;
      const mDmg = Math.max(1, Math.round(actor.maxHp * 0.07));
      const drain = drainChakra(actor, actor.maxChakra * 0.12);
      actor.hp -= mDmg;
      this.pushEvent({
        actorSide: defender.side,
        targetSide: actor.side,
        type: 'chakra',
        vfx: 'illusion',
        value: drain.loss,
        mirageTurns: actor.status.mirageTurns,
        floatingText: `奈落 -${mDmg}HP · ${drain.popup}`,
        floatingColor: '#ec407a',
        logText: `👁️ 【${actor.name}】深陷奈落幻觉，流失 ${mDmg} 点生命，${drain.log}！`,
      });
      if (this.checkDeathAndRelay()) return;
    }

    // 1. Enemy's `before_enemy_turn` skills (Giant Waterfall, Mud River, Static Field)
    const enemyInterrupts = defender.skills
      .map((id) => SKILL_MAP[id])
      .filter((s): s is SkillDef => Boolean(s && s.trigger === 'before_enemy_turn'));

    for (const intr of enemyInterrupts) {
      if (!canCastSkill(defender, intr)) continue;
      spendSkillCost(defender, intr);

      if (intr.id === 'static_field') {
        const before = actor.hp;
        actor.hp = Math.max(1, before - Math.max(1, Math.round(before * 0.12)));
        const shock = before - actor.hp;
        this.pushEvent({
          actorSide: defender.side,
          targetSide: actor.side,
          type: shock > 0 ? 'damage' : 'skill_banner',
          skillId: intr.id,
          skillName: intr.name,
          vfx: 'thunder',
          value: shock,
          floatingText: shock ? `静电结界 -${shock}` : '静电结界 · 生命未减少',
          floatingColor: '#40c4ff',
          logText: `⚡ 【${defender.name}】触发【静电结界】，【${actor.name}】${shock ? `损失 ${shock} 点生命` : '仅剩 1 点生命，未再扣血'}！`,
        });
      } else if (intr.id === 'mud_river') {
        actor.status.mudTurns = Math.max(actor.status.mudTurns, 2);
        this.pushEvent({
          actorSide: defender.side,
          targetSide: actor.side,
          type: 'skill_banner',
          skillId: intr.id,
          skillName: intr.name,
          vfx: 'earth',
          mudTurns: actor.status.mudTurns,
          floatingText: '土流大河 减速!',
          floatingColor: '#d4a359',
          logText: `🌊 【${defender.name}】发动【土流大河】，令【${actor.name}】深陷泥沼速度骤降！`,
        });
      } else if (intr.id === 'giant_waterfall') {
        const res = rollAttackDamage(defender, actor, intr.damageMult ?? 1.35, { isFiveElement: true });
        this.pushEvent({
          actorSide: defender.side,
          targetSide: actor.side,
          type: 'skill_banner',
          skillId: intr.id,
          skillName: intr.name,
          floatingText: '大瀑布之术',
          floatingColor: '#29b6f6',
          logText: `🌊 【${defender.name}】向【${actor.name}】施放【大瀑布之术】！`,
        });
        if (!res.hit) {
          this.pushEvent({
            actorSide: defender.side,
            targetSide: actor.side,
            type: 'dodge',
            vfx: 'water',
            floatingText: '闪避 MISS!',
            floatingColor: '#80cbc4',
            logText: `💨 【${actor.name}】闪避了【大瀑布之术】！`,
          });
        } else {
          this.applyDamageWithReactions(defender, actor, res.dmg, intr.name, 'water', {
            isCrit: res.isCrit,
            isBlocked: res.isBlocked,
            // Complete defenses cancel the stun. Partial mitigation still allows it.
            onConnect: () => {
              actor.status.stunTurns = Math.max(actor.status.stunTurns, 1);
              return undefined;
            },
          });
          if (pairEnded()) return;
        }
      }
    }

    // Check Freeze or Stun
    if (actor.status.frozenTurns > 0) {
      actor.status.frozenTurns--;
      this.pushEvent({
        actorSide: actor.side,
        targetSide: actor.side,
        type: 'status',
        vfx: 'ice',
        floatingText: '冰封冻结中...',
        floatingColor: '#80d8ff',
        logText: `❄️ 【${actor.name}】被结晶寒冰冻结，无法行动！`,
      });
      this.decrementEndTurnBuffs(actor);
      return;
    }

    if (actor.status.stunTurns > 0) {
      actor.status.stunTurns--;
      this.pushEvent({
        actorSide: actor.side,
        targetSide: actor.side,
        type: 'status',
        floatingText: '眩晕跳过!',
        floatingColor: '#ffd54f',
        logText: `💫 【${actor.name}】处于眩晕/魅惑状态，跳过了本回合！`,
      });
      this.decrementEndTurnBuffs(actor);
      return;
    }

    // 2. Self `before_turn` skills (Bloodboil, Detonating Clay, Quickstep, Safety Net, Tailed Beast Heart)
    const beforeSkills = actor.skills
      .map((id) => SKILL_MAP[id])
      .filter((s): s is SkillDef => Boolean(s && s.trigger === 'before_turn'));

    for (const sk of beforeSkills) {
      if (this.finished) return;
      if (!canCastSkill(actor, sk)) continue;
      spendSkillCost(actor, sk);

      if (sk.id === 'tailed_beast_heart') {
        Object.assign(actor.status, heartCleanse);
        const h = restoreHp(actor, actor.maxHp * 0.08);
        actor.chakra = Math.min(actor.maxChakra, actor.chakra + Math.round(actor.maxChakra * 0.08));
        this.pushEvent({
          actorSide: actor.side,
          targetSide: actor.side,
          type: 'heal',
          skillId: sk.id,
          skillName: sk.name,
          vfx: 'seal',
          value: h,
          ...heartCleanse,
          floatingText: h ? `尾兽之心 +${h}` : '尾兽之心 · 生命已满',
          floatingColor: '#ffb74d',
          logText: `🦊 【${actor.name}】激发【尾兽之心】，驱散异常并补充查克拉，${h ? `恢复 ${h} 点生命` : '生命已满'}！`,
        });
      } else if (sk.id === 'bloodboil') {
        actor.status.bloodboilTurns = 3;
        const before = actor.hp;
        actor.hp = Math.max(1, before - Math.round(before * 0.04));
        const cost = before - actor.hp;
        this.pushEvent({
          actorSide: actor.side,
          targetSide: actor.side,
          type: 'skill_banner',
          skillId: sk.id,
          skillName: sk.name,
          vfx: 'steam',
          bloodboilTurns: actor.status.bloodboilTurns,
          floatingText: cost ? `热血 -${cost}HP · 触发+18%` : '热血沸腾! 触发+18%',
          floatingColor: '#ff7043',
          logText: `🔥 【${actor.name}】开启【热血】${cost ? `，消耗 ${cost} 点生命` : ''}，技能触发率提高18个百分点，攻击提高25%！`,
        });
      } else if (sk.id === 'safety_net') {
        defender.status.netTurns = 2;
        this.pushEvent({
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'skill_banner',
          skillId: sk.id,
          skillName: sk.name,
          vfx: 'net',
          netTurns: defender.status.netTurns,
          floatingText: '天罗地网 -40%闪避',
          floatingColor: '#bcaaa4',
          logText: `🕸️ 【${actor.name}】撒出【天罗地网】，【${defender.name}】闪避率大幅下降！`,
        });
      } else if (sk.id === 'quickstep') {
        triggeredQuickstep = true;
        this.pushEvent({
          actorSide: actor.side,
          targetSide: actor.side,
          type: 'skill_banner',
          skillId: sk.id,
          skillName: sk.name,
          vfx: 'wind',
          floatingText: '瞬步蓄势',
          floatingColor: '#4db6ac',
          logText: `💨 【${actor.name}】踏出【瞬步】，本次行动结束时加快行动条！`,
        });
      } else if (sk.id === 'detonating_clay') {
        const res = rollAttackDamage(actor, defender, sk.damageMult ?? 1.65, { isFiveElement: true });
        this.pushEvent({
          actorSide: actor.side,
          targetSide: actor.side,
          type: 'skill_banner',
          skillId: sk.id,
          skillName: sk.name,
          floatingText: '引爆粘土·喝!',
          floatingColor: '#ffb300',
          logText: `💥 【${actor.name}】行动前投出【引爆粘土】飞鸟轰炸！`,
        });
        if (res.hit) {
          this.applyDamageWithReactions(actor, defender, res.dmg, sk.name, 'bomb', {
            isCrit: res.isCrit,
            isBlocked: res.isBlocked,
            doesNotBreakFreeze: true,
          });
          if (pairEnded()) return;
        } else {
          this.pushEvent({
            actorSide: actor.side,
            targetSide: defender.side,
            type: 'dodge',
            vfx: 'bomb',
            floatingText: '闪避 MISS!',
            floatingColor: '#80cbc4',
            logText: `💨 【${defender.name}】闪避了【${sk.name}】！`,
          });
        }
      }
    }

    // 3. Main Action (`on_turn` active skill OR basic weapon attack)
    const onTurnSkills = actor.skills
      .map((id) => SKILL_MAP[id])
      .filter((s): s is SkillDef => Boolean(s && s.trigger === 'on_turn'));

    let chosenActive: SkillDef | null = null;
    for (const sk of onTurnSkills) {
      if (canCastSkill(actor, sk)) {
        chosenActive = sk;
        break;
      }
    }

    // The accuracy roll precedes substitution and immunity. Only a main hit
    // that dealt damage can trigger the after_attack chain.
    let attackLanded = false;

    if (chosenActive) {
      spendSkillCost(actor, chosenActive);
      const vfx = chosenActive.id === 'crystal_blade' ? 'ice'
        : chosenActive.id === 'reaper_death_seal' ? 'soulBind'
        : chosenActive.id === 'five_elements_seal' ? 'sealPalm'
        : chosenActive.id === 'bomb' ? 'thrownBomb'
        : chosenActive.id === 'chidori' ? 'boltThrust'
        : chosenActive.id === 'assassinate' ? 'ambush'
        : chosenActive.id === 'chakra_blade' ? 'scalpel'
        : schoolToVfx(chosenActive.school);

      this.pushEvent({
        actorSide: actor.side,
        targetSide: defender.side,
        type: 'skill_banner',
        skillId: chosenActive.id,
        skillName: chosenActive.name,
        // Damage, dodge or defense owns the effect. A cast only announces the skill.
        floatingText: chosenActive.name,
        floatingColor: '#ffe082',
        logText: `✨ 【${actor.name}】结印释放【${chosenActive.name}】！`,
      });

      if (chosenActive.id === 'sexy_jutsu') {
        defender.status.stunTurns = 1;
        defender.status.weakDefTurns = 2;
        this.pushEvent({
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'status',
          vfx: 'illusion',
          floatingText: '色诱魅惑! 定身',
          floatingColor: '#f48fb1',
          logText: `💖 【${defender.name}】中了【色诱术】鼻血狂喷，定身1回合并破防！`,
        });
      } else {
        const isFive = ['fire', 'water', 'earth', 'thunder', 'wind'].includes(chosenActive.school);
        const res = rollAttackDamage(actor, defender, chosenActive.damageMult ?? 1.6, {
          ignoreDef: chosenActive.id === 'bomb',
          ignoreBlock: chosenActive.id === 'rasengan',
          isFiveElement: isFive,
          isFire: chosenActive.school === 'fire',
        });

        if (!res.hit) {
          this.pushEvent({
            actorSide: actor.side,
            targetSide: defender.side,
            type: 'dodge',
            vfx,
            floatingText: '闪避 MISS!',
            floatingColor: '#80cbc4',
            logText: `💨 【${defender.name}】身形一晃，完美闪避了【${chosenActive.name}】！`,
          });
        } else {
          const dealt = this.applyDamageWithReactions(actor, defender, res.dmg, chosenActive.name, vfx, {
            isCrit: res.isCrit,
            isBlocked: res.isBlocked,
            noReflect: chosenActive.id === 'fireball', // Fireball ignores counter/rebound!
            doesNotBreakFreeze: chosenActive.id === 'bomb' || chosenActive.id === 'crystal_blade',
          });
          if (pairEnded()) return;

          attackLanded = dealt > 0;

          // Additional on-hit skill effects
          if (chosenActive.id === 'crystal_blade' && dealt > 0) {
            defender.status.frozenTurns = 2;
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'status',
              frozenTurns: defender.status.frozenTurns,
              floatingText: '结晶冰封 2回合!',
              floatingColor: '#80d8ff',
              logText: `🧊 【${defender.name}】被【结晶之刃】彻底冻结！`,
            });
          } else if (chosenActive.id === 'chidori' && dealt > 0) {
            defender.status.paralyzeTurns = 2;
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'status',
              skillId: chosenActive.id,
              paralyzeTurns: defender.status.paralyzeTurns,
              floatingText: `麻痹 ${defender.status.paralyzeTurns}回合`,
              floatingColor: '#8efaff',
              logText: `【${defender.name}】受到千鸟麻痹，速度与闪避降低 ${defender.status.paralyzeTurns} 回合。`,
            });
          } else if (chosenActive.id === 'lotus') {
            actor.status.weakDefTurns = 2;
            this.pushEvent({
              actorSide: actor.side,
              targetSide: actor.side,
              type: 'status',
              skillId: chosenActive.id,
              weakDefTurns: actor.status.weakDefTurns,
              floatingText: '莲华 · 自身防御降低20%',
              floatingColor: '#ffbc82',
              logText: `【${actor.name}】施展莲华后自身防御降低20%，持续至下次行动结束。`,
            });
          } else if (chosenActive.id === 'great_strength' && dealt > 0) {
            const before = defender.atb;
            defender.atb = Math.max(0, before - 25);
            const loss = Number((before - defender.atb).toFixed(2));
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'status',
              skillId: chosenActive.id,
              floatingText: loss ? `行动条 -${loss}` : '行动条已空',
              floatingColor: '#ffcf80',
              logText: `【怪力】击退【${defender.name}】，行动条减少 ${loss} 点。`,
            });
          } else if (chosenActive.id === 'assassinate' && dealt > 0) {
            const vamp = restoreHp(actor, dealt * 0.45);
            const noDrain = actor.hp === actor.maxHp ? '生命已满' : '未吸取生命';
            this.pushEvent({
              actorSide: actor.side,
              targetSide: actor.side,
              type: 'heal',
              vfx: 'heal',
              value: vamp,
              floatingText: vamp ? `暗杀吸血 +${vamp}` : `暗杀术 · ${noDrain}`,
              floatingColor: '#69f0ae',
              logText: `🩸 【${actor.name}】发动【暗杀术】，${vamp ? `汲取了 ${vamp} 点生命` : noDrain}！`,
            });
          } else if (chosenActive.id === 'eight_trigrams' && dealt > 0) {
            const drain = drainChakra(defender, defender.maxChakra * 0.18);
            defender.status.doubleChakraTurns = 2;
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'chakra',
              value: drain.loss,
              doubleChakraTurns: defender.status.doubleChakraTurns,
              floatingText: `封穴 ${drain.popup}`,
              floatingColor: '#64b5f6',
              logText: `☯️ 【八卦六十四掌】封锁【${defender.name}】的穴道，${drain.log}，技能消耗翻倍！`,
            });
          } else if (chosenActive.id === 'chakra_blade' && dealt > 0) {
            const drain = drainChakra(defender, defender.chakra * 0.2);
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'chakra',
              value: drain.loss,
              floatingText: `手术刀 ${drain.popup}`,
              floatingColor: '#4dd0e1',
              logText: `🔪 【查克拉手术刀】命中【${defender.name}】，${drain.log}！`,
            });
          } else if (chosenActive.id === 'five_elements_seal' && dealt > 0) {
            defender.status.fiveSealTurns = 2;
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'status',
              fiveSealTurns: defender.status.fiveSealTurns,
              floatingText: `禁防反 ${defender.status.fiveSealTurns}回合`,
              floatingColor: '#ffb74d',
              logText: `🖐️ 【${defender.name}】中了【五行封印】，替身术/土流壁/风沙阵全部失效！`,
            });
          } else if (chosenActive.id === 'reaper_death_seal' && dealt > 0) {
            defender.status.reaperSealTurns = 2;
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'status',
              reaperSealTurns: defender.status.reaperSealTurns,
              floatingText: `禁主动技 ${defender.status.reaperSealTurns}回合`,
              floatingColor: '#ce93d8',
              logText: `👻 死神降临！【${defender.name}】灵魂被【尸鬼封尽】束缚，2回合无法释放主动忍术！`,
            });
          }
        }
      }
    } else {
      // Normal Attack (Note: if enemy is frozen and player carries Bomb/Poison build, still attacks normally when no skill procs)
      const res = rollAttackDamage(actor, defender, 1.0);
      if (!res.hit) {
        this.pushEvent({
          actorSide: actor.side,
          targetSide: defender.side,
          type: 'dodge',
          vfx: 'slash',
          floatingText: '闪避 MISS!',
          floatingColor: '#80cbc4',
          logText: `💨 【${defender.name}】敏捷地闪开了【${actor.name}】的体术斩击！`,
        });
      } else {
        const dealt = this.applyDamageWithReactions(actor, defender, res.dmg, '普通斩击', 'slash', {
          isCrit: res.isCrit,
          isBlocked: res.isBlocked,
        });
        if (pairEnded()) return;
        attackLanded = dealt > 0;
      }
    }

    // 5. `after_attack` Follow-up Combo Skills (Earth Prison, Thunderfall, Gale Palm, Puppet, Death Mirage, Darkness)
    if (attackLanded && !this.finished) {
      const afterSkills = actor.skills
        .map((id) => SKILL_MAP[id])
        .filter((s): s is SkillDef => Boolean(s && s.trigger === 'after_attack'));

      for (const sk of afterSkills) {
        if (this.finished) return;
        if (!canCastSkill(actor, sk)) continue;
        spendSkillCost(actor, sk);

        if (sk.id === 'death_mirage') {
          defender.status.mirageTurns = 3;
          this.pushEvent({
            actorSide: actor.side,
            targetSide: defender.side,
            type: 'skill_banner',
            skillId: sk.id,
            skillName: sk.name,
            vfx: 'illusion',
            mirageTurns: defender.status.mirageTurns,
            floatingText: '奈落见术! 烧血烧蓝',
            floatingColor: '#f06292',
            logText: `👁️ 【${actor.name}】追击发动【奈落见术】，【${defender.name}】生命与查克拉持续崩解！`,
          });
        } else if (sk.id === 'darkness_genjutsu') {
          defender.status.blindTurns = 2;
          this.pushEvent({
            actorSide: actor.side,
            targetSide: defender.side,
            type: 'skill_banner',
            skillId: sk.id,
            skillName: sk.name,
            vfx: 'illusion',
            blindTurns: defender.status.blindTurns,
            floatingText: '黑暗行! 致盲',
            floatingColor: '#9575cd',
            logText: `🌑 【${actor.name}】追击发动【黑暗行之术】，剥夺对手视野！`,
          });
        } else {
          const res = rollAttackDamage(actor, defender, sk.damageMult ?? 0.9, { isFiveElement: true });
          const vfx = sk.id === 'puppet' ? 'poisonDart'
            : sk.id === 'thunderfall' ? 'thunderfall' : schoolToVfx(sk.school);
          this.pushEvent({
            actorSide: actor.side,
            targetSide: actor.side,
            type: 'skill_banner',
            skillId: sk.id,
            skillName: sk.name,
            floatingText: `${sk.name}追击`,
            floatingColor: '#81c784',
            logText: `➕ 【${actor.name}】发动【${sk.name}】追击！`,
          });
          if (!res.hit) {
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'dodge',
              vfx,
              floatingText: '闪避 MISS!',
              floatingColor: '#80cbc4',
              logText: `💨 【${defender.name}】闪避了【${sk.name}】的追击！`,
            });
            continue;
          }

          // Preserve the roll order relative to defense activation.
          const paralyze = sk.id === 'thunderfall' && Math.random() < 0.5;
          this.applyDamageWithReactions(actor, defender, res.dmg, sk.name, vfx, {
            isCrit: res.isCrit,
            isBlocked: res.isBlocked,
            doesNotBreakFreeze: sk.id === 'puppet',
            paralyze,
            onConnect: () => {
              if (sk.id === 'earth_prison') {
                const steal = Math.min(defender.chakra, Math.round(defender.maxChakra * 0.12));
                // Immunity and the caster's capacity independently limit the two amounts.
                const before = actor.chakra;
                if (!defender.infiniteChakra) defender.chakra -= steal;
                actor.chakra = Math.min(actor.maxChakra, actor.chakra + steal);
                return { loss: defender.infiniteChakra ? 0 : steal, gain: actor.chakra - before };
              } else if (sk.id === 'puppet') {
                defender.status.poisonTurns = 3;
              } else if (sk.id === 'gale_palm') {
                actor.atb = Math.min(100, actor.atb + 15);
              }
            },
          });
          if (pairEnded()) return;
        }
      }
    }

    // 6. Pet Aid Skill Proc!
    if (!this.finished && actor.petId) {
      const pet = PET_MAP[actor.petId];
      if (pet && Math.random() * 100 <= pet.aidTriggerChance) {
        if (pet.aidEffect === 'heal' || pet.aidEffect === 'shield' || pet.aidEffect === 'dispell') {
          const h = restoreHp(actor, actor.maxHp * (pet.aidEffect === 'shield' ? 0.15 : 0.09));
          if (pet.aidEffect === 'dispell') {
            actor.status.poisonTurns = 0;
            actor.status.drunkTurns = 0;
          }
          this.pushEvent({
            actorSide: actor.side,
            targetSide: actor.side,
            type: 'heal',
            vfx: 'pet',
            value: h,
            floatingText: `${pet.emoji}${pet.aidSkillName}${h ? ` +${h}` : ' · 生命已满'}`,
            floatingColor: '#a5d6a7',
            logText: `${pet.emoji} 灵宠【${pet.name}】发动【${pet.aidSkillName}】，${h ? `为主人恢复 ${h} 点生命` : '主人生命已满'}！`,
          });
        } else {
          const mult = pet.rarity === 'orange' ? 1.3 : 0.9;
          const pDmg = Math.max(1, Math.round(actor.minAtk * mult));
          defender.hp -= pDmg;
          const drain = pet.aidEffect === 'chakra_burn' || pet.aidEffect === 'fire_breath'
            ? drainChakra(defender, defender.maxChakra * 0.1) : null;
          this.pushEvent({
            actorSide: actor.side,
            targetSide: defender.side,
            type: 'damage',
            vfx: 'pet',
            value: pDmg,
            floatingText: `${pet.emoji}${pet.aidSkillName} -${pDmg}!`,
            floatingColor: '#ffcc80',
            logText: `${pet.emoji} 灵宠【${pet.name}】扑击释放【${pet.aidSkillName}】，轰出 ${pDmg} 点伤害！`,
          });
          if (drain) {
            this.pushEvent({
              actorSide: actor.side,
              targetSide: defender.side,
              type: 'chakra',
              value: drain.loss,
              floatingText: drain.popup,
              floatingColor: '#64b5f6',
              logText: `【${pet.aidSkillName}】命中【${defender.name}】，${drain.log}！`,
            });
          }
          if (this.checkDeathAndRelay() && pairEnded()) return;
        }
      }
    }

    finishAction();
  }

  private decrementEndTurnBuffs(actor: BattleFighter) {
    if (actor.status.drunkTurns > 0) actor.status.drunkTurns--;
    if (actor.status.mistTurns > 0) actor.status.mistTurns--;
    if (actor.status.bloodboilTurns > 0) actor.status.bloodboilTurns--;
    if (actor.status.mudTurns > 0) actor.status.mudTurns--;
    if (actor.status.paralyzeTurns > 0) actor.status.paralyzeTurns--;
    if (actor.status.blindTurns > 0) actor.status.blindTurns--;
    if (actor.status.netTurns > 0) actor.status.netTurns--;
    if (actor.status.invincibleTurns > 0) actor.status.invincibleTurns--;
    if (actor.status.fiveSealTurns > 0) actor.status.fiveSealTurns--;
    if (actor.status.reaperSealTurns > 0) actor.status.reaperSealTurns--;
    if (actor.status.doubleChakraTurns > 0) actor.status.doubleChakraTurns--;
    if (actor.status.weakDefTurns > 0) actor.status.weakDefTurns--;
  }

  // Advance ATB until next meaningful action or tick increment
  stepTick(onActionStart?: (leftAtb: number, rightAtb: number) => void): BattleEvent[] {
    if (this.finished) return [];
    const startLen = this.events.length;
    this.tick++;

    if (!this.startedPair) {
      this.runBattleStartSkills();
      return this.events.slice(startLen);
    }

    const calcEffSpeed = (f: BattleFighter) => {
      let s = f.speed * (1 + f.status.eightGates * 0.08);
      // Both effects share one speed penalty. Only paralysis affects dodge.
      if (f.status.paralyzeTurns > 0 || f.status.mudTurns > 0) s *= 0.72;
      return Math.max(0.5, s);
    };

    this.left.atb += calcEffSpeed(this.left) * 14;
    this.right.atb += calcEffSpeed(this.right) * 14;

    if (this.left.atb >= 100 || this.right.atb >= 100) {
      const leftActs = this.left.atb >= this.right.atb;
      const actor = leftActs ? this.left : this.right;
      actor.atb -= 100;
      // Capture the turn cost before a reaction or follow-up changes either gauge.
      onActionStart?.(this.left.atb, this.right.atb);
      this.executeTurn(actor, leftActs ? this.right : this.left);
    }

    return this.events.slice(startLen);
  }

  runToCompletion(): 'left' | 'right' {
    let safety = 0;
    while (!this.finished && safety < 2000) {
      this.stepTick();
      safety++;
    }
    if (!this.winner) {
      this.winner = this.left.hp >= this.right.hp ? 'left' : 'right';
      this.finished = true;
    }
    return this.winner;
  }
}
