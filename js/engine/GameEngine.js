/**
 * ============================================================================
 * GameEngine v3.2 — Core Loop, Map Roll Flow, Multi-Boss, Support Queue,
 * Combat Readability Render Order & Continue Run Save/Load
 * ============================================================================
 * Thứ tự hiển thị chiến trường ưu tiên khả năng quan sát (Combat Readability):
 * 1. Biome Floor + Map Mechanics
 * 2. Arena Effect (theo Arena Effect Opacity)
 * 3. Player Zones & Skill Effects (theo Player Skill Opacity)
 * 4. Player Projectiles
 * 5. Enemies (+15% kích thước hiển thị + Enemy Outline + hoạt ảnh bước đi)
 * 6. Boss Attack Telegraphs & Sniper Laser / Charger Aim Warnings (LUÔN RÕ!)
 * 7. Enemy Projectiles (viền sáng nổi bật, KHÔNG BAO GIỜ bị che khuất!)
 * 8. Player (luôn nổi bật rõ vị trí)
 * 9. Damage Numbers & Offscreen Boss Direction Pointers
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class GameEngine {
        constructor(canvas, uiManager, saveManager, audioManager, spriteCache) {
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d', { alpha: false });
            this.ui = uiManager;
            this.save = saveManager;
            this.audio = audioManager;
            this.sprites = spriteCache;

            this.eventBus = new Eclipse.EventBus();
            this.grid = new Eclipse.SpatialHashGrid(Eclipse.GAME_CONFIG.LIMITS.SPATIAL_CELL_SIZE);
            this.modifierSystem = new Eclipse.ModifierSystem();
            this.statusSystem = new Eclipse.StatusEffectSystem(this.eventBus);
            this.expSystem = new Eclipse.ExperienceSystem(this.eventBus);
            this.cardRollSystem = new Eclipse.CardRollSystem();
            this.synergySystem = new Eclipse.SynergySystem(this.eventBus);
            this.mutationSystem = new Eclipse.MutationSystem(this.eventBus);
            this.statsManager = new Eclipse.StatisticsManager();
            this.particles = new Eclipse.ParticleSystem();
            this.weaponSystem = new Eclipse.WeaponSystem(this.eventBus);
            this.buffSystem = new Eclipse.BuffSystem();
            this.spawnManager = new Eclipse.SpawnManager();

            // Hệ thống mới của bản cập nhật v2.0
            this.supportSystem = new Eclipse.SupportSystem();
            this.mapSystem = new Eclipse.MapSystem();
            this.arenaEffectSystem = new Eclipse.ArenaEffectSystem();
            this.tierSystem = new Eclipse.EnemyTierSystem();
            this.notifications = new Eclipse.NotificationSystem();

            this.net = null;      // Trận online đang diễn ra (null khi chơi một mình)
            this.online = null;   // Phòng chờ online

            this.player = null;
            this.enemies = [];
            this.enemyProjectiles = [];
            this.enemyHazards = [];
            this.activeBosses = [];    // Không giới hạn từ 10:00
            this.activeBoss = null;    // Boss chính đầu tiên (tương thích ngược)
            this.bossGlobalSkillCd = 0;
            this._sepScratch = [];

            // Trạng thái: MENU | MAP_ROLL | PLAYING | LEVEL_UP | SUPPORT_PICK | WEAPON_DETAILS | PAUSED | GAME_OVER
            this.state = 'MENU';
            this.stateBeforeWeaponDetails = 'PLAYING';
            this.currentClassId = 'ash_knight';
            this.survivalTime = 0;
            this.timeScale = 1;
            this.debugUsed = false;

            this.camX = 0; this.camY = 0;
            this.viewWidth = window.innerWidth;
            this.viewHeight = window.innerHeight;
            this.shakeMag = 0; this.shakeTimer = 0;
            this.hitStopTimer = 0;

            this.pendingBossRewards = 0;
            this.currentCardChoices = null;
            this.currentSupportChoices = null;
            this.currentModalIsBossReward = false;

            this.keys = Object.create(null);
            this.heldMove = Object.create(null); // Phím di chuyển đang giữ, không bị xóa khi mở bảng
            this.fps = 60;
            this.frameTimeMs = 16.6;
            this._fpsAccum = 0;
            this._fpsFrames = 0;
            this._lastTime = 0;
            this._hudTimer = 0;
            this._autoSaveTimer = 0;

            this.settings = this.save.getSettings();
            this.applySettings();
            this._bindInputs();
            this._handleResize();
        }

        applySettings() {
            this.settings = this.save.getSettings();
            this.ui.setAutoIndicator(!!this.settings.autoUltimate);
            this.audio.setEnabled(this.settings.soundEnabled);
            this._handleResize();
            this.particles.reducedEffects = !!this._lite || !!this.settings.reducedEffects || this.settings.graphicsQuality === 'low';
            this.particles.dimFlash = !!this.settings.reducedFlash;
            this.particles.showDamageNumbers = !!this.settings.showDamageNumbers;
            this.screenShakeEnabled = !!this.settings.screenShake && !this.settings.reducedMotion;
            const fpsBadge = document.getElementById('hud-fps-badge');
            if (fpsBadge) fpsBadge.classList.toggle('hidden', !this.settings.showFps);
        }

        adjustDetail(pressure){
            // Hysteresis prevents oscillation. Only adjust drawing, never the spawn or combat clocks.
            const fps=this.perfFps??this.fps, save=this.settings.frameMode==='save'||this.settings.graphicsQuality==='low';
            const lite=save || fps<44 || pressure>=395 || (this._lite && (fps<54||pressure>=290));
            const slow=fps<32||(this._slow && fps<49);
            if(this._lite!==lite||this._slow!==slow){
                this._lite=lite;this._slow=slow;
                this._handleResize();
            }
            this.particles.reducedEffects=lite||!!this.settings.reducedEffects||this.settings.graphicsQuality==='low';
        }

        toggleAutoUltimate() {
            if (this.state!=='PLAYING' || this.ui.isCharacterSheetOpen() || !this.player || this.player.dead) return;
            this.save.updateSetting('autoUltimate',!this.settings.autoUltimate);
            this.applySettings();
        }

        _updateAutoUltimate(dt) {
            this.autoUltDelay = Math.max(0,this.autoUltDelay - dt);
            const p=this.player;
            if (!this.settings.autoUltimate || this.autoUltDelay>0 || this.state!=='PLAYING' ||
                this.ui.isCharacterSheetOpen() || p.dead || p.ultimateCharge < Eclipse.GAME_CONFIG.ULTIMATE.MAX_CHARGE ||
                p.activeStormTimer>0 || this.mastery.garden>0 || this.mastery.barrage || this.mastery.spirit || this.mastery.frenzy) return;
            const radius={starcaller:483,razor_dancer:378,thorn_seer:455,chronist:340,tide_warden:300,
                hex_gunner:420,raven_shinobi:360,null_hunter:340,hon_heno:430,sun_lancer:285,ash_knight:255,storm_weaver:480,void_ranger:420,frost_sentinel:285,blood_reaper:280,necromancer:400};
            if (this.grid.findNearest(p.x,p.y,radius[p.classId]||320) && p.tryCastUltimate(this)) {
                this.autoUltDelay=.95;
            }
        }

        notify(opts) {
            return this.notifications.push(opts);
        }

        showBanner(title, sub, color) {
            this.notify({ title, desc: sub, priority: 'HIGH', color: color || '#E8BC66', icon: '✦' });
        }

        showToast(text, color) {
            this.notify({ title: text, desc: '', priority: 'LOW', color: color || '#E8BC66', icon: '•' });
        }

        _bindInputs() {
            window.addEventListener('resize', () => this._handleResize());
            document.addEventListener('visibilitychange', () => {
                if (document.hidden && this.state === 'PLAYING' && !this.net) this.pauseGame();
                const sound = this.audio.ctx;
                if (sound && !this.net) (document.hidden ? sound.suspend() : sound.resume()).catch(() => {});
            });

            window.addEventListener('keydown', (e) => {
                const code = e.code;
                if (code === 'F11') return;
                if (!e.metaKey && !e.ctrlKey) this._moveKeyDown(e);

                if (this.state === 'ENEMY_PICK') {
                    e.preventDefault();

                    return;
                }
                if (code === 'KeyT' && ['PLAYING','PAUSED'].includes(this.state)) {
                    if (!e.repeat) this.ui.toggleCharacterSheet(!(this.ui.isCharacterSheetOpen() && this.ui.charSheetTab==='tier'),'tier');
                    return;
                }
                if (this.ui.isCharacterSheetOpen() && code !== 'Escape' && code !== 'Tab') return;
                if (code==='KeyU' && this.state==='PLAYING') {
                    if (!e.repeat) this.toggleAutoUltimate();
                    return;
                }
                if (code === 'F2') {
                    e.preventDefault();
                    if (this.net) return;
                    if (this.ui && this.ui.toggleDebugPanel) this.ui.toggleDebugPanel();
                    return;
                }

                // TAB: Mở/đóng Character Stats & Settings Panel
                if (code === 'Tab') {
                    if (this.ui.isCharacterSheetOpen() || this.state === 'PLAYING' || this.state === 'PAUSED') {
                        e.preventDefault();
                        this.ui.toggleCharacterSheet();
                    }
                    return;
                }

                // ESC: Quay lại đúng trạng thái trước đó (giữ nguyên Pause nếu mở Weapon Details từ Pause!)
                if (code === 'Escape') {
                    if (this.state === 'WEAPON_DETAILS') {
                        this.closeWeaponDetails();
                        return;
                    }
                    if (this.ui.isCharacterSheetOpen()) {
                        this.ui.toggleCharacterSheet(false);
                        return;
                    }
                    if (this.state === 'PLAYING') this.pauseGame();
                    else if (this.state === 'PAUSED') this.resumeGame();
                    return;
                }

                if (this.state === 'LEVEL_UP') {
                    if (code === 'Digit1' || code === 'Numpad1') { this.selectCard(0); return; }
                    if (code === 'Digit2' || code === 'Numpad2') { this.selectCard(1); return; }
                    if (code === 'Digit3' || code === 'Numpad3') { this.selectCard(2); return; }
                    if (code === 'KeyR') { this.rerollCards(); return; }
                    return;
                }

                if (this.state === 'SUPPORT_PICK') {
                    if (code === 'Digit1' || code === 'Numpad1') { this.selectSupportChoice(0); return; }
                    if (code === 'Digit2' || code === 'Numpad2') { this.selectSupportChoice(1); return; }
                    if (code === 'Digit3' || code === 'Numpad3') { this.selectSupportChoice(2); return; }
                    return;
                }

                if (this.state === 'PLAYING') {
                    if (code === 'Space') {
                        e.preventDefault();
                        const { ix, iy } = this._getMoveInput();
                        if (this.player) this.player.tryDash(ix, iy, this);
                        return;
                    }
                    if (code === 'KeyQ') {
                        if (this.player) this.player.tryCastUltimate(this);
                        return;
                    }
                }
                this.keys[code] = true;
            });

            window.addEventListener('keyup', (e) => { this.keys[e.code] = false; this._moveKeyUp(e); });
            // Mất focus thì không nhận được keyup: nhả hết phím để nhân vật không tự chạy
            window.addEventListener('blur', () => { this.keys = Object.create(null); this.heldMove = Object.create(null); });
        }

        _handleResize() {
            this._redraw=true;
            const low = this.settings.graphicsQuality === 'low';
            const dpr = Math.min(window.devicePixelRatio || 1, low && this.player ? 0.8 : this._lite ?
                Math.max(.72,Math.min(this._slow?.82:1, Math.sqrt(1800000/(innerWidth*innerHeight)))) :
                !this.player ? 1 : ({medium:1,high:1.5,ultra:2}[this.settings.graphicsQuality] || 1));
            this.viewWidth = window.innerWidth;
            this.viewHeight = window.innerHeight;
            this.canvas.width = Math.floor(this.viewWidth * dpr);
            this.canvas.height = Math.floor(this.viewHeight * dpr);
            this.canvas.style.width = this.viewWidth + 'px';
            this.canvas.style.height = this.viewHeight + 'px';
            this._floorTile=null;
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.ctx.imageSmoothingEnabled = false;
        }

        /**
         * Bộ gõ Telex (EVKey, Unikey...) có thể nuốt phím WASD thật rồi gửi ký tự thay thế
         * dưới mã KeyA (w→ư, aa→â, as→á, dd→đ). Suy ngược ký tự đó về phím đang được nhấn.
         */
        _moveKeyDown(e) {
            const held = this.heldMove, code = e.code;
            const key = (e.key || '').toLowerCase();
            if (code === 'KeyA' && key.length === 1 && key !== 'a') {
                if (/[wsd]/.test(key)) { held['Key' + key.toUpperCase()] = true; return; }
                if (key === 'đ') { held.KeyD = true; return; }
                const marks = key.normalize('NFD').slice(1), options = [];
                if (/[\u031b\u0306]/.test(marks)) options.push('KeyW'); // móc, trăng
                if (/\u0302/.test(marks)) options.push('KeyA');          // mũ
                if (/\u0301/.test(marks)) options.push('KeyS');          // sắc
                const fresh = options.filter((c) => !held[c]);
                if (fresh.length === 1) held[fresh[0]] = true;
                if (key.charCodeAt(0) > 127) return;
            }
            if (!/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(code)) return;
            if (code === 'KeyA' && !e.repeat) this._aDown = { time: e.timeStamp, was: !!held.KeyA };
            held[code] = true;
        }

        _moveKeyUp(e) {
            const key = (e.key || '').toLowerCase();
            if (e.code === 'KeyA') {
                if (key.length === 1 && key.charCodeAt(0) > 127) return;
                if (/^[wsd]$/.test(key)) return;
                // Nhấn-nhả dưới 12ms là phím giả của bộ gõ: trả lại trạng thái trước đó
                const down = this._aDown;
                this._aDown = null;
                if (down && e.timeStamp - down.time < 12) { this.heldMove.KeyA = down.was; return; }
            }
            this.heldMove[e.code] = false;
        }

        _getMoveInput() {
            let ix = 0, iy = 0;
            const held = this.heldMove;
            if (held['KeyW'] || held['ArrowUp']) iy -= 1;
            if (held['KeyS'] || held['ArrowDown']) iy += 1;
            if (held['KeyA'] || held['ArrowLeft']) ix -= 1;
            if (held['KeyD'] || held['ArrowRight']) ix += 1;
            return { ix, iy };
        }

        // ==================== LUỒNG BẮT ĐẦU: ROLL MAP -> ENTER ARENA ====================

        /**
         * Bắt đầu lượt chơi mới: Roll Map ngẫu nhiên trước -> chạy hoạt ảnh Map Roll ->
         * Chỉ bắt đầu đồng hồ, spawn quái & Boss sau khi người chơi nhấn ENTER ARENA!
         */
        beginNewRunWithMapRoll(classId, skipRollModal) {
            if (this.online && this.online.intercept(classId)) return;
            this.audio.init();
            this.currentClassId = classId || this.currentClassId || 'ash_knight';
            this.save.clearActiveRun();
            this.mapSystem.reset();
            const chosenMap = this.mapSystem.rollNewMap();
            this.save.markMapDiscovered(chosenMap.id);

            if (skipRollModal) {
                this._enterArenaNow(false);
            } else {
                this.state = 'MAP_ROLL';
                this.ui.showMapRollModal(chosenMap, () => this._enterArenaNow(false));
            }
        }

        /** Bắt đầu trận chiến trực tiếp (dùng nội bộ sau ENTER ARENA hoặc Continue) */
        startRun(classId) {
            // Chơi lại cùng nhân vật vẫn phải Roll Map mới theo spec XII!
            this.beginNewRunWithMapRoll(classId || this.currentClassId, false);
        }

        /** Bắt đầu trận online: không đụng tới lượt chơi một mình đã lưu */
        startOnlineRun(net, o) {
            this.audio.init();
            this.net = net;
            this.currentClassId = o.classId || this.currentClassId;
            this.mapSystem.reset();
            this.mapSystem.setMap(o.map, o.seed);
            this.save.markMapDiscovered(this.mapSystem.mapId);
            this._enterArenaNow(false);
            this.survivalTime = this.joinTime = o.time;
            this.tierSystem.setTime(o.time);
            this.player.x = this.camX = o.x;
            this.player.y = this.camY = o.y;
            // Vào trận giữa chừng: nhận cấp gần bằng cả đội
            while (this.expSystem.level < o.level) this.expSystem.addExp(this.expSystem.requiredExp - this.expSystem.exp + 0.01, 1, o.time);
        }

        finishOnlineRun() {
            this.ui.toggleCharacterSheet(false);
            this._recordOnlineRun(() => this.triggerGameOver());
        }

        /** Trận đấu nhau không ghi kỷ lục sinh tồn; kết quả hiện ngay ở phòng chờ */
        finishDuel(ranking) {
            this.ui.toggleCharacterSheet(false);
            this.online.showResult(ranking);
        }

        _recordOnlineRun(record) {
            const solo = this.save.getActiveRun();
            record();
            if (solo) this.save.saveActiveRun(solo); // recordRun xóa lượt đang lưu; đây là lượt chơi một mình
        }

        _enterArenaNow(isContinue, snap = null) {
            this.eventBus.clear();
            this.grid.clear();
            this.particles.clear();
            this.notifications.reset();

            this.enemies.length = 0;
            this.enemyProjectiles.length = 0;
            this.enemyHazards.length = 0;
            this.activeBosses.length = 0;
            this.activeBoss = null;
            this.bossGlobalSkillCd = 0;
            this.pendingBossRewards = 0;
            this.currentCardChoices = null;
            this.currentSupportChoices = null;
            this.shakeMag = 0; this.shakeTimer = 0; this.hitStopTimer = 0;
            this.keys = Object.create(null);

            if (!isContinue) {
                this.expSystem.reset();
                this.cardRollSystem.reset();
                this.synergySystem.reset();
                this.mutationSystem.reset();
                this.statsManager.reset();
                this.buffSystem.reset();
                this.spawnManager.reset();
                this.supportSystem.reset();
                this.arenaEffectSystem.reset();
                this.tierSystem.reset();
                this.survivalTime = 0;
                this.timeScale = 1;
                this.debugUsed = false;

                this.player = new Eclipse.Player(
                    this.currentClassId, this.modifierSystem, this.buffSystem,
                    this.synergySystem, this.eventBus, this.arenaEffectSystem
                );
                this.weaponSystem.initClassWeapon(this.player.classData.weaponId);
                this.supportSystem.ensureWeaponSockets(this.player.classData.weaponId);
            }

            this.joinTime = 0; // Vào trận online muộn: chỉ tính thời gian tự mình sống sót
            this.cardRollSystem.save=this.save;
            this.cardRollSystem.pinOffered=!!snap?.pinOffered;
            this.player.heirHits=snap?.heirHits||0;
            this.mastery = new Eclipse.ClassMechanics(this.player, snap?.mastery);
            this.autoUltDelay=snap?.autoUltDelay||0;
            this._registerCombatEvents();

            // Mở màn mật độ cao hơn 50% (22 quái xung quanh rìa màn hình)
            const tm = this.tierSystem.getTierModifiers();
            this.bossTurn = null;
            if (snap) {
                this.pendingBossRewards = snap.pendingBossRewards || 0;
                this.bossGlobalSkillCd = snap.bossGlobalSkillCd || 0;
                for (const raw of snap.bosses || []) {
                    const boss = Eclipse.Boss.restore(raw, tm);
                    if (boss) {
                        this.activeBosses.push(boss);
                        this.enemies.push(boss);
                    }
                }
                this.activeBoss = this.activeBosses[0] || null;
                this.enemyHazards.push(...(snap.hazards || []).map(h => ({...h})));
                this.enemyProjectiles.push(...(snap.hostileProjectiles || []).map(p=>({...p})));
            }
            const initCount = this.net?.isClient || this.net?.duel ? 0 : isContinue ? 18 : 22;
            for (let i = 0; i < initCount; i++) {
                const pos = this.spawnManager._getOffscreenPosition(this.player, this.viewWidth, this.viewHeight, 45);
                const typeId = this.spawnManager._pickEnemyType(this.survivalTime);
                this.enemies.push(new Eclipse.Enemy(typeId, pos.x, pos.y, this.survivalTime / 60, false, this.mutationSystem, false, tm));
            }

            this.camX = this.player.x;
            this.camY = this.player.y;
            this.state = 'PLAYING';
            this.ui.showGameplayHUD();
            this.ui.updateHUD(this);
            this.notify({
                title: `${this.mapSystem.mapDef.name} — ${this.mapSystem.mapDef.viName}`,
                desc: this.mapSystem.mapDef.mechanicName,
                priority: 'MEDIUM', color: this.mapSystem.mapDef.color, icon: '🗺'
            });
            this.saveCurrentRunSnapshot();
        }

        // ==================== CONTINUE RUN SAVE & RESTORE ====================

        saveCurrentRunSnapshot() {
            if (!this.player || this.player.dead || this.net) return;
            const snapshot = {
                classId: this.currentClassId,
                mastery: this.mastery?.exportState(),
                pinOffered:this.cardRollSystem.pinOffered,heirHits:this.player.heirHits,
                autoUltDelay:this.autoUltDelay,
                survivalTime: this.survivalTime,
                debugUsed: this.debugUsed,
                player: {
                    x: this.player.x, y: this.player.y,
                    hp: this.player.hp, shield: this.player.shield,
                    rage: this.player.rage, souls: this.player.souls, rhythmHits:this.player.rhythmHits, sapCooldown:this.player.sapCooldown,
                    ultimateCharge: this.player.ultimateCharge,
                    dashCooldownTimer:this.player.dashCooldownTimer,
                    dashPostBoostTimer:this.player.dashPostBoostTimer,
                    permanentIncreasedDamage: this.player.permanentIncreasedDamage,
                    ascensionBonuses: { ...this.player.ascensionBonuses },
                    revivesUsed: this.player.revivesUsed
                },
                weapons: this.weaponSystem.getAll().map((w) => ({ id: w.id, level: w.level, locked: w.locked, cooldownTimer: w.cooldownTimer })),
                buffs: this.buffSystem.getAll().map((b) => ({ id: b.id, level: b.level })),
                supports: this.supportSystem.exportState(),
                synergies: this.synergySystem.exportState(),
                map: this.mapSystem.exportState(),
                arena: this.arenaEffectSystem.exportState(),
                pendingBossRewards:this.pendingBossRewards, tier: this.tierSystem.exportState(),
                bosses:this.activeBosses.filter(b => !b.dead).map(b => b.exportState()),
                bossGlobalSkillCd:this.bossGlobalSkillCd,
                hazards:this.enemyHazards.map(h => ({...h})),
                hostileProjectiles:this.enemyProjectiles.map(p=>({...p})),
                mutations:this.mutationSystem.exportState(),
                exp: this.expSystem.exportState(),
                spawn: this.spawnManager.exportState(),
                rerolls: this.cardRollSystem.rerolls,
                legendaries: this.cardRollSystem.legendariesReceived,
                kills: this.statsManager.kills,
                eliteKills: this.statsManager.eliteKills,
                bossKills: this.statsManager.bossKills
            };
            this.save.saveActiveRun(snapshot);
        }

        /** Continue lượt chơi đã lưu — KHÔNG Roll lại Map, KHÔNG Roll lại Arena Effect, KHÔNG nhân đôi Support! */
        continueSavedRun() {
            const snap = this.save.getActiveRun();
            if (!snap) return false;
            this.audio.init();
            this.currentClassId = snap.classId;
            this.survivalTime = snap.survivalTime || 0;
            this.debugUsed = !!snap.debugUsed;
            this.timeScale = 1;

            this.mapSystem.importState(snap.map);
            this.arenaEffectSystem.importState(snap.arena);
            this.tierSystem.importState(snap.tier, snap.exp?.level);
            this.tierSystem.setTime(this.survivalTime);
            this.expSystem.importState(snap.exp);
            this.spawnManager.importState(snap.spawn);
            this.supportSystem.importState(snap.supports);
            this.mutationSystem.importState(snap.mutations);

            this.buffSystem.reset();
            (snap.buffs || []).forEach((b) => this.buffSystem.addOrUpgrade(b.id, b.level));

            this.weaponSystem.reset();
            (snap.weapons || []).forEach((w) => {
                this.weaponSystem.addOrUpgrade(w.id, w.level, w.locked);
                if (this.weaponSystem.map[w.id]) this.weaponSystem.map[w.id].cooldownTimer = w.cooldownTimer || 0.2;
            });

            this.synergySystem.importState(snap.synergies);
            this.cardRollSystem.reset();
            this.cardRollSystem.rerolls = snap.rerolls != null ? snap.rerolls : 3;
            this.cardRollSystem.legendariesReceived = snap.legendaries || 0;

            this.statsManager.reset();
            this.statsManager.kills = snap.kills || 0;
            this.statsManager.eliteKills = snap.eliteKills || 0;
            this.statsManager.bossKills = snap.bossKills || 0;

            this.player = new Eclipse.Player(
                this.currentClassId, this.modifierSystem, this.buffSystem,
                this.synergySystem, this.eventBus, this.arenaEffectSystem
            );
            if (snap.player) {
                this.player.x = snap.player.x || 0;
                this.player.y = snap.player.y || 0;
                this.player.permanentIncreasedDamage = snap.player.permanentIncreasedDamage || 0;
                this.player.ascensionBonuses = { ...this.player.ascensionBonuses, ...(snap.player.ascensionBonuses || {}) };
                this.player.revivesUsed = snap.player.revivesUsed || 0;
                this.player.rage = snap.player.rage || 0;
                this.player.rhythmHits = snap.player.rhythmHits || 0;
                this.player.sapCooldown = snap.player.sapCooldown || 0;
                this.player.souls = snap.player.souls || 0;
                this.player.ultimateCharge = snap.player.ultimateCharge || 0;
                this.player.dashCooldownTimer = snap.player.dashCooldownTimer || 0;
                this.player.dashPostBoostTimer = snap.player.dashPostBoostTimer || 0;
                this.player.recalculateStats();
                this.player.hp = Math.min(this.player.stats.maxHp, snap.player.hp || this.player.stats.maxHp);
                this.player.shield = Math.min(this.player.stats.maxShield, snap.player.shield || 0);
            }

            this._enterArenaNow(true, snap);
            this._checkRewardQueue();
            return true;
        }

        // ==================== WEAPON DETAILS PANEL (CHUỘT PHẢI) ====================

        openWeaponDetails(weaponId) {
            if (!this.player || !this.weaponSystem.map[weaponId]) return;
            if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;
            this.stateBeforeWeaponDetails = this.state;
            this.state = 'WEAPON_DETAILS';
            this.keys = Object.create(null);
            this.ui.showWeaponDetailsModal(weaponId, this);
        }

        closeWeaponDetails() {
            if (this.state !== 'WEAPON_DETAILS') return;
            this.ui.hideWeaponDetailsModal();
            // Bảo toàn trạng thái Pause nếu người chơi mở từ Pause!
            this.state = this.stateBeforeWeaponDetails === 'PAUSED' ? 'PAUSED' : 'PLAYING';
            this.player.recalculateStats();
            this.synergySystem.evaluate(this.weaponSystem, this.buffSystem, this, this.supportSystem);
            this.ui.updateHUD(this);
        }

        // ==================== COMBAT EVENTS ====================

        _registerCombatEvents() {
            if(this.player.classId==='razor_dancer')this.eventBus.on('OnStatusApplied',({enemy,statusType})=>{
                if(statusType==='ignite'||statusType==='shock'||statusType==='freeze')this.mastery.mark(this,enemy,true);
            },'lunar_brand');
            this.eventBus.on('OnLevelUp', () => {
                this.player.permanentIncreasedDamage += Eclipse.GAME_CONFIG.LEVEL_UP_INC_DMG;
                this.player.recalculateStats();
                this.player.heal(this.player.stats.maxHp * Eclipse.GAME_CONFIG.LEVEL_UP_HEAL_PCT);
                this.particles.spawnShockwave(this.player.x, this.player.y, 175, '#E8BC66', 0.45, 7);
                this.audio.playLevelUp();
            }, 'core_levelup');

            this.eventBus.on('OnCriticalHit', (ev) => {
                if (this.player.critChargeCd <= 0) {
                    this.player.critChargeCd = Eclipse.GAME_CONFIG.ULTIMATE.CRIT_CHARGE_COOLDOWN;
                    if (this.player.addUltimateCharge(Eclipse.GAME_CONFIG.ULTIMATE.PER_CRIT) && !this.settings.autoUltimate) {
                        this.audio.playUltimateReady();
                        this.notify({ title: 'ULTIMATE ĐÃ SẴN SÀNG! [Q]', desc: this.player.classData.ultimateName, priority: 'MEDIUM', color: this.player.classData.color, icon: '☀' });
                    }
                }
                if (this.synergySystem.isActive('divine_punishment') && ev.enemy && !ev.enemy.dead && Math.random() < 0.28) {
                    const ex = ev.enemy.x, ey = ev.enemy.y;
                    this.particles.spawnSkyStrike(ex, ey, '#FFD166', 24, 380, 0.25);
                    this.particles.spawnShockwave(ex, ey, 65 * this.player.stats.areaOfEffect, '#FFD166', 0.24, 4);
                    const hits = this.grid.queryRadius(ex, ey, 65 * this.player.stats.areaOfEffect, []);
                    for (let i = 0; i < hits.length; i++) {
                        this.dealPlayerHit(hits[i], { weaponId: 'solar_beam', weaponDamage: 28 + this.expSystem.level * 2.5, skillMultiplier: 1.1, damageType: 'fire', _triggerChain: ev._triggerChain });
                    }
                }
                if (this.synergySystem.isActive('execution_protocol') && ev.enemy && !ev.enemy.dead && !ev.enemy.isBoss && !ev.enemy.isElite) {
                    const thresh = this.synergySystem.isAwakened('execution_protocol') ? 0.15 : 0.10;
                    if (ev.enemy.hp > 0 && ev.enemy.hp <= ev.enemy.maxHp * thresh) {
                        const rem = ev.enemy.hp;
                        ev.enemy.hp = 0;
                        this.statsManager.recordEffectiveDamage(this.survivalTime, rem, ev.weaponId || 'synergy', rem);
                        this.particles.spawnDamageNumber(ev.enemy.x, ev.enemy.y - 16, rem, true, '#DC3657', 'EXECUTE!');
                        this._handleEnemyDeath(ev.enemy, ev._triggerChain, ev.weaponId);
                    }
                }
            }, 'core_crit');

            this.eventBus.on('OnKill', (ev) => {
                const enemy = ev.enemy;
                if (!enemy) return;

                if (this.player.classId==='thorn_seer' && enemy.statuses?.poison.stacks.length && this.player.sapCooldown<=0) {
                    this.player.heal(2);this.player.sapCooldown=.25;
                }
                const newTier = this.statsManager.recordKill(enemy.isElite, enemy.isBoss, ev.killerWeaponId, this.survivalTime);
                if (newTier) {
                    this.notify({ title: `${this.statsManager.comboCount} KILLS — ${newTier.label}!`, desc: '', priority: 'LOW', color: newTier.color, icon: '🔥', dedupeKey: 'combo_' + newTier.label });
                }

                // EXP theo thời gian sống (bảo toàn EXP dư, không mất!)
                let expReward = enemy.expValue || 7;
                if (enemy.isElite && this.synergySystem.isActive('fortune_hunter') && Math.random() < 0.60) {
                    expReward *= 2;
                    this.player.addUltimateCharge(15);
                }
                // Giới hạn EXP Boss để tăng tần suất Boss không làm tăng cấp mất kiểm soát
                if (enemy.isBoss) {
                    const maxBossExp = Math.round(this.expSystem.requiredExp * Eclipse.GAME_CONFIG.ENEMY_SCALING.bossExpCapRatio);
                    expReward = Math.min(expReward, maxBossExp);
                }
                this.expSystem.addExp(expReward, this.player.stats.expGain, this.survivalTime);
                this.expSystem.spawnVisualOrb(enemy.x, enemy.y, enemy.isElite, enemy.isBoss, expReward);

                // P11 RAVEN WINGS: Hạ quái từ xa tích năng lượng hút tinh thể EXP gần!
                if (this.player.stats.ravenWingsLv > 0 && Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y) > 220) {
                    this.player.ravenKillCharges++;
                    if (this.player.ravenKillCharges >= 5) {
                        this.player.ravenKillCharges = 0;
                        this.expSystem.magnetAllOrbs(this.player.x, this.player.y, 480);
                    }
                }

                const ultGain = enemy.isBoss ? 25 : (enemy.isElite ? 7 : Eclipse.GAME_CONFIG.ULTIMATE.PER_KILL);
                if (this.player.addUltimateCharge(ultGain) && !this.settings.autoUltimate) {
                    this.audio.playUltimateReady();
                    this.notify({ title: 'ULTIMATE ĐÃ SẴN SÀNG! [Q]', desc: this.player.classData.ultimateName, priority: 'MEDIUM', color: this.player.classData.color, icon: '☀' });
                }

                if (this.player.classId === 'necromancer' && Math.random() < 0.32) this.player.addSoul(enemy.isElite ? 3 : 1);

                // Map 09 Spore Garden Bloom progress
                this.mapSystem.onEnemyKilled(enemy, this);

                // Weapon Support Kill Triggers (S40 Explosive Execution & S30 Elemental Proliferation)
                this.weaponSystem.onWeaponKill(enemy, ev.killerWeaponId, this, ev.isExecBlast);

                // Frost Shatter, Blood Moon, Death Blossom
                const isFrozen = enemy.statuses && enemy.statuses.freeze && enemy.statuses.freeze.time > 0;
                if (isFrozen && (this.player.classId === 'frost_sentinel' || this.synergySystem.isActive('frozen_apocalypse'))) {
                    const shatterR = (this.synergySystem.isActive('frozen_apocalypse') ? 130 : 88) * this.player.stats.areaOfEffect;
                    this.particles.spawnFrostShatter(enemy.x, enemy.y, shatterR);
                    const near = this.grid.queryRadius(enemy.x, enemy.y, shatterR, []);
                    for (let i = 0; i < near.length; i++) {
                        if (near[i].id === enemy.id) continue;
                        this.dealPlayerHit(near[i], { weaponId: 'shatter', weaponDamage: 22 + this.expSystem.level * 2.2, skillMultiplier: 1.0, damageType: 'cold', status: { type: 'freeze', buildup: 40, freezeDuration: 1.5 }, _triggerChain: ev._triggerChain });
                    }
                }

                const isBleeding = enemy.statuses && enemy.statuses.bleeding && enemy.statuses.bleeding.stacks.length > 0;
                if (isBleeding && this.synergySystem.isActive('blood_moon')) {
                    const r = 95 * this.player.stats.areaOfEffect;
                    this.particles.spawnShockwave(enemy.x, enemy.y, r, '#DC3657', 0.28, 4);
                    this.player.heal(this.player.stats.maxHp * 0.015);
                    const near = this.grid.queryRadius(enemy.x, enemy.y, r, []);
                    for (let i = 0; i < near.length; i++) {
                        if (near[i].id !== enemy.id) this.dealPlayerHit(near[i], { weaponId: 'blood_spear', weaponDamage: 20 + this.expSystem.level * 1.8, skillMultiplier: 1.0, damageType: 'physical', _triggerChain: ev._triggerChain });
                    }
                }

                const poisonStacks = enemy.statuses && enemy.statuses.poison ? enemy.statuses.poison.stacks : [];
                if (poisonStacks.length > 0 && this.synergySystem.isActive('death_blossom')) {
                    const near = this.grid.queryRadius(enemy.x, enemy.y, 140 * this.player.stats.areaOfEffect, []);
                    let spread = 0;
                    for (let i = 0; i < near.length && spread < 4; i++) {
                        if (near[i].id === enemy.id || near[i].dead) continue;
                        spread++;
                        this.statusSystem.applyStatus(near[i], 'poison', { dps: poisonStacks[poisonStacks.length - 1].dps, duration: 4.5, durationMult: this.player.stats.duration, magnitude: this.player.stats.statusMagnitude, weaponId: 'venom_cloud' });
                    }
                }

                if (!enemy.isSplitChild && !enemy.isBoss) {
                    if (enemy.behavior === 'splitter') {
                        for (let s = 0; s < (enemy.def.splitCount || 3); s++) {
                            const ang = (s * Math.PI * 2) / 3;
                            this.spawnManager.spawnSpecificEnemy('hollow', enemy.x + Math.cos(ang) * 18, enemy.y + Math.sin(ang) * 18, false, this, true);
                        }
                    } else if (enemy.traits && enemy.traits.has('death_split') && Math.random() < 0.18) {
                        for (let s = 0; s < 2; s++) {
                            const ang = Math.random() * Math.PI * 2;
                            this.spawnManager.spawnSpecificEnemy(enemy.typeId, enemy.x + Math.cos(ang) * 16, enemy.y + Math.sin(ang) * 16, false, this, true);
                        }
                    }
                }

                if (enemy.traits && enemy.traits.has('last_revenge') && !enemy.isSplitChild && Math.random() < 0.35) {
                    this.spawnEnemyHazard({ kind: 'delayed_ring', x: enemy.x, y: enemy.y, radius: 68, timer: 0.8, maxTimer: 0.8, damage: enemy.damage * 1.4, color: '#FF9F2E', sourceName: 'Last Revenge' });
                }
                if (enemy.traits && enemy.traits.has('burning_ground') && !enemy.isSplitChild && Math.random() < 0.22) {
                    this.spawnEnemyHazard({ kind: 'enemy_fire', x: enemy.x, y: enemy.y, radius: 52, timer: 3.0, maxTimer: 3.0, tickTimer: 0.45, damage: enemy.damage * 0.55, color: '#FF623D', sourceName: 'Burning Ground' });
                }

                this.spawnManager.onEnemyKilled(enemy, this);
            }, 'core_kill');

            this.eventBus.on('OnBossKilled', (ev) => {
                const boss = ev.boss;
                this.activeBosses = this.activeBosses.filter((b) => b.id !== boss.id && !b.dead);
                this.activeBoss = this.activeBosses[0] || null;

                this.audio.playBossDeath();
                this.hitStopTimer = 0.12;
                this.addScreenShake(12, 0.45);
                this.particles.spawnShockwave(boss.x, boss.y, 340, '#E8BC66', 0.65, 12);
                this.particles.spawnBurst(boss.x, boss.y, boss.color, 45, 100, 360, 4, 9, 0.4, 0.85);

                this.player.heal(this.player.stats.maxHp * 0.30);
                this.cardRollSystem.rerolls += 1;
                this.pendingBossRewards += 1;

                // Boss đầu tiên của mỗi Enemy Tier thưởng thêm 1 lượt chọn Weapon Support!
                const gotSupport = this.supportSystem.onBossKilledForTier(boss.spawnTier || this.tierSystem.currentTier.tier);

                this.notify({
                    title: `ĐÃ HẠ GỤC ${boss.name}!`,
                    desc: `+30% HP • +1 Reroll • Thẻ Đặc Biệt (Rare+)${gotSupport ? ' • +1 Weapon Support!' : ''}`,
                    priority: 'CRITICAL', color: '#E8BC66', icon: '👑', duration: 5.0
                });
            }, 'core_boss_kill');
        }

        // ==================== DEAL DAMAGE ====================

        dealPlayerHit(enemy, opts) {
            if (!enemy || enemy.dead || enemy._dying || enemy.untargetable) return null;
            const p=this.player;
            let extra=opts.extraMoreMultipliers;
            const legacy=Eclipse.WEAPON_MAP[opts.weaponId]?.legacy;
            if(legacy)Eclipse.LegacyCombat.signature(this,p,enemy,opts);
            if(p.stats.vows){
                const mul=Eclipse.LegacyCombat.bonus(p,enemy,opts,this,legacy);
                if(mul>1)extra=[...(extra||[]),mul];
            }
            if (p.classId==='starcaller' && enemy.statuses?.ignite.time>0) extra=[...(extra||[]),1.25];
            if (p.classId==='sun_lancer' && enemy.hp>=enemy.maxHp*.75) extra=[...(extra||[]),1.35];
            if (p.classId==='chronist' && ++p.rhythmHits>=8) {
                p.rhythmHits=0;
                p.dashCooldownTimer=Math.max(0,p.dashCooldownTimer-.5);
            }
            const result = Eclipse.DamageCalculator.calculateHit({
                stats: this.player.stats,
                weaponDamage: opts.weaponDamage, forceCrit:opts.forceCrit,
                skillMultiplier: opts.skillMultiplier,
                damageType: opts.damageType,
                conversionFromPhysical: opts.conversionFromPhysical,
                extraCritChance: (opts.extraCritChance||0)+(p.classId==='razor_dancer' && p.dashPostBoostTimer>0 ? .25 : 0),
                extraMoreMultipliers: extra,
                extraArmorPen: opts.extraArmorPen,
                ignoreFrontShield: opts.ignoreFrontShield,
                hitFromX: opts.hitFromX,
                hitFromY: opts.hitFromY,
                archiveMarkActive: this.mapSystem.archiveMarkTimer > 0,
                enemy
            });

            let remaining = result.damage;
            if (enemy.shield > 0) {
                const abs = Math.min(enemy.shield, remaining);
                enemy.shield -= abs;
                remaining -= abs;
            }

            const effectiveDmg = Math.min(enemy.hp, remaining) + (result.damage - remaining);
            enemy.hp -= remaining;
            enemy.hitFlash = 0.10;
            enemy.hitsTakenCount = (enemy.hitsTakenCount || 0) + 1;

            this.statsManager.recordEffectiveDamage(this.survivalTime, effectiveDmg, opts.weaponId, result.damage, true);
            this.mutationSystem.recordPlayerDamageType(result.damageType, effectiveDmg);

            this.player.applyLifeLeech(effectiveDmg);
            if (this.player.stats.rageEnabled) {
                const prevRage = Math.floor(this.player.rage);
                this.player.addRage(1);
                if (Math.floor(this.player.rage) !== prevRage) this.player.recalculateStats();
            }

            if (!enemy.mate && (enemy.isBoss || enemy.isElite)) {
                const gain = enemy.isBoss ? Eclipse.GAME_CONFIG.ULTIMATE.PER_BOSS_HIT : Eclipse.GAME_CONFIG.ULTIMATE.PER_ELITE_HIT;
                if (this.player.addUltimateCharge(gain) && !this.settings.autoUltimate) {
                    this.audio.playUltimateReady();
                    this.notify({ title: 'ULTIMATE ĐÃ SẴN SÀNG! [Q]', desc: this.player.classData.ultimateName, priority: 'MEDIUM', color: this.player.classData.color, icon: '☀' });
                }
            }

            const dmgCol = Eclipse.DAMAGE_TYPE_COLORS[result.damageType] || '#ECEFF7';
            if (!enemy.mate) this.particles.spawnDamageNumber(enemy.x, enemy.y - enemy.radius, result.damage, result.isCrit, dmgCol);
            if (result.isCrit) {
                this.audio.playCrit();
                // Contact flash carries crit feedback without freezing the simulation on rapid hits.
            }

            if (opts.status && !enemy.dead) {
                this.statusSystem.applyStatus(enemy, opts.status.type, {
                    ...opts.status, durationMult: this.player.stats.duration,
                    magnitude: this.player.stats.statusMagnitude, weaponId: opts.weaponId
                });
            }

            if (enemy.traits && enemy.traits.has('reflective_shell') && enemy.hitsTakenCount % 6 === 0 && !enemy.dead) {
                const dx = this.player.x - enemy.x, dy = this.player.y - enemy.y, d = Math.hypot(dx, dy) || 1;
                this.spawnEnemyProjectile(enemy.x, enemy.y, (dx / d) * 230, (dy / d) * 230, enemy.damage * 0.8, '#E8BC66', 6, 'Reflective Shell');
            }

            const basePayload = { enemy, damage: result.damage, effectiveDamage: effectiveDmg, isCrit: result.isCrit, weaponId: opts.weaponId, _triggerChain: opts._triggerChain };
            this.eventBus.emit('OnHit', { ...basePayload, triggerTag: 'hit_' + (opts.weaponId || 'generic') });
            if (result.isCrit) this.eventBus.emit('OnCriticalHit', { ...basePayload, triggerTag: 'crit_' + (opts.weaponId || 'generic') });

            if (enemy.hp <= 0 && !enemy.dead) {
                this._handleEnemyDeath(enemy, opts._triggerChain, opts.weaponId, opts.isExecBlast);
            }
            return result;
        }

        applyRawDoTDamage(enemy, dmg, dmgType, weaponId) {
            if (!enemy || enemy.dead || enemy._dying || dmg <= 0) return;
            const effectiveDmg = Math.min(enemy.hp, dmg);
            enemy.hp -= dmg;
            this.statsManager.recordEffectiveDamage(this.survivalTime, effectiveDmg, weaponId, dmg, false);
            this.mutationSystem.recordPlayerDamageType(dmgType, effectiveDmg);
            this.player.applyLifeLeech(effectiveDmg * 0.5);
            if (enemy.hp <= 0 && !enemy.dead) this._handleEnemyDeath(enemy, null, weaponId, false);
        }

        _handleEnemyDeath(enemy, triggerChain, killerWeaponId, isExecBlast) {
            if (enemy.dead) return;
            const net = this.net;
            if (enemy.mate) { net.duel.collect(enemy); return; } // Đối thủ chỉ gục khi máy của họ xác nhận
            if (net?.isClient && net.replaying !== enemy) { net.markDying(enemy, killerWeaponId, !!isExecBlast); return; }
            if (!enemy.isBoss && !enemy.hasResurrected && enemy.traits && enemy.traits.has('resurrection') && Math.random() < 0.15) {
                enemy.hasResurrected = true;
                enemy.hp = enemy.maxHp * 0.40;
                this.particles.spawnShockwave(enemy.x, enemy.y, 44, '#B875FF', 0.3, 3);
                this.particles.spawnDamageNumber(enemy.x, enemy.y - 14, 0, false, '#B875FF', 'HỒI SINH');
                return;
            }
            enemy.dead = true;
            if (net) net.onKill(enemy);
            this.particles.spawnBurst(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 34 : (enemy.isElite ? 16 : 6), 45, 170, 2.5, 5.5, 0.2, 0.45);
            if (enemy.isBoss) this.eventBus.emit('OnBossKilled', { boss: enemy, _triggerChain: triggerChain, triggerTag: 'boss_killed' });
            this.eventBus.emit('OnKill', { enemy, killerWeaponId, isExecBlast: !!isExecBlast, _triggerChain: triggerChain, triggerTag: 'enemy_killed' });
        }

        spawnEnemyProjectile(x, y, vx, vy, damage, color, radius, sourceName) {
            if (this.enemyProjectiles.length >= Eclipse.GAME_CONFIG.LIMITS.MAX_ENEMY_PROJECTILES) this.enemyProjectiles.shift();
            this.enemyProjectiles.push({ x, y, vx, vy, damage, color: color || '#70DD78', radius: radius || 6, life: 3.8, sourceName: sourceName || 'Đạn quái vật' });
        }

        spawnEnemyHazard(hazard) {
            if (this.enemyHazards.length > 64) this.enemyHazards.shift();
            this.enemyHazards.push(hazard);
        }

        _updateEnemyProjectilesAndHazards(dt) {
            const p = this.player;
            for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
                const ep = this.enemyProjectiles[i];
                ep.life -= dt; ep.x += ep.vx * dt; ep.y += ep.vy * dt;
                if (this.mastery.absorb(ep)) { this.enemyProjectiles.splice(i,1); continue; }
                if (ep.life <= 0) { this.enemyProjectiles.splice(i, 1); continue; }
                const hitR = ep.radius + p.radius - 2;
                if (!p.dead && (p.x - ep.x) ** 2 + (p.y - ep.y) ** 2 <= hitR * hitR) {
                    p.takeDamage(ep.damage, false, ep.sourceName, null, this);
                    this.enemyProjectiles.splice(i, 1);
                }
            }

            for (let i = this.enemyHazards.length - 1; i >= 0; i--) {
                const h = this.enemyHazards[i];
                h.timer -= dt;
                if (h.kind === 'delayed_ring') {
                    if (h.timer <= 0) {
                        this.audio.playExplosion();
                        if (h.sky === 'meteor') this.particles.impact(h.x,h.y,h.radius,'fire','#ff5933');
                        else if (h.sky === 'sword') this.particles.impact(h.x,h.y,h.radius,'star','#ffd780');
                        else if (h.applySlow) this.particles.impact(h.x,h.y,h.radius,'ice','#86ecff');
                        this.particles.spawnShockwave(h.x, h.y, h.radius, h.color, 0.35, 6);
                        if (Math.hypot(p.x - h.x, p.y - h.y) <= h.radius + p.radius - 4) {
                            p.takeDamage(h.damage, false, h.sourceName, null, this);
                            if (h.applySlow) { p.slowTimer = 2.5; p.slowFactor = 0.38; }
                        }
                        if (h.leaveFire) this.spawnEnemyHazard({ local: true, kind: 'enemy_fire', x: h.x, y: h.y, radius: h.radius * 0.85, timer: 3.5, maxTimer: 3.5, tickTimer: 0.4, damage: h.damage * 0.35, color: '#FF623D', sourceName: h.sourceName });
                        this.enemyHazards.splice(i, 1);
                    }
                } else if (h.kind === 'enemy_fire') {
                    h.tickTimer -= dt;
                    if (h.tickTimer <= 0) {
                        h.tickTimer = 0.45;
                        if (Math.hypot(p.x - h.x, p.y - h.y) <= h.radius) p.takeDamage(h.damage, false, h.sourceName, null, this);
                    }
                    if (h.timer <= 0) this.enemyHazards.splice(i, 1);
                } else if (h.kind === 'enemy_black_hole') {
                    const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy) || 1;
                    if (!p.dead && d < h.radius * 1.4 && p.dashTimer <= 0) { p.x += (dx / d) * 110 * dt; p.y += (dy / d) * 110 * dt; }
                    h.tickTimer -= dt;
                    if (h.tickTimer <= 0) { h.tickTimer = 0.45; if (d <= h.radius * 0.65) p.takeDamage(h.damage, false, h.sourceName, null, this); }
                    if (h.timer <= 0) this.enemyHazards.splice(i, 1);
                }
            }
        }

        // ==================== REWARD QUEUE: BOSS CARD -> SUPPORT PICK -> LEVEL UP ====================

        _checkRewardQueue() {
            if (this.state !== 'PLAYING' || (this.net && !this.net.canAct)) return;
            // Không bao giờ mở 2 cửa sổ nâng cấp chồng lên nhau!
            // Each hero reward precedes its milestone, even when one kill grants several levels.
            if (!this.net?.isClient && !this.net?.duel && this.expSystem.level - this.expSystem.pendingLevelUps >= this.tierSystem.nextEdictLevel) {
                if (this.net) { // Thế giới chung không dừng lại: rút buff ngay, không mở vòng quay
                    this.tierSystem.roll();
                    this._announceEdict(this.tierSystem.resolveRoll(this.enemies));
                    return;
                }
                this.state = 'ENEMY_PICK';
                this.keys = Object.create(null);
                this.spin={t:0,duration:this.settings.reducedMotion?.08:2.05,
                    winner:this.tierSystem.roll(),revealed:false};
                this.ui.showEdicts(this.spin.winner);
                this.saveCurrentRunSnapshot();
                return;
            }
            if (this.pendingBossRewards > 0) {
                this.pendingBossRewards--;
                this.currentModalIsBossReward = true;
                this._openCardSelection({ minRarityRank: 2 });
                return;
            }
            if (this.supportSystem.consumePendingPick()) {
                this._openSupportSelection();
                return;
            }
            if (this.expSystem.consumePendingLevelUp()) {
                this.currentModalIsBossReward = false;
                this._openCardSelection({});
            }
        }

        updateEdict(dt) {
            if (this.state !== 'ENEMY_PICK') return;
            const tier = this.tierSystem;
            const spin=this.spin;
            if(!spin)return;
            spin.t+=dt;
            this.ui.animateEdict(spin);
            if(spin.t<spin.duration+1.35)return;
            this.spin=null;
            const d = tier.resolveRoll(this.enemies);
            if (!d) return;
            this._announceEdict(d);
            document.getElementById('modal-edict').classList.add('hidden');
            this.state = 'PLAYING';
            this.saveCurrentRunSnapshot();
            this._checkRewardQueue();
        }

        _announceEdict(d) {
            this.audio.playTierUpgrade();
            this.notify({title:'QUÁI TIẾN HÓA • '+d.name, desc:d.label+' +'+this.tierSystem.bonus[d.key]+d.unit, color:d.color, icon:'◆', priority:'HIGH'});
        }

        _openCardSelection(opts) {
            this.state = 'LEVEL_UP';
            this.keys = Object.create(null);
            this.currentCardChoices = this.cardRollSystem.rollChoices({
                player: this.player, level: this.expSystem.level,
                weaponSystem: this.weaponSystem, buffSystem: this.buffSystem,
                synergySystem: this.synergySystem,
                minRarityRank: opts.minRarityRank, forceRarityRank: opts.forceRarityRank
            });
            this.ui.showLevelUpModal(this.currentCardChoices, this);
        }

        selectCard(index) {
            if (this.state !== 'LEVEL_UP' || !this.currentCardChoices) return;
            const card = this.currentCardChoices[index];
            if (!card) return;
            this.audio.playCardSelect();
            this.cardRollSystem.applyCardChoice(card, this.player, this.weaponSystem, this.buffSystem, this);
            if (card.kind === 'weapon') this.supportSystem.ensureWeaponSockets(card.id);
            this.synergySystem.evaluate(this.weaponSystem, this.buffSystem, this, this.supportSystem);

            this.notify({
                title: `${card.kind === 'weapon' ? 'Vũ khí' : 'Nội tại'}: ${card.name}`,
                desc: card.nextLevel ? `Đạt Lv.${card.nextLevel}` : card.viName,
                priority: card.rarity.rank >= 4 ? 'HIGH' : 'MEDIUM',
                color: card.rarity.color, icon: card.kind === 'weapon' ? '⚔' : '✦'
            });

            this.currentCardChoices = null;
            this.ui.hideLevelUpModal();
            this.state = 'PLAYING';
            this.ui.updateHUD(this);
            this._checkRewardQueue();
        }

        rerollCards() {
            if (this.state !== 'LEVEL_UP' || this.cardRollSystem.rerolls <= 0) return;
            this.cardRollSystem.rerolls--;
            this.audio.playCardSelect();
            this.currentCardChoices = this.cardRollSystem.rollChoices({
                player: this.player, level: this.expSystem.level,
                weaponSystem: this.weaponSystem, buffSystem: this.buffSystem,
                synergySystem: this.synergySystem, minRarityRank: this.currentModalIsBossReward ? 2 : null
            });
            this.ui.showLevelUpModal(this.currentCardChoices, this);
        }

        _openSupportSelection() {
            this.state = 'SUPPORT_PICK';
            this.keys = Object.create(null);
            this.currentSupportChoices = this.supportSystem.rollSupportChoices(this.weaponSystem);
            this.ui.showSupportSelectionModal(this.currentSupportChoices, this);
        }

        selectSupportChoice(index) {
            if (this.state !== 'SUPPORT_PICK' || !this.currentSupportChoices) return;
            const supDef = this.currentSupportChoices[index];
            if (!supDef) return;
            this.audio.playSocketEquip();
            const item = this.supportSystem.addSupportToInventory(supDef.id);

            // Nếu vũ khí tương thích đầu tiên còn Socket trống -> gợi ý hoặc tự thông báo chuột phải!
            if (!this.save.data.supportTutorialSeen) {
                this.save.markSupportTutorialSeen();
                this.notify({
                    title: 'ĐÃ NHẬN SUPPORT ĐẦU TIÊN!',
                    desc: 'Nhấn CHUỘT PHẢI vào biểu tượng vũ khí dưới HUD để mở 5 Support Socket!',
                    priority: 'HIGH', color: '#E8BC66', icon: '💎', duration: 5.0
                });
            } else {
                this.notify({
                    title: `NHẬN SUPPORT: ${supDef.name}`,
                    desc: `${supDef.viName} — Chuột phải vũ khí trên HUD để gắn vào Socket.`,
                    priority: 'MEDIUM', color: supDef.color, icon: '💎'
                });
            }

            this.currentSupportChoices = null;
            this.ui.hideSupportSelectionModal();
            this.state = 'PLAYING';
            this.ui.updateHUD(this);
            this._checkRewardQueue();
            return item;
        }

        triggerDebugLegendaryRoll() {
            if (!this.player) return;
            this.debugUsed = true;
            this.currentModalIsBossReward = false;
            this._openCardSelection({ forceRarityRank: 4 });
        }

        triggerAscensionPurge() {
            this.audio.playUltimateCast();
            this.addScreenShake(10, 0.35);
            this.particles.spawnShockwave(this.player.x, this.player.y, 700, '#FF9F2E', 0.6, 12);
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (!e.dead && !e.isBoss && !e.isElite) {
                    const rem = e.hp; e.hp = 0;
                    this.statsManager.recordEffectiveDamage(this.survivalTime, rem, 'ascension', rem);
                    this._handleEnemyDeath(e);
                }
            }
        }

        onLegendaryCardPicked(card) {
            this.audio.playLegendary();
            this.addScreenShake(6, 0.22);
            this.particles.spawnShockwave(this.player.x, this.player.y, 250, '#FF9F2E', 0.5, 9);
            this.notify({ title: `HUYỀN THOẠI: ${card.name}`, desc: '+1 Reroll miễn phí!', priority: 'HIGH', color: '#FF9F2E', icon: '★' });
        }

        onWeaponAwakened(weaponDef) {
            this.audio.playLegendary();
            this.addScreenShake(7, 0.26);
            this.particles.spawnShockwave(this.player.x, this.player.y, 290, weaponDef.color, 0.55, 10);
            this.notify({ title: `AWAKENING LV.12 — ${weaponDef.name}`, desc: weaponDef.milestones[12] || '', priority: 'HIGH', color: weaponDef.color, icon: '👑' });
        }

        onSynergyActivated(syn, isAwakened) {
            this.audio.playSynergy();
            this.addScreenShake(7, 0.28);
            this.particles.spawnShockwave(this.player.x, this.player.y, 280, syn.color, 0.55, 10);
            if (!this.debugUsed) this.save.unlockSynergy(syn.id, !!isAwakened);
            this.notify({
                title: isAwakened ? `★ SYNERGY AWAKENED: ${syn.name}` : `SYNERGY ACTIVATED: ${syn.name}`,
                desc: isAwakened ? (syn.awakenedDesc || syn.desc) : syn.desc,
                priority: isAwakened ? 'HIGH' : 'MEDIUM',
                color: isAwakened ? '#FF9F2E' : syn.color,
                icon: isAwakened ? '🌟' : '✦'
            });
        }

        onMutationTriggered(mut, replaced, tier) {
            this.notify({
                title: `MUTATION TIER ${tier}: ${mut.name}`,
                desc: `${mut.desc} • Mẹo: ${mut.counterTip}`,
                priority: 'HIGH', color: mut.color, icon: '☣'
            });
        }

        addScreenShake(mag, duration) {
            if (!this.screenShakeEnabled) return;
            if (mag >= this.shakeMag) { this.shakeMag = mag; this.shakeTimer = Math.max(this.shakeTimer, duration || 0.15); }
        }

        pauseGame() {
            if (this.state !== 'PLAYING') return;
            this.state = 'PAUSED';
            this.keys = Object.create(null);
            this.saveCurrentRunSnapshot();
            this.ui.showPauseModal();
        }

        resumeGame() {
            if (this.state !== 'PAUSED') return;
            this.ui.hidePauseModal();
            this.ui.toggleCharacterSheet(false);
            this.notifications.onResumeFromPause(); // Không xả thông báo cũ khi Resume!
            this.state = 'PLAYING';
        }

        returnToMainMenu() {
            if (this.player && !this.player.dead && this.state !== 'GAME_OVER') this.saveCurrentRunSnapshot();
            // Rời trận online sau mốc 15 phút vẫn được tính hoàn thành
            if (this.net && this.survivalTime - this.joinTime >= 900) this._recordOnlineRun(() => this.save.recordRun(this._runSummary()));
            if (this.online) this.online.leave();
            this.state = 'MENU';
            this.keys = Object.create(null);
            this.ui.showMainMenu();
        }

        triggerGameOver() {
            if (this.net) { this.net.downed(); return; } // Online: gục xuống chờ đồng đội cứu
            if(this.state==='GAME_OVER')return;
            this.state = 'GAME_OVER';
            this.keys = Object.create(null);
            const summary = this._runSummary();
            this.save.recordRun(summary);
            this.ui.showGameOverModal(summary);
        }

        _runSummary() {
            return {
                classId: this.currentClassId,
                className: this.player.classData.name,
                mapName: this.mapSystem.mapDef.name,
                survivalTime: this.survivalTime - this.joinTime,
                level: this.expSystem.level,
                kills: this.statsManager.kills,
                elites: this.statsManager.eliteKills,
                bosses: this.statsManager.bossKills,
                maxHit: this.statsManager.maxHit,
                totalDamage: this.statsManager.totalDamage,
                peakDps: this.statsManager.peakDps,
                weaponBreakdown: this.statsManager.getWeaponBreakdown(),
                legendaries: this.cardRollSystem.legendariesReceived,
                synergies: this.synergySystem.getActiveList().map((s) => s.id),
                awakenedSynergies: this.synergySystem.getAwakenedList().map((s) => s.id),
                synergyObjs: this.synergySystem.getActiveList(),
                causeOfDeath: this.player.lastDamageSource,
                weapons: this.weaponSystem.getAll().map((w) => ({ ...w })),
                buffs: this.buffSystem.getAll().map((b) => ({ ...b })),
                debugUsed: this.debugUsed
            };
        }

        // ==================== MAIN LOOP 60 FPS ====================

        startLoop() {
            this._lastTime = performance.now();
            const tick = (now) => {
                if (this.arena) this._lastTime = now; // Trận đối kháng tự vẽ, không cần vẽ menu phía sau
                else if (this._dueFrame(now)) this._tick(now);
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        }

        /**
         * Chỉ xử lý mỗi khung thứ N của màn hình để nhịp luôn đều (100 Hz: N=2 -> 50 FPS, 120 Hz: N=2 -> 60 FPS).
         * smooth = theo màn hình, balanced = khoảng 60, save = khoảng 30. Menu khoảng 30, hoặc 15 khi tiết kiệm.
         */
        _dueFrame(now) {
            const gap = now - (this._rafAt || now); this._rafAt = now;
            this._rafN = (this._rafN || 0) + 1; this._rafMs = (this._rafMs || 0) + Math.min(250, gap);
            if (this._rafMs >= 500) {
                this._hz = Math.max(this._rafN * 1000 / this._rafMs, (this._hz || 60) * 0.97);
                this._rafN = this._rafMs = 0;
            }
            const mode = this.settings.frameMode || 'balanced', menu = !this.player;
            const goal = menu && mode === 'save' ? 15 : menu || mode === 'save' ? 30 : mode === 'smooth' ? 1000 : 60, hz = this._hz || 60;
            const every = Math.max(1, Math.floor(hz / goal + 0.4));
            this.targetFps = hz / every;
            if (menu !== this._menuRes) { this._menuRes = menu; this._handleResize(); }
            this._skip = (this._skip || 0) + 1;
            if (this._skip < every) return false;
            this._skip = 0;
            return true;
        }

        /** hidden = tab đang ẩn: chỉ mô phỏng (trận online), không vẽ và không đo FPS */
        _tick(now, hidden = false) {
                const rawDt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
                this._lastTime = now;
                this.frameTimeMs = rawDt * 1000;

                if (!hidden) {
                    this._fpsAccum += Math.min(.25,(now-(this._fpsMark||now-16))/1000); this._fpsMark=now;
                    this._fpsFrames++;
                }
                if (this._fpsAccum >= 0.5) {
                    this.fps = Math.round(this._fpsFrames / this._fpsAccum);
                    this._fpsAccum = 0;
                    this._fpsFrames = 0;
                    this.perfFps = Math.min(60, this.fps * 60 / (this.targetFps || 60)); // 60 = đạt đúng nhịp mong muốn
                    if(this.state==='PLAYING'){
                        const pressure=this.enemies.length+this.weaponSystem.projectilePool.active.length+this.weaponSystem.zones.length*3;
                        this.adjustDetail(pressure);
                    }
                    this.particles.setQualityFromFps(this.perfFps, this.settings);
                    const fpsBadge = document.getElementById('hud-fps-badge');
                    if (fpsBadge && this.settings.showFps) {
                        fpsBadge.textContent = `${this.fps} FPS • ${this.enemies.length} Quái`;
                    }
                }

                // Cập nhật hàng chờ thông báo khi đang PLAYING
                if (this.net) this.net.receive();
                if (this.net ? this.net.simulating : this.state === 'PLAYING' && (!this.ui || !this.ui.isCharacterSheetOpen())) {
                    this._updateSimulation(rawDt);
                    this.notifications.update(rawDt);
                }

                if(this.state==='ENEMY_PICK' && !hidden && !document.hidden)this.updateEdict(rawDt);
                // A modal changes only the DOM. Reuse the frozen battle underneath it.
                // Trận online không dừng khi mở bảng nên luôn phải vẽ.
                if(!hidden && (this.net||this.state==='PLAYING'||this.state==='MENU'||this._lastScene!==this.state||this._redraw)){
                    this._renderFrame();this._lastScene=this.state;this._redraw=false;
                }
        }

        /** Camera bám theo mục tiêu đang chuyển động đều; không rung khi thời gian khung dao động */
        _followCamera(cam, from, to, dt) {
            const rate = Eclipse.GAME_CONFIG.MOVEMENT.camera;
            const lag = (to - from) / (dt * rate);
            return to - lag - (from - cam - lag) * Math.exp(-rate * dt);
        }

        _updateSimulation(rawDt) {
            const net = this.net;
            // Thế giới chung không dừng vì một người chơi, kể cả khựng hình khi hạ Boss
            if (this.hitStopTimer > 0) { this.hitStopTimer -= rawDt; if (!net) return; }

            const steps = !net && this.timeScale > 1 ? this.timeScale : 1;
            const dt = rawDt;

            for (let s = 0; s < steps; s++) {
                if (net ? !net.simulating : this.state !== 'PLAYING') break;
                if (net) net.beginStep(dt);
                const before=this.survivalTime-this.joinTime;
                this.survivalTime += dt;
                if(before<900 && this.survivalTime-this.joinTime>=900 && !this.debugUsed)
                    this.notify({priority:'HIGH',title:'ĐÃ SỐNG SÓT 15 PHÚT',desc:'Bộ sưu tập của '+this.player.classData.name+' sẽ mở khi lượt chơi kết thúc.',color:'#ffdf94',icon:'✦'});
                if (this.bossGlobalSkillCd > 0) this.bossGlobalSkillCd = Math.max(0, this.bossGlobalSkillCd - dt);

                if(!this._detailTick || --this._detailTick<=0){
                    this._detailTick=20;
                    this.adjustDetail(this.enemies.length+this.weaponSystem.projectilePool.active.length+this.weaponSystem.zones.length*3);
                }
                this.grid.clear();
                for (let i = 0; i < this.enemies.length; i++) {
                    if (!this.enemies[i].dead && !this.enemies[i]._dying) this.grid.insert(this.enemies[i]);
                }

                const { ix, iy } = net && net.busy ? { ix: 0, iy: 0 } : this._getMoveInput();
                const fromX = this.player.x, fromY = this.player.y;
                this.player.update(dt, ix, iy, this);
                if (this.player.dead && !net) break;
                const acting = !net || net.canAct;

                // Khi Razor Dancer chém liên hoàn, camera đứng tại điểm xuất phát thay vì nhảy theo từng nhát
                const home=this.mastery.chains[0]?.home;
                this.camX = this._followCamera(this.camX, home?home.x:fromX, home?home.x:this.player.x, dt);
                this.camY = this._followCamera(this.camY, home?home.y:fromY, home?home.y:this.player.y, dt);

                // Map Mechanics, Arena Effect, Enemy Tier & Support Schedule
                const arena = acting && !net?.duel; // Đấu nhau: sân phẳng, không có cơ chế bản đồ
                if (arena) this.mapSystem.update(dt, this.player, this);
                if (arena) this.arenaEffectSystem.update(dt, this.survivalTime, this.player, this);
                if (!net?.duel) this.tierSystem.update(dt, this.survivalTime, this);
                this.supportSystem.updateSchedule(this.survivalTime);

                // Weapons & Combat
                if (acting) {
                    this.mastery.update(dt,this);
                    this._updateAutoUltimate(dt);
                    this.weaponSystem.update(dt, this.player, this);
                }

                // Oldest overdue cast has priority even when several new waves arrive.
                this.bossTurn = null;
                if (this.bossGlobalSkillCd <= 0) {
                    for (const boss of this.activeBosses) {
                        if (boss.dead || boss.entranceTimer > 0 || boss.skillTimer > dt) continue;
                        if (!this.bossTurn || boss.skillTimer < this.bossTurn.skillTimer) this.bossTurn = boss;
                    }
                }
                // Enemies & Bosses (chỉ tái bố trí quái thường rất xa ngoài màn hình; KHÔNG tái bố trí Boss/Elite!)
                for (let i = this.enemies.length - 1; i >= 0; i--) {
                    const e = this.enemies[i];
                    if (e.dead) { this.enemies.splice(i, 1); continue; }
                    if (net) {
                        net.updateEnemy(e, dt);
                        if (e.dead) this.enemies.splice(this.enemies.indexOf(e), 1);
                        continue;
                    }
                    if (!e.isBoss && !e.isElite) {
                        const distSq = (e.x - this.player.x) ** 2 + (e.y - this.player.y) ** 2;
                        if (distSq > 1550 * 1550) {
                            const pos = this.spawnManager._getOffscreenPosition(this.player, this.viewWidth, this.viewHeight);
                            e.x = pos.x; e.y = pos.y;
                        }
                    }
                    e.update(dt, this.player, this);
                    if (e.dead) this.enemies.splice(i, 1);
                }
                this.activeBosses = this.activeBosses.filter((b) => !b.dead);
                this.activeBoss = this.activeBosses[0] || null;

                this._updateEnemyProjectilesAndHazards(dt);
                if (net) net.updateWorld(dt);
                else {
                    this.spawnManager.update(dt, this);
                    this.mutationSystem.update(dt, this);
                }
                this.expSystem.updateOrbs(dt, this.player, this.survivalTime);
                this.particles.update(dt);
                this.statsManager.update(dt, this.survivalTime);

                this._checkRewardQueue();
                if (net) { net.endStep(dt); if (!this.net) return; }
            }

            if (this.shakeTimer > 0) { this.shakeTimer -= rawDt; if (this.shakeTimer <= 0) this.shakeMag = 0; }

            // Auto-save nhẹ mỗi 12 giây cho tính năng Continue Run
            this._autoSaveTimer += rawDt;
            if (this._autoSaveTimer >= 12.0 && this.state === 'PLAYING') {
                this._autoSaveTimer = 0;
                this.saveCurrentRunSnapshot();
            }

            this._hudTimer += rawDt;
            if (this._hudTimer >= 0.07) {
                this._hudTimer = 0;
                this.ui.updateHUD(this);
            }
        }

        // ==================== RENDERING (COMBAT READABILITY PRIORITY ORDER) ====================

        _renderFrame() {
            const ctx = this.ctx;
            const w = this.viewWidth, h = this.viewHeight;
            ctx.fillStyle = this.mapSystem.mapDef ? this.mapSystem.mapDef.bgBase : '#0B0D14';
            ctx.fillRect(0, 0, w, h);

            if (!this.player) {
                this._renderMenuBackdrop(ctx, w, h);
                return;
            }

            let shakeX = 0, shakeY = 0;
            if (this.shakeTimer > 0 && this.shakeMag > 0) {
                shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
                shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
            }

            const skillOp = this.settings.playerSkillOpacity != null ? this.settings.playerSkillOpacity : 0.85;
            const arenaOp = this.settings.arenaEffectOpacity != null ? this.settings.arenaEffectOpacity : 0.75;

            ctx.save();
            // Vẽ ở tọa độ lẻ có nội suy: chuyển động liền mạch, không nhảy từng pixel
            ctx.imageSmoothingEnabled = true;
            ctx.translate(w * 0.5 - this.camX + shakeX, h * 0.5 - this.camY + shakeY);

            // LAYER 1: Infinite Biome Floor & Map Mechanics
            this._renderInfiniteFloor(ctx, w, h);
            if (!this.net?.duel) this.mapSystem.renderFloorPropsAndMechanics(ctx, this.camX, this.camY, w, h, this.survivalTime);

            // LAYER 2: Arena Effect (opacity configurable)
            this.arenaEffectSystem.render(ctx, arenaOp);

            // LAYER 3: Player Skill Zones & EXP Orbs
            if (this.net) this.net.draw(ctx, 'low', skillOp);
            this.weaponSystem.renderZones(ctx, this.survivalTime, skillOp, this.particles.reducedEffects,this);
            this._renderExpOrbs(ctx);

            // LAYER 4: Player Projectiles & Orbitals/Summons
            this.weaponSystem.renderOrbitalsAndSummons(ctx, this.player, this.survivalTime, skillOp);
            this.weaponSystem.renderProjectiles(ctx, skillOp,this);

            // LAYER 5: Enemies (+15% visual size + crisp Enemy Outline + animations!)
            this._renderEnemies(ctx, w, h);

            // LAYER 6: Enemy Attack Warnings & Boss Telegraphs (ALWAYS CRISP & ON TOP OF PLAYER FX!)
            if (this.net) this.net.draw(ctx, 'art', skillOp);
            Eclipse.ClassArt.render(ctx,this,skillOp);
            Eclipse.SpellArt.air(ctx, this);
            this._renderEnemyTelegraphs(ctx, w, h);
            this._renderEnemyHazards(ctx);
            for (let i = 0; i < this.activeBosses.length; i++) {
                this.activeBosses[i].renderBeam(ctx);
            }

            // LAYER 7: Enemy Projectiles (high contrast outline)
            this._renderEnemyProjectiles(ctx);

            // LAYER 8: Player (Highest visual clarity!)
            if (this.net) this.net.draw(ctx, 'body', skillOp);
            if (!this.net || !this.player.dead) this._renderPlayer(ctx);

            // LAYER 9: Particles & Damage Numbers
            this.particles.renderWorld(ctx, this.camX, this.camY, w, h);
            this.particles.renderDamageNumbers(ctx);

            ctx.restore();

            // Screen-space Offscreen Boss Direction Arrows
            this._renderOffscreenBossIndicators(ctx, w, h);
            if (this.net) this.net.drawArrows(ctx, w, h);

            // Tier Environment Tint & Subtle Vignette
            const tierTint = this.tierSystem.currentTier && this.tierSystem.currentTier.envTint;
            if (tierTint && !this.settings.reducedFlash) {
                ctx.fillStyle = tierTint;
                ctx.fillRect(0, 0, w, h);
            }
            if(this._lite)return;
            // Rasterize once per viewport. This layer is independent of world coordinates.
            if(this._vignette?.w===w&&this._vignette.h===h){
                ctx.drawImage(this._vignette.c,0,0,w,h);return;
            }
            const c=document.createElement('canvas'); c.width=Math.ceil(w/3);c.height=Math.ceil(h/3);
            this._vignette={w,h,c};
            const v=c.getContext('2d'); v.scale(c.width/w,c.height/h);
            const vig = v.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.38, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
            vig.addColorStop(0, 'rgba(0,0,0,0)');
            vig.addColorStop(1, 'rgba(5,6,12,0.54)');
            v.fillStyle = vig;v.fillRect(0,0,w,h);ctx.drawImage(c,0,0,w,h);
        }

        _renderMenuBackdrop(ctx, w, h) {
            if (h && w) Eclipse.NightSky(ctx,w,h,this.settings.reducedMotion ? 2 : performance.now()*.001);
        }

        _renderInfiniteFloor(ctx, w, h) {
            const tile = this.sprites.getBiomeTile(this.mapSystem.mapId);
            if (!tile) return;
            // Pattern lặp liền mạch, không hở đường nối khi camera ở tọa độ lẻ
            if (this._floorTile !== tile) { this._floorTile = tile; this._floorPattern = ctx.createPattern(tile, 'repeat'); }
            const pad = 32; // Chừa biên cho rung màn hình
            ctx.fillStyle = this._floorPattern;
            ctx.fillRect(this.camX - w * 0.5 - pad, this.camY - h * 0.5 - pad, w + pad * 2, h + pad * 2);
        }

        /** Vẽ đường ngắm laser đỏ của Sniper, vạch lao của Charger, vòng triệu hồi Boss! */
        _renderEnemyTelegraphs(ctx, w, h) {
            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (e.dead || e._dying) continue;
                // Boss Entrance Telegraph
                if (e.isBoss && e.entranceTimer > 0) {
                    const prog = 1 - e.entranceTimer / 1.1;
                    ctx.save();
                    ctx.strokeStyle = e.color; ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * (2.4 - prog * 1.1), 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = 'rgba(255, 65, 95, 0.22)';
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * 1.8 * prog, 0, Math.PI * 2); ctx.fill();
                    ctx.restore();
                }
                // Sniper Red Aim Laser!
                if (e.sniperAimTimer > 0) {
                    ctx.save();
                    const locked = e.sniperAimTimer < 0.5;
                    ctx.strokeStyle = locked ? '#FF2E55' : 'rgba(255, 77, 121, 0.72)';
                    ctx.lineWidth = locked ? 3.2 : 2;
                    if (!locked) ctx.setLineDash([8, 6]);
                    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.sniperTargetX, e.sniperTargetY); ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.restore();
                }
                // Charger Orange Charge Line!
                if (e.chargeWindupTimer > 0) {
                    ctx.save();
                    ctx.strokeStyle = '#FF9F2E'; ctx.lineWidth = 4; ctx.setLineDash([10, 6]);
                    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.lungeDirX * 240, e.y + e.lungeDirY * 240); ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.restore();
                }
            }
        }

        _renderEnemyHazards(ctx) {
            for (let i = 0; i < this.enemyHazards.length; i++) {
                const h = this.enemyHazards[i];
                ctx.save();
                if (h.kind === 'delayed_ring') {
                    const prog = 1 - Math.max(0, h.timer / h.maxTimer);
                    ctx.strokeStyle = '#FF4D6D'; ctx.lineWidth = 2.8;
                    ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.stroke();
                    // Vòng thu nhỏ đếm ngược rõ ràng + tâm trong suốt để vẫn thấy mặt đất
                    ctx.strokeStyle = '#FFE066'; ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * (1 - prog), 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = 'rgba(255, 65, 95, 0.16)';
                    ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * prog, 0, Math.PI * 2); ctx.fill();
                } else if (h.kind === 'enemy_fire') {
                    Eclipse.SpellArt.aura(ctx,h,this.survivalTime,this.particles.reducedEffects);
                    ctx.strokeStyle = '#ff4767'; ctx.lineWidth = 2; ctx.setLineDash([6,4]);
                    ctx.beginPath(); ctx.arc(h.x,h.y,h.radius,0,Math.PI*2);ctx.stroke();
                } else if (h.kind === 'enemy_black_hole') {
                    Eclipse.SpellArt.aura(ctx,h,this.survivalTime,this.particles.reducedEffects);
                    ctx.strokeStyle = '#B875FF'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2); ctx.stroke();
                    ctx.strokeStyle = '#ff4767'; ctx.setLineDash([7,5]); ctx.stroke();
                }
                ctx.restore();
            }
        }

        _renderExpOrbs(ctx) {
            const orbs = this.expSystem.orbs;
            for (let i = 0; i < orbs.length; i++) {
                const o = orbs[i];
                ctx.fillStyle = o.color;
                ctx.beginPath(); ctx.arc(o.x, o.y, o.size, 0, Math.PI * 2); ctx.fill();
            }
        }

        _renderEnemies(ctx, w, h) {
            const pad = 90;
            const minX = this.camX - w * 0.5 - pad, maxX = this.camX + w * 0.5 + pad;
            const minY = this.camY - h * 0.5 - pad, maxY = this.camY + h * 0.5 + pad;
            const drawOutline = this.settings.enemyOutline !== false;

            for (let i = 0; i < this.enemies.length; i++) {
                const e = this.enemies[i];
                if (e.dead || e._dying || e.mate || e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;

                const useStamp=!e.isBoss&&!e.isElite&&e.behavior!=='shield_bearer'&&e.explodeFuse<=0&&!e.untargetable;
                if(!useStamp)ctx.save();
                if (e.untargetable) ctx.globalAlpha = 0.28;
                if (e.isBoss && e.entranceTimer > 0) ctx.globalAlpha = 0.45;

                const bob = e.isBoss ? 0 : Math.sin(e.animPhase || 0) * 1.8;

                if(useStamp){
                    const stamp=this.sprites.enemyStamp(e,drawOutline);
                    ctx.drawImage(stamp,e.x-stamp.width/4,e.y+bob-stamp.height/4,stamp.width/2,stamp.height/2);
                }else{
                // Bóng dưới chân
                ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
                ctx.beginPath();
                ctx.ellipse(e.x, e.y + e.radius * 0.82, e.radius * 0.92, e.radius * 0.42, 0, 0, Math.PI * 2);
                ctx.fill();

                // Viền tương phản giúp quái không bao giờ chìm vào nền Biome!
                if (drawOutline) {
                    ctx.strokeStyle = e.isBoss ? e.color : (e.isElite ? '#E8BC66' : 'rgba(5, 7, 12, 0.85)');
                    ctx.lineWidth = e.isBoss ? 3.5 : (e.isElite ? 2.5 : 2);
                    ctx.beginPath(); ctx.arc(e.x, e.y + bob, e.radius + (e.isBoss ? 5 : 2), 0, Math.PI * 2); ctx.stroke();
                }

                // Mặt khiên phía trước của Shield Bearer (nhận diện trực quan điểm yếu sau lưng!)
                if (e.behavior === 'shield_bearer') {
                    const ang = Math.atan2(e.facingY || 0, e.facingX || 1);
                    ctx.strokeStyle = '#72EDFF'; ctx.lineWidth = 4.5;
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 5, ang - 0.85, ang + 0.85); ctx.stroke();
                }

                if (e.explodeFuse > 0) {
                    ctx.fillStyle = 'rgba(255, 98, 61, 0.28)';
                    ctx.beginPath(); ctx.arc(e.x, e.y, e.def.explodeRadius || 76, 0, Math.PI * 2); ctx.fill();
                }

                // Tăng kích thước hiển thị quái thường ~15% (2.7x radius thay vì 2.35x) trong khi giữ Hitbox chuẩn!
                const key = e.isBoss ? ('boss_' + e.bossId) : ('enemy_' + e.typeId);
                const spr = this.sprites.get(key);
                const drawSize = e.radius * (e.isBoss ? 2.45 : 2.72);
                if (spr) {
                    ctx.drawImage(spr, e.x - drawSize * 0.5, e.y - drawSize * 0.5 + bob, drawSize, drawSize);
                } else {
                    ctx.fillStyle = e.color;
                    ctx.beginPath(); ctx.arc(e.x, e.y + bob, e.radius, 0, Math.PI * 2); ctx.fill();
                }

                }
                if (e.hitFlash > 0 && (!this._lite || e.hitFlash>.061 || !useStamp)) {
                    ctx.globalAlpha = 0.52; ctx.fillStyle = '#FFFFFF';
                    ctx.beginPath(); ctx.arc(e.x, e.y + bob, e.radius * 0.9, 0, Math.PI * 2); ctx.fill();
                    ctx.globalAlpha = 1;
                }

                // Trạng thái băng / cháy / điện / khiên / khựng
                const st = e.statuses;
                if (st && st.freeze.time > 0) {
                    ctx.fillStyle = 'rgba(114, 237, 255, 0.42)';
                    ctx.fillRect(e.x - e.radius, e.y - e.radius, e.radius * 2, e.radius * 2);
                }
                if (e.stumbleTimer > 0 && (!this._lite||e.isElite||e.isBoss)) {
                    ctx.fillStyle = '#FFE066'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
                    ctx.fillText('★', e.x, e.y - e.radius - 10);
                }
                if (!e.isBoss && (e.isElite || e.hp < e.maxHp * (this._lite?.98:1))) {
                    const bw = e.radius * 2.1, bh = e.isElite ? 5 : 3.5;
                    const bx = e.x - bw * 0.5, by = e.y - e.radius - 10;
                    ctx.fillStyle = 'rgba(10, 12, 20, 0.85)'; ctx.fillRect(bx, by, bw, bh);
                    ctx.fillStyle = e.isElite ? '#E8BC66' : '#E0435B'; ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
                }
                if(e.lunarUntil>this.survivalTime){
                    const y=e.y-e.radius-20,x=e.x, col=e.lunarElement?'#8cfcff':'#ff73b1';
                    Eclipse.SpellArt.path(ctx,[x-11,y-6,x-4,y-3,x,y-10,x+4,y-3,x+11,y-6,x,y+8],col,'#3b163d',1.7);
                    ctx.fillStyle='#fff4dc';ctx.fillRect(x-1.5,y-3,3,5);
                }
                if(!useStamp)ctx.restore();
            }
        }

        _renderEnemyProjectiles(ctx) {
            for (let i = 0; i < this.enemyProjectiles.length; i++) {
                const ep = this.enemyProjectiles[i];
                ctx.save();
                ctx.fillStyle = ep.color;
                ctx.beginPath(); ctx.arc(ep.x, ep.y, ep.radius + 1, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
                ctx.restore();
            }
        }

        _renderPlayer(ctx) {
            if(this.mastery?.chains.length){
                const to=this.mastery.chains[0].finish;
                if(to){ ctx.save();ctx.translate(to.x,to.y);Eclipse.SpellArt.ring(ctx,14,'#ff94cb',1.7);ctx.restore(); }
                return;
            }
            const p = this.player;
            const px = p.x, py = p.y;
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.48)';
            ctx.beginPath(); ctx.ellipse(px, py + p.radius * 0.85, p.radius, p.radius * 0.46, 0, 0, Math.PI * 2); ctx.fill();

            // Vòng định vị nhân vật rõ ràng ngay cả trong giao tranh cực hỗn loạn!
            const ultReady = p.ultimateCharge >= Eclipse.GAME_CONFIG.ULTIMATE.MAX_CHARGE;
            ctx.strokeStyle = ultReady ? '#FFE066' : '#FFFFFF';
            ctx.lineWidth = ultReady ? 3 : 1.8;
            ctx.globalAlpha = ultReady ? 0.85 : 0.55;
            ctx.beginPath(); ctx.arc(px, py, p.radius + (ultReady ? 9 : 5), 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = 1;

            if (p.shield > 0) {
                ctx.strokeStyle = '#5CD6FF'; ctx.lineWidth = 2.5;
                ctx.beginPath(); ctx.arc(px, py, p.radius + 8, 0, Math.PI * 2); ctx.stroke();
            }

            const spr = this.sprites.get('class_' + p.classId);
            const size = 46;
            if (p.invulnTimer > 0 && Math.floor(performance.now() / 50) % 2 === 0) ctx.globalAlpha = 0.65;
            if (spr) ctx.drawImage(spr, px - size * 0.5, py - size * 0.5, size, size);
            else { ctx.fillStyle = p.classData.color; ctx.beginPath(); ctx.arc(px, py, p.radius, 0, Math.PI * 2); ctx.fill(); }

            const bw = 40, bx = px - bw * 0.5, by = py + 25;
            ctx.fillStyle = 'rgba(11, 13, 20, 0.9)'; ctx.fillRect(bx, by, bw, 5);
            ctx.fillStyle = '#E0435B'; ctx.fillRect(bx, by, bw * Math.max(0, p.hp / p.stats.maxHp), 5);
            if (p.shield > 0) { ctx.fillStyle = '#5CD6FF'; ctx.fillRect(bx, by, bw * Math.min(1, p.shield / p.stats.maxHp), 2); }
            ctx.restore();
        }

        /** Chỉ báo hướng khi Boss nằm ngoài màn hình */
        _renderOffscreenBossIndicators(ctx, w, h) {
            for (let i = 0; i < this.activeBosses.length; i++) {
                const b = this.activeBosses[i];
                const sx = b.x - this.camX + w * 0.5;
                const sy = b.y - this.camY + h * 0.5;
                if (sx >= 30 && sx <= w - 30 && sy >= 30 && sy <= h - 30) continue;
                const ang = Math.atan2(sy - h * 0.5, sx - w * 0.5);
                const ix = Math.max(36, Math.min(w - 36, w * 0.5 + Math.cos(ang) * (w * 0.44)));
                const iy = Math.max(85, Math.min(h - 95, h * 0.5 + Math.sin(ang) * (h * 0.42)));
                ctx.save();
                ctx.translate(ix, iy);
                ctx.rotate(ang);
                ctx.fillStyle = b.color;
                ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, 9); ctx.lineTo(-6, 0); ctx.lineTo(-10, -9); ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.stroke();
                ctx.restore();
            }
        }
    }

    Eclipse.GameEngine = GameEngine;
})(typeof window !== 'undefined' ? window : global);
