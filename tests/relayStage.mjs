// Run with node tests/relayStage.mjs. Drive the real stage loop with a fixed
// clock and record Canvas calls without needing a display or saved game.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

let nextFrame, canvasRef, banner, hud;
globalThis.window = { requestAnimationFrame(fn) { nextFrame = fn; } };
globalThis.Image = class { complete = true; naturalWidth = 100; };
globalThis.stageHooks = {
  useEffect: fn => fn(),
  useEffectEvent: fn => fn,
  useRef(current) {
    const ref = { current };
    if (current === null) canvasRef = ref;
    if (current === 0) globalThis.stageHooks.steps = ref;
    return ref;
  },
  useState(initial) {
    if (initial === false && globalThis.stageHooks.paused) initial = true;
    let value = typeof initial === 'function' ? initial() : initial;
    return [value, update => {
      value = typeof update === 'function' ? update(value) : update;
      if (initial === null) banner = value;
      if (value?.left && value?.right) hud = value;
    }];
  },
};
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  plugins: [{
    name: 'stage-test', enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/BattleStage.tsx')) return;
      return code.replace(/import React, (\{[^}]+\}) from 'react';/, 'const $1 = globalThis.stageHooks;')
        .replace('const { left, right } = hudSnap;', 'globalThis.stageHooks.badges = renderStatusBadges; const { left, right } = hudSnap;')
        .replace('performance.now()', '0')
        .replace('const showDueEvents =', 'globalThis.stageHooks.skip = handleSkip; const showDueEvents =')
        .replace('import { drawImpact }', 'import { drawImpact as paintImpact }')
        .replace('ChibiAvatar, drawChibiFighterCanvas', 'ChibiAvatar, drawChibiFighterCanvas as paintFighter')
        + `
function drawChibiFighterCanvas(...args) {
          const [, , , , facingRight, , options] = args;
          globalThis.stageHooks[facingRight ? "leftGates" : "rightGates"] = options.eightGates;
          globalThis.stageHooks[facingRight ? 'leftX' : 'rightX'] = args[1];
          if (globalThis.stageHooks.drawn) globalThis.stageHooks.drawn[facingRight ? 'left' : 'right'] =
            { x: args[1], alpha: args[0].globalAlpha, pet: options.petEmoji };
          if (options.isSubLog) globalThis.stageHooks.logSide = facingRight ? 'left' : 'right';
          if (options.isAttacking) globalThis.stageHooks.attacker = facingRight ? 'left' : 'right';
          if (options.isHit) globalThis.stageHooks.hits.push(facingRight ? 'left' : 'right');
          paintFighter(...args);
        }`
        + '\nfunction drawImpact(...args) { globalThis.stageHooks.impacts++; paintImpact(...args); }';
    },
  }],
});
const random = Math.random;
try {
  const { BattleStage } = await server.ssrLoadModule('/src/components/BattleStage.tsx');
  const { buildEnemyFighter } = await server.ssrLoadModule('/src/engine/battleEngine.ts');
  const { getLasNochesEnemy } = await server.ssrLoadModule('/src/data/worlds.ts');
  globalThis.stageHooks.hits = [];
  Math.random = () => 0;
  for (const side of ['left', 'right']) {
    const team = teamSide => {
      const fighter = {
        ...buildEnemyFighter(getLasNochesEnemy(1), teamSide),
        name: 'front', hp: 100, maxHp: 100, minAtk: 500, maxAtk: 500,
        speed: teamSide === side ? 8 : 1, skills: teamSide === side ? ['quickstep'] : [], chakra: 100, petId: null,
      };
      return teamSide === side ? [fighter] : [fighter, { ...fighter, name: 'reserve' }];
    };
    let labels;
    const ctx = new Proxy({
      fillText(text) { labels.push(text); },
    }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
    BattleStage({ title: 'relay', bgType: 'forest_arena', initialSpeed: 1,
      leftTeam: team('left'), rightTeam: team('right'), onComplete: () => assert.fail('early finish') });
    canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
    let now = 0;
    for (let frame = 1; frame <= 56; frame++) {
      labels = [];
      globalThis.stageHooks.impacts = 0;
      nextFrame(now += 1000 / 60);
      if (frame < 45) continue;
      const entry = frame >= 55;
      const where = side + ' attack, frame ' + frame;
      assert.equal(hud.loss[side === 'left' ? 'right' : 'left'], entry ? 0 : 100, where);
      assert.ok(labels.some(t => t.includes('瞬步')), where + ' surviving actor');
      assert.equal(labels.some(t => /-\d+/.test(t)), !entry, where + ' damage');
      assert.equal(labels.some(t => /击破|战败/.test(t)), !entry, where + ' KO');
      assert.equal(labels.some(t => t.includes('reserve')), entry, where + ' replacement');
      assert.equal(globalThis.stageHooks.impacts, entry ? 0 : 1, where + ' slash');
    }
  }
  console.log('Both relay directions passed');

  // A lethal strike must retire the fighter and companion, never a revived target.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    const base = target === 'left' ? 215 : 645;
    for (const mode of ['ko', 'relay', 'revive', 'step', 'skip']) {
      const hooks = globalThis.stageHooks;
      hooks.paused = mode === 'step';
      const team = teamSide => {
        const fighter = {
          ...buildEnemyFighter(getLasNochesEnemy(1), teamSide),
          hp: 100, maxHp: 100, minAtk: 500, maxAtk: 500, chakra: 100,
          speed: teamSide === side ? 8 : 1, petId: teamSide === target ? 'bat_pet' : null,
          skills: mode === 'revive' && teamSide === target ? ['creation_rebirth'] : [],
        };
        if (mode === 'skip' && teamSide === target) {
          return [fighter, { ...fighter, speed: 30, hp: 50000, maxHp: 50000, hit: 999 }];
        }
        return mode === 'relay' && teamSide === target ? [fighter, { ...fighter }] : [fighter];
      };
      const results = [];
      const ctx = new Proxy({}, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'defeat', bgType: 'forest_arena', initialSpeed: hooks.paused ? 4 : 1,
        leftTeam: team('left'), rightTeam: team('right'), onComplete: winner => results.push(winner) });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      let now = 0;
      for (let frame = 1; frame <= 62; frame++) {
        hooks.drawn = {};
        if (mode === 'skip' && frame === 47) hooks.skip();
        if (hooks.paused) hooks.steps.current++;
        nextFrame(now += 1000 / 60);
        const final = mode === 'ko' || mode === 'step';
        const where = [side, mode, frame].join('/');
        const actor = hooks.drawn[target];
        if (mode === 'skip' && frame >= 47) {
          assert.deepEqual(results, [target], where);
          assert.equal(actor?.x, base, where);
          assert.equal(hooks.drawn[side], undefined, where);
          continue;
        }
        assert.deepEqual(results, final && frame >= 45 ? [side] : [], where);
        assert.ok(hooks.drawn[side], where);
        if (final && frame >= 57) assert.equal(actor, undefined, where);
        else if (frame < 45 || mode === 'revive' || (mode === 'relay' && frame >= 55)) {
          assert.equal(actor.x, base, where);
          assert.ok(actor.pet, where);
          if (mode === 'revive' && frame >= 45) assert.equal(hud[target].hp, 42, where);
        } else if (frame > 45) {
          assert.ok(target === 'left' ? actor.x < base : actor.x > base, where);
          assert.ok(actor.alpha > 0 && actor.alpha < 1, where);
          if (hooks.paused) {
            nextFrame(now += 500);
            assert.deepEqual(hooks.drawn[target], actor, where);
          }
        }
      }
      hooks.paused = false;
      hooks.drawn = undefined;
    }
  }
  console.log('KO exit, paused finish, relay, skip and revival passed in both directions');

  // Rebirth restores HP before the wind follow-up, even if the second hit is fatal.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['survive', 'fatal', 'miss', 'insufficient']) {
      const attack = mode === 'fatal' ? 500 : 100;
      // Leave enough chakra for a second revival to exercise the once-only rule.
      const balance = mode === 'insufficient' ? 59 : 150;
      const rolls = [0, 0, .99, .99, 0, mode === 'miss' ? .999 : 0];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: team === side ? 1000 : 50, maxHp: 1000, minAtk: attack, maxAtk: attack,
        def: 0, hit: 0, dodge: 0, chakra: balance, maxChakra: 150,
        infiniteChakra: false, speed: team === side ? 8 : 1, petId: null,
        skills: team === side ? ['gale_palm'] : ['creation_rebirth'],
      });
      const results = [];
      let labels;
      const ctx = new Proxy({
        fillText(t) { labels.push(t); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'rebirth combo', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: winner => results.push(winner) });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 54; frame++) {
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 44) continue;
        const where = [side, mode, frame].join('/');
        const revived = frame >= 45 && mode !== 'insufficient';
        const dead = (mode === 'fatal' && frame >= 51) || (mode === 'insufficient' && frame >= 45);
        const expected = dead ? 0 : !revived ? 50 : mode === 'survive' && frame >= 51 ? 310 : 420;
        assert.equal(hud[target].hp, expected, where);
        assert.equal(hud[target].status.creationUsed, revived, where);
        assert.equal(hud[target].chakra, revived ? balance - 60 : balance, where);
        assert.equal(labels.filter(t => t.includes('创造再生! +420')).length, Number(revived), where);
        assert.equal(labels.some(t => t.includes('MISS')), mode === 'miss' && frame >= 51, where);
        assert.deepEqual(results, dead ? [side] : [], where);
      }
    }
  }
  console.log('Rebirth HP, cost and single use before wind follow-up passed');
  // The gate badge and aura should change when the gate opens, before Gale Palm lands.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const initial of [0, 7, 8]) {
      const rolls = [0, 0, .99, .99, 0, 0, 0, .99, .99];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => {
        const fighter = buildEnemyFighter(getLasNochesEnemy(1), team);
        if (team === target) fighter.status.eightGates = initial;
        return { ...fighter, hp: 1000, maxHp: 1000, minAtk: 100, maxAtk: 100,
          def: 0, hit: 0, dodge: 0, chakra: 100, maxChakra: 100, infiniteChakra: false,
          speed: team === side ? 8 : 1, petId: null, skills: team === side ? ['gale_palm'] : ['eight_gates'] };
      };
      let labels;
      const ctx = new Proxy({ fillText(t) { labels.push(t); } },
        { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'gates', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 52; frame++) {
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 44) continue;
        const where = [side, initial, frame].join('/');
        const opened = frame >= 45 && initial < 8;
        assert.equal(hud[target].hp, frame < 45 ? 1000 : frame < 51 ? 900 : 790, where);
        assert.equal(labels.some(t => t.includes('八门·')), opened, where);
        assert.equal(hud[target].chakra, opened ? 80 : 100, where);
        assert.equal(hud[target].status.eightGates, initial + Number(opened), where);
        assert.equal(globalThis.stageHooks[target + "Gates"], initial + Number(opened), where);
        assert.equal(hud[side].status.eightGates, 0, where);
      }
    }
  }
  console.log('Eight Gates contact, follow-up and cap passed in both directions');


  // Clay is a bonus attack. Count its explosion separately from the later slash.
  for (const hit of [true, false]) {
    const make = side => ({
      ...buildEnemyFighter(getLasNochesEnemy(1), side),
      hp: 50000, maxHp: 50000, chakra: 100, hit: 0, dodge: 0, petId: null,
      speed: side === 'left' ? 8 : 1, skills: side === 'left' ? ['detonating_clay'] : [],
    });
    const rolls = [0, hit ? 0 : 0.999];
    Math.random = () => rolls.shift() ?? 0;
    let blasts, labels;
    const ctx = new Proxy({
      arc() { if (this.fillStyle === 'rgba(255, 160, 0, 0.75)') blasts++; },
      fillText(text) { labels.push(text); },
    }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
    BattleStage({ title: 'clay', bgType: 'forest_arena', initialSpeed: 1,
      leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
    canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
    for (let frame = 1; frame <= 45; frame++) {
      blasts = globalThis.stageHooks.impacts = 0;
      labels = [];
      nextFrame(frame * 1000 / 60);
      if (frame === 38) {
        assert.equal(blasts, hit ? 1 : 0);
        assert.equal(labels.some(t => t.includes('MISS')), !hit);
        assert.equal(labels.some(t => /-\d+/.test(t)), hit);
      }
      if (frame === 45) assert.equal(globalThis.stageHooks.impacts, 1, 'follow-up slash');
    }
  }
  console.log('Clay hit, dodge and follow-up passed');

  // First action begins at frame 38. Each contact starts its own 12-frame
  // reaction, even when another event for the same target is already queued.
  for (const side of ['left', 'right']) {
    for (const [skill, rolls, first, last] of [
      ['gale_palm', [0, 0, .99, .99, 0, 0], 45, 62], // slash, wind
      ['gale_palm', [0, 0, .99, .99, 0, .99], 45, 56], // slash, wind misses
      ['detonating_clay', [0, 0, 0, .99, .99, 0], 38, 56], // clay, slash
    ]) {
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 50000, maxHp: 50000, chakra: 100, hit: 0, dodge: 0, petId: null,
        speed: team === side ? 8 : 1, skills: team === side ? [skill] : [],
      });
      Math.random = () => rolls.shift() ?? .99;
      const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
      BattleStage({ title: skill, bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      const target = side === 'left' ? 'right' : 'left';
      const frames = [];
      for (let frame = 1; frame <= 63; frame++) {
        globalThis.stageHooks.hits = [];
        nextFrame(frame * 1000 / 60);
        if (globalThis.stageHooks.hits.includes(target)) frames.push(frame);
      }
      assert.deepEqual(frames, Array.from({ length: last - first + 1 }, (_, i) => first + i), side + ' ' + skill);
    }
  }
  console.log('Multi-hit reactions passed in both directions');

  // Slash lands at 45. Lightning misses at 48, then wind misses or hits at 51.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    const base = target === 'left' ? 215 : 645;
    for (const windHits of [false, true]) {
      const rolls = [0, 0, .99, .99, 0, .999, 0, windHits ? 0 : .999];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, minAtk: 100, maxAtk: 100, def: 0,
        chakra: 100, hit: 0, dodge: 0, petId: null, speed: team === side ? 8 : 1,
        skills: team === side ? ['thunderfall', 'gale_palm'] : [],
      });
      let misses, bolt, tip, sparks;
      const ctx = new Proxy({
        fillText(t) { if (t.includes('MISS')) misses++; },
        lineTo(x, y) { tip = [x, y]; },
        stroke() {
          if (this.strokeStyle === '#98ceff') bolt = tip;
          if (this.strokeStyle === '#69adf5') sparks++;
        },
      },
        { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'chained dodges', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 60; frame++) {
        misses = sparks = 0;
        bolt = undefined;
        if (frame === 55) Math.random = () => 0; // No dodge on the next turn.
        nextFrame(frame * 1000 / 60);
        if (frame < 45) continue;
        const where = [target, windHits, frame].join('/');
        const x = globalThis.stageHooks[target + 'X'];
        const shift = target === 'left' ? base - x : x - base;
        assert.equal(misses, Number(frame >= 48) + Number(!windHits && frame >= 51), where);
        // A missed bolt grounds just inside the vacated lane. Only sparks
        // remain by the time the next attack can reach the target.
        const groundX = base + (target === 'left' ? 24 : -24);
        assert.deepEqual(bolt, frame >= 48 && frame < 51 ? [groundX, 248] : undefined, where);
        assert.equal(sparks > 0, frame >= 48 && frame < 56, where);
        assert.equal(hud[target].status.paralyzeTurns, 0, where);
        assert.equal(hud[target].hp, windHits && frame >= 51 ? 4790 : 4900, where);
        if (frame === 45 || frame === 60 || (windHits && frame >= 51)) assert.equal(shift, 0, where);
        if (frame === 48 || (!windHits && frame >= 48 && frame <= 53)) assert.equal(shift, 66, where);
        assert.ok(shift >= 0 && shift <= 66, where);
      }
    }
  }
  console.log('Missed lightning, ground sparks and chained wind dodge positions passed in both directions');

  // A thrown bomb travels before the target takes damage or responds.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    const from = side === 'left' ? 215 : 645;
    const to = 860 - from;
    for (const outcome of ['hit', 'miss', 'prayer', 'substitution']) {
      const rolls = [0, outcome === 'miss' ? .999 : 0];
      Math.random = () => rolls.shift() ?? 0;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, petId: null, hit: 0, dodge: 0,
        speed: team === side ? 8 : 1,
        skills: team === side ? ['bomb'] : ['prayer', 'substitution'].includes(outcome) ? [outcome] : [],
      });
      let shell, blast, labels;
      const ctx = new Proxy({
        arc(x, y, r) {
          if (this.fillStyle === '#392e49' && r === 10) shell = { x, y };
          if (this.strokeStyle === '#ffb347') blast = x;
        },
        fillText(text) { labels.push(text); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'throw', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 54; frame++) {
        labels = [];
        shell = blast = undefined;
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, outcome, frame].join('/');
        const hit = frame >= 51 && outcome === 'hit';
        assert.equal(hud[target].hp < 5000, hit, where);
        assert.equal(blast, hit ? to : undefined, where);
        assert.equal(labels.some(t => t.includes('MISS')), frame >= 51 && outcome === 'miss', where);
        if (frame < 51) {
          assert.equal(shell?.x, from + (to - from) * ((frame - 38) / 13), where);
          if (frame === 44) assert.ok(shell.y < 150, where);
        } else if (outcome === 'miss') {
          assert.ok((shell.x - to) * Math.sign(to - from) >= 0, where);
        } else assert.equal(shell, undefined, where);
        if (outcome === 'prayer' || outcome === 'substitution') {
          assert.equal(banner.side, frame < 51 ? side : target, where);
        }
      }
    }
  }
  console.log('Thrown bomb flight, impact, dodge and interceptions passed');

  // Use engine snapshots for cost modifiers. A miss never refunds a cast.
  for (const side of ['left', 'right']) {
    for (const [balance, doubled, infinite, remaining] of [
      [38, false, false, 0], [100, true, false, 24], [3, false, true, 3],
    ]) {
      const rolls = [0, .999];
      Math.random = () => rolls.shift() ?? .999;
      const make = team => {
        const fighter = buildEnemyFighter(getLasNochesEnemy(1), team);
        return {
          ...fighter, hp: 5000, maxHp: 5000, chakra: balance, maxChakra: 100,
          infiniteChakra: infinite, hit: 0, dodge: 0, petId: null,
          status: { ...fighter.status, doubleChakraTurns: doubled ? 2 : 0 },
          speed: team === side ? 8 : 1, skills: team === side ? ['fireball'] : [],
        };
      };
      let missed;
      const ctx = new Proxy({
        fillText(text) { if (text.includes('MISS')) missed = true; },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'cost', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 52; frame++) {
        missed = false;
        nextFrame(frame * 1000 / 60);
        if (frame < 37) continue;
        const where = [side, balance, frame].join('/');
        assert.equal(missed, frame >= 51, where);
        if (frame >= 38) assert.match(banner.text, /豪火球/, where);
        assert.equal(hud[side].chakra, frame < 38 ? balance : remaining, where);
        assert.equal(hud[side === 'left' ? 'right' : 'left'].hp, 5000, where);
      }
    }
  }
  console.log('Cast cost, doubled cost and infinite chakra passed on misses');

  // Bloodboil spends HP at cast, even if the swing misses. No fireball hits the caster.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const [hp, chakra, miss] of [[1000, 100, false], [525, 100, true], [1, 100, false], [1000, 29, false]]) {
      const cast = chakra >= 30;
      const rolls = [...(cast ? [0] : []), miss ? .999 : 0];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: team === side ? hp : 1000, maxHp: 1000, chakra, maxChakra: 100,
        hit: 0, dodge: 0, petId: null, infiniteChakra: false,
        speed: team === side ? 8 : 1, skills: team === side ? ['bloodboil'] : [],
      });
      let auraX, labels;
      const ctx = new Proxy({
        ellipse(x) { if (this.strokeStyle === '#ff9f54') auraX = x; },
        fillText(t) { labels.push(t); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'bloodboil', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 55; frame++) {
        auraX = undefined;
        labels = [];
        globalThis.stageHooks.impacts = 0;
        nextFrame(frame * 1000 / 60);
        if (frame < 37) continue;
        const where = [side, hp, chakra, frame].join('/');
        const active = cast && frame >= 38;
        const cost = active ? Math.round(hp * .04) : 0;
        assert.equal(hud[side].hp, hp - cost, where);
        assert.equal(hud[side].chakra, active ? chakra - 30 : chakra, where);
        assert.equal(hud[side].status.bloodboilTurns, active ? (frame < 45 ? 3 : 2) : 0, where);
        assert.equal(hud[target].hp < 1000, !miss && frame >= 45, where);
        assert.equal(labels.some(t => t.includes('热血 -' + cost + 'HP')), cost > 0, where);
        assert.equal(auraX, active ? globalThis.stageHooks[side + 'X'] : undefined, where);
        assert.equal(globalThis.stageHooks.impacts, Number(!miss && frame >= 45), where);
      }
    }
  }
  console.log('Bloodboil HP, aura, miss, low HP and insufficient chakra passed on both sides');

  // Static Field strikes before the opponent's swing and cannot take the last HP.
  for (const side of ['left', 'right']) {
    const caster = side === 'left' ? 'right' : 'left';
    for (const [hp, chakra, loss] of [[1000, 100, 120], [2, 100, 1], [1, 100, 0], [1000, 35, 0]]) {
      const cast = chakra >= 36;
      Math.random = () => 0;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: team === side ? hp : 1000, maxHp: 1000, chakra, maxChakra: 100,
        minAtk: 80, maxAtk: 80, hit: 0, dodge: 0, petId: null, infiniteChakra: false,
        speed: team === side ? 8 : 1, skills: team === caster ? ['static_field'] : [],
      });
      let labels, fieldX;
      const ctx = new Proxy({
        fillText(t) { labels.push(t); },
        ellipse(x) { if (this.strokeStyle === '#92f4ff') fieldX = x; },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      banner = null;
      BattleStage({ title: 'static field', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 55; frame++) {
        labels = [];
        fieldX = undefined;
        globalThis.stageHooks.hits = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 37) continue;
        const where = [side, hp, chakra, frame].join('/');
        const active = cast && frame >= 38;
        assert.equal(hud[caster].chakra, active ? chakra - 36 : chakra, where);
        assert.equal(hud[side].hp, active ? hp - loss : hp, where);
        assert.equal(hud[caster].hp < 1000, frame >= 45, where);
        assert.equal(hud.loss[side], active && frame < 50 ? loss : 0, where);
        assert.equal(globalThis.stageHooks.hits.includes(side), active && loss > 0 && frame < 50, where);
        assert.equal(banner?.side, active ? caster : undefined, where);
        const notice = loss ? '静电结界 -' + loss : '静电结界 · 生命未减少';
        assert.deepEqual(labels.filter(t => t.includes('静电结界')), active ? [notice] : [], where);
        assert.equal(fieldX, active ? globalThis.stageHooks[side + 'X'] : undefined, where);
      }
    }
  }
  console.log('Static Field contact, movement, HP floor and insufficient chakra passed on both sides');

  // Opening flashes spend chakra at launch and land sequentially in speed order.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['both', 'cap', 'floor', 'no cast']) {
      Math.random = () => 0;
      const hp = mode === 'floor' ? 1 : mode === 'cap' ? 5000 : 1000;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: team === side ? 1000 : hp, maxHp: 5000, minAtk: 100, maxAtk: 100,
        chakra: mode === 'no cast' ? 34 : 100, maxChakra: 100, infiniteChakra: false,
        speed: team === side ? 8 : 1, petId: null,
        skills: team === side || mode === 'both' ? ['flying_thunder_god'] : [],
      });
      let labels, streak;
      const ctx = new Proxy({
        fillText(t) { labels.push(t); },
        moveTo(x) { if (this.strokeStyle === '#ffed91') streak = x; },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'flash', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 37; frame++) {
        labels = [];
        streak = undefined;
        globalThis.stageHooks.hits = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 19) continue;
        const where = [side, mode, frame].join('/');
        const cast = mode !== 'no cast';
        const loss = !cast || mode === 'floor' ? 0 : mode === 'cap' ? 350 : 200;
        assert.equal(hud[side].chakra, cast ? 65 : 34, where);
        assert.equal(hud[side].atb, cast ? 25 : 0, where);
        if (mode === 'both') {
          assert.equal(hud[target].chakra, frame < 25 ? 100 : 65, where);
          assert.equal(hud[target].atb, frame < 25 ? 0 : 25, where);
        }
        const strikes = Number(loss > 0 && frame >= 25) + Number(mode === 'both' && frame >= 31);
        assert.equal(labels.filter(t => t === `飞雷神闪击 -${loss}!`).length, strikes, where);
        assert.equal(hud[target].hp, hp - (frame >= 25 ? loss : 0), where);
        assert.equal(hud[side].hp, mode === 'both' && frame >= 31 ? 800 : 1000, where);
        assert.equal(globalThis.stageHooks.hits.includes(target), loss > 0 && frame >= 25 && frame < 37, where);
        assert.equal(labels.includes('飞雷神闪击 -0!'), false, where);
        assert.equal(labels.includes('飞雷神 · 生命未减少'), mode === 'floor' && frame >= 25, where);
        const from = side === 'left' ? 215 : 645;
        const reverse = mode === 'both' && frame >= 25;
        const t = (frame - (reverse ? 25 : 19)) / 6;
        const start = reverse ? 860 - from : from;
        assert.equal(streak, cast && t < 1 ? start + (860 - 2 * start) * t : undefined, where);
      }
    }
  }
  console.log('Flash opening order, flight, cap, HP floor and failed cast passed on both sides');

  for (const side of ['left', 'right']) {
    const other = side === 'left' ? 'right' : 'left';
    Math.random = () => 0;
    const make = team => ({
      ...buildEnemyFighter(getLasNochesEnemy(1), team),
      hp: 1000, maxHp: 1000, minAtk: 100, maxAtk: 100,
      chakra: 200, maxChakra: 200, infiniteChakra: false, speed: team === side ? 8 : 1, petId: null,
      skills: ['sunset', 'mist_hide', 'liquor', 'cursed_seal', 'flying_thunder_god'],
    });
    const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
    BattleStage({ title: 'openers', bgType: 'forest_arena', initialSpeed: 1,
      leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
    canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
    for (let frame = 1; frame <= 37; frame++) {
      nextFrame(frame * 1000 / 60);
      if (frame < 19) continue;
      for (const team of [side, other]) {
        const active = team === side || frame >= 25;
        const incoming = team === other || frame >= 25;
        const f = hud[team];
        const where = [side, team, frame].join('/');
        assert.equal(f.chakra, active ? 64 : 200, where);
        assert.equal(f.hp, frame >= (team === side ? 31 : 25) ? 800 : 1000, where);
        assert.equal(f.status.sunset, active, where);
        assert.equal(f.status.mistTurns, active ? 5 : 0, where);
        assert.equal(f.status.cursedSeal, active, where);
        assert.equal(f.status.drunkTurns, incoming ? 4 : 0, where);
        const pills = globalThis.stageHooks.badges(f).map(p => p.label);
        for (const label of ['日落双倍', '雾隐+闪', '天之咒印']) {
          assert.equal(pills.includes(label), active, where + label);
        }
        assert.equal(pills.includes('醉酒'), incoming, where);
      }
    }
  }
  console.log('Opening status badges follow each cast before flash damage on both sides');

  // The waterfall interrupts only a connected strike. Its cast is not a second hit.
  for (const side of ['left', 'right']) {
    const caster = side === 'left' ? 'right' : 'left';
    for (const mode of ['substitution', 'prayer', 'miss', 'hit', 'mud_wall']) {
      const rolls = [0, mode === 'miss' ? .999 : 0, 0, .99, .99, 0];
      Math.random = () => rolls.shift() ?? 0;
      const defense = ['substitution', 'prayer', 'mud_wall'].includes(mode) ? [mode] : [];
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 1000, maxHp: 1000, chakra: 100, maxChakra: 100, infiniteChakra: false,
        minAtk: 100, maxAtk: 100, def: 0, hit: 0, dodge: 0, petId: null,
        speed: team === side ? 8 : 1, skills: team === side ? defense : ['giant_waterfall'],
      });
      let labels;
      const ctx = new Proxy({ fillText(t) { labels.push(t); } },
        { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'waterfall', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      const damage = mode === 'hit' ? 135 : mode === 'mud_wall' ? 47 : 0;
      for (let frame = 1; frame <= 45; frame++) {
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, mode, frame].join('/');
        assert.equal(hud[side].hp, 1000 - damage, where);
        assert.equal(labels.includes('眩晕跳过!'), damage > 0, where);
        assert.equal(hud[caster].chakra, 60, where);
        assert.equal(labels.some(t => t.includes('大瀑布')), true, where);
        assert.equal(labels.some(t => t.includes('MISS')), mode === 'miss', where);
        if (frame === 38) {
          assert.deepEqual(labels.filter(t => /-\d/.test(t) && !t.includes('反震')), damage ? ['-' + damage] : [], where);
        }
        if (frame === 45 && !damage) assert.ok(hud[caster].hp < 1000, where);
      }
    }
  }
  console.log('Waterfall interruption, miss, interception and mitigation passed on both sides');

  // Mud slows the next gauge fill but must not grant paralysis accuracy.
  for (const side of ['left', 'right']) {
    const caster = side === 'left' ? 'right' : 'left';
    for (const mode of ['mud', 'both', 'cleanse', 'no cast']) {
      const make = team => {
        const fighter = buildEnemyFighter(getLasNochesEnemy(1), team);
        if (team === side && mode === 'both') fighter.status.paralyzeTurns = 2;
        return {
          ...fighter, hp: 5000, maxHp: 5000, hit: 0, dodge: 0, petId: null,
          chakra: mode === 'no cast' ? 29 : 100, maxChakra: 100, infiniteChakra: false,
          speed: team === caster ? 7 : mode === 'both' ? 8 / .72 : 8,
          skills: team === caster ? ['mud_river'] : mode === 'cleanse' ? ['tailed_beast_heart'] : [],
        };
      };
      Math.random = () => 0;
      let labels;
      const ctx = new Proxy({ fillText(t) { labels.push(t); } },
        { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'mud river', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 63; frame++) {
        if (frame === 55) Math.random = () => .95; // Misses 88% base accuracy, hits with paralysis.
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, mode, frame].join('/');
        const slowed = mode === 'mud' || mode === 'both';
        const badges = globalThis.stageHooks.badges(hud[side]).map(p => p.label);
        assert.equal(hud[caster].chakra, mode === 'no cast' ? 29 : 70, where);
        assert.equal(badges.includes('麻痹'), mode === 'both', where);
        assert.equal(badges.includes('泥沼减速'), slowed, where);
        assert.equal(hud[side].status.mudTurns, slowed ? (frame < 45 ? 2 : 1) : 0, where);
        const expected = frame < 56 ? 12 : 12 + (mode === 'mud' ? 80.64 : 112);
        assert.ok(Math.abs(hud[side].atb - expected) < .001, where);
        if (frame === 63) assert.equal(hud[side].hp < 5000, mode === 'both', where);
      }
      // The faster rival can act again before the slowed fighter.
      for (let frame = 64; frame <= 105; frame++) nextFrame(frame * 1000 / 60);
      assert.equal(hud[side].status.mudTurns, 0, side + mode);
      assert.ok(!globalThis.stageHooks.badges(hud[side]).some(p => p.label === '泥沼减速'));
    }
  }
  console.log('Mud slow, independent dodge, paralysis and cleanse passed on both sides');

  // Lotus reduces the user's defense at contact, before the optional wind follow-up.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['combo', 'hit', 'miss', 'prayer']) {
      const rolls = [0, mode === 'miss' ? .999 : 0, 0, .99, .99, 0, 0, 0, .99, .99];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, minAtk: 100, maxAtk: 100, def: 500, defBreak: 0,
        hit: 0, dodge: 0, chakra: 100, petId: null, speed: team === side ? 8 : 7,
        skills: team === side ? (mode === 'combo' ? ['lotus', 'gale_palm'] : ['lotus'])
          : mode === 'prayer' ? ['prayer'] : [],
      });
      let labels, noticeX;
      const ctx = new Proxy({ fillText(t, x) {
        labels.push(t);
        if (t.includes('自身防御降低')) noticeX = x;
      } },
        { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'lotus defense', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 83; frame++) {
        if (frame === 55) rolls.splice(0, rolls.length, 0, 0, .99, .99);
        labels = [];
        noticeX = undefined;
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, mode, frame].join('/');
        const active = mode !== 'miss' && frame >= 45 && frame < 82;
        const weakened = team => globalThis.stageHooks.badges(hud[team]).some(p => p.label === '防御降低20%');
        assert.equal(hud[side].status.weakDefTurns > 0, active, where);
        assert.equal(weakened(side), active, where);
        assert.equal(weakened(target), false, where);
        if (frame <= 51) assert.equal(labels.includes('莲华 · 自身防御降低20%'), active, where);
        if (active && frame <= 55) {
          assert.ok(Math.abs(noticeX - globalThis.stageHooks[side + 'X']) <= 22.01, where);
        }
        if (frame === 63) assert.equal(hud[side].hp, active ? 4920 : 4925, where);
      }
    }
  }
  console.log('Lotus defense timing, follow-up, miss, shield and expiry passed on both sides');
  // Quickstep accelerates the gauge at the last contact, without guaranteeing priority.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['rival', 'wind', 'miss', 'full', 'no cast']) {
      const rolls = [mode === 'no cast' ? .999 : 0, mode === 'miss' ? .999 : 0];
      Math.random = () => rolls.shift() ?? 0;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, maxChakra: 100, hit: 0, dodge: 0,
        petId: null, infiniteChakra: false, speed: team === side ? (mode === 'full' ? 15 : 8) : mode === 'rival' ? 7.9 : 1,
        skills: team === side ? (mode === 'wind' ? ['quickstep', 'gale_palm'] : ['quickstep']) : [],
      });
      let labels;
      const ctx = new Proxy({ fillText(t) { labels.push(t); } },
        { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'quickstep', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 56; frame++) {
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, mode, frame].join('/');
        const finish = mode === 'wind' ? 51 : 45;
        const gain = mode === 'wind' ? 73 : 85;
        assert.equal(labels.some(t => t.includes('二连动')), false, where);
        const notice = mode === 'full' ? '瞬步 行动条已满' : '瞬步 行动条 +' + gain;
        const settled = frame >= finish && mode !== 'no cast';
        assert.deepEqual(labels.filter(t => t.startsWith('瞬步 行动条')), settled ? [notice] : [], where);
        if (frame < 56) {
          const start = mode === 'full' ? 110 : 12;
          const end = mode === 'wind' || mode === 'full' ? 100 : 97;
          assert.equal(hud[side].atb, settled ? end : start, where);
          if (mode === 'no cast') assert.equal(hud[target].atb, 14, where);
          assert.equal(hud[target].hp < 5000, mode !== 'miss' && frame >= 45, where);
        } else if (mode === 'rival') {
          assert.equal(globalThis.stageHooks.attacker, target, where);
        }
      }
    }
  }
  console.log('Quickstep gauge at finish, cap, rival priority, miss and failed cast passed');

  // The follow-up must not overwrite the fireball cast while it is in flight.
  for (const side of ['left', 'right']) {
    Math.random = () => 0;
    const make = team => ({
      ...buildEnemyFighter(getLasNochesEnemy(1), team),
      name: team, hp: 50000, maxHp: 50000, chakra: 100, petId: null,
      speed: team === side ? 8 : 1, skills: team === side ? ['fireball', 'thunderfall'] : [],
    });
    const target = side === 'left' ? 'right' : 'left';
    let lightning, labels, fireX, fireHp;
    const ctx = new Proxy({
      createRadialGradient(x, y, radius) {
        if (radius === 4) fireX = x;
        return { addColorStop() {} };
      },
      stroke() { if (this.strokeStyle === '#d2f5ff') lightning = true; },
      fillText(text) { labels.push(text); },
    }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
    banner = null;
    BattleStage({ title: 'cast order', bgType: 'forest_arena', initialSpeed: 1,
      leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
    canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
    for (let frame = 1; frame <= 55; frame++) {
      labels = [];
      lightning = false;
      fireX = undefined;
      nextFrame(frame * 1000 / 60);
      if (frame < 38) continue;
      const contact = frame >= 51;
      const where = side + ' frame ' + frame;
      const from = side === 'left' ? 215 : 645;
      const to = 860 - from;
      assert.equal(fireX, from + (to - from) * Math.min(1, (frame - 38) / 13), where);
      assert.equal(banner?.side, side, where);
      assert.match(banner.text, contact ? /落雷/ : /豪火球/, where);
      // Fireball costs 38 at launch. Thunderfall costs 28 at its own cast.
      assert.equal(hud[side].chakra, contact ? 34 : 62, where);
      assert.equal(hud[target].chakra, 100, where);
      assert.equal(hud[target].hp < 50000, contact, where);
      const struck = frame >= 54;
      if (frame === 51) fireHp = hud[target].hp;
      if (contact) assert.equal(hud[target].hp < fireHp, struck, where);
      assert.equal(lightning, struck, where);
      assert.equal(hud[target].status.paralyzeTurns, struck ? 1 : 0, where);
      assert.equal(labels.some(t => t.includes('麻痹 1回合')), struck, where);
      assert.equal(labels.includes('落雷追击'), contact, where);
      assert.equal(labels.filter(t => /-\d+/.test(t)).length, Number(contact) + Number(struck), where);
    }
  }
  console.log('Fireball and lightning cue order passed in both directions');

  // A follow-up wind blade leaves the actor on primary contact, including
  // when the primary projectile used most of this tick's travel time.
  for (const side of ['left', 'right']) {
    for (const fire of [false, true]) {
      for (const hit of [true, false]) {
        const rolls = [...(fire ? [0] : []), 0, 0, .99, .99, 0, hit ? 0 : .99];
        Math.random = () => rolls.shift() ?? .99;
        const skills = fire ? ['fireball', 'gale_palm'] : ['gale_palm'];
        const make = team => ({
          ...buildEnemyFighter(getLasNochesEnemy(1), team),
          hp: 50000, maxHp: 50000, chakra: 100, hit: 0, dodge: 0, petId: null,
          speed: team === side ? 8 : 1, skills: team === side ? skills : [],
        });
        let windX, labels;
        const ctx = new Proxy({
          ellipse(x, y, rx, ry, angle, start, end) {
            if (end === 1.8 && this.strokeStyle === 'rgba(77, 208, 225, 0.85)') windX = x;
          },
          fillText(text) { labels.push(text); },
        }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
        BattleStage({ title: 'wind', bgType: 'forest_arena', initialSpeed: 1,
          leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
        canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
        const launch = fire ? 51 : 45;
        const contact = fire ? 54 : 51;
        const target = side === 'left' ? 645 : 215;
        const origin = target + (side === 'left' ? -1 : 1) * (fire ? 430 : 100);
        for (let frame = 1; frame <= contact; frame++) {
          windX = undefined;
          labels = [];
          nextFrame(frame * 1000 / 60);
          const where = [side, fire, hit, frame].join('/');
          const progress = (frame - launch) / (contact - launch);
          assert.equal(windX, frame < launch ? undefined : origin + (target - origin) * progress, where);
          assert.equal(labels.includes('烈风掌追击'), frame >= launch, where);
          assert.equal(labels.some(t => t.includes('MISS')), !hit && frame === contact, where);
          assert.equal(labels.filter(t => /-\d+/.test(t)).length,
            Number(frame >= launch) + Number(hit && frame === contact), where);
        }
      }
    }
  }
  console.log('Gale Palm launch and contact passed in both directions');

  // A later pet strike must not hold back either fighter's action gauge.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const speed of [1, 3]) {
      Math.random = () => 0;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, hit: 0, dodge: 0,
        speed: team === side ? 8 : speed, skills: team === side ? ['great_strength', 'gale_palm'] : [],
        petId: team === side ? 'vulture_pet' : null,
      });
      let labels, boxes;
      const ctx = new Proxy({
        // Approximate full-width CJK and half-width ASCII, including the stroke.
        measureText(text) {
          const size = parseInt(this.font.split(' ')[1]);
          return { width: [...text].reduce((w, c) => w + (c.charCodeAt(0) < 128 ? .55 : 1) * size, 0) };
        },
        fillText(t, x, y) {
          labels.push(t);
          if (this.strokeStyle !== 'rgba(12, 12, 18, 0.9)') return;
          const w = this.measureText(t).width + 4;
          const h = parseInt(this.font.split(' ')[1]) + 4;
          boxes.push({ t, x, y, w, h });
        },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'gauges', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      let hp = 5000, lastLoss = 0;
      for (let frame = 1; frame <= 99; frame++) {
        labels = [];
        boxes = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 37) continue;
        const where = [side, speed, frame].join('/');
        if (frame === 54) assert.equal(boxes.length, 6, where);
        if (frame === 73) assert.ok(boxes.length > 6, where);
        for (const [index, box] of boxes.entries()) {
          assert.ok(box.x >= box.w / 2 && box.x + box.w / 2 <= 860 && box.y >= box.h / 2, where);
          for (const other of boxes.slice(0, index)) {
            assert.ok(Math.abs(box.x - other.x) >= (box.w + other.w) / 2 ||
              Math.abs(box.y - other.y) >= (box.h + other.h) / 2,
              where + ' ' + JSON.stringify([box, other]));
          }
        }
        if (frame > 55) continue;
        const loss = Math.min(25, speed * 14);
        assert.equal(hud[side].atb, frame < 38 ? 0 : frame < 51 ? 12 : 27, where);
        assert.equal(hud[target].atb, frame < 38 ? 0 : speed * 14 - (frame >= 45 ? loss : 0), where);
        assert.equal(labels.includes('行动条 -' + loss), frame >= 45, where);
        assert.equal(hud[target].hp < hp, [45, 51, 54].includes(frame), where);
        if (hp > hud[target].hp) lastLoss = hp - hud[target].hp;
        assert.equal(hud.loss[target], lastLoss, where);
        assert.equal(hud.loss[side], 0, where);
        hp = hud[target].hp;
      }
    }
  }
  console.log('Action gauges update at punch and wind contact before pet strike');

  // A CSS width transition would keep moving during a paused simulation.
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8');
  const hpRule = css.match(/\.bar-fill\.hp\s*\{[^}]*\}/)?.[0];
  assert.ok(hpRule);
  assert.doesNotMatch(hpRule, /transition[^:]*:[^;}]*(?:width|all)/);

  // Paused wall time must not consume the hit marker, even at 4x.
  for (const speed of [1, 2, 4]) {
    const hooks = globalThis.stageHooks;
    hooks.paused = true;
    const make = side => ({
      ...buildEnemyFighter(getLasNochesEnemy(1), side),
      hp: 5000, maxHp: 5000, speed: side === 'left' ? 8 : 1, skills: [], petId: null,
    });
    const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
    BattleStage({ title: 'step', bgType: 'forest_arena', initialSpeed: speed,
      leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
    canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
    let now = 0;
    for (let frame = 1; frame <= 57; frame++) {
      hooks.steps.current++;
      nextFrame(now += 16);
      if (frame < 37) continue;
      const started = frame < 38 ? 0 : frame < 56 ? 1 : 2;
      const gauges = [12 * started, 14 * started];
      assert.deepEqual([hud.left.atb, hud.right.atb], gauges, [speed, frame].join('/'));
      if (frame < 45) assert.equal(hud.right.hp, 5000);
      const expected = frame >= 45 && frame < 57 ? 5000 - hud.right.hp : 0;
      if (frame === 45) assert.ok(expected > 0);
      assert.equal(hud.loss.right, expected);
      nextFrame(now += 1000);
      assert.deepEqual([hud.left.atb, hud.right.atb], gauges);
      assert.equal(hud.loss.right, expected);
    }
    hooks.paused = false;
  }
  console.log('Swing gauges and damage segment follow simulation frames at all paused speeds');

  // Show both sides of the chakra transfer only on a connected follow-up.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['hit', 'miss', 'prayer', 'substitution']) {
      const defense = ['prayer', 'substitution'].includes(mode) ? [mode] : [];
      const rolls = [0, 0, .99, .99, ...(defense.length ? [.99] : []), 0, mode === 'miss' ? .999 : 0];
      Math.random = () => rolls.shift() ?? 0;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, hit: 0, dodge: 0, petId: null, infiniteChakra: false,
        chakra: team === side ? 100 : 200, maxChakra: team === side ? 100 : 200,
        speed: team === side ? 8 : 1, skills: team === side ? ['earth_prison'] : defense,
      });
      const labels = new Map();
      const ctx = new Proxy({
        fillText(text, x) { labels.set(text, x); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'earth', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 54; frame++) {
        labels.clear();
        nextFrame(frame * 1000 / 60);
        if (frame < 44) continue;
        const where = [side, mode, frame].join('/');
        const landed = mode === 'hit' && frame >= 45;
        assert.equal(labels.has('-24查克拉'), landed, where);
        assert.equal(labels.has('+15查克拉'), landed, where);
        if (landed) {
          assert.equal(hud[target].chakra, 176, where);
          assert.equal(hud[side].chakra, 100, where);
          assert.equal(labels.get('-24查克拉'), globalThis.stageHooks[target + 'X'], where);
          assert.equal(labels.get('+15查克拉'), globalThis.stageHooks[side + 'X'], where);
        }
      }
    }
  }
  console.log('Earth prison actual chakra loss and recovery passed');

  // Trigger only the second defense roll, so the opening slash still lands.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['hit', 'miss', 'prayer', 'substitution', 'pet', 'ranged']) {
      const ranged = mode === 'ranged';
      const launch = ranged ? 51 : 45;
      const contact = ranged ? 54 : 51;
      const defense = ['prayer', 'substitution'].includes(mode) ? [mode] : [];
      const rolls = [...(ranged ? [0] : []), 0, 0, .99, .99, ...(defense.length ? [.99] : []), 0, mode === 'miss' ? .999 : 0];
      Math.random = () => rolls.shift() ?? 0;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, hit: 0, dodge: 0,
        speed: team === side ? 8 : 1, skills: team === side ? (ranged ? ['fireball', 'puppet'] : ['puppet']) : defense,
        petId: team === side && mode === 'pet' ? 'vulture_pet' : null,
      });
      let tip, splash, labels, afterOpener, afterDart;
      const ctx = new Proxy({
        arc(x, y, r) {
          if (this.fillStyle === '#d1ff72' && r === 3) tip = x;
          if (this.strokeStyle === '#a7ee57') splash = true;
        },
        fillText(t) { labels.push(t); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'puppet', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 54; frame++) {
        labels = [];
        tip = undefined;
        splash = false;
        nextFrame(frame * 1000 / 60);
        if (frame < 44) continue;
        const where = [side, mode, frame].join('/');
        const landed = (mode === 'hit' || mode === 'pet' || ranged) && frame >= contact;
        const { hp, status } = hud[target];
        assert.equal(hp < 5000, frame >= launch, where);
        assert.equal(status.poisonTurns, landed ? 3 : 0, where);
        assert.equal(labels.some(t => t.includes('剧毒')), landed, where);
        assert.equal(labels.some(t => t.includes('MISS')), mode === 'miss' && frame >= 51, where);
        assert.equal(splash, landed, where);
        const start = side === 'left' ? (ranged ? 215 : 545) : (ranged ? 645 : 315);
        const end = side === 'left' ? 645 : 215;
        assert.equal(tip, frame >= launch && frame < contact ? start + (end - start) * ((frame - launch) / (contact - launch)) : undefined, where);
        if (frame === launch) afterOpener = hp;
        if (frame >= launch) assert.equal(hp < afterOpener, landed, where);
        if (frame === contact) afterDart = hp;
        if (frame > contact) assert.equal(hp < afterDart, mode === 'pet' && frame === 54, where);
      }
    }
  }
  console.log('Puppet dart, poison, interception and pet sequence passed');

  // Immunity must suppress both the reflected popup and the attacker's shake.
  for (const fire of [false, true]) {
    Math.random = () => 0;
    const make = side => ({
      ...buildEnemyFighter(getLasNochesEnemy(1), side),
      hp: side === 'left' ? 3 : 5000, maxHp: 5000, chakra: 100, petId: null,
      speed: side === 'left' ? 8 : 1, minAtk: 500, maxAtk: 500,
      skills: side === 'right' ? ['mud_wall'] : fire ? ['fireball'] : [],
    });
    let labels;
    const ctx = new Proxy({
      fillText(text, x) { labels.push({ text, x }); },
    }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
    BattleStage({ title: 'wall', bgType: 'forest_arena', initialSpeed: 1,
      leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
    canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
    const contact = fire ? 51 : 45;
    for (let frame = 1; frame <= contact; frame++) {
      labels = [];
      globalThis.stageHooks.hits = [];
      nextFrame(frame * 1000 / 60);
      const reflected = !fire && frame === contact;
      assert.equal(labels.some(p => p.text.includes('土流壁') && p.x > 430), frame === contact);
      assert.deepEqual(labels.filter(p => p.text.includes('反震')).map(p => p.text), reflected ? ['反震 -2'] : []);
      assert.equal(globalThis.stageHooks.hits.includes('left'), reflected);
      assert.equal(globalThis.stageHooks.hits.includes('right'), frame === contact);
    }
  }
  console.log('Mud Wall mitigation and reflection cues passed');

  const { dashOffset } = await server.ssrLoadModule('/src/engine/battleClock.ts');
  // A counter starts when the defender takes the slash, then reaches the
  // retreating attacker six frames later. A miss travels but cannot shake.
  for (const side of ['left', 'right']) {
    for (const [counter, hit] of [['balsam', true], ['balsam', false], ['windstorm_array', true]]) {
      const wind = counter === 'windstorm_array';
      const rolls = [0, 0, .99, .99, 0, hit ? 0 : .99];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, hit: 0, dodge: 0, petId: null,
        speed: team === side ? 8 : 1, skills: team === side ? [] : [counter],
      });
      let projectileX, labels;
      const ctx = new Proxy({
        createRadialGradient(x, y, radius) {
          if (!wind && radius === 4) projectileX = x;
          return { addColorStop() {} };
        },
        ellipse(x, y, rx, ry, angle, start, end) {
          if (wind && end === 1.8 && this.strokeStyle === '#ffc66a') projectileX = x;
        },
        fillText(text) { labels.push(text); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'counter', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      const from = side === 'left' ? 645 : 215;
      const to = 860 - from + (side === 'left' ? 1 : -1) * dashOffset(13);
      for (let frame = 1; frame <= 51; frame++) {
        globalThis.stageHooks.hits = [];
        projectileX = undefined;
        labels = [];
        nextFrame(frame * 1000 / 60);
        const where = [side, counter, hit, frame].join('/');
        const caster = side === 'left' ? 'right' : 'left';
        if (frame >= 38) {
          assert.equal(hud[caster].chakra, frame < 45 ? 100 : wind ? 70 : 82, where);
          assert.equal(hud[side].hp < 5000, hit && frame === 51, where);
        }
        assert.equal(projectileX, frame < 45 ? undefined : from + (to - from) * ((frame - 45) / 6), where);
        assert.equal(labels.some(t => t.includes(wind ? '风沙阵' : '凤仙火')), frame >= 45, where);
        assert.equal(labels.filter(t => /-\d+/.test(t)).length,
          Number(frame >= 45) + Number(hit && frame === 51), where);
        assert.equal(labels.some(t => t.includes('MISS')), !hit && frame === 51, where);
        assert.equal(globalThis.stageHooks.hits.includes(side), hit && frame === 51, where);
      }
    }
  }
  console.log('Balsam and Windstorm counter cues passed in both directions');

  // Recovery before a melee attack must reach the HUD before the slash.
  Math.random = () => 0;
  const makeHealer = side => ({
    ...buildEnemyFighter(getLasNochesEnemy(1), side),
    hp: side === 'left' ? 997 : 1000, maxHp: 1000, chakra: 100, petId: null,
    speed: side === 'left' ? 8 : 1, skills: side === 'left' ? ['tailed_beast_heart'] : [],
  });
  let labels;
  const ctx = new Proxy({
    fillText(text) { labels.push(text); },
  }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
  const blindedHealer = makeHealer('left');
  Object.assign(blindedHealer.status, { blindTurns: 2, drunkTurns: 2, paralyzeTurns: 2 });
  blindedHealer.speed = 11; // Still acts on frame 38 with paralysis.
  BattleStage({ title: 'heal', bgType: 'forest_arena', initialSpeed: 1,
    leftTeam: [blindedHealer], rightTeam: [makeHealer('right')], onComplete: () => assert.fail('early finish') });
  canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
  for (let frame = 1; frame <= 45; frame++) {
    labels = [];
    nextFrame(frame * 1000 / 60);
    if (frame < 37) continue;
    for (const key of ['blindTurns', 'drunkTurns', 'paralyzeTurns']) {
      assert.equal(hud.left.status[key], frame < 38 ? 2 : 0, key);
    }
    assert.equal(hud.left.hp, frame < 38 ? 997 : 1000);
    assert.equal(labels.includes('尾兽之心 +3'), frame >= 38);
    assert.equal(hud.right.hp < 1000, frame >= 45);
    if (frame >= 38) assert.match(banner.text, /尾兽之心/);
  }
  console.log('Recovery popup and HUD timing passed');

  const beforeCleanseRandom = Math.random;
  // A cleanse must remove old badges before a queued dart can apply fresh poison.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const dartHits of [false, true]) {
      const rolls = [0, 0, .99, .99, 0, 0, dartHits ? 0 : .999];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => {
        const fighter = makeHealer(team);
        if (team === target) Object.assign(fighter.status, {
          drunkTurns: 2, poisonTurns: 2, mudTurns: 2, paralyzeTurns: 2, blindTurns: 2, mirageTurns: 2,
          doubleChakraTurns: 1,
        });
        return { ...fighter, hp: 800, maxHp: 1000, def: 0, minAtk: 100, maxAtk: 100,
          hit: 0, dodge: 0, speed: team === side ? 8 : 1, chakra: 300, maxChakra: 300,
          skills: team === side ? ['puppet'] : ['pre_healing'] };
      };
      BattleStage({ title: 'cleanse before dart', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 52; frame++) {
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 44) continue;
        const where = [side, dartHits, frame].join('/');
        const status = hud[target].status;
        const poisoned = dartHits && frame >= 51;
        assert.equal(labels.some(t => t.includes('阴愈净化')), frame >= 45, where);
        assert.equal(status.doubleChakraTurns, 1, where);
        assert.equal(status.poisonTurns, poisoned ? 3 : frame < 45 ? 2 : 0, where);
        for (const key of ['mudTurns', 'paralyzeTurns', 'drunkTurns', 'blindTurns', 'mirageTurns']) {
          assert.equal(status[key], frame < 45 ? 2 : 0, where + key);
        }
        const pills = globalThis.stageHooks.badges(hud[target]).map(p => p.label);
        assert.equal(pills.includes('剧毒'), frame < 45 || poisoned, where);
        assert.equal(pills.includes('麻痹'), frame < 45, where);
        assert.equal(pills.includes('醉酒'), frame < 45, where);
      }
    }
  }
  Math.random = beforeCleanseRandom;
  console.log('Cleanse before fresh dart poison or dodge passed on both sides');

  // Recovery belongs to the moving fighter, not the empty starting spot.
  for (const side of ['left', 'right']) {
    for (const petId of ['riceball_pet', 'sunflower_pet', 'katsuyu_pet']) {
      for (const hp of [997, 1000]) {
        const make = team => ({
          ...makeHealer(team), hp, speed: team === side ? 8 : 1, skills: [],
          petId: team === side ? petId : null,
        });
        let ringX, textX, slash;
        const canvas = new Proxy({
          arc(x, y, radius, start, end) {
            if (this.strokeStyle === 'rgba(105, 240, 174, 0.85)') ringX = x;
            if (radius === 34 && start === -0.8 && end === 1.3) slash = true;
          },
          fillText(text, x) {
            if (text.includes(hp === 997 ? '+3' : '生命已满')) textX = x;
          },
        }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
        BattleStage({ title: petId, bgType: 'forest_arena', initialSpeed: 1,
          leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
        canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
        for (let frame = 1; frame <= 56; frame++) {
          ringX = textX = undefined;
          slash = false;
          nextFrame(frame * 1000 / 60);
          if (frame < 44) continue;
          const where = [side, petId, hp, frame].join('/');
          const x = globalThis.stageHooks[side + 'X'];
          assert.equal(hud[side].hp, frame < 45 ? hp : 1000, where);
          if (frame < 45) assert.equal(textX, undefined, where);
          else assert.ok(Math.abs(textX - x) <= 22, where + ' popup=' + textX + ' owner=' + x);
          assert.equal(ringX, frame >= 45 && hp < 1000 ? x : undefined, where);
          assert.equal(slash, false, where);
        }
      }
    }
  }
  console.log('Pet recovery follows the owner through dash and return');

  for (const petId of ['bat_pet', 'ice_dragon_pet']) {
    for (const attacker of ['left', 'right']) {
      const target = attacker === 'left' ? 'right' : 'left';
      const make = side => ({
        ...makeHealer(side), hp: 1000, skills: [], speed: side === attacker ? 8 : 1,
        petId: side === attacker ? petId : null, chakra: 3, maxChakra: 100, infiniteChakra: false,
      });
      BattleStage({ title: petId, bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      let afterSlash;
      for (let frame = 1; frame <= 52; frame++) {
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 44) continue;
        const where = [petId, attacker, frame].join('/');
        const landed = frame >= 51;
        const { hp, chakra } = hud[target];
        assert.equal(hp < 1000, frame >= 45, where);
        if (frame === 45) afterSlash = hp;
        if (frame >= 45) assert.equal(hp < afterSlash, landed, where);
        assert.equal(chakra, landed ? 0 : 3, where);
        assert.equal(labels.some(t => t.includes('-3查克拉')), landed, where);
        assert.equal(labels.some(t => /超音波噬咬|龙息烈焰吐息/.test(t)), landed, where);
      }
    }
  }
  console.log('Pet strike and burn follow the slash in both directions');

  // A pending wind follow-up must not defer the chakra bar or leak its damage.
  const makeDrainer = side => ({
    ...makeHealer(side), chakra: side === 'right' ? 3 : 100, maxChakra: 100,
    skills: side === 'left' ? ['eight_trigrams', 'gale_palm'] : [],
  });
  BattleStage({ title: 'drain', bgType: 'forest_arena', initialSpeed: 1,
    leftTeam: [makeDrainer('left')], rightTeam: [makeDrainer('right')], onComplete: () => assert.fail('early finish') });
  canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
  let firstHp;
  for (let frame = 1; frame <= 51; frame++) {
    labels = [];
    nextFrame(frame * 1000 / 60);
    if (frame < 44) continue;
    assert.equal(hud.right.chakra, frame < 45 ? 3 : 0);
    assert.equal(hud.right.status.doubleChakraTurns, frame < 45 ? 0 : 2, 'drain frame ' + frame);
    assert.equal(labels.some(t => t.includes('-3查克拉')), frame >= 45);
    if (frame === 45) firstHp = hud.right.hp;
    if (frame >= 45 && frame < 51) assert.equal(hud.right.hp, firstHp);
    if (frame === 51) assert.ok(hud.right.hp < firstHp);
  }
  console.log('Chakra drain and follow-up timing passed');

  // The cost penalty belongs to the struck fighter, including during the follow-up.
  const costBadge = fighter => globalThis.stageHooks.badges(fighter).find(p => p.label.includes('耗蓝×2'))?.label;
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const outcome of ['combo', 'miss', 'prayer', 'substitution']) {
      const rolls = [0, outcome === 'miss' ? .999 : 0];
      Math.random = () => rolls.shift() ?? 0;
      const defense = ['prayer', 'substitution'].includes(outcome) ? [outcome] : [];
      const make = team => ({
        ...makeHealer(team), hp: 50000, maxHp: 50000, hit: 0, dodge: 0,
        speed: team === side ? 8 : 7, maxChakra: 100,
        skills: team === side ? ['eight_trigrams', 'gale_palm'] : defense,
      });
      BattleStage({ title: 'blocked channels', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      for (let frame = 1; frame <= 51; frame++) {
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, outcome, frame].join('/');
        const active = outcome === 'combo' && frame >= 45;
        assert.equal(costBadge(hud[target]), active ? '耗蓝×2·2回合' : undefined, where);
        assert.equal(costBadge(hud[side]), undefined, where);
        assert.equal(labels.some(t => t.includes('封穴')), active, where);
      }
      if (outcome === 'combo') {
        Math.random = () => .99; // No refresh while the target takes two turns.
        const changes = [costBadge(hud[target])];
        for (let frame = 52; frame <= 360 && changes.at(-1); frame++) {
          labels = [];
          nextFrame(frame * 1000 / 60);
          const badge = costBadge(hud[target]);
          if (badge !== changes.at(-1)) changes.push(badge);
        }
        assert.deepEqual(changes, ['耗蓝×2·2回合', '耗蓝×2·1回合', undefined], side);
      }
    }
  }
  console.log('Double chakra badge at contact, expiry, miss and interception passed');
  // Blindness can start and be cleansed within a single combo.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['normal', 'cleanse', 'miss']) {
      const rolls = [mode === 'miss' ? .999 : 0, 0, .99, .99, 0, 0, 0, 0, .99, .99, 0];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...makeHealer(team), hp: 1000, maxHp: 1000, def: 0, hit: 0, dodge: 0,
        minAtk: 100, maxAtk: 100, speed: team === side ? 8 : 7,
        skills: team === side ? ['darkness_genjutsu', 'gale_palm'] : mode === 'cleanse' ? ['pre_healing'] : [],
      });
      let veil;
      const canvas = new Proxy({
        ellipse(x) { if (this.fillStyle === '#281c49') veil = x; },
        fillText(t) { labels.push(t); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      const badge = team => globalThis.stageHooks.badges(hud[team]).find(p => p.label.startsWith('致盲'))?.label;
      BattleStage({ title: 'blindness', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
      const changes = [];
      for (let frame = 1; frame <= 180; frame++) {
        labels = [];
        veil = undefined;
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, mode, frame].join('/');
        if (frame <= 51) {
          const active = mode !== 'miss' && frame >= 45 && !(mode === 'cleanse' && frame >= 51);
          assert.equal(hud[target].status.blindTurns, active ? 2 : 0, where);
          assert.equal(badge(target), active ? '致盲·2回合' : undefined, where);
          assert.equal(veil, active ? globalThis.stageHooks[target + 'X'] : undefined, where);
          assert.equal(labels.some(t => t.includes('阴愈净化')), mode === 'cleanse' && frame === 51, where);
        }
        assert.equal(badge(side), undefined, where);
        if (changes.at(-1) !== badge(target)) changes.push(badge(target));
      }
      assert.deepEqual(changes, mode === 'miss' ? [] : mode === 'cleanse'
        ? ['致盲·2回合', undefined] : ['致盲·2回合', '致盲·1回合', undefined], side + mode);
    }
  }
  console.log('Blindness contact, cleanse, miss and expiry passed on both sides');
  // A chakra event can still hurt: Death Mirage burns HP even at zero chakra.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['normal', 'empty', 'cleanse', 'miss']) {
      const rolls = [mode === 'miss' ? .999 : 0, 0, .99, .99, 0, 0, 0, 0, .99, .99, 0];
      if (mode === 'cleanse') rolls.push(0, .999); // Puppet launches, then misses.
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...makeHealer(team), hp: 1000, maxHp: 1000, def: 0, hit: 0, dodge: 0,
        minAtk: 100, maxAtk: 100, speed: team === side ? 8 : 7,
        maxChakra: 100, chakra: team === target && mode === 'empty' ? 0 : 100, infiniteChakra: false,
        // Keep another projectile in flight when Pre-Healing cleanses at 51.
        skills: team === side ? (mode === 'cleanse' ? ['death_mirage', 'gale_palm', 'puppet'] : ['death_mirage', 'gale_palm'])
          : mode === 'cleanse' ? ['pre_healing'] : [],
      });
      BattleStage({ title: 'mirage', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
      const changes = [];
      for (let frame = 1; frame <= 180; frame++) {
        labels = [];
        globalThis.stageHooks.hits = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, mode, frame].join('/');
        const turns = hud[target].status.mirageTurns;
        if (mode === 'cleanse' && frame === 54) assert.ok(labels.some(t => t.includes('MISS')), where);
        const badge = globalThis.stageHooks.badges(hud[target]).find(p => p.label.startsWith('奈落'));
        assert.equal(badge?.label, turns ? `奈落·${turns}回合` : undefined, where);
        if (frame <= 55) {
          const active = mode !== 'miss' && frame >= 45 && !(mode === 'cleanse' && frame >= 51);
          assert.equal(turns, active ? 3 : 0, where);
        }
        if (turns !== (changes.at(-1) ?? 0)) changes.push(turns);
        if (frame >= 56 && frame <= 68 && (mode === 'normal' || mode === 'empty')) {
          assert.equal(hud[target].hp, 720, where);
          assert.equal(hud[target].chakra, mode === 'empty' ? 0 : 88, where);
          assert.equal(hud.loss[target], frame < 68 ? 70 : 0, where);
          assert.equal(globalThis.stageHooks.hits.includes(target), frame < 68, where);
          assert.ok(labels.some(t => t.includes('奈落 -70HP')), where);
        }
      }
      assert.deepEqual(changes, mode === 'miss' ? [] : mode === 'cleanse' ? [3, 0] : [3, 2, 1, 0], side + mode);
    }
  }
  console.log('Mirage HP feedback, empty chakra, cleanse and expiry passed in both directions');

  // The net is cast before the swing. Even a successful dodge carries it along.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['hit', 'dodge', 'no cast']) {
      const rolls = [mode === 'no cast' ? .99 : 0, mode === 'dodge' ? .99 : 0];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...makeHealer(team), hp: 5000, maxHp: 5000, hit: 0, dodge: team === target ? 800 : 0,
        speed: team === side ? 8 : 7, maxChakra: 100, infiniteChakra: false,
        skills: team === side ? ['safety_net'] : [],
      });
      let netX, blast;
      const canvas = new Proxy({
        ellipse(x) { if (this.strokeStyle === '#ffd28b') netX = x; },
        arc() { if (this.fillStyle === 'rgba(255, 160, 0, 0.75)') blast = true; },
        fillText(t) { labels.push(t); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'net', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
      const changes = [];
      for (let frame = 1; frame <= 160; frame++) {
        labels = [];
        netX = undefined;
        blast = false;
        nextFrame(frame * 1000 / 60);
        if (frame < 37) continue;
        const where = [side, mode, frame].join('/');
        const active = mode !== 'no cast' && frame >= 38;
        const turns = hud[target].status.netTurns;
        if (frame <= 55) {
          assert.equal(hud[side].chakra, active ? 78 : 100, where);
          assert.equal(labels.some(t => t.includes('天罗地网')), active, where);
          assert.equal(turns, active ? 2 : 0, where);
          assert.equal(hud[target].hp < 5000, frame >= 45 && mode !== 'dodge', where);
        }
        assert.equal(blast, false, where);
        assert.equal(netX, active && frame < 56 ? globalThis.stageHooks[target + 'X'] : undefined, where);
        if (mode === 'dodge' && frame === 45) assert.equal(netX, target === 'left' ? 149 : 711, where);
        assert.equal(hud[side].status.netTurns, 0, where);
        const badge = globalThis.stageHooks.badges(hud[target]).find(p => p.label.startsWith('网缚'));
        assert.equal(badge?.label, turns ? `网缚·${turns}回合` : undefined, where);
        if (turns !== (changes.at(-1) ?? 0)) changes.push(turns);
      }
      assert.deepEqual(changes, mode === 'no cast' ? [] : [2, 1, 0], side + mode);
    }
  }
  console.log('Net cast, dodge tracking, expiry and failed cast passed in both directions');



  // Both seals take effect at contact, before the optional wind follow-up.
  for (const [skill, status, notice, contact, follow] of [
    ['five_elements_seal', 'fiveSealTurns', '禁防反', 45, 51],
    ['reaper_death_seal', 'reaperSealTurns', '禁主动技', 51, 54],
  ]) {
    const ranged = skill === 'reaper_death_seal';
    for (const side of ['left', 'right']) {
      const target = side === 'left' ? 'right' : 'left';
      for (const outcome of ['hit', 'combo', 'miss', 'prayer', 'substitution']) {
        const rolls = [0, outcome === 'miss' ? .999 : 0];
        Math.random = () => rolls.shift() ?? 0;
        const attack = [skill];
        if (outcome === 'combo') attack.push('gale_palm');
        const defense = ['prayer', 'substitution'].includes(outcome) ? [outcome] : [];
        const make = team => ({
          ...makeHealer(team), hp: 5000, maxHp: 5000, hit: 0, dodge: 0,
          speed: team === side ? 8 : 1, skills: team === side ? attack : defense,
        });
        let marks, genericArc, firstHp, tip, bound;
        const canvas = new Proxy({
          arc(x, y, radius, start, end) {
            if (this.fillStyle === '#f7deff' && radius === 6) tip = x;
            if (this.fillStyle === '#ffcf64' && radius === 5) marks++;
            if (radius === 34 && start === -0.8 && end === 1.3) genericArc = true;
          },
          ellipse(x) { if (this.strokeStyle === '#ce92ff') bound = x; },
          fillText(text) { labels.push(text); },
        }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
        BattleStage({ title: 'seal', bgType: 'forest_arena', initialSpeed: 1,
          leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
        canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
        for (let frame = 1; frame <= follow; frame++) {
          labels = [];
          tip = bound = undefined;
          marks = 0;
          genericArc = false;
          nextFrame(frame * 1000 / 60);
          if (frame < 38) continue;
          const where = [skill, side, outcome, frame].join('/');
          const landed = (outcome === 'hit' || outcome === 'combo') && frame >= contact;
          assert.equal(hud[target].hp < 5000, landed, where);
          assert.equal(hud[target].status[status], landed ? 2 : 0, where);
          assert.equal(labels.some(t => t.includes(notice)), landed, where);
          assert.equal(labels.some(t => t.includes('MISS')), outcome === 'miss' && frame >= contact, where);
          assert.equal(marks, landed && !ranged ? 5 : 0, where);
          assert.equal(genericArc, false, where);
          if (ranged) {
            const from = side === 'left' ? 215 : 645;
            const to = 860 - from;
            assert.equal(globalThis.stageHooks[side + 'X'], from, where);
            assert.equal(tip, frame < contact ? from + (to - from) * ((frame - 38) / 13) : undefined, where);
            assert.equal(bound, landed ? to : undefined, where);
          }
          if (frame === contact) {
            if (!ranged) assert.equal(globalThis.stageHooks[side + 'X'], side === 'left' ? 545 : 315, where);
            firstHp = hud[target].hp;
          }
          if (frame > contact) assert.equal(hud[target].hp < firstHp, outcome === 'combo' && frame === follow, where);
        }
      }
    }
  }
  console.log('Palm and ranged seal contact, status, wind follow-up and defenses passed');

  // Palm charge follows the attacker. The discharge only appears on contact.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const outcome of ['hit', 'combo', 'thunderfall', 'miss', 'prayer', 'substitution']) {
      const rolls = [0, outcome === 'miss' ? .999 : 0];
      Math.random = () => rolls.shift() ?? 0;
      const attack = ['chidori'];
      if (outcome === 'combo') attack.push('gale_palm');
      if (outcome === 'thunderfall') attack.push('thunderfall');
      const make = team => ({
        ...makeHealer(team), hp: 5000, maxHp: 5000, hit: 0, dodge: 0,
        speed: team === side ? 8 : 1,
        skills: team === side ? attack
            : ['prayer', 'substitution'].includes(outcome) ? [outcome] : [],
      });
      let palm, discharge, overhead, thrustHp;
      const canvas = new Proxy({
        arc(x) { if (this.fillStyle === '#8efaff') palm = x; },
        stroke() {
          if (this.strokeStyle === '#b1fcff') discharge = true;
          if (this.strokeStyle === '#d2f5ff') overhead = true;
        },
        fillText(text) { labels.push(text); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'thrust', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
      for (let frame = 1; frame <= 48; frame++) {
        labels = [];
        palm = undefined;
        discharge = overhead = false;
        nextFrame(frame * 1000 / 60);
        if (frame < 37) continue;
        const where = [side, outcome, frame].join('/');
        const hit = ['hit', 'combo', 'thunderfall'].includes(outcome) && frame >= 45;
        assert.equal(hud[target].hp < 5000, hit, where);
        assert.equal(hud[target].status.paralyzeTurns, hit ? 2 : 0, where);
        assert.equal(labels.some(t => t.includes('麻痹')), hit, where);
        assert.equal(labels.some(t => t.includes('MISS')), outcome === 'miss' && frame >= 45, where);
        const hand = globalThis.stageHooks[side + 'X'] + (side === 'left' ? 35 : -35);
        assert.equal(palm, frame >= 38 && frame < 45 ? hand : undefined, where);
        assert.equal(discharge, hit, where);
        const second = outcome === 'thunderfall' && frame >= 48;
        if (frame === 45) thrustHp = hud[target].hp;
        if (frame > 45) assert.equal(hud[target].hp < thrustHp, second, where);
        assert.equal(overhead, second, where);
        assert.equal(labels.some(t => t.includes('保留麻痹 2回合')), second, where);
      }
    }
  }
  console.log('Lightning thrust charge, hit, dodge and defenses passed');

  // The ambush closes the gap before damage or life steal becomes visible.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const outcome of ['heal', 'full', 'miss', 'block']) {
      // Cast, accuracy, damage, critical, block.
      const rolls = [0, outcome === 'miss' ? .999 : 0, .5, .999, outcome === 'block' ? 0 : .999];
      Math.random = () => rolls.shift() ?? 0;
      const hp = outcome === 'full' ? 1000 : 997;
      const make = team => ({
        ...makeHealer(team), hp: team === side ? hp : 1000, hit: 0, dodge: 0,
        speed: team === side ? 8 : 1, skills: team === side ? ['assassinate'] : [],
      });
      let edge, ringX, popupX;
      const canvas = new Proxy({
        stroke() { if (this.strokeStyle === (outcome === 'block' ? '#74dfff' : '#dba6ff')) edge = true; },
        arc(x) { if (this.strokeStyle === 'rgba(105, 240, 174, 0.85)') ringX = x; },
        fillText(text, x) {
          if (/暗杀吸血 \+3|暗杀术 · 生命已满/.test(text)) popupX = x;
          labels.push(text);
        },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'ambush', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
      for (let frame = 1; frame <= 55; frame++) {
        labels = [];
        edge = false;
        ringX = popupX = undefined;
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, outcome, frame].join('/');
        const landed = frame >= 45 && outcome !== 'miss';
        const x = globalThis.stageHooks[side + 'X'];
        assert.equal(hud[target].hp < 1000, landed, where);
        assert.equal(hud[side].hp, landed ? 1000 : hp, where);
        if (frame === 45) assert.equal(x, side === 'left' ? 545 : 315, where);
        assert.equal(edge, landed, where);
        assert.equal(labels.some(t => t.includes('MISS')), frame >= 45 && outcome === 'miss', where);
        assert.equal(ringX, landed && hp < 1000 ? x : undefined, where);
        if (landed) assert.ok(Math.abs(popupX - x) <= 22, where);
        else assert.equal(popupX, undefined, where);
      }
    }
  }
  console.log('Ambush contact, life steal and dodge passed in both directions');

  // A medical-school attack should close the gap, never paint a heal ring,
  // and apply both losses only when its edge reaches the opponent.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const hit of [true, false]) {
      const rolls = [0, hit ? 0 : .99];
      Math.random = () => rolls.shift() ?? .99;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, maxChakra: 100, hit: 0, dodge: 0, petId: null,
        speed: team === side ? 8 : 1, skills: team === side ? ['chakra_blade'] : [],
      });
      let ring, edge;
      const canvas = new Proxy({
        stroke() {
          if (this.strokeStyle === 'rgba(105, 240, 174, 0.85)') ring = true;
          if (this.strokeStyle === '#67f5ff') edge = true;
        },
        fillText(text) { labels.push(text); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'scalpel', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
      for (let frame = 1; frame <= 46; frame++) {
        ring = edge = false;
        labels = [];
        globalThis.stageHooks.attacker = null;
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const landed = hit && frame >= 45;
        const where = [side, hit, frame].join('/');
        assert.equal(ring, false, where);
        assert.equal(globalThis.stageHooks.attacker, side, where);
        assert.equal(edge, landed, where);
        assert.equal(hud[target].hp < 5000, landed, where);
        assert.equal(hud[target].chakra, landed ? 80 : 100, where);
        assert.equal(labels.some(t => t.includes('-20查克拉')), landed, where);
        assert.equal(labels.some(t => t.includes('MISS')), !hit && frame >= 45, where);
      }
    }
  }
  console.log('Scalpel hit, drain and dodge passed in both directions');

  // One ice fan at contact. The freeze must remain visible until a later
  // direct hit breaks it, even when the engine resolves both in one tick.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const mode of ['hit', 'miss', 'combo']) {
      const rolls = [0, mode === 'miss' ? .99 : 0];
      Math.random = () => rolls.shift() ?? 0;
      const skills = mode === 'combo' ? ['crystal_blade', 'gale_palm'] : ['crystal_blade'];
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, hit: 0, dodge: 0, petId: null,
        speed: team === side ? 8 : 1, skills: team === side ? skills : [],
      });
      let spikes;
      const canvas = new Proxy({
        fill() { if (this.fillStyle === 'rgba(128, 216, 255, 0.7)') spikes++; },
        fillText(text) { labels.push(text); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      BattleStage({ title: 'ice', bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
      for (let frame = 1; frame <= 52; frame++) {
        spikes = 0;
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const landed = mode !== 'miss' && frame >= 45;
        const thaw = mode === 'combo' && frame >= 51;
        const where = [side, mode, frame].join('/');
        assert.equal(spikes, landed && !thaw ? 5 : 0, where);
        assert.equal(hud[target].hp < 5000, landed, where);
        assert.equal(hud[target].status.frozenTurns, landed && !thaw ? 2 : 0, where);
        assert.equal(labels.includes('结晶冰封 2回合!'), landed && !thaw, where);
        assert.equal(labels.includes('碎冰惊醒!'), thaw, where);
        assert.equal(labels.includes('闪避 MISS!'), mode === 'miss' && frame >= 45, where);
      }
    }
  }
  console.log('Crystal Blade freeze, miss and follow-up thaw passed');

  // Both defenses preserve the incoming action. Prayer must never turn into a log.
  for (const side of ['left', 'right']) {
    const target = side === 'left' ? 'right' : 'left';
    for (const [defense, fire] of [
      ['substitution', false], ['substitution', true], ['prayer', false], ['prayer', true],
    ]) {
      const prayer = defense === 'prayer';
      Math.random = () => 0;
      const make = team => ({
        ...buildEnemyFighter(getLasNochesEnemy(1), team),
        hp: 5000, maxHp: 5000, chakra: 100, infiniteChakra: false, petId: null,
        speed: team === side ? 8 : 1, skills: team === target ? [defense] : fire ? ['fireball', 'gale_palm'] : ['gale_palm'],
      });
      let fireX, shield, heal;
      const canvas = new Proxy({
        createRadialGradient(x, y, radius) {
          if (radius === 4) fireX = x;
          return { addColorStop() {} };
        },
        stroke() {
          if (this.strokeStyle === '#ffda72') shield = true;
          if (this.strokeStyle === 'rgba(105, 240, 174, 0.85)') heal = true;
        },
        fillText(text) { labels.push(text); },
      }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
      banner = null;
      BattleStage({ title: defense, bgType: 'forest_arena', initialSpeed: 1,
        leftTeam: [make('left')], rightTeam: [make('right')], onComplete: () => assert.fail('early finish') });
      canvasRef.current = { width: 860, height: 320, getContext: () => canvas };
      const contact = fire ? 51 : 45;
      const from = side === 'left' ? 215 : 645;
      const hooks = globalThis.stageHooks;
      for (let frame = 1; frame <= 56; frame++) {
        hooks.hits = [];
        hooks.logSide = hooks.attacker = null;
        fireX = undefined;
        shield = heal = false;
        labels = [];
        nextFrame(frame * 1000 / 60);
        if (frame < 38) continue;
        const where = [side, defense, fire, frame].join('/');
        const active = frame >= contact && frame < contact + 5;
        assert.equal(hooks.logSide, !prayer && active ? target : null, where);
        assert.equal(shield, prayer && active, where);
        assert.equal(heal, false, where);
        assert.ok(!labels.some(t => t.includes('烈风掌')), where);
        assert.equal(hud[side].chakra, fire ? 62 : 100, where);
        assert.equal(hud[target].status.invincibleTurns, prayer && frame >= contact ? 1 : 0, where);
        assert.equal(hud[target].hp, 5000, where);
        assert.equal(hud[target].chakra, frame >= contact ? (prayer ? 58 : 68) : 100, where);
        assert.ok(!hooks.hits.includes(target), where);
        assert.equal(labels.some(t => t.includes(prayer ? '祈祷圣光' : '替身木桩')), frame >= contact, where);
        if (frame < contact || (frame === contact && !prayer)) {
          if (fire) assert.equal(fireX, from + (860 - 2 * from) * ((frame - 38) / 13), where);
          else assert.equal(hooks.attacker, side, where);
        }
        if (frame < 56) {
          assert.equal(hud[side].atb, 12, where);
          assert.equal(hud[target].atb, !prayer && frame >= contact ? 44 : 14, where);
        }
        if (frame === contact) assert.equal(banner.side, target, where);
      }
    }
  }
  console.log('Substitution and Prayer intercept melee and fire in both directions');

  // Blocking the bonus attack must not hide the next real hit.
  Math.random = () => 0;
  const makeSub = side => ({
    ...makeHealer(side), hp: 1000, chakra: 100, infiniteChakra: false,
    skills: side === 'left' ? ['detonating_clay'] : ['substitution'],
  });
  BattleStage({ title: 'substitution combo', bgType: 'forest_arena', initialSpeed: 1,
    leftTeam: [makeSub('left')], rightTeam: [makeSub('right')], onComplete: () => assert.fail('early finish') });
  canvasRef.current = { width: 860, height: 320, getContext: () => ctx };
  for (let frame = 1; frame <= 45; frame++) {
    globalThis.stageHooks.logSide = null;
    globalThis.stageHooks.hits = [];
    labels = [];
    nextFrame(frame * 1000 / 60);
    if (frame < 38) continue;
    assert.equal(hud.right.chakra, 68);
    assert.equal(hud.right.hp < 1000, frame === 45);
    assert.equal(globalThis.stageHooks.hits.includes('right'), frame === 45);
    assert.equal(globalThis.stageHooks.logSide, frame < 43 ? 'right' : null);
  }
  console.log('Substitution preserves subsequent attack feedback');

  // Prayer absorbs the bonus strike and the following slash for one cost.
  const protectedFighter = { ...makeSub('right'), skills: ['prayer'] };
  BattleStage({ title: 'prayer combo', bgType: 'forest_arena', initialSpeed: 1,
    leftTeam: [makeSub('left')], rightTeam: [protectedFighter], onComplete: () => assert.fail('early finish') });
  let shieldVisible;
  const wardCanvas = new Proxy({
    stroke() { if (this.strokeStyle === '#ffda72') shieldVisible = true; },
    fillText(text) { labels.push(text); },
  }, { get: (obj, key) => obj[key] ?? (() => ({ addColorStop() {} })) });
  canvasRef.current = { width: 860, height: 320, getContext: () => wardCanvas };
  for (let frame = 1; frame <= 50; frame++) {
    const hooks = globalThis.stageHooks;
    hooks.hits = [];
    hooks.logSide = hooks.attacker = null;
    shieldVisible = false;
    labels = [];
    nextFrame(frame * 1000 / 60);
    if (frame < 38) continue;
    assert.equal(hud.right.chakra, 58);
    assert.equal(hud.right.hp, 1000);
    assert.equal(hud.right.status.invincibleTurns, 1);
    assert.equal(hooks.logSide, null);
    assert.deepEqual(hooks.hits, []);
    if (frame <= 45) assert.equal(hooks.attacker, 'left');
    assert.equal(shieldVisible, frame < 43 || (frame >= 45 && frame < 50));
    assert.equal(labels.includes('祈祷无敌!'), frame >= 45);
  }
  console.log('Prayer preserves the second incoming action without a second cost');
} finally {
  Math.random = random;
  await server.close();
}
