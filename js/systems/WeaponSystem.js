/**
 * ============================================================================
 * WeaponSystem v3.2 — 220 Vũ Khí × 41 Support Skills × 28 Synergies (Activated & Awakened)
 * ============================================================================
 * Thứ tự xử lý chuẩn 13 bước cho Projectile & Combat:
 * 1. Base Weapon -> 2. Weapon Level -> 3. Passive Modifier -> 4. Projectile Modifier
 * -> 5. Projectile Split (Fork) -> 6. Pierce -> 7. Chain -> 8. Return -> 9. OnHit
 * -> 10. Elemental -> 11. Synergy -> 12. Temporary Buff -> 13. Final Damage
 *
 * Bảo vệ chống vòng lặp vô hạn:
 * - Mỗi Projectile có bộ đếm riêng cho Pierce, Chain, Return & hitIds riêng cho mỗi chiều bay!
 * - Đạn phụ từ Fork (`isForkChild`) không tự fork lại.
 * - Vụ nổ từ Explosive Execution (`isExecBlast`) không cộng vào bộ đếm kill.
 * - Bóng mờ từ Phantom Echo (`isEcho`) không sinh thêm bóng mờ.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class WeaponSystem {
        constructor(eventBus) {
            this.eventBus = eventBus;
            this.projectilePool = new Eclipse.ObjectPool(
                () => ({
                    x: 0, y: 0, vx: 0, vy: 0, radius: 6, life: 0, maxLife: 1,
                    weaponId: '', damageType: 'physical', weaponDamage: 10, skillMult: 1,
                    conversion: 0, color: '#fff', pierce: 0, maxPierce: 0, pierceDecay: 0,
                    pierceHits: 0, hitIds: new Set(), returnHitIds: new Set(),
                    homing: false, turnRate: 0, boomerang: false, returnTimer: 0,
                    canReturn: false, returning: false, returnDmgMult: 0.55,
                    chainLeft: 0, forkCount: 0, isForkChild: false,
                    spiralPhase: 0, isSpiral: false,
                    longshot: false, pointBlank: false, maxRange: 500, distTraveled: 0,
                    status: null, explodeRadius: 0, chainOnHit: 0, shape: 'bolt',
                    extraCritChance: 0, originX: 0, originY: 0, splitOnFirstHit: false,
                    onPiercedExplode: false, trailColor: null, bonusArrowEligible: false,
                    isNightThread: false, threadLinks: null, threadMaxLinks: 3,
                    isMagneticSpear: false, spearTargetX: 0, spearTargetY: 0,
                    supportIds: null, isFifthRhythm: false, isEcho: false, isEclipseReturnArrow: false
                }),
                (p) => {
                    p.shape = 'bolt';
                    p.hitIds.clear();
                    p.returnHitIds.clear();
                    p.homing = false; p.boomerang = false; p.canReturn = false; p.returning = false;
                    p.chainLeft = 0; p.forkCount = 0; p.isForkChild = false; p.isSpiral = false;
                    p.longshot = false; p.pointBlank = false; p.distTraveled = 0; p.pierceHits = 0; p.pierceDecay = 0;
                    p.status = null; p.explodeRadius = 0; p.chainOnHit = 0; p.extraCritChance = 0;
                    p.splitOnFirstHit = false; p.onPiercedExplode = false; p.trailColor = null;
                    p.bonusArrowEligible = false; p.isNightThread = false; p.threadLinks = null;
                    p.isMagneticSpear = false; p.supportIds = null; p.isFifthRhythm = false;
                    p.isEcho = false; p.isEclipseReturnArrow = false;
                    p.seek=null;p.seekTime=0;p.bounceTarget=null;p.bounces=0;p.curve=0;p.acrossX=0;p.acrossY=0;p.pinned=false;p.splashed=false;p.sideSeed=false;p.bloomed=false;
                    p.returnDmgMult=.55;p.maxPierce=0;p.pierce=0;p.conversion=0;
                },
                Eclipse.GAME_CONFIG.LIMITS.MAX_PROJECTILES
            );
            this.reset();
        }

        reset() {
            this.slots = [];
            this.map = Object.create(null);
            this.projectilePool.clear();
            this.zones = [];
            this.summons = [];
            this.pinnedSpears = [];      // W02 Magnetic Spear
            this.nightThreads = [];      // W03 Night Thread links
            this.phasePhantoms = [];     // W08 Phase Blade shadows
            this.solarAxeOrbits = [];    // SY06 Dual Solar Orbit anchored rings
            this.starMotes = 0;          // SY05 Fallen Constellation counter (0..6)
            this.eclipseReturnHits = 0;  // SY01 Eclipse Return awakened counter (0..3)
            this.eclipseVolleyCount = 0;
            this.orbitalAngle = 0;
            this.orbitDirection = 1;
            this.reverseOrbitBoostTimer = 0;
            this.expandOrbitTimer = 0;
            this.orbitalHitTimers = new Map();
            this.guardianBlockTimer = 0;
            this.harvestTimers = Object.create(null);
            this.execKillCounts = Object.create(null);
            this.echoQueues = [];        // S39 Phantom Echo & S16 Multistrike delayed actions
            this.synergyTimers = { gateOfBabylon: 2.0, magicOverload: 3.5, bladeDomain: 0.2, solarStorm: 0.35 };
            this.synergyVfx = [];        // 3-stage Synergy VFX (Anticipation -> Impact -> Dissipation)
        }

        initClassWeapon(weaponId) {
            this.reset();
            this.addOrUpgrade(weaponId, 1, true);
        }

        getAll() { return this.slots; }
        getLevel(weaponId) { return this.map[weaponId] ? this.map[weaponId].level : 0; }
        isFull() { return this.slots.length >= Eclipse.GAME_CONFIG.MAX_WEAPON_SLOTS; }

        addOrUpgrade(weaponId, targetLevel, isClassLocked) {
            const def = Eclipse.WEAPON_MAP[weaponId];
            if (!def) return false;
            const maxLv = Eclipse.GAME_CONFIG.MAX_ITEM_LEVEL;
            const existing = this.map[weaponId];
            if (existing) {
                const prevLv = existing.level;
                const next = targetLevel != null ? targetLevel : existing.level + 1;
                existing.level = Math.min(maxLv, Math.max(existing.level, next));
                if (prevLv < maxLv && existing.level === maxLv) existing.justAwakened = true;
                return true;
            }
            if (this.slots.length >= Eclipse.GAME_CONFIG.MAX_WEAPON_SLOTS) return false;
            const lv = Math.min(maxLv, Math.max(1, targetLevel || 1));
            const entry = {
                id: weaponId, level: lv, cooldownTimer: 0.15, auxTimer: 0,
                castCount: 0, locked: !!isClassLocked, justAwakened: lv === maxLv
            };
            this.slots.push(entry);
            this.map[weaponId] = entry;
            return true;
        }

        removeWeapon(weaponId, supportSystem) {
            const entry = this.map[weaponId];
            if (!entry || entry.locked) return false;
            if (supportSystem) supportSystem.unequipAllFromWeapon(weaponId);
            delete this.map[weaponId];
            this.slots = this.slots.filter((s) => s.id !== weaponId);
            return true;
        }

        getWeaponDamage(def, level) {
            return def.baseDamage + (level - 1) * def.dmgPerLv;
        }

        /**
         * Tính hồi chiêu thực tế của vũ khí có xét đến Support (Extended Duration, Blood Pact, Kinetic Force, Reverse Orbit).
         */
        getEffectiveCooldown(def, level, stats, prof, player) {
            const lvRed = 1 - (level - 1) * 0.024;
            const cdrMult = 1 - (stats.cooldownReduction || 0);
            let asTotal = Math.max(0.4, (stats.attackSpeed || 1) * (prof ? prof.attackSpeedMult : 1));
            if (prof && prof.has('blood_pact') && player && player.hp < player.stats.maxHp * 0.40) {
                asTotal *= 1.22;
            }
            let cd = def.cooldown * lvRed * cdrMult / asTotal;
            if (prof) cd *= prof.cooldownMult;
            if (prof && prof.has('kinetic_force') && player && player.kineticReady) {
                cd *= 0.65; // Hồi nhanh hơn 35% sau khi chạy đủ 6× đường kính
            }
            if (player && player.perfectDashCdrReady > 0) {
                cd *= (1 - player.perfectDashCdrReady);
            }
            return Math.max(0.12, cd);
        }

        /**
         * Phản ứng của Vũ Khí, Support & Synergy khi người chơi Dash!
         * - S38 Reverse Orbit: Đảo chiều quay & 2x tốc độ quay trong 1s.
         * - W03 Night Thread Lv12: Cắt đồng loạt mọi sợi chỉ xuyên nhóm quái!
         * - SY06 Dual Solar Orbit: Lưu vòng rìu tại vị trí cũ (+ đường cắt nối 2 tâm khi Awakened).
         * - W08 Phase Blade Lv8 + SY09 Twin Phantoms: Đổi hướng & trảm dấu X phát nổ!
         */
        onPlayerDash(player, engine) {
            const sup = engine.supportSystem;
            const syn = engine.synergySystem;

            // S38 Reverse Orbit
            if (sup && sup.hasSupportOnAnyWeapon('reverse_orbit')) {
                this.orbitDirection *= -1;
                this.reverseOrbitBoostTimer = 1.0;
                // Awakened BLADE DOMAIN: phóng 6 lưỡi kiếm khí
                if (syn.isAwakened('blade_domain')) {
                    for (let k = 0; k < 6; k++) {
                        const a = (k * Math.PI * 2) / 6;
                        const p = this.projectilePool.acquire();
                        p.x = player.x; p.y = player.y;
                        p.vx = Math.cos(a) * 540; p.vy = Math.sin(a) * 540;
                        p.radius = 9; p.maxLife = 0.7; p.life = 0.7;
                        p.weaponId = 'orbital_blades'; p.damageType = 'physical';
                        p.weaponDamage = 28 + this.getLevel('orbital_blades') * 5;
                        p.skillMult = 1.1; p.color = '#FFE08A'; p.pierce = 4; p.shape = 'crescent';
                    }
                }
            }

            // W03 Night Thread Lv12: Dash cắt đồng loạt mọi sợi chỉ đang nối!
            const ntSlot = this.map.night_thread;
            if (ntSlot && ntSlot.level >= 12 && this.nightThreads.length > 0) {
                const dmg = this.getWeaponDamage(Eclipse.WEAPON_MAP.night_thread, ntSlot.level) * 1.65;
                for (let i = 0; i < this.nightThreads.length; i++) {
                    const th = this.nightThreads[i];
                    if (th.a && !th.a.dead && th.b && !th.b.dead) {
                        engine.particles.spawnBeam(th.a.x, th.a.y, th.b.x, th.b.y, 10, '#DC3657', 0.22);
                        const midX = (th.a.x + th.b.x) * 0.5;
                        const midY = (th.a.y + th.b.y) * 0.5;
                        const near = engine.grid.queryRadius(midX, midY, Math.hypot(th.b.x - th.a.x, th.b.y - th.a.y) * 0.6 + 24, []);
                        for (let k = 0; k < near.length; k++) {
                            if (this._pointToSegmentDist(near[k].x, near[k].y, th.a.x, th.a.y, th.b.x, th.b.y) <= 24) {
                                engine.dealPlayerHit(near[k], { weaponId: 'night_thread', weaponDamage: dmg, skillMultiplier: 1.2, damageType: 'physical' });
                            }
                        }
                    }
                }
                this.nightThreads.length = 0;
            }

            // SY06 DUAL SOLAR ORBIT: Lưu vòng rìu tại vị trí cũ
            if (syn.isActive('dual_solar_orbit')) {
                const saLv = this.getLevel('solar_axe') || 1;
                this.solarAxeOrbits.push({
                    x: player.x, y: player.y, life: 3.2 * player.stats.duration, maxLife: 3.2 * player.stats.duration,
                    radius: 115 * player.stats.areaOfEffect,
                    dmg: this.getWeaponDamage(Eclipse.WEAPON_MAP.solar_axe, saLv),
                    awakened: syn.isAwakened('dual_solar_orbit'),
                    tickTimer: 0.25
                });
                if (this.solarAxeOrbits.length > 2) this.solarAxeOrbits.shift();
            }

            // SY09 TWIN PHANTOMS & W08 Phase Blade Lv8
            if (this.map.phase_blade && this.phasePhantoms.length > 0) {
                const lv = this.map.phase_blade.level;
                const dmg = this.getWeaponDamage(Eclipse.WEAPON_MAP.phase_blade, lv);
                const awakened = syn.isAwakened('twin_phantoms') && syn.canTriggerFinisher('twin_phantoms');
                const tgt = engine.grid.findNearest(player.x, player.y, 320);
                const cx = tgt ? tgt.x : player.x + player.dashDirX * 85;
                const cy = tgt ? tgt.y : player.y + player.dashDirY * 85;

                if (awakened) {
                    syn.markFinisherUsed('twin_phantoms');
                    this._spawnSynergyVfx('x_cross_burst', cx, cy, '#9F8CFF', 145 * player.stats.areaOfEffect, 0.75);
                    engine.particles.spawnSlash(cx, cy, 120 * player.stats.areaOfEffect, 0.78, Math.PI * 0.9, '#9F8CFF', 0.32, 16);
                    engine.particles.spawnSlash(cx, cy, 120 * player.stats.areaOfEffect, -0.78, Math.PI * 0.9, '#E2B8FF', 0.32, 16);
                    const hits = engine.grid.queryRadius(cx, cy, 145 * player.stats.areaOfEffect, []);
                    for (let i = 0; i < hits.length; i++) {
                        engine.dealPlayerHit(hits[i], { weaponId: 'phase_blade', weaponDamage: dmg * 2.4, skillMultiplier: 1.35, damageType: 'void' });
                    }
                } else if (syn.isActive('twin_phantoms') || lv >= 8) {
                    engine.particles.spawnSlash(cx, cy, 95 * player.stats.areaOfEffect, player.facingAngle + Math.PI * 0.5, Math.PI * 0.85, '#B875FF', 0.24, 12);
                    const hits = engine.grid.queryRadius(cx, cy, 105 * player.stats.areaOfEffect, []);
                    for (let i = 0; i < hits.length; i++) {
                        engine.dealPlayerHit(hits[i], { weaponId: 'phase_blade', weaponDamage: dmg * 1.25, skillMultiplier: 1.1, damageType: 'void' });
                    }
                }
            }
        }

        /** Khi quái chết bởi vũ khí cụ thể -> xử lý S40 Explosive Execution & S30 Elemental Proliferation */
        onWeaponKill(enemy, weaponId, engine, isExecBlast) {
            if (!weaponId || isExecBlast) return;
            const sup = engine.supportSystem;
            if (!sup) return;
            const prof = sup.computeWeaponSupportProfile(weaponId);

            // S40 EXPLOSIVE EXECUTION: Hạ 3 quái bằng vũ khí -> xác thứ 3 phát nổ 65% sát thương!
            if (prof.has('explosive_execution')) {
                this.execKillCounts[weaponId] = (this.execKillCounts[weaponId] || 0) + 1;
                if (this.execKillCounts[weaponId] >= 3) {
                    this.execKillCounts[weaponId] = 0;
                    const wDef = Eclipse.WEAPON_MAP[weaponId];
                    const lv = this.getLevel(weaponId) || 1;
                    const dmg = wDef ? this.getWeaponDamage(wDef, lv) * 0.65 : 25;
                    const r = 95 * engine.player.stats.areaOfEffect;
                    engine.particles.spawnShockwave(enemy.x, enemy.y, r, '#FF623D', 0.28, 5);
                    engine.particles.spawnBurst(enemy.x, enemy.y, '#FF623D', 12, 60, 180, 2.5, 5, 0.2, 0.4);
                    const near = engine.grid.queryRadius(enemy.x, enemy.y, r, []);
                    for (let i = 0; i < near.length; i++) {
                        if (near[i].id === enemy.id) continue;
                        engine.dealPlayerHit(near[i], {
                            weaponId, weaponDamage: dmg, skillMultiplier: 1.0, damageType: 'fire', isExecBlast: true
                        });
                    }
                }
            }

            // S30 ELEMENTAL PROLIFERATION: Lây trạng thái sang 2 mục tiêu gần nhất (50% thời lượng, 1 thế hệ!)
            if (prof.has('elemental_proliferation') && enemy.statuses && !enemy._proliferatedChild) {
                const near = engine.grid.queryRadius(enemy.x, enemy.y, 165 * engine.player.stats.areaOfEffect, []);
                let spread = 0;
                for (let i = 0; i < near.length && spread < 2; i++) {
                    const o = near[i];
                    if (o.id === enemy.id || o.dead) continue;
                    spread++;
                    o._proliferatedChild = true;
                    const st = enemy.statuses;
                    if (st.ignite.time > 0.3) engine.statusSystem.applyStatus(o, 'ignite', { dps: st.ignite.dps, duration: st.ignite.time * 0.5, weaponId });
                    if (st.shock.time > 0.3) engine.statusSystem.applyStatus(o, 'shock', { amp: st.shock.amp, duration: st.shock.time * 0.5, weaponId });
                    if (st.poison.stacks.length > 0) {
                        const top = st.poison.stacks[st.poison.stacks.length - 1];
                        engine.statusSystem.applyStatus(o, 'poison', { dps: top.dps, duration: top.time * 0.5, weaponId });
                    }
                    if (st.bleeding.stacks.length > 0) {
                        const top = st.bleeding.stacks[st.bleeding.stacks.length - 1];
                        engine.statusSystem.applyStatus(o, 'bleeding', { dps: top.dps, duration: top.time * 0.5, weaponId });
                    }
                }
            }
        }

        update(dt, player, engine) {
            const stats = player.stats;
            const syn = engine.synergySystem;
            const sup = engine.supportSystem;

            syn.updateCooldowns(dt);
            if (this.reverseOrbitBoostTimer > 0) this.reverseOrbitBoostTimer = Math.max(0, this.reverseOrbitBoostTimer - dt);
            if (this.guardianBlockTimer > 0) this.guardianBlockTimer = Math.max(0, this.guardianBlockTimer - dt);
            this.expandOrbitTimer += dt;
            for (const wid in this.harvestTimers) {
                if (this.harvestTimers[wid] > 0) this.harvestTimers[wid] = Math.max(0, this.harvestTimers[wid] - dt);
            }

            // Quán tính Orbital (P06 Inertia) + S38 Reverse Orbit 2x
            const inertiaMult = 1 + Math.min(stats.orbitalInertiaMax || 0, player.moveStreakTimer * 0.25);
            const reverseBoost = this.reverseOrbitBoostTimer > 0 ? 2.0 : 1.0;
            const orbitSpeed = 2.6 * stats.attackSpeed * inertiaMult * reverseBoost * (syn.isActive('blade_domain') ? 1.55 : 1.0);
            this.orbitalAngle += orbitSpeed * this.orbitDirection * dt;

            this.orbitalHitTimers.forEach((v, k) => {
                if (v - dt <= 0) this.orbitalHitTimers.delete(k);
                else this.orbitalHitTimers.set(k, v - dt);
            });

            // S35 GUARDIAN: Nếu có bất kỳ summon weapon nào gắn Guardian, chặn 1 đạn quái mỗi 5s!
            if (sup && sup.hasSupportOnAnyWeapon('guardian') && this.guardianBlockTimer <= 0 && engine.enemyProjectiles.length > 0) {
                for (let ep = engine.enemyProjectiles.length - 1; ep >= 0; ep--) {
                    const pr = engine.enemyProjectiles[ep];
                    if (Math.hypot(pr.x - player.x, pr.y - player.y) <= 78) {
                        engine.enemyProjectiles.splice(ep, 1);
                        this.guardianBlockTimer = 5.0;
                        engine.particles.spawnShockwave(pr.x, pr.y, 40, '#5CD6FF', 0.22, 4);
                        break;
                    }
                }
            }

            // Cập nhật từng vũ khí trong 5 slot
            for (let i = 0; i < this.slots.length; i++) {
                const slot = this.slots[i];
                const def = Eclipse.WEAPON_MAP[slot.id];
                if (!def) continue;
                const prof = sup ? sup.computeWeaponSupportProfile(slot.id) : this._emptyProfile();

                if (slot.justAwakened) {
                    slot.justAwakened = false;
                    engine.onWeaponAwakened(def);
                }

                if(slot.id==='briar_seed'){
                    engine.mastery.tend(engine,dt,slot,def,prof);
                    continue;
                }
                if (slot.id === 'infernal_greatsword') {
                    this._updateInfernalGreatsword(dt, slot, def, prof, player, engine);
                    continue;
                }
                if (slot.id === 'orbital_blades') {
                    this._updateOrbitalBlades(dt, slot, def, prof, player, engine);
                    continue;
                }
                if (slot.id === 'solar_axe') {
                    this._updateSolarAxeOrbit(dt, slot, def, prof, player, engine);
                }

                slot.cooldownTimer -= dt;
                if (slot.cooldownTimer <= 0) {
                    const fired = this._fireWeapon(slot, def, prof, player, engine, false);
                    if (fired) {
                        slot.cooldownTimer = this.getEffectiveCooldown(def, slot.level, stats, prof, player);
                        if (slot.id === 'hex_gatling') slot.cooldownTimer /= engine.mastery.spinRate();
                        else if (slot.id === 'cursed_arsenal' && engine.mastery.frenzy) slot.cooldownTimer /= 1.8;
                        if (prof.has('kinetic_force') && player.kineticReady) player.kineticReady = false;
                        if (player.perfectDashCdrReady > 0) player.perfectDashCdrReady = 0;
                    } else {
                        slot.cooldownTimer = 0.14;
                    }
                }
            }

            // Xử lý hàng chờ Echo (S39 Phantom Echo, S16 Multistrike, W08 Phase Blade Lv4)
            for (let i = this.echoQueues.length - 1; i >= 0; i--) {
                const eq = this.echoQueues[i];
                eq.timer -= dt;
                if (eq.timer <= 0) {
                    eq.fn();
                    this.echoQueues.splice(i, 1);
                }
            }

            this._updateSynergyPassives(dt, player, engine);
            this._updatePinnedSpears(dt, player, engine);
            this._updateNightThreads(dt, player, engine);
            this._updateSolarAxeAnchors(dt, player, engine);
            this._updatePhasePhantoms(dt);
            this._updateSynergyVfx(dt);
            this._updateProjectiles(dt, player, engine);
            this._lowArt=engine.particles.reducedEffects;
            this._updateZones(dt, player, engine);
            this._updateSummons(dt, player, engine);
        }

        _emptyProfile() {
            return {
                ids: [], has: () => false, dmgMult: 1, dmgVsEliteBossMult: 1, cooldownMult: 1,
                attackSpeedMult: 1, areaMult: 1, durationMult: 1, projCountAdd: 0, projSpeedMult: 1,
                pierceAdd: 0, chainAdd: 0, summonAdd: 0, armorPenAdd: 0, rangeMult: 1
            };
        }

        /** Tính hệ số sát thương tổng từ Support Universal (Fifth Rhythm, Fortification, Apex Hunter...) */
        _computeCastDamageMult(slot, prof, player, isEcho) {
            let mult = prof.dmgMult;
            let isFifth = false;
            if (!isEcho && prof.has('fifth_rhythm') && slot.castCount % 5 === 0) {
                mult *= 1.60;
                isFifth = true;
            }
            if (prof.has('fortification') && player.fortificationStacks > 0) {
                mult *= (1 + player.fortificationStacks * 0.08);
            }
            if (isEcho) {
                mult *= (1 + (player.stats.echoDamageBonus || 0)); // P02 Tuning Fork
            }
            return { mult, isFifth };
        }

        /** Áp dụng toàn bộ hiệu ứng On-Hit từ 40 Support Skills + 12 Passive mới lên 1 mục tiêu */
        _dealWeaponHit(enemy, opts, prof, player, engine) {
            if (!enemy || enemy.dead) return null;
            const p = prof || this._emptyProfile();
            const extraMore = Array.isArray(opts.extraMoreMultipliers) ? opts.extraMoreMultipliers.slice() : [];

            // S02 Apex Hunter & S36 Predator Command
            if (p.dmgVsEliteBossMult > 1.0 && (enemy.isElite || enemy.isBoss)) {
                extraMore.push(p.dmgVsEliteBossMult);
            }
            // P01 Parallax Eye (Projectile quay về)
            if (opts.isReturning && (player.stats.returnDamageBonus || 0) > 0) {
                extraMore.push(1 + player.stats.returnDamageBonus);
            }
            // P02 Tuning Fork (Echo / Aftershock / Multistrike)
            if (opts.isEcho && (player.stats.echoDamageBonus || 0) > 0) {
                extraMore.push(1 + player.stats.echoDamageBonus);
            }

            // S18 Armor Breaker: gấp đôi sát thương lên Shield + gián đoạn quái thường!
            if (p.has('armor_breaker')) {
                if (enemy.shield > 0) enemy.shield = Math.max(0, enemy.shield - opts.weaponDamage * 1.2);
                if (!enemy.isBoss && enemy.interruptCast) enemy.interruptCast();
            }

            // P10 Cold Blood: đánh liên tục lên cùng Elite/Boss tích tầng
            if ((enemy.isElite || enemy.isBoss) && (player.stats.coldBloodPerStack || 0) > 0) {
                enemy.coldBloodStacks = Math.min(20, (enemy.coldBloodStacks || 0) + 1);
            }

            // S29 Corrosion: -4% Armour trong 3s (tối đa 5 tầng)
            if (p.has('corrosion')) {
                enemy.corrosionStacks = Math.min(5, (enemy.corrosionStacks || 0) + 1);
                enemy.corrosionTimer = 3.0;
            }

            // S32 Swift Affliction: dồn DoT vào 70% thời lượng (+42% DPS)
            let statusOpt = opts.status ? { ...opts.status } : null;
            if (statusOpt && p.has('swift_affliction') && statusOpt.dps) {
                statusOpt.dps *= 1.42;
                statusOpt.duration = (statusOpt.duration || 3.5) * 0.70;
            }

            const res = engine.dealPlayerHit(enemy, {
                ...opts,
                status: statusOpt,
                extraMoreMultipliers: extraMore,
                extraArmorPen: p.armorPenAdd,
                ignoreFrontShield: p.has('armor_breaker'),
                hitFromX: opts.hitFromX != null ? opts.hitFromX : player.x,
                hitFromY: opts.hitFromY != null ? opts.hitFromY : player.y
            });

            if (!res || enemy.dead) return res;

            // S26 Ignition: thêm Ignite 20% hit dmg trong 2s
            if (p.has('ignition')) {
                engine.statusSystem.applyStatus(enemy, 'ignite', {
                    dps: res.damage * 0.12, duration: 2.0, durationMult: player.stats.duration,
                    magnitude: player.stats.statusMagnitude, weaponId: opts.weaponId
                });
            }

            // S27 Frostbite: đánh trúng 3 lần trong 2s -> chậm 30% trong 1.2s + Freeze Buildup
            if (p.has('frostbite')) {
                const now = engine.survivalTime;
                if (!enemy._fbWindow || now - enemy._fbWindow > 2.0) { enemy._fbWindow = now; enemy._fbHits = 0; }
                enemy._fbHits++;
                if (enemy._fbHits >= 3 && (!enemy._fbCd || now >= enemy._fbCd)) {
                    enemy._fbHits = 0;
                    enemy._fbCd = now + 2.5;
                    engine.statusSystem.applyStatus(enemy, 'freeze', {
                        buildup: 55, freezeDuration: 1.5, durationMult: player.stats.duration,
                        magnitude: player.stats.statusMagnitude, weaponId: opts.weaponId
                    });
                }
            }

            // S28 Electrification: đánh trúng 4 lần -> phóng Lightning Arc sang 2 mục tiêu gần nhất!
            if (p.has('electrification') && !opts.isSupportArc) {
                enemy._elecHits = (enemy._elecHits || 0) + 1;
                if (enemy._elecHits >= 4) {
                    enemy._elecHits = 0;
                    const excl = new Set([enemy.id]);
                    for (let k = 0; k < 2; k++) {
                        const nxt = engine.grid.findNearest(enemy.x, enemy.y, 240, excl);
                        if (!nxt) break;
                        excl.add(nxt.id);
                        engine.particles.spawnLightning(enemy.x, enemy.y, nxt.x, nxt.y, '#5FA8FF', 2.8, 0.2);
                        engine.dealPlayerHit(nxt, {
                            weaponId: opts.weaponId, weaponDamage: opts.weaponDamage * 0.75,
                            skillMultiplier: 1.0, damageType: 'lightning', isSupportArc: true,
                            status: { type: 'shock', amp: 0.22, duration: 3.5 }
                        });
                    }
                }
            }

            // S33 Harvest: mỗi 4s kích nổ tức thì toàn bộ DoT còn lại trên mục tiêu!
            if (p.has('harvest') && (this.harvestTimers[opts.weaponId] || 0) <= 0 && enemy.statuses) {
                const st = enemy.statuses;
                let burst = 0;
                if (st.ignite.time > 0) { burst += st.ignite.dps * st.ignite.time; st.ignite.time = 0; st.ignite.dps = 0; }
                if (st.poison.stacks.length > 0) {
                    st.poison.stacks.forEach((s) => { burst += s.dps * s.time; });
                    st.poison.stacks.length = 0;
                }
                if (st.bleeding.stacks.length > 0) {
                    st.bleeding.stacks.forEach((s) => { burst += s.dps * s.time; });
                    st.bleeding.stacks.length = 0;
                }
                if (burst > 5) {
                    this.harvestTimers[opts.weaponId] = 4.0;
                    engine.particles.spawnShockwave(enemy.x, enemy.y, 55, '#DC3657', 0.22, 3);
                    engine.particles.spawnDamageNumber(enemy.x, enemy.y - 20, burst, true, '#DC3657', 'HARVEST ' + Math.round(burst));
                    engine.applyRawDoTDamage(enemy, burst, opts.damageType || 'void', opts.weaponId);
                }
            }

            return res;
        }

        // ==================== ORBITAL WEAPONS ====================

        /** Quái chạm mũi vũ khí quỹ đạo (vùng rộng) hoặc thân lưỡi mảnh nối từ người chơi ra mũi */
        _orbitHits(player, bx, by, width, engine) {
            const dx = bx - player.x, dy = by - player.y;
            const len = Math.hypot(dx, dy) || 1;
            const sx = player.x + (dx / len) * 28, sy = player.y + (dy / len) * 28;
            return engine.grid.queryRadius((player.x + bx) * 0.5, (player.y + by) * 0.5, len * 0.5 + width, [])
                .filter((e) => Math.hypot(e.x - bx, e.y - by) <= width + e.radius
                    || this._pointToSegmentDist(e.x, e.y, sx, sy, bx, by) <= 5 + e.radius);
        }

        _drawOrbitEdge(ctx, player, ang, r, color, op) {
            ctx.save();
            ctx.globalAlpha = op * 0.38;
            ctx.translate(player.x, player.y);
            ctx.rotate(ang);
            ctx.fillStyle = color;
            ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(r * 0.7, -7); ctx.lineTo(r, 0); ctx.lineTo(r * 0.7, 7); ctx.closePath(); ctx.fill();
            ctx.restore();
        }

        _getExpandingOrbitFactor(prof) {
            if (!prof.has('expanding_orbit')) return 1.0;
            const cyc = this.expandOrbitTimer % 3.0;
            return 1.0 + Math.sin((cyc / 3.0) * Math.PI) * 0.55;
        }

        _updateInfernalGreatsword(dt, slot, def, prof, player, engine) {
            const lv = slot.level;
            const stats = player.stats;
            const count = lv >= 12 ? 4 : (lv >= 4 ? 2 : 1);
            const radius = def.range * stats.areaOfEffect * prof.areaMult * (lv >= 8 ? 1.15 : 1.0) * this._getExpandingOrbitFactor(prof);
            const bladeWidth = 28 * stats.areaOfEffect * prof.areaMult;
            const dmg = this.getWeaponDamage(def, lv) * prof.dmgMult;

            slot.auxTimer += dt;
            if (lv >= 8 && slot.auxTimer >= (lv >= 12 ? 1.9 : 2.4) / stats.attackSpeed) {
                slot.auxTimer = 0;
                const novaR = radius * (lv >= 12 ? 1.55 : 1.25);
                engine.particles.spawnShockwave(player.x, player.y, novaR, '#FF623D', 0.35, 6);
                const targets = engine.grid.queryRadius(player.x, player.y, novaR, []);
                for (let t = 0; t < targets.length; t++) {
                    this._dealWeaponHit(targets[t], {
                        weaponId: def.id, weaponDamage: dmg * (lv >= 12 ? 1.55 : 1.0),
                        skillMultiplier: def.skillMult, damageType: 'fire', conversionFromPhysical: def.conversionFromPhysical,
                        status: { type: 'ignite', dps: dmg * 0.45, duration: 3.5 }
                    }, prof, player, engine);
                }
            }

            for (let b = 0; b < count; b++) {
                const ang = this.orbitalAngle * 1.1 + (b * Math.PI * 2) / count;
                const bx = player.x + Math.cos(ang) * radius;
                const by = player.y + Math.sin(ang) * radius;
                engine.particles.spawnTrail(bx, by, '#FF623D', 4.2, 0.2);
                engine.mapSystem.tryTriggerCrystalAt(bx, by, bladeWidth, engine);

                const hits = this._orbitHits(player, bx, by, bladeWidth, engine);
                for (let h = 0; h < hits.length; h++) {
                    const e = hits[h];
                    const hitKey = 'ig_' + b + '_' + e.id;
                    if (this.orbitalHitTimers.has(hitKey)) continue;
                    this.orbitalHitTimers.set(hitKey, Math.max(0.16, 0.34 / stats.attackSpeed));
                    this._dealWeaponHit(e, {
                        weaponId: def.id, weaponDamage: dmg, skillMultiplier: def.skillMult,
                        damageType: 'fire', conversionFromPhysical: def.conversionFromPhysical,
                        status: { type: 'ignite', dps: dmg * (lv >= 4 ? 0.48 : 0.30), duration: 3.5 }
                    }, prof, player, engine);
                }
            }
        }

        _updateOrbitalBlades(dt, slot, def, prof, player, engine) {
            const lv = slot.level;
            const stats = player.stats;
            const innerCount = lv >= 4 ? 4 : 2;
            const hasOuter = lv >= 8;
            const outerCount = lv >= 12 ? 5 : 4;
            const dmg = this.getWeaponDamage(def, lv) * prof.dmgMult;

            let expandFactor = this._getExpandingOrbitFactor(prof);
            if (lv >= 12) {
                slot.auxTimer += dt;
                const cycle = slot.auxTimer % 4.0;
                if (cycle > 2.6) expandFactor *= 1.0 + Math.sin(((cycle - 2.6) / 1.4) * Math.PI) * 1.25;
            }

            const innerR = def.range * stats.areaOfEffect * prof.areaMult * expandFactor;
            const outerR = (def.range + 62) * stats.areaOfEffect * prof.areaMult * expandFactor;

            const checkRing = (count, r, dir, ringTag) => {
                for (let b = 0; b < count; b++) {
                    const ang = this.orbitalAngle * dir + (b * Math.PI * 2) / count;
                    const bx = player.x + Math.cos(ang) * r;
                    const by = player.y + Math.sin(ang) * r;
                    const hits = this._orbitHits(player, bx, by, 20 * stats.areaOfEffect, engine);
                    for (let h = 0; h < hits.length; h++) {
                        const e = hits[h];
                        const key = ringTag + '_' + b + '_' + e.id;
                        if (this.orbitalHitTimers.has(key)) continue;
                        this.orbitalHitTimers.set(key, Math.max(0.15, 0.32 / stats.attackSpeed));
                        this._dealWeaponHit(e, {
                            weaponId: def.id, weaponDamage: dmg, skillMultiplier: def.skillMult, damageType: 'physical'
                        }, prof, player, engine);
                    }
                }
            };
            checkRing(innerCount, innerR, 1.35, 'ob_in');
            if (hasOuter) checkRing(outerCount, outerR, -1.1, 'ob_out');
        }

        _updateSolarAxeOrbit(dt, slot, def, prof, player, engine) {
            const lv = slot.level;
            const stats = player.stats;
            const dmg = this.getWeaponDamage(def, lv) * prof.dmgMult * 0.7;
            const r1 = 96 * stats.areaOfEffect * prof.areaMult * this._getExpandingOrbitFactor(prof);
            const rings = lv >= 4 ? [r1, r1 + 52] : [r1];
            for (let rIdx = 0; rIdx < rings.length; rIdx++) {
                const count = 2;
                const dir = rIdx === 0 ? 1.4 : -1.2;
                for (let b = 0; b < count; b++) {
                    const ang = this.orbitalAngle * dir + (b * Math.PI * 2) / count;
                    const bx = player.x + Math.cos(ang) * rings[rIdx];
                    const by = player.y + Math.sin(ang) * rings[rIdx];
                    const hits = this._orbitHits(player, bx, by, 22 * stats.areaOfEffect, engine);
                    for (let h = 0; h < hits.length; h++) {
                        const key = 'sa_' + rIdx + '_' + b + '_' + hits[h].id;
                        if (this.orbitalHitTimers.has(key)) continue;
                        this.orbitalHitTimers.set(key, 0.32);
                        this._dealWeaponHit(hits[h], {
                            weaponId: def.id, weaponDamage: dmg, skillMultiplier: 1.0, damageType: 'fire', conversionFromPhysical: 0.5
                        }, prof, player, engine);
                    }
                }
            }
        }

        // ==================== FIRING ALL 24 COOLDOWN WEAPONS ====================

        _fireWeapon(slot, def, prof, player, engine, isEcho, echoOrigin) {
            const lv = slot.level;
            const stats = player.stats;
            const syn = engine.synergySystem;

            if (!isEcho) slot.castCount = (slot.castCount || 0) + 1;
            const { mult: castMult, isFifth } = this._computeCastDamageMult(slot, prof, player, isEcho);
            const dmg = this.getWeaponDamage(def, lv) * castMult * (isEcho ? 0.50 : 1.0);
            const ox = echoOrigin ? echoOrigin.x : player.x;
            const oy = echoOrigin ? echoOrigin.y : player.y;

            // S39 PHANTOM ECHO: Sau mỗi 4 lần kích hoạt, lưu bóng mờ tại vị trí cũ bắn lặp lại 50% sát thương!
            if (!isEcho && prof.has('phantom_echo') && slot.castCount % 4 === 0) {
                const snapX = ox;
                const snapY = oy;
                engine.particles.spawnAfterimage(snapX, snapY, '#B875FF', 18, 'player');
                this.echoQueues.push({
                    timer: 0.38,
                    fn: () => this._fireWeapon(slot, def, prof, player, engine, true, { x: snapX, y: snapY })
                });
            }

            // S17 CRESCENT SLASH: Mỗi 3 đòn cận chiến phóng lưỡi liềm năng lượng 70% sát thương
            if (!isEcho && prof.has('crescent_slash') && def.tags.indexOf('melee') !== -1 && slot.castCount % 3 === 0) {
                const tgt = engine.grid.findNearest(ox, oy, 420);
                const ang = tgt ? Math.atan2(tgt.y - oy, tgt.x - ox) : player.facingAngle;
                const cp = this._spawnProjectile(ox, oy, ang, 500 * stats.projectileSpeed, def, dmg * 0.70, prof, stats, player);
                cp.radius = 18 * stats.areaOfEffect; cp.pierce = 6; cp.shape = 'crescent'; cp.color = '#DC3657';
            }

            if(def.legacy)return Eclipse.LegacyCombat.fire(this,slot,def,prof,player,engine,isEcho,ox,oy,dmg);
            if(def.starfall) return Eclipse.StarfallCombat.fire(this,slot,def,prof,player,engine,isEcho,ox,oy,dmg,echoOrigin);

            switch (def.id) {
                case 'thunder_codex':
                case 'thunder_chain': {
                    const isCodex = def.id === 'thunder_codex';
                    const chains = 3 + Math.floor(lv / 2) + (lv >= 4 && !isCodex ? 3 : 0) + stats.chainCount + prof.chainAdd;
                    const bolts = lv >= 12 ? 3 : (lv >= 4 && isCodex ? 2 : 1);
                    const startTarget = engine.grid.findNearest(ox, oy, def.range * 1.15);
                    if (!startTarget) return false;
                    engine.audio.playAttack('lightning');
                    const used = new Set();
                    for (let b = 0; b < bolts; b++) {
                        const first = b === 0 ? startTarget : (engine.grid.findNearest(ox, oy, def.range * 1.15, used) || startTarget);
                        used.add(first.id);
                        this._executeLightningChain(ox, oy, first, chains, dmg, def, lv, prof, player, engine, !isCodex && syn.isActive('thunder_god'));
                    }
                    return true;
                }

                case 'eclipse_bow': {
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.2);
                    if (!target) return false;
                    engine.audio.playAttack('void');
                    const baseAngle = Math.atan2(target.y - oy, target.x - ox);
                    const baseArrows = lv >= 12 ? 5 : (lv >= 4 ? 3 : 1);
                    const count = baseArrows + stats.projectileCount + prof.projCountAdd;
                    const spd = 620 * stats.projectileSpeed * prof.projSpeedMult * (lv >= 4 ? 1.15 : 1.0);
                    const pierce = 2 + Math.floor(lv / 3) + stats.pierce + prof.pierceAdd;

                    // SY01 ECLIPSE RETURN Activated: mỗi loạt thứ 3 bắn thêm mũi tên quay về kèm vầng trăng!
                    if (!isEcho) this.eclipseVolleyCount++;
                    const triggerSynergyReturn = syn.isActive('eclipse_return') && (this.eclipseVolleyCount % 3 === 0);

                    for (let i = 0; i < count; i++) {
                        const ang = baseAngle + (i - (count - 1) / 2) * 0.14;
                        const p = this._spawnProjectile(ox, oy, ang, spd, def, dmg, prof, stats, player);
                        p.pierce = pierce;
                        p.maxPierce = pierce;
                        p.shape = 'arrow';
                        p.color = isFifth ? '#FFE066' : '#B875FF';
                        p.trailColor = '#B875FF';
                        p.onPiercedExplode = lv >= 8;
                        p.explodeRadius = lv >= 12 ? 50 * stats.areaOfEffect * prof.areaMult : 0;
                        p.bonusArrowEligible = player.classId === 'void_ranger' && !isEcho;
                        if (triggerSynergyReturn) {
                            p.canReturn = true;
                            p.isEclipseReturnArrow = true;
                        }
                    }
                    return true;
                }

                case 'crimson_scythe': {
                    const target = engine.grid.findNearest(ox, oy, def.range * stats.areaOfEffect * 1.45);
                    const baseAngle = target ? Math.atan2(target.y - oy, target.x - ox) : player.facingAngle;
                    const radius = def.range * stats.areaOfEffect * prof.areaMult * (lv >= 12 ? 1.25 : 1.0);
                    const sweep360 = lv >= 12 || (prof.has('counter_assault') && player.counterAssaultTimer > 0);
                    if (sweep360 && player.counterAssaultTimer > 0) player.counterAssaultTimer = 0;

                    engine.audio.playAttack('physical');
                    const doSlash = (ang, span, mult, echoFlag) => {
                        engine.particles.spawnSlash(ox, oy, radius * 0.88, ang, span, isFifth ? '#FFE066' : '#DC3657', 0.24, sweep360 ? 20 : 15);
                        const nearby = engine.grid.queryRadius(ox, oy, radius, []);
                        for (let i = 0; i < nearby.length; i++) {
                            const e = nearby[i];
                            if (span < Math.PI * 1.99) {
                                const ea = Math.atan2(e.y - oy, e.x - ox);
                                if (Math.abs(Math.atan2(Math.sin(ea - ang), Math.cos(ea - ang))) > span * 0.55) continue;
                            }
                            const dist = Math.hypot(e.x - ox, e.y - oy);
                            const tipMult = (prof.has('blade_tip') && dist >= radius * 0.65) ? 1.45 : 1.0;
                            this._dealWeaponHit(e, {
                                weaponId: def.id, weaponDamage: dmg * mult * tipMult,
                                skillMultiplier: def.skillMult, damageType: 'physical', isEcho: echoFlag,
                                status: { type: 'bleeding', dps: dmg * 0.42, duration: 4.0 }
                            }, prof, player, engine);
                        }
                    };

                    if (sweep360) doSlash(baseAngle, Math.PI * 2, 1.15, isEcho);
                    else {
                        doSlash(baseAngle, Math.PI * 0.9, 1.0, isEcho);
                        if (lv >= 4) doSlash(baseAngle + Math.PI, Math.PI * 0.85, 0.9, isEcho);
                    }
                    if (!isEcho && prof.has('multistrike')) {
                        this.echoQueues.push({ timer: 0.22, fn: () => doSlash(baseAngle + Math.PI, Math.PI * 0.9, 0.45, true) });
                    }
                    if (lv >= 8) {
                        const p = this._spawnProjectile(ox, oy, baseAngle, 460 * stats.projectileSpeed, def, dmg * 0.85, prof, stats, player);
                        p.radius = 20 * stats.areaOfEffect; p.pierce = 99; p.boomerang = true; p.returnTimer = 0.55;
                        p.shape = 'crescent'; p.color = '#DC3657';
                        p.status = { type: 'bleeding', dps: dmg * 0.35, duration: 3.5 };
                    }
                    return true;
                }

                case 'glacier_hammer': {
                    const radius = def.range * stats.areaOfEffect * prof.areaMult * (lv >= 4 ? 1.22 : 1.0);
                    engine.audio.playAttack('cold');
                    engine.addScreenShake(4.2, 0.13);

                    const slam = (r, mult, instantFreezeInner, echoFlag) => {
                        engine.particles.spawnShockwave(ox, oy, r, '#72EDFF', 0.36, 7);
                        engine.particles.spawnBurst(ox, oy, '#72EDFF', 12, 70, 200, 3, 5, 0.25, 0.45, 'shard');
                        const hits = engine.grid.queryRadius(ox, oy, r, []);
                        for (let i = 0; i < hits.length; i++) {
                            const e = hits[i];
                            const d = Math.hypot(e.x - ox, e.y - oy);
                            const areaBonus = this._getAreaPositionMult(d, r, prof, e, ox, oy);
                            const buildup = instantFreezeInner && d < r * 0.55 ? 110 : (lv >= 4 ? 52 : 38);
                            this._dealWeaponHit(e, {
                                weaponId: def.id, weaponDamage: dmg * mult * areaBonus,
                                skillMultiplier: def.skillMult, damageType: 'cold',
                                conversionFromPhysical: def.conversionFromPhysical, isEcho: echoFlag,
                                status: { type: 'freeze', buildup, freezeDuration: 2.2 }
                            }, prof, player, engine);

                            // SY10 FROZEN JUDGMENT: 3 cú đập lên cùng mục tiêu tạo vết rạn băng -> Awakened nổ quạt mảnh băng!
                            if (syn.isActive('frozen_judgment')) {
                                e._glacierHits = (e._glacierHits || 0) + 1;
                                if (e._glacierHits >= 3) {
                                    e._glacierHits = 0;
                                    const awak = syn.isAwakened('frozen_judgment') && syn.canTriggerFinisher('frozen_judgment');
                                    if (awak) {
                                        syn.markFinisherUsed('frozen_judgment');
                                        this._spawnSynergyVfx('frost_fan', e.x, e.y, '#72EDFF', 165 * stats.areaOfEffect, 0.65);
                                        const fanAng = Math.atan2(e.y - oy, e.x - ox);
                                        for (let s = -3; s <= 3; s++) {
                                            const sp = this._spawnProjectile(e.x, e.y, fanAng + s * 0.16, 520, def, dmg * 1.15, prof, stats, player);
                                            sp.damageType = 'cold'; sp.color = '#72EDFF'; sp.shape = 'shard'; sp.pierce = 4;
                                        }
                                        engine.dealPlayerHit(e, { weaponId: 'glacier_hammer', weaponDamage: dmg * 2.1, skillMultiplier: 1.3, damageType: 'cold', extraArmorPen: 0.4 });
                                    } else {
                                        engine.particles.spawnFrostShatter(e.x, e.y, 90);
                                        engine.dealPlayerHit(e, { weaponId: 'glacier_hammer', weaponDamage: dmg * 1.25, skillMultiplier: 1.1, damageType: 'cold' });
                                    }
                                }
                            }
                        }
                    };

                    slam(radius, 1.0, lv >= 12, isEcho);
                    if (lv >= 4) this._scheduleDelayedBlast(ox, oy, radius * 1.18, 0.26, def.id, dmg * 0.75, 'cold', '#72EDFF', 50, prof);
                    if (!isEcho && prof.has('aftershock')) this._scheduleDelayedBlast(ox, oy, radius, 0.45, def.id, dmg * 0.40, 'cold', '#72EDFF', 35, prof, true);
                    if (lv >= 8) {
                        const spikes = (lv >= 12 ? 10 : 6) + stats.projectileCount + prof.projCountAdd;
                        for (let s = 0; s < spikes; s++) {
                            const p = this._spawnProjectile(ox, oy, (s * Math.PI * 2) / spikes, 460 * stats.projectileSpeed, def, dmg * 0.65, prof, stats, player);
                            p.shape = 'shard'; p.color = '#72EDFF'; p.pierce = 2 + stats.pierce + prof.pierceAdd;
                            p.status = { type: 'freeze', buildup: 35, freezeDuration: 1.8 };
                        }
                    }
                    return true;
                }

                case 'soul_lantern': {
                    const soulBonusCount = player.classId === 'necromancer' ? Math.floor((player.souls || 0) / 8) : 0;
                    const maxMinions = (lv >= 12 ? 7 : (lv >= 4 ? 5 : 3)) + soulBonusCount + prof.summonAdd;
                    const current = this.summons.filter((s) => s.source === 'soul_lantern').length;
                    if (current >= maxMinions) return true;
                    const toSpawn = Math.min(2 + prof.summonAdd, maxMinions - current);
                    const soulDmgMult = 1 + (player.souls || 0) * 0.015;
                    for (let i = 0; i < toSpawn; i++) {
                        const ang = Math.random() * Math.PI * 2;
                        const dur = (9.0 + lv * 0.4) * stats.duration * prof.durationMult;
                        this.summons.push({
                            source: 'soul_lantern', x: ox + Math.cos(ang) * 35, y: oy + Math.sin(ang) * 35, vx: 0, vy: 0,
                            radius: lv >= 12 && i === 0 ? 15 : 10, color: lv >= 12 && i === 0 ? '#B875FF' : '#70DD78',
                            life: dur, maxLife: dur, weaponId: def.id, weaponDamage: dmg * soulDmgMult * (lv >= 12 && i === 0 ? 1.5 : 1.0),
                            attackCd: 0.2, ranged: lv >= 8, explodeOnEnd: lv >= 8, isLord: lv >= 12 && i === 0,
                            predator: prof.has('predator_command'), shadowSwordTimer: 1.2
                        });
                    }
                    return true;
                }

                case 'meteor_call':return Eclipse.SkyCombat.rain(engine,this,def.id,lv,prof,dmg,ox,oy);

                case 'frost_nova': {
                    const baseR = def.range * stats.areaOfEffect * prof.areaMult * (lv >= 4 ? 1.35 : 1.0);
                    engine.audio.playAttack('cold');
                    engine.particles.spawnShockwave(ox, oy, baseR, '#72EDFF', 0.42, 6);
                    engine.particles.impact(ox,oy,baseR,'ice','#62cfff');
                    const hits = engine.grid.queryRadius(ox, oy, baseR, []);
                    for (let i = 0; i < hits.length; i++) {
                        const e = hits[i];
                        const d = Math.hypot(e.x - ox, e.y - oy);
                        const mult = this._getAreaPositionMult(d, baseR, prof, e, ox, oy);
                        const coldBonus = (e.statuses && (e.statuses.freeze.time > 0 || e.statuses.freeze.slowTime > 0) && lv >= 8) ? 1.35 : 1.0;
                        this._dealWeaponHit(e, {
                            weaponId: def.id, weaponDamage: dmg * mult * coldBonus,
                            skillMultiplier: def.skillMult, damageType: 'cold', isEcho,
                            status: { type: 'freeze', buildup: lv >= 4 ? 75 : 48, freezeDuration: 2.3 }
                        }, prof, player, engine);
                    }
                    if (lv >= 8) this._scheduleDelayedBlast(ox, oy, baseR * 1.15, 0.35, def.id, dmg * (lv >= 12 ? 1.2 : 0.8), 'cold', '#72EDFF', 70, prof);
                    if (!isEcho && prof.has('aftershock')) this._scheduleDelayedBlast(ox, oy, baseR, 0.45, def.id, dmg * 0.40, 'cold', '#72EDFF', 40, prof, true);
                    return true;
                }

                case 'void_core': {
                    const cluster = engine.grid.findDensestCluster(ox, oy, def.range * 1.15, 120);
                    if (!cluster) return false;
                    const count = lv >= 8 ? 2 : 1;
                    const radius = (lv >= 12 ? 150 : 115) * stats.areaOfEffect * prof.areaMult;
                    const dur = (lv >= 4 ? 2.8 : 2.1) * stats.duration * prof.durationMult;
                    engine.audio.playAttack('void');
                    for (let i = 0; i < count; i++) {
                        this.zones.push({
                            kind: 'black_hole', x: cluster.x + (i === 0 ? 0 : (Math.random() - 0.5) * 180),
                            y: cluster.y + (i === 0 ? 0 : (Math.random() - 0.5) * 180), radius,
                            life: dur, maxLife: dur, pullForce: lv >= 4 ? 245 : 165, tickTimer: 0.25,
                            weaponId: def.id, weaponDamage: dmg, damageType: 'void', color: '#B875FF',
                            applyCurse: lv >= 4, awakened: lv >= 12, explodeOnEnd: true,
                            living: prof.has('living_area'), aftershock: prof.has('aftershock'), prof
                        });
                    }
                    return true;
                }

                case 'venom_cloud': {
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.1);
                    if (!target) return false;
                    const count = lv >= 8 ? 3 : 1;
                    const radius = 85 * stats.areaOfEffect * prof.areaMult;
                    const dur = (4.2 + lv * 0.25) * stats.duration * prof.durationMult;
                    for (let i = 0; i < count; i++) {
                        this.zones.push({
                            kind: 'venom', x: target.x + (i === 0 ? 0 : (Math.random() - 0.5) * 130),
                            y: target.y + (i === 0 ? 0 : (Math.random() - 0.5) * 130), radius,
                            maxRadius: lv >= 4 ? radius * 1.45 : radius, life: dur, maxLife: dur,
                            tickTimer: 0.2, sporeTimer: 0.8, weaponId: def.id, weaponDamage: dmg,
                            slow: lv >= 4, awakened: lv >= 12, living: prof.has('living_area'), prof
                        });
                    }
                    return true;
                }

                case 'phantom_swords': {
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.2);
                    if (!target) return false;
                    const count = (lv >= 12 ? 6 : (lv >= 4 ? 3 : 2)) + stats.projectileCount + prof.projCountAdd;
                    const spd = 560 * stats.projectileSpeed * prof.projSpeedMult * (lv >= 12 ? 1.25 : 1.0);
                    engine.audio.playAttack('void');
                    for (let i = 0; i < count; i++) {
                        const spawnAng = (i * Math.PI * 2) / count + Math.random() * 0.3;
                        const sx = ox + Math.cos(spawnAng) * 28;
                        const sy = oy + Math.sin(spawnAng) * 28;
                        const p = this._spawnProjectile(sx, sy, Math.atan2(target.y - sy, target.x - sx), spd, def, dmg, prof, stats, player);
                        p.pierce = (lv >= 4 ? 3 : 1) + stats.pierce + prof.pierceAdd;
                        p.homing = true; p.turnRate = lv >= 8 ? 8.5 : 4.2; p.shape = 'sword';
                        p.color = '#9F8CFF'; p.trailColor = '#9F8CFF';
                    }
                    return true;
                }

                case 'solar_beam': {
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.1);
                    if (!target) return false;
                    const baseAngle = Math.atan2(target.y - oy, target.x - ox);
                    const beamLen = def.range * (1 + (stats.areaOfEffect - 1) * 0.5);
                    const beamWidth = (lv >= 4 ? 34 : 22) * stats.areaOfEffect * prof.areaMult;
                    const angles = lv >= 12
                        ? [baseAngle, baseAngle + Math.PI * 0.5, baseAngle + Math.PI, baseAngle + Math.PI * 1.5]
                        : (lv >= 8 ? [baseAngle - 0.28, baseAngle + 0.28] : [baseAngle]);
                    engine.audio.playAttack('fire');
                    for (let a = 0; a < angles.length; a++) {
                        this._fireSingleBeam(ox, oy, angles[a], beamLen, beamWidth, dmg, def, lv, prof, player, engine, false);
                    }
                    return true;
                }

                case 'blood_spear': {
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.15);
                    if (!target) return false;
                    const baseAngle = Math.atan2(target.y - oy, target.x - ox);
                    const count = (lv >= 4 ? 2 : 1) + stats.projectileCount + prof.projCountAdd;
                    const spd = 610 * stats.projectileSpeed * prof.projSpeedMult;
                    engine.audio.playAttack('spear');
                    for (let i = 0; i < count; i++) {
                        const ang = baseAngle + (i - (count - 1) / 2) * 0.13;
                        const p = this._spawnProjectile(ox, oy, ang, spd, def, dmg, prof, stats, player);
                        p.pierce = (lv >= 12 ? 99 : (lv >= 4 ? 5 : 3)) + stats.pierce + prof.pierceAdd;
                        p.splitOnFirstHit = lv >= 8; p.explodeRadius = lv >= 12 ? 42 * stats.areaOfEffect : 0;
                        p.shape = 'spear'; p.color = '#DC3657'; p.trailColor = '#DC3657';
                        p.status = { type: 'bleeding', dps: dmg * 0.48, duration: 4.5 };
                    }
                    return true;
                }

                case 'soul_wisps': {
                    const count = (lv >= 12 ? 5 : (lv >= 4 ? 3 : 2)) + Math.floor(stats.projectileCount / 2) + prof.summonAdd;
                    const current = this.summons.filter((s) => s.source === 'soul_wisps').length;
                    if (current >= 22) return true;
                    const toSpawn = Math.min(count, 22 - current);
                    for (let i = 0; i < toSpawn; i++) {
                        const ang = (i * Math.PI * 2) / toSpawn + Math.random() * 0.5;
                        const dur = 4.5 * stats.duration * prof.durationMult;
                        this.summons.push({
                            source: 'soul_wisps', x: ox + Math.cos(ang) * 32, y: oy + Math.sin(ang) * 32, vx: 0, vy: 0,
                            radius: 9, color: '#76F5C4', life: dur, maxLife: dur,
                            weaponId: def.id, weaponDamage: dmg, kamikaze: true,
                            explosionsLeft: lv >= 12 ? 2 : 1, explodeRadius: (lv >= 4 ? 78 : 56) * stats.areaOfEffect * prof.areaMult,
                            applyCurse: lv >= 8, predator: prof.has('predator_command'), shadowSwordTimer: 1.0, isMiniSplit: false
                        });
                    }
                    return true;
                }

                case 'earthquake': {
                    const radius = def.range * stats.areaOfEffect * prof.areaMult;
                    engine.audio.playExplosion();
                    engine.addScreenShake(4.8, 0.16);
                    const waves = lv >= 12 ? 3 : (lv >= 4 ? 2 : 1);
                    const hits = engine.grid.queryRadius(ox, oy, radius, []);
                    engine.particles.spawnShockwave(ox, oy, radius, '#D99B52', 0.42, 8);
                    for (let i = 0; i < hits.length; i++) {
                        const e = hits[i];
                        const d = Math.hypot(e.x - ox, e.y - oy);
                        const mult = this._getAreaPositionMult(d, radius, prof, e, ox, oy);
                        if (!e.isBoss) { e.x += ((e.x - ox) / (d || 1)) * 18; e.y += ((e.y - oy) / (d || 1)) * 18; }
                        this._dealWeaponHit(e, { weaponId: def.id, weaponDamage: dmg * mult, skillMultiplier: def.skillMult, damageType: 'physical' }, prof, player, engine);
                    }
                    for (let w = 1; w < waves; w++) this._scheduleDelayedBlast(ox, oy, radius * (1 + w * 0.22), w * 0.32, def.id, dmg * 0.85, 'physical', '#D99B52', 0, prof);
                    if (!isEcho && prof.has('aftershock')) this._scheduleDelayedBlast(ox, oy, radius, 0.45, def.id, dmg * 0.40, 'physical', '#D99B52', 0, prof, true);
                    if (lv >= 8 || syn.isActive('world_breaker')) {
                        for (let f = 0; f < (lv >= 12 ? 5 : 3); f++) {
                            const ang = (f * Math.PI * 2) / 3 + Math.random();
                            const d = radius * 0.65;
                            this.zones.push({
                                kind: 'fissure', x: ox + Math.cos(ang) * d, y: oy + Math.sin(ang) * d,
                                radius: 64 * stats.areaOfEffect, life: 2.0 * stats.duration * prof.durationMult,
                                maxLife: 2.0, tickTimer: 0.55, explosionsLeft: syn.isActive('world_breaker') ? 2 : 0,
                                weaponId: def.id, weaponDamage: dmg * 0.65, prof
                            });
                        }
                    }
                    return true;
                }

                case 'arcane_missiles': {
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.2);
                    if (!target) return false;
                    const count = (lv >= 12 ? 8 : (lv >= 4 ? 4 : 2)) + stats.projectileCount + prof.projCountAdd;
                    this._fireArcaneVolley(count, dmg, def, lv, prof, player, engine, ox, oy);
                    return true;
                }

                // ==================== 8 VŨ KHÍ MỚI (W01 – W08) ====================

                case 'death_bell': {
                    // W01: Sóng âm tím bạc lan rộng (mép sóng +45% dmg); Lv4 Echo Wave; Lv8 dội ngược; Lv12 giao sóng choáng!
                    const maxR = def.range * stats.areaOfEffect * prof.areaMult;
                    engine.audio.playAttack('void');
                    this.zones.push({
                        kind: 'death_bell_wave', x: ox, y: oy, radius: 14, maxRadius: maxR,
                        speed: 310, returning: false, canReturn: lv >= 8, lv12: lv >= 12,
                        hitIds: new Set(), weaponId: def.id, weaponDamage: dmg, prof, isEcho
                    });
                    if (lv >= 4 || (!isEcho && prof.has('aftershock'))) {
                        this.echoQueues.push({
                            timer: 0.42,
                            fn: () => {
                                this.zones.push({
                                    kind: 'death_bell_wave', x: ox, y: oy, radius: 14, maxRadius: maxR * 1.1,
                                    speed: 290, returning: false, canReturn: false, lv12: lv >= 12,
                                    hitIds: new Set(), weaponId: def.id, weaponDamage: dmg * 0.72, prof, isEcho: true
                                });
                            }
                        });
                    }
                    return true;
                }

                case 'magnetic_spear': {
                    // W02: Phóng ngọn lao ghim xuống đất, nối hồ quang điện giữa các điểm ghim!
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.15);
                    if (!target) return false;
                    engine.audio.playAttack('spear');
                    const ang = Math.atan2(target.y - oy, target.x - ox);
                    const p = this._spawnProjectile(ox, oy, ang, 640 * stats.projectileSpeed, def, dmg, prof, stats, player);
                    p.isMagneticSpear = true;
                    p.spearTargetX = target.x; p.spearTargetY = target.y;
                    p.pierce = 3 + prof.pierceAdd; p.shape = 'spear'; p.color = '#5FA8FF'; p.trailColor = '#5FA8FF';
                    return true;
                }

                case 'night_thread': {
                    // W03: Phóng kim xuyên qua nhiều mục tiêu & khâu liên kết sợi chỉ đỏ thẫm!
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.15);
                    if (!target) return false;
                    engine.audio.playAttack('physical');
                    const baseAngle = Math.atan2(target.y - oy, target.x - ox);
                    const count = 1 + stats.projectileCount + prof.projCountAdd;
                    for (let i = 0; i < count; i++) {
                        const ang = baseAngle + (i - (count - 1) / 2) * 0.14;
                        const p = this._spawnProjectile(ox, oy, ang, 620 * stats.projectileSpeed, def, dmg, prof, stats, player);
                        p.isNightThread = true;
                        p.threadLinks = [];
                        p.threadMaxLinks = (lv >= 4 ? 5 : 3) + prof.pierceAdd;
                        p.pierce = p.threadMaxLinks + stats.pierce;
                        p.shape = 'arrow'; p.color = '#DC3657'; p.trailColor = '#DC3657';
                    }
                    return true;
                }

                case 'firefly_hive': {
                    // W04: Triệu hồi đàn đom đóm săn đuổi rồi quay về người chơi!
                    const maxFlies = (lv >= 4 ? 6 : 3) + prof.summonAdd;
                    const current = this.summons.filter((s) => s.source === 'firefly_hive').length;
                    if (current >= maxFlies) return true;
                    const toSpawn = Math.min(2 + prof.summonAdd, maxFlies - current);
                    const dur = 7.0 * stats.duration * prof.durationMult;
                    for (let i = 0; i < toSpawn; i++) {
                        const a = Math.random() * Math.PI * 2;
                        this.summons.push({
                            source: 'firefly_hive', x: ox + Math.cos(a) * 26, y: oy + Math.sin(a) * 26, vx: 0, vy: 0,
                            radius: 7, color: '#FFE066', life: dur, maxLife: dur,
                            weaponId: def.id, weaponDamage: dmg, returningHome: false,
                            elementalMark: lv >= 8, lv12: lv >= 12, predator: prof.has('predator_command')
                        });
                    }
                    return true;
                }

                case 'solar_axe': {
                    // W05: Phóng rìu lửa về cụm quái đông nhất (Lv8 boomerang quay về, Lv12 nổ giao điểm!)
                    const cluster = engine.grid.findDensestCluster(ox, oy, def.range * 1.1, 100);
                    if (!cluster) return false;
                    engine.audio.playAttack('fire');
                    const baseAngle = Math.atan2(cluster.y - oy, cluster.x - ox);
                    const count = 1 + stats.projectileCount + prof.projCountAdd;
                    for (let i = 0; i < count; i++) {
                        const ang = baseAngle + (i - (count - 1) / 2) * 0.18;
                        const p = this._spawnProjectile(ox, oy, ang, 470 * stats.projectileSpeed, def, dmg * 1.15, prof, stats, player);
                        p.radius = 15 * stats.areaOfEffect; p.pierce = 6 + stats.pierce + prof.pierceAdd;
                        p.boomerang = lv >= 8; p.returnTimer = 0.55;
                        p.explodeRadius = lv >= 12 ? 64 * stats.areaOfEffect : 0;
                        p.shape = 'crescent'; p.color = '#FF9F2E'; p.trailColor = '#FF623D';
                    }
                    return true;
                }

                case 'sunset_prism': {
                    // W06: Quét quang tuyến hình cung để lại vệt nhiệt dưới đất!
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.1);
                    if (!target) return false;
                    const baseAngle = Math.atan2(target.y - oy, target.x - ox);
                    const beamLen = def.range * (1 + (stats.areaOfEffect - 1) * 0.45);
                    const width = 26 * stats.areaOfEffect * prof.areaMult;
                    engine.audio.playAttack('fire');

                    const sweep = (dir) => {
                        for (let s = -2; s <= 2; s++) {
                            const ang = baseAngle + s * 0.15 * dir;
                            this._fireSingleBeam(ox, oy, ang, beamLen, width, dmg * 0.55, def, lv, prof, player, engine, false);
                            // Để lại vệt nhiệt trên mặt đất
                            const hx = ox + Math.cos(ang) * beamLen * 0.55;
                            const hy = oy + Math.sin(ang) * beamLen * 0.55;
                            this.zones.push({
                                kind: 'burning', x: hx, y: hy, radius: 52 * stats.areaOfEffect,
                                life: 2.6 * stats.duration * prof.durationMult, maxLife: 2.6, tickTimer: 0.35,
                                weaponId: def.id, weaponDamage: dmg * 0.25, isSunsetHeat: true
                            });
                        }
                    };
                    sweep(1);
                    if (lv >= 4) this.echoQueues.push({ timer: 0.35, fn: () => sweep(-1) });

                    // SY07 SHATTERED DAWN Awakened: 3 tia hợp thành Lăng Kính phóng chùm sáng cực đại!
                    if (syn.isAwakened('shattered_dawn') && syn.canTriggerFinisher('shattered_dawn')) {
                        syn.markFinisherUsed('shattered_dawn');
                        this._spawnSynergyVfx('prism_focus', ox + Math.cos(baseAngle) * 140, oy + Math.sin(baseAngle) * 140, '#FFD166', 120, 0.7);
                        this._fireSingleBeam(ox, oy, baseAngle, beamLen * 1.35, width * 2.1, dmg * 2.3, def, lv, prof, player, engine, true);
                    }
                    return true;
                }

                case 'earth_drum': {
                    // W07: Tạo vết nứt dọc hướng di chuyển gần nhất; Lv4 phân nhánh; Lv8 địa chấn; Lv12 giao điểm nổ!
                    const dirA = player.facingAngle;
                    engine.audio.playExplosion();
                    engine.addScreenShake(3.5, 0.12);
                    const branches = lv >= 4 ? [dirA - 0.32, dirA, dirA + 0.32] : [dirA];
                    const r = 64 * stats.areaOfEffect * prof.areaMult;
                    for (let b = 0; b < branches.length; b++) {
                        for (let step = 1; step <= 3; step++) {
                            const fx = ox + Math.cos(branches[b]) * (step * 88);
                            const fy = oy + Math.sin(branches[b]) * (step * 88);
                            this.zones.push({
                                kind: 'fissure', x: fx, y: fy, radius: r,
                                life: 2.2 * stats.duration * prof.durationMult, maxLife: 2.2,
                                tickTimer: 0.35, explosionsLeft: lv >= 12 ? 2 : 1,
                                weaponId: def.id, weaponDamage: dmg * 0.78, prof
                            });
                        }
                    }
                    if (lv >= 8) {
                        engine.particles.spawnShockwave(ox, oy, 165 * stats.areaOfEffect, '#D99B52', 0.35, 6);
                        const near = engine.grid.queryRadius(ox, oy, 165 * stats.areaOfEffect, []);
                        for (let i = 0; i < near.length; i++) {
                            this._dealWeaponHit(near[i], { weaponId: def.id, weaponDamage: dmg * 0.9, skillMultiplier: 1.0, damageType: 'physical' }, prof, player, engine);
                        }
                    }
                    // SY08 EARTH DRAGON AWAKENING: Hút quái & phun trào dải gai đá khổng lồ!
                    if (syn.isActive('earth_dragon') && syn.canTriggerFinisher('earth_dragon')) {
                        const awak = syn.isAwakened('earth_dragon');
                        syn.markFinisherUsed('earth_dragon');
                        const gx = ox + Math.cos(dirA) * 180;
                        const gy = oy + Math.sin(dirA) * 180;
                        this._spawnSynergyVfx('earth_dragon', gx, gy, '#D99B52', 175 * stats.areaOfEffect, 0.8);
                        const targets = engine.grid.queryRadius(gx, gy, 175 * stats.areaOfEffect, []);
                        for (let i = 0; i < targets.length; i++) {
                            if (awak && !targets[i].isBoss) {
                                targets[i].x += (gx - targets[i].x) * 0.45;
                                targets[i].y += (gy - targets[i].y) * 0.45;
                            }
                            this._dealWeaponHit(targets[i], { weaponId: def.id, weaponDamage: dmg * (awak ? 2.4 : 1.5), skillMultiplier: 1.3, damageType: 'physical' }, prof, player, engine);
                        }
                    }
                    return true;
                }

                case 'phase_blade': {
                    // W08: Chém về trước & lưu bóng mờ tại vị trí cũ!
                    const target = engine.grid.findNearest(ox, oy, def.range * 1.35);
                    const ang = target ? Math.atan2(target.y - oy, target.x - ox) : player.facingAngle;
                    const r = def.range * stats.areaOfEffect * prof.areaMult;
                    engine.audio.playAttack('void');

                    const slashAt = (sx, sy, a, mult, echoFlag) => {
                        engine.particles.spawnSlash(sx, sy, r * 0.9, a, Math.PI * 0.85, '#9F8CFF', 0.22, 14);
                        const hits = engine.grid.queryRadius(sx, sy, r, []);
                        for (let i = 0; i < hits.length; i++) {
                            const e = hits[i];
                            const ea = Math.atan2(e.y - sy, e.x - sx);
                            if (Math.abs(Math.atan2(Math.sin(ea - a), Math.cos(ea - a))) > Math.PI * 0.48) continue;
                            const dist = Math.hypot(e.x - sx, e.y - sy);
                            const tipMult = (prof.has('blade_tip') && dist >= r * 0.65) ? 1.45 : 1.0;
                            this._dealWeaponHit(e, {
                                weaponId: def.id, weaponDamage: dmg * mult * tipMult,
                                skillMultiplier: def.skillMult, damageType: 'void',
                                conversionFromPhysical: def.conversionFromPhysical, isEcho: echoFlag
                            }, prof, player, engine);
                        }
                    };

                    slashAt(ox, oy, ang, 1.0, isEcho);
                    this.phasePhantoms.push({ x: ox, y: oy, angle: ang, life: 2.2 });
                    if (this.phasePhantoms.length > 4) this.phasePhantoms.shift();

                    if (lv >= 4 || (!isEcho && prof.has('multistrike'))) {
                        const px = ox, py = oy;
                        this.echoQueues.push({
                            timer: 0.26,
                            fn: () => slashAt(px, py, ang + (lv >= 12 ? Math.PI * 0.5 : 0.2), lv >= 12 ? 1.25 : 0.55, true)
                        });
                    }
                    return true;
                }
            }
            return false;
        }

        /** Khởi tạo Projectile chuẩn theo 13 bước kèm đủ cờ Support (Returning, Chain, Fork, Spiral, Longshot, Point Blank) */
        _spawnProjectile(x, y, angle, speed, def, dmg, prof, stats, player) {
            const p = this.projectilePool.acquire();
            p.x = x; p.y = y; p.originX = x; p.originY = y;
            p.vx = Math.cos(angle) * speed;
            p.vy = Math.sin(angle) * speed;
            p.radius = 7;
            const range = (def.range || 500) * (prof ? prof.rangeMult : 1.0);
            p.maxRange = range;
            p.maxLife = Math.max(0.45, (range / Math.max(120, speed)) * 1.15);
            p.life = p.maxLife;
            p.weaponId = def.id;
            p.damageType = def.damageType || 'physical';
            p.conversion = def.conversionFromPhysical || 0;
            p.weaponDamage = dmg;
            p.skillMult = def.skillMult || 1.0;
            p.color = def.color || '#fff';
            p.pierce = stats.pierce + (prof ? prof.pierceAdd : 0);
            p.maxPierce = p.pierce;
            p.pierceDecay = (prof && prof.has('piercing_projectiles')) ? 0.12 : 0;
            p.canReturn = !!(prof && prof.has('returning_projectiles'));
            p.returnDmgMult = 0.55;
            p.chainLeft = prof ? (prof.chainAdd||0)+(stats.chainCount||0) : 0;
            p.bounces=0;
            p.forkCount = prof && prof.has('forking_projectiles') ? 2 : 0;
            p.isSpiral = !!(prof && prof.has('spiral_projectiles'));
            p.spiralPhase = 0;
            p.longshot = !!(prof && prof.has('longshot'));
            p.pointBlank = !!(prof && prof.has('point_blank'));
            p.supportIds = prof ? prof.ids : [];
            return p;
        }

        _getAreaPositionMult(dist, radius, prof, enemy, cx, cy) {
            let mult = 1.0;
            if (prof.has('concentrated_effect') && dist <= radius * 0.5) mult *= 1.55;
            if (prof.has('outer_ring') && dist >= radius * 0.55) {
                mult *= 1.50;
                if (enemy && !enemy.isBoss) {
                    const d = dist || 1;
                    enemy.x += ((enemy.x - cx) / d) * 20;
                    enemy.y += ((enemy.y - cy) / d) * 20;
                }
            }
            return mult;
        }

        _scheduleDelayedBlast(x, y, radius, delay, weaponId, weaponDamage, damageType, color, buildup, prof, isEcho) {
            this.zones.push({
                kind: 'delayed_slam', x, y, radius, timer: delay,
                weaponId, weaponDamage, damageType, color, buildup, prof, isEcho: !!isEcho
            });
        }

        _fireArcaneVolley(count, dmg, def, lv, prof, player, engine, ox, oy) {
            const stats = player.stats;
            const spd = 490 * stats.projectileSpeed * prof.projSpeedMult;
            engine.audio.playAttack('lightning');
            for (let i = 0; i < count; i++) {
                const ang = (i * Math.PI * 2) / count + Math.random() * 0.3;
                const p = this._spawnProjectile(ox, oy, ang, spd, def, dmg, prof, stats, player);
                p.radius = 6; p.maxLife = 2.0; p.life = 2.0;
                p.color = '#A18CFF'; p.trailColor = '#A18CFF';
                p.homing = true; p.turnRate = lv >= 4 ? 9.5 : 6.0;
                p.explodeRadius = lv >= 8 ? 42 * stats.areaOfEffect : 0;
                if(lv>=12)p.chainLeft+=2;
                p.shape = 'orb';
            }
        }

        _executeLightningChain(fromX, fromY, firstTarget, maxBounces, baseDmg, def, lv, prof, player, engine, branchTwice) {
            const hitSet = new Set();
            const isStormWeaver = player.classId === 'storm_weaver';
            const syn = engine.synergySystem;
            const hasAbsZero = syn.isActive('absolute_zero_syn');
            const groundAmp = player.stats.chainAmpPerBounce || 0;

            const hop = (ox, oy, target, bounceIdx, remaining) => {
                if (!target || target.dead || remaining <= 0) return;
                hitSet.add(target.id);
                engine.particles.spawnLightning(ox, oy, target.x, target.y, '#5FA8FF', bounceIdx === 0 ? 3.2 : 2.3, 0.18);

                const extraMore = [];
                if (isStormWeaver) extraMore.push(Math.pow(1.1, bounceIdx));
                if (groundAmp > 0) extraMore.push(1 + Math.min(1.20, bounceIdx * groundAmp)); // P03 Grounding Wire

                this._dealWeaponHit(target, {
                    weaponId: def.id, weaponDamage: baseDmg, skillMultiplier: def.skillMult,
                    damageType: 'lightning', extraMoreMultipliers: extraMore,
                    status: { type: 'shock', amp: lv >= 4 ? 0.28 : 0.20, duration: 4.0 }
                }, prof, player, engine);

                if (hasAbsZero && target.statuses && target.statuses.freeze.time > 0) {
                    const blastR = 95 * player.stats.areaOfEffect;
                    engine.particles.spawnShockwave(target.x, target.y, blastR, '#72EDFF', 0.30, 5);
                    const splash = engine.grid.queryRadius(target.x, target.y, blastR, []);
                    for (let s = 0; s < splash.length; s++) {
                        engine.dealPlayerHit(splash[s], { weaponId: 'synergy', weaponDamage: baseDmg * 1.4, skillMultiplier: 1.0, damageType: 'cold' });
                    }
                }

                const jumpRange = (lv >= 12 ? 500 : 360) * (1 + (player.stats.areaOfEffect - 1) * 0.3);
                if (remaining > 1) {
                    const branches = branchTwice && bounceIdx < 3 ? 2 : 1;
                    for (let b = 0; b < branches; b++) {
                        const next = engine.grid.findNearest(target.x, target.y, jumpRange, hitSet);
                        if (next) hop(target.x, target.y, next, bounceIdx + 1, remaining - 1);
                    }
                } else if (def.id === 'thunder_codex' && lv >= 8) {
                    engine.particles.spawnSkyStrike(target.x, target.y, '#5FA8FF', 22, 320, 0.25);
                    engine.particles.spawnShockwave(target.x, target.y, 75 * player.stats.areaOfEffect, '#5FA8FF', 0.25, 4);
                }
            };
            hop(fromX, fromY, firstTarget, 0, maxBounces);
        }

        _fireSingleBeam(x1, y1, angle, length, width, dmg, def, lv, prof, player, engine, isPrismChild) {
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const x2 = x1 + cos * length;
            const y2 = y1 + sin * length;
            engine.particles.spawnBeam(x1, y1, x2, y2, width, def.color || '#FFD166', 0.30);

            if (engine.synergySystem.isActive('supernova')) {
                for (let z = 0; z < this.zones.length; z++) {
                    const zn = this.zones[z];
                    if (zn.kind === 'meteor' && !zn.supernovaPrimed && this._pointToSegmentDist(zn.x, zn.y, x1, y1, x2, y2) <= width + zn.radius * 0.6) {
                        zn.supernovaPrimed = true;
                    }
                }
            }

            // P07 Ash Lens: kiểm tra xem beam có quét qua vùng cháy không
            let crossesFire = false;
            if (player.stats.beamBurnBonus > 0 || engine.synergySystem.isActive('shattered_dawn')) {
                for (let z = 0; z < this.zones.length; z++) {
                    const zn = this.zones[z];
                    if (zn.kind === 'burning' && this._pointToSegmentDist(zn.x, zn.y, x1, y1, x2, y2) <= width + zn.radius) {
                        crossesFire = true;
                        break;
                    }
                }
            }

            const hitIds = new Set();
            let firstHitEnemy = null;
            const steps = Math.max(4, Math.ceil(length / 75));
            const halfW = width * 0.6;
            const focusedMult = prof.has('focused_beam') ? 1.45 : 1.0;
            const burnBonusMult = crossesFire ? (1 + (player.stats.beamBurnBonus || 0.25)) : 1.0;

            for (let s = 1; s <= steps; s++) {
                const px = x1 + cos * (length * (s / steps));
                const py = y1 + sin * (length * (s / steps));
                engine.mapSystem.tryTriggerCrystalAt(px, py, halfW + 10, engine);
                const cands = engine.grid.queryRadius(px, py, halfW + 40, []);
                for (let i = 0; i < cands.length; i++) {
                    const e = cands[i];
                    if (hitIds.has(e.id)) continue;
                    if (this._pointToSegmentDist(e.x, e.y, x1, y1, x2, y2) <= halfW + e.radius) {
                        hitIds.add(e.id);
                        if (!firstHitEnemy) firstHitEnemy = e;
                        const distMult = prof.has('longshot') ? (1 + Math.min(0.32, (Math.hypot(e.x - x1, e.y - y1) / (length * 0.7)) * 0.32)) : 1.0;
                        this._dealWeaponHit(e, {
                            weaponId: def.id, weaponDamage: dmg * focusedMult * burnBonusMult * distMult,
                            skillMultiplier: def.skillMult, damageType: 'fire',
                            status: { type: 'ignite', dps: dmg * 0.4, duration: 3.0 }
                        }, prof, player, engine);
                    }
                }
            }

            // S15 PRISM: Chạm mục tiêu đầu tiên tách thêm 2 beam nhỏ góc ±32° (35% dmg, không tách tiếp!)
            if (!isPrismChild && firstHitEnemy && prof.has('prism')) {
                this._fireSingleBeam(firstHitEnemy.x, firstHitEnemy.y, angle + 0.55, length * 0.55, width * 0.65, dmg * 0.35, def, lv, prof, player, engine, true);
                this._fireSingleBeam(firstHitEnemy.x, firstHitEnemy.y, angle - 0.55, length * 0.55, width * 0.65, dmg * 0.35, def, lv, prof, player, engine, true);
            }
        }

        _pointToSegmentDist(px, py, x1, y1, x2, y2) {
            const dx = x2 - x1; const dy = y2 - y1;
            const lenSq = dx * dx + dy * dy || 1;
            const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
            return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
        }

        // ==================== SY01 ECLIPSE RETURN — ĐĨA NHẬT THỰC CẮT TUYẾN SAU ====================

        _triggerEclipseReturnFinisher(x, y, player, engine) {
            const syn = engine.synergySystem;
            if (!syn.canTriggerFinisher('eclipse_return')) return;
            syn.markFinisherUsed('eclipse_return');

            const bowLv = this.getLevel('eclipse_bow') || 1;
            const baseDmg = this.getWeaponDamage(Eclipse.WEAPON_MAP.eclipse_bow, bowLv);
            const ang = Math.atan2(y - player.y, x - player.x);
            const slashLen = 440 * player.stats.areaOfEffect;

            engine.audio.playSynergy();
            engine.addScreenShake(6.5, 0.22);

            // 3-Stage VFX: Black Sun Silver Crescent + Đường cắt năng lượng khổng lồ!
            this._spawnSynergyVfx('eclipse_return', x, y, '#C9A4FF', 92, 0.85, ang);
            const x1 = x - Math.cos(ang) * slashLen * 0.5;
            const y1 = y - Math.sin(ang) * slashLen * 0.5;
            const x2 = x + Math.cos(ang) * slashLen * 0.5;
            const y2 = y + Math.sin(ang) * slashLen * 0.5;
            engine.particles.spawnBeam(x1, y1, x2, y2, 42, '#C9A4FF', 0.42);
            engine.particles.spawnShockwave(x, y, 165 * player.stats.areaOfEffect, '#E2B8FF', 0.45, 7);

            // Cắt ngang tuyến sau dọc hướng mũi tên quay về!
            const hits = engine.grid.queryRadius(x, y, slashLen * 0.58, []);
            for (let i = 0; i < hits.length; i++) {
                if (this._pointToSegmentDist(hits[i].x, hits[i].y, x1, y1, x2, y2) <= 46 + hits[i].radius) {
                    engine.dealPlayerHit(hits[i], {
                        weaponId: 'eclipse_bow', weaponDamage: baseDmg * 3.1,
                        skillMultiplier: 1.4, damageType: 'void', extraCritChance: 0.35
                    });
                }
            }
        }

        _spawnSynergyVfx(type, x, y, color, radius, duration, angle) {
            if (this.synergyVfx.length > 24) this.synergyVfx.shift();
            this.synergyVfx.push({ type, x, y, color, radius, life: duration, maxLife: duration, angle: angle || 0 });
        }

        _updateSynergyVfx(dt) {
            for (let i = this.synergyVfx.length - 1; i >= 0; i--) {
                this.synergyVfx[i].life -= dt;
                if (this.synergyVfx[i].life <= 0) this.synergyVfx.splice(i, 1);
            }
        }

        // ==================== CẬP NHẬT PROJECTILES (13-STEP PIPELINE) ====================

        _updateProjectiles(dt, player, engine) {
            const list = this.projectilePool.active;
            const stats = player.stats;
            const sup = engine.supportSystem;
            const syn = engine.synergySystem;
            const power = Eclipse.GAME_CONFIG.SKILL_POWER;

            for (let i = list.length - 1; i >= 0; i--) {
                const p = list[i];
                const hitRadius = p.radius * power.projectileSize;
                const prevX=p.x,prevY=p.y;
                const oldLife = p.life;
                p.life -= dt;

                // S08 RETURNING PROJECTILES: Khi hết thời gian/tầm bay chiều đi -> quay ngược về VỊ TRÍ HIỆN TẠI của Player!
                if (p.life <= 0) {
                    if (p.shape==='spear')engine.mastery.pin(engine,p);
                    if (p.canReturn && !p.returning) {
                        this._startProjectileReturn(p, player, engine);
                        continue;
                    }
                    this.projectilePool.releaseAt(i);
                    continue;
                }

                // S11 SPIRAL PROJECTILES: Quỹ đạo xoắn
                if(p.bounceTarget && !p.returning){
                    if(p.bounceTarget.dead||p.bounceTarget._dying||p.bounceTarget.untargetable || p.hitIds.has(p.bounceTarget.id))
                        p.bounceTarget=engine.grid.findNearest(p.x,p.y,420,p.hitIds);
                    const target=p.bounceTarget;
                    if(target){
                        const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)||.01;
                        const spd=Math.max(670,Math.hypot(p.vx,p.vy));
                        p.vx=spd*dx/d;p.vy=spd*dy/d;
                        p.x+=p.vx*Math.min(dt,d/spd);p.y+=p.vy*Math.min(dt,d/spd);
                        p.distTraveled+=Math.min(d,spd*dt);
                    }else {p.x+=p.vx*dt;p.y+=p.vy*dt;}
                }else if (p.isSpiral && !p.returning) {
                    p.spiralPhase += dt * 11;
                    const spd = Math.hypot(p.vx, p.vy) || 350;
                    const baseA = Math.atan2(p.vy, p.vx);
                    const perpX = -Math.sin(baseA);
                    const perpY = Math.cos(baseA);
                    p.x += (p.vx + perpX * Math.cos(p.spiralPhase) * 180) * dt;
                    p.y += (p.vy + perpY * Math.cos(p.spiralPhase) * 180) * dt;
                    p.distTraveled += spd * dt;
                } else if (p.returning) {
                    // Quay về vị trí LIVE của người chơi (kéo đường đạn cắt xuyên đàn quái!)
                    const dx = player.x - p.x;
                    const dy = player.y - p.y;
                    const d = Math.hypot(dx, dy) || 1;
                    const spd = Math.hypot(p.vx, p.vy) || 560;
                    p.vx = (dx / d) * spd;
                    p.vy = (dy / d) * spd;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    if (d < 26) {
                        this.projectilePool.releaseAt(i);
                        continue;
                    }
                } else if (p.boomerang) {
                    p.returnTimer -= dt;
                    if (p.returnTimer <= 0) {
                        const dx = player.x - p.x; const dy = player.y - p.y;
                        const d = Math.hypot(dx, dy) || 1;
                        const spd = Math.hypot(p.vx, p.vy) || 440;
                        p.vx = (dx / d) * spd; p.vy = (dy / d) * spd;
                        if (d < 24) { this.projectilePool.releaseAt(i); continue; }
                    }
                    p.x += p.vx * dt; p.y += p.vy * dt;
                } else if (p.homing) {
                    p.seekTime-=dt;
                    if(p.seekTime<=0 || (p.seek && (p.seek.dead||p.seek._dying||p.seek.untargetable||p.hitIds.has(p.seek.id)))){
                        p.seek=engine.grid.findNearest(p.x,p.y,440,p.hitIds);
                        p.seekTime=.075;
                    }
                    const target=p.seek;
                    if (target) {
                        const curAng = Math.atan2(p.vy, p.vx);
                        const desAng = Math.atan2(target.y - p.y, target.x - p.x);
                        let diff = Math.atan2(Math.sin(desAng - curAng), Math.cos(desAng - curAng));
                        const maxTurn = (p.turnRate || 6) * dt;
                        const spd = Math.hypot(p.vx, p.vy);
                        p.vx = Math.cos(curAng + Math.max(-maxTurn, Math.min(maxTurn, diff))) * spd;
                        p.vy = Math.sin(curAng + Math.max(-maxTurn, Math.min(maxTurn, diff))) * spd;
                    }
                    p.x += p.vx * dt; p.y += p.vy * dt;
                } else {
                    p.x += p.vx * dt; p.y += p.vy * dt;
                    p.distTraveled += Math.hypot(p.vx, p.vy) * dt;
                }

                if(p.curve && !p.returning) {
                    const arc=(Math.sin(Math.PI*p.life/p.maxLife)-Math.sin(Math.PI*oldLife/p.maxLife))*p.curve;
                    p.x+=p.acrossX*arc;p.y+=p.acrossY*arc;
                }
                // Let the spearhead hit enemies at the destination before it becomes a pin.
                const anchor = p.isMagneticSpear && !p.returning &&
                    this._pointToSegmentDist(p.spearTargetX,p.spearTargetY,prevX,prevY,p.x,p.y) < 12;
                if (anchor){ p.x=p.spearTargetX; p.y=p.spearTargetY; }

                if (p.trailColor) engine.particles.spawnTrail(p.x, p.y, p.trailColor, p.radius * 0.45, 0.16);
                engine.mapSystem.tryTriggerCrystalAt(p.x, p.y, p.radius + 6, engine);

                // Kiểm tra va chạm (mỗi chiều bay có hitIds riêng -> đánh cùng 1 quái tối đa 1 lần/chiều!)
                const activeHitSet = p.returning ? p.returnHitIds : p.hitIds;
                // Sweep only the spearhead. A long shaft remains purely visual.
                let hits;
                if(p.shape==='spear'){
                    const dx=p.x-prevX,dy=p.y-prevY;
                    hits=engine.grid.queryRadius((p.x+prevX)*.5,(p.y+prevY)*.5,Math.hypot(dx,dy)*.5+hitRadius+30,[])
                        .filter(e=>this._pointToSegmentDist(e.x,e.y,prevX,prevY,p.x,p.y)<=e.radius+hitRadius)
                        .sort((a,b)=>(a.x-b.x)*dx+(a.y-b.y)*dy);
                }else hits=engine.grid.queryRadius(p.x, p.y, hitRadius + 4, this._hits||(this._hits=[]));
                let consumed = false;
                if(!hits.length && !anchor)continue;
                const prof = sup ? sup.computeWeaponSupportProfile(p.weaponId) : this._emptyProfile();

                for (let h = 0; h < hits.length; h++) {
                    const e = hits[h];
                    if (e.dead || e.untargetable || activeHitSet.has(e.id)) continue;
                    activeHitSet.add(e.id);

                    // Tính biến đổi sát thương theo bước 4-8 (Pierce decay, Return 55%, Longshot, Point Blank)
                    let stepMult=1+Math.min(1.2,p.bounces*(stats.chainAmpPerBounce||0));
                    if (p.returning) stepMult *= p.returnDmgMult;
                    if (p.pierceDecay > 0 && p.pierceHits > 0) stepMult *= Math.max(0.35, Math.pow(1 - p.pierceDecay, p.pierceHits));
                    if (p.longshot) stepMult *= (1 + Math.min(0.32, (p.distTraveled / Math.max(100, p.maxRange * 0.7)) * 0.32));
                    if (p.pointBlank && p.distTraveled <= p.maxRange * 0.25) stepMult *= 1.38;

                    let extraCrit = p.extraCritChance || 0;
                    if (player.classId === 'void_ranger') {
                        extraCrit += Math.min(0.25, Math.hypot(e.x - p.originX, e.y - p.originY) / 1400);
                    }

                    const res = this._dealWeaponHit(e, {
                        weaponId: p.weaponId,
                        weaponDamage: p.weaponDamage * stepMult,
                        skillMultiplier: p.skillMult,
                        damageType: p.damageType,
                        conversionFromPhysical: p.conversion,
                        extraCritChance: extraCrit,
                        status: p.status,
                        isReturning: p.returning,
                        hitFromX: p.x - p.vx * 0.02,
                        hitFromY: p.y - p.vy * 0.02
                    }, prof, player, engine);

                    if(res)engine.mastery.projectileHit(engine,p,e,prof);

                    // SY01 ECLIPSE RETURN Awakened: Đếm 3 mũi tên quay về trúng địch -> khép Vầng Nhật Thực!
                    if (p.returning && p.weaponId === 'eclipse_bow' && syn.isAwakened('eclipse_return')) {
                        this.eclipseReturnHits++;
                        if (this.eclipseReturnHits >= 3) {
                            this.eclipseReturnHits = 0;
                            this._triggerEclipseReturnFinisher(e.x, e.y, player, engine);
                        }
                    }

                    // W03 NIGHT THREAD: Khâu sợi chỉ đỏ thẫm giữa các mục tiêu bị kim xuyên qua!
                    if (p.isNightThread && p.threadLinks) {
                        if (p.threadLinks.length > 0) {
                            const prevEnemy = p.threadLinks[p.threadLinks.length - 1];
                            this.nightThreads.push({
                                a: prevEnemy, b: e,
                                initDist: Math.hypot(e.x - prevEnemy.x, e.y - prevEnemy.y),
                                life: 3.5 * stats.duration,
                                weaponDamage: p.weaponDamage,
                                lv8: (this.getLevel('night_thread') || 1) >= 8,
                                snapped: false
                            });
                            if (this.nightThreads.length > 26) this.nightThreads.shift();
                        }
                        p.threadLinks.push(e);
                    }

                    // Step 5: S10 FORKING PROJECTILES (chỉ tách 1 lần trên mục tiêu đầu, đạn con không tách tiếp!)
                    if (!p.isForkChild && !p.returning && p.forkCount > 0 && p.hitIds.size === 1) {
                        const baseA = Math.atan2(p.vy, p.vx);
                        const spd = Math.hypot(p.vx, p.vy);
                        for (let f = 0; f < 2; f++) {
                            const fa = baseA + (f === 0 ? 0.42 : -0.42);
                            const fp = this.projectilePool.acquire();
                            fp.x = e.x; fp.y = e.y; fp.originX = e.x; fp.originY = e.y;
                            fp.vx = Math.cos(fa) * spd; fp.vy = Math.sin(fa) * spd;
                            fp.radius = Math.max(4, p.radius * 0.75); fp.maxLife = 0.6; fp.life = 0.6;
                            fp.weaponId = p.weaponId; fp.damageType = p.damageType;
                            fp.weaponDamage = p.weaponDamage * 0.30; fp.skillMult = 1.0;
                            fp.color = p.color; fp.shape = p.shape; fp.isForkChild = true;
                            fp.hitIds.add(e.id);
                        }
                    }

                    // Void Ranger Passive: Crit bắn thêm mũi tên phụ
                    if (res && res.isCrit && p.bonusArrowEligible && Math.random() < 0.40) {
                        const alt = engine.grid.findNearest(e.x, e.y, 300, activeHitSet);
                        if (alt) {
                            const bp = this._spawnProjectile(e.x, e.y, Math.atan2(alt.y - e.y, alt.x - e.x), 640 * stats.projectileSpeed, Eclipse.WEAPON_MAP.eclipse_bow, p.weaponDamage * 0.72, null, stats, player);
                            bp.pierce = 1; bp.color = '#E2B8FF'; bp.shape = 'arrow'; bp.hitIds.add(e.id); bp.isForkChild = true;
                        }
                    }

                    if (p.explodeRadius > 0) this._explodeAt(e.x, e.y, p.explodeRadius, p.weaponDamage * 0.65, p.damageType, p.weaponId, p.color, engine);
                    else if (!p.splashed && !p.isForkChild && !p.sideSeed) {
                        // Mỗi viên đạn chỉ nổ lan một lần để không dồn sát thương và hiệu ứng
                        p.splashed = true;
                        this._splashAround(e, power.splashRadius * stats.areaOfEffect, p.weaponDamage * power.splashDamage * Math.min(1, p.skillMult), p, engine);
                    }

                    // Step 6: PIERCE
                    if (p.pierce > 0) {
                        p.pierce--;
                        p.pierceHits++;
                    }
                    // Step 7: S09 CHAIN PROJECTILES (sau khi hết pierce -> nảy sang mục tiêu kế!)
                    else if (p.chainLeft > 0) {
                        const nxt = engine.grid.findNearest(e.x, e.y, 420, activeHitSet);
                        if (nxt) {
                            p.chainLeft--;
                            p.bounces++; p.weaponDamage *= 1.08;
                            p.bounceTarget=nxt;
                            p.life=Math.max(p.life,.82);
                            const spd = Math.hypot(p.vx, p.vy);
                            const na = Math.atan2(nxt.y - e.y, nxt.x - e.x);
                            p.vx = Math.cos(na) * spd; p.vy = Math.sin(na) * spd;
                            engine.particles.spawnTrail(e.x, e.y, '#5FA8FF', 6, 0.2);
                            engine.particles.spawnLightning(e.x,e.y,nxt.x,nxt.y,p.color,1.7,.105);
                            break;
                        } else if (p.canReturn && !p.returning) {
                            this._startProjectileReturn(p, player, engine);
                            break;
                        } else {
                            consumed = true; break;
                        }
                    }
                    // Step 8: S08 RETURNING PROJECTILES (hết xuyên & hết nảy -> quay về người chơi!)
                    else if (p.canReturn && !p.returning) {
                        this._startProjectileReturn(p, player, engine);
                        break;
                    } else {
                        consumed = true; break;
                    }
                }

                if(anchor) {
                    this._pinMagneticSpear(p.spearTargetX,p.spearTargetY,p.weaponDamage,this.getLevel('magnetic_spear')||1,engine);
                    if(p.canReturn && !p.returning) this._startProjectileReturn(p,player,engine);
                    else if(!p.returning)consumed=true;
                }
                if (consumed) {
                    if(p.shape==='spear') engine.mastery.pin(engine,p);
                    this.projectilePool.releaseAt(i);
                }
            }
        }

        _startProjectileReturn(p, player, engine) {
            if(p.shape==='spear')engine.mastery.pin(engine,p);
            p.returning = true;
            p.life = 1.45;
            p.pierce = Math.max(4, p.maxPierce + 3);
            p.color = '#E2B8FF';
            // Hiệu ứng vầng trăng bạc tại điểm quay đầu của Eclipse Bow!
            if (p.isEclipseReturnArrow || p.weaponId === 'eclipse_bow') {
                engine.particles.spawnShockwave(p.x, p.y, 38, '#E2B8FF', 0.25, 3);
            }
        }

        // ==================== CẬP NHẬT W02 MAGNETIC SPEAR, W03 NIGHT THREAD, SY06 ====================

        _pinMagneticSpear(x, y, dmg, lv, engine) {
            const maxPins = lv >= 4 ? 4 : 2;
            const dur = 6.0 * engine.player.stats.duration;
            this.pinnedSpears.push({ x, y, life: dur, maxLife: dur, dmg, lv, tickTimer: 0.35 });
            if (this.pinnedSpears.length > maxPins) this.pinnedSpears.shift();
            engine.particles.spawnShockwave(x, y, 52, '#5FA8FF', 0.25, 3);
        }

        _updatePinnedSpears(dt, player, engine) {
            if (this.pinnedSpears.length === 0) return;
            const syn = engine.synergySystem;
            for (let i = this.pinnedSpears.length - 1; i >= 0; i--) {
                const s = this.pinnedSpears[i];
                s.life -= dt;
                if (s.life <= 0) { this.pinnedSpears.splice(i, 1); continue; }
                s.tickTimer -= dt;
                if (s.tickTimer <= 0 && this.pinnedSpears.length >= 2) {
                    s.tickTimer = 0.42;
                    const next = this.pinnedSpears[(i + 1) % this.pinnedSpears.length];
                    if (next && next !== s) {
                        engine.particles.spawnLightning(s.x, s.y, next.x, next.y, '#5FA8FF', 3, 0.22);
                        const midX = (s.x + next.x) * 0.5;
                        const midY = (s.y + next.y) * 0.5;
                        const span = Math.hypot(next.x - s.x, next.y - s.y) * 0.55 + 30;
                        const near = engine.grid.queryRadius(midX, midY, span, []);
                        for (let k = 0; k < near.length; k++) {
                            const d = this._pointToSegmentDist(near[k].x, near[k].y, s.x, s.y, next.x, next.y);
                            if (d <= 30) {
                                if (s.lv >= 8 && !near[k].isBoss) {
                                    near[k].x += (midX - near[k].x) * 0.16;
                                    near[k].y += (midY - near[k].y) * 0.16;
                                }
                                engine.dealPlayerHit(near[k], {
                                    weaponId: 'magnetic_spear', weaponDamage: s.dmg * (syn.isActive('faraday_cage') ? 1.1 : 0.7),
                                    skillMultiplier: 1.0, damageType: 'lightning', status: { type: 'shock', amp: 0.22, duration: 3.0 }
                                });
                            }
                        }
                    }
                    // Lv12 hoặc SY03 FARADAY CAGE Awakened: 3 điểm tạo Tam Giác Điện Trường!
                    if (i === 0 && this.pinnedSpears.length >= 3 && (s.lv >= 12 || syn.isAwakened('faraday_cage'))) {
                        const cx = (this.pinnedSpears[0].x + this.pinnedSpears[1].x + this.pinnedSpears[2].x) / 3;
                        const cy = (this.pinnedSpears[0].y + this.pinnedSpears[1].y + this.pinnedSpears[2].y) / 3;
                        const r = 135 * player.stats.areaOfEffect;
                        engine.particles.spawnShockwave(cx, cy, r, '#5FA8FF', 0.3, 4);
                        const inside = engine.grid.queryRadius(cx, cy, r, []);
                        for (let k = 0; k < inside.length; k++) {
                            engine.dealPlayerHit(inside[k], { weaponId: 'magnetic_spear', weaponDamage: s.dmg * 0.9, skillMultiplier: 1.0, damageType: 'lightning' });
                        }
                    }
                }
            }
        }

        _updateNightThreads(dt, player, engine) {
            const syn = engine.synergySystem;
            for (let i = this.nightThreads.length - 1; i >= 0; i--) {
                const th = this.nightThreads[i];
                th.life -= dt;
                if (th.life <= 0 || !th.a || !th.b || th.a.dead || th.b.dead) {
                    this.nightThreads.splice(i, 1);
                    continue;
                }
                const curDist = Math.hypot(th.b.x - th.a.x, th.b.y - th.a.y);
                // SY04 THREAD OF DEATH / P04 Suture: Kéo căng quá mức -> đứt dây gây sát thương cắt mạnh!
                if (!th.snapped && curDist > th.initDist + 95 && (syn.isActive('thread_of_death') || player.stats.tetherDamageBonus > 0)) {
                    th.snapped = true;
                    const mult = 1.4 + (player.stats.tetherDamageBonus || 0);
                    engine.particles.spawnBeam(th.a.x, th.a.y, th.b.x, th.b.y, 12, '#DC3657', 0.25);
                    engine.dealPlayerHit(th.a, { weaponId: 'night_thread', weaponDamage: th.weaponDamage * mult, skillMultiplier: 1.1, damageType: 'physical' });
                    engine.dealPlayerHit(th.b, { weaponId: 'night_thread', weaponDamage: th.weaponDamage * mult, skillMultiplier: 1.1, damageType: 'physical' });
                    if (syn.isAwakened('thread_of_death')) {
                        const midX = (th.a.x + th.b.x) * 0.5, midY = (th.a.y + th.b.y) * 0.5;
                        const between = engine.grid.queryRadius(midX, midY, curDist * 0.55 + 20, []);
                        for (let k = 0; k < between.length; k++) {
                            if (this._pointToSegmentDist(between[k].x, between[k].y, th.a.x, th.a.y, th.b.x, th.b.y) <= 22) {
                                engine.dealPlayerHit(between[k], { weaponId: 'night_thread', weaponDamage: th.weaponDamage * 1.5, skillMultiplier: 1.0, damageType: 'physical' });
                            }
                        }
                    }
                    this.nightThreads.splice(i, 1);
                }
            }
        }

        _updateSolarAxeAnchors(dt, player, engine) {
            for (let i = this.solarAxeOrbits.length - 1; i >= 0; i--) {
                const a = this.solarAxeOrbits[i];
                a.life -= dt;
                a.tickTimer -= dt;
                if (a.life <= 0) { this.solarAxeOrbits.splice(i, 1); continue; }
                if (a.tickTimer <= 0) {
                    a.tickTimer = 0.28;
                    const hits = engine.grid.queryRadius(a.x, a.y, a.radius, []);
                    for (let k = 0; k < hits.length; k++) {
                        engine.dealPlayerHit(hits[k], { weaponId: 'solar_axe', weaponDamage: a.dmg * 0.85, skillMultiplier: 1.0, damageType: 'fire' });
                    }
                    // Awakened DUAL SOLAR ORBIT: đường cắt năng lượng nối giữa vòng cũ & vị trí hiện tại!
                    if (a.awakened) {
                        engine.particles.spawnBeam(a.x, a.y, player.x, player.y, 16, '#FF9F2E', 0.22);
                        const midX = (a.x + player.x) * 0.5, midY = (a.y + player.y) * 0.5;
                        const span = Math.hypot(player.x - a.x, player.y - a.y) * 0.55 + 25;
                        const near = engine.grid.queryRadius(midX, midY, span, []);
                        for (let k = 0; k < near.length; k++) {
                            if (this._pointToSegmentDist(near[k].x, near[k].y, a.x, a.y, player.x, player.y) <= 24) {
                                engine.dealPlayerHit(near[k], { weaponId: 'solar_axe', weaponDamage: a.dmg * 1.1, skillMultiplier: 1.0, damageType: 'fire' });
                            }
                        }
                    }
                }
            }
        }

        _updatePhasePhantoms(dt) {
            for (let i = this.phasePhantoms.length - 1; i >= 0; i--) {
                this.phasePhantoms[i].life -= dt;
                if (this.phasePhantoms[i].life <= 0) this.phasePhantoms.splice(i, 1);
            }
        }

        _updateSynergyPassives(dt, player, engine) {
            const syn = engine.synergySystem;
            const stats = player.stats;

            if (syn.isActive('solar_storm')) {
                this.synergyTimers.solarStorm -= dt;
                if (this.synergyTimers.solarStorm <= 0) {
                    this.synergyTimers.solarStorm = 0.34;
                    const r = 195 * stats.areaOfEffect;
                    engine.particles.spawnShockwave(player.x, player.y, r, '#FF623D', 0.28, 3);
                    const hits = engine.grid.queryRadius(player.x, player.y, r, []);
                    for (let i = 0; i < hits.length; i++) {
                        engine.dealPlayerHit(hits[i], {
                            weaponId: 'infernal_greatsword', weaponDamage: 18 + this.getLevel('infernal_greatsword') * 3,
                            skillMultiplier: 0.7, damageType: 'fire', status: { type: 'ignite', dps: 16, duration: 3.0 }
                        });
                    }
                }
            }
            if (syn.isActive('blade_domain')) {
                this.synergyTimers.bladeDomain -= dt;
                if (this.synergyTimers.bladeDomain <= 0) {
                    this.synergyTimers.bladeDomain = 0.26;
                    const r = 170 * stats.areaOfEffect;
                    engine.particles.spawnSlash(player.x, player.y, r * 0.85, Math.random() * 6.28, Math.PI * 0.9, '#E8BC66', 0.16, 6);
                    const hits = engine.grid.queryRadius(player.x, player.y, r, []);
                    const dmg = 14 + this.getLevel('orbital_blades') * 2.5;
                    for (let i = 0; i < hits.length; i++) {
                        engine.dealPlayerHit(hits[i], { weaponId: 'orbital_blades', weaponDamage: dmg, skillMultiplier: 0.65, damageType: 'physical' });
                    }
                }
            }
            if (syn.isActive('gate_of_babylon')) {
                this.synergyTimers.gateOfBabylon -= dt;
                if (this.synergyTimers.gateOfBabylon <= 0) {
                    this.synergyTimers.gateOfBabylon = Math.max(0.9, 1.8 / stats.attackSpeed);
                    const target = engine.grid.findNearest(player.x, player.y, 520);
                    if (target) {
                        const lv = this.getLevel('phantom_swords') || 6;
                        const dmg = this.getWeaponDamage(Eclipse.WEAPON_MAP.phantom_swords, lv) * 0.9;
                        const gates = syn.isAwakened('gate_of_babylon') ? 5 : 3;
                        for (let g = 0; g < gates; g++) {
                            const gx = player.x + (Math.random() - 0.5) * 150;
                            const gy = player.y + (Math.random() - 0.5) * 150;
                            engine.particles.spawnShockwave(gx, gy, 24, '#E8BC66', 0.22, 3);
                            const ang = Math.atan2(target.y - gy, target.x - gx);
                            for (let k = -1; k <= 1; k++) {
                                const p = this._spawnProjectile(gx, gy, ang + k * 0.1, 640 * stats.projectileSpeed, Eclipse.WEAPON_MAP.phantom_swords, dmg, null, stats, player);
                                p.color = '#E8BC66'; p.trailColor = '#E8BC66'; p.pierce = 3 + stats.pierce; p.shape = 'sword';
                            }
                        }
                    }
                }
            }
            if (syn.isActive('magic_overload')) {
                this.synergyTimers.magicOverload -= dt;
                if (this.synergyTimers.magicOverload <= 0) {
                    this.synergyTimers.magicOverload = 4.0;
                    const def = Eclipse.WEAPON_MAP.arcane_missiles;
                    const lv = this.getLevel('arcane_missiles') || 6;
                    const prof = engine.supportSystem.computeWeaponSupportProfile('arcane_missiles');
                    this._fireArcaneVolley(10, this.getWeaponDamage(def, lv) * 1.15, def, lv, prof, player, engine, player.x, player.y);
                }
            }
        }

        /** Nổ lan quanh mục tiêu vừa trúng đạn (mục tiêu chính không chịu thêm) */
        _splashAround(target, radius, dmg, p, engine) {
            engine.particles.spawnShockwave(target.x, target.y, radius, p.color, 0.2, 2);
            const hits = engine.grid.queryRadius(target.x, target.y, radius, []);
            for (let i = 0; i < hits.length; i++) {
                if (hits[i] === target || hits[i].dead) continue;
                engine.dealPlayerHit(hits[i], { weaponId: p.weaponId, weaponDamage: dmg, skillMultiplier: 1.0, damageType: p.damageType });
            }
        }

        _explodeAt(x, y, radius, dmg, dmgType, weaponId, color, engine) {
            engine.particles.spawnShockwave(x, y, radius, color, 0.25, 3);
            engine.particles.spawnBurst(x, y, color, 7, 50, 145, 2, 4, 0.18, 0.35);
            const hits = engine.grid.queryRadius(x, y, radius, []);
            for (let i = 0; i < hits.length; i++) {
                engine.dealPlayerHit(hits[i], { weaponId, weaponDamage: dmg, skillMultiplier: 1.0, damageType: dmgType });
            }
        }

        // The same clock drives the falling object and the actual impact, including while paused.
        cast(data, delay, land) {
            this.zones.push({...data,kind:'cast',timer:delay,maxTimer:delay,land});
        }

        _updateZones(dt, player, engine) {
            const stats = player.stats;
            const syn = engine.synergySystem;

            for (let i = this.zones.length - 1; i >= 0; i--) {
                const z = this.zones[i];

                if(z.tracking){
                    if(!Eclipse.SkyCombat.track(z,engine,dt)){this.zones.splice(i,1);continue;}
                    if(z.waiting)continue;
                }
                if(z.kind==='relay'){
                    z.timer-=dt;z.tickTimer-=dt;
                    while(z.tickTimer<=1e-8 && z.beats>0){z.beats--;z.tickTimer+=z.gap;z.fire();}
                    if(!z.beats)this.zones.splice(i,1);
                    continue;
                }
                if (z.kind === 'cast') {
                    if(z.sun && z.birth===engine.survivalTime)continue;
                    z.timer -= dt;
                    if(z.timer<1e-8)z.timer=0;
                    if (z.timer <= 0) {
                        this.zones.splice(i,1);
                        z.land(z,engine);
                    }
                    continue;
                }

                // S25 LIVING AREA: Di chuyển chậm về cụm quái gần nhất
                if (z.living) {
                    const tgt = engine.grid.findNearest(z.x, z.y, 380);
                    if (tgt) {
                        const dx = tgt.x - z.x; const dy = tgt.y - z.y;
                        const d = Math.hypot(dx, dy) || 1;
                        if (d > 24) { z.x += (dx / d) * 68 * dt; z.y += (dy / d) * 68 * dt; }
                    }
                }

                // W01 DEATH BELL WAVE + SY02 REQUIEM
                if (z.kind === 'death_bell_wave') {
                    z.radius += (z.returning ? -z.speed : z.speed) * dt;
                    const hits = engine.grid.queryRadius(z.x, z.y, z.radius + 16, []);
                    for (let h = 0; h < hits.length; h++) {
                        const e = hits[h];
                        if (z.hitIds.has(e.id)) continue;
                        const d = Math.hypot(e.x - z.x, e.y - z.y);
                        if (Math.abs(d - z.radius) <= 26) {
                            z.hitIds.add(e.id);
                            // Phần mép sóng (gần maxRadius) gây +45% sát thương!
                            const rimMult = z.radius >= z.maxRadius * 0.65 ? 1.45 : 1.0;
                            this._dealWeaponHit(e, {
                                weaponId: z.weaponId, weaponDamage: z.weaponDamage * rimMult,
                                skillMultiplier: 1.15, damageType: 'void', isEcho: z.isEcho
                            }, z.prof, player, engine);

                            // SY02 REQUIEM Activated: Vòng sóng thứ 2 lan từ mục tiêu đầu bị đánh trúng!
                            if (z.hitIds.size === 1 && !z.isEcho && syn.isActive('requiem')) {
                                const awak = syn.isAwakened('requiem');
                                engine.particles.spawnShockwave(e.x, e.y, 130 * stats.areaOfEffect, '#C7B8FF', 0.35, 5);
                                const near = engine.grid.queryRadius(e.x, e.y, 130 * stats.areaOfEffect, []);
                                for (let k = 0; k < near.length; k++) {
                                    if (awak && near[k].interruptCast) near[k].interruptCast();
                                    engine.dealPlayerHit(near[k], { weaponId: 'death_bell', weaponDamage: z.weaponDamage * (awak ? 1.3 : 0.85), skillMultiplier: 1.0, damageType: 'void' });
                                }
                            }
                        }
                    }
                    if (!z.returning && z.radius >= z.maxRadius) {
                        if (z.canReturn) { z.returning = true; z.hitIds.clear(); }
                        else { this.zones.splice(i, 1); continue; }
                    } else if (z.returning && z.radius <= 16) {
                        this.zones.splice(i, 1); continue;
                    }
                    continue;
                }

                if (z.kind === 'meteor') {
                    z.timer -= dt;
                    if (z.timer <= 0) {
                        const isSuper = !!z.supernovaPrimed;
                        const r = z.radius * (isSuper ? 1.85 : 1.0);
                        engine.audio.playExplosion();
                        engine.addScreenShake(isSuper ? 9 : 4.5, 0.2);
                        engine.particles.impact(z.x,z.y,r,'fire',isSuper?'#ffde86':'#ff7031');
                        Eclipse.SkyCombat.fragments(this,engine,z,r);
                        engine.particles.spawnShockwave(z.x, z.y, r, isSuper ? '#FFD166' : '#FF623D', 0.4, isSuper ? 9 : 6);
                        const hits = engine.grid.queryRadius(z.x, z.y, r, []);
                        if(z.lock && !hits.includes(z.lock))hits.push(z.lock);
                        for (let h = 0; h < hits.length; h++) {
                            if(hits[h].untargetable)continue;
                            const d = Math.hypot(hits[h].x - z.x, hits[h].y - z.y);
                            const mult = this._getAreaPositionMult(d, r, z.prof || this._emptyProfile(), hits[h], z.x, z.y);
                            this._dealWeaponHit(hits[h], {
                                weaponId: z.weaponId, weaponDamage: z.weaponDamage * (isSuper ? 2.1 : 1.0) * mult,
                                skillMultiplier: z.skillMult || 1.4, damageType: 'fire',
                                status: { type: 'ignite', dps: z.weaponDamage * 0.45, duration: 4.0 }
                            }, z.prof, player, engine);
                        }
                        if(hits.length)engine.mastery.meteor(engine,z,r);
                        if (z.aftershock) this._scheduleDelayedBlast(z.x, z.y, r, 0.45, z.weaponId, z.weaponDamage * 0.40, 'fire', '#FF623D', 0, z.prof, true);
                        if (z.leaveFire || isSuper) {
                            this.zones.push({ kind: 'burning', x: z.x, y: z.y, radius: r * 0.85, life: 3.5 * stats.duration, maxLife: 3.5, tickTimer: 0.3, weaponId: z.weaponId, weaponDamage: z.weaponDamage * 0.32 });
                        }
                        this.zones.splice(i, 1);
                    }
                    continue;
                }

                if (z.kind === 'delayed_slam') {
                    z.timer -= dt;
                    if (z.timer <= 0) {
                        if(z.damageType==='cold') engine.particles.impact(z.x,z.y,z.radius,'ice','#74cdff');
                        engine.particles.spawnShockwave(z.x, z.y, z.radius, z.color, 0.35, 6);
                        const hits = engine.grid.queryRadius(z.x, z.y, z.radius, []);
                        for (let h = 0; h < hits.length; h++) {
                            this._dealWeaponHit(hits[h], {
                                weaponId: z.weaponId, weaponDamage: z.weaponDamage, skillMultiplier: 1.0,
                                damageType: z.damageType, isEcho: z.isEcho,
                                status: z.buildup ? { type: 'freeze', buildup: z.buildup, freezeDuration: 2.0 } : null
                            }, z.prof, player, engine);
                        }
                        this.zones.splice(i, 1);
                    }
                    continue;
                }

                z.life -= dt;
                if (z.life <= 0) {
                    if (z.kind === 'black_hole' && z.explodeOnEnd) {
                        engine.audio.playExplosion();
                        engine.particles.spawnShockwave(z.x, z.y, z.radius * 1.2, '#B875FF', 0.36, 6);
                        const hits = engine.grid.queryRadius(z.x, z.y, z.radius * 1.2, []);
                        for (let h = 0; h < hits.length; h++) {
                            this._dealWeaponHit(hits[h], {
                                weaponId: z.weaponId, weaponDamage: z.weaponDamage * (z.awakened ? 2.1 : 1.55),
                                skillMultiplier: 1.2, damageType: 'void', status: { type: 'curse', shred: 0.30, duration: 5.0 }
                            }, z.prof, player, engine);
                        }
                        if (z.aftershock) this._scheduleDelayedBlast(z.x, z.y, z.radius, 0.45, z.weaponId, z.weaponDamage * 0.6, 'void', '#B875FF', 0, z.prof, true);
                    }
                    this.zones.splice(i, 1);
                    continue;
                }

                // P08 STRATUM: Đánh dấu quái đứng trong vùng AoE để giảm giáp khi trùng 2 vùng
                if (z.kind === 'black_hole' || z.kind === 'venom' || z.kind === 'burning' || z.kind === 'fissure') {
                    z.tickTimer -= dt;
                    if (z.tickTimer <= 0) {
                        z.tickTimer = z.kind === 'fissure' ? 0.65 : 0.38;
                        const targets = engine.grid.queryRadius(z.x, z.y, z.radius, []);
                        if (z.kind === 'fissure') engine.particles.spawnShockwave(z.x, z.y, z.radius, '#D99B52', 0.25, 3);
                        for (let t = 0; t < targets.length; t++) {
                            const en = targets[t];
                            if (stats.stratumShred > 0) {
                                en._aoeTouchCount = (en._aoeTouchCount || 0) + 1;
                                if (en._aoeTouchCount >= 2) {
                                    en.stratumShred = stats.stratumShred;
                                    en.stratumTimer = 3.0;
                                    en._aoeTouchCount = 0;
                                }
                            }
                            if (z.kind === 'black_hole' && !en.isBoss) {
                                const dx = z.x - en.x; const dy = z.y - en.y;
                                const d = Math.hypot(dx, dy) || 1;
                                if (d > 14) { en.x += (dx / d) * z.pullForce * 0.25; en.y += (dy / d) * z.pullForce * 0.25; }
                            }
                            this._dealWeaponHit(en, {
                                weaponId: z.weaponId, weaponDamage: z.weaponDamage * (z.kind === 'black_hole' ? 0.35 : 0.6),
                                skillMultiplier: 0.9,
                                damageType: z.kind === 'venom' ? 'poison' : (z.kind === 'burning' ? 'fire' : (z.kind === 'fissure' ? 'physical' : 'void')),
                                status: z.kind === 'venom'
                                    ? { type: 'poison', dps: z.weaponDamage * 0.65, duration: 4.5 }
                                    : (z.kind === 'burning' ? { type: 'ignite', dps: z.weaponDamage * 0.7, duration: 3.0 } : null)
                            }, z.prof, player, engine);
                        }
                    }
                }
            }
            if (this.zones.length > Eclipse.GAME_CONFIG.LIMITS.MAX_ZONES) {
                this.zones.splice(0, this.zones.length - Eclipse.GAME_CONFIG.LIMITS.MAX_ZONES);
            }
        }

        _updateSummons(dt, player, engine) {
            const syn = engine.synergySystem;
            const hasShadowLegion = syn.isActive('shadow_legion');
            const hasArmyDarkness = syn.isActive('army_of_darkness');

            for (let i = this.summons.length - 1; i >= 0; i--) {
                const s = this.summons[i];
                s.life -= dt;
                if (s.life <= 0) {
                    if (s.explodeOnEnd) this._explodeAt(s.x, s.y, (s.explodeRadius || 78) * player.stats.areaOfEffect, s.weaponDamage * 1.8, 'void', s.weaponId, s.color, engine);
                    this.summons.splice(i, 1);
                    continue;
                }

                // W04 FIREFLY HIVE: Săn đuổi quái rồi quay về nhân vật (kích P05 Guiding Heart & SY05 Fallen Constellation!)
                if (s.source === 'firefly_hive') {
                    if (s.returningHome) {
                        const dx = player.x - s.x; const dy = player.y - s.y;
                        const d = Math.hypot(dx, dy) || 1;
                        s.x += (dx / d) * 340 * dt; s.y += (dy / d) * 340 * dt;
                        if (d < 26) {
                            s.returningHome = false;
                            // P05 Guiding Heart: tạo lá chắn nhỏ khi summon trở về (CD 2.5s)
                            if (player.stats.summonReturnShield > 0 && player.guidingHeartCd <= 0) {
                                player.guidingHeartCd = 2.5;
                                player.addShield(player.stats.summonReturnShield);
                            }
                            // SY05 FALLEN CONSTELLATION: Tích đốm sao -> đủ 6 phóng Đôi Cánh Ánh Sáng!
                            if (syn.isActive('fallen_constellation')) {
                                this.starMotes = Math.min(6, this.starMotes + 1);
                                if (this.starMotes >= 6 && syn.isAwakened('fallen_constellation') && syn.canTriggerFinisher('fallen_constellation')) {
                                    this.starMotes = 0;
                                    syn.markFinisherUsed('fallen_constellation');
                                    const cl = engine.grid.findDensestCluster(player.x, player.y, 460, 120);
                                    const tx = cl ? cl.x : player.x + 180;
                                    const ty = cl ? cl.y : player.y;
                                    this._spawnSynergyVfx('star_wings', tx, ty, '#FFE066', 175 * player.stats.areaOfEffect, 0.8);
                                    this._explodeAt(tx, ty, 175 * player.stats.areaOfEffect, s.weaponDamage * 4.5, 'fire', 'firefly_hive', '#FFE066', engine);
                                }
                            }
                        }
                        continue;
                    }
                    const tgt = s.predator ? this._findEliteOrBossFirst(s.x, s.y, 500, engine) : engine.grid.findNearest(s.x, s.y, 460);
                    if (tgt) {
                        const dx = tgt.x - s.x; const dy = tgt.y - s.y;
                        const d = Math.hypot(dx, dy) || 1;
                        const spd = s.predator ? 360 : 305;
                        s.x += (dx / d) * spd * dt; s.y += (dy / d) * spd * dt;
                        if (d <= tgt.radius + s.radius + 8) {
                            engine.dealPlayerHit(tgt, {
                                weaponId: s.weaponId, weaponDamage: s.weaponDamage, skillMultiplier: 1.0,
                                damageType: 'fire', status: s.elementalMark ? { type: 'ignite', dps: s.weaponDamage * 0.5, duration: 3.0 } : null
                            });
                            engine.particles.spawnBurst(tgt.x, tgt.y, '#FFE066', 5, 30, 90, 2, 3.5, 0.15, 0.3);
                            s.returningHome = true;
                        }
                    } else {
                        s.returningHome = true;
                    }
                    continue;
                }

                // Các Summon khác (Soul Lantern, Soul Wisps, Army of the Forgotten)
                if (hasShadowLegion) {
                    s.shadowSwordTimer = (s.shadowSwordTimer || 1.2) - dt;
                    if (s.shadowSwordTimer <= 0) {
                        s.shadowSwordTimer = 1.45;
                        const tgt = engine.grid.findNearest(s.x, s.y, 380);
                        if (tgt) {
                            const p = this._spawnProjectile(s.x, s.y, Math.atan2(tgt.y - s.y, tgt.x - s.x), 520, Eclipse.WEAPON_MAP.phantom_swords, s.weaponDamage * 0.85, null, player.stats, player);
                            p.color = '#B875FF'; p.shape = 'sword'; p.pierce = 2;
                        }
                    }
                }

                const target = s.predator ? this._findEliteOrBossFirst(s.x, s.y, 500, engine) : engine.grid.findNearest(s.x, s.y, 440);
                if (target) {
                    const dx = target.x - s.x; const dy = target.y - s.y;
                    const dist = Math.hypot(dx, dy) || 1;
                    const spd = (s.kamikaze ? 310 : 250) * (s.predator ? 1.18 : 1.0);
                    s.vx += ((dx / dist) * spd - s.vx) * Math.min(1, dt * 7);
                    s.vy += ((dy / dist) * spd - s.vy) * Math.min(1, dt * 7);
                    s.x += s.vx * dt; s.y += s.vy * dt;

                    if (s.kamikaze && dist <= target.radius + s.radius + 8) {
                        this._explodeAt(s.x, s.y, s.explodeRadius || 64, s.weaponDamage * 1.35, 'void', s.weaponId, s.color, engine);
                        s.explosionsLeft = (s.explosionsLeft || 1) - 1;
                        if (s.explosionsLeft <= 0) {
                            if (hasArmyDarkness && !s.isMiniSplit && this.summons.length < 36) {
                                for (let k = 0; k < 2; k++) {
                                    const ang = Math.random() * Math.PI * 2;
                                    this.summons.push({
                                        source: 'soul_wisps', x: s.x + Math.cos(ang) * 18, y: s.y + Math.sin(ang) * 18,
                                        vx: Math.cos(ang) * 180, vy: Math.sin(ang) * 180, radius: 6, color: '#B875FF',
                                        life: 2.2, maxLife: 2.2, weaponId: 'soul_wisps', weaponDamage: s.weaponDamage * 0.65,
                                        kamikaze: true, explosionsLeft: 1, explodeRadius: 48 * player.stats.areaOfEffect, isMiniSplit: true
                                    });
                                }
                            }
                            this.summons.splice(i, 1);
                            continue;
                        } else { s.vx = -s.vx * 0.7; s.vy = -s.vy * 0.7; }
                    } else if (!s.kamikaze) {
                        s.attackCd -= dt;
                        if (s.attackCd <= 0 && dist < (s.ranged ? 220 : target.radius + s.radius + 18)) {
                            s.attackCd = Math.max(0.35, 0.75 / player.stats.attackSpeed);
                            engine.dealPlayerHit(target, {
                                weaponId: s.weaponId, weaponDamage: s.weaponDamage, skillMultiplier: 1.0,
                                damageType: 'void', status: { type: 'curse', shred: 0.22, duration: 4.0 }
                            });
                            if (s.ranged && dist > 60) engine.particles.spawnLightning(s.x, s.y, target.x, target.y, s.color, 2, 0.14);
                        }
                    }
                } else {
                    const orbitAng = this.orbitalAngle + i * 1.1;
                    s.x += (player.x + Math.cos(orbitAng) * 75 - s.x) * Math.min(1, dt * 4);
                    s.y += (player.y + Math.sin(orbitAng) * 75 - s.y) * Math.min(1, dt * 4);
                }
            }
        }

        _findEliteOrBossFirst(x, y, maxR, engine) {
            const cands = engine.grid.queryRadius(x, y, maxR, []);
            let best = null; let bestD2 = Infinity;
            for (let i = 0; i < cands.length; i++) {
                if (cands[i].isBoss || cands[i].isElite) {
                    const d2 = (cands[i].x - x) ** 2 + (cands[i].y - y) ** 2;
                    if (d2 < bestD2) { bestD2 = d2; best = cands[i]; }
                }
            }
            return best || engine.grid.findNearest(x, y, maxR);
        }

        // ==================== RENDERING (CÓ HỖ TRỢ PLAYER SKILL OPACITY) ====================

        renderZones(ctx, timeSec, opacityScale, low, camera) {
            const op = opacityScale != null ? opacityScale : 0.85;
            if (op <= 0.01) return;
            // Only deduplicate overlapping translucent artwork. Every zone still ticks independently.
            const drawn=this.fieldCells||(this.fieldCells=new Set());drawn.clear();
            for (let i = 0; i < this.zones.length; i++) {
                const z = this.zones[i];
                if(z.hidden || z.waiting)continue;
                if(low && (z.kind==='burning'||z.kind==='venom')){
                    const key=2*(65536*Math.floor(z.x/56)+Math.floor(z.y/56))+(z.kind==='venom'?1:0);
                    if(drawn.has(key))continue;
                    drawn.add(key);
                }
                if(camera && !z.sun && (Math.abs(z.x-camera.camX)>camera.viewWidth*.5+z.radius*2+90 ||
                    Math.abs(z.y-camera.camY)>camera.viewHeight*.5+z.radius*2+90))continue;
                ctx.save();
                ctx.globalAlpha = op;
                if (z.kind === 'death_bell_wave') {
                    ctx.strokeStyle = z.returning ? '#FFE066' : '#C7B8FF';
                    ctx.lineWidth = 6;
                    ctx.beginPath(); ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2); ctx.stroke();
                    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(z.x, z.y, Math.max(4, z.radius - 6), 0, Math.PI * 2); ctx.stroke();
                } else if (z.kind === 'meteor' || z.kind === 'cast' || z.kind==='relay') {
                    if (z.render) z.render(ctx,z,1-z.timer/z.maxTimer);
                    else if (!z.hidden) Eclipse.SpellArt.target(ctx,z,1-z.timer/z.maxTimer,false,low);
                } else if (['black_hole','burning','venom'].includes(z.kind)) {
                    Eclipse.SpellArt.aura(ctx,z,timeSec,low);
                } else if (z.kind === 'fissure') {
                    ctx.strokeStyle = '#D99B52'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(z.x - 22, z.y - 10); ctx.lineTo(z.x, z.y + 6); ctx.lineTo(z.x + 22, z.y - 8); ctx.stroke();
                }
                ctx.restore();
            }

            // Vẽ các điểm ghim Magnetic Spear & đường liên kết
            for (let i = 0; i < this.pinnedSpears.length; i++) {
                const s = this.pinnedSpears[i];
                ctx.save(); ctx.globalAlpha = op;
                Eclipse.ClassArt.pin(ctx,s,'magnetic_spear',timeSec,this._lowArt);
                ctx.restore();
            }

            // Vẽ sợi chỉ đỏ Night Thread
            for (let i = 0; i < this.nightThreads.length; i++) {
                const th = this.nightThreads[i];
                if (!th.a || !th.b || th.a.dead || th.b.dead) continue;
                ctx.save(); ctx.globalAlpha = op * 0.9;
                ctx.strokeStyle = '#DC3657'; ctx.lineWidth = 2.5;
                ctx.beginPath(); ctx.moveTo(th.a.x, th.a.y); ctx.lineTo(th.b.x, th.b.y); ctx.stroke();
                ctx.restore();
            }

            // Vẽ vòng rìu neo của SY06 Dual Solar Orbit
            for (let i = 0; i < this.solarAxeOrbits.length; i++) {
                const a = this.solarAxeOrbits[i];
                ctx.save(); ctx.globalAlpha = op * 0.8;
                ctx.strokeStyle = '#FF9F2E'; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2); ctx.stroke();
                ctx.restore();
            }

            // Vẽ 3-Stage Synergy Finisher VFX (Black Sun Eclipse Return, Star Wings, Earth Dragon...)
            for (let i = 0; i < this.synergyVfx.length; i++) {
                const v = this.synergyVfx[i];
                const prog = 1 - v.life / v.maxLife;
                const alpha = prog < 0.2 ? prog / 0.2 : (1 - (prog - 0.2) / 0.8);
                ctx.save();
                ctx.globalAlpha = Math.max(0, alpha * op);
                ctx.translate(v.x, v.y);
                if (v.type === 'eclipse_return') {
                    // Đĩa Nhật Thực Đen viền bạc huyền ảo!
                    ctx.fillStyle = '#07050E';
                    ctx.beginPath(); ctx.arc(0, 0, v.radius * (0.7 + prog * 0.35), 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#E8ECF7'; ctx.lineWidth = 5;
                    ctx.stroke();
                    ctx.strokeStyle = '#B875FF'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(0, 0, v.radius * (0.9 + prog * 0.45), 0, Math.PI * 2); ctx.stroke();
                } else {
                    ctx.strokeStyle = v.color; ctx.lineWidth = 6 * (1 - prog * 0.5);
                    ctx.beginPath(); ctx.arc(0, 0, v.radius * (0.4 + prog * 0.7), 0, Math.PI * 2); ctx.stroke();
                }
                ctx.restore();
            }
        }

        renderOrbitalsAndSummons(ctx, player, timeSec, opacityScale) {
            const op = opacityScale != null ? opacityScale : 0.85;
            const stats = player.stats;

            // Infernal Greatsword
            const ig = this.map.infernal_greatsword;
            if (ig) {
                const lv = ig.level;
                const count = lv >= 12 ? 4 : (lv >= 4 ? 2 : 1);
                const r = Eclipse.WEAPON_MAP.infernal_greatsword.range * stats.areaOfEffect * (lv >= 8 ? 1.15 : 1.0);
                for (let b = 0; b < count; b++) {
                    const ang = this.orbitalAngle * 1.1 + (b * Math.PI * 2) / count;
                    this._drawOrbitEdge(ctx, player, ang, r, '#FF623D', op);
                    ctx.save(); ctx.globalAlpha = op;
                    ctx.translate(player.x + Math.cos(ang) * r, player.y + Math.sin(ang) * r);
                    ctx.rotate(ang + Math.PI * 0.5);
                    ctx.fillStyle = lv >= 12 ? '#FFD166' : '#FF623D';
                    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, 7); ctx.lineTo(-18, 0); ctx.lineTo(-14, -7); ctx.closePath(); ctx.fill();
                    ctx.restore();
                }
            }

            // Orbital Blades
            const ob = this.map.orbital_blades;
            if (ob) {
                const lv = ob.level;
                const baseR = Eclipse.WEAPON_MAP.orbital_blades.range * stats.areaOfEffect;
                const drawRing = (count, r, dir, col) => {
                    for (let b = 0; b < count; b++) {
                        const ang = this.orbitalAngle * dir + (b * Math.PI * 2) / count;
                        this._drawOrbitEdge(ctx, player, ang, r, col, op);
                        ctx.save(); ctx.globalAlpha = op;
                        ctx.translate(player.x + Math.cos(ang) * r, player.y + Math.sin(ang) * r);
                        ctx.rotate(ang + Math.PI * 0.5);
                        ctx.fillStyle = col;
                        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, 5); ctx.lineTo(-6, 0); ctx.lineTo(-10, -5); ctx.closePath(); ctx.fill();
                        ctx.restore();
                    }
                };
                drawRing(lv >= 4 ? 4 : 2, baseR, 1.35, '#E8BC66');
                if (lv >= 8) drawRing(lv >= 12 ? 5 : 4, baseR + 62 * stats.areaOfEffect, -1.1, '#FFE08A');
            }

            // Solar Axe Orbit
            const sa = this.map.solar_axe;
            if (sa) {
                const r1 = 96 * stats.areaOfEffect;
                const rings = sa.level >= 4 ? [r1, r1 + 52] : [r1];
                rings.forEach((r, idx) => {
                    for (let b = 0; b < 2; b++) {
                        const ang = this.orbitalAngle * (idx === 0 ? 1.4 : -1.2) + b * Math.PI;
                        this._drawOrbitEdge(ctx, player, ang, r, '#FF9F2E', op);
                        ctx.save(); ctx.globalAlpha = op;
                        ctx.translate(player.x + Math.cos(ang) * r, player.y + Math.sin(ang) * r);
                        ctx.rotate(ang + timeSec * 6);
                        ctx.fillStyle = '#FF9F2E';
                        ctx.beginPath(); ctx.arc(0, 0, 11, -1.2, 1.2); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
                        ctx.restore();
                    }
                });
            }

            // Đốm sao xoay quanh nhân vật của SY05 Fallen Constellation
            for (let m = 0; m < this.starMotes; m++) {
                const ang = timeSec * 3.5 + (m * Math.PI * 2) / Math.max(1, this.starMotes);
                ctx.fillStyle = '#FFE066';
                ctx.beginPath(); ctx.arc(player.x + Math.cos(ang) * 44, player.y + Math.sin(ang) * 44, 4, 0, Math.PI * 2); ctx.fill();
            }

            // Summons
            for (let i = 0; i < this.summons.length; i++) {
                const s = this.summons[i];
                ctx.save(); ctx.globalAlpha = op;
                ctx.fillStyle = s.color;
                ctx.beginPath(); ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath(); ctx.arc(s.x, s.y - 1.5, s.radius * 0.4, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
        }

        renderProjectiles(ctx, opacityScale, camera) {
            const op = opacityScale != null ? opacityScale : 0.85;
            const list = this.projectilePool.active;
            const size = Eclipse.GAME_CONFIG.SKILL_POWER.projectileSize;
            ctx.save();
            ctx.globalAlpha = op;
            for (let i = 0; i < list.length; i++) {
                const p = list[i];
                if(camera && (Math.abs(p.x-camera.camX)>camera.viewWidth*.5+120 || Math.abs(p.y-camera.camY)>camera.viewHeight*.5+120))continue;
                const ang = Math.atan2(p.vy, p.vx);
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(ang);
                ctx.scale(size, size);
                ctx.fillStyle = p.color;
                if(p.shape==='cash'||p.shape==='coin'||p.shape==='spear'||p.shape==='seed'||p.shape==='clock'||p.shape==='bullet'||p.shape==='kunai'||p.shape==='crow'||p.shape==='katon'||(p.shape==='crescent'&&(p.weaponId==='crescent_pair'||p.weaponId==='ultimate'))){
                    Eclipse.ClassArt.projectile(ctx,p,this._lowArt);
                    ctx.restore();continue;
                }
                if(!this._lowArt){
                    ctx.save();ctx.globalAlpha*=.4;
                    Eclipse.SpellArt.path(ctx,[0,-p.radius*.65,-(p.returning?49:34),0,0,p.radius*.65],p.color);ctx.restore();
                }
                if (p.shape === 'arrow') {
                    const len = 16;
                    ctx.beginPath(); ctx.moveTo(len, 0); ctx.lineTo(-len * 0.6, 3.5); ctx.lineTo(-len * 0.3, 0); ctx.lineTo(-len * 0.6, -3.5); ctx.closePath(); ctx.fill();
                    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-4, -1, len * 0.8, 2);
                } else if (p.shape === 'sword') {
                    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, 4.5); ctx.lineTo(-12, 0); ctx.lineTo(-8, -4.5); ctx.closePath(); ctx.fill();
                } else if (p.shape === 'crescent') {
                    ctx.strokeStyle = p.color; ctx.lineWidth = 5;
                    ctx.beginPath(); ctx.arc(0, 0, p.radius, -1.2, 1.2); ctx.stroke();
                } else if (p.shape === 'shard') {
                    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-6, 4); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();
                } else {
                    ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
                }
                ctx.restore();
            }
            ctx.restore();
        }
    }

    Eclipse.WeaponSystem = WeaponSystem;
})(typeof window !== 'undefined' ? window : global);
