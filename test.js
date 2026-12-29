'use strict';
const assert = require('assert');
const { createState, createPracticeState, step, ROOM, ROOMS, CFG, FIXED_DT } = require('./game.js');

const IDLE = {
  left: false, right: false, up: false, down: false,
  jumpPressed: false, jumpReleased: false,
  slashPressed: false, bowPressed: false,
  dashPressed: false,
  firePressed: false,
};

function run(state, frames, overrides = {}) {
  for (let i = 0; i < frames; i++) {
    const inp = i === 0
      ? { ...IDLE, ...overrides }
      : { ...IDLE, left: !!overrides.left, right: !!overrides.right, up: !!overrides.up, down: !!overrides.down };
    step(state, inp, FIXED_DT, null);
  }
}

// 1. Variable jump height cuts upward velocity on release
{
  const s = createState();
  step(s, { ...IDLE, jumpPressed: true }, FIXED_DT, null);
  const vyAfterJump = s.player.vy;
  assert(vyAfterJump < -400, 'jump should launch upward');
  step(s, { ...IDLE, jumpReleased: true }, FIXED_DT, null);
  assert(s.player.vy > vyAfterJump * 0.65, 'releasing jump should cut upward velocity');
}

// 2. Down-slash pogo on boss bounces player upward and refreshes air roll
{
  const s = createState();
  s.player.x = s.sentinel.x + 12;
  s.player.y = s.sentinel.y - s.player.h - 10;
  s.player.vy = 180;
  s.player.grounded = false;
  s.player.canAirRoll = false;
  step(s, { ...IDLE, down: true, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.player.slashDir, 'down');
  assert(s.player.vy < -400, 'pogo on boss should bounce player upward');
  assert.strictEqual(s.player.canAirRoll, true, 'pogo should refresh air roll');
}

// 2b. Short dodge-roll covers a compact distance and dodges fireballs
{
  const s = createState();
  const startX = s.player.x;
  s.player.facing = 1;
  s.projectiles.push({
    owner: 'enemy', kind: 'fire',
    x: startX + 32, y: s.player.y + 12, w: 22, h: 22, vx: -340, vy: 0, life: 1,
  });
  step(s, { ...IDLE, dashPressed: true }, FIXED_DT, null);
  assert(s.player.rollTimer > 0, 'roll should activate');
  run(s, 14);
  const dist = s.player.x - startX;
  assert(dist > 45 && dist < 110, `roll should be a short burst, got ${dist.toFixed(1)}px`);
  assert.strictEqual(s.player.hp, s.player.maxHp, 'rolling through fireball should dodge damage');
}

// 3. Bow takes draw time before loosing arrow, crosses pit, damages sentinel, and rolling cancels draw
{
  const s = createState();
  s.player.x = 240;
  s.player.y = 350;
  s.player.facing = 1;
  const startHp = s.sentinel.hp;
  step(s, { ...IDLE, bowPressed: true }, FIXED_DT, null);
  assert(s.player.bowDraw > 0, 'pressing bow should enter draw/reload phase first');
  assert.strictEqual(s.projectiles.length, 0, 'arrow should not spawn before draw finishes');
  run(s, 20); // finish 0.28s draw
  const arrow = s.projectiles.find((pr) => pr.kind === 'arrow');
  assert(arrow, 'arrow should loose once draw completes');
  run(s, 60);
  assert.strictEqual(s.sentinel.hp, startHp - CFG.arrowDamage, 'arrow should cross pit and damage sentinel');

  // Rolling mid-draw cancels draw cleanly
  const s2 = createState();
  step(s2, { ...IDLE, bowPressed: true }, FIXED_DT, null);
  assert(s2.player.bowDraw > 0);
  step(s2, { ...IDLE, dashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s2.player.bowDraw, 0, 'rolling should cancel bow draw');
}

// 4. Hero 3-hit DMC sword combo (step 1 -> 2 -> 3 finisher) builds Style rank and deals finisher bonus
{
  const s = createState();
  s.player.x = s.sentinel.x - 42;
  s.player.y = 350;
  s.player.facing = 1;
  s.sentinel.timer = 5; // keep sentinel passive while checking hero combo chain
  const startHp = s.sentinel.hp;

  // Hit 1
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.player.comboStep, 1);
  assert.strictEqual(s.sentinel.hp, startHp - CFG.slashDamage);
  run(s, 15); // clear hitstop + slashCd within comboWindow

  // Hit 2
  s.player.x = s.sentinel.x - 42;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.player.comboStep, 2);
  run(s, 15);

  // Hit 3 (Finisher deals bonus damage)
  s.player.x = s.sentinel.x - 42;
  const hpBeforeFinisher = s.sentinel.hp;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.player.comboStep, 3);
  assert.strictEqual(s.sentinel.hp, hpBeforeFinisher - (CFG.slashDamage + CFG.slashFinisherBonus), 'combo finisher should deal bonus dmg');
  assert(s.style.hits >= 3, 'combo should increment DMC style hits');

  // Progressive armor damage breaks at <=55% HP in Phase 1
  s.sentinel.hp = Math.ceil(s.sentinel.maxHp * 0.55) + 1;
  run(s, 26);
  s.player.x = s.sentinel.x - 42;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.sentinel.damageStage, 1, 'crossing <=55% HP should crack Phase 1 armor');
  assert(s.debris.length >= 2, 'stage 1 armor break should shed armor shards');
}

