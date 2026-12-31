/**
 * ============================================================================
 * SpawnManager v2.0 — 8 Spawn Patterns, Quân Đoàn Quái Đông Đảo & Multi-Boss
 * ============================================================================
 * - 8 kiểu Spawn Pattern: Swarm, Surround, Wall Formation, Pincer Attack,
 *   Elite Escort, Ambush, Endless Horde, Mixed Formation.
 * - Mở màn cao hơn ~50%, bùng nổ > 50% từ phút 05:00 (THE ECLIPSE).
 * - Từ 10:00, số lượng boss mỗi đợt tăng theo cấp nhân vật, không giới hạn số đang sống.
 * - Elite kills rút ngắn tối đa 30% thời gian chờ Boss; không sinh trùng Boss!
 * - Giữ tối đa 1 lượt Boss chờ khi đã chạm giới hạn Boss đồng thời.
 * - Tái bố trí quái thường ở rất xa khi chạm trần (KHÔNG tái bố trí Boss/Elite,
 *   KHÔNG cấp EXP/kill cho quái tái bố trí!).
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class SpawnManager {
        constructor() {
            this.reset();
        }

        reset() {
            this.spawnTimer = 0.35;
            this.patternTimer = 9.0;
            this.killsSinceElite = 0;
            this.bossTimer = 0;
            this.bossShortenAccum = 0;   // Rút ngắn tối đa 30% từ Elite kills
            this.queuedBossCount = 0;    // Tối đa 1 Boss chờ
            this.bossCountSpawned = 0;
            this.waveCount = 0;
            this.bossCycle = 1;
            this.patternCursor = 0;
        }

        getPerformanceCap(engine) {
            const sp = Eclipse.GAME_CONFIG.SPAWN;
            const q = engine.settings ? engine.settings.graphicsQuality : 'high';
            if (engine.fps < 38 || q === 'low') return sp.MAX_ENEMIES_LOW;
            if (q === 'medium') return sp.MAX_ENEMIES_MED;
            if (q === 'ultra') return sp.MAX_ENEMIES_ULTRA;
            return sp.MAX_ENEMIES_HIGH;
        }

        getTargetEnemyCount(engine) {
            const tm = engine.tierSystem.getTierModifiers();
            const surge = engine.tierSystem.eclipseSurgeTimer > 0 ? 1.42 : 1.0;
            // Đảm bảo mật độ cao rõ rệt theo từng Tier & tốc độ diệt quái
            const killPressure = Math.min(1.35, 1 + (engine.statsManager.killsPerMinute || 0) / 260);
            const desired = Math.round(tm.targetVisibleMin * surge * killPressure);
            return Math.min(this.getPerformanceCap(engine), desired);
        }

        update(dt, engine) {
            const timeSec = engine.survivalTime;
            const timeMin = timeSec / 60;
            const tm = engine.tierSystem.getTierModifiers();

            // ---- 1. MULTI-BOSS SCHEDULE ----
            const rule = Eclipse.GAME_CONFIG.getBossRule(timeSec, engine.expSystem.level);
            const effectiveInterval = rule.interval * (1 - Math.min(Eclipse.GAME_CONFIG.SPAWN.BOSS_ELITE_SHORTEN_MAX_PCT, this.bossShortenAccum));
            const aliveBosses = engine.activeBosses.length;

            this.bossTimer += dt;
            if (this.bossTimer >= effectiveInterval || (this.queuedBossCount && aliveBosses < rule.maxConcurrent)) {
                this.bossTimer = 0;
                this.bossShortenAccum = 0;
                if (aliveBosses >= rule.maxConcurrent) this.queuedBossCount = 1;
                else {
                    this.queuedBossCount = 0;
                    this.waveCount++;
                    const angle = Math.random()*Math.PI*2;
                    for (let i=0; i<rule.perWave; i++) {
                        this.spawnBoss(engine, null, { index:i, count:rule.perWave, angle:angle + i*Math.PI*2/rule.perWave });
                    }
                }
            }

            // ---- 2. SPAWN PATTERN ĐỊNH KỲ (8 KIỂU ĐỘI HÌNH) ----
            this.patternTimer -= dt;
            if (this.patternTimer <= 0) {
                const patCd = Math.max(7.5, 18 - tm.tier * 1.9);
                this.patternTimer = patCd;
                this._spawnNextPattern(engine, tm);
            }

            // ---- 3. DUY TRÌ MẬT ĐỘ QUÂN ĐOÀN QUÁI ----
            this.spawnTimer -= dt;
            if (this.spawnTimer <= 0) {
                const targetCap = this.getTargetEnemyCount(engine);
                const alive = engine.enemies.length;
                const baseInterval = Math.max(0.14, 0.62 / tm.spawnRateMult);
                this.spawnTimer = baseInterval;

                if (alive < targetCap) {
                    const deficit = targetCap - alive;
                    const batch = Math.min(deficit, Math.max(3, Math.ceil(3.5 * tm.spawnRateMult)));
                    for (let i = 0; i < batch; i++) {
                        const pos = this._getOffscreenPosition(engine.player, engine.viewWidth, engine.viewHeight);
                        const typeId = this._pickEnemyType(timeSec);
                        engine.enemies.push(new Eclipse.Enemy(typeId, pos.x, pos.y, timeMin, false, engine.mutationSystem, false, tm));
                    }
                }
            }
        }

        /** 8 Kiểu Spawn Pattern chiến thuật */
        _spawnNextPattern(engine, tm) {
            const cap = this.getPerformanceCap(engine);
            if (engine.enemies.length >= cap - 8) return;

            const patterns = ['swarm', 'surround', 'wall', 'pincer', 'elite_escort', 'ambush', 'horde', 'mixed'];
            const maxIdx = tm.tier === 1 ? 3 : (tm.tier === 2 ? 6 : 8);
            const chosen = patterns[this.patternCursor % maxIdx];
            this.patternCursor++;

            const p = engine.player;
            const timeMin = engine.survivalTime / 60;
            const countBase = Math.min(24, Math.round(10 * Math.sqrt(tm.spawnRateMult)));

            if (chosen === 'swarm') {
                const baseA = Math.random() * Math.PI * 2;
                const dist = Math.max(engine.viewWidth, engine.viewHeight) * 0.52 + 80;
                for (let i = 0; i < countBase; i++) {
                    const a = baseA + (Math.random() - 0.5) * 0.55;
                    const d = dist + Math.random() * 90;
                    engine.enemies.push(new Eclipse.Enemy(this._pickEnemyType(engine.survivalTime), p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, timeMin, false, engine.mutationSystem, false, tm));
                }
            } else if (chosen === 'surround') {
                const dist = Math.max(engine.viewWidth, engine.viewHeight) * 0.52 + 70;
                for (let i = 0; i < countBase; i++) {
                    const a = (i * Math.PI * 2) / countBase;
                    engine.enemies.push(new Eclipse.Enemy(this._pickEnemyType(engine.survivalTime), p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist, timeMin, false, engine.mutationSystem, false, tm));
                }
            } else if (chosen === 'wall') {
                const baseA = p.facingAngle;
                const perpA = baseA + Math.PI * 0.5;
                const dist = Math.max(engine.viewWidth, engine.viewHeight) * 0.50 + 80;
                const cx = p.x + Math.cos(baseA) * dist;
                const cy = p.y + Math.sin(baseA) * dist;
                for (let i = -5; i <= 5; i++) {
                    const type = i % 2 === 0 ? 'shield_bearer' : 'brute';
                    engine.enemies.push(new Eclipse.Enemy(type, cx + Math.cos(perpA) * i * 44, cy + Math.sin(perpA) * i * 44, timeMin, false, engine.mutationSystem, false, tm));
                }
            } else if (chosen === 'pincer') {
                const a1 = p.facingAngle + Math.PI * 0.5;
                const dist = engine.viewWidth * 0.52 + 80;
                [-1, 1].forEach((side) => {
                    for (let i = 0; i < Math.ceil(countBase * 0.5); i++) {
                        const a = a1 + (side < 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.35;
                        engine.enemies.push(new Eclipse.Enemy('stalker', p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist, timeMin, false, engine.mutationSystem, false, tm));
                    }
                });
            } else if (chosen === 'elite_escort') {
                const elite = this.spawnElite(engine);
                if (elite) {
                    for (let i = 0; i < 6; i++) {
                        const a = (i * Math.PI * 2) / 6;
                        engine.enemies.push(new Eclipse.Enemy(i % 2 === 0 ? 'shield_bearer' : 'sniper', elite.x + Math.cos(a) * 55, elite.y + Math.sin(a) * 55, timeMin, false, engine.mutationSystem, false, tm));
                    }
                }
            } else if (chosen === 'ambush') {
                for (let i = 0; i < countBase; i++) {
                    const pos = this._getOffscreenPosition(p, engine.viewWidth, engine.viewHeight, 65);
                    engine.enemies.push(new Eclipse.Enemy(i % 2 === 0 ? 'charger' : 'hunter', pos.x, pos.y, timeMin, false, engine.mutationSystem, false, tm));
                }
            } else if (chosen === 'horde') {
                for (let i = 0; i < Math.min(28, countBase + 8); i++) {
                    const pos = this._getOffscreenPosition(p, engine.viewWidth, engine.viewHeight, 75);
                    engine.enemies.push(new Eclipse.Enemy(this._pickEnemyType(engine.survivalTime), pos.x, pos.y, timeMin, false, engine.mutationSystem, false, tm));
                }
            } else {
                // Mixed Formation: Shield Bearer tuyến trước + Sniper/Controller/Priest tuyến sau!
                this.spawnEclipseAmbushFormation(engine);
            }
        }

        /**
         * ĐỘI HÌNH BIỂU TƯỢNG 05:00 THE ECLIPSE:
         * Hai cánh Shield Bearer tách ra để lộ nhóm Eclipse Sniper đang giương laser ngắm tuyến sau!
         */
        spawnEclipseAmbushFormation(engine) {
            const p = engine.player;
            const timeMin = engine.survivalTime / 60;
            const tm = engine.tierSystem.getTierModifiers();
            const baseA = p.facingAngle;
            const perpA = baseA + Math.PI * 0.5;
            const frontDist = Math.min(engine.viewWidth, engine.viewHeight) * 0.44 + 75;
            const backDist = frontDist + 85;

            // Hai cánh Khiên (tách ra sang trái & phải trong 1.8 giây!)
            for (let side of [-1, 1]) {
                for (let k = 0; k < 3; k++) {
                    const lateral = side * (36 + k * 42);
                    const sx = p.x + Math.cos(baseA) * frontDist + Math.cos(perpA) * lateral;
                    const sy = p.y + Math.sin(baseA) * frontDist + Math.sin(perpA) * lateral;
                    const sb = new Eclipse.Enemy('shield_bearer', sx, sy, timeMin, false, engine.mutationSystem, false, tm);
                    sb.splitWingTimer = 1.8;
                    sb.splitWingDir = side;
                    engine.enemies.push(sb);
                }
            }

            // Đám Xạ Thủ Sniper ở giữa tuyến sau lập tức giương đường ngắm laser đỏ!
            for (let k = -1; k <= 1; k++) {
                const sx = p.x + Math.cos(baseA) * backDist + Math.cos(perpA) * (k * 48);
                const sy = p.y + Math.sin(baseA) * backDist + Math.sin(perpA) * (k * 48);
                const sn = new Eclipse.Enemy('sniper', sx, sy, timeMin, false, engine.mutationSystem, false, tm);
                sn.sniperAimTimer = 1.35;
                sn.sniperTargetX = p.x;
                sn.sniperTargetY = p.y;
                engine.enemies.push(sn);
            }

            // Thêm vòng quái áp sát xung quanh để tăng mật độ 05:00
            for (let i = 0; i < 16; i++) {
                const a = (i * Math.PI * 2) / 16;
                const pos = { x: p.x + Math.cos(a) * (frontDist + 110), y: p.y + Math.sin(a) * (frontDist + 110) };
                engine.enemies.push(new Eclipse.Enemy(i % 3 === 0 ? 'charger' : 'stalker', pos.x, pos.y, timeMin, false, engine.mutationSystem, false, tm));
            }
        }

        onEnemyKilled(enemy, engine) {
            if (enemy.isBoss) return;
            if (enemy.isElite) {
                // Hạ Elite rút ngắn thời gian chờ Boss thêm 10% (tối đa 30% mỗi lượt Boss)
                this.bossShortenAccum = Math.min(Eclipse.GAME_CONFIG.SPAWN.BOSS_ELITE_SHORTEN_MAX_PCT, this.bossShortenAccum + 0.10);
                return;
            }
            if (!enemy.isSplitChild) {
                this.killsSinceElite++;
                const interval = Math.max(28, Eclipse.GAME_CONFIG.SPAWN.ELITE_KILL_INTERVAL - engine.tierSystem.currentTier.tier * 4);
                if (this.killsSinceElite >= interval) {
                    this.killsSinceElite = 0;
                    this.spawnElite(engine);
                }
            }
        }

        spawnElite(engine) {
            const tm = engine.tierSystem.getTierModifiers();
            const pos = this._getOffscreenPosition(engine.player, engine.viewWidth, engine.viewHeight);
            const typeId = this._pickEnemyType(engine.survivalTime);
            const elite = new Eclipse.Enemy(typeId, pos.x, pos.y, engine.survivalTime / 60, true, engine.mutationSystem, false, tm);
            engine.enemies.push(elite);
            engine.notify({ title: `ELITE XUẤT HIỆN: ${elite.viName}`, desc: 'Ưu tiên hạ gục để rút ngắn thời gian Boss!', priority: 'MEDIUM', color: '#E8BC66', icon: '★' });
            return elite;
        }

        spawnBoss(engine, forcedBossIdx, wave = null) {
            const rule = Eclipse.GAME_CONFIG.getBossRule(engine.survivalTime);
            if (forcedBossIdx == null && engine.activeBosses.length >= rule.maxConcurrent) return null;

            let bossIndex;
            if (forcedBossIdx != null) {
                bossIndex = forcedBossIdx % Eclipse.BOSSES.length;
            } else if (engine.survivalTime >= 600 && engine.activeBosses.length > 0) {
                // Sau phút thứ 10: ưu tiên chọn Boss có vai trò bổ trợ (ranged/zone/chaser/summoner) khác với Boss đang có!
                const existingRoles = new Set(engine.activeBosses.map((b) => b.def.role));
                const compIdx = Eclipse.BOSSES.findIndex((b) => !existingRoles.has(b.role));
                bossIndex = compIdx !== -1 ? compIdx : (this.bossCountSpawned % Eclipse.BOSSES.length);
            } else {
                bossIndex = this.bossCountSpawned % Eclipse.BOSSES.length;
            }

            if (!wave) this.waveCount++;
            this.bossCycle = 1 + Math.floor((this.waveCount - 1) / Eclipse.BOSSES.length);
            this.bossCountSpawned++;

            const tm = engine.tierSystem.getTierModifiers();
            let pos;
            if (wave && wave.count > 1) {
                const dx = Math.cos(wave.angle), dy = Math.sin(wave.angle);
                const r = 68 + Math.min(engine.viewWidth/(2*Math.abs(dx)), engine.viewHeight/(2*Math.abs(dy)));
                pos = {x:engine.player.x + r*dx, y:engine.player.y + r*dy};
            } else pos = this._getOffscreenPosition(engine.player, engine.viewWidth, engine.viewHeight, 100);
            const boss = new Eclipse.Boss(bossIndex, this.bossCycle, pos.x, pos.y, engine.survivalTime / 60, engine.mutationSystem, tm,
                engine.survivalTime >= 600 ? engine.expSystem.level : 1);
            if (wave) boss.skillTimer += wave.index * 0.45;
            engine.enemies.push(boss);
            engine.activeBosses.push(boss);
            engine.activeBoss = engine.activeBosses[0];

            if (wave && wave.index > 0) return boss;
            engine.audio.playBossSpawn();
            engine.addScreenShake(10, 0.4);
            engine.particles.spawnShockwave(boss.x, boss.y, 260, boss.color, 0.6, 10);
            const cycleLabel = this.bossCycle > 1 ? ` [CHU KỲ ${this.bossCycle}]` : '';
            engine.notify({
                title: wave && wave.count > 1 ? `ĐỢT SĂN • ${wave.count} BOSS` : `BOSS XUẤT HIỆN: ${boss.name}${cycleLabel}`,
                desc: wave && wave.count > 1 ? `Cấp ${engine.expSystem.level} • Boss áp sát từ nhiều hướng` : `${boss.subtitle} — ${boss.def.desc}`,
                priority: 'CRITICAL', color: boss.color, icon: '☠', duration: 5.0
            });
            return boss;
        }

        spawnSpecificEnemy(typeId, x, y, isElite, engine, isSplitChild) {
            if (engine.enemies.length >= this.getPerformanceCap(engine) + 40) return null;
            const tm = engine.tierSystem.getTierModifiers();
            const e = new Eclipse.Enemy(typeId, x, y, engine.survivalTime / 60, isElite, engine.mutationSystem, isSplitChild, tm);
            engine.enemies.push(e);
            return e;
        }

        spawnEclipseRing(engine) {
            const count = 20;
            const r = Math.max(engine.viewWidth, engine.viewHeight) * 0.54 + 90;
            const timeMin = engine.survivalTime / 60;
            const tm = engine.tierSystem.getTierModifiers();
            for (let i = 0; i < count; i++) {
                if (engine.enemies.length >= this.getPerformanceCap(engine)) break;
                const ang = (i * Math.PI * 2) / count;
                engine.enemies.push(new Eclipse.Enemy(i % 3 === 0 ? 'hunter' : 'stalker', engine.player.x + Math.cos(ang) * r, engine.player.y + Math.sin(ang) * r, timeMin, false, engine.mutationSystem, false, tm));
            }
            engine.notify({ title: 'NHẬT THỰC BAO VÂY!', desc: 'Đội hình đặc biệt đang khép vòng vây!', priority: 'HIGH', color: '#E8BC66', icon: '🌑' });
        }

        spawnSwarmDebug(count, engine) {
            const timeMin = engine.survivalTime / 60;
            const tm = engine.tierSystem.getTierModifiers();
            for (let i = 0; i < count; i++) {
                const pos = this._getOffscreenPosition(engine.player, engine.viewWidth, engine.viewHeight);
                engine.enemies.push(new Eclipse.Enemy(this._pickEnemyType(engine.survivalTime), pos.x, pos.y, timeMin, false, engine.mutationSystem, false, tm));
            }
        }

        _pickEnemyType(survivalSec) {
            const available = Eclipse.ENEMY_TYPES.filter((e) => survivalSec >= e.minTime);
            let totalW = 0;
            for (let i = 0; i < available.length; i++) totalW += available[i].weight;
            let r = Math.random() * totalW;
            for (let i = 0; i < available.length; i++) {
                r -= available[i].weight;
                if (r <= 0) return available[i].id;
            }
            return available[0].id;
        }

        _getOffscreenPosition(player, viewW, viewH, extraMargin) {
            const halfW = (viewW || 1280) * 0.5;
            const halfH = (viewH || 720) * 0.5;
            const minM = extraMargin || Eclipse.GAME_CONFIG.SPAWN.SPAWN_MARGIN_MIN;
            const side = Math.floor(Math.random() * 4);
            const margin = minM + Math.random() * 140;
            let x = player.x, y = player.y;
            if (side === 0) { x += (Math.random() * 2 - 1) * (halfW + margin); y -= halfH + margin; }
            else if (side === 1) { x += (Math.random() * 2 - 1) * (halfW + margin); y += halfH + margin; }
            else if (side === 2) { x -= halfW + margin; y += (Math.random() * 2 - 1) * (halfH + margin); }
            else { x += halfW + margin; y += (Math.random() * 2 - 1) * (halfH + margin); }
            return { x, y };
        }

        exportState() {
            return {
                killsSinceElite: this.killsSinceElite,
                waveCount: this.waveCount, bossTimer: this.bossTimer,
                bossShortenAccum: this.bossShortenAccum,
                queuedBossCount: this.queuedBossCount,
                bossCountSpawned: this.bossCountSpawned,
                bossCycle: this.bossCycle
            };
        }

        importState(s) {
            this.reset();
            if (!s) return;
            this.killsSinceElite = s.killsSinceElite || 0;
            this.waveCount = s.waveCount ?? s.bossCountSpawned ?? 0;
            this.bossTimer = s.bossTimer || 0;
            this.bossShortenAccum = s.bossShortenAccum || 0;
            this.queuedBossCount = s.queuedBossCount || 0;
            this.bossCountSpawned = s.bossCountSpawned || 0;
            this.bossCycle = s.bossCycle || 1;
        }
    }

    Eclipse.SpawnManager = SpawnManager;
})(typeof window !== 'undefined' ? window : global);
