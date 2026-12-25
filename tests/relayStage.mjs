// Run with node tests/relayStage.mjs. Drive the real stage loop with a fixed
// clock and record Canvas calls without needing a display or saved game.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let nextFrame, canvasRef;
globalThis.window = { requestAnimationFrame(fn) { nextFrame = fn; } };
globalThis.Image = class { complete = true; naturalWidth = 100; };
globalThis.stageHooks = {
  useEffect: fn => fn(),
  useEffectEvent: fn => fn,
  useRef(current) {
    const ref = { current };
    if (current === null) canvasRef = ref;
    return ref;
  },
  useState(initial) {
    let value = typeof initial === 'function' ? initial() : initial;
    return [value, update => { value = typeof update === 'function' ? update(value) : update; }];
  },
};
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  plugins: [{
    name: 'stage-test', enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/BattleStage.tsx')) return;
      return code.replace(/import React, (\{[^}]+\}) from 'react';/, 'const $1 = globalThis.stageHooks;')
        .replace('performance.now()', '0')
        .replace('import { drawImpact }', 'import { drawImpact as paintImpact }')
        + '\nfunction drawImpact(...args) { globalThis.stageHooks.impacts++; paintImpact(...args); }';
    },
  }],
});
const random = Math.random;
try {
  const { BattleStage } = await server.ssrLoadModule('/src/components/BattleStage.tsx');
  const { buildEnemyFighter } = await server.ssrLoadModule('/src/engine/battleEngine.ts');
  const { getLasNochesEnemy } = await server.ssrLoadModule('/src/data/worlds.ts');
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
      assert.ok(labels.some(t => t.includes('瞬步')), where + ' surviving actor');
      assert.equal(labels.some(t => /-\d+/.test(t)), !entry, where + ' damage');
      assert.equal(labels.some(t => /击破|战败/.test(t)), !entry, where + ' KO');
      assert.equal(labels.some(t => t.includes('reserve')), entry, where + ' replacement');
      assert.equal(globalThis.stageHooks.impacts, entry ? 0 : 1, where + ' slash');
    }
  }
  console.log('Both relay directions passed');
} finally {
  Math.random = random;
  await server.close();
}