// 4b. Boss 3-hit sword combo chains steps 1 -> 2 -> 3 and can be sword-clashed (parried)
{
  const s = createState();
  s.player.x = s.sentinel.x - 64;
  s.player.y = 350;
  s.sentinel.timer = 0.01;
  run(s, 26); // 1 frame idle->windup + 25 frames windup -> next frame enters attack
  assert.strictEqual(s.sentinel.attackType, 'combo', 'close boss should launch sword combo');
  assert.strictEqual(s.sentinel.comboStep, 1);

  // Slash right as boss swings -> CLASH, hero takes 0 damage
  s.player.x = s.sentinel.x - 52;
  s.player.facing = 1;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  run(s, 6);
  assert.strictEqual(s.player.hp, s.player.maxHp, 'sword clash should prevent boss hit damage');
  assert(s.notice.text.includes('CHOQUE'), 'sword clash should display feedback');

  // Let combo chain to Hit 2
  run(s, 35);
  assert(s.sentinel.comboStep >= 2, `boss sword combo should chain to step 2+, got ${s.sentinel.comboStep}`);
}

// 5. Boss roams across the chasm (leaps to left ledge) and also shoots fireballs
{
  const s = createState();
  s.sentinel.timer = 0.01;
  run(s, 95); // windup + fiery leap across chasm to left ledge
  assert(s.sentinel.x < 420, `boss should leap across pit onto left ledge, got x=${s.sentinel.x.toFixed(1)}`);

  // Next off-side cycle launches a fireball
  const s2 = createState();
  s2.sentinel.leapCount = 1;
  s2.sentinel.timer = 0.01;
  run(s2, 45);
  const fire = s2.projectiles.find((pr) => pr.owner === 'enemy' && pr.kind === 'fire');
  assert(fire, 'sentinel should hurl a fireball across the chasm');
  assert(fire.vx < 0);
}

// 6. Music state syncs cleanly across Phase 1 -> Fakeout silence -> Berserker -> Death
{
  const s = createState();
  const modes = [];
  const mockAudio = {
    setMusic: (m) => { if (modes[modes.length - 1] !== m) modes.push(m); },
    slash: () => {}, slashHeavy: () => {}, clash: () => {}, pogo: () => {},
    bowDraw: () => {}, bow: () => {}, fire: () => {}, hit: () => {}, hurt: () => {},
    dash: () => {}, step: () => {}, lavaPop: () => {}, powerup: () => {},
    denied: () => {}, unlockDoor: () => {}, victory: () => {}, dread: () => {},
    roar: () => {}, laugh: () => {},
  };
  step(s, IDLE, FIXED_DT, mockAudio);
  assert.strictEqual(modes[modes.length - 1], 'boss1', 'Phase 1 plays boss1 music');

  // Trigger fake-out silence -> berserk music
  s.sentinel.hp = 1;
  s.player.x = s.sentinel.x - 36;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, mockAudio);
  assert.strictEqual(modes[modes.length - 1], 'none', 'Fakeout cuts music to silence');
  run(s, 180);
  step(s, IDLE, FIXED_DT, mockAudio);
  assert.strictEqual(modes[modes.length - 1], 'berserk', 'Phase 2 triggers Berserker boss music');
}

