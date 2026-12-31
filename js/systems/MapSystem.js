/**
 * ============================================================================
 * MapSystem — 12 Địa Hình Độc Đáo, Seeded PRNG & 12 Cơ Chế Bản Đồ Thực Tế
 * ============================================================================
 * - Sử dụng Seeded PRNG (Mulberry32) tách riêng khỏi RNG chiến đấu.
 * - Khi Continue lượt chơi đã lưu -> giữ nguyên mapId, mapSeed & trạng thái cơ chế!
 * - Toàn bộ 12 Map Mechanic đều hoạt động thực sự quanh vùng người chơi di chuyển
 *   trong bản đồ cuộn vô tận, tự dọn dẹp vật thể ở xa và giữ lại vật thể đang tương tác.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    function createSeededRng(seed) {
        let a = seed >>> 0;
        return function () {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    class MapSystem {
        constructor() {
            this.reset();
        }

        reset() {
            this.mapId = 'blackthorn_forest';
            this.mapDef = Eclipse.MAP_MAP[this.mapId] || Eclipse.MAPS[0];
            this.seed = Math.floor(Math.random() * 1e9);
            this.rng = createSeededRng(this.seed);

            this.mechanicTimer = 4.0;
            this.entities = [];        // Vật thể cơ chế (rễ cây, rãnh lửa, tinh thể, giếng, chuông, hoa, cổng gương, tường cát, cổ ngữ)
            this.ambientParts = [];    // Hạt môi trường đặc trưng từng Biome
            this.tidalState = null;    // Tidal Harbor dòng chảy
            this.mirrorCooldown = 0;   // Mirror Corridor 12s CD
            this.bellCooldown = 0;     // Silent Monastery 18s CD
            this.archiveMarkTimer = 0; // Lost Archive +25% dmg Elite/Boss 8s
            this.archiveStep = 0;      // 0, 1, 2
            this.archiveTimer = 0;     // 15s giới hạn chuỗi cổ ngữ
            this.iceCracks = [];       // Fractured Lake: đường nứt băng sau Dash
        }

        /**
         * Roll ngẫu nhiên 1 trong 12 địa hình bằng seed cố định (gọi trước Map Roll Animation).
         * Skip Animation sẽ giữ nguyên kết quả đã roll này!
         */
        rollNewMap(forcedId) {
            this.seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
            const mapRng = createSeededRng(this.seed);
            if (forcedId && Eclipse.MAP_MAP[forcedId]) {
                this.mapId = forcedId;
            } else {
                const idx = Math.floor(mapRng() * Eclipse.MAPS.length);
                this.mapId = Eclipse.MAPS[idx].id;
            }
            this.mapDef = Eclipse.MAP_MAP[this.mapId];
            this.rng = createSeededRng(this.seed ^ 0x9E3779B9);
            this._initBiomeObjects(0, 0);
            return this.mapDef;
        }

        setMap(mapId, seed) {
            this.seed = seed || Math.floor(Math.random() * 1e9);
            this.mapId = Eclipse.MAP_MAP[mapId] ? mapId : Eclipse.MAPS[0].id;
            this.mapDef = Eclipse.MAP_MAP[this.mapId];
            this.rng = createSeededRng(this.seed ^ 0x9E3779B9);
            this._initBiomeObjects(0, 0);
        }

        _initBiomeObjects(px, py) {
            this.entities = [];
            this.iceCracks = [];
            this.tidalState = null;
            this.mirrorCooldown = 0;
            this.bellCooldown = 0;
            this.archiveMarkTimer = 0;
            this.archiveStep = 0;
            this.archiveTimer = 0;
            this.mechanicTimer = 3.5;

            // Khởi tạo trước các điểm tương tác cố định quanh người chơi theo từng Biome
            if (this.mapId === 'silent_monastery') {
                this._spawnSacredBell(px + 220, py - 80);
            } else if (this.mapId === 'spore_garden') {
                this._spawnSporeBud(px + 190, py + 70);
                this._spawnSporeBud(px - 220, py - 110);
            } else if (this.mapId === 'mirror_corridor') {
                this._spawnMirrorPair(px, py);
            } else if (this.mapId === 'lost_archive') {
                this._spawnArchiveRunes(px, py);
            }
        }

        _spawnSacredBell(x, y) {
            this.entities.push({ kind: 'sacred_bell', x, y, radius: 74, charge: 0, maxCharge: 1.5, cooldown: 0 });
        }

        _spawnSporeBud(x, y) {
            this.entities.push({ kind: 'spore_bud', x, y, radius: 92, kills: 0, needed: 8, bloomTimer: 0, tickTimer: 0.4 });
        }

        _spawnMirrorPair(px, py) {
            const ang = this.rng() * Math.PI * 2;
            const d = 260;
            const pairId = Math.floor(this.rng() * 10000);
            this.entities.push({ kind: 'mirror_gate', pairId, x: px + Math.cos(ang) * d, y: py + Math.sin(ang) * d, radius: 34, symbol: '◈' });
            this.entities.push({ kind: 'mirror_gate', pairId, x: px - Math.cos(ang) * d, y: py - Math.sin(ang) * d, radius: 34, symbol: '◈' });
        }

        _spawnArchiveRunes(px, py) {
            // Xóa bộ rune cũ
            this.entities = this.entities.filter((e) => e.kind !== 'archive_rune');
            this.archiveStep = 0;
            this.archiveTimer = 15.0;
            const labels = ['I', 'II', 'III'];
            for (let i = 0; i < 3; i++) {
                const ang = (i * Math.PI * 2) / 3 + this.rng() * 0.7;
                const d = 175 + this.rng() * 140;
                this.entities.push({
                    kind: 'archive_rune',
                    order: i,
                    label: labels[i],
                    x: px + Math.cos(ang) * d,
                    y: py + Math.sin(ang) * d,
                    radius: 36,
                    touched: false
                });
            }
        }

        /** Khi người chơi Dash ở MAP 08 Fractured Lake -> để lại đường nứt băng 3s */
        onPlayerDash(player) {
            if (this.mapId !== 'fractured_lake') return;
            this.iceCracks.push({
                x1: player.x,
                y1: player.y,
                x2: player.x + player.dashDirX * 155,
                y2: player.y + player.dashDirY * 155,
                life: 3.0,
                maxLife: 3.0
            });
            if (this.iceCracks.length > 12) this.iceCracks.shift();
        }

        /** Khi quái chết ở MAP 09 Spore Garden -> cộng tiến trình cánh hoa gần đó */
        onEnemyKilled(enemy, engine) {
            if (this.mapId !== 'spore_garden') return;
            for (let i = 0; i < this.entities.length; i++) {
                const b = this.entities[i];
                if (b.kind !== 'spore_bud' || b.bloomTimer > 0) continue;
                if (Math.hypot(enemy.x - b.x, enemy.y - b.y) <= b.radius + 95) {
                    b.kills++;
                    if (b.kills >= b.needed) {
                        b.kills = 0;
                        b.bloomTimer = 5.0;
                        engine.particles.spawnShockwave(b.x, b.y, b.radius * 1.4, '#70DD78', 0.45, 6);
                        engine.notify({ title: 'HOA BÀO TỬ NỞ RỘ!', desc: 'Tâm hoa hồi máu • Vành ngoài phun độc!', priority: 'LOW', color: '#70DD78', icon: '❀' });
                    }
                    break;
                }
            }
        }

        /** Kiểm tra tinh thể Crystal Mine bị đòn đánh chạm trúng */
        tryTriggerCrystalAt(x, y, radius, engine) {
            if (this.mapId !== 'crystal_mine') return;
            for (let i = 0; i < this.entities.length; i++) {
                const c = this.entities[i];
                if (c.kind !== 'crystal' || c.triggered) continue;
                if (Math.hypot(c.x - x, c.y - y) <= c.radius + radius) {
                    c.triggered = true;
                    c.life = 0.05;
                    engine.audio.playExplosion();
                    engine.particles.spawnShockwave(c.x, c.y, 130, '#B875FF', 0.35, 5);
                    engine.particles.spawnBurst(c.x, c.y, '#B875FF', 18, 90, 260, 3, 6, 0.25, 0.55, 'shard');
                    const cluster = engine.grid.findDensestCluster(c.x, c.y, 440, 120);
                    const baseAng = cluster ? Math.atan2(cluster.y - c.y, cluster.x - c.x) : Math.random() * Math.PI * 2;
                    const dmg = 34 + engine.expSystem.level * 4.5;
                    for (let k = -2; k <= 2; k++) {
                        const ang = baseAng + k * 0.16;
                        const p = engine.weaponSystem.projectilePool.acquire();
                        p.x = c.x; p.y = c.y;
                        p.vx = Math.cos(ang) * 560; p.vy = Math.sin(ang) * 560;
                        p.radius = 7; p.maxLife = 1.0; p.life = 1.0;
                        p.weaponId = 'map_mechanic'; p.damageType = 'void';
                        p.weaponDamage = dmg; p.skillMult = 1.2; p.color = '#D4B5FF';
                        p.trailColor = '#B875FF'; p.pierce = 2; p.shape = 'shard';
                    }
                }
            }
        }

        update(dt, player, engine) {
            if (this.mirrorCooldown > 0) this.mirrorCooldown = Math.max(0, this.mirrorCooldown - dt);
            if (this.bellCooldown > 0) this.bellCooldown = Math.max(0, this.bellCooldown - dt);
            if (this.archiveMarkTimer > 0) this.archiveMarkTimer = Math.max(0, this.archiveMarkTimer - dt);

            this._updateAmbientParticles(dt, engine);
            this._updateBiomeMechanic(dt, player, engine);
            this._cleanupDistantEntities(player);
        }

        _updateBiomeMechanic(dt, player, engine) {
            const p = player;
            const id = this.mapId;

            // ---- MAP 01: BLACKTHORN FOREST — Living Roots (mỗi 12s) ----
            if (id === 'blackthorn_forest') {
                this.mechanicTimer -= dt;
                if (this.mechanicTimer <= 0) {
                    this.mechanicTimer = 12.0;
                    const cluster = engine.grid.findDensestCluster(p.x, p.y, 380, 120);
                    const tx = cluster ? cluster.x : p.x + (this.rng() - 0.5) * 280;
                    const ty = cluster ? cluster.y : p.y + (this.rng() - 0.5) * 280;
                    this.entities.push({ kind: 'roots', x: tx, y: ty, radius: 112, warnTimer: 1.2, activeTimer: 2.0 });
                }
                for (let i = this.entities.length - 1; i >= 0; i--) {
                    const e = this.entities[i];
                    if (e.kind !== 'roots') continue;
                    if (e.warnTimer > 0) {
                        e.warnTimer -= dt;
                    } else {
                        e.activeTimer -= dt;
                        // Trói chặt quái thường (và làm chậm Boss) trong vùng rễ
                        const hits = engine.grid.queryRadius(e.x, e.y, e.radius, []);
                        for (let h = 0; h < hits.length; h++) {
                            if (hits[h].statuses) {
                                hits[h].statuses.freeze.slowTime = Math.max(hits[h].statuses.freeze.slowTime, 0.35);
                                hits[h].statuses.freeze.slowFactor = Math.max(hits[h].statuses.freeze.slowFactor, hits[h].isBoss ? 0.25 : 0.92);
                            }
                        }
                        if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius) {
                            p.slowTimer = Math.max(p.slowTimer, 0.2);
                            p.slowFactor = Math.max(p.slowFactor, 0.25);
                        }
                        if (e.activeTimer <= 0) this.entities.splice(i, 1);
                    }
                }
            }

            // ---- MAP 02: ASHEN FOUNDRY — Molten Channel (mỗi 10s) ----
            else if (id === 'ashen_foundry') {
                this.mechanicTimer -= dt;
                if (this.mechanicTimer <= 0) {
                    this.mechanicTimer = 10.0;
                    const horizontal = this.rng() < 0.5;
                    const offset = (this.rng() - 0.5) * 240;
                    this.entities.push({
                        kind: 'molten_channel',
                        x: p.x + (horizontal ? 0 : offset),
                        y: p.y + (horizontal ? offset : 0),
                        horizontal,
                        length: 760,
                        width: 58,
                        warnTimer: 1.4,
                        activeTimer: 2.0,
                        tickTimer: 0.25
                    });
                }
                for (let i = this.entities.length - 1; i >= 0; i--) {
                    const e = this.entities[i];
                    if (e.kind !== 'molten_channel') continue;
                    if (e.warnTimer > 0) {
                        e.warnTimer -= dt;
                    } else {
                        e.activeTimer -= dt;
                        e.tickTimer -= dt;
                        if (e.tickTimer <= 0) {
                            e.tickTimer = 0.28;
                            const inChannel = (qx, qy) => e.horizontal
                                ? (Math.abs(qy - e.y) <= e.width * 0.5 && Math.abs(qx - e.x) <= e.length * 0.5)
                                : (Math.abs(qx - e.x) <= e.width * 0.5 && Math.abs(qy - e.y) <= e.length * 0.5);
                            if (inChannel(p.x, p.y)) {
                                p.takeDamage(12 + engine.survivalTime * 0.04, false, 'Rãnh Dung Nham (Ashen Foundry)', null, engine);
                            }
                            const dmg = 26 + engine.expSystem.level * 3.5;
                            for (let k = 0; k < engine.enemies.length; k++) {
                                const en = engine.enemies[k];
                                if (!en.dead && inChannel(en.x, en.y)) {
                                    engine.applyRawDoTDamage(en, dmg, 'fire', 'map_mechanic');
                                }
                            }
                        }
                        if (e.activeTimer <= 0) this.entities.splice(i, 1);
                    }
                }
            }

            // ---- MAP 03: TIDAL HARBOR — Tidal Current (mỗi 18s, đẩy 3s) ----
            else if (id === 'tidal_harbor') {
                this.mechanicTimer -= dt;
                if (this.mechanicTimer <= 0 && !this.tidalState) {
                    this.mechanicTimer = 18.0;
                    const ang = Math.floor(this.rng() * 4) * (Math.PI * 0.5);
                    this.tidalState = { dx: Math.cos(ang), dy: Math.sin(ang), warnTimer: 1.5, activeTimer: 3.0 };
                }
                if (this.tidalState) {
                    if (this.tidalState.warnTimer > 0) {
                        this.tidalState.warnTimer -= dt;
                    } else {
                        this.tidalState.activeTimer -= dt;
                        const force = 155 * dt;
                        p.x += this.tidalState.dx * force;
                        p.y += this.tidalState.dy * force;
                        // Online: dòng chảy của chủ phòng đã đẩy quái, máy khách không đẩy thêm lần nữa
                        for (let k = 0; k < (engine.net?.isClient ? 0 : engine.enemies.length); k++) {
                            const en = engine.enemies[k];
                            if (!en.dead && !en.isBoss) {
                                en.x += this.tidalState.dx * force * 0.9;
                                en.y += this.tidalState.dy * force * 0.9;
                            }
                        }
                        if (this.tidalState.activeTimer <= 0) this.tidalState = null;
                    }
                }
            }

            // ---- MAP 04: CRYSTAL MINE — Crystal Resonance (mỗi 8s, sáng 4s) ----
            else if (id === 'crystal_mine') {
                this.mechanicTimer -= dt;
                if (this.mechanicTimer <= 0) {
                    this.mechanicTimer = 8.0;
                    const ang = this.rng() * Math.PI * 2;
                    const d = 135 + this.rng() * 115;
                    this.entities.push({ kind: 'crystal', x: p.x + Math.cos(ang) * d, y: p.y + Math.sin(ang) * d, radius: 24, life: 4.5, triggered: false });
                }
                for (let i = this.entities.length - 1; i >= 0; i--) {
                    const c = this.entities[i];
                    if (c.kind !== 'crystal') continue;
                    c.life -= dt;
                    // Chạm trực tiếp hoặc đòn đánh chạm đều kích nổ
                    if (!c.triggered && Math.hypot(p.x - c.x, p.y - c.y) <= c.radius + p.radius + 14) {
                        this.tryTriggerCrystalAt(c.x, c.y, 20, engine);
                    }
                    if (c.life <= 0) this.entities.splice(i, 1);
                }
            }

            // ---- MAP 05: VOID WELL — Gravitational Collapse (mỗi 15s, 2 giếng hút 3s) ----
            else if (id === 'void_well') {
                this.mechanicTimer -= dt;
                if (this.mechanicTimer <= 0) {
                    this.mechanicTimer = 15.0;
                    for (let k = 0; k < 2; k++) {
                        const ang = k * Math.PI + this.rng() * 1.1;
                        const d = 175 + this.rng() * 90;
                        this.entities.push({ kind: 'void_well', x: p.x + Math.cos(ang) * d, y: p.y + Math.sin(ang) * d, radius: 155, life: 3.0 });
                    }
                }
                for (let i = this.entities.length - 1; i >= 0; i--) {
                    const w = this.entities[i];
                    if (w.kind !== 'void_well') continue;
                    w.life -= dt;
                    const targets = engine.grid.queryRadius(w.x, w.y, w.radius * 1.3, []);
                    for (let t = 0; t < targets.length; t++) {
                        const en = targets[t];
                        const dx = w.x - en.x; const dy = w.y - en.y;
                        const d = Math.hypot(dx, dy) || 1;
                        if (d > 16) {
                            const pull = (en.isBoss ? 40 : 185) * dt;
                            en.x += (dx / d) * pull; en.y += (dy / d) * pull;
                        }
                    }
                    engine.expSystem.magnetAllOrbs(w.x, w.y, w.radius);
                    if (w.life <= 0) {
                        engine.particles.spawnShockwave(w.x, w.y, w.radius, '#B875FF', 0.4, 5);
                        engine.expSystem.magnetAllOrbs(p.x, p.y, 460); // Nhả EXP về hướng người chơi
                        this.entities.splice(i, 1);
                    }
                }
            }

            // ---- MAP 06: SILENT MONASTERY — Sacred Bell (đứng 1.5s, CD 18s) ----
            else if (id === 'silent_monastery') {
                let hasBellNear = false;
                for (let i = 0; i < this.entities.length; i++) {
                    const b = this.entities[i];
                    if (b.kind !== 'sacred_bell') continue;
                    if (Math.hypot(b.x - p.x, b.y - p.y) < 520) hasBellNear = true;
                    if (this.bellCooldown <= 0 && Math.hypot(p.x - b.x, p.y - b.y) <= b.radius) {
                        b.charge += dt;
                        if (b.charge >= b.maxCharge) {
                            b.charge = 0;
                            this.bellCooldown = 18.0;
                            engine.audio.playEclipseBell();
                            engine.particles.spawnShockwave(b.x, b.y, 380, '#E8BC66', 0.55, 8);
                            // Xóa toàn bộ đạn thường trong bán kính 380px & ngắt kỹ năng quái thường
                            engine.enemyProjectiles = engine.enemyProjectiles.filter(
                                (ep) => Math.hypot(ep.x - b.x, ep.y - b.y) > 380
                            );
                            const near = engine.grid.queryRadius(b.x, b.y, 380, []);
                            for (let k = 0; k < near.length; k++) {
                                if (!near[k].isBoss) {
                                    near[k].interruptCast && near[k].interruptCast();
                                    const dx = near[k].x - b.x; const dy = near[k].y - b.y;
                                    const d = Math.hypot(dx, dy) || 1;
                                    near[k].x += (dx / d) * 65; near[k].y += (dy / d) * 65;
                                }
                            }
                            engine.notify({ title: 'THÁNH CHUNG THANH TẨY!', desc: 'Đã xóa sạch đạn địch & ngắt kỹ năng quái thường!', priority: 'MEDIUM', color: '#E8BC66', icon: '🔔' });
                        }
                    } else {
                        b.charge = Math.max(0, b.charge - dt * 0.8);
                    }
                }
                if (!hasBellNear) {
                    const ang = this.rng() * Math.PI * 2;
                    this._spawnSacredBell(p.x + Math.cos(ang) * 260, p.y + Math.sin(ang) * 260);
                }
            }

            // ---- MAP 07: THUNDER PLAINS — Lightning Strike (mỗi 9s, khóa 1.4s) ----
            else if (id === 'thunder_plains') {
                this.mechanicTimer -= dt;
                if (this.mechanicTimer <= 0) {
                    this.mechanicTimer = 9.0;
                    this.entities.push({ kind: 'thunder_lock', x: p.x, y: p.y, radius: 105, timer: 1.4, maxTimer: 1.4 });
                }
                for (let i = this.entities.length - 1; i >= 0; i--) {
                    const s = this.entities[i];
                    if (s.kind !== 'thunder_lock') continue;
                    s.timer -= dt;
                    if (s.timer <= 0) {
                        engine.audio.playExplosion();
                        engine.particles.spawnSkyStrike(s.x, s.y, '#72EDFF', 42, 480, 0.35);
                        engine.particles.spawnShockwave(s.x, s.y, s.radius, '#72EDFF', 0.35, 6);
                        if (Math.hypot(p.x - s.x, p.y - s.y) <= s.radius) {
                            p.takeDamage(18 + engine.survivalTime * 0.05, false, 'Thiên Lôi Đồng Sét', null, engine);
                        }
                        const hits = engine.grid.queryRadius(s.x, s.y, s.radius, []);
                        const dmg = 55 + engine.expSystem.level * 7;
                        for (let h = 0; h < hits.length; h++) {
                            engine.dealPlayerHit(hits[h], {
                                weaponId: 'map_mechanic', weaponDamage: dmg, skillMultiplier: 1.3, damageType: 'lightning',
                                status: { type: 'shock', amp: 0.30, duration: 4.0 }
                            });
                        }
                        this.entities.splice(i, 1);
                    }
                }
            }

            // ---- MAP 08: FRACTURED LAKE — Đường nứt băng sau Dash (quán tính xử lý tại Player.js) ----
            else if (id === 'fractured_lake') {
                for (let i = this.iceCracks.length - 1; i >= 0; i--) {
                    const c = this.iceCracks[i];
                    c.life -= dt;
                    if (c.life <= 0) { this.iceCracks.splice(i, 1); continue; }
                    const midX = (c.x1 + c.x2) * 0.5;
                    const midY = (c.y1 + c.y2) * 0.5;
                    const near = engine.grid.queryRadius(midX, midY, 100, []);
                    for (let k = 0; k < near.length; k++) {
                        const d = engine.weaponSystem._pointToSegmentDist(near[k].x, near[k].y, c.x1, c.y1, c.x2, c.y2);
                        if (d <= 28 && near[k].statuses) {
                            near[k].statuses.freeze.slowTime = Math.max(near[k].statuses.freeze.slowTime, 0.45);
                            near[k].statuses.freeze.slowFactor = Math.max(near[k].statuses.freeze.slowFactor, 0.48);
                        }
                    }
                }
            }

            // ---- MAP 09: SPORE GARDEN — Bloom ----
            else if (id === 'spore_garden') {
                let nearCount = 0;
                for (let i = 0; i < this.entities.length; i++) {
                    const b = this.entities[i];
                    if (b.kind !== 'spore_bud') continue;
                    if (Math.hypot(b.x - p.x, b.y - p.y) < 550) nearCount++;
                    if (b.bloomTimer > 0) {
                        b.bloomTimer -= dt;
                        b.tickTimer -= dt;
                        if (b.tickTimer <= 0) {
                            b.tickTimer = 0.45;
                            if (Math.hypot(p.x - b.x, p.y - b.y) <= b.radius * 0.65) {
                                p.heal(p.stats.maxHp * 0.045);
                            }
                            const hits = engine.grid.queryRadius(b.x, b.y, b.radius * 1.45, []);
                            for (let h = 0; h < hits.length; h++) {
                                engine.statusSystem.applyStatus(hits[h], 'poison', {
                                    dps: 18 + engine.expSystem.level * 2.2, duration: 4.0, weaponId: 'map_mechanic'
                                });
                            }
                        }
                    }
                }
                if (nearCount < 2) {
                    const ang = this.rng() * Math.PI * 2;
                    this._spawnSporeBud(p.x + Math.cos(ang) * 280, p.y + Math.sin(ang) * 280);
                }
            }

            // ---- MAP 10: MIRROR CORRIDOR — Mirror Gate (CD 12s, an toàn 0.8s) ----
            else if (id === 'mirror_corridor') {
                const gates = this.entities.filter((e) => e.kind === 'mirror_gate');
                const nearGate = gates.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < 560);
                if (!nearGate) this._spawnMirrorPair(p.x, p.y);
                if (this.mirrorCooldown <= 0) {
                    for (let i = 0; i < gates.length; i++) {
                        const g = gates[i];
                        if (Math.hypot(p.x - g.x, p.y - g.y) <= g.radius + p.radius * 0.5) {
                            const twin = gates.find((o) => o.pairId === g.pairId && o !== g);
                            if (twin) {
                                this.mirrorCooldown = 12.0;
                                p.x = twin.x; p.y = twin.y;
                                p.invulnTimer = Math.max(p.invulnTimer, 0.8);
                                engine.audio.playDash();
                                engine.particles.spawnShockwave(twin.x, twin.y, 110, '#DCE3F0', 0.35, 5);
                                engine.notify({ title: 'CỔNG GƯƠNG DỊCH CHUYỂN!', desc: 'An toàn trong 0.8 giây (CD 12s).', priority: 'LOW', color: '#DCE3F0', icon: '◈' });
                                break;
                            }
                        }
                    }
                }
            }

            // ---- MAP 11: SHIFTING DUNES — Moving Sand Wall (mỗi 20s, 5s, chặn đạn địch) ----
            else if (id === 'shifting_dunes') {
                this.mechanicTimer -= dt;
                if (this.mechanicTimer <= 0) {
                    this.mechanicTimer = 20.0;
                    const dir = this.rng() < 0.5 ? 1 : -1;
                    for (let k = 0; k < 2; k++) {
                        this.entities.push({
                            kind: 'sand_wall',
                            x: p.x - dir * 480 + k * dir * 240,
                            y: p.y + (k === 0 ? -130 : 130),
                            vx: dir * 135,
                            width: 44,
                            height: 220,
                            warnTimer: 1.2,
                            life: 5.0
                        });
                    }
                }
                for (let i = this.entities.length - 1; i >= 0; i--) {
                    const w = this.entities[i];
                    if (w.kind !== 'sand_wall') continue;
                    if (w.warnTimer > 0) {
                        w.warnTimer -= dt;
                    } else {
                        w.life -= dt;
                        w.x += w.vx * dt;
                        // Chặn đạn thường của kẻ địch!
                        for (let ep = engine.enemyProjectiles.length - 1; ep >= 0; ep--) {
                            const pr = engine.enemyProjectiles[ep];
                            if (Math.abs(pr.x - w.x) <= w.width * 0.5 + pr.radius && Math.abs(pr.y - w.y) <= w.height * 0.5 + pr.radius) {
                                engine.enemyProjectiles.splice(ep, 1);
                            }
                        }
                        if (w.life <= 0) this.entities.splice(i, 1);
                    }
                }
            }

            // ---- MAP 12: LOST ARCHIVE — Forbidden Knowledge (3 cổ ngữ I -> II -> III trong 15s) ----
            else if (id === 'lost_archive') {
                this.archiveTimer -= dt;
                const runes = this.entities.filter((e) => e.kind === 'archive_rune');
                if (runes.length === 0 || this.archiveTimer <= 0) {
                    this._spawnArchiveRunes(p.x, p.y);
                } else {
                    const nextRune = runes.find((r) => r.order === this.archiveStep && !r.touched);
                    if (nextRune && Math.hypot(p.x - nextRune.x, p.y - nextRune.y) <= nextRune.radius + p.radius) {
                        nextRune.touched = true;
                        this.archiveStep++;
                        engine.audio.playCardSelect();
                        engine.particles.spawnShockwave(nextRune.x, nextRune.y, 70, '#E8BC66', 0.3, 4);
                        if (this.archiveStep >= 3) {
                            this.archiveMarkTimer = 8.0;
                            engine.audio.playSynergy();
                            engine.notify({ title: 'CỔ NGỮ HOÀN TẤT!', desc: 'Đánh dấu toàn bộ Elite & Boss: +25% sát thương trong 8 giây!', priority: 'MEDIUM', color: '#E8BC66', icon: '✦' });
                            this._spawnArchiveRunes(p.x, p.y);
                        }
                    }
                }
            }
        }

        _cleanupDistantEntities(player) {
            for (let i = this.entities.length - 1; i >= 0; i--) {
                const e = this.entities[i];
                if (e.kind === 'archive_rune') continue; // Giữ chuỗi rune đang tương tác
                if (Math.hypot(e.x - player.x, e.y - player.y) > 1350) {
                    this.entities.splice(i, 1);
                }
            }
        }

        _updateAmbientParticles(dt, engine) {
            const target = engine.settings && engine.settings.reducedMotion ? 8 : 26;
            while (this.ambientParts.length < target) {
                this.ambientParts.push({
                    rx: (Math.random() - 0.5) * 1600,
                    ry: (Math.random() - 0.5) * 1000,
                    vx: (Math.random() - 0.5) * 28,
                    vy: 14 + Math.random() * 24,
                    size: 2 + Math.random() * 2.5,
                    phase: Math.random() * 6.28
                });
            }
            for (let i = 0; i < this.ambientParts.length; i++) {
                const a = this.ambientParts[i];
                a.rx += a.vx * dt;
                a.ry += a.vy * dt;
                a.phase += dt * 2.2;
                if (a.ry > 550) a.ry = -550;
                if (a.rx > 850) a.rx = -850;
                if (a.rx < -850) a.rx = 850;
            }
        }

        renderFloorPropsAndMechanics(ctx, camX, camY, viewW, viewH, timeSec) {
            // 1. Vẽ các vật thể cơ chế địa hình
            for (let i = 0; i < this.entities.length; i++) {
                const e = this.entities[i];
                ctx.save();
                if (e.kind === 'roots') {
                    if (e.warnTimer > 0) {
                        ctx.strokeStyle = '#DC3657'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
                        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.stroke();
                        ctx.setLineDash([]);
                    } else {
                        ctx.fillStyle = 'rgba(130, 24, 46, 0.25)';
                        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.fill();
                        ctx.strokeStyle = '#DC3657'; ctx.lineWidth = 3; ctx.stroke();
                    }
                } else if (e.kind === 'molten_channel') {
                    const x = e.horizontal ? e.x - e.length * 0.5 : e.x - e.width * 0.5;
                    const y = e.horizontal ? e.y - e.width * 0.5 : e.y - e.length * 0.5;
                    const w = e.horizontal ? e.length : e.width;
                    const h = e.horizontal ? e.width : e.length;
                    ctx.fillStyle = e.warnTimer > 0 ? 'rgba(255, 145, 45, 0.22)' : 'rgba(255, 80, 35, 0.52)';
                    ctx.fillRect(x, y, w, h);
                    ctx.strokeStyle = e.warnTimer > 0 ? '#FFB347' : '#FF623D';
                    ctx.lineWidth = 2.5;
                    ctx.strokeRect(x, y, w, h);
                } else if (e.kind === 'crystal') {
                    ctx.translate(e.x, e.y);
                    ctx.fillStyle = 'rgba(184, 117, 255, 0.25)';
                    ctx.beginPath(); ctx.arc(0, 0, e.radius * 1.4, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#D4B5FF';
                    ctx.beginPath();
                    ctx.moveTo(0, -22); ctx.lineTo(14, 0); ctx.lineTo(0, 22); ctx.lineTo(-14, 0); ctx.closePath();
                    ctx.fill();
                    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
                } else if (e.kind === 'void_well') {
                    ctx.translate(e.x, e.y);
                    ctx.rotate(timeSec * 3);
                    ctx.strokeStyle = '#B875FF'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = 'rgba(120, 50, 220, 0.24)'; ctx.fill();
                } else if (e.kind === 'sacred_bell') {
                    const ready = this.bellCooldown <= 0;
                    ctx.strokeStyle = ready ? '#E8BC66' : '#555E75';
                    ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.stroke();
                    if (e.charge > 0) {
                        ctx.fillStyle = 'rgba(232, 188, 102, 0.26)';
                        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * (e.charge / e.maxCharge), 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.fillStyle = ready ? '#E8BC66' : '#778';
                    ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText('🔔', e.x, e.y);
                } else if (e.kind === 'thunder_lock') {
                    const prog = 1 - Math.max(0, e.timer / e.maxTimer);
                    ctx.strokeStyle = '#72EDFF'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = 'rgba(114, 237, 255, 0.22)';
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * prog, 0, Math.PI * 2); ctx.fill();
                } else if (e.kind === 'spore_bud') {
                    const blooming = e.bloomTimer > 0;
                    ctx.strokeStyle = blooming ? '#70DD78' : 'rgba(112, 221, 120, 0.5)';
                    ctx.lineWidth = blooming ? 3 : 2;
                    ctx.beginPath(); ctx.arc(e.x, e.y, blooming ? e.radius * 1.45 : e.radius, 0, Math.PI * 2); ctx.stroke();
                    if (blooming) {
                        ctx.fillStyle = 'rgba(112, 221, 120, 0.22)'; ctx.fill();
                    }
                    ctx.fillStyle = '#70DD78'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText(blooming ? '❀ NỞ RỘ' : `❀ ${e.kills}/${e.needed}`, e.x, e.y + 4);
                } else if (e.kind === 'mirror_gate') {
                    const ready = this.mirrorCooldown <= 0;
                    ctx.strokeStyle = ready ? '#DCE3F0' : '#55607A'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = ready ? 'rgba(220, 227, 240, 0.22)' : 'rgba(80, 90, 120, 0.12)'; ctx.fill();
                    ctx.fillStyle = '#FFF'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText(e.symbol, e.x, e.y);
                } else if (e.kind === 'sand_wall') {
                    ctx.fillStyle = e.warnTimer > 0 ? 'rgba(217, 155, 82, 0.2)' : 'rgba(217, 155, 82, 0.55)';
                    ctx.fillRect(e.x - e.width * 0.5, e.y - e.height * 0.5, e.width, e.height);
                    ctx.strokeStyle = '#E8BC66'; ctx.lineWidth = 2;
                    ctx.strokeRect(e.x - e.width * 0.5, e.y - e.height * 0.5, e.width, e.height);
                } else if (e.kind === 'archive_rune') {
                    const isNext = e.order === this.archiveStep && !e.touched;
                    ctx.strokeStyle = e.touched ? '#70DD78' : (isNext ? '#FFE066' : '#8B7BFF');
                    ctx.lineWidth = isNext ? 3.5 : 2;
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.stroke();
                    if (isNext) {
                        ctx.fillStyle = 'rgba(255, 224, 102, 0.2)'; ctx.fill();
                    }
                    ctx.fillStyle = e.touched ? '#70DD78' : (isNext ? '#FFE066' : '#C4B8FF');
                    ctx.font = 'bold 18px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText(e.label, e.x, e.y);
                }
                ctx.restore();
            }

            // Đường nứt băng MAP 08
            for (let i = 0; i < this.iceCracks.length; i++) {
                const c = this.iceCracks[i];
                ctx.save();
                ctx.strokeStyle = '#72EDFF';
                ctx.globalAlpha = Math.min(0.85, c.life / c.maxLife);
                ctx.lineWidth = 8;
                ctx.beginPath(); ctx.moveTo(c.x1, c.y1); ctx.lineTo(c.x2, c.y2); ctx.stroke();
                ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
                ctx.restore();
            }

            // Mũi tên dòng thủy triều MAP 03
            if (this.tidalState) {
                ctx.save();
                ctx.strokeStyle = this.tidalState.warnTimer > 0 ? 'rgba(95, 168, 255, 0.45)' : 'rgba(114, 237, 255, 0.85)';
                ctx.lineWidth = 3;
                for (let k = -2; k <= 2; k++) {
                    const bx = camX + k * 140;
                    const by = camY + (k % 2 === 0 ? -90 : 90);
                    ctx.beginPath();
                    ctx.moveTo(bx, by);
                    ctx.lineTo(bx + this.tidalState.dx * 75, by + this.tidalState.dy * 75);
                    ctx.stroke();
                }
                ctx.restore();
            }

            // Ambient Particles đặc trưng từng Biome
            ctx.save();
            ctx.fillStyle = this.mapDef.color;
            ctx.globalAlpha = 0.25;
            for (let i = 0; i < this.ambientParts.length; i++) {
                const a = this.ambientParts[i];
                ctx.fillRect(camX + a.rx, camY + a.ry, a.size, a.size);
            }
            ctx.restore();
        }

        exportState() {
            return {
                mapId: this.mapId,
                seed: this.seed,
                mechanicTimer: this.mechanicTimer,
                mirrorCooldown: this.mirrorCooldown,
                bellCooldown: this.bellCooldown,
                archiveMarkTimer: this.archiveMarkTimer
            };
        }

        importState(s) {
            if (!s) return;
            this.setMap(s.mapId, s.seed);
            this.mechanicTimer = s.mechanicTimer != null ? s.mechanicTimer : 4.0;
            this.mirrorCooldown = s.mirrorCooldown || 0;
            this.bellCooldown = s.bellCooldown || 0;
            this.archiveMarkTimer = s.archiveMarkTimer || 0;
        }
    }

    Eclipse.MapSystem = MapSystem;
})(typeof window !== 'undefined' ? window : global);
