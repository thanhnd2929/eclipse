/**
 * ============================================================================
 * SaveManager v2.0 — Lưu Trữ Tương Thích Ngược + Continue Run (Không Roll Lại Map)
 * ============================================================================
 * Bảo toàn 100% dữ liệu bản cũ (settings, classRecords, history, unlockedSynergies)
 * và bổ sung `activeRun` để Continue lượt chơi đang dang dở với đúng:
 * - Weapon, Weapon Level, Equipped Supports, Support Inventory
 * - Passive Skills, Active & Awakened Synergies
 * - Current Map, Map Seed, Map Mechanic State
 * - Arena Effect, Arena Rarity, Enemy Tier, Survival Time, Boss Timer, EXP
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    const STORAGE_KEY = 'eclipse_endless_night_save_v1';

    function createDefaultSave() {
        const defSettings = Eclipse.GAME_CONFIG && Eclipse.GAME_CONFIG.DEFAULT_SETTINGS
            ? { ...Eclipse.GAME_CONFIG.DEFAULT_SETTINGS }
            : {
                soundEnabled: true, graphicsQuality: 'medium', particleDensity: 0.7,
                playerSkillOpacity: 0.85, arenaEffectOpacity: 0.75, showDamageNumbers: true,
                screenShake: true, bloomIntensity: 0.7, enemyOutline: true,
                reducedMotion: false, reducedFlash: false, showFps: false, reducedEffects: false
            };
        return {
            version: 2,
            settings: defSettings,
            bestTimeOverall: 0,
            classRecords: {},
            hall:{},
            history: [],
            unlockedSynergies: [],
            awakenedSynergies: [],
            discoveredMaps: [],
            supportTutorialSeen: false,
            activeRun: null,
            totalKillsLifetime: 0,
            totalBossesLifetime: 0,
            totalRuns: 0
        };
    }

    class SaveManager {
        constructor() {
            this.data = this.load();
            if(!this.data.hall || typeof this.data.hall!=='object')this.data.hall={};
            // A recorded best is already a completed (non-debug) game from v3.1.
            for(const [id,rec] of Object.entries(this.data.classRecords)){
                if(rec.bestTime>=900 && !this.data.hall[id] && Eclipse.CLASS_MAP[id]){
                    const row=this.data.history.find(r=>r.classId===id&&!r.debugUsed&&r.time===rec.bestTime);
                    this.data.hall[id]={best:rec.bestTime,clears:1,level:row?.level||0,bosses:row?.bosses||0,
                        map:row?.mapName||'',unlocked:[],pin:null};
                }
            }
        }

        load() {
            try {
                if (typeof localStorage === 'undefined') return createDefaultSave();
                const raw = localStorage.getItem(STORAGE_KEY);
                if (!raw) return createDefaultSave();
                const parsed = JSON.parse(raw);
                const def = createDefaultSave();
                // Bản lưu trước khi có mục khung hình: chuyển mức mặc định cũ sang mức nhẹ mới
                if (parsed.settings && !parsed.settings.frameMode && parsed.settings.graphicsQuality === 'high') Object.assign(parsed.settings, { graphicsQuality: 'medium', particleDensity: Math.min(0.7, parsed.settings.particleDensity ?? 0.7) });
                return {
                    ...def,
                    ...parsed,
                    version: 2,
                    settings: { ...def.settings, ...(parsed.settings || {}) },
                    classRecords: parsed.classRecords || {},
                    history: Array.isArray(parsed.history) ? parsed.history.slice(0, 20) : [],
                    unlockedSynergies: Array.isArray(parsed.unlockedSynergies) ? parsed.unlockedSynergies : [],
                    awakenedSynergies: Array.isArray(parsed.awakenedSynergies) ? parsed.awakenedSynergies : [],
                    discoveredMaps: Array.isArray(parsed.discoveredMaps) ? parsed.discoveredMaps : [],
                    activeRun: parsed.activeRun || null
                };
            } catch (e) {
                return createDefaultSave();
            }
        }

        save() {
            try {
                if (typeof localStorage === 'undefined') return;
                localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));this.storageWarning=false;
            } catch (e) {
                this.storageWarning=true;
            }
        }

        getSettings() { return this.data.settings; }

        updateSetting(key, value) {
            this.data.settings[key] = value;
            if (key === 'graphicsQuality') {
                if (value === 'low') this.data.settings.frameMode = 'save'; // Siêu nhẹ: một lần chọn là đủ
                else if (this.data.settings.frameMode === 'save') this.data.settings.frameMode = 'balanced';
                if (value === 'low') { this.data.settings.particleDensity = 0.4; this.data.settings.reducedEffects = true; }
                else if (value === 'medium') { this.data.settings.particleDensity = 0.7; this.data.settings.reducedEffects = false; }
                else if (value === 'high') { this.data.settings.particleDensity = 1.0; this.data.settings.reducedEffects = false; }
                else if (value === 'ultra') { this.data.settings.particleDensity = 1.35; this.data.settings.reducedEffects = false; }
            }
            this.save();
        }

        unlockSynergy(synergyId, isAwakened) {
            if (this.data.unlockedSynergies.indexOf(synergyId) === -1) {
                this.data.unlockedSynergies.push(synergyId);
            }
            if (isAwakened && this.data.awakenedSynergies.indexOf(synergyId) === -1) {
                this.data.awakenedSynergies.push(synergyId);
            }
            this.save();
        }

        isSynergyDiscovered(synergyId) {
            return this.data.unlockedSynergies.indexOf(synergyId) !== -1;
        }

        isSynergyAwakened(synergyId) {
            return this.data.awakenedSynergies.indexOf(synergyId) !== -1;
        }

        markMapDiscovered(mapId) {
            if (this.data.discoveredMaps.indexOf(mapId) === -1) {
                this.data.discoveredMaps.push(mapId);
                this.save();
            }
        }

        markSupportTutorialSeen() {
            this.data.supportTutorialSeen = true;
            this.save();
        }

        hasActiveRun() {
            const r = this.data.activeRun;
            return !!(r && r.classId && (r.mapId || (r.map && r.map.mapId)));
        }

        getActiveRun() {
            return this.data.activeRun;
        }

        saveActiveRun(snapshot) {
            this.data.activeRun = snapshot;
            this.save();
        }

        clearActiveRun() {
            this.data.activeRun = null;
            this.save();
        }

        unlock(id,key){
            const h=this.data.hall[id],item=Eclipse.WEAPON_MAP[key]||Eclipse.BUFF_MAP[key];
            if(!h||!item?.legacy||item.exclusiveClass!==id||h.unlocked.includes(key))return false;
            h.unlocked.push(key);
            if(!h.pin)h.pin=key;
            this.save();return true;
        }

        pin(id,key){
            const h=this.data.hall[id];
            if(!h||!h.unlocked.includes(key))return false;
            h.pin=h.pin===key?null:key;this.save();return true;
        }

        recordRun(summary) {
            if (!summary) return;
            this.data.activeRun = null;
            if (!summary.debugUsed && Array.isArray(summary.synergies)) {
                summary.synergies.forEach((id) => this.unlockSynergy(id, false));
            }
            if (!summary.debugUsed && Array.isArray(summary.awakenedSynergies)) {
                summary.awakenedSynergies.forEach((id) => this.unlockSynergy(id, true));
            }

            this.data.history.unshift({
                date: new Date().toISOString(),
                classId: summary.classId,
                className: summary.className,
                mapName: summary.mapName || '',
                time: summary.survivalTime,
                level: summary.level,
                kills: summary.kills,
                elites: summary.elites,
                bosses: summary.bosses,
                maxHit: summary.maxHit,
                totalDamage: summary.totalDamage,
                peakDps: summary.peakDps,
                legendaries: summary.legendaries,
                synergies: summary.synergies || [],
                causeOfDeath: summary.causeOfDeath || 'Kẻ thù hạ gục',
                debugUsed: !!summary.debugUsed
            });
            if (this.data.history.length > 20) this.data.history.length = 20;

            if (!summary.debugUsed) {
                this.data.totalRuns++;
                this.data.totalKillsLifetime += summary.kills || 0;
                this.data.totalBossesLifetime += summary.bosses || 0;
                if (summary.survivalTime > this.data.bestTimeOverall) {
                    this.data.bestTimeOverall = summary.survivalTime;
                }
                const cid = summary.classId;
                if(summary.survivalTime>=900 && Eclipse.CLASS_MAP[cid]){
                    const h=this.data.hall[cid]||(this.data.hall[cid]={best:0,clears:0,unlocked:[],pin:null});
                    h.clears++;
                    if(summary.survivalTime>=h.best){
                        h.best=summary.survivalTime;h.map=summary.mapName;h.level=summary.level;
                        h.bosses=summary.bosses;h.kills=summary.kills;
                        h.gear=(summary.weapons||[]).map(w=>({id:w.id,level:w.level}));
                    }
                }
                const rec = this.data.classRecords[cid] || {
                    bestTime: 0, bestLevel: 0, bestKills: 0, bestPeakDps: 0, runs: 0
                };
                rec.runs++;
                if (summary.survivalTime > rec.bestTime) rec.bestTime = summary.survivalTime;
                if (summary.level > rec.bestLevel) rec.bestLevel = summary.level;
                if (summary.kills > rec.bestKills) rec.bestKills = summary.kills;
                if (summary.peakDps > rec.bestPeakDps) rec.bestPeakDps = summary.peakDps;
                this.data.classRecords[cid] = rec;
            }
            this.save();
        }

        resetAll() {
            this.data = createDefaultSave();
            this.save();
        }
    }

    Eclipse.SaveManager = SaveManager;
})(typeof window !== 'undefined' ? window : global);
