/**
 * ============================================================================
 * StatisticsManager v2.0 — 10-Second Active-Combat Effective DPS & Per-Weapon Stats
 * ============================================================================
 * - Cửa sổ 10 giây thời gian chiến đấu thực tế (KHÔNG tính thời gian Pause).
 * - Không tính sát thương vượt quá HP còn lại của mục tiêu (no overkill).
 * - Không ghi nhận trùng sát thương giữa Weapon, Support và Synergy.
 * - Theo dõi đầy đủ cho từng vũ khí: Total Hits, Total Kills, Total Damage,
 *   10s Effective DPS và Damage Contribution %.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class StatisticsManager {
        constructor() {
            this.reset();
        }

        reset() {
            this.totalDamage = 0;
            this.maxHit = 0;
            this.peakDps = 0;
            this.currentDps = 0;
            this.kills = 0;
            this.eliteKills = 0;
            this.bossKills = 0;
            this.damageByWeapon = Object.create(null);
            this.hitsByWeapon = Object.create(null);
            this.killsByWeapon = Object.create(null);
            this.dpsByWeapon = Object.create(null);
            this.samples = [];
            this.lastSample = Object.create(null);
            this.rolling = Object.create(null);
            this.windowTotal = 0;
            this.sampleHead = 0;

            this.comboCount = 0;
            this.comboTimer = 0;
            this.maxCombo = 0;
            this.currentComboTier = null;
            this.killsHistory = []; // Để tính Kills Per Minute
            this.killsPerMinute = 0;
        }

        recordEffectiveDamage(combatTimeSec, effectiveDmg, weaponId, rawHitDmg, isDirectHit) {
            if (effectiveDmg <= 0) return;
            const key = weaponId || 'other';
            this.totalDamage += effectiveDmg;
            if (rawHitDmg != null && rawHitDmg > this.maxHit) this.maxHit = rawHitDmg;
            else if (effectiveDmg > this.maxHit) this.maxHit = effectiveDmg;

            this.damageByWeapon[key] = (this.damageByWeapon[key] || 0) + effectiveDmg;
            if (isDirectHit !== false) {
                this.hitsByWeapon[key] = (this.hitsByWeapon[key] || 0) + 1;
            }
            // Aggregate equal timestamps only. The trailing 10 s window remains exact.
            const last=this.lastSample[key];
            if (last && last.t===combatTimeSec) last.dmg+=effectiveDmg;
            else {
                const row={t:combatTimeSec,dmg:effectiveDmg,weaponId:key};
                this.lastSample[key]=row;this.samples.push(row);
            }
            this.windowTotal+=effectiveDmg;
            this.rolling[key]=(this.rolling[key]||0)+effectiveDmg;
        }

        recordKill(isElite, isBoss, killerWeaponId, combatTimeSec) {
            this.kills++;
            if (isElite) this.eliteKills++;
            if (isBoss) this.bossKills++;
            if (killerWeaponId) {
                this.killsByWeapon[killerWeaponId] = (this.killsByWeapon[killerWeaponId] || 0) + 1;
            }
            if (combatTimeSec != null) {
                this.killsHistory.push(combatTimeSec);
            }

            this.comboCount++;
            this.comboTimer = Eclipse.GAME_CONFIG.COMBO_TIMEOUT;
            if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;

            const tiers = Eclipse.GAME_CONFIG.COMBO_TIERS;
            let matched = null;
            for (let i = 0; i < tiers.length; i++) {
                if (this.comboCount >= tiers[i].kills) { matched = tiers[i]; break; }
            }
            const prevLabel = this.currentComboTier ? this.currentComboTier.label : null;
            this.currentComboTier = matched;
            return matched && matched.label !== prevLabel ? matched : null;
        }

        update(dt, combatTimeSec) {
            if (this.comboTimer > 0) {
                this.comboTimer -= dt;
                if (this.comboTimer <= 0) {
                    this.comboTimer = 0;
                    this.comboCount = 0;
                    this.currentComboTier = null;
                }
            }

            // Kills/phút (cửa sổ 60s)
            const kCutoff = combatTimeSec - 60;
            while (this.killsHistory.length > 0 && this.killsHistory[0] < kCutoff) this.killsHistory.shift();
            const kSpan = Math.max(10, Math.min(60, combatTimeSec || 10));
            this.killsPerMinute = (this.killsHistory.length / kSpan) * 60;

            // Cửa sổ 10 giây chiến đấu thực tế (không tính Pause vì combatTimeSec chỉ tăng khi PLAYING)
            const windowSec = Eclipse.GAME_CONFIG.LIMITS.DPS_WINDOW_SEC || 10.0;
            const cutoff = combatTimeSec - windowSec;
            while (this.sampleHead < this.samples.length && this.samples[this.sampleHead].t < cutoff) {
                const old=this.samples[this.sampleHead++];
                this.windowTotal-=old.dmg;
                this.rolling[old.weaponId]-=old.dmg;
                if(this.lastSample[old.weaponId]===old)this.rolling[old.weaponId]=0;
            }
            if(this.sampleHead>1024 && this.sampleHead*2>=this.samples.length){
                this.samples=this.samples.slice(this.sampleHead);
                this.sampleHead=0;
            }
            if(this.sampleHead===this.samples.length)this.windowTotal=0;
            const windowTotal=Math.max(0,this.windowTotal), perW=this.rolling;
            const denom = Math.min(windowSec, Math.max(1.0, combatTimeSec));
            this.currentDps = windowTotal / denom;
            if (this.currentDps > this.peakDps) this.peakDps = this.currentDps;

            for (const k in perW) this.dpsByWeapon[k] = perW[k] / denom;
        }

        getWeaponStat(weaponId) {
            const total = Math.max(1, this.totalDamage);
            const dmg = this.damageByWeapon[weaponId] || 0;
            return {
                totalDamage: dmg,
                dps: this.dpsByWeapon[weaponId] || 0,
                hits: this.hitsByWeapon[weaponId] || 0,
                kills: this.killsByWeapon[weaponId] || 0,
                sharePct: (dmg / total) * 100
            };
        }

        getWeaponBreakdown() {
            const list = [];
            const total = Math.max(1, this.totalDamage);
            for (const k in this.damageByWeapon) {
                const dmg = this.damageByWeapon[k];
                const wDef = Eclipse.WEAPON_MAP[k];
                list.push({
                    id: k,
                    name: wDef ? wDef.name : this._friendlySourceName(k),
                    color: wDef ? wDef.color : '#E8BC66',
                    totalDamage: dmg,
                    hits: this.hitsByWeapon[k] || 0,
                    kills: this.killsByWeapon[k] || 0,
                    sharePct: (dmg / total) * 100,
                    dps: this.dpsByWeapon[k] || 0
                });
            }
            list.sort((a, b) => b.totalDamage - a.totalDamage);
            return list;
        }

        _friendlySourceName(id) {
            const names = {
                ultimate: 'Ultimate',
                synergy: 'Synergy Effects',
                arena_effect: 'Arena Effect',
                map_mechanic: 'Map Mechanic',
                thorns: 'Thorns (Phản Đòn)',
                shatter: 'Frost Shatter',
                ignite: 'Ignite',
                bleeding: 'Bleeding',
                poison: 'Poison',
                ascension: 'Ascension Purge'
            };
            return names[id] || id;
        }
    }

    Eclipse.StatisticsManager = StatisticsManager;
})(typeof window !== 'undefined' ? window : global);