// 7. Phase 1 defeat sheds all armor & transforms boss into Phase 2 monster -> killing Phase 2 drops Flame Relic
{
  const s = createState();
  assert.strictEqual(s.player.armorTier, 0, 'fresh/R state starts at base armor tier');
  assert.strictEqual(s.player.hasFireRelic, false, 'fresh/R state starts with normal powers');
  assert.strictEqual(s.player.fireTimer, 0);

  // Drop Phase 1 to 0 -> armor explodes & FAKE-OUT victory begins (eyes off, then ignite -> Berserker Phase 2)
  s.sentinel.hp = 1;
  s.player.x = s.sentinel.x - 36;
  s.player.y = 350;
  s.player.facing = 1;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.sentinel.alive, true, 'Phase 1 defeat should enter fakeout, not end fight');
  assert.strictEqual(s.sentinel.state, 'fakeout', 'boss should feign death first');
  assert.strictEqual(s.sentinel.eyesLit, false, 'eyes stay dark during initial fake victory pause');
  assert(s.debris.length >= 5, 'Phase 1 defeat should explode all boss armor');
  assert.strictEqual(s.relic.active, false, 'relic waits until Phase 2 monster is slain');

  // After ~1.6s of fake victory, eyes suddenly ignite! Back away so transformation blast doesn't hit us
  run(s, 105);
  assert.strictEqual(s.sentinel.state, 'fakeout');
  assert.strictEqual(s.sentinel.eyesLit, true, 'boss eyes should ignite open before transforming');

  // Verify standing too close when Berserker erupts deals 1 shockwave blast damage!
  const sBlast = createState(1);
  sBlast.sentinel.hp = 1;
  sBlast.player.x = sBlast.sentinel.x - 40;
  sBlast.player.y = 350;
  sBlast.player.facing = 1;
  step(sBlast, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  run(sBlast, 175); // stays right next to boss when Berserker erupts
  assert.strictEqual(sBlast.player.hp, 2, 'Berserker transformation blast should hurt nearby player');

  // Move hero safely away (> 165px) before eruption in main run
  s.player.x = 120;
  run(s, 75);
  assert.strictEqual(s.player.hp, 3, 'backing away avoids Berserker transformation blast');
  assert.strictEqual(s.sentinel.phase, 2, 'boss should erupt into Phase 2 monster form');
  assert.strictEqual(s.sentinel.berserk, true, 'Phase 2 monster should activate Berserker mode');
  assert.strictEqual(s.sentinel.state, 'transform');

  // Complete 1.2s transformation -> HP refills to Phase 2 maxHp and enters combat
  run(s, 78);
  assert(s.sentinel.state === 'idle' || s.sentinel.state === 'windup', 'Phase 2 monster should exit transform into combat');
  assert.strictEqual(s.sentinel.hp, s.sentinel.maxHp, 'Phase 2 monster should have full refilled HP');

  // Kill Phase 2 monster -> sky Flame Relic descends!
  s.sentinel.hp = 1;
  s.player.x = s.sentinel.x - 36;
  s.player.y = 350;
  s.player.facing = 1;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.sentinel.alive, false, 'killing Phase 2 monster ends boss fight');
  assert.strictEqual(s.relic.active, true, 'killing Phase 2 triggers Flame Relic descent');
  assert.strictEqual(s.relic.descending, true, 'relic should descend from the sky');
  assert(s.relic.y < 0, 'relic starts in the sky');
  assert.strictEqual(s.doorOpen, false, 'portcullis waits until Flame Relic is collected');
  run(s, 100); // let relic descend from sky to floor & flush slash/hitstop
  assert.strictEqual(s.relic.descending, false, 'relic should land on floor');
  assert.strictEqual(s.relic.y, s.relic.targetY);

  // Collect Flame Relic -> hero levitates, hovers & recharges, ignites in fire, and slowly lands with 3s fire
  s.player.x = s.relic.x;
  s.player.y = s.relic.y - 10;
  step(s, IDLE, FIXED_DT, null);
  assert.strictEqual(s.relic.active, false);
  assert(s.player.ascendTimer > 2.0, 'picking up relic should start extended 2.1s levitation ascension');
  run(s, 55); // hovering & recharging mid-air before burst
  assert(s.player.y < 290, 'hero should hover high in the air while recharging');
  assert.strictEqual(s.player.armorTier, 0, 'armor upgrades at the ignition peak after recharging');
  run(s, 30); // past ignition peak (~1.4s total)
  assert.strictEqual(s.player.armorTier, 1, 'ignition peak upgrades armor tier');
  assert.strictEqual(s.player.hasFireRelic, true);
  assert.strictEqual(s.doorOpen, true);
  assert(s.player.ascendTimer > 0.3, 'hero should descend slowly after ignition');
  run(s, 50); // finish slow descent back to floor
  assert.strictEqual(s.player.ascendTimer, 0, 'ascension should finish back on the floor');
  assert.strictEqual(s.player.y, 350);
  assert(s.player.fireTimer > 2.5 && s.player.fireTimer <= 3.0, '3s fire power starts upon landing');

  // Fire arrow shoots lit while fireTimer > 0
  step(s, { ...IDLE, bowPressed: true }, FIXED_DT, null);
  run(s, 20);
  const fireArrow = s.projectiles.find((pr) => pr.kind === 'arrow');
  assert(fireArrow && fireArrow.fire === true, 'arrows ignite while fire timer is active');

  // After 3s total, fire expires and enters 3s cooldown
  run(s, 175); // ~2.92s more -> past 3s active
  assert.strictEqual(s.player.fireTimer, 0, 'fire expires after 3s');
  assert(s.player.fireCd > 2.5, 'fire enters 3s cooldown after expiring');

  // Pressing E during cooldown does not reactivate
  step(s, { ...IDLE, firePressed: true }, FIXED_DT, null);
  assert.strictEqual(s.player.fireTimer, 0, 'cannot reactivate during cooldown');
  assert(s.notice.text.includes('FUEGO EN'));

  // Wait out 3s cooldown -> pressing E reactivates 3s fire
  run(s, 190);
  assert.strictEqual(s.player.fireCd, 0);
  step(s, { ...IDLE, firePressed: true }, FIXED_DT, null);
  assert(s.player.fireTimer > 2.9, 'E reactivates 3s fire after cooldown');

  // Entering open portcullis in Room 1 advances to Room 2 keeping Armor Tier 2, Fire Power, AND exact remaining HP (no refill!)
  s.player.hp = 2;
  s.player.x = ROOM.door.x + 8;
  s.player.y = ROOM.door.y + 40;
  step(s, IDLE, FIXED_DT, null);
  assert.strictEqual(s.roomIndex, 2, 'crossing Room 1 portcullis should advance to Room 2');
  assert.strictEqual(s.player.hp, 2, 'HP must NOT refill when advancing rooms');
  assert(s.player.y > 390, 'Room 2 starts at the bottom of the castle stairs');
  assert.strictEqual(s.player.armorTier, 1, 'Armor Tier 2 carries into Room 2');
  assert.strictEqual(s.player.hasFireRelic, true, 'Fire Power carries into Room 2');
  assert.strictEqual(s.sentinel.kind, 'storm', 'Room 2 spawns the Storm Lord boss');

  // Storm Boss revives 3 times (Phases 1 -> 2 -> 3 -> 4 glass-cannon 2-dmg overload) -> Storm Relic -> Armor Tier 3 -> VICTORY!
  for (let expectedNextPhase = 2; expectedNextPhase <= 4; expectedNextPhase++) {
    s.sentinel.hp = 1;
    s.player.invuln = 6;
    s.player.x = s.sentinel.x - 36;
    s.player.y = 350;
    s.player.facing = 1;
    s.player.slashCd = 0;
    s.hitstop = 0;
    step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
    assert.strictEqual(s.sentinel.alive, true, `Storm Boss enters fakeout before phase ${expectedNextPhase}`);
    assert.strictEqual(s.sentinel.state, 'fakeout');
    s.player.x = 220; // back away from Storm Berserker blast
    run(s, 180);
    assert.strictEqual(s.sentinel.phase, expectedNextPhase, `Storm Boss revives into Phase ${expectedNextPhase}`);
    assert.strictEqual(s.sentinel.berserk, true);
    run(s, 80);
  }
  assert.strictEqual(s.sentinel.maxHp, 12, 'Storm Boss final revival is fragile (12 HP)');

  // Verify Phase 4 hits for 2 damage!
  s.player.hp = 3;
  s.player.invuln = 0;
  s.player.rollTimer = 0;
  s.hitstop = 0;
  s.player.x = s.sentinel.x + 10;
  s.player.y = 350;
  step(s, IDLE, FIXED_DT, null);
  assert.strictEqual(s.player.hp, 1, 'Storm Boss final revival deals 2 damage per hit');

  // Kill Storm Boss Phase 4 (final) -> Storm Relic -> Armor Tier 3 -> Victory
  s.player.invuln = 1;
  s.hitstop = 0;
  s.sentinel.hp = 1;
  s.player.x = s.sentinel.x - 36;
  s.player.y = 350;
  s.player.facing = 1;
  s.player.slashCd = 0;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.sentinel.alive, false);
  assert.strictEqual(s.relic.kind, 'storm');
  run(s, 100);
  s.player.x = s.relic.x;
  s.player.y = s.relic.y - 10;
  step(s, IDLE, FIXED_DT, null);
  run(s, 140);
  assert.strictEqual(s.player.armorTier, 2, 'Storm Relic upgrades hero to Armor Tier 3 (index 2)');
  assert.strictEqual(s.player.hasStormRelic, true, 'Storm Relic unlocks Storm Speed & Electric Roll');
  assert.strictEqual(s.doorOpen, true);

  // Verify Phase-Shift (D): 100% invulnerable displacement with ZERO attack damage; Storm Relic shortens cooldown!
  const sr = createState(0, { armorTier: 2, hasFireRelic: true, hasStormRelic: true });
  sr.player.hasSword = true;
  sr.player.x = sr.minions[0].x - 24;
  sr.player.y = 350;
  sr.player.facing = 1;
  sr.player.hp = 3;
  sr.player.invuln = 0;
  const mHp0 = sr.minions[0].hp;
  // Fire an enemy projectile right onto the player while phasing through the minion!
  sr.projectiles.push({ owner: 'enemy', kind: 'fire', x: sr.player.x + 8, y: 356, w: 20, h: 20, vx: -120, vy: 0, life: 1 });
  step(sr, { ...IDLE, dashPressed: true }, FIXED_DT, null);
  assert(sr.player.rollCd <= CFG.stormRollCooldown, 'Storm Relic shortens Phase-Shift cooldown');
  run(sr, 8);
  assert.strictEqual(sr.player.hp, 3, 'Phase-Shift grants full invulnerability through enemies and projectiles');
  assert.strictEqual(sr.minions[0].hp, mHp0, 'Phase-Shift is pure invulnerable movement (deals 0 attack damage)');
  assert(sr.player.x > sr.minions[0].x, 'Phase-Shift passes cleanly through enemies to their back');

  // Crossing Room 2 portcullis enters Room 3 (Catacumbas de Obsidiana)
  s.player.x = ROOMS[2].door.x + 8;
  s.player.y = ROOMS[2].door.y + 40;
  step(s, IDLE, FIXED_DT, null);
  assert.strictEqual(s.roomIndex, 3, 'crossing Room 2 portcullis advances to Room 3 Catacombs');
  assert.strictEqual(s.player.hasStormRelic, true, 'Storm Relic carries into Room 3');
  const shieldKnight = s.minions.find((m) => m.kind === 'shield');
  const archer = s.minions.find((m) => m.kind === 'archer');
  assert(shieldKnight && shieldKnight.shielded, 'Room 3 spawns shielded knights');
  assert(archer, 'Room 3 spawns elevated skeletal archers');

  // Frontal normal sword hit bounces off Shield Knight's shield!
  s.player.invuln = 5;
  s.player.fireTimer = 0;
  s.player.facing = 1;
  shieldKnight.facing = -1;
  const skHp0 = shieldKnight.hp;
  s.player.x = shieldKnight.x - 32;
  s.player.y = 350;
  s.player.slashCd = 0;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(shieldKnight.shielded, true, 'frontal normal sword should be blocked by shield');
  assert.strictEqual(shieldKnight.hp, skHp0, 'blocked hit deals 0 damage');

  // Phase-Shift (D) invulnerably through Shield Knight -> slash from behind shatters shield!
  s.player.rollCd = 0;
  s.player.x = shieldKnight.x - 24;
  s.player.facing = 1;
  step(s, { ...IDLE, dashPressed: true }, FIXED_DT, null);
  run(s, 16);
  s.player.facing = -1;
  s.player.x = shieldKnight.x + shieldKnight.w + 8;
  s.player.slashCd = 0;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(shieldKnight.shielded, false, 'backstab after Phase-Shift shatters Shield Knight shield');
  assert(shieldKnight.hp < skHp0, 'backstab after Phase-Shift damages Shield Knight');

  // Verify Boss Practice Mode spawns each boss with the expected tier & relics
  const p1 = createPracticeState(1);
  const p2 = createPracticeState(2);
  const p3 = createPracticeState(3);
  assert.strictEqual(p1.practice, true);
  assert.strictEqual(p1.sentinel.kind, 'ash');
  assert.strictEqual(p2.sentinel.kind, 'storm');
  assert.strictEqual(p2.player.hasFireRelic, true);
  assert.strictEqual(p3.sentinel.kind, 'void');
  assert.strictEqual(p3.player.hasStormRelic, true);

  // Clear Room 3 enemies -> open portcullis -> enter Room 4 (Santuario del Eclipse — Boss 3 Void Sovereign!)
  s.minionQueue = 0;
  for (const m of s.minions) {
    if (!m.alive) continue;
    m.shielded = false;
    m.hp = 1;
    s.player.invuln = 5;
    s.player.x = m.x - 30;
    s.player.y = m.y + 8;
    s.player.facing = 1;
    s.player.slashCd = 0;
    s.hitstop = 0;
    step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
    run(s, 24);
  }
  assert.strictEqual(s.doorOpen, true, 'clearing Room 3 Catacombs opens portcullis to Room 4');
  s.player.x = ROOMS[3].door.x + 8;
  s.player.y = ROOMS[3].door.y + 40;
  step(s, IDLE, FIXED_DT, null);
  assert.strictEqual(s.roomIndex, 4, 'crossing Room 3 portcullis enters Room 4 Eclipse Sanctuary');
  assert.strictEqual(s.sentinel.kind, 'void', 'Room 4 spawns Boss 3 Void Sovereign');

  // Defeat Void Sovereign Phase 1 -> Fakeout -> Phase 2 Eclipse Berserker -> Eclipse Relic -> Armor Tier 4 -> VICTORY!
  s.sentinel.hp = 1;
  s.sentinel.blinkHidden = false;
  s.player.invuln = 6;
  s.player.x = s.sentinel.x - 34;
  s.player.y = 350;
  s.player.facing = 1;
  s.player.slashCd = 0;
  s.hitstop = 0;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.sentinel.state, 'fakeout', 'Void Sovereign Phase 1 enters fakeout');
  s.player.x = 120;
  run(s, 180);
  assert.strictEqual(s.sentinel.phase, 2, 'Void Sovereign enters Phase 2 Eclipse Berserker');
  run(s, 80);

  s.sentinel.hp = 1;
  s.sentinel.blinkHidden = false;
  s.player.invuln = 6;
  s.player.x = s.sentinel.x - 34;
  s.player.y = 350;
  s.player.facing = 1;
  s.player.slashCd = 0;
  s.hitstop = 0;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.sentinel.alive, false, 'Void Sovereign defeated on Phase 2');
  assert.strictEqual(s.relic.kind, 'eclipse', 'Void Sovereign drops Eclipse Relic');
  run(s, 100);
  s.player.x = s.relic.x;
  s.player.y = s.relic.y - 10;
  step(s, IDLE, FIXED_DT, null);
  run(s, 140);
  assert.strictEqual(s.player.armorTier, 3, 'Eclipse Relic upgrades hero to Armor Tier 4 (index 3)');
  assert.strictEqual(s.doorOpen, true);

  s.player.x = ROOMS[4].door.x + 8;
  s.player.y = ROOMS[4].door.y + 40;
  step(s, IDLE, FIXED_DT, null);
  assert.strictEqual(s.status, 'victory', 'crossing Room 4 final portcullis wins the 5-room campaign');
  assert(s.run.time > 0, 'campaign run timer tracks total time across rooms');
  assert(s.run.hitsTaken >= 1, 'campaign tracks hits taken');
  assert(s.run.finalRank && ['SSS', 'SS', 'S', 'A', 'B'].includes(s.run.finalRank.rank), 'victory computes final campaign rank');
}

