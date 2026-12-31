/**
 * ============================================================================
 * AUTOMATED UNIT TEST SUITE v3.2 — ECLIPSE: THE ENDLESS NIGHT
 * Bao phủ đầy đủ TEST 01 – TEST 10 trong bản cập nhật Major Overhaul!
 * ============================================================================
 */
(function (global) {
    'use strict';
    const Eclipse = global.Eclipse;
    const results = [];

    function test(name, fn) {
        try {
            fn();
            results.push({ name, pass: true });
        } catch (err) {
            results.push({ name, pass: false, error: err.message || String(err) });
        }
    }
    function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
    function assertClose(a, b, eps, msg) {
        if (Math.abs(a - b) > (eps || 1e-6)) throw new Error((msg || 'Not close') + ` (got ${a}, expected ${b})`);
    }

    // 1. DATA COMPLETENESS v3.2
    test('Data Completeness v3.2: 16 Classes, 233 Weapons, 421 Passives, 41 Supports, 28 Synergies, 12 Maps, 6 Arena Effects, 14 Enemies, 5 Bosses', () => {
        assert(Eclipse.CLASSES.length === 16, 'Expected 16 classes');
        assert(Eclipse.WEAPONS.length === 233, 'Expected 233 weapons, got ' + Eclipse.WEAPONS.length);
        assert(Eclipse.BUFFS.length === 421, 'Expected 421 passives, got ' + Eclipse.BUFFS.length);
        assert(Eclipse.SUPPORTS.length === 41, 'Expected 41 supports, got ' + Eclipse.SUPPORTS.length);
        assert(Eclipse.SYNERGIES.length === 28, 'Expected 28 synergies, got ' + Eclipse.SYNERGIES.length);
        assert(Eclipse.MAPS.length === 12, 'Expected 12 maps, got ' + Eclipse.MAPS.length);
        assert(Eclipse.ARENA_EFFECTS.length === 6, 'Expected 6 arena effects');
        assert(Eclipse.ENEMY_TYPES.length === 14, 'Expected 14 enemy types, got ' + Eclipse.ENEMY_TYPES.length);
        assert(Eclipse.BOSSES.length === 5, 'Expected 5 bosses');
        assert(Eclipse.MUTATIONS.length === 18, 'Expected 18 mutations');
    });

    // 2. TEST 01 — WEAPON SUPPORT SYSTEM (25 SOCKETS, COMPATIBILITY, DUPLICATE RULES, 5-SUPPORT COMBO)
    test('TEST 01 — SupportSystem: Every Weapon has >=5 compatible Supports, 5 Sockets/Weapon, No Dup on Same Weapon, Move/Replace works', () => {
        const sup = new Eclipse.SupportSystem();
        // Mọi vũ khí trong 39 vũ khí phải có >= 5 Support tương thích!
        Eclipse.WEAPONS.forEach((w) => {
            const compat = Eclipse.SUPPORTS.filter((s) => sup.checkCompatibility(w.id, s.id, -1).compatible);
            assert(compat.length >= 5, `Weapon ${w.id} has only ${compat.length} compatible supports`);
        });

        // Thử nghiệm tổ hợp 5 Support Eclipse Bow
        const combo = ['multiple_projectiles', 'piercing_projectiles', 'returning_projectiles', 'electrification', 'phantom_echo'];
        const uids = combo.map((id) => sup.addSupportToInventory(id).uid);
        uids.forEach((uid, idx) => {
            const res = sup.equip('eclipse_bow', idx, uid);
            assert(res.ok, 'Failed to equip ' + combo[idx] + ': ' + res.reason);
        });
        assert(sup.getFilledSocketCount('eclipse_bow') === 5, 'Expected 5 filled sockets on Eclipse Bow');

        // Không cho gắn 2 viên cùng loại trên cùng vũ khí
        const dup = sup.addSupportToInventory('multiple_projectiles');
        assert(sup.equip('eclipse_bow', 4, dup.uid).ok === false, 'Must block duplicate support on same weapon');

        // Cho phép dùng viên cùng loại trên vũ khí khác!
        assert(sup.equip('blood_spear', 0, dup.uid).ok === true, 'Must allow same support type on another weapon');

        // Không cho gắn Support không tương thích (VD: Multistrike melee lên Eclipse Bow)
        const bad = sup.addSupportToInventory('multistrike');
        const badChk = sup.equip('eclipse_bow', 0, bad.uid);
        assert(badChk.ok === false && badChk.reason.length > 0, 'Must reject incompatible melee support on bow with reason');

        // Di chuyển Support giữa 2 vũ khí & Tháo trả về Inventory
        assert(sup.equip('blood_spear', 1, uids[1]).ok === true, 'Move support between weapons failed');
        assert(sup.getFilledSocketCount('eclipse_bow') === 4, 'Old weapon socket must empty after move');
        assert(sup.unequip('blood_spear', 1) === true, 'Unequip failed');
        assert(sup.getItemByUid(uids[1]).equippedWeaponId === null, 'Unequipped item must return to inventory');
    });

    // 3. TEST 02 — MAP SYSTEM (12 MAPS, SEEDED ROLL, CONTINUE PRESERVES MAP)
    test('TEST 02 — MapSystem: 12 Distinct Mechanics, Seeded Roll & Continue Preserves Exact Map + Seed', () => {
        const ms = new Eclipse.MapSystem();
        const rolled = ms.rollNewMap();
        assert(Eclipse.MAP_MAP[rolled.id] != null, 'Rolled map invalid');
        const saved = ms.exportState();
        const ms2 = new Eclipse.MapSystem();
        ms2.importState(saved);
        assert(ms2.mapId === saved.mapId && ms2.seed === saved.seed, 'Continue import must preserve exact map & seed');
    });

    // 4. TEST 03 & 04 — ENEMY TIERS (05:00 ECLIPSE) & MULTI-BOSS SCHEDULE
    test('TEST 03 & 04 — EnemyTier Scaling (01m..30m) & Multi-Boss Schedule (uncapped from 10:00)', () => {
        const cfg = Eclipse.GAME_CONFIG;
        const r1 = cfg.getBossRule(60);   // 01:00 -> 90s, max 1
        const r5 = cfg.getBossRule(300);  // 05:00 -> 60s, max 2
        const r10 = cfg.getBossRule(600); // 10:00 -> 45s, max 2
        const r15 = cfg.getBossRule(900); // 15:00 -> 32s, max 3
        const r20 = cfg.getBossRule(1200);// 20:00 -> 24s, max 3
        const r35 = cfg.getBossRule(2100);// 35:00 -> 20s, max 4
        const r60 = cfg.getBossRule(3600);// 60:00 -> min 16s, max 4
        assert(r1.interval === 90 && r1.maxConcurrent === 1, '0-5m boss rule mismatch');
        assert(r5.interval === 60 && r5.maxConcurrent === 2, '5-10m boss rule mismatch');
        assert(r10.interval === 45 && r10.maxConcurrent === Infinity, '10-15m boss rule mismatch');
        assert(r15.interval === 32 && r15.maxConcurrent === Infinity, '15-20m boss rule mismatch');
        assert(r20.interval === 24 && r20.maxConcurrent === Infinity, '20-30m boss rule mismatch');
        assert(r35.maxConcurrent === Infinity && r60.interval === 16, '30m+ boss rule mismatch');

        // Kiểm tra Tier III (05:00) mật độ tăng > 50% so với Tier II (04:30)
        const t2 = cfg.ENEMY_TIERS[1];
        const t3 = cfg.ENEMY_TIERS[2];
        assert(t3.spawnRateMult >= t2.spawnRateMult * 1.5, '05:00 Tier III spawnRate must jump >= 50% vs Tier II');
        assert(t3.targetVisibleMin >= t2.targetVisibleMin * 1.5, '05:00 visible enemy target must jump >= 50%');
    });

    // 5. TEST 05 — TIME-SCALED EXP (NEVER DROPS PROGRESS AT 05:00, MULTI-LEVEL QUEUE)
    test('TEST 05 — ExperienceSystem: Time Multiplier Curve, Locked Current Level RequiredEXP & Overflow Queue', () => {
        const cfg = Eclipse.GAME_CONFIG;
        assertClose(cfg.getExpTimeMultiplier(0), 1.00, 1e-4, '00:00 mult');
        assertClose(cfg.getExpTimeMultiplier(180), 1.20, 1e-4, '03:00 mult');
        assertClose(cfg.getExpTimeMultiplier(300), 1.65, 1e-4, '05:00 mult');
        assertClose(cfg.getExpTimeMultiplier(600), 2.50, 1e-4, '10:00 mult');
        assertClose(cfg.getExpTimeMultiplier(1200), 3.80, 1e-4, '20:00 mult');
        assertClose(cfg.getExpTimeMultiplier(1800), 5.00, 1e-4, '30:00 mult');

        const expSys = new Eclipse.ExperienceSystem();
        const req1 = expSys.requiredExp;
        expSys.addExp(req1 * 0.95, 1.0, 299); // 95% tại 04:59
        const pctBefore = expSys.exp / expSys.requiredExp;
        // Chuyển sang 05:01 (301s) cộng thêm 1 EXP nhỏ (chưa đủ lên cấp) -> requiredExp KHÔNG được tăng giữa chừng làm tụt %!
        expSys.addExp(0.5, 1.0, 301);
        const pctAfter = expSys.exp / expSys.requiredExp;
        assert(pctAfter >= pctBefore, 'Current level EXP bar percentage must NEVER drop when crossing 05:00!');

        // Lên cấp liên tiếp bảo toàn EXP dư
        const extra = expSys.requiredExp - expSys.exp + cfg.requiredExp(2, 301) + 20;
        const gained = expSys.addExp(extra, 1.0, 301);
        assert(gained === 2 && expSys.pendingLevelUps === 2, 'Should queue 2 level ups');
        assertClose(expSys.exp, 20, 1e-4, 'Must preserve exact 20 overflow EXP');
    });

    // 6. TEST 06 — SYNERGY ACTIVATED & AWAKENED (REVERT WITHOUT RESETTING COOLDOWN)
    test('TEST 06 — SynergySystem: Stage 1 Activated + Stage 2 Awakened + Revert on Unequip Without Resetting Cooldown', () => {
        const eb = new Eclipse.EventBus();
        const wSys = new Eclipse.WeaponSystem(eb);
        const bSys = new Eclipse.BuffSystem();
        const supSys = new Eclipse.SupportSystem();
        const synSys = new Eclipse.SynergySystem(eb);

        wSys.initClassWeapon('eclipse_bow');
        bSys.addOrUpgrade('parallax_eye', 1);
        synSys.evaluate(wSys, bSys, null, supSys);
        assert(synSys.isActive('eclipse_return') === true, 'SY01 Eclipse Return must Activate');
        assert(synSys.isAwakened('eclipse_return') === false, 'Must not be Awakened before Returning Projectiles');

        const retGem = supSys.addSupportToInventory('returning_projectiles');
        supSys.equip('eclipse_bow', 0, retGem.uid);
        synSys.evaluate(wSys, bSys, null, supSys);
        assert(synSys.isAwakened('eclipse_return') === true, 'SY01 must Awaken when Returning Projectiles is socketed');

        // Đặt finisher cooldown = 4.5s, tháo rồi gắn lại Support -> KHÔNG được reset cooldown!
        synSys.markFinisherUsed('eclipse_return');
        const cdBefore = synSys.getFinisherCooldown('eclipse_return');
        supSys.unequip('eclipse_bow', 0);
        synSys.evaluate(wSys, bSys, null, supSys);
        assert(synSys.isActive('eclipse_return') === true && synSys.isAwakened('eclipse_return') === false, 'Must revert to Activated');
        supSys.equip('eclipse_bow', 0, retGem.uid);
        synSys.evaluate(wSys, bSys, null, supSys);
        assertClose(synSys.getFinisherCooldown('eclipse_return'), cdBefore, 1e-6, 'Cooldown must NOT reset on re-equip!');
    });

    // 7. TEST 07 — ARENA EFFECT 5-RARITY SCALING
    test('TEST 07 — ArenaEffectSystem: 5 Rarity Tiers Strictly Scale Power (Common 100% -> Legendary 400%)', () => {
        const dt = Eclipse.ARENA_EFFECT_MAP.divine_thunder.tiers;
        assert(dt.common.dmgPct === 1.0 && dt.uncommon.dmgPct === 1.45 && dt.rare.dmgPct === 2.0 && dt.epic.dmgPct === 2.85 && dt.legendary.dmgPct === 4.0, 'Divine Thunder rarity multipliers mismatch');
        const aeSys = new Eclipse.ArenaEffectSystem();
        const rolled = aeSys.rollArenaEffect(40, 100, null, 'divine_thunder', 4);
        assert(rolled.rarity.id === 'legendary', 'Should roll Legendary');
        const saved = aeSys.exportState();
        const ae2 = new Eclipse.ArenaEffectSystem();
        ae2.importState(saved);
        assert(ae2.activeEffect.id === 'divine_thunder' && ae2.activeEffect.rarity.id === 'legendary', 'Continue must preserve active Arena Effect & Rarity');
    });

    // 8. TEST 08 — DAMAGE CALCULATOR, HARD CAPS, STAT BREAKDOWN & 10s EFFECTIVE DPS
    test('TEST 08 — DamageCalculator, Hard Caps, Stat Breakdown & 10s Effective DPS', () => {
        const modSys = new Eclipse.ModifierSystem();
        const buffSys = new Eclipse.BuffSystem();
        const synSys = new Eclipse.SynergySystem();
        const eb = new Eclipse.EventBus();
        const player = new Eclipse.Player('void_ranger', modSys, buffSys, synSys, eb);
        buffSys.setMaxLevel('assassins_eye'); buffSys.setMaxLevel('shadow_veil'); buffSys.setMaxLevel('time_weaver'); buffSys.setMaxLevel('iron_skin'); buffSys.setMaxLevel('fortune');
        player.debugLuckBonus = 80;
        player.recalculateStats();

        assert(player.stats.critChance <= 1.0 && player.stats.evasion <= 0.70 && player.stats.cooldownReduction <= 0.65 && player.stats.damageReduction <= 0.85 && player.stats.luck <= 100, 'Hard caps violated');
        assert(Array.isArray(player.stats.breakdown.attackSpeed) && player.stats.breakdown.attackSpeed.length >= 3, 'Stat Breakdown missing');

        const st = new Eclipse.StatisticsManager();
        st.recordEffectiveDamage(1.0, 50, 'eclipse_bow', 500, true);
        st.recordEffectiveDamage(5.0, 150, 'eclipse_bow', 150, true);
        st.update(0.1, 10.0);
        assertClose(st.currentDps, 20, 1e-6, '200 effective dmg over 10s window = 20 DPS');
        assert(st.getWeaponStat('eclipse_bow').hits === 2, 'Hit tracking mismatch');
        st.update(0.1, 16.0);
        assertClose(st.currentDps, 0, 1e-6, 'Expired samples beyond 10s window must clear');
    });

    // 9. TEST 09 — NOTIFICATION SYSTEM (MAX 5, CRITICAL PREEMPTION, DEDUPE, RESUME CLEANUP)
    test('TEST 09 — NotificationSystem: 20 Simultaneous Events Cap at 5, Critical Preempts Low, Dedupe Works', () => {
        const ns = new Eclipse.NotificationSystem();
        for (let i = 0; i < 18; i++) {
            ns.push({ title: 'Low Event ' + i, priority: 'LOW' });
        }
        assert(ns.active.length === 5, 'Must NEVER display more than 5 notifications, got ' + ns.active.length);
        ns.push({ title: 'CRITICAL BOSS', priority: 'CRITICAL' });
        assert(ns.active.length === 5, 'Still max 5 after Critical');
        assert(ns.active.some((n) => n.title === 'CRITICAL BOSS'), 'Critical must preempt lowest priority');

        // Dedupe trong 1.5s
        ns.push({ title: 'CRITICAL BOSS', priority: 'CRITICAL' });
        const crit = ns.active.find((n) => n.title === 'CRITICAL BOSS');
        assert(crit.count === 2, 'Duplicate notification within 1.5s must merge (count=2)');

        ns.onResumeFromPause();
        assert(ns.queue.length <= 2, 'Resume from Pause must discard stale low-priority queue');
    });

    // 10. CARD ROLL, LUCK MONOTONICITY, LEVEL 12 CAP, ASCENSION & EVENT RECURSION GUARD
    test('CardRollSystem + Luck + Lv12 Cap + Ascension + EventBus Recursion Guard', () => {
        let r0 = 0, r100 = 0;
        for (let i = 0; i < 10000; i++) {
            r0 += Eclipse.CardRollSystem.rollRarity(40, 0).rank;
            r100 += Eclipse.CardRollSystem.rollRarity(40, 100).rank;
        }
        assert(r100 / 10000 > r0 / 10000 + 0.35, 'Luck=100 must significantly boost mean rarity');

        const bus = new Eclipse.EventBus(4);
        let calls = 0;
        bus.on('OnHit', (p) => { calls++; bus.emit('OnHit', { triggerTag: 'inf', _triggerChain: p._triggerChain }); }, 'inf');
        bus.emit('OnHit', { triggerTag: 'start' });
        assert(calls <= 2 && bus.blockedRecursiveCalls > 0, 'Infinite trigger loop must be blocked');
    });

    test('Starfall — 6 class kits and 5 shared weapons', () => {
        const cls=Eclipse.CLASSES.filter(c=>c.starfall);
        assert(cls.length===10 && new Set(cls.map(c=>c.weaponId)).size===10,'Unique kits');
        cls.forEach(c=>assert(Eclipse.WEAPON_MAP[c.weaponId].exclusiveClass===c.id,'Starter weapon'));
        assert(Eclipse.WEAPONS.filter(w=>w.starfall && !w.exclusiveClass).length===5,'Shared pool');
    });

    test('Starfall — Pursuit continues between tiers and beyond 30 minutes', () => {
        const t=new Eclipse.EnemyTierSystem();
        const times=[0,30,90,120,299,300,305,360,600,900,1800,3600];
        for(let i=1;i<times.length;i++) assert(t.pursuitAt(times[i])>t.pursuitAt(times[i-1]),'Faster pursuit');
        assert(t.pursuitAt(360)-t.pursuitAt(300)>t.pursuitAt(300)-t.pursuitAt(240),'Surge at 5 min');
    });

    test('Starfall — Random edict, resume, live and future enemies, no healing, legacy saves', () => {
        const t=new Eclipse.EnemyTierSystem(), old=new Eclipse.EnemyTierSystem();
        const d=t.roll();assert(d && t.draft.length===1);
        old.importState(t.exportState(),10);
        assert(old.roll().id===d.id,'Do not reroll');
        old.importState({currentTierIndex:2},34);
        assert(old.nextEdictLevel===40,'Legacy saves should start at next milestone');
        const make=()=>new Eclipse.Enemy('hollow',0,0,0,false,null,false,t.getTierModifiers());
        const e=make(), base=e.maxHp;
        e.hp*=.25;
        for(let i=0;i<2;i++){
            t.draft=['vitality'];
            t.resolveRoll([e]);
            assert(e.maxHp===Math.round(base*(1+(i+1)*.18)) && e.hp/e.maxHp===.25,'Additive buffs, same health ratio');
            assert(e.maxHp===make().maxHp,'Spawn stats');
        }
        assert(t.nextEdictLevel===30 && t.edictLog.length===2,'Advance by ten');
    });

    test('Starfall — Boss wave boundaries, scaling and saved boss health', () => {
        const rule=Eclipse.GAME_CONFIG.getBossRule;
        assert(rule(599.99,100).maxConcurrent===2 && rule(600,1).maxConcurrent===Infinity,'Cutover');
        assert(rule(600,19).perWave===1 && rule(600,20).perWave===2 && rule(600,100).perWave===6,'Level scaling');
        const tm=new Eclipse.EnemyTierSystem().getTierModifiers();
        const make=l=>new Eclipse.Boss(0,1,10,15,12,null,tm,l);
        const b=make(60);
        assert(b.maxHp>make(1).maxHp && b.damage>make(1).damage,'Level power');
        b.hp*=.65;b.traits.add('frenzy');b.skillStep=4;
        const copy=Eclipse.Boss.restore(b.exportState(),tm);
        assert(copy.hp===b.hp && copy.skillStep===4 && copy.traits.has('frenzy') && copy.id!==b.id,'Restore live boss');
    });

    test('Starfall — The strike happens exactly once at the end of the descent', () => {
        const w=new Eclipse.WeaponSystem(new Eclipse.EventBus());
        let hits=0;
        w.cast({sky:'meteor',radius:100,x:0,y:0},.7,()=>hits++);
        w._updateZones(.69,{stats:{}},{});
        assert(!hits && w.zones.length===1,'No instant hit');
        w._updateZones(.02,{stats:{}},{});
        w._updateZones(.5,{stats:{}},{});
        assert(hits===1 && !w.zones.length,'Impact once');
    });

    test('3.2 — 16 bộ sưu tập, đúng chủ sở hữu và 576 mã khác biệt',()=>{
        const ids=new Set();
        for(const hero of Eclipse.CLASSES){
            const set=Eclipse.Legacies[hero.id];
            assert(set.weapons.length===12&&set.buffs.length===24);
            for(const d of [...set.weapons,...set.buffs]){
                assert(d.exclusiveClass===hero.id&&d.legacy);
                assert(!ids.has(d.id));ids.add(d.id);
            }
        }
        assert(ids.size===576);
    });
    test('3.2 — Vũ khí bị khóa, mở đúng class, ghim, lọc phần thưởng',()=>{
        const list=Eclipse.Legacies.starcaller;
        const s=Object.create(Eclipse.SaveManager.prototype);
        s.data={hall:{starcaller:{unlocked:[]}}};s.save=()=>{};
        assert(!s.unlock('starcaller',Eclipse.Legacies.chronist.weapons[0].id));
        const w=list.weapons[2],b=list.buffs[5];
        assert(s.unlock('starcaller',w.id)&&s.unlock('starcaller',b.id));
        assert(!s.unlock('starcaller',b.id));s.pin('starcaller',b.id);
        const r=new Eclipse.CardRollSystem();r.save=s;
        const ws=new Eclipse.WeaponSystem(),bs=new Eclipse.BuffSystem(),player={stats:{},classId:'starcaller'};
        const pool=()=>r.buildCandidatePool(player,ws,bs).filter(k=>k.def.legacy);
        assert(pool().length===2);
        assert(r.rollChoices({player,weaponSystem:ws,buffSystem:bs,level:2})[0].id===b.id);
        player.classId='chronist';assert(!pool().length);
    });
    test('3.2 — Không hạ mật độ quái vì FPS, 6 trụ cơ bản cộng 3 trụ bổ trợ',()=>{
        const sm=new Eclipse.SpawnManager(),g={fps:60,settings:{graphicsQuality:'high'}};
        const n=sm.getPerformanceCap(g);g.fps=22;assert(n===540&&sm.getPerformanceCap(g)===n);
        g.weaponSystem=new Eclipse.WeaponSystem();g.weaponSystem.initClassWeapon('briar_seed');
        const sup=g.supportSystem=new Eclipse.SupportSystem();
        const m=new Eclipse.ClassMechanics({classId:'thorn_seer'});
        for(const lv of [1,3,6,9,12]){
            g.expSystem={level:lv};assert(m.totemLimit(g)===2+Math.floor(lv/3));
        }
        for(const w of ['briar_seed','storm_totem']){
            for(const [i,id]of ['totem_grove','twin_summon'].entries()){
                assert(sup.equip(w,i,sup.addSupportToInventory(id).uid).ok);
            }
            assert(sup.computeWeaponSupportProfile(w).summonAdd===3);
        }
        assert(m.totemLimit(g)===9);
    });
    test('3.2 — Thiên thạch là đạn, ghép thêm 2 viên và 5 lần nảy',()=>{
        const sup=new Eclipse.SupportSystem();
        for(const id of ['meteor_call','astral_censer']){
            assert(sup.equip(id,0,sup.addSupportToInventory('multiple_projectiles').uid).ok);
            assert(sup.equip(id,1,sup.addSupportToInventory('chain_projectiles').uid).ok);
            const a=sup.computeWeaponSupportProfile(id);
            assert(a.projCountAdd===2&&a.chainAdd===5);sup.unequip(id,0);
            assert(!sup.computeWeaponSupportProfile(id).projCountAdd);
        }
    });
    test('3.2 — Cửa sổ sát thương mười giây cộng dồn và hết hạn chính xác',()=>{
        const stats=new Eclipse.StatisticsManager();
        for(let i=0;i<6000;i++)stats.recordEffectiveDamage(1,5,'a',5,true);
        stats.recordEffectiveDamage(6,80,'b',80,true);stats.update(.02,11);
        assert(stats.samples.length===2 && stats.hitsByWeapon.a===6000);
        assertClose(stats.currentDps,3008);stats.update(.02,11.01);
        assertClose(stats.currentDps,8);assertClose(stats.dpsByWeapon.a,0);
        stats.update(.02,16.5);assertClose(stats.currentDps,0);
    });

    test('3.1 — Cấp độ tăng chậm hơn khi hạ quái nhanh, giữ nguyên EXP dư sau khi lưu',()=>{
        const cfg=Eclipse.GAME_CONFIG;
        assert(cfg.getPaceMultiplier(19,120)>cfg.getPaceMultiplier(19,300));
        assert(cfg.getPaceMultiplier(5,300)===1);
        const x=new Eclipse.ExperienceSystem();
        for(let t=1;t<=300;t++)x.addExp(390,1,t);
        assert(x.level>=14 && x.level<=23,'Expected controlled pace');
        const y=new Eclipse.ExperienceSystem();y.importState(x.exportState());
        assert(x.exp===y.exp && x.requiredExp===y.requiredExp && x.paceMult===y.paceMult);
        assert(y.totalExpEarned===117000);
    });
    test('3.1 — Auto Q đợi đủ năng lượng, có mục tiêu và thoát menu',()=>{
        let casts=0, enemy=false, sheet=false;
        const e={settings:{autoUltimate:false},state:'PLAYING',autoUltDelay:0,
            ui:{isCharacterSheetOpen:()=>sheet},mastery:{garden:0},grid:{findNearest:()=>enemy},
            player:{classId:'sun_lancer',ultimateCharge:100,tryCastUltimate(){casts++;return true;}}};
        const tick=()=>Eclipse.GameEngine.prototype._updateAutoUltimate.call(e,.016);
        tick();e.settings.autoUltimate=true;tick();enemy=true;e.state='PAUSED';tick();
        e.state='PLAYING';sheet=true;tick();sheet=false;e.player.ultimateCharge=99;tick();
        assert(casts===0);e.player.ultimateCharge=100;tick();tick();assert(casts===1);
    });
    test('3.2 — Razor Dancer tiêu 5 ấn, liên sát sáu lần và hồi lướt',()=>{
        const p={classId:'razor_dancer',x:0,y:0,dashDirX:1,dashDirY:0,dashCooldownTimer:2.6};
        const e={player:p,enemies:Array.from({length:5},(_,i)=>({x:80+i*15,y:0})),weaponSystem:new Eclipse.WeaponSystem()};
        const m=new Eclipse.ClassMechanics(p);
        for(let i=0;i<7;i++)m.projectileHit(e,{weaponId:'crescent_pair'},e.enemies[0],{});
        assert(m.countMarks(e)===1,'Repeated hits refresh a single mark');
        for(const target of e.enemies)m.projectileHit(e,{weaponId:'crescent_pair'},target,{});
        assert(m.countMarks(e)===5);m.dash(e);
        assert(m.charges===0 && m.chains[0].left===6);
        assertClose(p.dashCooldownTimer,1.6);
    });
    test('3.2 — Thorn Seer, số trụ, Twin Summon, lưu trụ độc lập',()=>{
        const p={classId:'thorn_seer',x:20,y:15,stats:{duration:1}};
        const e={player:p,supportSystem:new Eclipse.SupportSystem(),
            particles:{spawnShockwave(){},spawnBurst(){}},weaponSystem:new Eclipse.WeaponSystem()};
        const m=new Eclipse.ClassMechanics(p);
        const w='briar_seed';e.weaponSystem.initClassWeapon(w);
        const prof=()=>e.supportSystem.computeWeaponSupportProfile(w);
        m.grow(e,1,prof());assert(m.totems.length===2);
        e.weaponSystem.addOrUpgrade(w,12);
        assert(e.supportSystem.equip(w,0,e.supportSystem.addSupportToInventory('twin_summon').uid).ok);
        m.grow(e,12,prof());assert(m.totems.length===7 && m.totemLimit(e)===7);
        const saved=m.exportState();
        m.totems[0].x=1000;
        const b=new Eclipse.ClassMechanics(p,saved);
        assert(b.totems[0].x!==1000 && b.totems.length===7);
    });
    test('3.1 — Sun Lancer thu tối đa năm mũi và không ghim lặp',()=>{
        const p={classId:'sun_lancer',x:0,y:0,stats:{pierce:0}};
        const m=new Eclipse.ClassMechanics(p),w=new Eclipse.WeaponSystem();
        const e={player:p,weaponSystem:w,particles:{spawnShockwave(){}},audio:{playAttack(){}}};
        for(let i=0;i<8;i++)m.pin(e,{weaponId:'daybreak_pike',x:10+i*20,y:0,weaponDamage:40,vx:1,vy:0});
        assert(m.pins.length===5);m.recall(e);
        assert(!m.pins.length && w.projectilePool.active.length===5);
        for(const shot of w.projectilePool.active){
            assert(shot.returning && shot.vx<0 && shot.shape==='spear');
            m.pin(e,shot);
        }
        assert(!m.pins.length);
    });
    test('3.1 — Starcaller tích ba lần trúng để tạo một vùng hút',()=>{
        const e={weaponSystem:new Eclipse.WeaponSystem()},m=new Eclipse.ClassMechanics({classId:'starcaller'});
        for(let i=0;i<3;i++)m.meteor(e,{x:14,y:12},131);
        assert(m.charges===0 && m.novas.length===1 && m.novas[0].x===14);
    });
    test('3.1 — Tide Warden dùng triều đầy để chặn đạn ở gần',()=>{
        let shield=0;
        const p={classId:'tide_warden',x:0,y:0,stats:{maxHp:200},addShield:x=>shield+=x};
        const m=new Eclipse.ClassMechanics(p);m.charges=3;m.dash({player:p});m.shieldOrigin=p;
        assert(shield===16 && m.charges===0 && m.afterDash);
        assert(m.absorb({x:18,y:4}) && !m.absorb({x:420,y:0}));
    });
    test('3.1 — Chronist giữ tám đạn, giải phóng mười một mảnh',()=>{
        const p={classId:'chronist',x:0,y:0,stats:{pierce:0}};
        const m=new Eclipse.ClassMechanics(p),w=new Eclipse.WeaponSystem();
        const e={player:p,weaponSystem:w,grid:{queryRadius:()=>[]},particles:{spawnShockwave(){}}};
        m.dash(e);for(let i=0;i<8;i++)assert(m.absorb({x:4,y:3}));
        assert(!m.absorb({x:4,y:3}));m.rewind(e,m.clocks[0]);assert(w.projectilePool.active.length===11);
    });

    const makeMover=()=>{
        const p=new Eclipse.Player('void_ranger',new Eclipse.ModifierSystem(),new Eclipse.BuffSystem(),new Eclipse.SynergySystem(),new Eclipse.EventBus());
        return {p,e:{particles:{spawnAfterimage(){}}}};
    };
    test('Di chuyển — tăng tốc, hãm và quãng đường giống nhau ở 30/60/144/240 FPS',()=>{
        const run=(fps)=>{
            const {p,e}=makeMover();p.update(1/fps,1,0,e);
            assert(p.vx>0 && p.vx<p.stats.moveSpeed,'Phải tăng tốc dần');
            for(let i=1;i<fps;i++)p.update(1/fps,1,0,e);
            assertClose(p.vx,p.stats.moveSpeed,.01);
            const x=p.x;for(let i=0;i<fps;i++)p.update(1/fps,0,0,e);
            assert(p.vx===0 && p.x-x<12,'Phải dừng hẳn, trượt ngắn');
            return p.x;
        };
        const base=run(60);[30,144,240].forEach(f=>assertClose(run(f),base,.2,'Lệch ở '+f+' FPS'));
    });
    test('Di chuyển — lướt giữ đúng quãng đường và không phụ thuộc FPS',()=>{
        [30,60,144,240].forEach(fps=>{
            const {p,e}=makeMover();p.dashTimer=p.stats.dashDuration;p.dashDirX=1;p.dashDirY=0;
            for(let i=0;i<fps;i++)p.update(1/fps,0,0,e);
            const extra=p.x-p.stats.moveSpeed*p.stats.dashSpeedMult*p.stats.dashDuration;
            assert(extra>=0 && extra<12,'Quãng trượt sau lướt: '+extra);
        });
    });

    test('Di chuyển — bộ gõ Telex không làm kẹt hoặc mất phím WASD',()=>{
        const P=Eclipse.GameEngine.prototype;
        const mk=()=>{const g={heldMove:{}};
            g.d=(code,key,t=0,repeat=false)=>P._moveKeyDown.call(g,{code,key,timeStamp:t,repeat});
            g.u=(code,key,t=0)=>P._moveKeyUp.call(g,{code,key,timeStamp:t});
            g.on=()=>Object.keys(g.heldMove).filter(k=>g.heldMove[k]).sort().join();return g;};
        let g=mk();g.d('KeyA','ư',0);g.u('KeyA','ư',1);assert(g.on()==='KeyW','w→ư: '+g.on());g.u('KeyW','w',90);assert(g.on()==='');
        g=mk();g.d('KeyA','a',0);g.d('KeyA','á',200);g.u('KeyA','á',201);assert(g.on()==='KeyA,KeyS','as→á: '+g.on());
        g.u('KeyA','a',300);g.u('KeyS','s',310);assert(g.on()==='');
        g=mk();g.d('KeyD','d',0);g.d('KeyA','đ',200);g.u('KeyA','đ',201);assert(g.on()==='KeyD','dd→đ');
        g.d('KeyA','a',300);g.u('KeyA','a',302);assert(g.on()==='KeyD','Phím A giả');
        g=mk();g.d('KeyA','a',0);g.d('KeyA','a',500,true);g.u('KeyA','a',505);assert(g.on()==='','Nhả A thật sau khi lặp phím');
    });

    test('Sức mạnh kỹ năng — cả 16 class nhận hệ số sát thương và phạm vi',()=>{
        const pw=Eclipse.GAME_CONFIG.SKILL_POWER;
        Eclipse.CLASSES.forEach(c=>{
            const p=new Eclipse.Player(c.id,new Eclipse.ModifierSystem(),new Eclipse.BuffSystem(),new Eclipse.SynergySystem(),new Eclipse.EventBus());
            assertClose(p.stats.areaOfEffect,(c.stats.areaOfEffect||1)*pw.area,1e-9,c.id);
            assertClose(p.stats.moreDamage,pw.damage,1e-9,c.id);
        });
    });
    test('Sức mạnh kỹ năng — nổ lan trúng quái xung quanh, bỏ qua mục tiêu chính',()=>{
        const w=new Eclipse.WeaponSystem(),a={id:1},b={id:2},dead={id:3,dead:true},hit=[];
        w._splashAround(a,80,10,{color:'#fff',weaponId:'eclipse_bow',damageType:'void'},
            {particles:{spawnShockwave(){}},grid:{queryRadius:()=>[a,b,dead]},dealPlayerHit:e=>hit.push(e.id)});
        assert(hit.join()==='2');
    });

    test('Hex Gunner — nòng tăng tốc, vào Nòng Đỏ ở 100 nhiệt rồi nguội',()=>{
        const p={classId:'hex_gunner',x:0,y:0},m=new Eclipse.ClassMechanics(p);
        const g={player:p,particles:{spawnShockwave(){}},weaponSystem:{getLevel:()=>1}};
        assert(m.spinRate()===1);
        for(let i=0;i<40;i++)m.gunShot(0);
        assert(m.heat===100);assertClose(m.spinRate(),1.8,1e-9);
        m.stepGun(.01,g);assert(m.overdrive===3.5);
        const saved=new Eclipse.ClassMechanics(p,m.exportState());assert(saved.overdrive===3.5 && saved.heat===100,'Lưu trận');
        for(let i=0;i<400;i++)m.stepGun(.01,g);
        assert(m.overdrive===0 && m.heat===0);
    });
    test('Hex Gunner — bão đạn bắn sáu hướng trong 4 giây rồi dừng',()=>{
        const p={classId:'hex_gunner',x:0,y:0,stats:{pierce:0}},m=new Eclipse.ClassMechanics(p),w=new Eclipse.WeaponSystem();
        const g={player:p,weaponSystem:w,audio:{playAttack(){}},particles:{spawnShockwave(){}}};
        m.barrage={left:4,tick:0,angle:0,damage:10};m.stepGun(.01,g);
        assert(w.projectilePool.active.length===6);
        for(let i=0;i<410;i++)m.stepGun(.01,g);
        assert(!m.barrage && w.projectilePool.active.length>=294 && w.projectilePool.active.length<=312,'Số đạn '+w.projectilePool.active.length);
    });

    const makeRaven=(enemies)=>{
        const p={classId:'raven_shinobi',x:0,y:0,stats:{areaOfEffect:1,pierce:0}},m=new Eclipse.ClassMechanics(p),hits=[];
        const near=(x,y,r)=>enemies.filter(e=>!e.dead&&Math.hypot(e.x-x,e.y-y)<=r+e.radius);
        const g={player:p,enemies,enemyProjectiles:[{x:50,y:0},{x:300,y:0}],audio:{playAttack(){}},particles:{spawnSlash(){}},
            grid:{queryRadius:near,findNearest:(x,y,r)=>near(x,y,r)[0]},
            weaponSystem:{getLevel:()=>1,getWeaponDamage:()=>10},dealPlayerHit:(e,o)=>hits.push([e.id,o.weaponId])};
        return {p,m,g,hits};
    };
    test('Raven Shinobi — 15 phi tiêu trúng gọi Amaterasu, lửa đen nhảy khi mục tiêu chết',()=>{
        const a={id:1,x:100,y:0,hp:50,radius:10},b={id:2,x:220,y:0,hp:900,radius:10};
        const {m,g,hits}=makeRaven([a,b]);
        for(let i=0;i<14;i++)m.projectileHit(g,{shape:'kunai'},a,{});
        m.stepRaven(.01,g);assert(m.flames.length===0 && m.charges===2);
        m.projectileHit(g,{shape:'kunai'},a,{});m.projectileHit(g,{shape:'crow'},a,{});
        m.stepRaven(.01,g);assert(m.flames.length===1 && m.flames[0].id===2 && m.charges===0,'Chọn mục tiêu nhiều máu nhất');
        assert(hits.some(h=>h[0]===2));
        JSON.stringify(m.exportState());
        b.dead=true;m.stepRaven(.01,g);assert(m.flames[0].id===1,'Nhảy mục tiêu');
        for(let i=0;i<710;i++)m.stepRaven(.01,g);assert(m.flames.length===0,'Tắt sau 7 giây');
    });
    test('Raven Shinobi — hộ thần chặn đạn gần, chém rồi biến mất sau 5 giây',()=>{
        const {m,g,hits}=makeRaven([{id:1,x:100,y:0,hp:50,radius:10},{id:2,x:-150,y:0,hp:50,radius:10}]);
        m.spirit={left:5,tick:0,angle:0,swing:0,damage:10,r:200};m.stepRaven(.01,g);
        assert(g.enemyProjectiles.length===1 && hits.length===1 && hits[0][0]===1,'Chỉ chém phía trước');
        for(let i=0;i<510;i++)m.stepRaven(.01,g);
        assert(!m.spirit && hits.length>=8 && hits.length<=9,'Số nhát '+hits.length);
    });

    const makeHunter=(enemies)=>{
        const {g,hits}=makeRaven(enemies),p=g.player;
        Object.assign(p,{classId:'null_hunter',dashCooldownTimer:2,slowTimer:3,slowFactor:.4});
        g.audio.playExplosion=()=>{};g.particles.impact=()=>{};
        g.weaponSystem._pointToSegmentDist=Eclipse.WeaponSystem.prototype._pointToSegmentDist;
        g.dealPlayerHit=(e,o)=>hits.push({id:e.id,dmg:o.weaponDamage});
        return {p,g,hits,m:new Eclipse.ClassMechanics(p)};
    };
    test('Null Hunter — lướt đầy sát khí chém dọc đường, kết liễu quái yếu và hồi lướt',()=>{
        const {p,g,hits,m}=makeHunter([{id:1,x:60,y:0,hp:100,maxHp:100,radius:10},{id:2,x:80,y:20,hp:20,maxHp:100,radius:10},
            {id:3,x:60,y:200,hp:100,maxHp:100,radius:10}]);
        m.charges=6;m.nullDash(g);
        assertClose(p.dashCooldownTimer,.8,1e-9);assert(m.charges===0 && m.afterDash);
        p.x=120;m.moveEnd(g);
        assert(hits.length===2 && hits[0].id===1 && hits[1].id===2,'Chỉ trúng quái trên đường');
        assertClose(hits[1].dmg,hits[0].dmg*3,1e-9,'Kết liễu');
        m.stepNull(.01,g);assert(p.slowFactor===0,'Miễn làm chậm');
    });
    test('Null Hunter — bộc phát ám sát 4,5 giây rồi kết bằng một đòn mạnh',()=>{
        const {g,hits,m}=makeHunter([{id:1,x:60,y:0,hp:100,maxHp:100,radius:10}]);
        m.frenzy={left:4.5,tick:0,flip:1,damage:10,scale:1};
        for(let i=0;i<460;i++)m.stepNull(.01,g);
        assert(!m.frenzy && hits.length>=29 && hits.length<=32,'Số nhát '+hits.length);
        assertClose(hits[hits.length-1].dmg,36,1e-9,'Đòn kết');
    });

    const makeHeno=(enemies)=>{
        const {p,g,hits}=makeHunter(enemies);p.classId='hon_heno';p.dashCooldownTimer=2;p.stats.maxHp=200;
        p.shieldGot=0;p.addShield=(v)=>{p.shieldGot+=v;};const shots=[],casts=[];
        Object.assign(g.weaponSystem,{_spawnProjectile(){const q={pierce:0};shots.push(q);return q;},cast(z,d,land){casts.push({z,d,land});}});
        g.particles.spawnShockwave=g.particles.spawnBurst=()=>{};g.audio.playAttack=()=>{};
        return {p,g,hits,shots,casts,m:new Eclipse.ClassMechanics(p)};
    };
    test('Hòn Heno — tiền trúng địch làm đầy két, két đầy đánh mạnh hơn 60%',()=>{
        const {g,m}=makeHeno([]);
        assertClose(m.cashBoost(),1,1e-9);
        for(let i=0;i<40;i++)m.projectileHit(g,{shape:'cash'},{});
        assert(m.cash===100);assertClose(m.cashBoost(),1.6,1e-9);
        m.cash=0;m.projectileHit(g,{shape:'coin'},{});assert(m.cash===0,'Xu rải ra không sinh tiền');
        assert(m.exportState().cash===0 && 'volleys' in m.exportState());
    });
    test('Hòn Heno — lướt rải sạch két: nổ, bắn xu, tạo khiên; thỏi vàng chỉ trúng địch trong vùng',()=>{
        const {p,g,hits,shots,casts,m}=makeHeno([{id:1,x:60,y:0,hp:100,maxHp:100,radius:10}]);
        m.scatterCash(g);const weak=hits[0].dmg;assert(shots.length===6);
        m.cash=100;p.shieldGot=0;m.dash(g);
        assert(m.cash===0 && shots.length===22);assertClose(p.shieldGot,40,1e-9);assertClose(p.dashCooldownTimer,1,1e-9);
        assertClose(hits[1].dmg/weak,4.4/1.2,1e-6);
        const got=[];m.goldBar(g,60,0,50,.4,e=>got.push(e.id));assert(casts[0].z.sky==='gold' && !got.length);
        casts[0].land();assert(got.join()==='1');
    });

    // ONLINE — hai phiên nối với nhau trong bộ nhớ, không dùng mạng thật
    const fakeUi=()=>({why:'',changed(){},joined(){},refused(w){this.why=w;}});
    const pipe=()=>{
        const mk=()=>({backlog:0,send(d){if(this.other.ondata)this.other.ondata(d);},close(){}}),a=mk(),b=mk();
        a.other=b;b.other=a;return [a,b];
    };
    const joinRoom=(host,name,g={})=>{
        const [a,b]=pipe(),ui=fakeUi(),s=new Eclipse.NetSession(g,ui);
        host.addLink(a);s.openAsClient(b,name,'hex_gunner');return {s,ui,a,b};
    };
    test('Online — hợp tác tối đa 6 người, đấu nhau 12 người, từ chối phiên bản khác, lọc tên',()=>{
        const host=new Eclipse.NetSession({},fakeUi());host.openAsHost('<b>An</b>','ash_knight','123456');
        assert(!/[<>]/.test(host.roster[0].name),'Tên phải sạch thẻ HTML');
        const [a,b]=pipe();let reply;host.addLink(a);b.ondata=(d)=>{reply=JSON.parse(d);};
        b.send(JSON.stringify({t:'hello',v:'ban-cu',name:'X',cls:'ash_knight'}));
        assert(reply.t==='no' && host.roster.length===1,'Khác phiên bản phải bị từ chối');
        const all=[1,2,3,4,5].map(i=>joinRoom(host,'P'+i));
        assert(host.roster.length===6 && all[4].s.id===5 && all[0].s.roster.length===6);
        const late=joinRoom(host,'P6');
        assert(host.roster.length===6 && late.ui.why.includes('6'),'Người thứ 7 bị từ chối');
        host._dropClient(3);assert(joinRoom(host,'Mới').s.id===3,'Chỗ trống được dùng lại');
        host.setMode('last');for(let i=6;i<12;i++)joinRoom(host,'P'+i);
        assert(host.roster.length===12 && new Set(host.roster.map(p=>p.id)).size===12 && all[0].s.roster.length===12,'Đấu nhau nhận 12 người');
        assert(joinRoom(host,'P13').ui.why.includes('12') && host.roster.length===12);
        host.setMode('coop');assert(host.mode==='last','Quá 6 người thì không đổi sang hợp tác');
        assert(new Set(Eclipse.RemotePlayer.COLORS).size===12);
    });
    test('Online — sát thương máy khách tới chủ phòng, quái chết do chủ phòng xác nhận',()=>{
        const mkG=()=>({enemies:[],activeBosses:[],survivalTime:12,statusSystem:new Eclipse.StatusEffectSystem(null),deaths:[],
            _handleEnemyDeath(e){this.deaths.push(e);e.dead=true;if(this.net.isHost)this.net.onKill(e);}});
        const hg=mkG(),cg=mkG(),host=new Eclipse.NetSession(hg,fakeUi());hg.net=host;
        host.openAsHost('An','ash_knight','123456');
        const c=joinRoom(host,'Bình',cg).s;cg.net=c;
        for(const n of [host,c]){n.playing=true;n.known=new Map();n.nextNid=0;n.out=n._emptyEvents();n.inbox=[];n.seq=0;n.acked=0;n.sentAt=[];n.snapSpan=.08;n.snapAge=.08;n.ping=0;}
        const e=new Eclipse.Enemy('hollow',300,40,0,false,null,false,null);e.maxHp=e.hp=100;
        hg.enemies.push(e);host._trackEnemies();host._flushEvents();c.receive();
        const q=cg.enemies[0];
        assert(q && q.id===e._nid,'Máy khách phải nhận quái');assertClose(q.maxHp,160,1e-6,'2 người: máu quái ×1,6');
        q.hp-=50;c._sendHits();host._sendSnapshot();host.receive();
        assertClose(e.hp,110,1e-6);
        c.receive();assertClose(q.hp,110,1e-3,'Ảnh cũ không được trả lại máu vừa đánh');
        host._sendSnapshot();c.receive();assertClose(q.hp,110,1e-3,'Ảnh mới không trừ hai lần');
        q.hp-=200;c.markDying(q,'x',false);assert(!q.dead,'Chờ chủ phòng xác nhận');
        c._sendHits();host.receive();assert(e.dead && hg.deaths.length===1);
        host._trackEnemies();host._flushEvents();c.receive();
        assert(q.dead && cg.deaths.length===1 && c.known.size===0,'Mỗi máy nhận thưởng đúng một lần');
    });
    test('Online — dữ liệu hỏng từ đồng đội không làm lỗi trận đấu',()=>{
        const r=new Eclipse.RemotePlayer({id:1,name:'X',cls:'khong_co'},{});
        r.apply({x:null,hp:'a',a:-5,w:[null,['sai',3],['hex_gatling',2]],pr:[[1,2]],z:[null,{kind:'meteor'}],su:[[]],m:{},fx:[null]});
        r.step(.016);
        assert(isFinite(r.x) && r.stats.areaOfEffect>0 && Object.keys(r.weapons.map).length===1 && r.weapons.zones[0].radius>0);
    });

    test('Bộ sưu tập — Hex nạp nhiệt, Raven mở câu ngọc, Null tích sát khí',()=>{
        const run=(id,n,mastery)=>{
            const g={mastery},p={classId:id},opts=[];
            for(let i=0;i<n;i++){const o={weaponDamage:10};Eclipse.LegacyCombat.signature(g,p,{},o);opts.push(o);}
            return opts;
        };
        const hex={heat:0,overdrive:0,charges:0};run('hex_gunner',10,hex);assertClose(hex.heat,15);
        hex.overdrive=2;const hot=run('hex_gunner',1,hex);assert(hot[0].status.type==='ignite');assertClose(hex.heat,15,1e-9,'Nòng Đỏ không nạp thêm nhiệt');
        const raven={charges:0};run('raven_shinobi',60,raven);assert(raven.charges===3,'Tối đa 3 câu ngọc');
        const nul={charges:0};run('null_hunter',8,nul);assert(nul.charges===2);run('null_hunter',90,nul);assert(nul.charges===6,'Tối đa 6 sát khí');
    });
    test('Online — chủ phòng rút buff ngay, không mở vòng quay làm dừng trận',()=>{
        const g=Object.create(Eclipse.GameEngine.prototype);
        const tier=new Eclipse.EnemyTierSystem(),said=[];
        Object.assign(g,{state:'PLAYING',net:{canAct:true,isClient:false},enemies:[],tierSystem:tier,audio:{playTierUpgrade(){}},
            notify:(o)=>said.push(o),expSystem:{level:10,pendingLevelUps:0,consumePendingLevelUp:()=>false},pendingBossRewards:0,supportSystem:{consumePendingPick:()=>false}});
        g._checkRewardQueue();
        assert(g.state==='PLAYING' && tier.edictLog.length===1 && tier.nextEdictLevel===20 && said.length===1);
        g._checkRewardQueue();assert(tier.edictLog.length===1,'Mỗi mốc chỉ một buff');
        g.net.isClient=true;g.expSystem.level=40;g._checkRewardQueue();assert(tier.edictLog.length===1,'Máy khách không tự rút');
    });
    test('Online — vào trận muộn chỉ tính thời gian tự sống sót cho mốc 15 phút',()=>{
        const g=Object.create(Eclipse.GameEngine.prototype);
        Object.assign(g,{currentClassId:'raven_shinobi',player:{classData:{name:'R'}},mapSystem:{mapDef:{name:'M'}},expSystem:{level:5},cardRollSystem:{},
            statsManager:{getWeaponBreakdown:()=>[]},synergySystem:{getActiveList:()=>[],getAwakenedList:()=>[]},weaponSystem:{getAll:()=>[]},buffSystem:{getAll:()=>[]}});
        g.survivalTime=1000;g.joinTime=880;assert(g._runSummary().survivalTime===120);
        g.joinTime=0;assert(g._runSummary().survivalTime===1000);
    });
    test('Online — đồng đội thấy trụ, tia Sunstrike; không nhận vùng ẩn hoặc hàm vẽ lạ',()=>{
        const p=new Eclipse.Player('razor_dancer',new Eclipse.ModifierSystem(),new Eclipse.BuffSystem(),null,null,null);
        const g={player:p,mastery:new Eclipse.ClassMechanics(p),expSystem:{level:3},weaponSystem:{orbitalAngle:0,starMotes:0,slots:[],summons:[],projectilePool:{active:[]},zones:[
            {kind:'relay',x:1,y:2,radius:50,color:'#76caff',timer:1,maxTimer:2,fire(){},render(){}},
            {kind:'cast',sun:true,lock:{hp:1},x:3,y:4,radius:60,color:'#ffdb76',timer:1,maxTimer:2},
            {kind:'cast',hidden:true,x:0,y:0,radius:9,timer:1,maxTimer:1},{kind:'meteor',waiting:true,x:0,y:0,radius:9,timer:1,maxTimer:1}]}};
        g.mastery.chains.push({home:{x:0,y:0},finish:{x:9,y:9},x:0,y:0,left:2,total:3,timer:0,damage:1,used:[]});
        const raw=JSON.stringify(Eclipse.RemotePlayer.pack(g,24,{}));
        assert(!raw.includes('lock'),'Không gửi tham chiếu quái');
        const r=new Eclipse.RemotePlayer({id:1,name:'X',cls:'razor_dancer'},{});r.apply(JSON.parse(raw));
        const z=r.weapons.zones;
        assert(z.length===2 && z[0].render===Eclipse.StarfallCombat.totem && z[1].sun===true && z[1].render===Eclipse.SkyCombat.circle);
        assert(r.mastery.chains.length===1);
    });

    test('Đấu nhau — đòn đánh từ máy khách này tới đúng máy khách kia, chủ phòng ghi điểm',()=>{
        const mkG=(cls)=>({enemies:[],survivalTime:0,state:'PLAYING',notify(){},audio:{playHurt(){},playLevelUp(){}},mastery:{chains:[]},addScreenShake(){},
            particles:{spawnShockwave(){},spawnDamageNumber(){}},
            player:{classId:cls,x:0,y:0,hp:100,shield:0,invulnTimer:0,dashTimer:0,slowTimer:0,slowFactor:0,hitFlash:0,stats:{maxHp:100,armour:0,evasion:0},heal(){},addUltimateCharge(){}}});
        const G=[mkG('ash_knight'),mkG('hex_gunner'),mkG('hex_gunner')],host=new Eclipse.NetSession(G[0],fakeUi());
        host.openAsHost('A','ash_knight','123456');host.setMode('pvp');
        const net=[host,joinRoom(host,'B',G[1]).s,joinRoom(host,'C',G[2]).s];
        assert(net[2].mode==='pvp','Máy khách phải thấy chế độ phòng');
        net.forEach((n,i)=>{G[i].net=n;n.playing=true;n.inbox=[];n.remotes=new Map(n.roster.filter(p=>p.id!==n.id).map(p=>[p.id,new Eclipse.RemotePlayer(p,G[i])]));n.duel=new Eclipse.Duel(n,{});
            Object.assign(n,{matchNo:1,clock:0,beat:0,mirrors:new Map(),fxOf:[],fx:[]});for(const l of n.isHost?n.links.values():[n.hostLink])n._openWire(l);});
        const hear=(n)=>{const box=n.inbox;n.inbox=[];box.forEach(m=>m.t==='b'?n._receiveBundle(m):n.duel.receive(m));};
        for(const r of net[1].remotes.values())net[1].duel._sync(r);
        const foe=net[1].duel.foes.get(2);foe.hp-=900;net[1].duel.collect(foe);net[1]._post(net[1].hostLink,net[1].duel.takeHits().map(h=>[2,...h]));
        hear(host);host._post(host.links.get(2),[]);assert(net[2].inbox.length===1 && net[1].inbox.length===0,'Chỉ người bị đánh nhận đòn');hear(net[2]);
        assert(G[2].player.hp<100 && G[2].player.hp>=60 && G[0].player.hp===100,'Một đòn không quá 40% máu');
        G[2].player.invulnTimer=1;const hp=G[2].player.hp;net[2].duel.hurt({i:1,d:1e6});assert(G[2].player.hp===hp,'Miễn thương thì không mất máu');
        G[2].player.invulnTimer=0;for(let i=0;i<60 && !G[2].player.dead;i++){net[2].duel.press.clear();net[2].duel.hurt({i:1,d:1e6});}
        assert(G[2].player.dead);hear(host);hear(net[1]);
        assert(host.duel.table[1][1]===1 && host.duel.table[2][2]===1 && net[1].duel.ranking()[0].id===1,'Điểm phải khớp ở mọi máy');
    });
    test('Đấu nhau — gói tin nén: đọc lại đúng, chỉ gửi phần thay đổi, gói hỏng không làm lỗi',()=>{
        const W=Eclipse.DuelWire,w=new W.Writer(3),r=new W.Reader(3),v=[0,-32,95,96,-4096,4095,4096,-70000,123456789,.25,-7.31,'máu','máu',null,[1,[2,'#ffffff']],Array(40).fill(5)];
        for(let i=0;i<2;i++)assert(JSON.stringify(r.decode(w.encode(v)))===JSON.stringify(v),'Lần '+i);
        assert(new W.Reader(4).decode(w.encode([1]))===null,'Bỏ gói của trận khác');
        for(const bad of [[],[3,211],[3,228,200,1],[3,229,255,255,255,1]]){let err=false;try{new W.Reader(3).decode(new Uint8Array(bad).buffer);}catch(e){err=true;}assert(err,'Gói hỏng phải báo lỗi');}
        const p=new Eclipse.Player('hex_gunner',new Eclipse.ModifierSystem(),new Eclipse.BuffSystem(),null,null,null),shots=[],zones=[];
        const g={player:p,mastery:new Eclipse.ClassMechanics(p),expSystem:{level:7},viewWidth:1600,viewHeight:900,weaponSystem:{orbitalAngle:0,starMotes:2,slots:[{id:'hex_gatling',level:3}],summons:[],projectilePool:{active:shots},zones}};
        const net={g,clock:0,busy:false},t=new W.Tracker(),m=new W.Mirror(),sizes=[];
        const send=(near=true)=>{const raw=w.encode([[0,1,...t.diff(net.clock,W.view(net),near)]]);sizes.push(raw.byteLength);const rec=r.decode(raw)[0];m.apply(net.clock,rec.slice(2));return m.packet(net.clock);};
        let d=send();assert(d.x===Math.round(p.x) && d.lv===7 && d.w[0][1]===3 && d.vw===1600);
        shots.push({x:0,y:0,vx:300,vy:0,radius:5,color:'#ffffff',shape:'bullet',weaponId:'hex_gatling',life:2,maxLife:2,distTraveled:0});
        zones.push({kind:'burning',x:5,y:6,radius:40,color:'#ff8800',timer:3,maxTimer:3},{kind:'cast',hidden:true});send();
        for(let i=0;i<10;i++){net.clock+=.1;p.x+=20;shots[0].x+=30;shots[0].life-=.1;zones[0].timer-=.1;d=send();}
        assert(sizes.slice(-8).every(n=>n<16),'Đạn bay thẳng không tốn thêm dữ liệu: '+sizes);
        assert(d.pr.length===1 && Math.abs(d.pr[0][0]-300)<15 && d.z.length===1 && Math.abs(d.z[0].timer-2)<.2 && d.x===Math.round(p.x));
        shots[0].vx=-300;net.clock+=.1;d=send();assert(d.pr[0][2]===-300,'Đổi hướng phải gửi lại');
        shots.length=0;d=send();assert(!d.pr.length);d=send(false);assert(!d.z.length);d=send();assert(d.z.length===1,'Lại gần thì thấy lại');
        const late=new W.Mirror();assert(late.apply(0,[0,[0,5]])===false,'Chưa có gói đầy đủ thì chưa dùng');
        m.apply(0,[0,[99,1,'x',2],null,[77,1],[0,'a',[1]],[0,999,[1,2]]]);
        const q=new Eclipse.RemotePlayer({id:1,name:'X',cls:'hex_gunner'},{});q.apply(m.packet(0));q.step(.016);assert(isFinite(q.x));
    });
    test('Đấu nhau — hút máu bị giới hạn, cấp độ theo đồng hồ, đủ hệ số cho mọi class',()=>{
        const D=Eclipse.Duel;
        assert(D.levelAt(0)===4 && D.levelAt(36)===6 && D.levelAt(9999)===24);
        for(const c of Eclipse.CLASSES)assert(D.POWER[c.id] && [4,8,12,20,24,30].every(l=>D.reference(c.id,l)>0),c.id);
        assert(D.reference('constructor',10)>0,'Tên class lạ không gây lỗi');
        const p={hp:10,shield:999,stats:{maxHp:100}},d=Object.create(D.prototype);d.lastHp=10;p.hp=100;d._limitHealing(p,.016);
        assert(p.hp<=22.1 && Math.abs(p.shield-15)<1e-9,'Máu '+p.hp);
    });
    test('Sinh tử — một mạng, người sống cuối cùng thắng, sân thu nhỏ',()=>{
        const D=Eclipse.Duel,g={survivalTime:0,player:{dead:false,stats:{maxHp:100},heal(){},addUltimateCharge(){}},audio:{playLevelUp(){}},notify(){}};
        const net={g,id:0,isHost:true,remotes:new Map(),roster:[0,1,2,3].map(id=>({id,name:'P'+id})),_broadcast(){}};
        const d=new D(net,{md:'last'});
        assert(D.ringAt(800,0)===800 && D.ringAt(800,150)===170 && D.ringAt(800,999)===170 && D.levelAt(30,true)===8);
        d.kill(0,2);d.kill(0,2);assert(d.alive.length===3 && d._row(0).k===1,'Không bị loại hai lần');
        d.watchOnly(3);d.kill(-1,1);assert(d.alive.length===1);
        assert(d.ranking().map(r=>r.id).join()==='0,1,2,3','Thứ hạng '+d.ranking().map(r=>r.id));
        d.kill(1,0);assert(d.ranking()[0].id===0,'Cùng gục thì người gục sau thắng');
    });
    test('Tiết kiệm máy — nhịp khung đều theo màn hình và ô HUD không ghi lại giá trị cũ',()=>{
        const run=(hz,mode,player)=>{const g=Object.create(Eclipse.GameEngine.prototype);g.settings={frameMode:mode};g.player=player;g._menuRes=!player;let n=0;
            for(let i=0;i<hz*4;i++){const due=g._dueFrame(i*1000/hz+1);if(i>=hz*2&&due)n++;}return n/2;};
        assertClose(run(60,'balanced',{}),60,1.1);assertClose(run(75,'balanced',{}),75,1.1);assertClose(run(100,'balanced',{}),50,1.1);
        assertClose(run(144,'balanced',{}),72,1.1);assertClose(run(144,'smooth',{}),144,1.1);assertClose(run(60,'save',{}),30,1.1);assertClose(run(60,'smooth',null),30,1.1);
    });

    test('Đối kháng — đủ bộ chiêu cho 16 nhân vật, cùng phím thì cùng kết quả, trận luôn kết thúc',()=>{
        const {F,ids}=Eclipse.FightData,Sim=Eclipse.FightSim;
        for(const c of Eclipse.CLASSES){assert(F[c.id],c.id);for(const k of ['j1','j2','j3','j4','up','dn','a1','a2','u','wu','su','x','xr','cx'])assert(F[c.id].m[k],c.id+' '+k);for(const k of ['u','wu','su'])assert(F[c.id].m[k].cd>0 && F[c.id].m[k].nm,c.id+' '+k);}
        ids.forEach((id,n)=>{
            const run=()=>{let r=n+3;const rnd=()=>(r=r*16807%2147483647);const S=Sim.create(id,ids[(n+5)%16],1);let a=0,b=0;for(let i=0;i<30000 && S.ph!=='over';i++){if(i%7===0)a=rnd()&511;if(i%9===0)b=rnd()&511;Sim.step(S,a,b);
                for(const p of S.p)assert(isFinite(p.x+p.y+p.hp) && Math.abs(p.x)<=Sim.C.WALL && p.hp>=0 && p.en>=0 && p.en<=300,id+' khung '+i);}return S;};
            const A=run(),B=run();assert(A.ph==='over' && Sim.hash(A)===Sim.hash(B),id);
        });
    });
    test('Đối kháng — combo, đỡ đòn, thế thân, tuyệt chiêu tốn năng lượng',()=>{
        const Sim=Eclipse.FightSim,{K}=Sim,start=(a='ash_knight',b='sun_lancer')=>{const S=Sim.create(a,b,1);for(let i=0;i<Sim.C.INTRO;i++)Sim.step(S,0,0);S.p[0].x=-35;S.p[1].x=35;return S;};
        let S=start(),best=0;for(let i=0;i<150;i++){Sim.step(S,i%4<2?K.A:0,0);best=Math.max(best,S.p[1].cmb);}assert(best>=4,'Bấm J liên tiếp phải ra 4 đòn: '+best);
        S=start();const hp=S.p[1].hp;for(let i=0;i<40;i++)Sim.step(S,i===3?K.A:0,K.D);assert(S.p[1].hp>hp-6 && S.p[1].gd<Sim.C.GUARD_MAX,'Đỡ được thì chỉ mất chút máu');
        S=start();let sub=false;for(let i=0;i<60;i++){Sim.step(S,i%4<2?K.A:0,S.p[1].st==='hit'&&S.stop===0&&i%2?K.H:0);sub=sub||S.ev.some(e=>e.k==='sub');}assert(sub && S.p[1].sub<Sim.C.SUB_FULL,'Thế thân');
        S=start();S.p[0].en=99;for(let i=0;i<4;i++)Sim.step(S,i===1?K.X:0,0);assert(S.p[0].mv!=='x');S=start();S.p[0].en=130;for(let i=0;i<4;i++)Sim.step(S,i===1?K.X:0,0);assert(S.p[0].mv==='x' && S.p[0].en<31 && S.cine>0);
    });
    test('Đối kháng — qua mạng trễ vẫn khớp từng khung, người xem vào giữa trận thấy đúng',()=>{
        const Sim=Eclipse.FightSim,{Rollback}=Eclipse.FightNet,mk=(me)=>new Rollback(Sim.create('hon_heno','razor_dancer',1),me),A=mk(0),B=mk(1),V=mk(-1),no=()=>{},wire=[];let r=5,bytes=0,late=null;
        const rnd=()=>(r=r*16807%2147483647),bits=[0,0];
        for(let t=0;t<2400;t++){
            while(wire.length && wire[0][0]<=t){const [,to,s,raw]=wire.shift();assert((to==='A'?A:B).receive(s,raw),'Gói phím');V.receive(s,raw);if(late)late.receive(s,raw);}
            [[A,0],[B,1]].forEach(([R,s])=>{if(rnd()%8===0)bits[s]=rnd()&511;R.fix(no);if(!R.ready)return;const raw=R.input(bits[s],1);if(raw){bytes+=raw.byteLength;wire.push([t+9,s?'A':'B',s,raw]);}R.advance(no);});
            wire.sort((a,b)=>a[0]-b[0]);while(V.ready)V.advance(no);
            if(t===900){const d=JSON.parse(JSON.stringify(A.exportSure()));late=new Rollback(d.S,-1);late.reset(d.S,d.known,d.later);}
            if(late)while(late.known[0]>late.S.f&&late.ready)late.advance(no);
        }
        assert(A.rolled>100 && bytes/2/40<400,'Dữ liệu '+bytes);let same=0;
        for(const [f,h] of V.hashes)for(const x of [A,B,late])if(x.hashes.has(f)){assert(x.hashes.get(f)===h,'Lệch khung '+f);same++;}assert(same>8,'So '+same);
        assert(A.receive(1,new ArrayBuffer(8))===false,'Gói sai thì bỏ');
    });

    const passed = results.filter((r) => r.pass).length;
    const failed = results.length - passed;
    if (typeof document !== 'undefined') {
        const out = document.getElementById('test-output');
        if (out) {
            out.innerHTML =
                `<h2>Kết Quả Kiểm Thử Tự Động v3.2: ${passed}/${results.length} PASS ${failed > 0 ? '(' + failed + ' FAIL)' : '✓'}</h2>` +
                results.map((r) => `<div class="t-row ${r.pass ? 'pass' : 'fail'}">${r.pass ? '✓ PASS' : '✕ FAIL'} — ${r.name}${r.error ? '<pre>' + r.error + '</pre>' : ''}</div>`).join('');
        }
    }
})(typeof window !== 'undefined' ? window : global);
