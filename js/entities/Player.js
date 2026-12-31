/**
 * ============================================================================
 * Player v2.0 — Tích Hợp Support States (Fortification, Kinetic Force, Counter
 * Assault), 12 Passive Mới (Phase Step, Scale Skin, Inertia, Guiding Heart),
 * Frozen Momentum (MAP 08) & 6 Class Ultimates
 * ============================================================================
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class Player {
        constructor(classId, modifierSystem, buffSystem, synergySystem, eventBus, arenaEffectSystem) {
            this.classId = classId;
            this.classData = Eclipse.CLASS_MAP[classId] || Eclipse.CLASSES[0];
            this.modifierSystem = modifierSystem;
            this.buffSystem = buffSystem;
            this.synergySystem = synergySystem;
            this.eventBus = eventBus;
            this.arenaEffectSystem = arenaEffectSystem || null;
            this.reset();
        }

        reset() {
            this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
            this.radius = 15;
            this.facingAngle = 0;
            this.moveDirX = 1; this.moveDirY = 0;

            this.permanentIncreasedDamage = 0;
            this.debugLuckBonus = 0;
            this.godMode = false;
            this.ascensionBonuses = {
                increasedDamage: 0, maxHpPct: 0, critDamageBonus: 0,
                areaOfEffect: 0, attackSpeed: 0, expGain: 0, armour: 0, ultimateChargeRate: 0
            };

            // Tài nguyên Class
            this.rage = 0; this.rageDecayDelay = 0;
            this.souls = 0; this.soulsMax = 40;

            // Trạng thái Support & Passive mới
            this.fortificationStacks = 0;   // S03 Fortification (0..3)
            this.stationaryTimer = 0;
            this.kineticDist = 0;           // S04 Kinetic Force (tích 180px = 6× đường kính)
            this.kineticReady = false;
            this.counterAssaultTimer = 0;   // S19 Counter Assault (1.5s sau Dash)
            this.moveStreakTimer = 0;       // P06 Inertia
            this.guidingHeartCd = 0;        // P05 Guiding Heart
            this.scaleSkinTimer = 0;        // P12 Scale Skin
            this.perfectDashCdrReady = 0;   // P09 Phase Step
            this.ravenKillCharges = 0;      // P11 Raven Wings

            // Dash & Invulnerability
            this.dashCooldownTimer = 0;
            this.dashTimer = 0;
            this.dashDirX = 1; this.dashDirY = 0;
            this.invulnTimer = 0;
            this.dashPostBoostTimer = 0;
            this.afterimageTimer = 0;
            this.iceSlideVx = 0; this.iceSlideVy = 0; this.iceSlideTimer = 0; // MAP 08 Frozen Momentum

            this.leechHealedThisSec = 0; this.leechResetTimer = 0;
            this.bleedTimer = 0; this.bleedDps = 0;
            this.slowTimer = 0; this.slowFactor = 0;

            this.ultimateCharge = 0;
            this.ultimateReadyNotified = false;
            this.critChargeCd = 0;
            this.activeStormTimer = 0;
            this.activeStormStrikeTimer = 0;

            this.revivesUsed = 0;
            this.hitFlash = 0;
            this.rhythmHits = 0; this.sapCooldown = 0;
            this.dead = false;
            this.lastDamageSource = 'Kẻ thù hạ gục';

            this.stats = this.modifierSystem.computeStats(this, this.buffSystem, this.synergySystem, this.arenaEffectSystem);
            this.hp = this.stats.maxHp;
            this.shield = 0;
        }

        recalculateStats() {
            const oldMax = this.stats ? this.stats.maxHp : 140;
            this.stats = this.modifierSystem.computeStats(this, this.buffSystem, this.synergySystem, this.arenaEffectSystem);
            if (this.stats.maxHp > oldMax) this.hp += (this.stats.maxHp - oldMax);
            if (this.hp > this.stats.maxHp) this.hp = this.stats.maxHp;
            if (this.shield > this.stats.maxShield) this.shield = this.stats.maxShield;
        }

        heal(amount) {
            if (amount <= 0 || this.dead) return 0;
            const prev = this.hp;
            this.hp = Math.min(this.stats.maxHp, this.hp + amount);
            return this.hp - prev;
        }

        healWithOverflow(amount) {
            if (amount <= 0 || this.dead) return 0;
            const missing = Math.max(0, this.stats.maxHp - this.hp);
            const actual = Math.min(missing, amount);
            this.hp += actual;
            return Math.max(0, amount - actual);
        }

        addShield(amount) {
            if (amount <= 0 || this.dead) return;
            this.shield = Math.min(this.stats.maxShield, this.shield + amount);
        }

        applyLifeLeech(effectiveDamage) {
            if (effectiveDamage <= 0 || this.stats.lifeLeech <= 0 || this.dead) return;
            const rawHeal = effectiveDamage * this.stats.lifeLeech;
            const remainingCap = Math.max(0, this.stats.lifeLeechCapPerSec - this.leechHealedThisSec);
            if (remainingCap <= 0) return;
            const toHeal = Math.min(rawHeal, remainingCap);
            this.leechHealedThisSec += toHeal;
            this.heal(toHeal);
        }

        addRage(amount) {
            if (!this.stats.rageEnabled || this.stats.maxRage <= 0) return;
            this.rage = Math.min(this.stats.maxRage, this.rage + amount * (this.stats.rageGainMult || 1));
            this.rageDecayDelay = 2.5;
        }

        addSoul(amount) {
            if (this.classId !== 'necromancer') return;
            this.souls = Math.min(this.soulsMax, this.souls + (amount || 1));
        }

        addUltimateCharge(amount, ignoreRate) {
            const maxC = Eclipse.GAME_CONFIG.ULTIMATE.MAX_CHARGE;
            if (this.ultimateCharge >= maxC) return false;
            const gain = amount * (ignoreRate ? 1.0 : (this.stats.ultimateChargeRate || 1.0));
            this.ultimateCharge = Math.min(maxC, this.ultimateCharge + gain);
            if (this.ultimateCharge >= maxC && !this.ultimateReadyNotified) {
                this.ultimateReadyNotified = true;
                return true;
            }
            return false;
        }

        tryDash(inputX, inputY, engine) {
            if (engine.mastery?.chains?.length || this.dead || this.dashCooldownTimer > 0 || this.dashTimer > 0) return false;
            const len = Math.hypot(inputX, inputY);
            if (len > 0.01) {
                this.dashDirX = inputX / len;
                this.dashDirY = inputY / len;
            } else {
                this.dashDirX = this.moveDirX;
                this.dashDirY = this.moveDirY;
            }
            this.dashTimer = this.stats.dashDuration;
            this.invulnTimer = Math.max(this.invulnTimer, this.stats.dashInvulnDuration);
            this.dashCooldownTimer = this.stats.dashCooldown;
            this.dashPostBoostTimer = 1.2;
            this.counterAssaultTimer = 1.5; // S19 Counter Assault
            this.afterimageTimer = 0;

            // P09 PHASE STEP: Dash sát đạn địch / quái nguy hiểm -> giảm hồi chiêu kỹ năng tiếp theo!
            if (this.stats.perfectDashCdr > 0) {
                const nearDanger = engine.enemyProjectiles.some((ep) => Math.hypot(ep.x - this.x, ep.y - this.y) < 88)
                    || engine.grid.queryRadius(this.x, this.y, 75, []).length > 0;
                if (nearDanger) {
                    this.perfectDashCdrReady = this.stats.perfectDashCdr;
                    engine.particles.spawnShockwave(this.x, this.y, 65, '#9F8CFF', 0.25, 4);
                    engine.particles.spawnDamageNumber(this.x, this.y - 20, 0, false, '#9F8CFF', 'PHASE STEP!');
                }
            }

            engine.mastery?.dash(engine);
            engine.audio.playDash();
            engine.particles.spawnBurst(this.x, this.y, this.classData.color, 10, 50, 140, 2, 4, 0.15, 0.35);

            // Kích hoạt phản ứng Dash của WeaponSystem (Reverse Orbit, Night Thread, Dual Solar Orbit, Twin Phantoms) & MapSystem (Fractured Lake)
            if (engine.weaponSystem && engine.weaponSystem.onPlayerDash) engine.weaponSystem.onPlayerDash(this, engine);
            if (engine.mapSystem && engine.mapSystem.onPlayerDash) engine.mapSystem.onPlayerDash(this);

            if (this.eventBus) this.eventBus.emit('OnDash', { player: this, triggerTag: 'player_dash' });
            return true;
        }

        tryCastUltimate(engine) {
            const maxC = Eclipse.GAME_CONFIG.ULTIMATE.MAX_CHARGE;
            if (this.dead || this.ultimateCharge < maxC || engine.mastery?.chains?.length) return false;
            if((this.classId==='starcaller'||this.classId==='razor_dancer')&&!engine.grid.findNearest(this.x,this.y,this.classId==='starcaller'?620:460))return false;
            this.ultimateCharge = 0;
            this.ultimateReadyNotified = false;
            engine.audio.playUltimateCast();
            engine.addScreenShake(9, 0.34);

            const power = Eclipse.GAME_CONFIG.SKILL_POWER;
            const stats = { ...this.stats, areaOfEffect: this.stats.areaOfEffect * power.ultimateArea };
            const baseUltDmg = (55 + engine.expSystem.level * 6.5) * (1 + stats.increasedDamage * 0.25) * power.ultimateDamage;

            if(this.classData.starfall)return Eclipse.StarfallCombat.ultimate(this,engine,baseUltDmg);
            switch (this.classId) {
                case 'ash_knight': {
                    const ringR = 165 * stats.areaOfEffect;
                    const blastR = 290 * stats.areaOfEffect;
                    const cx=this.x,cy=this.y;
                    for (let i = 0; i < 8; i++) {
                        const ang = (i * Math.PI * 2) / 8;
                        const sx = this.x + Math.cos(ang) * ringR;
                        const sy = this.y + Math.sin(ang) * ringR;
                        engine.weaponSystem.cast({sky:'sword',x:sx,y:sy,radius:48*stats.areaOfEffect,color:'#ff984b'},.44+.035*i,()=>{
                        engine.particles.impact(sx,sy,95,'fire','#ff803f');
                        engine.particles.spawnShockwave(sx, sy, 110 * stats.areaOfEffect, '#FFB347', 0.45, 6);
                        engine.weaponSystem.zones.push({
                            kind: 'burning', x: sx, y: sy, radius: 95 * stats.areaOfEffect,
                            life: 5.0 * stats.duration, maxLife: 5.0 * stats.duration, tickTimer: 0.25,
                            weaponId: 'ultimate', weaponDamage: baseUltDmg * 0.35
                        });
                        });
                    }
                    engine.weaponSystem.cast({x:cx,y:cy,radius:blastR,color:'#ffac47'},.68,()=>{
                    engine.particles.spawnShockwave(cx, cy, blastR, '#FF623D', 0.55, 11);
                    const hits = engine.grid.queryRadius(cx, cy, blastR, []);
                    for (let i = 0; i < hits.length; i++) {
                        engine.dealPlayerHit(hits[i], {
                            weaponId: 'ultimate', weaponDamage: baseUltDmg * 2.4, skillMultiplier: 1.5,
                            damageType: 'fire', status: { type: 'ignite', dps: baseUltDmg * 0.9, duration: 5.0 }
                        });
                    }
                    });
                    this.addRage(15);
                    break;
                }
                case 'storm_weaver': {
                    this.activeStormTimer = 5.0 * stats.duration;
                    this.activeStormStrikeTimer = 0.05;
                    engine.particles.spawnShockwave(this.x, this.y, 260, '#5FA8FF', 0.5, 8);
                    break;
                }
                case 'void_ranger': {
                    const arrows = 36;
                    const spd = 690 * stats.projectileSpeed;
                    for (let i = 0; i < arrows; i++) {
                        const ang = (i * Math.PI * 2) / arrows + (Math.random() - 0.5) * 0.08;
                        const p = engine.weaponSystem.projectilePool.acquire();
                        p.x = this.x + Math.cos(ang) * 18; p.y = this.y + Math.sin(ang) * 18;
                        p.originX = this.x; p.originY = this.y;
                        p.vx = Math.cos(ang) * spd; p.vy = Math.sin(ang) * spd;
                        p.radius = 9; p.maxLife = 1.35; p.life = 1.35;
                        p.weaponId = 'ultimate'; p.damageType = 'void';
                        p.weaponDamage = baseUltDmg * 1.45; p.skillMult = 1.35;
                        p.color = '#B875FF'; p.trailColor = '#E2B8FF';
                        p.pierce = 5 + stats.pierce; p.explodeRadius = 68 * stats.areaOfEffect;
                        p.extraCritChance = 0.35; p.shape = 'arrow';
                    }
                    engine.particles.spawnShockwave(this.x, this.y, 220, '#B875FF', 0.45, 7);
                    break;
                }
                case 'blood_reaper': {
                    const harvestR = 265 * stats.areaOfEffect;
                    for (let c = 0; c < 6; c++) {
                        const ang = (c * Math.PI * 2) / 6;
                        engine.particles.spawnAfterimage(this.x + Math.cos(ang) * 75, this.y + Math.sin(ang) * 75, '#DC3657', 22, 'player');
                        engine.particles.spawnSlash(this.x + Math.cos(ang) * 75, this.y + Math.sin(ang) * 75, 130 * stats.areaOfEffect, ang, Math.PI * 1.35, '#DC3657', 0.38, 18);
                    }
                    engine.particles.spawnShockwave(this.x, this.y, harvestR, '#DC3657', 0.45, 9);
                    const hits = engine.grid.queryRadius(this.x, this.y, harvestR, []);
                    let totalHeal = 0;
                    for (let i = 0; i < hits.length; i++) {
                        const res = engine.dealPlayerHit(hits[i], {
                            weaponId: 'ultimate', weaponDamage: baseUltDmg * 2.2, skillMultiplier: 1.4,
                            damageType: 'physical', status: { type: 'bleeding', dps: baseUltDmg * 0.85, duration: 5.0 }
                        });
                        if (res) totalHeal += this.stats.maxHp * 0.012;
                    }
                    this.heal(Math.min(this.stats.maxHp * 0.45, totalHeal));
                    break;
                }
                case 'frost_sentinel': {
                    const freezeR = 360 * stats.areaOfEffect;
                    engine.particles.spawnShockwave(this.x, this.y, freezeR, '#72EDFF', 0.55, 10);
                    const hits = engine.grid.queryRadius(this.x, this.y, freezeR, []);
                    for (let i = 0; i < hits.length; i++) {
                        engine.statusSystem.applyStatus(hits[i], 'freeze', { buildup: 200, freezeDuration: 3.5, durationMult: stats.duration, magnitude: stats.statusMagnitude });
                        if (hits[i].isBoss) {
                            engine.dealPlayerHit(hits[i], { weaponId: 'ultimate', weaponDamage: baseUltDmg * 2.6, skillMultiplier: 1.4, damageType: 'cold' });
                        }
                    }
                    engine.weaponSystem.zones.push({
                        kind: 'delayed_slam', x: this.x, y: this.y, radius: freezeR, timer: 0.7,
                        weaponId: 'ultimate', weaponDamage: baseUltDmg * 2.8, damageType: 'cold', color: '#72EDFF', buildup: 60
                    });
                    break;
                }
                case 'necromancer': {
                    const dur = 10.0 * stats.duration;
                    for (let i = 0; i < 16; i++) {
                        const ang = (i * Math.PI * 2) / 16;
                        const dist = 55 + (i % 3) * 28;
                        engine.weaponSystem.summons.push({
                            source: 'army_ult', x: this.x + Math.cos(ang) * dist, y: this.y + Math.sin(ang) * dist,
                            vx: 0, vy: 0, radius: 12, color: i % 2 === 0 ? '#70DD78' : '#B875FF',
                            life: dur, maxLife: dur, weaponId: 'ultimate', weaponDamage: baseUltDmg * 0.75,
                            attackCd: 0.15, ranged: true, explodeOnEnd: true, explodeRadius: 105 * stats.areaOfEffect
                        });
                    }
                    engine.particles.spawnShockwave(this.x, this.y, 240, '#70DD78', 0.5, 8);
                    break;
                }
            }
            return true;
        }

        takeDamage(rawDamage, isPhysical, sourceName, attacker, engine) {
            if (this.dead || this.godMode || this.invulnTimer > 0) return false;
            const result = Eclipse.DamageCalculator.calculateIncomingPlayerDamage(rawDamage, isPhysical, this.stats);
            if (result.evaded) {
                engine.particles.spawnDamageNumber(this.x, this.y - 16, 0, false, '#72EDFF', 'NÉ!');
                return false;
            }

            let dmg = result.damage;
            this.hitFlash = 0.2;
            this.invulnTimer = 0.14;
            engine.audio.playHurt();
            engine.addScreenShake(4.0, 0.14);

            if (attacker && !attacker.dead && this.stats.thorns > 0) {
                engine.dealPlayerHit(attacker, { weaponId: 'thorns', weaponDamage: this.stats.thorns, skillMultiplier: 1.0, damageType: 'physical' });
            }

            if (this.shield > 0) {
                const abs = Math.min(this.shield, dmg);
                this.shield -= abs;
                dmg -= abs;
            }
            if (dmg > 0) {
                this.hp -= dmg;
                this.lastDamageSource = sourceName || 'Quái vật hạ gục';
                engine.particles.spawnDamageNumber(this.x, this.y - 12, dmg, false, '#FF5C77');
                // P12 SCALE SKIN: Sau khi mất HP, kích hoạt giảm sát thương trong 2.5s!
                if (this.stats.scaleSkinDr > 0) {
                    this.scaleSkinTimer = 2.5;
                    this.recalculateStats();
                }
            }

            if (this.eventBus) this.eventBus.emit('OnDamageTaken', { player: this, damage: result.damage, attacker, triggerTag: 'player_damage_taken' });
            if (this.classId === 'blood_reaper' || engine.synergySystem.isActive('immortal_rage')) this.recalculateStats();

            if (this.hp <= 0) {
                if (this.revivesUsed < this.stats.maxRevives) {
                    this.revivesUsed++;
                    this.hp = this.stats.maxHp * 0.65;
                    this.addShield(this.stats.maxHp * 0.40);
                    this.invulnTimer = 2.0;
                    engine.audio.playLevelUp();
                    engine.addScreenShake(9, 0.32);
                    engine.particles.spawnShockwave(this.x, this.y, 280, '#FF7591', 0.55, 10);
                    engine.notify({ title: 'TRÁI TIM THỨ HAI KÍCH HOẠT!', desc: 'Hồi sinh với 65% HP và lá chắn bất tử ngắn!', priority: 'CRITICAL', color: '#FF7591', icon: '❤' });
                    return true;
                }
                this.hp = 0;
                this.dead = true;
                engine.triggerGameOver();
            }
            return true;
        }

        update(dt, inputX, inputY, engine) {
            if (this.dead) return;
            if (this.sapCooldown>0) this.sapCooldown-=dt;
            if (this.hitFlash > 0) this.hitFlash -= dt;
            if (this.invulnTimer > 0) this.invulnTimer -= dt;
            if (this.dashCooldownTimer > 0) this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
            if (this.critChargeCd > 0) this.critChargeCd -= dt;
            if (this.counterAssaultTimer > 0) this.counterAssaultTimer = Math.max(0, this.counterAssaultTimer - dt);
            if (this.guidingHeartCd > 0) this.guidingHeartCd = Math.max(0, this.guidingHeartCd - dt);

            if (this.scaleSkinTimer > 0) {
                this.scaleSkinTimer -= dt;
                if (this.scaleSkinTimer <= 0) this.recalculateStats();
            }
            if (this.dashPostBoostTimer > 0) {
                this.dashPostBoostTimer -= dt;
                if (this.dashPostBoostTimer <= 0) this.recalculateStats();
            }

            this.leechResetTimer += dt;
            if (this.leechResetTimer >= 1.0) { this.leechResetTimer -= 1.0; this.leechHealedThisSec = 0; }
            if (this.stats.hpRegen > 0 && this.hp < this.stats.maxHp) this.heal(this.stats.hpRegen * dt);

            if (this.bleedTimer > 0) {
                this.bleedTimer -= dt;
                if (!this.godMode && this.invulnTimer <= 0) {
                    const bDmg = this.bleedDps * dt;
                    if (this.shield > 0) { const abs = Math.min(this.shield, bDmg); this.shield -= abs; this.hp -= (bDmg - abs); }
                    else this.hp -= bDmg;
                    if (this.hp <= 0) this.takeDamage(1, false, 'Chảy máu (Corrupted Blood)', null, engine);
                }
            }
            if (this.slowTimer > 0) { this.slowTimer -= dt; if (this.slowTimer <= 0) this.slowFactor = 0; }
            if (this.rage > 0) {
                if (this.rageDecayDelay > 0) this.rageDecayDelay -= dt;
                else { this.rage = Math.max(0, this.rage - 5 * dt); this.recalculateStats(); }
            }

            // Storm Weaver Ultimate active storm
            if (this.activeStormTimer > 0) {
                this.activeStormTimer -= dt;
                this.activeStormStrikeTimer -= dt;
                if (this.activeStormStrikeTimer <= 0) {
                    this.activeStormStrikeTimer = 0.22;
                    const cluster = engine.grid.findDensestCluster(this.x, this.y, 520, 120);
                    const tx = cluster ? cluster.x : this.x + (Math.random() - 0.5) * 400;
                    const ty = cluster ? cluster.y : this.y + (Math.random() - 0.5) * 400;
                    const power = Eclipse.GAME_CONFIG.SKILL_POWER;
                    const strikeR = 115 * this.stats.areaOfEffect * power.ultimateArea;
                    engine.audio.playAttack('lightning');
                    engine.particles.spawnSkyStrike(tx, ty, '#5FA8FF', 28, 440, 0.26);
                    engine.particles.spawnShockwave(tx, ty, strikeR, '#A9DCFF', 0.28, 5);
                    const hits = engine.grid.queryRadius(tx, ty, strikeR, []);
                    const ultDmg = (45 + engine.expSystem.level * 5.2) * power.ultimateDamage;
                    for (let i = 0; i < hits.length; i++) {
                        engine.dealPlayerHit(hits[i], { weaponId: 'ultimate', weaponDamage: ultDmg * 1.4, skillMultiplier: 1.25, damageType: 'lightning', status: { type: 'shock', amp: 0.35, duration: 4.5 } });
                    }
                }
            }

            // Di chuyển + Frozen Momentum (MAP 08) + Fortification (S03) + Kinetic Force (S04) + Inertia (P06)
            const slowMult = 1 - Math.min(0.45, this.slowFactor);
            const onIce = engine.mapSystem && engine.mapSystem.mapId === 'fractured_lake';
            const prevX = this.x, prevY = this.y;

            const mv = Eclipse.GAME_CONFIG.MOVEMENT;
            let left = dt;

            if (engine.mastery?.chains?.length) {
                // Razor Dancer đang ẩn mình chém liên hoàn: vị trí do chuỗi chém quyết định
                this.vx = this.vy = 0; this.invulnTimer = Math.max(this.invulnTimer, 0.2); left = 0;
            } else if (this.dashTimer > 0) {
                // Tích phân chính xác đường cong lướt: quãng đường bằng nhau ở mọi FPS
                const step = Math.min(left, this.dashTimer);
                const dur = Math.max(this.stats.dashDuration, this.dashTimer);
                const from = 1 - this.dashTimer / dur;
                this.dashTimer = step >= this.dashTimer ? 0 : this.dashTimer - step;
                const to = 1 - this.dashTimer / dur;
                const ease = 1 + mv.dashEase * (1 - from - to);
                const spd = this.stats.moveSpeed * this.stats.dashSpeedMult * ease;
                this.vx = this.dashDirX * spd; this.vy = this.dashDirY * spd;
                this.x += this.vx * step; this.y += this.vy * step;
                left -= step;
                this.afterimageTimer -= dt;
                if (this.afterimageTimer <= 0) {
                    this.afterimageTimer = 0.032;
                    engine.particles.spawnAfterimage(this.x, this.y, this.classData.color, this.radius, 'player');
                }
                if (this.dashTimer <= 0) {
                    // Ra khỏi lướt ở tốc độ chạy rồi hãm dần, không khựng lại
                    this.vx = this.dashDirX * this.stats.moveSpeed * slowMult;
                    this.vy = this.dashDirY * this.stats.moveSpeed * slowMult;
                }
            }

            if (left > 0) {
                const len = Math.hypot(inputX, inputY);
                if (len <= 0.01 && onIce && this.iceSlideTimer > 0) {
                    this.iceSlideTimer = Math.max(0, this.iceSlideTimer - left);
                    const f = this.iceSlideTimer / 0.35;
                    this.vx = this.iceSlideVx * f; this.vy = this.iceSlideVy * f;
                    this.x += this.vx * left; this.y += this.vy * left;
                } else {
                    let tvx = 0, tvy = 0, rate = mv.stop;
                    if (len > 0.01) {
                        const nx = inputX / len, ny = inputY / len;
                        this.moveDirX = nx; this.moveDirY = ny;
                        this.facingAngle = Math.atan2(ny, nx);
                        const spd = this.stats.moveSpeed * slowMult;
                        tvx = nx * spd; tvy = ny * spd; rate = mv.accel;
                    }
                    // Tiến dần tới vận tốc đích theo hàm mũ (kết quả không phụ thuộc FPS)
                    const k = Math.exp(-rate * left);
                    const ox = this.vx - tvx, oy = this.vy - tvy;
                    this.x += tvx * left + ox * (1 - k) / rate;
                    this.y += tvy * left + oy * (1 - k) / rate;
                    this.vx = tvx + ox * k; this.vy = tvy + oy * k;
                    if (len <= 0.01 && Math.hypot(this.vx, this.vy) < 2) { this.vx = 0; this.vy = 0; }
                    if (len > 0.01 && onIce) { this.iceSlideVx = this.vx; this.iceSlideVy = this.vy; this.iceSlideTimer = 0.35; }
                }
            }

            const moved = Math.hypot(this.x - prevX, this.y - prevY);
            if (moved > 48 * dt) { // 48px/s, tương đương 0.8px mỗi khung ở 60 FPS
                this.moveStreakTimer = Math.min(4.0, this.moveStreakTimer + dt);
                this.stationaryTimer = 0;
                this.fortificationStacks = Math.max(0, this.fortificationStacks - dt * 1.6);
                this.kineticDist += moved;
                if (this.kineticDist >= this.radius * 2 * 6) {
                    this.kineticDist = 0;
                    this.kineticReady = true;
                }
            } else {
                this.moveStreakTimer = Math.max(0, this.moveStreakTimer - dt * 2.5);
                this.stationaryTimer += dt;
                this.fortificationStacks = Math.min(3, Math.floor(this.stationaryTimer));
            }
        }
    }

    Eclipse.Player = Player;
})(typeof window !== 'undefined' ? window : global);
