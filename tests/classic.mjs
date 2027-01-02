import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const load = path => server.ssrLoadModule('/src/' + path + '.ts');
try {
  const { BattleClock, contactFrames, dashOffset, dodgeOffset } = await load('engine/battleClock');
  for (const hz of [30, 60, 90, 120, 144]) {
    for (const speed of [1, 2, 4]) {
      const clock = new BattleClock();
      let ticks = 0;
      for (let i = 0; i < hz * 3; i++) {
        const frames = clock.advance(1000 / hz, speed, false);
        for (let f = 0; f < frames; f++) if (clock.step()) ticks++;
      }
      assert.equal(clock.frame, 180 * speed);
      assert.equal(ticks, Math.floor(3000 * speed / 310));
      assert.equal(clock.advance(1000, speed, true), 0);
      assert.equal(clock.advance(1000, speed, true, true), 1);
    }
  }
  assert.equal(dashOffset(7), 330);
  assert.equal(dashOffset(18), 0);
  const damage = vfx => ({ type: 'damage', vfx });
  const ko = { type: 'ko' };
  assert.deepEqual(contactFrames([damage('slash'), ko]), [7, 7]);
  assert.deepEqual(contactFrames([{ type: 'skill_banner' }, damage('fire'), ko]), [0, 13, 13]);
  assert.deepEqual(contactFrames([damage('taijutsu'), damage('wind'), ko, { type: 'relay' }]),
    [7, 13, 13, 17]);
  assert.deepEqual(contactFrames([damage('fire'), { type: 'skill_banner' }, damage('wind'), ko, { type: 'relay' }]),
    [13, 13, 16, 16, 17]);
  assert.deepEqual(contactFrames([damage('thunder'), { type: 'dodge' }]), [0, 0]);
  // A pet strike follows the owner's hit. Its burn and KO share contact.
  const petHit = damage('pet');
  const burn = { type: 'chakra' };
  const relay = { type: 'relay' };
  assert.deepEqual(contactFrames([damage('slash'), petHit, burn, ko, relay]), [7, 13, 13, 13, 17]);
  assert.deepEqual(contactFrames([damage('fire'), petHit, burn]), [13, 16, 16]);
  assert.deepEqual(contactFrames([damage('slash'), damage('wind'), petHit, ko, relay]), [7, 13, 16, 16, 17]);
  assert.deepEqual(contactFrames([damage('fire'), damage('wind'), petHit, ko, relay]), [13, 16, 16, 16, 17]);
  assert.deepEqual(contactFrames([damage('slash'), { type: 'heal', vfx: 'pet' }]), [7, 7]);
  const { createInitialGameState, migrateClassicSave, saveGameToLocal, loadGameFromLocal } = await load('engine/saveSystem');
  const { openArenaJar } = await load('engine/arenaJar');
  const { canUseMaterials, getSynthesisPreview, consumeSynthesisMaterials, computePlayerStats } = await load('engine/statsAndSynth');
  const { generateEquipment, createOutfitItem, createConsumableItem } = await load('data/itemsAndPets');
  const { OUTFIT_MAP } = await load('data/outfits');
  const world = await load('data/worlds');
  const { LiveBattleSession, buildEnemyFighter } = await load('engine/battleEngine');
  assert.deepEqual([-5, 0, 2, 9].map(dodgeOffset), [0, 66, 66, 0]);
  const random = Math.random;
  try {
    for (const side of ['left', 'right']) {
      for (const [skill, vfx, delay] of [
        [null, 'slash', 7], ['lotus', 'taijutsu', 7], ['chakra_blade', 'scalpel', 7],
        ['five_elements_seal', 'sealPalm', 7], ['great_strength', 'taijutsu', 7], ['reaper_death_seal', 'soulBind', 13],
        ['bomb', 'thrownBomb', 13], ['chidori', 'boltThrust', 7], ['assassinate', 'ambush', 7],
        ['crystal_blade', 'ice', 7], ['fireball', 'fire', 13], ['rasengan', 'wind', 13],
      ]) {
        const fighter = team => ({
          ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
          speed: team === side ? 8 : 1, hp: 100, maxHp: 100, chakra: 100, hit: 0, dodge: 0,
          skills: team === side && skill ? [skill] : [], petId: null,
        });
        const battle = new LiveBattleSession([fighter('left')], [fighter('right')]);
        battle.stepTick(); // opening effects
        const rolls = skill ? [0, 0.999] : [0.999]; // cast, then miss
        Math.random = () => rolls.shift() ?? 0.999;
        const events = battle.stepTick();
        const miss = events.at(-1);
        assert.equal(miss.type, 'dodge');
        assert.equal(miss.vfx, vfx);
        assert.equal(miss.actorSide, side);
        assert.notEqual(miss.targetSide, side);
        assert.equal(contactFrames(events).at(-1), delay);
        assert.deepEqual([battle.left.hp, battle.right.hp], [100, 100]);
        assert.ok(!events.some(e => e.type === 'damage'));
        assert.deepEqual(events.filter(e => e.vfx === vfx).map(e => e.type), ['dodge']);

        // A cast announces the skill. Only the hit creates the attack effect.
        const duel = new LiveBattleSession([fighter('left')], [fighter('right')]);
        duel.stepTick();
        rolls.push(...(skill ? [0, 0] : [0]));
        const hits = duel.stepTick();
        if (skill) assert.ok(hits.some(e => e.type === 'skill_banner' && e.skillId === skill));
        assert.deepEqual(hits.filter(e => e.vfx === vfx).map(e => e.type), ['damage']);
        assert.equal(contactFrames(hits)[hits.findIndex(e => e.type === 'damage')], delay);
      }
    }

    // An existing Prayer shield blocks Waterfall without erasing an earlier stun.
    for (const side of ['left', 'right']) {
      for (const stunned of [false, true]) {
        Math.random = () => 0;
        const make = team => ({
          ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
          hp: 5000, maxHp: 5000, chakra: 100, infiniteChakra: false, petId: null,
          speed: team === side ? 8 : 1, skills: team === side ? [] : ['giant_waterfall'],
        });
        const duel = new LiveBattleSession([make('left')], [make('right')]);
        duel.stepTick();
        duel[side].status.invincibleTurns = 1;
        duel[side].status.stunTurns = Number(stunned);
        const events = duel.stepTick();
        assert.equal(duel[side].hp, 5000);
        assert.equal(duel[side].chakra, 100);
        assert.equal(events.filter(e => e.vfx === 'water').length, 1);
        assert.ok(events.some(e => e.interceptedFrom && e.skillId === 'prayer'));
        assert.equal(events.some(e => e.actorSide === side && e.type === 'damage'), !stunned);
        assert.equal(events.some(e => e.floatingText.includes('眩晕跳过')), stunned);
      }
    }

    // Follow-up casts must not announce damage before hit/defense resolution.
    for (const side of ['left', 'right']) {
      const other = side === 'left' ? 'right' : 'left';
      for (const skill of ['gale_palm', 'earth_prison', 'thunderfall', 'puppet']) {
        for (const hit of [true, false]) {
          const make = team => ({
            ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
            speed: team === side ? 8 : 1, hp: 5000, maxHp: 5000, chakra: 100,
            hit: 0, dodge: 0, skills: team === side ? [skill] : [], petId: null,
          });
          const duel = new LiveBattleSession([make('left')], [make('right')]);
          duel.stepTick();
          // Basic hit, damage, crit, block, follow-up activation, follow-up accuracy.
          const rolls = [0, 0, 0.99, 0.99, 0, hit ? 0 : 0.999];
          Math.random = () => rolls.shift() ?? 0.99;
          const events = duel.stepTick();
          const [basic, cast, result] = events;
          const where = side + ' ' + skill + ' hit=' + hit;
          assert.equal(events.length, 3, where);
          assert.equal(basic.type, 'damage', where);
          assert.equal(cast.skillId, skill, where);
          assert.equal(cast.vfx, undefined, where);
          assert.equal(cast.value, undefined, where);
          assert.doesNotMatch(cast.floatingText, /-\d+/, where);
          assert.equal(result.type, hit ? 'damage' : 'dodge', where);
          assert.equal(result.targetSide, other, where);
          assert.ok(result.vfx, where);
          if (skill === 'puppet') {
            assert.equal(result.vfx, 'poisonDart', where);
            assert.deepEqual(contactFrames(events), [7, 7, 13], where);
            assert.equal(result.poisonTurns, hit ? 3 : undefined, where);
          }
          assert.equal(duel[other].hp, 5000 - basic.value - (hit ? result.value : 0), where);
          if (!hit) assert.match(result.floatingText, /MISS/, where);
        }
      }
    }

    // Great Strength reports the actual gauge reduction, only on contact.
    for (const side of ['left', 'right']) {
      const target = side === 'left' ? 'right' : 'left';
      for (const defense of [null, 'prayer', 'substitution']) {
        Math.random = () => 0;
        const make = team => ({
          ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
          hp: 5000, maxHp: 5000, chakra: 100, petId: null, speed: team === side ? 8 : 1,
          skills: team === side ? ['great_strength'] : defense ? [defense] : [],
        });
        const duel = new LiveBattleSession([make('left')], [make('right')]);
        duel.stepTick();
        const events = duel.stepTick();
        const push = events.find(e => e.type === 'status' && e.skillId === 'great_strength');
        assert.equal(Boolean(push), !defense);
        if (push) {
          assert.equal(push[target + 'Atb'], 0);
          assert.match(push.logText, /14/);
        }
        assert.equal(duel[target].atb, defense === 'substitution' ? 44 : defense ? 14 : 0);
      }
    }

    // Thunderfall must not shorten the paralysis from the opening thrust.
    for (const side of ['left', 'right']) {
      const other = side === 'left' ? 'right' : 'left';
      for (const opener of ['chidori', null]) {
        for (const proc of [true, false]) {
          const make = team => ({
            ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
            speed: team === side ? 8 : 1, hp: 5000, maxHp: 5000, chakra: 100,
            skills: team === side ? [opener, 'thunderfall'].filter(Boolean) : [], petId: null,
          });
          const duel = new LiveBattleSession([make('left')], [make('right')]);
          duel.stepTick();
          // Optional cast, four attack rolls, follow-up cast, four attack rolls, paralysis.
          const rolls = [...(opener ? [0] : []), 0, 0, 0, 0, 0, 0, 0, 0, 0, proc ? 0 : .99];
          Math.random = () => rolls.shift() ?? .99;
          const events = duel.stepTick();
          const strike = events.findLast(e => e.type === 'damage');
          const where = [side, opener, proc].join('/');
          const turns = opener ? 2 : proc ? 1 : 0;
          assert.equal(duel[other].status.paralyzeTurns, turns, where);
          assert.equal(strike.paralyzeTurns, proc ? turns : undefined, where);
          assert.equal(strike.logText.includes('麻痹'), proc, where);
          assert.equal(strike.floatingText.includes('麻痹'), proc, where);
          assert.equal(contactFrames(events).at(-1), 10, where);
        }
      }
    }

    // Earth prison can drain more than the caster has room to recover.
    for (const side of ['left', 'right']) {
      const other = side === 'left' ? 'right' : 'left';
      for (const [max, balance, infinite, loss, gain] of [
        [100, 100, false, 12, 12], [100, 3, false, 3, 3], [100, 0, false, 0, 0],
        [200, 200, false, 24, 15], [100, 100, true, 0, 12],
      ]) {
        Math.random = () => 0;
        const make = team => ({
          ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
          hp: 5000, maxHp: 5000, speed: team === side ? 8 : 1, petId: null,
          maxChakra: team === side ? 100 : max, chakra: team === side ? 100 : balance,
          infiniteChakra: team !== side && infinite, skills: team === side ? ['earth_prison'] : [],
        });
        const duel = new LiveBattleSession([make('left')], [make('right')]);
        duel.stepTick();
        const events = duel.stepTick();
        const hit = events.findLast(e => e.type === 'damage');
        const where = [side, max, balance, infinite].join('/');
        assert.equal(hit[side + 'Chakra'], 85 + gain, where);
        assert.equal(hit[other + 'Chakra'], balance - loss, where);
        assert.deepEqual(hit.chakraTransfer, { loss, gain }, where);
        assert.ok(hit.logText.includes(loss ? '损失 ' + loss + ' 点查克拉' : '查克拉未减少'), where);
        assert.ok(hit.logText.includes(gain ? '恢复 ' + gain + ' 点查克拉' : '查克拉未增加'), where);
      }
    }

    // Land the main attack and defend only against its follow-up. A cast
    // still costs chakra, but a fully intercepted strike grants no bonus.
    for (const side of ['left', 'right']) {
      const other = side === 'left' ? 'right' : 'left';
      for (const [skill, cost] of [['earth_prison', 15], ['puppet', 22], ['thunderfall', 28], ['gale_palm', 24]]) {
        for (const defense of ['substitution', 'prayer', 'mud_wall', null]) {
          // Exact cost: a premature drain would prevent the defense itself.
          const defendedCost = { substitution: 32, prayer: 42, mud_wall: 34 }[defense] ?? 0;
          const balance = defense && defense !== 'mud_wall' ? defendedCost : 100;
          const make = team => ({
            ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
            hp: 5000, maxHp: 5000, chakra: team === side ? 100 : balance, maxChakra: 100, infiniteChakra: false,
            speed: team === side ? 8 : 1, hit: 0, dodge: 0, petId: null,
            skills: team === side ? [skill] : defense ? [defense] : [],
          });
          const duel = new LiveBattleSession([make('left')], [make('right')]);
          duel.stepTick();
          // Basic accuracy, damage, crit, block, then fail the first defense roll.
          const rolls = [0, 0, .99, .99, ...(defense ? [.99] : [])];
          Math.random = () => rolls.shift() ?? 0;
          const events = duel.stepTick();
          const where = [side, skill, defense].join('/');
          const blocked = defense === 'substitution' || defense === 'prayer';
          const stolen = !blocked && skill === 'earth_prison' ? 12 : 0;
          const actor = duel[side], target = duel[other];
          assert.equal(events[0].type, 'damage', where);
          assert.equal(events[1].skillId, skill, where);
          assert.equal(events.some(e => e.interceptedFrom === side), blocked, where);
          assert.equal(target.hp === 5000 - events[0].value, blocked, where);
          assert.equal(actor.chakra, 100 - cost + stolen, where);
          assert.equal(target.chakra, balance - defendedCost - stolen, where);
          assert.deepEqual(events.find(e => e.chakraTransfer)?.chakraTransfer,
            stolen ? { loss: stolen, gain: stolen } : undefined, where);
          assert.equal(target.status.poisonTurns, !blocked && skill === 'puppet' ? 3 : 0, where);
          assert.equal(target.status.paralyzeTurns, !blocked && skill === 'thunderfall' ? 1 : 0, where);
          assert.equal(actor.atb, !blocked && skill === 'gale_palm' ? 27 : 12, where);
          assert.ok(actor.cooldowns[skill] > 0, where);
        }
      }
    }

    // Full interception must gate the same follow-ups as a missed main hit.
    // Partial mitigation still leaves a valid hit, and pets act independently.
    Math.random = () => 0;
    for (const side of ['left', 'right']) {
      const other = side === 'left' ? 'right' : 'left';
      for (const main of [null, 'lotus']) {
        for (const defense of ['substitution', 'prayer', 'invincible', 'mud_wall']) {
          for (const follow of ['gale_palm', 'earth_prison', 'thunderfall', 'puppet', 'death_mirage', 'darkness_genjutsu']) {
            const make = team => ({
              ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
              hp: 5000, maxHp: 5000, chakra: 100, maxChakra: 100, infiniteChakra: false,
              speed: team === side ? 8 : 1, minAtk: 100, maxAtk: 100, petId: null,
              skills: team === side ? [main, follow].filter(Boolean) : defense === 'invincible' ? [] : [defense],
            });
            const duel = new LiveBattleSession([make('left')], [make('right')]);
            duel.stepTick();
            if (defense === 'invincible') duel[other].status.invincibleTurns = 1;
            const events = duel.stepTick();
            const where = [side, main || 'basic', defense, follow].join('/');
            const landed = defense === 'mud_wall';
            assert.equal(events.some(e => e.skillId === follow), landed, where);
            assert.equal(duel[other].hp < 5000, landed, where);
            if (!landed) {
              assert.ok(events.some(e => e.interceptedFrom === side), where);
              assert.equal(duel[side].chakra, main ? 80 : 100, where);
              assert.equal(duel[side].cooldowns[follow], undefined, where);
              assert.equal(duel[other].chakra, 100 - ({ substitution: 32, prayer: 42, invincible: 0 })[defense], where);
              for (const key of ['mirageTurns', 'blindTurns', 'poisonTurns', 'paralyzeTurns']) {
                assert.equal(duel[other].status[key], 0, where + ' ' + key);
              }
            }
          }
        }
      }
    }

    // The thrown bomb must preserve existing ice.
    for (const side of ['left', 'right']) {
      Math.random = () => 0;
      const make = team => ({
        ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, petId: null,
        speed: team === side ? 1 : 8, skills: team === side ? [] : ['bomb'],
      });
      const duel = new LiveBattleSession([make('left')], [make('right')]);
      duel.stepTick();
      duel[side].status.frozenTurns = 2;
      const events = duel.stepTick();
      assert.ok(events.some(e => e.type === 'damage' && e.vfx === 'thrownBomb'));
      assert.equal(duel[side].status.frozenTurns, 2);
    }

    // An intercepted slash does not cancel the separate pet aid phase.
    {
      const make = side => ({
        ...buildEnemyFighter(world.getLasNochesEnemy(1), side),
        hp: 4000, maxHp: 5000, chakra: 100, maxChakra: 100,
        speed: side === 'left' ? 8 : 1, petId: side === 'left' ? 'riceball_pet' : null,
        skills: side === 'left' ? ['gale_palm'] : ['substitution'],
      });
      const duel = new LiveBattleSession([make('left')], [make('right')]);
      duel.stepTick();
      const events = duel.stepTick();
      assert.ok(events.some(e => e.interceptedFrom === 'left'));
      assert.ok(!events.some(e => e.skillId === 'gale_palm'));
      assert.equal(duel.left.hp, 4450);
    }

    // Pet burns report actual loss without converting ordinary pet hits into drains.
    Math.random = () => 0;
    for (const side of ['left', 'right']) {
      for (const petId of ['bat_pet', 'ice_dragon_pet', 'vulture_pet']) {
        for (const [chakra, infinite] of [[100, false], [3, false], [0, false], [100, true]]) {
          const make = team => ({
            ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
            hp: 5000, maxHp: 5000, maxChakra: 100, chakra, infiniteChakra: infinite,
            speed: team === side ? 1 : 8, skills: [], petId: team === side ? null : petId,
          });
          const duel = new LiveBattleSession([make('left')], [make('right')]);
          duel.stepTick();
          const events = duel.stepTick();
          const hit = events.find(e => e.type === 'damage' && e.vfx === 'pet');
          const burns = petId !== 'vulture_pet';
          const loss = burns && !infinite ? Math.min(10, chakra) : 0;
          const where = [side, petId, chakra, infinite].join('/');
          assert.equal(hit[side + 'Chakra'], chakra - loss, where);
          const drains = events.filter(e => e.type === 'chakra');
          assert.equal(drains.length, Number(burns), where);
          if (!burns) continue;
          const [drain] = drains;
          assert.equal(drain.targetSide, side, where);
          assert.equal(drain.actorSide, hit.actorSide, where);
          assert.equal(drain.value, loss, where);
          assert.ok(drain.floatingText.includes(loss ? '-' + loss + '查克拉' : '查克拉未减少'), where);
          assert.ok(drain.logText.includes(loss ? '损失 ' + loss + ' 点查克拉' : '查克拉未减少'), where);
        }
      }
    }

    // A drain can never remove more chakra than the target has.
    Math.random = () => 0;
    for (const side of ['left', 'right']) {
      for (const skill of ['eight_trigrams', 'chakra_blade', 'death_mirage']) {
        const mirage = skill === 'death_mirage';
        for (const [balance, infinite] of [[100, false], [3, false], [1, false], [0, false], [100, true]]) {
          const make = team => ({
            ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
            hp: 5000, maxHp: 5000, maxChakra: 100, chakra: team === side ? balance : 100,
            infiniteChakra: team === side && infinite, speed: (team === side) === mirage ? 8 : 1,
            skills: team === side || mirage ? [] : [skill], petId: null,
          });
          const duel = new LiveBattleSession([make('left')], [make('right')]);
          duel.stepTick();
          if (mirage) duel[side].status.mirageTurns = 1;
          const drain = duel.stepTick().find(e => e.type === 'chakra');
          const loss = infinite ? 0 : skill === 'chakra_blade' ? Math.round(balance / 5)
            : Math.min(balance, mirage ? 12 : 18);
          const where = [side, skill, balance, infinite].join('/');
          assert.equal(duel[side].chakra, balance - loss, where);
          assert.equal(drain[side + 'Chakra'], balance - loss, where);
          assert.equal(drain.value, loss, where);
          if (loss) {
            assert.ok(drain.floatingText.includes('-' + loss + '查克拉'), where);
            assert.ok(drain.logText.includes(' ' + loss + ' 点查克拉'), where);
          } else {
            assert.doesNotMatch(drain.floatingText, /-\d+查克拉/, where);
            assert.match(drain.logText, /查克拉未减少/, where);
          }
          if (mirage) assert.equal(duel[side].hp, 4650, where);
          if (skill === 'eight_trigrams') assert.equal(duel[side].status.doubleChakraTurns, 2, where);
        }
      }
    }

    // Capped recovery must report actual HP gained, including a full-health
    // proc that can still cleanse or restore chakra.
    Math.random = () => 0;
    for (const side of ['left', 'right']) {
      for (const source of ['assassinate', 'tailed_beast_heart', 'riceball_pet', 'sunflower_pet', 'katsuyu_pet', 'pre_healing']) {
        const reactive = source === 'pre_healing';
        const pet = source.endsWith('_pet');
        for (const hp of reactive ? [870, 500] : [1000, 997, 500]) {
          const make = team => ({
            ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
            hp: team === side ? hp : 5000, maxHp: team === side ? 1000 : 5000,
            chakra: 100, maxChakra: 200, infiniteChakra: false, minAtk: 70, maxAtk: 70,
            speed: (team === side) !== reactive ? 8 : 1,
            skills: team === side && !pet ? [source] : [],
            petId: team === side && pet ? source : null,
          });
          const duel = new LiveBattleSession([make('left')], [make('right')]);
          duel.stepTick();
          if (source === 'sunflower_pet') duel[side].status.drunkTurns = 3;
          const events = duel.stepTick();
          const heal = events.find(e => e.type === 'heal' || e.skillId === source && e.value !== undefined);
          const before = reactive ? events.find(e => e.type === 'damage')[side + 'Hp'] : hp;
          const gained = duel[side].hp - before;
          const where = [side, source, hp].join('/');
          if (hp === 997 || hp === 870) assert.equal(duel[side].hp, 1000, where);
          if (hp === 500) assert.ok(gained > 0, where);
          if (source === 'tailed_beast_heart') assert.equal(duel[side].chakra, 100, where);
          assert.equal(heal.value, gained, where);
          assert.equal(heal[side + 'Hp'], before + gained, where);
          if (gained) {
            assert.ok(heal.floatingText.includes('+' + gained), where);
            assert.ok(heal.logText.includes(' ' + gained + ' '), where);
          } else {
            assert.doesNotMatch(heal.floatingText, /\+\d+/, where);
            assert.match(heal.logText, /已满/, where);
          }
          if (source === 'sunflower_pet') assert.equal(duel[side].status.drunkTurns, 0);
        }
      }
    }

    // Mud Wall protects the defender at contact. Only actual HP loss
    // should trigger a reflected damage popup on the attacker.
    Math.random = () => 0;
    for (const side of ['left', 'right']) {
      const other = side === 'left' ? 'right' : 'left';
      for (const [fire, hp] of [[true, 5000], [false, 5000], [false, 3], [false, 1]]) {
        const make = team => ({
          ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
          hp: team === side ? hp : 5000, maxHp: 5000, chakra: 100, petId: null,
          speed: team === side ? 8 : 1, minAtk: 500, maxAtk: 500,
          skills: team === other ? ['mud_wall'] : fire ? ['fireball'] : [],
        });
        const duel = new LiveBattleSession([make('left')], [make('right')]);
        duel.stepTick();
        const events = duel.stepTick();
        const wall = events.find(e => e.skillId === 'mud_wall' && e.type === 'skill_banner');
        const loss = hp - duel[side].hp;
        const reflected = events.filter(e => e.type === 'damage' && e.targetSide === side);
        const where = side + ' fire=' + fire + ' hp=' + hp;
        assert.equal(wall.targetSide, other, where);
        assert.doesNotMatch(wall.floatingText, /-\d+/, where);
        assert.equal(contactFrames(events)[events.indexOf(wall)], fire ? 13 : 7, where);
        assert.ok(duel[other].hp < 5000, where);
        if (fire || hp === 1) {
          assert.equal(loss, 0, where);
          assert.deepEqual(reflected, [], where);
          assert.ok(!events.some(e => e.logText.includes('反震')), where);
        } else {
          assert.ok(hp === 3 ? loss === 2 : loss > 2, where);
          assert.deepEqual(reflected.map(e => e.value), [loss], where);
          assert.ok(reflected[0].logText.includes(' ' + loss + ' 点反震'), where);
          assert.equal(reflected[0].floatingText, '反震 -' + loss, where);
          assert.equal(reflected[0][side + 'Hp'], hp - loss, where);
          assert.equal(contactFrames(events)[events.indexOf(reflected[0])], 7, where);
        }
      }
    }

    // The counter banner still shows pre-reflection HP. Windstorm and Balsam
    // may both activate, but each must deduct HP only at its own contact.
    {
      const make = side => ({
        ...buildEnemyFighter(world.getLasNochesEnemy(1), side),
        hp: 5000, maxHp: 5000, chakra: 100, maxChakra: 100, petId: null,
        minAtk: 100, maxAtk: 100, speed: side === 'left' ? 8 : 1,
        skills: side === 'left' ? [] : ['windstorm_array', 'balsam'],
      });
      const duel = new LiveBattleSession([make('left')], [make('right')]);
      duel.stepTick();
      const events = duel.stepTick();
      const [slash, cast, wind, fireCast, fire] = events;
      assert.deepEqual(contactFrames(events), [7, 7, 13, 13, 16]);
      assert.equal(cast.leftHp, 5000);
      assert.equal(wind.value, Math.round(slash.value * 0.75 + 45));
      assert.equal(wind.leftHp, 5000 - wind.value);
      assert.equal(fireCast.leftHp, wind.leftHp);
      assert.equal(duel.left.hp, wind.leftHp - fire.value);
    }

    // A lethal counter lands before relay. Fireball still bypasses it.
    for (const [counter, effect] of [['balsam', 'fire'], ['windstorm_array', 'wind']]) {
      for (const skill of [null, 'rasengan', 'fireball']) {
        const make = team => ({
          ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
          hp: 5000, maxHp: 5000, chakra: 100, maxChakra: 100, petId: null,
          speed: team === 'left' ? 8 : 1, skills: team === 'right' ? [counter] : skill ? [skill] : [],
        });
        const duel = new LiveBattleSession([{ ...make('left'), hp: 1 }, make('left')], [make('right')]);
        duel.stepTick();
        const events = duel.stepTick();
        if (skill === 'fireball') {
          assert.ok(!events.some(e => e.skillId === counter));
          assert.equal(duel.left.hp, 1);
          assert.equal(duel.right.cooldowns[counter], undefined);
        } else {
          const contact = skill ? 16 : 13;
          assert.deepEqual(events.slice(-3).map(e => e.type), ['damage', 'ko', 'relay']);
          assert.equal(events.at(-3).vfx, effect);
          assert.deepEqual(contactFrames(events).slice(-3), [contact, contact, 17]);
          assert.equal(duel.left.hp, 5000);
        }
      }
    }

    // A replacement starts a new pairing. Never continue a combo against the retired fighter.
    Math.random = () => 0;
    for (const side of ['left', 'right']) {
      const other = side === 'left' ? 'right' : 'left';
      const fight = (hp, skills) => {
        const make = (team, health) => ({
          ...buildEnemyFighter(world.getLasNochesEnemy(1), team),
          hp: health, maxHp: health, chakra: 100, maxChakra: 100,
          speed: team === side ? 8 : 1, minAtk: 500, maxAtk: 500,
          skills: team === side ? skills : [], petId: team === side ? 'vulture_pet' : null,
        });
        const team = t => t === side ? [make(t, 5000)] : [make(t, hp), make(t, 5000)];
        const duel = new LiveBattleSession(team('left'), team('right'));
        duel.stepTick();
        duel[side].status.mistTurns = 2;
        return { duel, events: duel.stepTick() };
      };
      for (const skills of [['gale_palm'], ['lotus', 'gale_palm'], ['detonating_clay', 'gale_palm']]) {
        const { duel, events } = fight(1, skills);
        assert.deepEqual(events.slice(-2).map(e => e.type), ['ko', 'relay']);
        assert.equal(events.at(-1).targetSide, other);
        assert.equal(duel[other].hp, 5000);
        assert.equal(duel[side].cooldowns.gale_palm, undefined);
        assert.equal(duel[side].status.mistTurns, 1);
        assert.equal(duel.finished, false);
        assert.deepEqual(duel.stepTick(), []); // new pair's opening tick
        assert.ok(duel.stepTick().some(e => e.type === 'damage'));
      }
      const quick = fight(1, ['quickstep', 'gale_palm']);
      assert.equal(quick.duel[side].atb, 97); // 112 - 100 + 85
      const { events } = fight(5000, ['gale_palm']);
      assert.ok(events.some(e => e.skillId === 'gale_palm'));
      assert.ok(events.some(e => e.vfx === 'pet'));
      const firstDamage = events.find(e => e.type === 'damage').value;
      const petKill = fight(firstDamage + 1, []);
      assert.equal(petKill.events.at(-1).type, 'relay');
      assert.equal(petKill.duel[side].status.mistTurns, 1);
      const combo = fight(firstDamage + 1, ['gale_palm']);
      assert.ok(combo.events.some(e => e.skillId === 'gale_palm'));
      assert.equal(combo.events.at(-1).type, 'relay');
      assert.ok(!combo.events.some(e => e.vfx === 'pet'));
    }
  } finally {
    Math.random = random;
  }
  const state = createInitialGameState();
  const old = { ...state, homestead: {}, zanpakuto: {}, activeBloodlineId: 'old',
    equippedOutfitUid: 'out', equippedPetUid: 'pet', collectedOutfitIds: ['bijuu_naruto'],
    inventory: [{ kind: 'outfit', refId: 'bijuu_naruto', uid: 'out' },
      { kind: 'pet', refId: 'kurama_cub', uid: 'pet' }] };
  const storage = new Map([['xxrz_standalone_save_v1_slot_1', JSON.stringify(old)]]);
  Object.defineProperty(globalThis, 'localStorage', { value: {
    getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value),
  } });
  const migrated = loadGameFromLocal(1);
  assert.deepEqual(migrateClassicSave(migrated), migrated);
  assert.equal(migrated.equippedPetUid, null);
  assert.equal(migrated.inventory.length, 1);
  assert.equal(migrated.equippedOutfitUid, migrated.inventory[0].uid);
  assert.ok(!('homestead' in migrated || 'zanpakuto' in migrated || 'activeBloodlineId' in migrated));
  assert.ok(Number.isFinite(computePlayerStats(migrated).combatPower));
  saveGameToLocal(migrated);
  assert.equal(storage.get('xxrz_standalone_save_v1_slot_1'), JSON.stringify(old));
  assert.equal(loadGameFromLocal(1).equippedOutfitUid, migrated.equippedOutfitUid);
  for (const [key, cost] of [['gold',18], ['arenaPoints',200]]) {
    assert.equal(openArenaJar({ ...state, [key]: cost - 1 }, key), null);
    const { next, item } = openArenaJar({ ...state, [key]: cost }, key);
    assert.equal(next[key], 0);
    assert.equal(item.rarity, 'gray');
    assert.ok(next.collectedOutfitIds.includes(item.refId));
  }
  const gear = quality => generateEquipment(10, quality);
  for (const [main, q, rate, result] of [
    [gear('blue_1s'), 'blue_1s', 40, 'blue_2s'],
    [gear('blue_2s'), 'blue_2s', 40, 'orange_3s'],
    [createOutfitItem('little_jun'), 'blue_2s', 70, 'blue'],
    [createOutfitItem('naruto_classic'), 'orange_3s', 70, 'orange'],
    [createOutfitItem('minato'), 'blue_1s', 90, 'orange'],
  ]) {
    const items = [main, gear(q), gear(q)];
    const preview = getSynthesisPreview(items);
    assert.equal(preview.successRate, rate);
    const output = preview.execute(10);
    assert.equal(output.quality ?? output.rarity, result);
    assert.deepEqual(consumeSynthesisMaterials(items, items.map(i => i.uid), false), [main]);
    assert.deepEqual(consumeSynthesisMaterials(items, items.map(i => i.uid), true), []);
  }
  const card = createConsumableItem('anon_card', 3);
  assert.equal(consumeSynthesisMaterials([card], Array(3).fill(card.uid), false)[0].count, 1);
  const pair = createConsumableItem('anon_card', 2);
  const material = createOutfitItem('little_jun');
  const bag = { ...state, inventory: [...state.inventory, pair, material] };
  assert.ok(canUseMaterials(bag, [material.uid, pair.uid, pair.uid]));
  assert.ok(!canUseMaterials(bag, [pair.uid, pair.uid, pair.uid]));
  for (const uid of [state.equippedOutfitUid, state.equippedPetUid, state.equippedGear.weapon, 'missing']) {
    assert.ok(!canUseMaterials(bag, [uid, pair.uid, pair.uid]));
  }
  const enemies = [...world.ARENA_RIVALS.map(r => r.enemy), ...world.WORLD_BOSSES.map(b => b.enemy),
    ...world.WORLD_ZONES.flatMap(z => z.monsters), ...world.VALHALLA_STAGES.flatMap(s => s.waves.flat()),
    ...Array.from({ length: 170 }, (_, i) => world.getLasNochesEnemy(i + 1))];
  for (const enemy of enemies) assert.ok(OUTFIT_MAP[enemy.outfitId], enemy.id);
  console.log('Classic save, arena, synthesis and ' + enemies.length + ' enemy checks passed');
} finally {
  await server.close();
}