// 9. Room 0 Antesala: grab Sword-in-Stone for armor -> timed reinforcements spawn -> defeat all guards -> Room 1
{
  const s = createState(0);
  assert.strictEqual(s.roomIndex, 0);
  assert.strictEqual(s.player.hasSword, false, 'hero starts unarmed before grabbing sword');
  assert.strictEqual(s.swordPickup.active, true);
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  assert.strictEqual(s.player.slashTimer, 0, 'cannot slash before taking the Sacred Sword');

  // Walk into Sacred Sword pedestal -> equips armor & sword
  s.player.x = s.swordPickup.x;
  s.player.y = 350;
  step(s, IDLE, FIXED_DT, null);
  assert.strictEqual(s.player.hasSword, true, 'taking sword equips armor & weapons');
  assert.strictEqual(s.swordPickup.active, false);

  // Guards patrol actively and timed reinforcements spawn
  const initialX = s.minions[0].x;
  run(s, 30);
  assert(s.minions[0].x !== initialX, 'Antesala guards patrol actively');
  s.minions[0].hp = 1;
  s.player.x = s.minions[0].x - 32;
  step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
  s.player.x = 180; // step back safely across lava while waiting for reinforcement wave
  run(s, 210);
  assert(s.minions.length >= 3, 'timed reinforcement guard should spawn');

  // Clear all remaining queued + active guards -> portcullis opens -> Room 1
  s.minionQueue = 0;
  for (const m of s.minions) {
    if (!m.alive) continue;
    m.hp = 1;
    s.player.invuln = 1;
    s.player.x = m.x - 32;
    s.player.y = 350;
    s.player.facing = 1;
    step(s, { ...IDLE, slashPressed: true }, FIXED_DT, null);
    run(s, 26);
  }
  assert.strictEqual(s.doorOpen, true, 'killing all Antesala guards opens portcullis');
  s.player.hp = 1;
  s.player.x = ROOMS[0].door.x + 8;
  s.player.y = ROOMS[0].door.y + 40;
  step(s, IDLE, FIXED_DT, null);
  assert.strictEqual(s.roomIndex, 1, 'crossing Antesala door enters Boss 1 room');
  assert.strictEqual(s.player.hp, 1, 'HP carries over from Room 0 to Room 1 without healing');
  assert.strictEqual(s.sentinel.alive, true);
}

