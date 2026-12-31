/**
 * ============================================================================
 * UIManager v3.2 — Map Roll Animation, Right-Click Weapon Details (5 Sockets +
 * Support Inventory + Before/After Preview), Support Selection, Character Stats
 * Tab trong Settings + Stat Breakdown, Multi-Boss HUD, Eclipse Moon & Visual Settings
 * ============================================================================
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    function fmtTime(sec) {
        const s = Math.max(0, Math.floor(sec || 0));
        return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }

    function fmtNum(n) {
        const v = Math.round(n || 0);
        if (v >= 1000000) return (v / 1000000).toFixed(2) + 'M';
        if (v >= 10000) return (v / 1000).toFixed(1) + 'k';
        return v.toLocaleString('vi-VN');
    }

    /** Ô HUD chỉ ghi vào trang khi giá trị thật sự đổi; tránh dàn trang lại 14 lần mỗi giây */
    const cells = new Map();
    class HudCell {
        constructor(el) {
            this.el = el; this.classList = el.classList; this.seen = {}; this.style = {};
            for (const k of ['textContent', 'innerHTML', 'title']) Object.defineProperty(this, k, { set: (v) => this.put(el, k, v) });
            for (const k of ['width', 'color', 'background', 'borderColor', 'transform']) Object.defineProperty(this.style, k, { set: (v) => this.put(el.style, k, v) });
        }
        put(target, key, value) {
            if (key === 'width') value = Math.round(parseFloat(value) * 2) / 2 + '%';
            if (this.seen[key] === value) return;
            this.seen[key] = value; target[key] = value;
        }
    }
    const cell = (id) => {
        let c = cells.get(id);
        if (!c) { const el = document.getElementById(id); if (!el) return null; cells.set(id, c = new HudCell(el)); }
        return c;
    };

    class UIManager {
        constructor(saveManager, spriteCache) {
            this.save = saveManager;
            this.sprites = spriteCache;
            this.engine = null;
            this.debugPanel = null;
            this.selectedClassId = 'ash_knight';
            this.charSheetOpen = false;
            this.charSheetTab = 'stats'; // stats | settings | world
            this.activeWeaponDetailsId = null;
            this.activeSocketIndex = 0;
            this.previewSupportUid = null;
            this.supportFilterGroup = 'all';
            this.supportSearch = '';
            this._mapRollRaf = null;
            this._mapRollDone = false;
            this._mapRollCallback = null;
            this._mapRollChosen = null;
            this._lastHudWeaponSig = '';
            this._lastHudBuffSig = '';
        }

        bindEngine(engine) {
            this.engine = engine;
            this.debugPanel = new Eclipse.DebugPanel(engine);
            this._wireStaticButtons();
            this._renderClassSelectGrid();
            this.showMainMenu();
        }

        toggleDebugPanel() { if (this.debugPanel) this.debugPanel.toggle(); }
        isCharacterSheetOpen() { return this.charSheetOpen; }

        setAutoIndicator(enabled) {
            const b = document.getElementById('auto-ult');
            if (!b) return;
            b.setAttribute('aria-pressed', String(!!enabled));
            document.getElementById('auto-label').textContent = enabled ? 'AUTO Q · BẬT' : 'AUTO Q · TẮT';
            for (const id of ['ig-auto-ult','menu-auto-ult']) {
                const el = document.getElementById(id);
                if (el) el.checked = !!enabled;
            }
        }

        _hideAllScreens() {
            const ids = [
                'screen-main-menu', 'screen-online', 'screen-fight', 'screen-hall', 'screen-class-select', 'screen-encyclopedia',
                'screen-statistics', 'screen-settings', 'hud-layer',
                'modal-edict', 'modal-map-roll', 'modal-levelup', 'modal-support-pick',
                'modal-weapon-details', 'modal-pause', 'modal-gameover', 'modal-charsheet'
            ];
            ids.forEach((id) => { const el = document.getElementById(id); if (el) el.classList.add('hidden'); });
            this.charSheetOpen = false;
        }

        _wireStaticButtons() {
            const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };

            on('btn-hall',()=>Eclipse.Hall.open(this));
            on('btn-go-hall',()=>Eclipse.Hall.open(this,this.engine.currentClassId));
            // Main Menu
            on('btn-continue-run', () => this.engine.continueSavedRun());
            on('btn-start-quick', () => this.engine.beginNewRunWithMapRoll(this.selectedClassId, false));
            on('btn-open-classes', () => this.showClassSelect());
            document.querySelectorAll('[data-roster]').forEach(btn => btn.addEventListener('click', () => {
                const mode = btn.dataset.roster;
                this.rosterMode = mode;
                const list = this._classList();
                if (!list.some(c => c.id === this.selectedClassId)) this.selectedClassId = list[0].id;
                this._renderClassSelectGrid();
                this._selectClassCard(this.selectedClassId);
                document.getElementById('class-list-body').scrollTop = 0;
            }));
            on('btn-open-encyclopedia', () => this.showEncyclopedia('synergies'));
            on('btn-open-statistics', () => this.showStatistics());
            on('btn-open-settings', () => this.showSettings());

            document.querySelectorAll('.btn-back-menu').forEach((b) => b.addEventListener('click', () => this.showMainMenu()));
            on('btn-class-start', () => this.engine.beginNewRunWithMapRoll(this.selectedClassId, false));

            // Map Roll Animation buttons
            on('btn-map-skip', () => this._finishMapRollReveal(true));
            on('btn-enter-arena', () => {
                document.getElementById('modal-map-roll').classList.add('hidden');
                if (this._mapRollCallback) { const cb = this._mapRollCallback; this._mapRollCallback = null; cb(); }
            });

            // Encyclopedia Tabs
            document.querySelectorAll('.ency-tab').forEach((btn) => {
                btn.addEventListener('click', () => this.showEncyclopedia(btn.dataset.tab));
            });

            // Level Up Reroll
            on('btn-reroll', () => this.engine.rerollCards());

            // HUD Clickable controls
            on('auto-ult', () => {
                this.engine.toggleAutoUltimate();
                document.getElementById('auto-ult').blur?.();
            });
            on('hud-ult-box', () => {
                if (this.engine.state === 'PLAYING' && this.engine.player) this.engine.player.tryCastUltimate(this.engine);
            });
            on('btn-hud-pause', () => this.engine.pauseGame());
            on('btn-hud-tab', () => this.toggleCharacterSheet(null, 'stats'));
            on('hud-tier-badge', () => this.toggleCharacterSheet(true, 'tier'));
            on('hud-map-pill', () => this.toggleCharacterSheet(true, 'world'));
            on('hud-arena-pill', () => this.toggleCharacterSheet(true, 'world'));

            // Pause Modal
            on('btn-resume', () => this.engine.resumeGame());
            on('btn-pause-settings', () => { this.toggleCharacterSheet(true, 'settings'); });
            on('btn-pause-retry', () => {
                this.hidePauseModal();
                this.engine.beginNewRunWithMapRoll(this.engine.currentClassId, false);
            });
            on('btn-pause-menu', () => { this.hidePauseModal(); this.engine.returnToMainMenu(); });

            // Weapon Details Modal close
            on('btn-close-wd', () => this.engine.closeWeaponDetails());

            // Character Stats / Settings Modal tabs & close
            on('btn-close-charsheet', () => this.toggleCharacterSheet(false));
            document.querySelectorAll('.cs-tab-btn').forEach((b) => {
                b.addEventListener('click', () => {
                    this.charSheetTab = b.dataset.cstab;
                    this._renderCharacterSheetContent();
                });
            });

            // Game Over buttons
            on('btn-go-retry', () => this.engine.beginNewRunWithMapRoll(this.engine.currentClassId, false));
            on('btn-go-change', () => this.showClassSelect());
            on('btn-go-menu', () => this.engine.returnToMainMenu());

            // Menu Settings Screen wiring
            this._wireVisualSettingsControls('menu');
            on('btn-reset-save', () => {
                if (confirm('Xóa toàn bộ kỷ lục, lịch sử và lượt chơi đã lưu?')) {
                    this.save.resetAll();
                    this.showMainMenu();
                }
            });
        }

        _wireVisualSettingsControls(prefix) {
            const s = this.save.getSettings();
            const bindChk = (id, key) => {
                const el = document.getElementById(id);
                if (!el) return;
                el.checked = !!s[key];
                el.onchange = () => { this.save.updateSetting(key, el.checked); this.engine.applySettings(); };
            };
            const bindSel = (id, key, fallback) => {
                const el = document.getElementById(id);
                if (!el) return;
                el.value = s[key] || fallback || 'high';
                el.onchange = () => {
                    this.save.updateSetting(key, el.value);
                    this.engine.applySettings();
                    if (key === 'graphicsQuality') this._wireVisualSettingsControls(prefix); // Mức đồ họa kéo theo khung hình và mật độ hạt
                };
            };
            const bindRng = (id, valId, key, pct) => {
                const el = document.getElementById(id);
                const vl = document.getElementById(valId);
                if (!el) return;
                el.value = Math.round((s[key] != null ? s[key] : 1) * 100);
                if (vl) vl.textContent = el.value + (pct ? '%' : '');
                el.oninput = () => {
                    const num = parseInt(el.value, 10) / 100;
                    if (vl) vl.textContent = el.value + (pct ? '%' : '');
                    this.save.updateSetting(key, num);
                    this.engine.applySettings();
                };
            };
            bindChk(prefix + '-sound', 'soundEnabled');
            bindChk(prefix + '-auto-ult','autoUltimate');
            bindSel(prefix + '-quality', 'graphicsQuality');
            bindSel(prefix + '-frames', 'frameMode', 'balanced');
            bindRng(prefix + '-part-dens', prefix + '-part-dens-v', 'particleDensity', true);
            bindRng(prefix + '-skill-op', prefix + '-skill-op-v', 'playerSkillOpacity', true);
            bindRng(prefix + '-arena-op', prefix + '-arena-op-v', 'arenaEffectOpacity', true);
            bindRng(prefix + '-bloom', prefix + '-bloom-v', 'bloomIntensity', true);
            bindChk(prefix + '-dmgnum', 'showDamageNumbers');
            bindChk(prefix + '-shake', 'screenShake');
            bindChk(prefix + '-outline', 'enemyOutline');
            bindChk(prefix + '-redmotion', 'reducedMotion');
            bindChk(prefix + '-redflash', 'reducedFlash');
            bindChk(prefix + '-showfps', 'showFps');
        }

        // ==================== MAIN MENU & SUB-SCREENS ====================

        showMainMenu() {
            this._hideAllScreens();
            this.engine.state = 'MENU';
            this.engine.player = null;
            document.getElementById('screen-main-menu').classList.remove('hidden');

            document.getElementById('hall-count').textContent=Object.keys(this.save.data.hall).length+' / '+Eclipse.CLASSES.length;
            const contBtn = document.getElementById('btn-continue-run');
            if (contBtn) {
                const hasRun = this.save.hasActiveRun();
                contBtn.classList.toggle('hidden', !hasRun);
                if (hasRun) {
                    const snap = this.save.getActiveRun();
                    const cls = Eclipse.CLASS_MAP[snap.classId];
                    const mp = Eclipse.MAP_MAP[snap.map && snap.map.mapId];
                    contBtn.textContent = `TIẾP TỤC: ${cls ? cls.name : snap.classId} • ${fmtTime(snap.survivalTime)} • ${mp ? mp.viName : ''}`;
                }
            }

            document.getElementById('menu-best-time').textContent = fmtTime(this.save.data.bestTimeOverall || 0);
            document.getElementById('menu-total-kills').textContent = fmtNum(this.save.data.totalKillsLifetime || 0);
            document.getElementById('menu-syn-count').textContent = `${this.save.data.unlockedSynergies.length} / ${Eclipse.SYNERGIES.length}`;
        }

        showClassSelect() {
            this._hideAllScreens();
            document.getElementById('screen-class-select').classList.remove('hidden');
            this._renderClassSelectGrid();
            this._selectClassCard(this.selectedClassId);
        }

        _classList() {
            if (this.rosterMode === 'new') return Eclipse.CLASSES.filter(c=>c.starfall);
            if (this.rosterMode === 'classic') return Eclipse.CLASSES.filter(c=>!c.starfall);
            return Eclipse.CLASSES;
        }

        _renderClassSelectGrid() {
            document.querySelectorAll('[data-roster]').forEach(btn =>
                btn.setAttribute('aria-pressed', String(btn.dataset.roster === (this.rosterMode || 'all'))));
            const container = document.getElementById('class-cards-grid');
            if (!container) return;
            container.innerHTML = '';
            const records = this.save.data.classRecords || {};

            this._classList().forEach((cls) => {
                const card = document.createElement('div');
                card.className = 'class-card' + (cls.id === this.selectedClassId ? ' selected' : '');
                card.dataset.classId = cls.id;
                card.style.setProperty('--cls-color', cls.color);
                const imgUrl = this.sprites.getDataUrl('class_' + cls.id);
                const rec = records[cls.id];
                const recText = rec ? `Kỷ lục: ${fmtTime(rec.bestTime)} • Lv.${rec.bestLevel}` : 'Chưa chinh phục';
                card.innerHTML = `
                    <div class="class-card-top">
                        <div class="class-avatar-frame"><img src="${imgUrl}" alt="${cls.name}" /></div>
                        <div>
                            <div class="class-name" style="color:${cls.color}">${cls.name}</div>
                            <div class="class-vi">${cls.title}</div>
                            <div class="class-record">${cls.starfall?'<b style="color:var(--cls-color)">MỚI · </b>':''}${recText}</div>
                        </div>
                    </div>
                    <div class="class-playstyle">${cls.playstyle}</div>
                    <div class="class-detail-line"><span>Vũ khí:</span> <strong>${cls.weaponName}</strong> (5 Support Sockets)</div>
                    <div class="class-detail-line"><span>Nội tại (${cls.passiveName}):</span> ${cls.passiveDesc}</div>
                    <div class="class-detail-line"><span>Ultimate (${cls.ultimateName}):</span> ${cls.ultimateDesc}</div>
                    <div class="class-mini-stats">
                        <span>HP ${cls.stats.maxHp}</span><span>Giáp ${cls.stats.armour}</span>
                        <span>Crit ${Math.round((cls.stats.critChance || 0.08) * 100)}%</span><span>Tốc ${cls.stats.moveSpeed}</span>
                    </div>
                `;
                card.addEventListener('click', () => this._selectClassCard(cls.id));
                card.addEventListener('dblclick', () => { this.selectedClassId = cls.id; this.engine.beginNewRunWithMapRoll(cls.id, false); });
                container.appendChild(card);
            });
        }

        _selectClassCard(classId) {
            this.selectedClassId = classId;
            document.querySelectorAll('.class-card').forEach((el) => el.classList.toggle('selected', el.dataset.classId === classId));
            const cls = Eclipse.CLASS_MAP[classId];
            const btn = document.getElementById('btn-class-start');
            if (btn && cls) { btn.textContent = `ROLL ĐỊA HÌNH VỚI ${cls.name}`; btn.style.borderColor = cls.color; }
        }

        // ==================== MAP ROLL ANIMATION (2.4s + SKIP + ENTER ARENA) ====================

        showMapRollModal(chosenMap, onEnterArena) {
            this._hideAllScreens();
            this._mapRollChosen = chosenMap;
            this._mapRollCallback = onEnterArena;
            this._mapRollDone = false;

            const modal = document.getElementById('modal-map-roll');
            modal.classList.remove('hidden');
            const revealBox = document.getElementById('map-reveal-box');
            const skipBtn = document.getElementById('btn-map-skip');
            const enterBtn = document.getElementById('btn-enter-arena');
            revealBox.classList.add('hidden');
            enterBtn.classList.add('hidden');
            skipBtn.classList.remove('hidden');

            // Dải thẻ địa hình trượt ngang qua tâm màn hình (tách RNG hoạt ảnh khỏi RNG gameplay!)
            const strip = document.getElementById('map-roll-strip');
            const targetIdx = 26;
            const totalCards = 34;
            const cardsHtml = [];
            for (let i = 0; i < totalCards; i++) {
                const m = i === targetIdx ? chosenMap : Eclipse.MAPS[(i * 5 + 3) % Eclipse.MAPS.length];
                cardsHtml.push(`
                    <div class="map-roll-card ${i === targetIdx ? 'is-winner' : ''}" style="--mcol:${m.color};background:linear-gradient(180deg, ${m.tileA}, ${m.bgBase})">
                        <div class="mrc-code">${m.code}</div>
                        <div class="mrc-name" style="color:${m.color}">${m.name}</div>
                        <div class="mrc-vi">${m.viName}</div>
                        <div class="mrc-mech">${m.mechanicName}</div>
                    </div>
                `);
            }
            strip.innerHTML = cardsHtml.join('');

            const cardStride = 234; // 220px width + 14px gap
            const viewportW = strip.parentElement.clientWidth || 920;
            const finalOffset = targetIdx * cardStride - viewportW * 0.5 + 110;
            const durationMs = this.save.getSettings().reducedMotion ? 450 : 2300;
            const startTime = performance.now();
            let lastTickIdx = -1;

            cancelAnimationFrame(this._mapRollRaf);
            const animate = (now) => {
                if (this._mapRollDone) return;
                const t = Math.min(1, (now - startTime) / durationMs);
                // Cubic ease-out giảm tốc mượt mà dừng đúng tâm thẻ đã Roll!
                const eased = 1 - Math.pow(1 - t, 3.2);
                const curOffset = eased * finalOffset;
                strip.style.transform = `translateX(${-curOffset}px)`;

                const curCard = Math.floor((curOffset + viewportW * 0.5) / cardStride);
                if (curCard !== lastTickIdx) { lastTickIdx = curCard; this.engine.audio.playMapTick(); }

                if (t < 1) this._mapRollRaf = requestAnimationFrame(animate);
                else this._finishMapRollReveal(false);
            };
            this._mapRollRaf = requestAnimationFrame(animate);
        }

        _finishMapRollReveal(skipped) {
            if (this._mapRollDone) return;
            this._mapRollDone = true;
            cancelAnimationFrame(this._mapRollRaf);

            const m = this._mapRollChosen;
            const strip = document.getElementById('map-roll-strip');
            const viewportW = strip.parentElement.clientWidth || 920;
            strip.style.transform = `translateX(${-(26 * 234 - viewportW * 0.5 + 110)}px)`;
            const winnerEl = strip.querySelector('.is-winner');
            if (winnerEl) winnerEl.classList.add('revealed');

            this.engine.audio.playMapReveal();
            document.getElementById('btn-map-skip').classList.add('hidden');
            document.getElementById('btn-enter-arena').classList.remove('hidden');

            const rev = document.getElementById('map-reveal-box');
            rev.classList.remove('hidden');
            rev.style.borderColor = m.color;
            rev.innerHTML = `
                <div class="mrev-title" style="color:${m.color}">${m.code} — ${m.name} (${m.viName})</div>
                <div class="mrev-mech"><b>Cơ chế địa hình — ${m.mechanicName}:</b> ${m.mechanicDesc}</div>
                <div class="mrev-tip">✦ Mẹo khai thác: ${m.tip}</div>
                <div class="muted" style="font-size:11px;margin-top:6px;">Seed: #${this.engine.mapSystem.seed}${skipped ? ' (Đã bỏ qua hoạt ảnh — giữ nguyên kết quả Roll)' : ''}</div>
            `;
        }

        // ==================== ENCYCLOPEDIA (SYNERGIES / WEAPONS / PASSIVES / SUPPORTS / MAPS / BESTIARY) ====================

        showEncyclopedia(tab) {
            this._hideAllScreens();
            document.getElementById('screen-encyclopedia').classList.remove('hidden');
            document.querySelectorAll('.ency-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
            const body = document.getElementById('ency-content');
            if (!body) return;

            if (tab === 'synergies') {
                let html = `<div class="ency-summary">Tổng cộng <strong>${Eclipse.SYNERGIES.length} Synergy</strong> (Stage 1 Activated + Stage 2 Awakened với Weapon Support)</div><div class="ency-grid">`;
                Eclipse.SYNERGIES.forEach((syn) => {
                    const disc = this.save.isSynergyDiscovered(syn.id);
                    const awak = this.save.isSynergyAwakened(syn.id);
                    const reqHtml = syn.requires.map((r) => {
                        const obj = r.type === 'weapon' ? Eclipse.WEAPON_MAP[r.id] : Eclipse.BUFF_MAP[r.id];
                        return `<span class="req-pill">${obj ? obj.name : r.id} Lv.${r.level}+</span>`;
                    }).join(' + ');
                    const supObj = syn.awakeningSupport ? Eclipse.SUPPORT_MAP[syn.awakeningSupport] : null;
                    html += `
                        <div class="ency-card ${disc ? 'unlocked' : 'locked'}" style="--accent:${syn.color}">
                            <div class="ency-card-head">
                                <strong style="color:${syn.color}">${syn.name}</strong>
                                <span class="ency-badge ${awak ? 'ok' : (disc ? 'ok' : '')}">${awak ? '★ AWAKENED' : (disc ? 'ACTIVATED' : 'CHƯA MỞ')}</span>
                            </div>
                            <div class="ency-sub">${syn.viName}</div>
                            <div class="ency-reqs">${reqHtml}</div>
                            <div class="ency-desc">${syn.desc}</div>
                            ${supObj ? `<div class="ency-desc" style="color:#FF9F2E;margin-top:4px;">★ Awakening (+${supObj.name}): ${syn.awakenedDesc || ''}</div>` : ''}
                        </div>
                    `;
                });
                body.innerHTML = html + '</div>';
            } else if (tab === 'weapons') {
                let html = `<div class="ency-summary"><strong>${Eclipse.WEAPONS.length} Vũ Khí</strong>  · ${Eclipse.WEAPONS.filter(w=>!w.legacy).length} vũ khí cơ bản. Xem ${Eclipse.WEAPONS.filter(w=>w.legacy).length} vũ khí độc quyền trong Nhân vật đã hoàn thành.</div><div class="ency-grid">`;
                Eclipse.WEAPONS.filter(w=>!w.legacy).forEach((w) => {
                    const iconUrl = this.sprites.getDataUrl('icon_' + w.icon);
                    const tagsHtml = (w.tags || []).slice(0, 5).map((t) => `<span class="tag-chip">${t}</span>`).join('');
                    html += `
                        <div class="ency-card unlocked" style="--accent:${w.color}">
                            <div class="ency-icon-title"><img src="${iconUrl}" /><div><strong style="color:${w.color}">${w.name}</strong><div class="ency-sub">${w.viName} • ${Eclipse.DAMAGE_TYPE_LABELS[w.damageType]}</div></div></div>
                            <div class="tag-row">${tagsHtml}</div>
                            <div class="ency-desc">${w.desc}</div>
                            <div class="ency-milestones"><div>${w.milestones[4]}</div><div>${w.milestones[8]}</div><div style="color:#FF9F2E">${w.milestones[12]}</div></div>
                        </div>
                    `;
                });
                body.innerHTML = html + '</div>';
            } else if (tab === 'supports') {
                let html = `<div class="ency-summary"><strong>${Eclipse.SUPPORTS.length} Weapon Support Skills</strong> (8 Nhóm — Gắn bằng chuột phải vào vũ khí)</div><div class="ency-grid">`;
                Eclipse.SUPPORTS.forEach((s) => {
                    const url = this.sprites.getDataUrl('icon_' + s.icon);
                    html += `
                        <div class="ency-card unlocked" style="--accent:${s.color}">
                            <div class="ency-icon-title"><img src="${url}" /><div><strong style="color:${s.color}">${s.code} • ${s.name}</strong><div class="ency-sub">${s.viName} (${Eclipse.SUPPORT_GROUPS[s.group]})</div></div></div>
                            <div class="ency-desc">${s.desc}</div>
                            <div class="ency-sub" style="margin-top:5px;">Tags: ${s.compatibleTags.join(', ')}</div>
                        </div>
                    `;
                });
                body.innerHTML = html + '</div>';
            } else if (tab === 'buffs') {
                let html = `<div class="ency-summary"><strong>${Eclipse.BUFFS.length} Passive Skills</strong>  · ${Eclipse.BUFFS.filter(b=>!b.legacy).length} nội tại cơ bản. Xem ${Eclipse.BUFFS.filter(b=>b.legacy).length} nội tại độc quyền trong Nhân vật đã hoàn thành.</div><div class="ency-grid">`;
                Eclipse.BUFFS.filter(b=>!b.legacy).forEach((b) => {
                    const url = this.sprites.getDataUrl('icon_' + b.icon);
                    html += `
                        <div class="ency-card unlocked" style="--accent:${b.color}">
                            <div class="ency-icon-title"><img src="${url}" /><div><strong style="color:${b.color}">${b.name}</strong><div class="ency-sub">${b.viName}</div></div></div>
                            <div class="ency-desc">${b.descPerLv}</div>
                        </div>
                    `;
                });
                body.innerHTML = html + '</div>';
            } else if (tab === 'maps') {
                let html = `<div class="ency-summary"><strong>${Eclipse.MAPS.length} Địa Hình</strong> &amp; <strong>${Eclipse.ARENA_EFFECTS.length} Arena Effects (5 Độ Hiếm)</strong></div><h3 class="ency-sec-title">12 ĐỊA HÌNH (MAP MECHANICS)</h3><div class="ency-grid">`;
                Eclipse.MAPS.forEach((m) => {
                    html += `
                        <div class="ency-card unlocked" style="--accent:${m.color}">
                            <strong style="color:${m.color}">${m.code} — ${m.name} (${m.viName})</strong>
                            <div class="ency-sub" style="color:#E8BC66;margin-top:3px;">${m.mechanicName}</div>
                            <div class="ency-desc">${m.mechanicDesc}</div>
                            <div class="ency-sub" style="margin-top:4px;">Mẹo: ${m.tip}</div>
                        </div>
                    `;
                });
                html += `</div><h3 class="ency-sec-title">6 ARENA EFFECTS (COMMON → LEGENDARY)</h3><div class="ency-grid">`;
                Eclipse.ARENA_EFFECTS.forEach((ae) => {
                    html += `
                        <div class="ency-card unlocked" style="--accent:${ae.color}">
                            <strong style="color:${ae.color}">${ae.name} — ${ae.viName}</strong>
                            <div class="ency-desc">${ae.baseDesc}</div>
                            <div class="ency-milestones">
                                <div style="color:#C2CAD8">Common: ${ae.tiers.common.desc}</div>
                                <div style="color:#4D9BFF">Rare: ${ae.tiers.rare.desc}</div>
                                <div style="color:#FF9F2E">Legendary: ${ae.tiers.legendary.desc}</div>
                            </div>
                        </div>
                    `;
                });
                body.innerHTML = html + '</div>';
            } else if (tab === 'bestiary') {
                let html = `<div class="ency-summary">5 Boss Huyền Thoại • ${Eclipse.ENEMY_TYPES.length} Chủng Quái • ${Eclipse.MUTATIONS.length} Mutations</div><h3 class="ency-sec-title">5 BOSS (3 PHASE • MULTI-BOSS)</h3><div class="ency-grid">`;
                Eclipse.BOSSES.forEach((b) => {
                    html += `<div class="ency-card unlocked" style="--accent:${b.color}"><div class="ency-icon-title"><img src="${this.sprites.getDataUrl('boss_' + b.id)}" /><div><strong style="color:${b.color}">${b.name}</strong><div class="ency-sub">${b.subtitle}</div></div></div><div class="ency-desc">${b.desc}</div></div>`;
                });
                html += `</div><h3 class="ency-sec-title">${Eclipse.ENEMY_TYPES.length} LOẠI QUÁI VẬT</h3><div class="ency-grid">`;
                Eclipse.ENEMY_TYPES.forEach((en) => {
                    html += `<div class="ency-card unlocked" style="--accent:${en.color}"><div class="ency-icon-title"><img src="${this.sprites.getDataUrl('enemy_' + en.id)}" /><div><strong style="color:${en.color}">${en.name}</strong><div class="ency-sub">${en.viName}</div></div></div><div class="ency-desc">${en.desc}</div></div>`;
                });
                body.innerHTML = html + '</div>';
            }
        }

        showStatistics() {
            this._hideAllScreens();
            document.getElementById('screen-statistics').classList.remove('hidden');
            const data = this.save.data;
            document.getElementById('stats-class-records').innerHTML = Eclipse.CLASSES.map((c) => {
                const r = data.classRecords[c.id];
                return `<div class="stat-rec-card" style="border-left:3px solid ${c.color}"><strong style="color:${c.color}">${c.name}</strong>${r ? `<div>Thời gian: <b>${fmtTime(r.bestTime)}</b> • Lv.<b>${r.bestLevel}</b></div><div>Kills: <b>${fmtNum(r.bestKills)}</b> • Peak DPS: <b>${fmtNum(r.bestPeakDps)}</b></div>` : '<div class="muted">Chưa có kỷ lục</div>'}</div>`;
            }).join('');
            document.getElementById('stats-history-body').innerHTML = data.history.length
                ? data.history.map((h) => `<tr><td>${h.className}${h.debugUsed ? ' <span class="dbg-tag">DEBUG</span>' : ''}</td><td>${fmtTime(h.time)}</td><td>Lv.${h.level}</td><td>${fmtNum(h.kills)} (${h.bosses} Boss)</td><td>${fmtNum(h.peakDps)}</td><td>${fmtNum(h.totalDamage)}</td><td>${h.causeOfDeath}</td></tr>`).join('')
                : '<tr><td colspan="7" class="muted" style="text-align:center;padding:18px;">Chưa có lịch sử lượt chơi.</td></tr>';
        }

        showSettings() {
            this._hideAllScreens();
            document.getElementById('screen-settings').classList.remove('hidden');
            this._wireVisualSettingsControls('menu');
        }

        // ==================== GAMEPLAY HUD ====================

        showGameplayHUD() {
            this._hideAllScreens();
            this._lastHudWeaponSig = '';
            this._lastHudBuffSig = '';
            this.charSheetTab = 'stats';
            document.getElementById('hud-layer').classList.remove('hidden');
        }

        updateHUD(engine) {
            const p = engine.player;
            if (!p) return;

            const avatar = document.getElementById('hud-avatar');
            if (avatar && avatar.dataset.cls !== p.classId) {
                avatar.src = this.sprites.getDataUrl('class_' + p.classId);
                avatar.dataset.cls = p.classId;
            }
            cell('hud-class-name').textContent = p.classData.name + (engine.debugUsed ? ' [DEBUG]' : '');
            cell('hud-level').textContent = 'LV ' + engine.expSystem.level;

            const hpPct = Math.max(0, Math.min(100, (p.hp / p.stats.maxHp) * 100));
            cell('hud-hp-fill').style.width = hpPct + '%';
            cell('hud-hp-text').textContent = `${Math.ceil(p.hp)} / ${p.stats.maxHp}`;

            const shPct = p.stats.maxShield > 0 ? Math.max(0, Math.min(100, (p.shield / p.stats.maxShield) * 100)) : 0;
            cell('hud-shield-fill').style.width = shPct + '%';
            cell('hud-shield-text').textContent = p.shield > 0 ? `Shield ${Math.round(p.shield)}` : '';

            // Class Resource / DPS
            const resFill = cell('hud-res-fill');
            const resText = cell('hud-res-text');
            let resVal = 0, resMax = 100, resLabel = '';
            if (p.classData.starfall && engine.mastery) {
                [resVal,resMax,resLabel] = engine.mastery.meter(engine);
            } else if (p.stats.rageEnabled && p.stats.maxRage > 0) {
                resVal = Math.floor(p.rage); resMax = p.stats.maxRage; resLabel = `RAGE ${resVal}/${resMax}`;
            } else if (p.classId === 'necromancer') {
                resVal = p.souls; resMax = p.soulsMax; resLabel = `SOULS ${resVal}/${resMax}`;
            } else if (p.classId === 'blood_reaper') {
                resVal = Math.round((1 - p.hp / p.stats.maxHp) * 60); resMax = 60; resLabel = `BLOOD +${resVal}% More`;
            } else {
                resVal = Math.round(engine.statsManager.currentDps); resMax = Math.max(1, resVal); resLabel = `DPS (10s): ${fmtNum(engine.statsManager.currentDps)}`;
            }
            resFill.style.background = p.classData.resourceColor;
            resFill.style.width = Math.min(100, (resVal / Math.max(1, resMax)) * 100) + '%';
            resText.textContent = resLabel;
            cell('hud-res-row').title=p.classData.passiveName+' — '+p.classData.passiveDesc;

            // Top-Center: Eclipse Moon + Timer + Tier Badge + EXP Bar + Multi-Boss Stack
            cell('hud-timer').textContent = fmtTime(engine.survivalTime);
            const moonProg = engine.tierSystem.getMoonEclipseProgress(engine.survivalTime);
            const moonShadow = cell('hud-moon-shadow');
            const moonWrap = cell('hud-moon');
            if (moonShadow && moonWrap) {
                // Dịch chuyển đĩa bóng tối che dần mặt trăng từ 04:55 -> Nhật Thực toàn phần tại 05:00!
                const offsetPct = 105 - moonProg * 105;
                moonShadow.style.transform = `translateX(${offsetPct}%)`;
                moonWrap.classList.toggle('eclipsed', moonProg >= 0.98);
                moonWrap.classList.toggle('closing', moonProg > 0.15 && moonProg < 0.98);
            }
            const tierBadge = cell('hud-tier-badge');
            if (tierBadge) {
                const t = engine.tierSystem.currentTier;
                tierBadge.textContent = `TIER ${t.tier} · ${t.viName.toUpperCase()}  [T]`;
                tierBadge.style.color = t.color;
                tierBadge.style.borderColor = t.color;
            }

            const expPct = Math.min(100, (engine.expSystem.exp / Math.max(1, engine.expSystem.requiredExp)) * 100);
            cell('hud-exp-fill').style.width = expPct + '%';
            cell('hud-exp-text').textContent = `${Math.floor(engine.expSystem.exp)} / ${engine.expSystem.requiredExp} EXP (×${(engine.expSystem.currentTimeMult*engine.expSystem.paceMult).toFixed(2)})`;

            const bossStack = document.getElementById('hud-boss-box');
            const bosses = engine.activeBosses;
            bossStack.classList.toggle('hidden', !bosses.length);
            if (bosses.length) {
                // Only compact the overlay. All bosses remain in combat and have individual bars in the tier sheet.
                const nearest = bosses.slice().sort((a,b)=>((a.x-p.x)**2+(a.y-p.y)**2)-((b.x-p.x)**2+(b.y-p.y)**2));
                bossStack.innerHTML = nearest.slice(0,3).map(b=>this._bossBar(b)).join('') +
                    (bosses.length>3 ? `<button class="boss-total hud-interactive">+${bosses.length-3} boss khác · Xem tất cả [T]</button>` : '');
                bossStack.onpointerdown = ev => {
                    if (ev.button===0 && ev.target.closest('.boss-total')) this.toggleCharacterSheet(true,'tier');
                };
                bossStack.onclick = ev => {
                    if (!ev.detail && ev.target.closest('.boss-total')) this.toggleCharacterSheet(true,'tier');
                };
            }

            // Active Map & Arena Effect Pills
            const mapPill = cell('hud-map-pill');
            if (mapPill) {
                const m = engine.mapSystem.mapDef;
                mapPill.style.borderColor = m.color;
                mapPill.style.color = m.color;
                mapPill.textContent = `🗺 ${m.viName}`;
                mapPill.title = `${m.mechanicName}: ${m.mechanicDesc} (Nhấn để xem chi tiết)`;
            }
            const arenaPill = cell('hud-arena-pill');
            if (arenaPill) {
                const ae = engine.arenaEffectSystem.activeEffect;
                if (ae) {
                    arenaPill.style.borderColor = ae.rarity.color;
                    arenaPill.style.color = ae.rarity.color;
                    arenaPill.textContent = `⚡ ${ae.def.name} [${ae.rarity.en}] (${Math.ceil(ae.remaining)}s)`;
                    arenaPill.title = `${ae.tierData.desc} • Hồi chiêu: ${ae.cooldownTimer.toFixed(1)}s`;
                } else {
                    const nextAe = Math.max(0, Math.ceil(engine.arenaEffectSystem.nextRollSec - engine.survivalTime));
                    arenaPill.style.borderColor = '#3A4568';
                    arenaPill.style.color = '#8E99B3';
                    arenaPill.textContent = `⚡ Arena: ${nextAe}s`;
                }
            }

            // Top-Right Counters & Mutations
            cell('hud-kills').textContent = fmtNum(engine.statsManager.kills);
            cell('hud-elites').textContent = engine.statsManager.eliteKills;
            cell('hud-bosses').textContent = engine.statsManager.bossKills;

            const mutBox = cell('hud-mutations');
            if (mutBox) {
                const activeMuts = engine.mutationSystem.active;
                const nextIn = Math.max(0, Math.ceil(Eclipse.GAME_CONFIG.SPAWN.MUTATION_INTERVAL - engine.mutationSystem.timer));
                mutBox.innerHTML = `<div class="hud-mut-header">Mutation T${engine.mutationSystem.tier} • ${nextIn}s</div>` +
                    (activeMuts.length ? '<div class="hud-mut-list">' + activeMuts.map((m) => `<span class="hud-mut-pill" style="border-color:${m.color};color:${m.color}" title="${m.desc}">${m.name}</span>`).join('') + '</div>' : '<div class="hud-mut-empty">Chưa biến dị</div>');
            }

            const comboEl = cell('hud-combo');
            if (comboEl) {
                if (engine.statsManager.comboCount >= 5) {
                    const tier = engine.statsManager.currentComboTier;
                    comboEl.classList.remove('hidden');
                    comboEl.style.color = tier ? tier.color : '#E8BC66';
                    comboEl.innerHTML = `<strong>${engine.statsManager.comboCount}</strong> COMBO ${tier ? `<span class="combo-tier">${tier.label}</span>` : ''}`;
                } else comboEl.classList.add('hidden');
            }

            // Bottom Weapon Bar (with 5 Support Dots & Right-Click handler!) & Buff Bar
            this._renderWeaponAndBuffBar(engine);

            const ultPct = Math.min(100, (p.ultimateCharge / Eclipse.GAME_CONFIG.ULTIMATE.MAX_CHARGE) * 100);
            cell('hud-ult-fill').style.width = ultPct + '%';
            const wait = engine.settings.autoUltimate && (engine.mastery.garden > 0 || p.activeStormTimer>0);
            cell('hud-ult-text').textContent = ultPct < 100 ? `[Q] ${Math.floor(ultPct)}%` :
                engine.settings.autoUltimate ? (wait ? 'ĐANG THI TRIỂN' : 'ĐỢI MỤC TIÊU') : '[Q] SẴN SÀNG';
            cell('hud-ult-box').title='[Q] '+p.classData.ultimateName+' — '+p.classData.ultimateDesc;
            cell('hud-ult-box').classList.toggle('ready', ultPct >= 100);

            const dashPct = p.dashCooldownTimer <= 0 ? 100 : Math.max(0, 100 - (p.dashCooldownTimer / p.stats.dashCooldown) * 100);
            cell('hud-dash-fill').style.width = dashPct + '%';
            cell('hud-dash-text').textContent = p.dashCooldownTimer <= 0 ? '[SPACE] DASH' : p.dashCooldownTimer.toFixed(1) + 's';
            cell('hud-dash-box').classList.toggle('ready', p.dashCooldownTimer <= 0);

            if (this.debugPanel && this.debugPanel.visible) this.debugPanel.refresh();
            if (this.charSheetOpen && this.charSheetTab === 'stats') this._renderCharacterSheetContent();
        }

        _renderWeaponAndBuffBar(engine) {
            const wBar = document.getElementById('hud-weapons');
            const bBar = document.getElementById('hud-buffs');
            if (!wBar || !bBar) return;

            const weapons = engine.weaponSystem.getAll();
            const lowHpBlood = engine.player.hp < engine.player.stats.maxHp * 0.4;
            const wSig = weapons.map((w) => `${w.id}:${w.level}:${engine.supportSystem.getFilledSocketCount(w.id)}:${lowHpBlood && engine.supportSystem.hasSupportEquipped(w.id, 'blood_pact')}`).join('|');

            if (wSig !== this._lastHudWeaponSig) {
                this._lastHudWeaponSig = wSig;
                wBar.innerHTML = '';
                for (let i = 0; i < Eclipse.GAME_CONFIG.MAX_WEAPON_SLOTS; i++) {
                    const slot = weapons[i];
                    const div = document.createElement('div');
                    if (slot) {
                        const def = Eclipse.WEAPON_MAP[slot.id];
                        const filled = engine.supportSystem.getFilledSocketCount(slot.id);
                        const bpPulse = lowHpBlood && engine.supportSystem.hasSupportEquipped(slot.id, 'blood_pact');
                        div.className = `hud-slot weapon-slot${slot.level >= 12 ? ' awakened' : ''}${bpPulse ? ' blood-pulse' : ''}`;
                        div.style.borderColor = def.color;
                        div.title = `${def.name} Lv.${slot.level} (${filled}/5 Support) — CHUỘT PHẢI để gắn Support!`;
                        let dots = '';
                        for (let d = 0; d < 5; d++) dots += `<i class="sock-dot${d < filled ? ' on' : ''}"></i>`;
                        div.innerHTML = `
                            <img src="${this.sprites.getDataUrl('icon_' + def.icon)}" />
                            <span class="slot-lv">${slot.level >= 12 ? 'MAX' : slot.level}</span>
                            ${slot.locked ? '<span class="slot-lock">★</span>' : ''}
                            <div class="sock-dots">${dots}</div>
                        `;
                        // Ngăn menu chuột phải mặc định RIÊNG tại biểu tượng vũ khí và mở Weapon Details!
                        div.addEventListener('contextmenu', (ev) => {
                            ev.preventDefault();
                            ev.stopPropagation();
                            engine.openWeaponDetails(slot.id);
                        });
                    } else {
                        div.className = 'hud-slot empty';
                    }
                    wBar.appendChild(div);
                }
            }

            const buffs = engine.buffSystem.getAll();
            const bSig = buffs.map((b) => `${b.id}:${b.level}`).join('|');
            if (bSig !== this._lastHudBuffSig) {
                this._lastHudBuffSig = bSig;
                let bHtml = '';
                for (let i = 0; i < Eclipse.GAME_CONFIG.MAX_BUFF_SLOTS; i++) {
                    const slot = buffs[i];
                    if (slot) {
                        const def = Eclipse.BUFF_MAP[slot.id];
                        bHtml += `<div class="hud-slot buff-slot${slot.level >= 12 ? ' awakened' : ''}" style="border-color:${def.color}" title="${def.name} Lv.${slot.level}: ${def.descPerLv}"><img src="${this.sprites.getDataUrl('icon_' + def.icon)}" /><span class="slot-lv">${slot.level}</span></div>`;
                    } else {
                        bHtml += '<div class="hud-slot buff-slot empty"></div>';
                    }
                }
                bBar.innerHTML = bHtml;
            }
        }

        // ==================== WEAPON DETAILS PANEL (5 SUPPORT SOCKETS & INVENTORY) ====================

        showWeaponDetailsModal(weaponId, engine) {
            this.activeWeaponDetailsId = weaponId;
            this.activeSocketIndex = 0;
            this.previewSupportUid = null;
            document.getElementById('modal-weapon-details').classList.remove('hidden');
            this._renderWeaponDetails(engine);
        }

        hideWeaponDetailsModal() {
            document.getElementById('modal-weapon-details').classList.add('hidden');
            this.activeWeaponDetailsId = null;
            this.previewSupportUid = null;
        }

        _renderWeaponDetails(engine) {
            const wid = this.activeWeaponDetailsId;
            const slot = engine.weaponSystem.map[wid];
            const def = Eclipse.WEAPON_MAP[wid];
            if (!slot || !def) return;

            const p = engine.player;
            const st = p.stats;
            const sup = engine.supportSystem;
            const curProf = sup.computeWeaponSupportProfile(wid);
            const curDmg = engine.weaponSystem.getWeaponDamage(def, slot.level) * curProf.dmgMult;
            const curCd = engine.weaponSystem.getEffectiveCooldown(def, slot.level, st, curProf, p);
            const wStat = engine.statsManager.getWeaponStat(wid);

            // Preview sau khi gắn Support đang chọn (nếu có)
            let prevProf = null;
            let synDelta = null;
            const prevItem = this.previewSupportUid ? sup.getItemByUid(this.previewSupportUid) : null;
            if (prevItem) {
                prevProf = sup.computeWeaponSupportProfile(wid, { index: this.activeSocketIndex, supportId: prevItem.supportId });
                synDelta = engine.synergySystem.previewSupportSynergyDelta(wid, this.activeSocketIndex, prevItem.supportId, engine.weaponSystem, engine.buffSystem, sup);
            }

            const diffSpan = (before, after, fmt, invertGood) => {
                if (!prevProf || Math.abs(after - before) < 1e-4) return `<strong>${fmt(before)}</strong>`;
                const better = invertGood ? (after < before) : (after > before);
                return `<strong>${fmt(before)}</strong> → <strong class="${better ? 'diff-up' : 'diff-down'}">${fmt(after)}</strong>`;
            };

            const nextDmg = prevProf ? engine.weaponSystem.getWeaponDamage(def, slot.level) * prevProf.dmgMult : curDmg;
            const nextCd = prevProf ? engine.weaponSystem.getEffectiveCooldown(def, slot.level, st, prevProf, p) : curCd;
            const curProj = st.projectileCount + curProf.projCountAdd;
            const nextProj = prevProf ? (st.projectileCount + prevProf.projCountAdd) : curProj;
            const curAoe = st.areaOfEffect * curProf.areaMult * 100;
            const nextAoe = prevProf ? (st.areaOfEffect * prevProf.areaMult * 100) : curAoe;
            const curDur = st.duration * curProf.durationMult * 100;
            const nextDur = prevProf ? (st.duration * prevProf.durationMult * 100) : curDur;
            let socketExtras = '';
            if (def.tags.includes('totem')) {
                const thorn = wid === 'briar_seed';
                const base = thorn ? engine.mastery.basicTotems(engine, slot.level) : (slot.level >= 12 ? 2 : 1);
                const total = prof => base + prof.summonAdd;
                socketExtras += '<div class="cs-row"><span>' + (thorn ? 'Trụ Gai thường trực' : 'Số trụ mỗi lần gọi') +
                    '</span>' + diffSpan(total(curProf), total(prevProf || curProf), String, false) + '</div>';
            }
            if (def.tags.includes('projectile') || def.tags.includes('chain')) {
                const extra = prof => st.chainCount + prof.chainAdd;
                socketExtras += '<div class="cs-row"><span>Số lần nảy thêm</span>' +
                    diffSpan(extra(curProf), extra(prevProf || curProf), v => '+' + v, false) + '</div>';
            }

            // Header & Left Info
            document.getElementById('wd-head-title').innerHTML = `
                <img src="${this.sprites.getDataUrl('icon_' + def.icon)}" class="wd-icon" />
                <div>
                    <div style="color:${def.color};font-size:19px;font-weight:900;">${def.name} <span class="wd-lv-pill">LV.${slot.level}${slot.locked ? ' • ĐỘC QUYỀN' : ''}</span></div>
                    <div class="muted" style="font-size:12px;">${def.viName} • ${Eclipse.DAMAGE_TYPE_LABELS[def.damageType]}</div>
                    <div class="tag-row">${def.tags.map((t) => `<span class="tag-chip">${t.toUpperCase()}</span>`).join('')}</div>
                </div>
            `;

            // Stats & Synergies Column
            const wSyns = engine.synergySystem.getWeaponSynergies(wid, engine.weaponSystem, engine.buffSystem, sup);
            const synHtml = wSyns.length === 0 ? '<div class="muted">Không có Synergy riêng</div>' : wSyns.map((ws) => {
                const badge = ws.awakened ? '<span class="ency-badge ok">★ AWAKENED</span>' : (ws.active ? '<span class="ency-badge ok">ACTIVATED</span>' : '<span class="ency-badge">CHƯA KÍCH</span>');
                const reqs = ws.reqStatus.map((r) => `<span class="${r.met ? 'diff-up' : 'muted'}">${r.name} (${r.current}/${r.needed})</span>`).join(' + ');
                return `
                    <div class="wd-syn-box" style="border-left-color:${ws.synergy.color}">
                        <div class="wd-syn-top"><strong style="color:${ws.synergy.color}">${ws.synergy.name}</strong>${badge}</div>
                        <div style="font-size:11px;">${reqs}</div>
                        <div style="font-size:11px;color:#DCE3F0;margin-top:3px;">${ws.synergy.desc}</div>
                        ${ws.awakeningSupportName ? `<div style="font-size:11px;color:#FF9F2E;margin-top:2px;">★ Awakening Support: <b>${ws.awakeningSupportName}</b> ${ws.cooldownLeft > 0 ? `(CD ${ws.cooldownLeft.toFixed(1)}s)` : ''}</div>` : ''}
                    </div>
                `;
            }).join('');

            document.getElementById('wd-stats-col').innerHTML = `
                <div class="wd-desc">${def.desc}</div>
                <div class="cs-row"><span>Base Damage</span><strong>${Math.round(engine.weaponSystem.getWeaponDamage(def, slot.level))}</strong></div>
                <div class="cs-row"><span>Current Damage</span>${diffSpan(curDmg, nextDmg, (v) => Math.round(v), false)}</div>
                <div class="cs-row"><span>Cooldown / Interval</span>${diffSpan(curCd, nextCd, (v) => v.toFixed(2) + 's', true)}</div>
                <div class="cs-row"><span>Attack Speed</span><strong>${Math.round(st.attackSpeed * curProf.attackSpeedMult * 100)}%</strong></div>
                <div class="cs-row"><span>Crit Chance / Bonus</span><strong>${Math.round(st.critChance * 100)}% / +${Math.round(st.critDamageBonus * 100)}%</strong></div>
                <div class="cs-row"><span>Bonus Projectiles</span>${diffSpan(curProj, nextProj, (v) => '+' + v, false)}</div>
                ${socketExtras}
                <div class="cs-row"><span>Area of Effect</span>${diffSpan(curAoe, nextAoe, (v) => Math.round(v) + '%', false)}</div>
                <div class="cs-row"><span>Duration</span>${diffSpan(curDur, nextDur, (v) => Math.round(v) + '%', false)}</div>
                <div class="cs-row"><span>DPS (10s) / Total Dmg</span><strong style="color:#FFE066">${fmtNum(wStat.dps)}/s • ${fmtNum(wStat.totalDamage)} (${wStat.sharePct.toFixed(1)}%)</strong></div>
                <div class="cs-row"><span>Tổng Hits / Kills</span><strong>${fmtNum(wStat.hits)} / ${fmtNum(wStat.kills)}</strong></div>
                <h4 style="color:var(--gold);margin:12px 0 6px;font-size:12px;">SYNERGY CỦA VŨ KHÍ</h4>
                ${synHtml}
            `;

            // 5 Support Sockets
            const equipped = sup.getEquippedSupports(wid);
            const socketsEl = document.getElementById('wd-sockets');
            socketsEl.innerHTML = '';
            for (let i = 0; i < 5; i++) {
                const it = equipped[i];
                const sDef = it ? Eclipse.SUPPORT_MAP[it.supportId] : null;
                const box = document.createElement('div');
                box.className = `wd-socket${i === this.activeSocketIndex ? ' selected' : ''}${sDef ? ' filled' : ' empty'}`;
                box.style.setProperty('--scol', sDef ? sDef.color : '#3B4563');
                box.innerHTML = sDef
                    ? `<img src="${this.sprites.getDataUrl('icon_' + sDef.icon)}" /><div class="wd-sock-name">${sDef.name}</div><button class="wd-unequip-btn" title="Tháo Support">✕</button>`
                    : `<div class="wd-sock-plus">+</div><div class="wd-sock-name">Socket ${i + 1}</div>`;
                box.addEventListener('click', () => { this.activeSocketIndex = i; this.previewSupportUid = null; this._renderWeaponDetails(engine); });
                const unBtn = box.querySelector('.wd-unequip-btn');
                if (unBtn) {
                    unBtn.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        sup.unequip(wid, i);
                        engine.audio.playSocketUnequip();
                        engine.synergySystem.evaluate(engine.weaponSystem, engine.buffSystem, engine, sup);
                        engine.player.recalculateStats();
                        this._renderWeaponDetails(engine);
                    });
                }
                socketsEl.appendChild(box);
            }

            // Support Inventory List (tương thích lên trước, không tương thích làm mờ + nêu lý do!)
            const invEl = document.getElementById('wd-inventory');
            const filterEl = document.getElementById('wd-sup-filter');
            const searchEl = document.getElementById('wd-sup-search');
            if (filterEl && !filterEl._bound) {
                filterEl._bound = true;
                filterEl.addEventListener('change', () => { this.supportFilterGroup = filterEl.value; this._renderWeaponDetails(engine); });
            }
            if (searchEl && !searchEl._bound) {
                searchEl._bound = true;
                searchEl.addEventListener('input', () => { this.supportSearch = searchEl.value.trim().toLowerCase(); this._renderWeaponDetails(engine); });
            }

            const items = sup.inventory.map((it) => {
                const sDef = Eclipse.SUPPORT_MAP[it.supportId];
                const chk = sup.checkCompatibility(wid, it.supportId, this.activeSocketIndex);
                return { it, sDef, chk };
            }).filter((row) => {
                if (!row.sDef) return false;
                if (this.supportFilterGroup !== 'all' && row.sDef.group !== this.supportFilterGroup) return false;
                if (this.supportSearch && !row.sDef.name.toLowerCase().includes(this.supportSearch) && !row.sDef.viName.toLowerCase().includes(this.supportSearch)) return false;
                return true;
            });

            // Ưu tiên Support tương thích lên đầu!
            items.sort((a, b) => (b.chk.compatible ? 1 : 0) - (a.chk.compatible ? 1 : 0));

            let previewBanner = '';
            if (prevItem) {
                const pDef = Eclipse.SUPPORT_MAP[prevItem.supportId];
                const gTxt = synDelta && synDelta.gained.length ? `<div class="diff-up">★ KÍCH HOẠT AWAKENING: ${synDelta.gained.map((s) => s.name).join(', ')}</div>` : '';
                const lTxt = synDelta && synDelta.lost.length ? `<div class="diff-down">⚠ Sẽ mất Awakening: ${synDelta.lost.map((s) => s.name).join(', ')}</div>` : '';
                previewBanner = `
                    <div class="wd-preview-box">
                        <div><strong style="color:${pDef.color}">${pDef.name} (${pDef.viName})</strong> — ${pDef.desc}</div>
                        ${gTxt}${lTxt}
                        <button id="wd-confirm-equip" class="btn-fantasy btn-primary" style="padding:6px 14px;font-size:12px;margin-top:6px;">
                            ${prevItem.equippedWeaponId ? 'DI CHUYỂN & GẮN VÀO SOCKET ' + (this.activeSocketIndex + 1) : 'GẮN VÀO SOCKET ' + (this.activeSocketIndex + 1)}
                        </button>
                    </div>
                `;
            }

            invEl.innerHTML = previewBanner + (items.length === 0
                ? '<div class="muted" style="padding:14px;text-align:center;">Chưa có Support trong kho (nhận ở 00:45, mỗi 90s hoặc khi hạ Boss Tier mới).</div>'
                : `<div class="wd-inv-grid">${items.map(({ it, sDef, chk }) => {
                    const eqLabel = it.equippedWeaponId ? `<span class="wd-eq-badge">Đang gắn: ${Eclipse.WEAPON_MAP[it.equippedWeaponId].name}</span>` : '';
                    return `
                        <div class="wd-inv-card ${chk.compatible ? 'compat' : 'incompat'} ${this.previewSupportUid === it.uid ? 'selected' : ''}" data-uid="${it.uid}" style="border-left-color:${sDef.color}">
                            <div class="wd-inv-top">
                                <img src="${this.sprites.getDataUrl('icon_' + sDef.icon)}" />
                                <div>
                                    <strong style="color:${sDef.color}">${sDef.name}</strong>
                                    <div class="ency-sub">${sDef.viName} ${eqLabel}</div>
                                </div>
                            </div>
                            <div class="wd-inv-desc">${sDef.desc}</div>
                            ${!chk.compatible ? `<div class="wd-incompat-reason">✕ ${chk.reason}</div>` : ''}
                        </div>
                    `;
                }).join('')}</div>`);

            invEl.querySelectorAll('.wd-inv-card.compat').forEach((cardEl) => {
                cardEl.addEventListener('click', () => {
                    this.previewSupportUid = cardEl.dataset.uid;
                    this._renderWeaponDetails(engine);
                });
                cardEl.addEventListener('dblclick', () => {
                    const res = sup.equip(wid, this.activeSocketIndex, cardEl.dataset.uid);
                    if (res.ok) {
                        engine.audio.playSocketEquip();
                        this.previewSupportUid = null;
                        engine.synergySystem.evaluate(engine.weaponSystem, engine.buffSystem, engine, sup);
                        engine.player.recalculateStats();
                        this._renderWeaponDetails(engine);
                    }
                });
            });

            const confirmBtn = document.getElementById('wd-confirm-equip');
            if (confirmBtn && prevItem) {
                confirmBtn.addEventListener('click', () => {
                    const res = sup.equip(wid, this.activeSocketIndex, prevItem.uid);
                    if (res.ok) {
                        engine.audio.playSocketEquip();
                        this.previewSupportUid = null;
                        engine.synergySystem.evaluate(engine.weaponSystem, engine.buffSystem, engine, sup);
                        engine.player.recalculateStats();
                        this._renderWeaponDetails(engine);
                    }
                });
            }
        }

        // ==================== LEVEL UP & SUPPORT SELECTION MODALS ====================

        showLevelUpModal(cards, engine) {
            document.getElementById('modal-levelup').classList.remove('hidden');
            document.getElementById('lvlup-title').textContent = engine.currentModalIsBossReward
                ? 'PHẦN THƯỞNG HẠ BOSS — THẺ ĐẶC BIỆT (RARE+)'
                : (engine.cardRollSystem.ascensionUnlocked ? `ENDLESS ASCENSION — LEVEL ${engine.expSystem.level}` : `THĂNG CẤP — LEVEL ${engine.expSystem.level}`);
            const pendingTxt = engine.expSystem.pendingLevelUps > 0 ? ` • Chờ: +${engine.expSystem.pendingLevelUps} cấp` : '';
            document.getElementById('lvlup-meta').textContent = `Luck: ${Math.round(engine.player.stats.luck)} | Reroll: ${engine.cardRollSystem.rerolls}${pendingTxt}`;
            const rerollBtn = document.getElementById('btn-reroll');
            rerollBtn.disabled = engine.cardRollSystem.rerolls <= 0;
            rerollBtn.textContent = `REROLL [R] (${engine.cardRollSystem.rerolls})`;

            const grid = document.getElementById('lvlup-cards');
            grid.innerHTML = '';
            cards.forEach((card, idx) => {
                const el = document.createElement('div');
                el.className = `upgrade-card rarity-${card.rarity.id}`;
                el.style.setProperty('--rar-color', card.rarity.color);
                const typeTag = card.kind === 'weapon' ? 'VŨ KHÍ' : (card.kind === 'buff' ? 'PASSIVE' : (card.kind === 'ascension' ? 'ASCENSION' : 'TIÊU HAO'));
                const lvText = card.kind === 'weapon' || card.kind === 'buff'
                    ? (card.isNew ? `MỚI → Lv.${card.nextLevel}` : `Lv.${card.currentLevel} → Lv.${card.nextLevel}`)
                    : 'KÍCH HOẠT NGAY';
                const synHtml = (card.synergyHints || []).map((h) => `
                    <div class="card-syn-hint ${h.completesNow ? 'complete' : ''}">
                        ✦ ${h.completesNow ? 'KÍCH HOẠT SYNERGY: ' : 'Tiềm năng Synergy: '}<strong>${h.synergy.name}</strong>
                    </div>
                `).join('');
                el.innerHTML = `
                    <div class="card-key-hint">[${idx + 1}]</div>
                    <div class="card-rarity-banner" style="color:${card.rarity.color}">${card.rarity.en} • ${card.rarity.name}</div>
                    <div class="card-icon-wrap" style="border-color:${card.rarity.color}"><img src="${this.sprites.getDataUrl('icon_' + card.icon)}" /></div>
                    <div class="card-type-tag">${typeTag}</div>
                    <div class="card-title">${card.name}</div>
                    <div class="card-vi">${card.viName}</div>
                    <div class="card-lv-change" style="color:${card.rarity.color}">${lvText}</div>
                    <div class="card-desc">${card.description.replace(/\n/g, '<br/>')}</div>
                    ${synHtml}
                `;
                el.addEventListener('click', () => engine.selectCard(idx));
                grid.appendChild(el);
            });
        }

        hideLevelUpModal() { document.getElementById('modal-levelup').classList.add('hidden'); }

        showSupportSelectionModal(supports, engine) {
            document.getElementById('modal-support-pick').classList.remove('hidden');
            const grid = document.getElementById('support-pick-cards');
            grid.innerHTML = '';
            const ownedW = engine.weaponSystem.getAll();

            supports.forEach((s, idx) => {
                const el = document.createElement('div');
                el.className = 'upgrade-card rarity-epic';
                el.style.setProperty('--rar-color', s.color);
                const compatWeapons = ownedW.filter((w) => engine.supportSystem.checkCompatibility(w.id, s.id, -1).compatible).map((w) => Eclipse.WEAPON_MAP[w.id].name);
                el.innerHTML = `
                    <div class="card-key-hint">[${idx + 1}]</div>
                    <div class="card-rarity-banner" style="color:${s.color}">${s.code} • ${Eclipse.SUPPORT_GROUPS[s.group].toUpperCase()}</div>
                    <div class="card-icon-wrap" style="border-color:${s.color}"><img src="${this.sprites.getDataUrl('icon_' + s.icon)}" /></div>
                    <div class="card-type-tag">WEAPON SUPPORT GEM</div>
                    <div class="card-title">${s.name}</div>
                    <div class="card-vi">${s.viName}</div>
                    <div class="card-desc">${s.desc}</div>
                    <div class="card-syn-hint complete">Tương thích: <strong>${compatWeapons.length ? compatWeapons.join(', ') : 'Mọi vũ khí phù hợp tag'}</strong></div>
                `;
                el.addEventListener('click', () => engine.selectSupportChoice(idx));
                grid.appendChild(el);
            });
        }

        hideSupportSelectionModal() { document.getElementById('modal-support-pick').classList.add('hidden'); }

        // ==================== TAB / IN-GAME SETTINGS & CHARACTER STATS PANEL ====================

        _bossBar(b) {
            const pc = Math.max(0, Math.min(100, b.hp / b.maxHp * 100));
            return `<div class="boss-bar-row" style="border-color:${b.color}">
                <div class="boss-bar-head" style="color:${b.color}"><span>◆ ${b.name} · P${b.phase}</span>
                <span>${fmtNum(b.hp)} / ${fmtNum(b.maxHp)}</span></div>
                <div class="bar-track" style="height:5px"><div class="bar-fill" style="width:${pc}%;background:${b.color}"></div></div></div>`;
        }

        showEdicts(winner){
            const tier=this.engine.tierSystem;
            document.getElementById('edict-kicker').textContent='CẤP '+tier.nextEdictLevel+'    /    GIAO ƯỚC NHẬT THỰC';
            const grid=document.getElementById('edict-choices');
            const signs={hp:'M24 4Q-6 40 24 44Q54 40 24 4ZM14 28Q14 36 21 37',power:'M9 40L34 8L44 4L40 14L11 42ZM7 24L24 41',speed:'M8 8L24 24L8 40M24 8L40 24L24 40',armour:'M24 4L41 11V26Q37 37 24 44Q11 37 7 26V11ZM24 4V44M7 15L24 23L41 15',spawn:'M3 23L12 14L21 23L12 32ZM27 23L36 14L45 23L36 32ZM17 11L24 4L31 11M17 35L24 42L31 35',crown:'M4 12L16 22L24 5L32 22L44 12L39 35H9ZM10 41H38'};
            const disks=Eclipse.EDICTS;
            const arcs=disks.map((d,i)=>{
                const angle=360*i/disks.length;
                return '<g transform="rotate('+angle+' 160 160)" stroke="'+d.color+'">'+
                    '<path d="M160 160 L86 31.83 A148 148 0 0 1 234 31.83 Z" stroke-width="1" fill="'+d.color+'" fill-opacity=".12"/>'+
                    '<path d="'+signs[d.key]+'" transform="translate(136 39)" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2.8"/>'+
                    '<text x="160" y="103" stroke="none" fill="'+d.color+'" text-anchor="middle" font-size="11" font-weight="600">'+d.name+'</text></g>';
            }).join('');
            grid.innerHTML='<svg viewBox="0 0 320 320" role="img" aria-label="Vòng quay sáu sức mạnh"><circle cx="160" cy="160" r="156" stroke="#bc9d6a" fill="#12111f"/>'+arcs+
                '<circle cx="160" cy="160" r="39" stroke="#ffd890" fill="#13101a"/><path d="M173 138A27 27 0 1 0 178 176Q144 169 173 138Z" fill="#ffdf92"/></svg>';
            this.edictEnd=1080-disks.indexOf(winner)*60;
            document.getElementById('edict-name').textContent='Đang quay…';
            document.getElementById('edict-more').textContent='Mỗi 10 cấp, quái nhận một sức mạnh ngẫu nhiên.';
            document.getElementById('edict-readout').style.setProperty('--ink','#ffe0ad');
            grid.style.transform='rotate(0deg)';
            document.getElementById('modal-edict').classList.remove('hidden');
        }

        animateEdict(spin){
            const f=Math.min(1,spin.t/spin.duration),d=spin.winner;
            if(spin.revealed)return;
            const angle=this.engine.settings.reducedMotion?this.edictEnd:this.edictEnd*(1-Math.pow(1-f,3));
            document.getElementById('edict-choices').style.transform='rotate('+angle+'deg)';
            if(f<1)return;
            spin.revealed=true;
            document.getElementById('edict-readout').style.setProperty('--ink',d.color);
            document.getElementById('edict-name').textContent=d.name+'  ·  +'+d.step+d.unit+' '+d.label.toLowerCase();
            document.getElementById('edict-more').textContent='Tổng cộng +'+(this.engine.tierSystem.bonus[d.key]+d.step)+d.unit+'  ·  '+d.desc;
        }

        renderTierSheet(pane,e) {
            const cfg=Eclipse.GAME_CONFIG, ts=e.tierSystem, now=ts.currentTier, mods=ts.getTierModifiers();
            const b=ts.bonus, rule=cfg.getBossRule(e.survivalTime,e.expSystem.level);
            const remain=rule.interval*(1-Math.min(cfg.SPAWN.BOSS_ELITE_SHORTEN_MAX_PCT,e.spawnManager.bossShortenAccum))-e.spawnManager.bossTimer;
            const next=cfg.ENEMY_TIERS[ts.currentTierIndex+1];
            const eta=(next ? next.startSec : ts.nextEndlessCycleSec)-e.survivalTime;
            const mult=x=>'×'+x.toFixed(2);
            const cells=[['Tốc độ áp sát',mult(mods.speedMult)],['Máu',mult(mods.hpMult*(1+b.hp/100))],['Sát thương',mult(mods.dmgMult*(1+b.power/100))],['Giáp','+'+(mods.armourBonus+b.armour)],['Nhịp sinh',mult(mods.spawnRateMult)],['Biến dị Elite',mods.eliteMutCount]];
            const log=ts.edictLog.map(r=>{const d=Eclipse.EDICTS.find(a=>a.id===r.id);return `<span style="--ink:${d.color}">Lv.${r.level} · ${d.name} +${d.step}${d.unit}</span>`}).join('');
            pane.innerHTML=`<section class="hunt-title" style="--ink:${now.color}"><div><b>${now.name} ${ts.endlessCycleCount ? ' +'+ts.endlessCycleCount : ''}</b><p>${now.desc}</p></div>
                <div><small>${next?'TIER '+next.tier:'CHU KỲ MỚI'} SAU</small><strong>${fmtTime(Math.ceil(eta))}</strong></div></section>
                <div class="hunt-cells">${cells.map(([key,val])=>`<div>${key}<b>${val}</b></div>`).join('')}</div>
                <p class="muted">Hệ số tier và giao ước cho quái thường. Chỉ số gốc từng loài, tăng trưởng theo phút và biến dị được tính riêng.</p>
                <div class="hunt-columns"><div><h4>LỘ TRÌNH TIẾN HÓA</h4>${cfg.ENEMY_TIERS.map(t=>`<div class="hunt-stage ${t===now?'current':''}" style="--ink:${t.color}">
                    <time>${fmtTime(t.startSec)}</time><div><b>${t.tier} · ${t.viName}</b><br>${t.desc}</div></div>`).join('')}</div>
                <div><h4>GIAO ƯỚC ĐÃ CHỌN · MỐC TỚI LV.${ts.nextEdictLevel}</h4>
                <div class="hunt-log">${log||'Chưa có buff. Mỗi 10 cấp, vòng quay tự tăng sức mạnh cho quái.'}</div>
                <h4>ĐỢT BOSS · ${e.activeBosses.length} ĐANG SỐNG</h4>
                <div class="hunt-rule">${rule.perWave} boss / đợt · ${isFinite(rule.maxConcurrent)?'Tối đa '+rule.maxConcurrent+' cùng lúc':'Không giới hạn cùng lúc'}<br>
                ${e.spawnManager.queuedBossCount?'Chờ chỗ trống': 'Đợt kế sau '+fmtTime(Math.ceil(remain))} · Hạ Elite rút ngắn thời gian chờ.
                <p>Từ 10:00, mỗi đợt gọi 1 boss cộng thêm 1 cho mỗi 20 cấp. Các boss còn sống tiếp tục truy đuổi.</p></div>
                <div class="hunt-bosses">${e.activeBosses.map(b=>this._bossBar(b)).join('')}</div></div></div>`;
        }

        toggleCharacterSheet(force, tabName) {
            const next = force != null ? !!force : !this.charSheetOpen;
            if (next && !['PLAYING','PAUSED'].includes(this.engine.state)) return;
            this.engine.keys = Object.create(null);
            this.charSheetOpen = next;
            if (tabName) this.charSheetTab = tabName;
            const modal = document.getElementById('modal-charsheet');
            if (!modal) return;
            modal.classList.toggle('hidden', !next);
            if (next) this._renderCharacterSheetContent();
        }

        _renderCharacterSheetContent() {
            const e = this.engine;
            if (!e || !e.player) return;
            document.querySelectorAll('.cs-tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.cstab === this.charSheetTab));

            const statsPane = document.getElementById('cs-pane-stats');
            const settingsPane = document.getElementById('cs-pane-settings');
            const worldPane = document.getElementById('cs-pane-world');
            statsPane.classList.toggle('hidden', this.charSheetTab !== 'stats');
            settingsPane.classList.toggle('hidden', this.charSheetTab !== 'settings');
            worldPane.classList.toggle('hidden', this.charSheetTab !== 'world');

            const p = e.player;
            const st = p.stats;
            document.getElementById('cs-header-title').textContent =
                `${p.classData.name} — Lv.${e.expSystem.level} • 10s DPS: ${fmtNum(e.statsManager.currentDps)} • ${e.tierSystem.currentTier.name}`;

            const tierPane = document.getElementById('cs-pane-tier');
            tierPane.classList.toggle('hidden',this.charSheetTab !== 'tier');
            if (this.charSheetTab === 'tier') {
                this.renderTierSheet(tierPane,e);
                return;
            }
            if (this.charSheetTab === 'settings') {
                this._wireVisualSettingsControls('ig');
                return;
            }

            if (this.charSheetTab === 'world') {
                const m = e.mapSystem.mapDef;
                const ae = e.arenaEffectSystem.activeEffect;
                worldPane.innerHTML = `
                    <div class="world-info-grid">
                        <div class="ency-card unlocked" style="--accent:${m.color}">
                            <h3 style="color:${m.color};margin:0 0 6px;">🗺 ${m.code} — ${m.name} (${m.viName})</h3>
                            <div><b>${m.mechanicName}</b></div>
                            <p class="ency-desc">${m.mechanicDesc}</p>
                            <div style="color:#E8BC66;font-size:12px;">✦ Mẹo: ${m.tip}</div>
                        </div>
                        <div class="ency-card unlocked" style="--accent:${ae ? ae.rarity.color : '#5FA8FF'}">
                            <h3 style="color:${ae ? ae.rarity.color : '#8E99B3'};margin:0 0 6px;">⚡ ARENA EFFECT: ${ae ? ae.def.name + ' [' + ae.rarity.en + ']' : 'Chưa kích hoạt'}</h3>
                            ${ae ? `
                                <p class="ency-desc">${ae.tierData.desc}</p>
                                <div class="muted" style="font-size:12px;">Còn lại: ${Math.ceil(ae.remaining)}s • Hồi chiêu tiếp theo: ${ae.cooldownTimer.toFixed(1)}s</div>
                                <div class="ency-milestones" style="margin-top:8px;">
                                    ${Eclipse.RARITIES.map((r) => `<div style="color:${r.color};font-weight:${r.id === ae.rarity.id ? '900' : '400'}">${r.en}: ${ae.def.tiers[r.id].desc}</div>`).join('')}
                                </div>
                            ` : '<div class="muted">Arena Effect sẽ được Roll định kỳ theo Luck & Rarity!</div>'}
                        </div>
                    </div>
                `;
                return;
            }

            // TAB 1: FULL CHARACTER STATS + STAT BREAKDOWN + WEAPON CONTRIBUTION
            const statRow = (label, val, bdKey) => {
                const bd = bdKey && st.breakdown && st.breakdown[bdKey]
                    ? st.breakdown[bdKey].map((r) => `${r[0]}: ${r[1]}`).join(' | ')
                    : '';
                return `<div class="cs-row ${bd ? 'has-bd' : ''}" title="${bd}"><span>${label}${bd ? ' ⓘ' : ''}</span><strong>${val}</strong></div>`;
            };

            document.getElementById('cs-col-off').innerHTML = `
                ${p.classData.starfall?`<div class="mastery-info" style="--accent:${p.classData.color}"><b>${p.classData.passiveName} · ${e.mastery.meter(e)[2]}</b><p>${p.classData.passiveDesc}</p><b>[Q] ${p.classData.ultimateName}</b><p>${p.classData.ultimateDesc}</p></div>`:''}
                <h4>TẤN CÔNG (DI CHUỘT ⓘ XEM BREAKDOWN)</h4>
                ${statRow('Base Damage / Flat Phys', `${Math.round(st.baseDamage)} / +${Math.round(st.flatPhysicalDamage)}`)}
                ${statRow('Increased Damage', '+' + Math.round(st.increasedDamage * 100) + '%', 'increasedDamage')}
                ${statRow('More Damage', '×' + st.moreDamage.toFixed(2), 'moreDamage')}
                ${statRow('Attack Speed', st.attackSpeed.toFixed(2) + 'x', 'attackSpeed')}
                ${statRow('Critical Chance', Math.round(st.critChance * 100) + '%', 'critChance')}
                ${statRow('Critical Damage', '+' + Math.round(st.critDamageBonus * 100) + '%')}
                ${statRow('Armor Penetration', Math.round(st.armorPenetration * 100) + '%')}
                ${statRow('Elemental / DoT Mag.', `+${Math.round(st.elementalDamage * 100)}% / ${Math.round(st.statusMagnitude * 100)}%`)}
                ${statRow('Dmg vs Elite / Boss', `+${Math.round(st.damageVsElite * 100)}% / +${Math.round(st.damageVsBoss * 100)}%`)}
                ${statRow('Proj / Pierce / Chain', `+${st.projectileCount} / +${st.pierce} / +${st.chainCount}`)}
                ${statRow('Area / Duration / CDR', `${Math.round(st.areaOfEffect * 100)}% / ${Math.round(st.duration * 100)}% / ${Math.round(st.cooldownReduction * 100)}%`, 'cooldownReduction')}
            `;

            document.getElementById('cs-col-def').innerHTML = `
                <h4>NHÂN VẬT & TIẾN TRÌNH</h4>
                ${statRow('HP / Max HP', `${Math.ceil(p.hp)} / ${st.maxHp}`)}
                ${statRow('Shield / Max Shield', `${Math.round(p.shield)} / ${st.maxShield}`)}
                ${statRow('Armour / DR', `${Math.round(st.armour)} / ${Math.round(st.damageReduction * 100)}%`, 'damageReduction')}
                ${statRow('Evasion / Regen / Leech', `${Math.round(st.evasion * 100)}% / ${st.hpRegen.toFixed(1)}s / ${(st.lifeLeech * 100).toFixed(1)}%`)}
                ${statRow('Speed / Dash CD / Dist', `${Math.round(st.moveSpeed)} / ${st.dashCooldown.toFixed(2)}s / ${st.dashDistance}px`, 'moveSpeed')}
                ${statRow('EXP / Required', `${Math.floor(e.expSystem.exp)} / ${e.expSystem.requiredExp}`)}
                ${statRow('EXP mỗi phút',fmtNum(e.expSystem.expPerMinute))}
                ${statRow('EXP cần cho cấp tới',fmtNum(e.expSystem.requiredExp))}
                ${statRow('Hệ số thời gian / Vượt nhịp', `×${e.expSystem.currentTimeMult.toFixed(2)} / ×${e.expSystem.paceMult.toFixed(2)}`)}
                <p class="pace-note">Khi lên cấp nhanh, thanh tiếp theo cần nhiều EXP hơn. Mỗi thanh giữ nguyên mốc EXP đến khi đầy.</p>
                ${statRow('Luck / Pickup Radius', `${Math.round(st.luck)} / ${st.pickupRadius}px`)}
                ${statRow('Kills / Elite / Boss', `${fmtNum(e.statsManager.kills)} / ${e.statsManager.eliteKills} / ${e.statsManager.bossKills}`)}
                ${statRow('Map / Enemy Tier', `${e.mapSystem.mapDef.viName} • T${e.tierSystem.currentTier.tier}`)}
            `;

            const odds = Eclipse.CardRollSystem.getPostLuckProbabilities(e.expSystem.level, st.luck);
            const breakdown = e.statsManager.getWeaponBreakdown();
            const dmgBars = breakdown.length === 0 ? '<div class="muted">Chưa gây sát thương</div>' : breakdown.slice(0, 7).map((w) => `
                <div class="cs-dps-item">
                    <div class="cs-dps-top"><span style="color:${w.color}">${w.name}</span><span>${fmtNum(w.dps)}/s • ${w.sharePct.toFixed(1)}% (${fmtNum(w.totalDamage)})</span></div>
                    <div class="cs-dps-track"><div style="width:${w.sharePct}%;background:${w.color}"></div></div>
                </div>
            `).join('');

            const syns = e.synergySystem.getActiveList();
            const synHtml = syns.length === 0 ? '<div class="muted">Chưa kích hoạt Synergy</div>' : syns.map((s) => {
                const awak = e.synergySystem.isAwakened(s.id);
                return `<span class="hud-mut-pill" style="border-color:${awak ? '#FF9F2E' : s.color};color:${awak ? '#FF9F2E' : s.color}">${awak ? '★ ' : ''}${s.name}</span>`;
            }).join(' ');

            document.getElementById('cs-col-dps').innerHTML = `
                <h4>TỶ TRỌNG SÁT THƯƠNG & DPS (10s)</h4>
                ${dmgBars}
                <h4 style="margin-top:10px;">TỶ LỆ THẺ SAU LUCK (${Math.round(st.luck)})</h4>
                <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:11px;">
                    ${Eclipse.RARITIES.map((r, i) => `<span style="color:${r.color}">${r.en}: <b>${odds[i].toFixed(1)}%</b></span>`).join(' • ')}
                </div>
                <h4 style="margin-top:10px;">SYNERGY (${syns.length} • ${e.synergySystem.getAwakenedList().length} AWAKENED)</h4>
                <div class="cs-syn-wrap">${synHtml}</div>
            `;
        }

        showPauseModal() { document.getElementById('modal-pause').classList.remove('hidden'); }
        hidePauseModal() { document.getElementById('modal-pause').classList.add('hidden'); }

        showGameOverModal(summary) {
            this._hideAllScreens();
            document.getElementById('hud-layer').classList.remove('hidden');
            document.getElementById('modal-gameover').classList.remove('hidden');
            const ready=summary.survivalTime>=900&&!summary.debugUsed;
            document.getElementById('btn-go-hall').classList.toggle('hidden',!ready);
            document.getElementById('go-subtitle').textContent =
                `${summary.className} • ${summary.mapName || ''} • Nguyên nhân: ${summary.causeOfDeath}${summary.debugUsed ? ' • [DEBUG]' : ''}`;
            document.getElementById('go-stats-grid').innerHTML = `
                <div class="go-stat"><span>Thời Gian Sống Sót</span><strong>${fmtTime(summary.survivalTime)}</strong></div>
                <div class="go-stat"><span>Level Đạt Được</span><strong>Lv.${summary.level}</strong></div>
                <div class="go-stat"><span>Tổng Quái Hạ</span><strong>${fmtNum(summary.kills)}</strong></div>
                <div class="go-stat"><span>Elite / Boss Hạ</span><strong>${summary.elites} / ${summary.bosses}</strong></div>
                <div class="go-stat"><span>Sát Thương 1 Hit Max</span><strong style="color:#FFE066">${fmtNum(summary.maxHit)}</strong></div>
                <div class="go-stat"><span>Tổng Sát Thương</span><strong>${fmtNum(summary.totalDamage)}</strong></div>
                <div class="go-stat"><span>Peak Effective DPS</span><strong style="color:#FF623D">${fmtNum(summary.peakDps)}/s</strong></div>
                <div class="go-stat"><span>Legendary Card</span><strong style="color:#FF9F2E">${summary.legendaries}</strong></div>
            `;
            document.getElementById('go-weapon-breakdown').innerHTML = summary.weaponBreakdown.slice(0, 7).map((w) => `
                <div class="cs-dps-item"><div class="cs-dps-top"><span style="color:${w.color}">${w.name}</span><span>${fmtNum(w.totalDamage)} (${w.sharePct.toFixed(1)}%)</span></div><div class="cs-dps-track"><div style="width:${w.sharePct}%;background:${w.color}"></div></div></div>
            `).join('') || '<div class="muted">Không có dữ liệu</div>';
            document.getElementById('go-final-build').innerHTML = `
                <div class="go-build-row"><b>Vũ khí:</b> ${summary.weapons.map((w) => `<span class="req-pill" style="border-color:${Eclipse.WEAPON_MAP[w.id].color};color:${Eclipse.WEAPON_MAP[w.id].color}">${Eclipse.WEAPON_MAP[w.id].name} Lv.${w.level}</span>`).join(' ')}</div>
                <div class="go-build-row"><b>Passives:</b> ${summary.buffs.map((b) => `<span class="req-pill">${Eclipse.BUFF_MAP[b.id].name} Lv.${b.level}</span>`).join(' ') || '—'}</div>
                <div class="go-build-row"><b>Synergy (${summary.synergyObjs.length}):</b> ${summary.synergyObjs.map((s) => `<span class="req-pill" style="border-color:${s.color};color:${s.color}">✦ ${s.name}</span>`).join(' ') || 'Chưa kích hoạt'}</div>
            `;
        }
    }

    Eclipse.UIManager = UIManager;
})(typeof window !== 'undefined' ? window : global);
