/**
 * ============================================================================
 * Boss v3.0 — Multi-Boss theo cấp nhân vật, Lệch Nhịp Đòn & Entrance VFX
 * ============================================================================
 * - Mỗi Boss có hiệu ứng triệu hồi đặc trưng (portal, circle, fissure, pillar, shadow_gather)
 *   trong 1.1 giây cảnh báo trước khi giao chiến.
 * - Khi có nhiều Boss cùng tồn tại: dùng `engine.bossGlobalSkillCd` để các Boss
 *   tung kỹ năng lệch nhịp nhau, KHÔNG BAO GIỜ khóa kín toàn bộ hướng né!
 * - Kiểm soát lượng EXP rơi từ Boss (`bossExpCapRatio`) để việc tăng tần suất Boss
 *   không làm tăng level mất kiểm soát.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    let NEXT_BOSS_ID = 900000;

    class Boss {
        constructor(bossIndex, cycle, x, y, timeMinutes, mutationSystem, tierMods, spawnLevel = 1) {
            const def = Eclipse.BOSSES[bossIndex % Eclipse.BOSSES.length];
            this.id = NEXT_BOSS_ID++;
            this.bossId = def.id;
            this.def = def;
            this.name = def.name;
            this.subtitle = def.subtitle;
            this.viTitle = def.viTitle;
            this.color = def.color;
            this.cycle = cycle || 1;
            this.spawnTier = tierMods ? tierMods.tier : 1;

            this.x = x; this.y = y; this.vx = 0; this.vy = 0;
            this.radius = def.radius;
            this.isBoss = true;
            this.isElite = false;
            this.dead = false;
            this.hitFlash = 0;
            this.entranceTimer = 1.1; // 1.1s hiệu ứng cổng triệu hồi trước khi lao vào!

            const sc = Eclipse.GAME_CONFIG.ENEMY_SCALING;
            const tm = tierMods || { hpMult: 1, dmgMult: 1, speedMult: 1, armourBonus: 0 };
            const timeMult = (1 + timeMinutes * 0.34) * Math.pow(1.055, timeMinutes);
            this.spawnLevel = spawnLevel;
            const levelPower = Math.max(0, spawnLevel - 1);
            const cycleMult = (1 + (sc.bossCycleMult-1) * (this.cycle-1)) * (1 + levelPower * 0.012);

            this.maxHp = Math.round(def.baseHp * timeMult * cycleMult * (0.75 + 0.25 * tm.hpMult));
            this.hp = this.maxHp;
            this.shield = 0;
            this.damage = def.baseDamage * (1 + timeMinutes * 0.14) * (1 + (this.cycle - 1) * 0.16) * (1 + levelPower * 0.005);
            this.speed = def.speed * Math.min(1.4, tm.speedMult) * (1 + (this.cycle - 1) * 0.06);
            this.armour = Math.round(def.armour + timeMinutes * 2.5 + tm.armourBonus * 0.6 + (this.cycle - 1) * 10);
            // Kiểm soát EXP Boss để không gây snowball level quá nhanh
            this.expValue = Math.round(145 * (1 + timeMinutes * 0.22));

            this.phase = 1;
            this.skillTimer = 2.0 + Math.random() * 0.8;
            this.skillStep = 0;
            this.beamState = null;
            this.statuses = null;
            this.traits = new Set();
            this.corrosionStacks = 0; this.corrosionTimer = 0;
            this.stratumTimer = 0; this.stratumShred = 0;
            this.coldBloodStacks = 0;
            this.magicBarrierType = null;
            this.adaptiveResistType = null;
            this.adaptiveResistAmount = 0;

            Eclipse.EnemyTierSystem.applyBonuses(this, tm.bonuses);
            if (this.cycle >= 2 && mutationSystem) mutationSystem.assignTraitsToEnemy(this, 2);
        }

        // Keep each live boss independent of the current wave's level and tier.
        static get savedFields() {
            return ['bossId','x','y','cycle','spawnTier','spawnLevel','entranceTimer','phase',
                'hp','maxHp','shield','damage','armour','speed','expValue','_preEdict',
                'skillStep','skillTimer','beamState','magicBarrierType','statuses',
                'corrosionStacks','corrosionTimer','stratumTimer','stratumShred','coldBloodStacks'];
        }

        exportState() {
            const s = { traits: Array.from(this.traits) };
            for (const k of Boss.savedFields) s[k] = this[k];
            return JSON.parse(JSON.stringify(s));
        }

        static restore(s, tm) {
            const i = Eclipse.BOSSES.findIndex(b => b.id === s.bossId);
            if (i < 0 || !(s.hp > 0)) return null;
            const b = new Boss(i, s.cycle, s.x, s.y, 0, null, tm, s.spawnLevel);
            for (const k of Boss.savedFields) if (k in s) b[k] = s[k];
            b.traits = new Set(s.traits || []);
            return b;
        }

        getPhase() {
            const pct = this.hp / this.maxHp;
            if (pct > 0.70) return 1;
            if (pct > 0.30) return 2;
            return 3;
        }

        update(dt, player, engine) {
            if (this.dead) return;
            if (this.hitFlash > 0) this.hitFlash -= dt;
            if (this.corrosionTimer > 0) { this.corrosionTimer -= dt; if (this.corrosionTimer <= 0) this.corrosionStacks = 0; }
            if (this.stratumTimer > 0) { this.stratumTimer -= dt; if (this.stratumTimer <= 0) this.stratumShred = 0; }

            // Giai đoạn triệu hồi (Entrance Telegraph)
            if (this.entranceTimer > 0) {
                this.entranceTimer -= dt;
                return;
            }

            engine.statusSystem.updateEnemy(this, dt, engine);
            if (this.dead) return;

            const newPhase = this.getPhase();
            if (newPhase > this.phase) {
                this.phase = newPhase;
                engine.addScreenShake(7, 0.25);
                engine.particles.spawnShockwave(this.x, this.y, 260, this.color, 0.5, 9);
                engine.notify({
                    title: `${this.name} — PHASE ${this.phase}`,
                    desc: this.phase === 3 ? 'Cơn thịnh nộ cuối cùng! Quan sát đường cảnh báo!' : 'Boss chuyển giai đoạn mới!',
                    priority: 'HIGH', color: this.color, icon: '☠'
                });
                this.skillTimer = 0.9;
            }

            if (this.beamState) this._updateRotatingBeam(dt, player, engine);

            const slowMult = (this.statuses && this.statuses.freeze.slowTime > 0) ? (1 - this.statuses.freeze.slowFactor) : 1.0;
            const dx = player.x - this.x;
            const dy = player.y - this.y;
            const dist = Math.hypot(dx, dy) || 1;
            const moveMult = this.beamState ? 0.3 : 1.0;
            const spd = this.speed * Math.sqrt(engine.tierSystem.pursuit) * slowMult * (1 + (this.phase - 1) * 0.14) * moveMult;
            if (dist > 65) {
                this.vx = (dx / dist) * spd;
                this.vy = (dy / dist) * spd;
                this.x += this.vx * dt;
                this.y += this.vy * dt;
            }

            if (dist <= this.radius + player.radius) {
                player.takeDamage(this.damage * 1.1, true, `${this.name} (${this.subtitle})`, this, engine);
            }

            // Kỹ năng lệch nhịp giữa nhiều Boss (tránh chồng chéo AoE khóa kín lối chạy)
            this.skillTimer -= dt;
            if (this.skillTimer <= 0 && engine.bossTurn === this && (engine.bossGlobalSkillCd || 0) <= 0) {
                const cdBase = Math.max(1.7, 3.5 - (this.phase - 1) * 0.52 - (this.cycle - 1) * 0.18);
                this.skillTimer = cdBase;
                engine.bossGlobalSkillCd = Math.max(0.34, 0.95 / Math.sqrt(Math.max(1,engine.activeBosses.length / 3)));
                this._castNextSkill(player, engine);
            }
        }

        _castNextSkill(player, engine) {
            const skills = this.def.skills;
            const skill = skills[this.skillStep % skills.length];
            this.skillStep++;
            const intensity = this.phase + (this.cycle - 1) * 0.4;

            switch (skill) {
                case 'meteor_barrage': {
                    const count = Math.min(7, 3 + Math.floor(intensity * 1.3));
                    for (let i = 0; i < count; i++) {
                        const tx = player.x + (i === 0 ? 0 : (Math.random() - 0.5) * 320);
                        const ty = player.y + (i === 0 ? 0 : (Math.random() - 0.5) * 320);
                        engine.spawnEnemyHazard({
                            kind: 'delayed_ring', sky: 'meteor', x: tx, y: ty, radius: 76, timer: 1.05 + i*0.085, maxTimer: 1.05 + i*0.085,
                            damage: this.damage * 1.45, color: '#FF623D', leaveFire: true, sourceName: `${this.name} — Thiên Thạch`
                        });
                    }
                    break;
                }
                case 'fire_ring': {
                    const count = 10 + this.phase * 3;
                    const baseA = Math.random() * Math.PI * 2;
                    for (let i = 0; i < count; i++) {
                        const ang = baseA + (i * Math.PI * 2) / count;
                        engine.spawnEnemyProjectile(this.x, this.y, Math.cos(ang) * 230, Math.sin(ang) * 230, this.damage * 1.15, '#FF623D', 9, `${this.name} — Vòng Lửa`);
                    }
                    engine.particles.spawnShockwave(this.x, this.y, 190, '#FF623D', 0.4, 6);
                    break;
                }
                case 'burning_ground': {
                    for (let i = 0; i < 2 + this.phase; i++) {
                        const ang = Math.random() * Math.PI * 2;
                        const d = 85 + Math.random() * 170;
                        engine.spawnEnemyHazard({
                            kind: 'enemy_fire', x: player.x + Math.cos(ang) * d, y: player.y + Math.sin(ang) * d,
                            radius: 70, timer: 4.5, maxTimer: 4.5, tickTimer: 0.45,
                            damage: this.damage * 0.55, color: '#FF623D', sourceName: `${this.name} — Đất Thiêu Đốt`
                        });
                    }
                    break;
                }
                case 'ice_walls': {
                    const baseA = Math.atan2(player.y - this.y, player.x - this.x);
                    for (let i = -1; i <= 1; i++) {
                        const ang = baseA + i * 0.55;
                        engine.spawnEnemyHazard({
                            kind: 'delayed_ring', x: player.x + Math.cos(ang) * 145, y: player.y + Math.sin(ang) * 145,
                            radius: 62, timer: 0.95, maxTimer: 0.95, damage: this.damage * 1.35, color: '#72EDFF', applySlow: true, sourceName: `${this.name} — Tường Băng`
                        });
                    }
                    break;
                }
                case 'frost_spikes': {
                    const aim = Math.atan2(player.y - this.y, player.x - this.x);
                    const count = 5 + this.phase * 2;
                    for (let i = 0; i < count; i++) {
                        const ang = aim + (i - (count - 1) / 2) * 0.16;
                        engine.spawnEnemyProjectile(this.x, this.y, Math.cos(ang) * 310, Math.sin(ang) * 310, this.damage * 1.1, '#72EDFF', 8, `${this.name} — Gai Băng`);
                    }
                    break;
                }
                case 'chill_pulse': {
                    engine.spawnEnemyHazard({
                        kind: 'delayed_ring', x: this.x, y: this.y, radius: 225, timer: 1.0, maxTimer: 1.0,
                        damage: this.damage * 1.4, color: '#72EDFF', applySlow: true, sourceName: `${this.name} — Sóng Cực Hàn`
                    });
                    break;
                }
                case 'void_singularity': {
                    engine.spawnEnemyHazard({
                        kind: 'enemy_black_hole', x: player.x + (Math.random() - 0.5) * 140, y: player.y + (Math.random() - 0.5) * 140,
                        radius: 150, timer: 2.8, maxTimer: 2.8, tickTimer: 0.45,
                        damage: this.damage * 0.85, color: '#B875FF', sourceName: `${this.name} — Hố Đen`
                    });
                    break;
                }
                case 'void_blink': {
                    engine.particles.spawnBurst(this.x, this.y, '#B875FF', 14, 60, 180, 3, 6, 0.25, 0.5);
                    const ang = Math.random() * Math.PI * 2;
                    this.x = player.x + Math.cos(ang) * 235; this.y = player.y + Math.sin(ang) * 235;
                    engine.particles.spawnShockwave(this.x, this.y, 120, '#B875FF', 0.35, 5);
                    for (let i = 0; i < 8; i++) {
                        const a = (i * Math.PI * 2) / 8;
                        engine.spawnEnemyProjectile(this.x, this.y, Math.cos(a) * 250, Math.sin(a) * 250, this.damage, '#B875FF', 8, `${this.name} — Dịch Chuyển`);
                    }
                    break;
                }
                case 'rotating_beam': {
                    this.beamState = {
                        angle: Math.atan2(player.y - this.y, player.x - this.x) - 0.65,
                        beams: this.phase >= 3 ? 2 : 1,
                        telegraphTimer: 0.85, activeTimer: 2.3,
                        rotSpeed: 0.66 + this.phase * 0.14, length: 460
                    };
                    break;
                }
                case 'summon_legion': {
                    const count = 4 + this.phase * 2;
                    for (let i = 0; i < count; i++) {
                        const ang = (i * Math.PI * 2) / count;
                        engine.spawnManager.spawnSpecificEnemy(i % 2 === 0 ? 'hollow' : 'stalker', this.x + Math.cos(ang) * 75, this.y + Math.sin(ang) * 75, false, engine);
                    }
                    engine.particles.spawnShockwave(this.x, this.y, 150, '#70DD78', 0.4, 5);
                    break;
                }
                case 'consume_minions': {
                    const near = engine.grid.queryRadius(this.x, this.y, 260, []);
                    let consumed = 0;
                    for (let i = 0; i < near.length && consumed < 5; i++) {
                        if (!near[i].isBoss && !near[i].isElite && !near[i].dead) {
                            near[i].dead = true; consumed++;
                            engine.particles.spawnLightning(near[i].x, near[i].y, this.x, this.y, '#70DD78', 3, 0.3);
                        }
                    }
                    if (consumed > 0) {
                        const healAmt = this.maxHp * 0.015 * consumed;
                        this.hp = Math.min(this.maxHp, this.hp + healAmt);
                    }
                    break;
                }
                case 'death_waves': {
                    const count = 11 + this.phase * 3;
                    for (let i = 0; i < count; i++) {
                        const a = (i * Math.PI * 2) / count;
                        engine.spawnEnemyProjectile(this.x, this.y, Math.cos(a) * 215, Math.sin(a) * 215, this.damage * 1.15, '#70DD78', 9, `${this.name} — Sóng Tử Khí`);
                    }
                    break;
                }
                case 'eclipse_multi_element': {
                    const colors = ['#FF623D', '#72EDFF', '#B875FF', '#E8BC66'];
                    const count = 12 + this.phase * 3;
                    const offset = Math.random() * Math.PI;
                    for (let i = 0; i < count; i++) {
                        const a = offset + (i * Math.PI * 2) / count;
                        engine.spawnEnemyProjectile(this.x, this.y, Math.cos(a) * 245, Math.sin(a) * 245, this.damage * 1.2, colors[i % colors.length], 9, 'AZRAEL — Nhật Thực');
                    }
                    for (let k = 0; k < 2 + this.phase; k++) {
                        engine.spawnEnemyHazard({
                            kind: 'delayed_ring', sky:'sword', x: player.x + (Math.random() - 0.5) * 260, y: player.y + (Math.random() - 0.5) * 260,
                            radius: 74, timer: 1.0, maxTimer: 1.0, damage: this.damage * 1.45, color: '#E8BC66', sourceName: 'AZRAEL — Phán Quyết'
                        });
                    }
                    break;
                }
            }
        }

        _updateRotatingBeam(dt, player, engine) {
            const b = this.beamState;
            if (b.telegraphTimer > 0) { b.telegraphTimer -= dt; return; }
            b.activeTimer -= dt;
            b.angle += b.rotSpeed * dt;
            if (b.activeTimer <= 0) { this.beamState = null; return; }
            this._beamHits(player, engine);
        }

        _beamHits(player, engine) {
            const b = this.beamState;
            for (let k = 0; k < b.beams; k++) {
                const ang = b.angle + k * Math.PI;
                const d = engine.weaponSystem._pointToSegmentDist(player.x, player.y, this.x, this.y, this.x + Math.cos(ang) * b.length, this.y + Math.sin(ang) * b.length);
                if (d <= 16 + player.radius) {
                    player.takeDamage(this.damage * 1.35, false, `${this.name} — Tia Hư Không`, this, engine);
                }
            }
        }

        renderBeam(ctx) {
            const b = this.beamState;
            if (!b) return;
            ctx.save();
            for (let k = 0; k < b.beams; k++) {
                const ang = b.angle + k * Math.PI;
                const x2 = this.x + Math.cos(ang) * b.length;
                const y2 = this.y + Math.sin(ang) * b.length;
                if (b.telegraphTimer > 0) {
                    ctx.strokeStyle = 'rgba(255, 70, 110, 0.85)'; ctx.lineWidth = 4;
                    ctx.setLineDash([12, 10]);
                    ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(x2, y2); ctx.stroke();
                    ctx.setLineDash([]);
                } else {
                    ctx.strokeStyle = this.color; ctx.lineWidth = 22; ctx.globalAlpha = 0.6;
                    ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(x2, y2); ctx.stroke();
                    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 7; ctx.globalAlpha = 0.95;
                    ctx.beginPath(); ctx.moveTo(this.x, this.y); ctx.lineTo(x2, y2); ctx.stroke();
                }
            }
            ctx.restore();
        }
    }

    Eclipse.Boss = Boss;
})(typeof window !== 'undefined' ? window : global);
