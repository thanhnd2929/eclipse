/**
 * ============================================================================
 * Enemy v2.0 — 14 Chủng Quái Vật, AI Chiến Thuật Phối Hợp, Tier Scaling & Visuals
 * ============================================================================
 * - Tích hợp EnemyTierSystem scaling (HP, Damage, Speed, Armour, Elite Mutations).
 * - Hành vi mới:
 *   + Sniper: Tạo tia ngắm laser đỏ 1.25s cảnh báo trước rồi bắn đạn siêu tốc!
 *   + Charger: Hạ trọng tâm + vạch báo hướng lao; lao trượt bị khựng 1.1s!
 *   + Summoner: Triệu hồi tiểu quái tuyến sau (ngắt được bằng Armor Breaker / Sacred Bell).
 *   + Controller: Dựng vùng làm chậm / nguy hiểm có cảnh báo (ngắt được!).
 *   + Shield Bearer: Che chắn phía trước (điểm yếu sau lưng!) + hỗ trợ tách cánh 05:00!
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    let NEXT_ENEMY_ID = 1;

    class Enemy {
        constructor(typeId, x, y, timeMinutes, isElite, mutationSystem, isSplitChild, tierMods) {
            const def = Eclipse.ENEMY_MAP[typeId] || Eclipse.ENEMY_TYPES[0];
            this.id = NEXT_ENEMY_ID++;
            this.typeId = def.id;
            this.def = def;
            this.name = def.name;
            this.viName = def.viName;
            this.behavior = def.behavior;
            this.color = def.color;

            this.x = x; this.y = y; this.vx = 0; this.vy = 0;
            this.facingX = 1; this.facingY = 0;
            this.isElite = !!isElite;
            this.isBoss = false;
            this.isSplitChild = !!isSplitChild;
            this.hasResurrected = false;

            const sc = Eclipse.GAME_CONFIG.ENEMY_SCALING;
            const tm = tierMods || { hpMult: 1, dmgMult: 1, speedMult: 1, armourBonus: 0, tier: 1 };
            const hpScale = (1 + timeMinutes * sc.hpPerMinute) * Math.pow(sc.hpExpRate, timeMinutes) * tm.hpMult;
            const dmgScale = (1 + timeMinutes * sc.dmgPerMinute) * tm.dmgMult;
            const eliteHp = this.isElite ? sc.eliteHpMult : 1.0;
            const eliteDmg = this.isElite ? sc.eliteDmgMult : 1.0;
            const childMult = this.isSplitChild ? 0.36 : 1.0;

            this.maxHp = Math.round(def.hp * hpScale * eliteHp * childMult);
            this.hp = this.maxHp;
            this.shield = 0;
            this.damage = def.damage * dmgScale * eliteDmg * (this.isSplitChild ? 0.7 : 1.0);
            this.baseRunSpeed = def.speed * (this.isElite ? 1.08 : 1.0) * (this.isSplitChild ? 1.25 : 1.0);
            this.speed = this.baseRunSpeed * tm.speedMult;
            this.armour = Math.round((def.armour + timeMinutes * sc.armourPerMinute + tm.armourBonus) * (this.isElite ? 1.4 : 1.0));
            // Hitbox khớp thân thực tế (sprite vẽ lớn hơn ~15% để nhìn cực rõ)
            this.radius = Math.round(def.radius * (this.isElite ? 1.42 : (this.isSplitChild ? 0.72 : 1.0)));
            this.expValue = Math.round(def.exp * (1 + timeMinutes * sc.expPerMinute) * (this.isElite ? sc.eliteExpMult : 1.0) * (this.isSplitChild ? 0.25 : 1.0));

            this.dead = false;
            this.hitFlash = 0;
            this.untargetable = false;
            this.shieldAuraReduction = 0;
            this.soulEaterStacks = 0;
            this.hitsTakenCount = 0;
            this.corrosionStacks = 0;
            this.corrosionTimer = 0;
            this.stratumTimer = 0;
            this.stratumShred = 0;
            this.coldBloodStacks = 0;

            this.animPhase = Math.random() * 6.28;
            this.actionTimer = 0.9 + Math.random() * 1.4;
            this.lungeTimer = 0; this.lungeDirX = 0; this.lungeDirY = 0;
            this.stumbleTimer = 0;           // Charger bị khựng 1.1s sau khi lao trượt!
            this.chargeWindupTimer = 0;      // Charger hạ trọng tâm báo hướng lao
            this.sniperAimTimer = 0;         // Sniper tạo tia ngắm đỏ báo trước!
            this.sniperTargetX = 0; this.sniperTargetY = 0;
            this.splitWingTimer = 0;         // Shield Bearer tách hai cánh để lộ xạ thủ ở 05:00!
            this.splitWingDir = 0;
            this.explodeFuse = 0;
            this.stealthTimer = 0;
            this.dashMutationTimer = 2.5 + Math.random() * 2.5;
            this.unstableCoreTimer = 3.5 + Math.random() * 2.0;
            this.flankSign = Math.random() < 0.5 ? 1 : -1;

            this.statuses = null;
            this.traits = new Set();
            this.magicBarrierType = null;
            this.adaptiveResistType = null;
            this.adaptiveResistAmount = 0;

            Eclipse.EnemyTierSystem.applyBonuses(this, tm.bonuses);
            if (mutationSystem) mutationSystem.assignTraitsToEnemy(this, tm.eliteMutCount);
        }

        /** Ngắt kỹ năng đang vận phép của quái thường (Armor Breaker, Sacred Bell, Requiem) */
        interruptCast() {
            if (this.isBoss) return;
            this.sniperAimTimer = 0;
            this.chargeWindupTimer = 0;
            this.explodeFuse = 0;
            this.stumbleTimer = Math.max(this.stumbleTimer, 0.75);
        }

        update(dt, player, engine) {
            if (this.dead) return;
            this.animPhase += dt * 7.5;
            if (this.hitFlash > 0) this.hitFlash -= dt;
            if (this.corrosionTimer > 0) { this.corrosionTimer -= dt; if (this.corrosionTimer <= 0) this.corrosionStacks = 0; }
            if (this.stratumTimer > 0) { this.stratumTimer -= dt; if (this.stratumTimer <= 0) this.stratumShred = 0; }

            const mutSys = engine.mutationSystem;
            if (mutSys.has('adaptive_resistance') && mutSys.adaptiveType) {
                this.adaptiveResistType = mutSys.adaptiveType;
                this.adaptiveResistAmount = mutSys.adaptiveAmount;
            } else {
                this.adaptiveResistType = null;
                this.adaptiveResistAmount = 0;
            }

            engine.statusSystem.updateEnemy(this, dt, engine);
            if (this.dead) return;

            const st = this.statuses;
            if (st && st.freeze.time > 0) { this.vx = 0; this.vy = 0; return; }
            if (this.stumbleTimer > 0) { this.stumbleTimer -= dt; this.vx *= 0.82; this.vy *= 0.82; return; }

            const tier = engine.tierSystem;
            this.speed = this.baseRunSpeed * (tier.currentTier.speedMult + tier.endlessCycleCount * 0.015) * tier.pursuit;
            let speedMult = 1.0;
            if (st && st.freeze.slowTime > 0) speedMult *= (1 - st.freeze.slowFactor);
            if (this.traits.has('frenzy') && this.hp < this.maxHp * 0.40) speedMult *= 1.35;
            if (this.traits.has('pack_hunter') && this._nearAlliesCount >= 4) speedMult *= 1.18;

            const dx = player.x - this.x;
            const dy = player.y - this.y;
            const dist = Math.hypot(dx, dy) || 1;
            let dirX = dx / dist;
            let dirY = dy / dist;
            this.facingX = dirX; this.facingY = dirY;

            // Flanker / Hunter Instinct bọc hai cánh
            if ((this.behavior === 'flanker' || this.traits.has('hunter_instinct')) && dist > 105 && dist < 440) {
                const perpX = -dirY * this.flankSign;
                const perpY = dirX * this.flankSign;
                dirX = dirX * 0.76 + perpX * 0.65;
                dirY = dirY * 0.76 + perpY * 0.65;
                const l = Math.hypot(dirX, dirY) || 1;
                dirX /= l; dirY /= l;
            }

            // Shield Bearer tách cánh ở sự kiện 05:00 THE ECLIPSE để lộ Sniper ngắm laser!
            if (this.splitWingTimer > 0) {
                this.splitWingTimer -= dt;
                const perpX = -dirY * this.splitWingDir;
                const perpY = dirX * this.splitWingDir;
                dirX = perpX; dirY = perpY;
            }

            if (this.traits.has('temporal_shift')) {
                this.dashMutationTimer -= dt;
                if (this.dashMutationTimer <= 0 && dist < 380 && dist > 70) {
                    this.dashMutationTimer = 4.2;
                    this.lungeTimer = 0.25; this.lungeDirX = dirX; this.lungeDirY = dirY;
                    engine.particles.spawnAfterimage(this.x, this.y, '#5FA8FF', this.radius, 'enemy');
                }
            }

            if (this.isElite && this.traits.has('unstable_core')) {
                this.unstableCoreTimer -= dt;
                if (this.unstableCoreTimer <= 0 && dist < 420) {
                    this.unstableCoreTimer = 5.0;
                    engine.spawnEnemyHazard({
                        kind: 'delayed_ring', x: this.x, y: this.y, radius: 135,
                        timer: 0.9, maxTimer: 0.9, damage: this.damage * 1.45, color: '#B875FF', sourceName: 'Unstable Core (Elite)'
                    });
                }
            }

            let desiredVx = dirX * this.speed * speedMult;
            let desiredVy = dirY * this.speed * speedMult;

            if (this.lungeTimer > 0) {
                this.lungeTimer -= dt;
                desiredVx = this.lungeDirX * this.speed * 3.1 * speedMult;
                desiredVy = this.lungeDirY * this.speed * 3.1 * speedMult;
                if (this.lungeTimer <= 0 && this.behavior === 'charger') {
                    // Charger lao xong bị khựng 1.1s tạo cơ hội phản công!
                    this.stumbleTimer = 1.1;
                }
            } else if (this.behavior === 'sniper') {
                // SNIPER: Dừng lại giương tia ngắm laser đỏ 1.25s rồi bắn tia tốc độ cao!
                if (this.sniperAimTimer > 0) {
                    this.sniperAimTimer -= dt;
                    desiredVx = 0; desiredVy = 0;
                    // Cập nhật khóa hướng trong 60% đầu, 40% cuối chốt hướng để người chơi lách né được!
                    if (this.sniperAimTimer > (this.def.aimDuration || 1.25) * 0.40) {
                        this.sniperTargetX = player.x;
                        this.sniperTargetY = player.y;
                    }
                    if (this.sniperAimTimer <= 0) {
                        const sdx = this.sniperTargetX - this.x;
                        const sdy = this.sniperTargetY - this.y;
                        const sd = Math.hypot(sdx, sdy) || 1;
                        engine.spawnEnemyProjectile(this.x, this.y, (sdx / sd) * 520, (sdy / sd) * 520, this.damage * 1.25, '#FF4D79', 7, 'Xạ Thủ Nhật Thực (Sniper)');
                    }
                } else {
                    const pref = this.def.preferredDist || 350;
                    if (dist < pref * 0.8) { desiredVx = -dirX * this.speed * 0.7; desiredVy = -dirY * this.speed * 0.7; }
                    else if (dist <= pref * 1.2) { desiredVx *= 0.25; desiredVy *= 0.25; }
                    this.actionTimer -= dt;
                    if (this.actionTimer <= 0 && dist < 560) {
                        this.actionTimer = this.def.fireCooldown || 3.6;
                        this.sniperAimTimer = this.def.aimDuration || 1.25;
                        this.sniperTargetX = player.x;
                        this.sniperTargetY = player.y;
                    }
                }
            } else if (this.behavior === 'charger') {
                if (this.chargeWindupTimer > 0) {
                    this.chargeWindupTimer -= dt;
                    desiredVx = 0; desiredVy = 0;
                    if (this.chargeWindupTimer <= 0) {
                        this.lungeTimer = 0.55;
                        engine.particles.spawnAfterimage(this.x, this.y, '#FF9F2E', this.radius, 'enemy');
                    }
                } else {
                    this.actionTimer -= dt;
                    if (this.actionTimer <= 0 && dist < 390 && dist > 85) {
                        this.actionTimer = this.def.chargeCooldown || 4.0;
                        this.chargeWindupTimer = this.def.windupDuration || 0.75;
                        this.lungeDirX = dirX; this.lungeDirY = dirY;
                    }
                }
            } else if (this.behavior === 'spitter') {
                const pref = this.def.preferredDist || 255;
                if (dist < pref * 0.85) { desiredVx = -dirX * this.speed * 0.7 * speedMult; desiredVy = -dirY * this.speed * 0.7 * speedMult; }
                else if (dist <= pref * 1.15) { desiredVx *= 0.25; desiredVy *= 0.25; }
                this.actionTimer -= dt;
                if (this.actionTimer <= 0 && dist < 480) {
                    this.actionTimer = this.def.fireCooldown || 2.5;
                    engine.spawnEnemyProjectile(this.x, this.y, dirX * 270, dirY * 270, this.damage * 0.95, '#70DD78', 6, 'Ác Linh Phun Độc');
                }
            } else if (this.behavior === 'exploder') {
                if (this.explodeFuse > 0) {
                    this.explodeFuse -= dt; desiredVx *= 0.25; desiredVy *= 0.25;
                    if (this.explodeFuse <= 0) { this._detonateExploder(player, engine); return; }
                } else if (dist < 66) { this.explodeFuse = 0.55; }
            } else if (this.behavior === 'priest') {
                if (dist < 210) { desiredVx = -dirX * this.speed * 0.6; desiredVy = -dirY * this.speed * 0.6; }
                this.actionTimer -= dt;
                if (this.actionTimer <= 0) {
                    this.actionTimer = this.def.healCooldown || 3.4;
                    const allies = engine.grid.queryRadius(this.x, this.y, this.def.healRadius || 155, []);
                    engine.particles.spawnShockwave(this.x, this.y, this.def.healRadius || 155, '#70DD78', 0.35, 3);
                    for (let i = 0; i < allies.length; i++) {
                        if (!allies[i].dead && !allies[i].isBoss && allies[i].hp < allies[i].maxHp) {
                            allies[i].hp = Math.min(allies[i].maxHp, allies[i].hp + allies[i].maxHp * 0.14);
                        }
                    }
                }
            } else if (this.behavior === 'summoner') {
                if (dist < 240) { desiredVx = -dirX * this.speed * 0.6; desiredVy = -dirY * this.speed * 0.6; }
                this.actionTimer -= dt;
                if (this.actionTimer <= 0 && dist < 520) {
                    this.actionTimer = this.def.summonCooldown || 5.5;
                    for (let k = 0; k < 2; k++) {
                        engine.spawnManager.spawnSpecificEnemy('hollow', this.x + (k === 0 ? 28 : -28), this.y + 18, false, engine, true);
                    }
                    engine.particles.spawnShockwave(this.x, this.y, 70, '#A18CFF', 0.3, 3);
                }
            } else if (this.behavior === 'controller') {
                if (dist < 240) { desiredVx = -dirX * this.speed * 0.5; desiredVy = -dirY * this.speed * 0.5; }
                this.actionTimer -= dt;
                if (this.actionTimer <= 0 && dist < 480) {
                    this.actionTimer = this.def.castCooldown || 4.6;
                    engine.spawnEnemyHazard({
                        kind: 'delayed_ring', x: player.x + player.vx * 0.35, y: player.y + player.vy * 0.35,
                        radius: 86, timer: 1.0, maxTimer: 1.0, damage: this.damage * 1.15,
                        color: '#B875FF', applySlow: true, sourceName: 'Pháp Sư Khống Chế'
                    });
                }
            } else if (this.behavior === 'phantom') {
                if (this.stealthTimer > 0) {
                    this.stealthTimer -= dt; this.untargetable = this.stealthTimer > 0;
                    desiredVx *= 1.45; desiredVy *= 1.45;
                } else {
                    this.actionTimer -= dt;
                    if (this.actionTimer <= 0 && dist < 440 && dist > 90) {
                        this.actionTimer = this.def.blinkCooldown || 4.4;
                        this.stealthTimer = 0.65; this.untargetable = true;
                        const ang = Math.atan2(this.y - player.y, this.x - player.x) + (Math.random() - 0.5) * 1.4;
                        this.x = player.x + Math.cos(ang) * 118; this.y = player.y + Math.sin(ang) * 118;
                        engine.particles.spawnBurst(this.x, this.y, '#B875FF', 8, 30, 90, 2, 4, 0.2, 0.4);
                    }
                }
            } else if (this.behavior === 'shield_bearer') {
                this.actionTimer -= dt;
                if (this.actionTimer <= 0) {
                    this.actionTimer = 0.45;
                    const allies = engine.grid.queryRadius(this.x, this.y, this.def.auraRadius || 125, []);
                    for (let i = 0; i < allies.length; i++) {
                        if (allies[i].id !== this.id) { allies[i].shieldAuraReduction = 0.30; allies[i]._shieldAuraTimer = 0.6; }
                    }
                }
            } else if (this.behavior === 'hunter') {
                this.actionTimer -= dt;
                if (this.actionTimer <= 0 && dist < 380 && dist > 80) {
                    this.actionTimer = this.def.lungeCooldown || 3.3;
                    const pdx = (player.x + player.vx * 0.45) - this.x;
                    const pdy = (player.y + player.vy * 0.45) - this.y;
                    const pd = Math.hypot(pdx, pdy) || 1;
                    this.lungeDirX = pdx / pd; this.lungeDirY = pdy / pd;
                    this.lungeTimer = 0.42;
                }
            }

            if (this._shieldAuraTimer > 0) { this._shieldAuraTimer -= dt; if (this._shieldAuraTimer <= 0) this.shieldAuraReduction = 0; }

            // Lực tách nhẹ
            let sepX = 0, sepY = 0;
            const neighbors = engine.grid.queryRadius(this.x, this.y, this.radius * 2.1, engine._sepScratch, 6);
            this._nearAlliesCount = neighbors.length;
            const maxChecks = Math.min(neighbors.length, 6);
            for (let i = 0; i < maxChecks; i++) {
                const other = neighbors[i];
                if (other.id === this.id) continue;
                const ox = this.x - other.x, oy = this.y - other.y;
                const d2 = ox * ox + oy * oy;
                const minDist = this.radius + other.radius;
                if (d2 > 0.01 && d2 < minDist * minDist) {
                    const d = Math.sqrt(d2);
                    const push = (minDist - d) / minDist;
                    sepX += (ox / d) * push * 95; sepY += (oy / d) * push * 95;
                }
            }

            if (this.traits.has('shield_network') && this._nearAlliesCount >= 3 && this.shield < this.maxHp * 0.25) {
                this.shield = Math.min(this.maxHp * 0.25, this.shield + this.maxHp * 0.08 * dt);
            }

            // Cú lao giữ nguyên độ gắt; di chuyển thường được làm mượt
            const turn = this.lungeTimer > 0 ? 1 : 1 - Math.exp(-Eclipse.GAME_CONFIG.MOVEMENT.enemyAccel * dt);
            this.vx += (desiredVx + sepX - this.vx) * turn;
            this.vy += (desiredVy + sepY - this.vy) * turn;
            this.x += this.vx * dt;
            this.y += this.vy * dt;

            const hitDist = this.radius + player.radius;
            const pdx = player.x - this.x, pdy = player.y - this.y;
            if (pdx * pdx + pdy * pdy <= hitDist * hitDist) {
                const effDmg = this.getEffectiveContactDamage();
                const hitLanded = player.takeDamage(effDmg, true, this.isElite ? 'Elite ' + this.name : this.viName, this, engine);
                if (hitLanded) {
                    if (this.traits.has('vampiric')) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.15);
                    if (this.traits.has('corrupted_blood')) { player.bleedTimer = 3.0; player.bleedDps = Math.max(player.bleedDps, effDmg * 0.35); }
                }
            }
        }

        getEffectiveContactDamage() {
            let dmg = this.damage;
            if (this.traits.has('berserk')) dmg *= (1 + Math.max(0, 1 - this.hp / this.maxHp) * 0.45);
            if (this.traits.has('pack_hunter') && this._nearAlliesCount >= 4) dmg *= 1.18;
            if (this.soulEaterStacks > 0) dmg *= (1 + Math.min(0.40, this.soulEaterStacks * 0.05));
            return dmg;
        }

        _detonateExploder(player, engine) {
            this.dead = true;
            this.detonated = true;
            const r = this.def.explodeRadius || 76;
            engine.audio.playExplosion();
            engine.particles.spawnShockwave(this.x, this.y, r, '#FF623D', 0.3, 5);
            engine.particles.spawnBurst(this.x, this.y, '#FF623D', 14, 70, 200, 3, 6, 0.2, 0.45);
            if (Math.hypot(player.x - this.x, player.y - this.y) <= r + player.radius) {
                player.takeDamage(this.damage * 1.4, false, 'Bóng Ma Tự Bạo (Exploder)', this, engine);
            }
        }
    }

    Eclipse.Enemy = Enemy;
})(typeof window !== 'undefined' ? window : global);
