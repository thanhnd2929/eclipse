/**
 * ============================================================================
 * DebugPanel v3.2 — Công Cụ Debug & Kiểm Thử (F2)
 * ============================================================================
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class DebugPanel {
        constructor(engine) {
            this.engine = engine;
            this.visible = false;
            this.el = document.getElementById('debug-panel');
            this._buildUI();
        }

        _markDebug() {
            this.engine.debugUsed = true;
            this.engine.ui.updateHUD(this.engine);
        }

        toggle(force) {
            this.visible = force != null ? !!force : !this.visible;
            if (this.el) this.el.classList.toggle('hidden', !this.visible);
            if (this.visible) this.refresh();
        }

        _buildUI() {
            if (!this.el) return;
            const weaponOpts = Eclipse.WEAPONS.map((w) => `<option value="${w.id}">${w.name}</option>`).join('');
            const buffOpts = Eclipse.BUFFS.map((b) => `<option value="${b.id}">${b.name}</option>`).join('');
            const synOpts = Eclipse.SYNERGIES.map((s) => `<option value="${s.id}">${s.name}</option>`).join('');
            const mapOpts = Eclipse.MAPS.map((m) => `<option value="${m.id}">${m.code}: ${m.name}</option>`).join('');
            const supOpts = Eclipse.SUPPORTS.map((s) => `<option value="${s.id}">${s.code}: ${s.name}</option>`).join('');

            this.el.innerHTML = `
                <div class="dbg-head">
                    <strong>⚙ DEBUG MODE v3.2 (F2)</strong>
                    <button class="dbg-close" id="dbg-close">✕</button>
                </div>
                <div class="dbg-warn">Sử dụng Debug sẽ không lưu vào Kỷ Lục chính thức.</div>
                <div class="dbg-metrics" id="dbg-metrics">FPS: 60 | Quái: 0 | Đạn: 0 | Hạt: 0</div>
                <div class="dbg-grid">
                    <button id="dbg-god">Bất Tử: TẮT</button>
                    <button id="dbg-lv1">+1 Level</button>
                    <button id="dbg-lv10">+10 Level</button>
                    <button id="dbg-sup-pick">Chọn Support</button>
                    <button id="dbg-spawn100">Spawn 100</button>
                    <button id="dbg-elite">Spawn Elite</button>
                    <button id="dbg-boss">Spawn Boss</button>
                    <button id="dbg-leg3">3 Legendary</button>
                    <button id="dbg-ult">Đầy Ultimate</button>
                    <button id="dbg-eclipse">Nhảy 04:54</button>
                    <button id="dbg-arena-leg">Arena Leg.</button>
                    <button id="dbg-notif20">20 Notifs</button>
                    <button id="dbg-bow-combo">Combo Bow5</button>
                    <button id="dbg-stress">Stress Test</button>
                    <button id="dbg-time1">x1</button>
                    <button id="dbg-time2">x2</button>
                    <button id="dbg-time5">x5</button>
                </div>
                <div class="dbg-row">
                    <select id="dbg-weapon-sel">${weaponOpts}</select>
                    <button id="dbg-weapon-add">Thêm</button>
                    <button id="dbg-weapon-max">Lv12</button>
                </div>
                <div class="dbg-row">
                    <select id="dbg-sup-sel">${supOpts}</select>
                    <button id="dbg-sup-add">+Kho</button>
                </div>
                <div class="dbg-row">
                    <select id="dbg-buff-sel">${buffOpts}</select>
                    <button id="dbg-buff-max">Buff Lv12</button>
                </div>
                <div class="dbg-row">
                    <select id="dbg-syn-sel">${synOpts}</select>
                    <button id="dbg-syn-act">Awaken</button>
                </div>
                <div class="dbg-row">
                    <select id="dbg-map-sel">${mapOpts}</select>
                    <button id="dbg-map-set">Đổi Map</button>
                </div>
                <div class="dbg-row">
                    <label>Luck: <span id="dbg-luck-val">0</span></label>
                    <input type="range" id="dbg-luck-range" min="0" max="100" value="0" />
                </div>
            `;

            const bind = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); };
            bind('dbg-close', () => this.toggle(false));

            bind('dbg-god', () => {
                if (!this.engine.player) return;
                this._markDebug();
                this.engine.player.godMode = !this.engine.player.godMode;
                this.refresh();
            });

            bind('dbg-lv1', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const need = this.engine.expSystem.requiredExp - this.engine.expSystem.exp + 1;
                this.engine.expSystem.addExp(need, 1, this.engine.survivalTime);
                if (this.engine.state === 'PLAYING') this.engine._checkRewardQueue();
            });

            bind('dbg-lv10', () => {
                if (!this.engine.player) return;
                this._markDebug();
                for (let i = 0; i < 10; i++) {
                    const need = this.engine.expSystem.requiredExp - this.engine.expSystem.exp + 1;
                    this.engine.expSystem.addExp(need, 1, this.engine.survivalTime);
                }
                if (this.engine.state === 'PLAYING') this.engine._checkRewardQueue();
            });

            bind('dbg-sup-pick', () => {
                if (!this.engine.player) return;
                this._markDebug();
                this.engine.supportSystem.pendingSupportPicks++;
                if (this.engine.state === 'PLAYING') this.engine._checkRewardQueue();
            });

            bind('dbg-spawn100', () => {
                if (!this.engine.player) return;
                this._markDebug();
                this.engine.spawnManager.spawnSwarmDebug(100, this.engine);
            });

            bind('dbg-elite', () => { if (this.engine.player) { this._markDebug(); this.engine.spawnManager.spawnElite(this.engine); } });
            bind('dbg-boss', () => { if (this.engine.player) { this._markDebug(); this.engine.spawnManager.spawnBoss(this.engine, this.engine.spawnManager.bossCountSpawned); } });
            bind('dbg-leg3', () => { if (this.engine.player) { this._markDebug(); this.engine.triggerDebugLegendaryRoll(); } });
            bind('dbg-ult', () => { if (this.engine.player) { this._markDebug(); this.engine.player.addUltimateCharge(100, true); this.engine.audio.playUltimateReady(); } });

            // Nhảy thẳng tới 04:54 để trải nghiệm sự kiện 04:55 -> 05:00 THE ECLIPSE!
            bind('dbg-eclipse', () => {
                if (!this.engine.player) return;
                this._markDebug();
                this.engine.survivalTime = 294.2;
                this.engine.tierSystem.eclipseCountdownTriggered = false;
                this.engine.tierSystem.eclipseBegunTriggered = false;
                this.engine.tierSystem.currentTierIndex = 1;
                this.engine.tierSystem.currentTier = Eclipse.GAME_CONFIG.ENEMY_TIERS[1];
                this.engine.ui.updateHUD(this.engine);
            });

            // Roll Legendary Divine Thunder Arena Effect
            bind('dbg-arena-leg', () => {
                if (!this.engine.player) return;
                this._markDebug();
                this.engine.arenaEffectSystem.rollArenaEffect(this.engine.expSystem.level, 100, this.engine, 'divine_thunder', 4);
                this.engine.ui.updateHUD(this.engine);
            });

            // Test 20 thông báo đồng thời -> đảm bảo không bao giờ quá 5 trên màn hình!
            bind('dbg-notif20', () => {
                if (!this.engine.player) return;
                this._markDebug();
                for (let i = 0; i < 18; i++) {
                    this.engine.notify({ title: `Sự kiện #${i + 1}`, desc: 'Kiểm thử giới hạn 5 thông báo', priority: i % 3 === 0 ? 'MEDIUM' : 'LOW', color: '#5FA8FF' });
                }
                this.engine.notify({ title: 'CRITICAL ALERT #1', desc: 'Phải được ưu tiên hiển thị ngay!', priority: 'CRITICAL', color: '#DC3657', icon: '⚠' });
                this.engine.notify({ title: 'CRITICAL ALERT #2', desc: 'Thay thế thông báo ưu tiên thấp nhất!', priority: 'CRITICAL', color: '#FF9F2E', icon: '☠' });
                this.engine.notifications.renderDOM();
            });

            // Combo 5 Support Eclipse Bow + Eclipse Return Awakened
            bind('dbg-bow-combo', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const e = this.engine;
                if (!e.weaponSystem.map.eclipse_bow) e.weaponSystem.addOrUpgrade('eclipse_bow', 8);
                else e.weaponSystem.addOrUpgrade('eclipse_bow', Math.max(8, e.weaponSystem.getLevel('eclipse_bow')));
                e.buffSystem.addOrUpgrade('parallax_eye', 6);
                const combo = ['multiple_projectiles', 'piercing_projectiles', 'returning_projectiles', 'electrification', 'phantom_echo'];
                combo.forEach((sid, idx) => {
                    const it = e.supportSystem.addSupportToInventory(sid);
                    if (it) e.supportSystem.equip('eclipse_bow', idx, it.uid);
                });
                e.player.recalculateStats();
                e.synergySystem.evaluate(e.weaponSystem, e.buffSystem, e, e.supportSystem);
                e.ui.updateHUD(e);
            });

            // TEST 10 — EXTREME PERFORMANCE STRESS TEST (120+ quái, 2 Boss, 5 Vũ khí, 25 Socket, 3 Synergy, Arena Legendary!)
            bind('dbg-stress', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const e = this.engine;
                e.player.godMode = true;
                ['eclipse_bow', 'death_bell', 'magnetic_spear', 'solar_axe', 'firefly_hive'].forEach((wid) => e.weaponSystem.addOrUpgrade(wid, 12));
                ['parallax_eye', 'tuning_fork', 'grounding_wire', 'inertia', 'guiding_heart', 'berserker', 'rapid_strike', 'assassins_eye', 'executioner', 'giants_reach', 'multiplicity', 'time_weaver'].forEach((bid) => e.buffSystem.addOrUpgrade(bid, 8));
                const wList = e.weaponSystem.getAll();
                wList.forEach((ws) => {
                    let sIdx = 0;
                    for (let i = 0; i < Eclipse.SUPPORTS.length && sIdx < 5; i++) {
                        const s = Eclipse.SUPPORTS[i];
                        if (e.supportSystem.checkCompatibility(ws.id, s.id, sIdx).compatible) {
                            const it = e.supportSystem.addSupportToInventory(s.id);
                            if (it && e.supportSystem.equip(ws.id, sIdx, it.uid).ok) sIdx++;
                        }
                    }
                });
                e.player.recalculateStats();
                e.synergySystem.evaluate(e.weaponSystem, e.buffSystem, e, e.supportSystem);
                e.arenaEffectSystem.rollArenaEffect(40, 100, e, 'divine_thunder', 4);
                e.spawnManager.spawnSwarmDebug(120, e);
                e.spawnManager.spawnBoss(e, 0);
                e.spawnManager.spawnBoss(e, 2);
                this.refresh();
            });

            bind('dbg-time1', () => { this.engine.timeScale = 1; this.refresh(); });
            bind('dbg-time2', () => { this._markDebug(); this.engine.timeScale = 2; this.refresh(); });
            bind('dbg-time5', () => { this._markDebug(); this.engine.timeScale = 5; this.refresh(); });

            bind('dbg-weapon-add', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const id = document.getElementById('dbg-weapon-sel').value;
                this.engine.weaponSystem.addOrUpgrade(id);
                this.engine.supportSystem.ensureWeaponSockets(id);
                this.engine.synergySystem.evaluate(this.engine.weaponSystem, this.engine.buffSystem, this.engine, this.engine.supportSystem);
                this.engine.ui.updateHUD(this.engine);
            });
            bind('dbg-weapon-max', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const id = document.getElementById('dbg-weapon-sel').value;
                this.engine.weaponSystem.addOrUpgrade(id, Eclipse.GAME_CONFIG.MAX_ITEM_LEVEL);
                this.engine.supportSystem.ensureWeaponSockets(id);
                this.engine.synergySystem.evaluate(this.engine.weaponSystem, this.engine.buffSystem, this.engine, this.engine.supportSystem);
                this.engine.ui.updateHUD(this.engine);
            });
            bind('dbg-sup-add', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const id = document.getElementById('dbg-sup-sel').value;
                this.engine.supportSystem.addSupportToInventory(id);
                this.engine.notify({ title: 'Đã thêm Support vào kho', desc: Eclipse.SUPPORT_MAP[id].name, priority: 'LOW', color: '#E8BC66' });
            });
            bind('dbg-buff-max', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const id = document.getElementById('dbg-buff-sel').value;
                this.engine.buffSystem.setMaxLevel(id);
                this.engine.player.recalculateStats();
                this.engine.synergySystem.evaluate(this.engine.weaponSystem, this.engine.buffSystem, this.engine, this.engine.supportSystem);
                this.engine.ui.updateHUD(this.engine);
            });
            bind('dbg-syn-act', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const id = document.getElementById('dbg-syn-sel').value;
                this.engine.synergySystem.activate(id, this.engine, true);
                this.engine.player.recalculateStats();
            });
            bind('dbg-map-set', () => {
                if (!this.engine.player) return;
                this._markDebug();
                const id = document.getElementById('dbg-map-sel').value;
                this.engine.mapSystem.setMap(id, Math.floor(Math.random() * 1e9));
                this.engine.ui.updateHUD(this.engine);
            });

            const luckRange = document.getElementById('dbg-luck-range');
            if (luckRange) {
                luckRange.addEventListener('input', () => {
                    if (!this.engine.player) return;
                    this._markDebug();
                    const v = parseInt(luckRange.value, 10) || 0;
                    document.getElementById('dbg-luck-val').textContent = String(v);
                    this.engine.player.debugLuckBonus = v;
                    this.engine.player.recalculateStats();
                });
            }
        }

        refresh() {
            if (!this.visible) return;
            const e = this.engine;
            const metrics = document.getElementById('dbg-metrics');
            if (metrics) {
                const proj = e.weaponSystem ? e.weaponSystem.projectilePool.active.length : 0;
                const parts = e.particles ? e.particles.particlePool.active.length : 0;
                metrics.textContent = `FPS: ${e.fps} (${e.frameTimeMs.toFixed(1)}ms) | Quái: ${e.enemies.length} | Boss: ${e.activeBosses.length} | Đạn: ${proj} | Hạt: ${parts}`;
            }
            const godBtn = document.getElementById('dbg-god');
            if (godBtn && e.player) {
                godBtn.textContent = `Bất Tử: ${e.player.godMode ? 'BẬT' : 'TẮT'}`;
                godBtn.classList.toggle('active', !!e.player.godMode);
            }
        }
    }

    Eclipse.DebugPanel = DebugPanel;
})(typeof window !== 'undefined' ? window : global);
