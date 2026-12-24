import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const load = path => server.ssrLoadModule('/src/' + path + '.ts');
try {
  const { BattleClock, contactFrames, dashOffset } = await load('engine/battleClock');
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
  assert.deepEqual(contactFrames([damage('thunder'), { type: 'dodge' }]), [0, 0]);
  const { createInitialGameState, migrateClassicSave, saveGameToLocal, loadGameFromLocal } = await load('engine/saveSystem');
  const { openArenaJar } = await load('engine/arenaJar');
  const { canUseMaterials, getSynthesisPreview, consumeSynthesisMaterials, computePlayerStats } = await load('engine/statsAndSynth');
  const { generateEquipment, createOutfitItem, createConsumableItem } = await load('data/itemsAndPets');
  const { OUTFIT_MAP } = await load('data/outfits');
  const world = await load('data/worlds');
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
