/**
 * ============================================================================
 * ArenaEffectSystem — 6 Hiệu Ứng Đấu Trường × 5 Độ Hiếm (Common -> Legendary)
 * ============================================================================
 * - Roll theo Luck & bảng xác suất Rarity hiện tại.
 * - Mỗi cấp độ hiếm thay đổi RÕ RỆT sức mạnh lẫn cơ chế chiến đấu & VFX
 *   (ví dụ Divine Thunder: 1 cột 100%D -> +25% rad 145%D -> chain 3 200%D
 *    -> 2 cột + điện trường làm chậm 285%D -> 3 cột Tam Giác Điện Trường 400%D!).
 * - Khống chế trần sát thương tối đa mỗi mục tiêu theo từng đợt kích hoạt.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class ArenaEffectSystem {
        constructor() {
            this.reset();
        }

        reset() {
            this.activeEffect = null;      // { def, rarity, tierData, remaining, cooldownTimer }
            this.nextRollSec = Eclipse.GAME_CONFIG.ARENA_EFFECT.FIRST_SEC;
            this.activeZones = [];         // Vùng điện trường / tam giác sét / vùng dung nham của Arena Effect
            this.tempBuffs = { speedBonus: 0, asBonus: 0, cdrBonus: 0, moreDmgTimer: 0, moreDmgMult: 1.0 };
        }

        /**
         * Roll một Arena Effect ngẫu nhiên (hỗ trợ ép ID & Rarity cho Debug/Test).
         */
        rollArenaEffect(level, luck, engine, forcedId, forcedRarityRank) {
            const def = (forcedId && Eclipse.ARENA_EFFECT_MAP[forcedId])
                ? Eclipse.ARENA_EFFECT_MAP[forcedId]
                : Eclipse.ARENA_EFFECTS[Math.floor(Math.random() * Eclipse.ARENA_EFFECTS.length)];

            const rarity = Eclipse.CardRollSystem.rollRarity(level, luck, {
                forceRarityRank: forcedRarityRank
            });
            const tierData = def.tiers[rarity.id] || def.tiers.common;

            this.activeEffect = {
                id: def.id,
                def: def,
                rarity: rarity,
                tierData: tierData,
                remaining: def.duration || 75,
                maxDuration: def.duration || 75,
                cooldownTimer: 1.2
            };
            this._applyPassiveBonuses();

            if (engine) {
                if (rarity.id === 'legendary') engine.audio.playLegendary();
                else engine.audio.playSynergy();
                if (engine.player) engine.player.recalculateStats();
                engine.notify({
                    title: `ARENA EFFECT [${rarity.en}]: ${def.name}`,
                    desc: tierData.desc,
                    priority: rarity.rank >= 3 ? 'HIGH' : 'MEDIUM',
                    color: rarity.color,
                    icon: '⚡'
                });
            }
            return this.activeEffect;
        }

        _applyPassiveBonuses() {
            this.tempBuffs.speedBonus = 0;
            this.tempBuffs.asBonus = 0;
            this.tempBuffs.cdrBonus = 0;
            if (this.activeEffect && this.activeEffect.id === 'astral_haste') {
                const td = this.activeEffect.tierData;
                this.tempBuffs.speedBonus = td.speedBonus || 0;
                this.tempBuffs.asBonus = td.asBonus || 0;
                this.tempBuffs.cdrBonus = td.cdrBonus || 0;
            }
        }

        update(dt, survivalSec, player, engine) {
            if (this.tempBuffs.moreDmgTimer > 0) {
                this.tempBuffs.moreDmgTimer -= dt;
                if (this.tempBuffs.moreDmgTimer <= 0) {
                    this.tempBuffs.moreDmgMult = 1.0;
                    player.recalculateStats();
                }
            }

            // Tự động Roll Arena Effect theo lịch trình
            if (survivalSec >= this.nextRollSec) {
                this.nextRollSec = survivalSec + Eclipse.GAME_CONFIG.ARENA_EFFECT.ROLL_INTERVAL_SEC;
                this.rollArenaEffect(engine.expSystem.level, player.stats.luck, engine);
            }

            // Cập nhật các vùng đang tồn tại của Arena Effect (Epic Electric Field, Legendary Triangle...)
            for (let i = this.activeZones.length - 1; i >= 0; i--) {
                const z = this.activeZones[i];
                z.life -= dt;
                z.tickTimer -= dt;
                if (z.kind === 'electric_link' && z.tickTimer <= 0) {
                    z.tickTimer = 0.35;
                    const midX = (z.x1 + z.x2) * 0.5;
                    const midY = (z.y1 + z.y2) * 0.5;
                    const near = engine.grid.queryRadius(midX, midY, Math.hypot(z.x2 - z.x1, z.y2 - z.y1) * 0.6 + 35, []);
                    for (let k = 0; k < near.length; k++) {
                        const d = engine.weaponSystem._pointToSegmentDist(near[k].x, near[k].y, z.x1, z.y1, z.x2, z.y2);
                        if (d <= 28) {
                            if (near[k].statuses) {
                                near[k].statuses.freeze.slowTime = Math.max(near[k].statuses.freeze.slowTime, 0.5);
                                near[k].statuses.freeze.slowFactor = Math.max(near[k].statuses.freeze.slowFactor, 0.40);
                            }
                            this._dealCappedArenaHit(near[k], z.tickDmg, z.maxPerTarget, z.hitTotals, 'lightning', engine);
                        }
                    }
                } else if (z.kind === 'thunder_triangle') {
                    // Điện trường dồn về tâm trong 1.2s rồi kích nổ siêu sét!
                    if (z.tickTimer <= 0) {
                        z.tickTimer = 0.25;
                        const near = engine.grid.queryRadius(z.cx, z.cy, z.radius, []);
                        for (let k = 0; k < near.length; k++) {
                            if (!near[k].isBoss) {
                                const dx = z.cx - near[k].x; const dy = z.cy - near[k].y;
                                const d = Math.hypot(dx, dy) || 1;
                                near[k].x += (dx / d) * 18; near[k].y += (dy / d) * 18;
                            }
                            this._dealCappedArenaHit(near[k], z.tickDmg, z.maxPerTarget, z.hitTotals, 'lightning', engine);
                        }
                    }
                    if (z.life <= 0) {
                        engine.audio.playExplosion();
                        engine.addScreenShake(7, 0.22);
                        engine.particles.spawnShockwave(z.cx, z.cy, z.radius * 1.15, '#FF9F2E', 0.45, 9);
                        engine.particles.spawnSkyStrike(z.cx, z.cy, '#FFE066', 44, 520, 0.4);
                        const near = engine.grid.queryRadius(z.cx, z.cy, z.radius * 1.15, []);
                        for (let k = 0; k < near.length; k++) {
                            this._dealCappedArenaHit(near[k], z.finisherDmg, z.maxPerTarget, z.hitTotals, 'lightning', engine);
                        }
                    }
                }
                if (z.life <= 0) this.activeZones.splice(i, 1);
            }

            if (!this.activeEffect) return;
            this.activeEffect.remaining -= dt;
            if (this.activeEffect.remaining <= 0) {
                this.activeEffect = null;
                this._applyPassiveBonuses();
                player.recalculateStats();
                return;
            }

            this.activeEffect.cooldownTimer -= dt;
            if (this.activeEffect.cooldownTimer <= 0) {
                this.activeEffect.cooldownTimer = this.activeEffect.def.cooldown;
                this._triggerEffect(player, engine);
            }
        }

        /**
         * Đảm bảo tổng sát thương mỗi mục tiêu trong 1 đợt Arena Effect không vượt trần (maxPerTarget).
         */
        _dealCappedArenaHit(enemy, rawDmg, maxPerTarget, hitTotals, dmgType, engine) {
            if (!enemy || enemy.dead) return;
            const prev = hitTotals.get(enemy.id) || 0;
            const avail = Math.max(0, maxPerTarget - prev);
            if (avail <= 0.5) return;
            const applied = Math.min(rawDmg, avail);
            hitTotals.set(enemy.id, prev + applied);
            engine.dealPlayerHit(enemy, {
                weaponId: 'arena_effect',
                weaponDamage: applied,
                skillMultiplier: 1.0,
                damageType: dmgType
            });
        }

        _triggerEffect(player, engine) {
            const ae = this.activeEffect;
            if (!ae) return;
            const rank = ae.rarity.rank; // 0 Common .. 4 Legendary
            const td = ae.tierData;
            // Đơn vị sát thương tham chiếu D scale theo level + thời gian
            const D = (42 + engine.expSystem.level * 6.5) * (1 + player.stats.increasedDamage * 0.25);
            const maxCap = D * (td.dmgPct || 1.0);
            const hitTotals = new Map();
            const opacity = (engine.settings && engine.settings.arenaEffectOpacity != null) ? engine.settings.arenaEffectOpacity : 0.75;
            if (opacity <= 0.01) return;

            if (ae.id === 'divine_thunder') {
                const cluster = engine.grid.findDensestCluster(player.x, player.y, 500, 125);
                if (!cluster) return;
                const r = 92 * (td.radiusMult || 1.0);
                engine.audio.playAttack('lightning');

                if (rank === 4) {
                    // LEGENDARY: 3 cột sét lập Tam Giác Điện Trường -> dồn về tâm -> siêu nổ (tổng <= 400% D)
                    const pts = [];
                    for (let k = 0; k < 3; k++) {
                        const a = (k * Math.PI * 2) / 3 + Math.random() * 0.5;
                        const px = cluster.x + Math.cos(a) * 115;
                        const py = cluster.y + Math.sin(a) * 115;
                        pts.push({ x: px, y: py });
                        engine.particles.spawnSkyStrike(px, py, '#FF9F2E', 30, 480, 0.35);
                        engine.particles.spawnShockwave(px, py, r * 0.85, '#5FA8FF', 0.35, 5);
                        const hits = engine.grid.queryRadius(px, py, r * 0.85, []);
                        for (let h = 0; h < hits.length; h++) {
                            this._dealCappedArenaHit(hits[h], D * 1.4, maxCap, hitTotals, 'lightning', engine);
                        }
                    }
                    this.activeZones.push({
                        kind: 'thunder_triangle', pts, cx: cluster.x, cy: cluster.y, radius: 145,
                        life: 1.2, maxLife: 1.2, tickTimer: 0.2,
                        tickDmg: D * 0.55, finisherDmg: D * 2.1, maxPerTarget: maxCap, hitTotals
                    });
                } else if (rank === 3) {
                    // EPIC: 2 cột sét liên kết bằng điện trường làm chậm 2s (tổng <= 285% D)
                    const p1 = { x: cluster.x - 75, y: cluster.y };
                    const p2 = { x: cluster.x + 75, y: cluster.y };
                    [p1, p2].forEach((pt) => {
                        engine.particles.spawnSkyStrike(pt.x, pt.y, '#B875FF', 28, 440, 0.32);
                        engine.particles.spawnShockwave(pt.x, pt.y, r, '#5FA8FF', 0.32, 5);
                        const hits = engine.grid.queryRadius(pt.x, pt.y, r, []);
                        for (let h = 0; h < hits.length; h++) {
                            this._dealCappedArenaHit(hits[h], D * 1.45, maxCap, hitTotals, 'lightning', engine);
                        }
                    });
                    this.activeZones.push({
                        kind: 'electric_link', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
                        life: 2.0, tickTimer: 0.25, tickDmg: D * 0.45, maxPerTarget: maxCap, hitTotals
                    });
                } else {
                    // COMMON / UNCOMMON / RARE
                    engine.particles.spawnSkyStrike(cluster.x, cluster.y, ae.rarity.color, 26, 420, 0.3);
                    engine.particles.spawnShockwave(cluster.x, cluster.y, r, ae.rarity.color, 0.32, 4 + rank);
                    const hits = engine.grid.queryRadius(cluster.x, cluster.y, r, []);
                    for (let h = 0; h < hits.length; h++) {
                        this._dealCappedArenaHit(hits[h], maxCap, maxCap, hitTotals, 'lightning', engine);
                    }
                    if (rank >= 1) {
                        engine.particles.spawnBurst(cluster.x, cluster.y, '#5FA8FF', 10, 60, 180, 2, 4, 0.2, 0.4);
                    }
                    if (rank >= 2 && hits.length > 0) {
                        // RARE: sét lan Lightning Arc sang thêm 3 mục tiêu gần nhất
                        const used = new Set([hits[0].id]);
                        let prev = hits[0];
                        for (let c = 0; c < 3; c++) {
                            const nxt = engine.grid.findNearest(prev.x, prev.y, 240, used);
                            if (!nxt) break;
                            used.add(nxt.id);
                            engine.particles.spawnLightning(prev.x, prev.y, nxt.x, nxt.y, '#4D9BFF', 3, 0.24);
                            this._dealCappedArenaHit(nxt, maxCap * 0.8, maxCap, hitTotals, 'lightning', engine);
                            prev = nxt;
                        }
                    }
                }
            } else if (ae.id === 'solar_flare') {
                const count = rank >= 4 ? 4 : (rank >= 3 ? 2 : 1);
                const r = 95 * (td.radiusMult || 1.0);
                for (let k = 0; k < count; k++) {
                    const cluster = k === 0 ? engine.grid.findDensestCluster(player.x, player.y, 480, 120) : null;
                    const ang = (k * Math.PI * 2) / count;
                    const tx = cluster ? cluster.x : player.x + Math.cos(ang) * 190;
                    const ty = cluster ? cluster.y : player.y + Math.sin(ang) * 190;
                    engine.weaponSystem.cast({sky:'meteor',x:tx,y:ty,radius:r,color:'#ffbc54',arena:true},.68+.13*k,()=>{
                    engine.audio.playExplosion();
                    engine.particles.impact(tx,ty,r,'fire','#ff7b2b');
                    engine.particles.spawnShockwave(tx, ty, r, '#FF623D', 0.38, 5 + rank);
                    const hits = engine.grid.queryRadius(tx, ty, r, []);
                    for (let h = 0; h < hits.length; h++) {
                        this._dealCappedArenaHit(hits[h], maxCap, maxCap, hitTotals, 'fire', engine);
                        if (rank >= 2 && !hits[h].isBoss) {
                            const dx = hits[h].x - tx; const dy = hits[h].y - ty;
                            const d = Math.hypot(dx, dy) || 1;
                            hits[h].x += (dx / d) * 28; hits[h].y += (dy / d) * 28;
                        }
                    }
                    if (rank >= 1) {
                        engine.weaponSystem.zones.push({
                            kind: 'burning', x: tx, y: ty, radius: r * 0.85,
                            life: 3.0, maxLife: 3.0, tickTimer: 0.4,
                            weaponId: 'arena_effect', weaponDamage: D * 0.25
                        });
                    }
                    });
                }
            } else if (ae.id === 'glacial_sanctuary') {
                const r = 190 * (td.radiusMult || 1.0);
                engine.audio.playAttack('cold');
                engine.particles.impact(player.x,player.y,r,'ice','#74deff');
                engine.particles.spawnShockwave(player.x, player.y, r, '#72EDFF', 0.42, 5 + rank);
                const hits = engine.grid.queryRadius(player.x, player.y, r, []);
                for (let h = 0; h < hits.length; h++) {
                    this._dealCappedArenaHit(hits[h], maxCap, maxCap, hitTotals, 'cold', engine);
                    engine.statusSystem.applyStatus(hits[h], 'freeze', { buildup: 35 + rank * 25, freezeDuration: 2.0 });
                }
                if (rank >= 1) player.addShield(rank >= 4 ? player.stats.maxHp * 0.35 : 15 * rank);
            } else if (ae.id === 'sanguine_altar') {
                const r = 240 + rank * 35;
                engine.particles.impact(player.x,player.y,r,'blood','#ff4574');
                engine.particles.spawnShockwave(player.x, player.y, r, '#DC3657', 0.4, 5 + rank);
                const hits = engine.grid.queryRadius(player.x, player.y, r, []);
                const lim = Math.min(hits.length, 6 + rank * 5);
                for (let h = 0; h < lim; h++) {
                    this._dealCappedArenaHit(hits[h], maxCap, maxCap, hitTotals, 'physical', engine);
                    if (rank >= 2) engine.statusSystem.applyStatus(hits[h], 'bleeding', { dps: D * 0.35, duration: 4.0 });
                }
                const over = player.healWithOverflow(player.stats.maxHp * (td.healPct || 0.04));
                if (rank >= 1 && over > 0) player.addShield(over);
                if (rank >= 4) {
                    this.tempBuffs.moreDmgMult = 1.25;
                    this.tempBuffs.moreDmgTimer = 4.0;
                    player.recalculateStats();
                }
            } else if (ae.id === 'void_rift') {
                const count = rank >= 4 ? 3 : (rank >= 3 ? 2 : 1);
                const r = 115 * (td.radiusMult || 1.0);
                for (let k = 0; k < count; k++) {
                    const ang = (k * Math.PI * 2) / count + Math.random();
                    const tx = player.x + Math.cos(ang) * 180;
                    const ty = player.y + Math.sin(ang) * 180;
                    engine.weaponSystem.zones.push({
                        kind: 'black_hole', x: tx, y: ty, radius: r,
                        life: 2.2, maxLife: 2.2, pullForce: 180 + rank * 35,
                        tickTimer: 0.35, weaponId: 'arena_effect', weaponDamage: maxCap * 0.35,
                        damageType: 'void', color: '#B875FF', applyCurse: rank >= 1, explodeOnEnd: rank >= 2
                    });
                }
            } else if (ae.id === 'astral_haste') {
                engine.particles.impact(player.x,player.y,170,'star','#ffee99');
                if (rank >= 2) player.dashCooldownTimer *= 0.7;
                if (rank >= 3) {
                    engine.particles.spawnShockwave(player.x, player.y, 210, '#E8BC66', 0.35, 5);
                    engine.enemyProjectiles = engine.enemyProjectiles.filter((ep) => Math.hypot(ep.x - player.x, ep.y - player.y) > 210);
                }
                if (rank >= 4) {
                    player.addUltimateCharge(15, true);
                    engine.particles.spawnBurst(player.x, player.y, '#FFE066', 18, 90, 260, 3, 6, 0.25, 0.5);
                }
            }
        }

        render(ctx, opacityScale) {
            const alpha = opacityScale != null ? opacityScale : 0.75;
            if (alpha <= 0.01) return;
            for (let i = 0; i < this.activeZones.length; i++) {
                const z = this.activeZones[i];
                ctx.save();
                ctx.globalAlpha = alpha;
                if (z.kind === 'electric_link') {
                    ctx.strokeStyle = '#5FA8FF'; ctx.lineWidth = 6;
                    ctx.beginPath(); ctx.moveTo(z.x1, z.y1); ctx.lineTo(z.x2, z.y2); ctx.stroke();
                    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
                } else if (z.kind === 'thunder_triangle') {
                    const prog = 1 - Math.max(0, z.life / z.maxLife);
                    ctx.strokeStyle = '#FF9F2E'; ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.moveTo(z.pts[0].x, z.pts[0].y);
                    ctx.lineTo(z.pts[1].x, z.pts[1].y);
                    ctx.lineTo(z.pts[2].x, z.pts[2].y);
                    ctx.closePath();
                    ctx.stroke();
                    ctx.fillStyle = `rgba(255, 159, 46, ${0.14 + prog * 0.22})`;
                    ctx.fill();
                    // Vòng tụ năng lượng thu vào tâm
                    ctx.strokeStyle = '#FFE066'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(z.cx, z.cy, z.radius * (1 - prog * 0.75), 0, Math.PI * 2); ctx.stroke();
                }
                ctx.restore();
            }
        }

        exportState() {
            if (!this.activeEffect) return { nextRollSec: this.nextRollSec, active: null };
            return {
                nextRollSec: this.nextRollSec,
                active: {
                    id: this.activeEffect.id,
                    rarityRank: this.activeEffect.rarity.rank,
                    remaining: this.activeEffect.remaining,
                    cooldownTimer: this.activeEffect.cooldownTimer
                }
            };
        }

        importState(s) {
            this.reset();
            if (!s) return;
            this.nextRollSec = s.nextRollSec != null ? s.nextRollSec : Eclipse.GAME_CONFIG.ARENA_EFFECT.FIRST_SEC;
            if (s.active && Eclipse.ARENA_EFFECT_MAP[s.active.id]) {
                const def = Eclipse.ARENA_EFFECT_MAP[s.active.id];
                const rarity = Eclipse.RARITIES[s.active.rarityRank] || Eclipse.RARITIES[0];
                this.activeEffect = {
                    id: def.id,
                    def: def,
                    rarity: rarity,
                    tierData: def.tiers[rarity.id] || def.tiers.common,
                    remaining: s.active.remaining || def.duration,
                    maxDuration: def.duration,
                    cooldownTimer: s.active.cooldownTimer || 2.0
                };
                this._applyPassiveBonuses();
            }
        }
    }

    Eclipse.ArenaEffectSystem = ArenaEffectSystem;
})(typeof window !== 'undefined' ? window : global);