// 8. Hero dies in 3 boss hits OR instantly on falling into molten lava, with armor fall & soul rise
{
  // 8a. 3 boss fireball hits kill hero
  const s = createState();
  assert.strictEqual(s.player.maxHp, 3, 'hero should die in 3 hits');
  for (let hit = 0; hit < 3; hit++) {
    s.player.invuln = 0;
    s.hitstop = 0;
    s.projectiles.push({
      owner: 'enemy', kind: 'fire',
      x: s.player.x + 2, y: s.player.y + 10, w: 22, h: 22, vx: -100, vy: 0, life: 1,
    });
    step(s, IDLE, FIXED_DT, null);
  }
  assert.strictEqual(s.player.hp, 0);
  assert.strictEqual(s.status, 'defeat', '3rd hit should kill the hero');
  assert(s.debris.length >= 4, 'hero armor should fall apart on death');
  assert.strictEqual(s.soul.active, true, 'hero soul should rise on death');
  const soulY0 = s.soul.y;
  run(s, 25);
  assert(s.soul.y < soulY0 - 10, 'hero soul should ascend upward after death');
  assert(s.sentinel.tauntTime > 0.3, 'surviving boss should laugh & celebrate over hero death');

  // 8b. Falling into molten lava kills instantly even at full 3 HP
  const sLava = createState();
  assert.strictEqual(sLava.player.hp, 3);
  sLava.player.x = ROOM.lava.x + 60;
  sLava.player.y = ROOM.lava.y - 10;
  step(sLava, IDLE, FIXED_DT, null);
  assert.strictEqual(sLava.player.hp, 0, 'lava pit must kill hero immediately');
  assert.strictEqual(sLava.status, 'defeat');
  assert.strictEqual(sLava.soul.active, true);
}

console.log('All 8 medieval control & gameplay checks passed.');
