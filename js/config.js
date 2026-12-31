/**
 * ============================================================================
 * ECLIPSE – THE ENDLESS NIGHT (STARFALL v3.2)
 * GAME_CONFIG — Trung tâm cấu hình cân bằng toàn bộ trò chơi
 * ============================================================================
 * Tách hoàn toàn dữ liệu cân bằng khỏi logic để dễ dàng tinh chỉnh.
 * Bao gồm:
 * - Giới hạn Slot (5 Vũ khí, 5 Support Socket/vũ khí = 25, 12 Passive, Lv12)
 * - Enemy Tier Progression (Tier I -> Tier VI, bước ngoặt 05:00 THE ECLIPSE)
 * - Boss Spawn Schedule (từ 10:00 không giới hạn số boss cùng sống)
 * - Time-scaled EXP Curve (chốt Required EXP đầu mỗi cấp độ)
 * - Support Reward Schedule (00:45 + mỗi 90s + Boss đầu mỗi Tier)
 * - Cài đặt đồ họa & khả năng quan sát giao tranh (Combat Readability)
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.COLORS = {
        bg: '#0B0D14',
        panel: '#151925',
        panelBorder: '#283047',
        gold: '#E8BC66',
        fire: '#FF623D',
        lightning: '#5FA8FF',
        ice: '#72EDFF',
        poison: '#70DD78',
        void: '#B875FF',
        blood: '#DC3657',
        holy: '#FFE58A',
        physical: '#DCE3F0',
        shield: '#5CD6FF',
        hp: '#E0435B',
        exp: '#8B7BFF',
        text: '#ECEFF7',
        muted: '#8E99B3',
        rarity: {
            common: '#C2CAD8',
            uncommon: '#4ADE80',
            rare: '#4D9BFF',
            epic: '#B875FF',
            legendary: '#FF9F2E'
        }
    };

    Eclipse.DAMAGE_TYPES = ['physical', 'fire', 'cold', 'lightning', 'poison', 'void'];

    Eclipse.DAMAGE_TYPE_LABELS = {
        physical: 'Vật Lý',
        fire: 'Hỏa',
        cold: 'Băng',
        lightning: 'Lôi',
        poison: 'Độc',
        void: 'Hư Không / Chaos'
    };

    Eclipse.DAMAGE_TYPE_COLORS = {
        physical: '#DCE3F0',
        fire: '#FF623D',
        cold: '#72EDFF',
        lightning: '#5FA8FF',
        poison: '#70DD78',
        void: '#B875FF'
    };

    Eclipse.RARITIES = [
        { id: 'common',    name: 'THƯỜNG',      en: 'COMMON',    color: '#C2CAD8', levelGain: 1, rank: 0 },
        { id: 'uncommon',  name: 'HIẾM NHẸ',    en: 'UNCOMMON',  color: '#4ADE80', levelGain: 1, healPercent: 0.10, rank: 1 },
        { id: 'rare',      name: 'HIẾM',        en: 'RARE',      color: '#4D9BFF', levelGain: 2, rank: 2 },
        { id: 'epic',      name: 'SỬ THI',      en: 'EPIC',      color: '#B875FF', levelGain: 3, rank: 3 },
        { id: 'legendary', name: 'HUYỀN THOẠI', en: 'LEGENDARY', color: '#FF9F2E', levelGain: 4, bonusReroll: 1, rank: 4 }
    ];

    Eclipse.GAME_CONFIG = {
        // ---- Giới hạn Slot & Level (bảo toàn luật gốc + 5 Support Socket/vũ khí) ----
        MAX_WEAPON_SLOTS: 5,
        SUPPORT_SOCKETS_PER_WEAPON: 5,   // 5 vũ khí × 5 socket = 25 Support Socket
        MAX_BUFF_SLOTS: 12,
        MAX_ITEM_LEVEL: 12,
        OVERFLOW_LEVEL_INC_DMG: 0.02,

        // ---- Giới hạn cứng chỉ số (Hard Caps) + lợi ích giảm dần ----
        CAPS: {
            critChance: 1.0,
            evasion: 0.70,
            cooldownReduction: 0.65,
            damageReduction: 0.85,
            luck: 100,
            lifeLeechPerSecPct: 0.15,
            adaptiveResistMax: 0.45,
            enemyResistMax: 0.75,
            armorPenetration: 0.65
        },

        // ---- Chỉ số khởi đầu chung ----
        BASE_PLAYER_STATS: {
            baseDamage: 14,
            flatPhysicalDamage: 0,
            increasedDamage: 0,
            attackSpeed: 1.0,
            critChance: 0.08,
            critDamageBonus: 0.50,
            armorPenetration: 0,
            areaOfEffect: 1.0,
            projectileCount: 0,
            projectileSpeed: 1.0,
            pierce: 0,
            chainCount: 0,
            cooldownReduction: 0,
            elementalDamage: 0,
            damageVsElite: 0,
            damageVsBoss: 0,

            maxHp: 140,
            hpRegen: 0.8,
            armour: 10,
            damageReduction: 0,
            evasion: 0.04,
            lifeLeech: 0,
            shield: 0,
            thorns: 0,

            moveSpeed: 218,
            dashCooldown: 2.5,
            dashInvulnDuration: 0.22,
            dashDuration: 0.16,
            dashSpeedMult: 3.45,
            luck: 0,
            expGain: 1.0,
            pickupRadius: 115,
            ultimateChargeRate: 1.0,
            duration: 1.0
        },

        // ---- Sức mạnh kỹ năng của người chơi (1 = nguyên bản 3.1) ----
        SKILL_POWER: {
            damage: 1.4,            // Nhân mọi sát thương đòn đánh
            area: 1.35,             // Nhân bán kính chiêu, vùng nổ, tầm quét
            projectileSize: 1.6,    // Nhân kích thước và vùng chạm của đạn
            splashRadius: 60,       // Đạn không có vụ nổ riêng sẽ nổ lan ở mục tiêu đầu tiên
            splashDamage: 0.45,     // Tỉ lệ sát thương nổ lan
            ultimateDamage: 1.5,    // Nhân thêm riêng cho chiêu Q
            ultimateArea: 1.2       // Nhân thêm bán kính chiêu Q
        },

        // ---- Cảm giác di chuyển: số càng lớn phản hồi càng gắt, càng nhỏ càng trượt ----
        MOVEMENT: {
            accel: 24,          // Tăng tốc / đổi hướng (1/giây) — đạt ~90% tốc độ sau ~0.1s
            stop: 22,           // Hãm khi nhả phím (trượt ~10px)
            dashEase: 0.35,     // Lướt nhanh lúc đầu, chậm dần lúc cuối; tổng quãng đường không đổi
            camera: 10,         // Độ bám của camera
            enemyAccel: 14      // Quái đổi hướng mượt, giảm rung khi chen nhau
        },

        // ---- EXP & Time Scaling — nhịp lên cấp và áp lực khi dọn đàn nhanh ----
        STARTING_REROLLS: 3,
        LEVEL_UP_INC_DMG: 0.025,
        LEVEL_UP_HEAL_PCT: 0.05,

        EXP_TIME_MULTIPLIERS: [
            { sec: 0,    mult: 1.00 },
            { sec: 180,  mult: 1.20 }, // 03:00
            { sec: 300,  mult: 1.65 }, // 05:00
            { sec: 600,  mult: 2.50 }, // 10:00
            { sec: 1200, mult: 3.80 }, // 20:00
            { sec: 1800, mult: 5.00 }  // 30:00
        ],

        getExpTimeMultiplier: function (survivalSec, avgExpPerMin) {
            const tbl = Eclipse.GAME_CONFIG.EXP_TIME_MULTIPLIERS;
            const s = Math.max(0, survivalSec || 0);
            if (s <= tbl[0].sec) return tbl[0].mult;
            const last = tbl[tbl.length - 1];
            if (s >= last.sec) {
                // Sau phút 30 tăng chậm dựa trên thời gian + tốc độ EXP thực tế
                const extraMin = (s - last.sec) / 60;
                const expFactor = avgExpPerMin ? Math.min(1.5, Math.max(0, avgExpPerMin / 4000)) : 0.2;
                return last.mult + extraMin * (0.09 + 0.04 * expFactor);
            }
            for (let i = 0; i < tbl.length - 1; i++) {
                const a = tbl[i];
                const b = tbl[i + 1];
                if (s >= a.sec && s <= b.sec) {
                    const t = (s - a.sec) / (b.sec - a.sec);
                    return a.mult + (b.mult - a.mult) * t;
                }
            }
            return 1.0;
        },

        /**
         * EXP cần cho cấp độ tiếp theo — CHỐT ngay khi bắt đầu cấp mới!
         * Không bao giờ làm tụt % thanh EXP khi thời gian tăng.
         */
        // Mốc tham chiếu, không phải giới hạn cấp. Hệ số chỉ chốt khi mở thanh mới.
        getPaceMultiplier: function(level, survivalSec) {
            const lead = Math.max(0,level - 2.4 - Math.max(0,survivalSec || 0)/26);
            return 1 + Math.min(95, Math.pow(lead/2.3,2.9));
        },

        requiredExp: function (level, survivalSec, avgExpPerMin) {
            const base = 50 + level * 28 + 5.4 * Math.pow(level, 1.72);
            const timeMult = Eclipse.GAME_CONFIG.getExpTimeMultiplier(survivalSec || 0, avgExpPerMin || 0);
            return Math.floor(base * timeMult * Eclipse.GAME_CONFIG.getPaceMultiplier(level,survivalSec));
        },

        // ---- Bảng xác suất độ hiếm theo Level ----
        RARITY_TABLE: [
            { level: 1,   probs: [70, 23, 6,  1,  0]  },
            { level: 10,  probs: [58, 27, 11, 3,  1]  },
            { level: 20,  probs: [45, 30, 17, 6,  2]  },
            { level: 40,  probs: [30, 30, 25, 11, 4]  },
            { level: 60,  probs: [20, 27, 30, 16, 7]  },
            { level: 80,  probs: [13, 22, 33, 22, 10] },
            { level: 100, probs: [8,  17, 35, 27, 13] }
        ],

        // ---- Enemy Tier Progression (6 Tier) ----
        ENEMY_TIERS: [
            {
                tier: 1, startSec: 0,
                name: 'TIER I — THE AWAKENING', viName: 'Thức Tỉnh',
                color: '#8E99B3', envTint: 'rgba(11, 13, 20, 0)',
                spawnRateMult: 1.0, hpMult: 1.0, dmgMult: 1.0, speedMult: 1.0, armourBonus: 0,
                eliteMutCount: 0, targetVisibleMin: 42,
                desc: 'Đàn quái bắt đầu trỗi dậy theo cụm từ bóng tối.'
            },
            {
                tier: 2, startSec: 120,
                name: 'TIER II — THE INVASION', viName: 'Cuộc Xâm Lược',
                color: '#5FA8FF', envTint: 'rgba(20, 35, 70, 0.06)',
                spawnRateMult: 1.5, hpMult: 1.45, dmgMult: 1.25, speedMult: 1.07, armourBonus: 5,
                eliteMutCount: 0, targetVisibleMin: 75,
                desc: 'Quái tiếp cận đa hướng, xuất hiện xạ thủ, khiên chắn và Elite thường xuyên hơn.'
            },
            {
                tier: 3, startSec: 300,
                name: 'TIER III — THE ECLIPSE', viName: 'Nhật Thực Giáng Lâm',
                color: '#DC3657', envTint: 'rgba(75, 12, 32, 0.12)',
                spawnRateMult: 2.3, hpMult: 2.45, dmgMult: 1.75, speedMult: 1.16, armourBonus: 14,
                eliteMutCount: 1, targetVisibleMin: 135,
                desc: 'THE ECLIPSE HAS BEGUN! Quái phối hợp tuyến trước-tuyến sau, xạ thủ ngắm laser, Elite mang Mutation!'
            },
            {
                tier: 4, startSec: 480,
                name: 'TIER IV — THE CORRUPTION', viName: 'Hủ Hóa Lan Tràn',
                color: '#B875FF', envTint: 'rgba(56, 18, 86, 0.13)',
                spawnRateMult: 3.0, hpMult: 3.9, dmgMult: 2.3, speedMult: 1.23, armourBonus: 24,
                eliteMutCount: 1, targetVisibleMin: 195,
                desc: 'Đội hình hộ tống Elite, gọng kìm hai cánh, mật độ đạn và hỗ trợ tăng vọt.'
            },
            {
                tier: 5, startSec: 720,
                name: 'TIER V — THE ABYSS', viName: 'Vực Thẳm Vô Đáy',
                color: '#FF623D', envTint: 'rgba(84, 24, 14, 0.14)',
                spawnRateMult: 3.8, hpMult: 6.4, dmgMult: 3.0, speedMult: 1.30, armourBonus: 36,
                eliteMutCount: 2, targetVisibleMin: 260,
                desc: 'Elite mang 2 Mutation, nhiều Boss hoạt động đồng thời, khóa hướng di chuyển liên hoàn!'
            },
            {
                tier: 6, startSec: 1080,
                name: 'TIER VI — THE ENDLESS NIGHT', viName: 'Đêm Vô Tận',
                color: '#E8BC66', envTint: 'rgba(40, 26, 8, 0.14)',
                spawnRateMult: 4.5, hpMult: 10.5, dmgMult: 4.0, speedMult: 1.36, armourBonus: 50,
                eliteMutCount: 2, targetVisibleMin: 320,
                desc: 'Chu kỳ tiến hóa mới mỗi 3 phút — đêm tối không bao giờ dừng lại!'
            }
        ],

        // ---- Boss Spawn Schedule (hỗ trợ nhiều Boss đồng thời) ----
        BOSS_SCHEDULE: [
            { minSec: 0,    interval: 90, maxConcurrent: 1 },
            { minSec: 300,  interval: 60, maxConcurrent: 2 },
            { minSec: 600, interval: 45, maxConcurrent: Infinity },
            { minSec: 900, interval: 32, maxConcurrent: Infinity },
            { minSec: 1200, interval: 24, maxConcurrent: Infinity },
            { minSec: 1800, interval: 22, maxConcurrent: Infinity }
        ],

        getBossRule: function (survivalSec, level = 1) {
            const s = Math.max(0, survivalSec || 0);
            const list = Eclipse.GAME_CONFIG.BOSS_SCHEDULE;
            let rule = list[0];
            for (let i = 0; i < list.length; i++) {
                if (s >= list[i].minSec) rule = list[i];
            }
            const interval = s < 1800 ? rule.interval : Math.max(16, 22 - Math.floor((s - 1800) / 300) * 2);
            // Count bosses per wave, independently of how many have survived.
            const perWave = s < 600 ? 1 : 1 + Math.floor(Math.max(1, level) / 20);
            return { interval, maxConcurrent: rule.maxConcurrent, perWave };
        },

        // ---- Support Reward & Arena Effect Schedules ----
        SUPPORT_REWARD: {
            FIRST_SEC: 45,       // 00:45 nhận lượt chọn Support đầu tiên
            INTERVAL_SEC: 90     // Sau đó mỗi 90 giây
        },
        ARENA_EFFECT: {
            FIRST_SEC: 35,
            DURATION_SEC: 75,
            ROLL_INTERVAL_SEC: 80
        },

        // ---- Spawn & Scaling ----
        SPAWN: {
            MAX_ENEMIES_LOW: 240,
            MAX_ENEMIES_MED: 540,
            MAX_ENEMIES_HIGH: 540,
            MAX_ENEMIES_ULTRA: 760,
            ELITE_KILL_INTERVAL: 55,
            BOSS_ELITE_SHORTEN_MAX_PCT: 0.30, // Elite kills rút ngắn tối đa 30% thời gian chờ Boss
            MUTATION_INTERVAL: 90,
            MAX_ACTIVE_MUTATIONS: 6,
            MAX_NORMAL_TRAITS: 2,
            MAX_ELITE_TRAITS: 4,
            SPAWN_MARGIN_MIN: 70,
            SPAWN_MARGIN_MAX: 210,
            ENDLESS_CYCLE_SEC: 180 // Sau 18:00: mỗi 3 phút chu kỳ tiến hóa mới
        },

        ENEMY_SCALING: {
            hpPerMinute: 0.30,
            hpExpRate: 1.075,
            dmgPerMinute: 0.16,
            armourPerMinute: 2.5,
            expPerMinute: 0.12,
            eliteHpMult: 9.5,
            eliteDmgMult: 1.55,
            eliteExpMult: 7.5,
            bossHpBaseMult: 62.0,
            bossCycleMult: 1.55,
            bossExpCapRatio: 0.85 // Kiểm soát EXP Boss không làm tăng cấp mất kiểm soát
        },

        // ---- Ultimate & Combo ----
        ULTIMATE: {
            MAX_CHARGE: 100,
            PER_KILL: 1.1,
            PER_ELITE_HIT: 0.75,
            PER_BOSS_HIT: 0.95,
            PER_CRIT: 0.32,
            CRIT_CHARGE_COOLDOWN: 0.15
        },
        COMBO_TIMEOUT: 3.0,
        COMBO_TIERS: [
            { kills: 200, label: 'GODLIKE',      color: '#FF9F2E' },
            { kills: 100, label: 'ANNIHILATION', color: '#DC3657' },
            { kills: 50,  label: 'MASSACRE',     color: '#B875FF' },
            { kills: 20,  label: 'RAMPAGE',      color: '#E8BC66' }
        ],

        // ---- Hiệu năng & Giới hạn ----
        LIMITS: {
            MAX_PARTICLES_LOW: 240,
            MAX_PARTICLES_MED: 550,
            MAX_PARTICLES_HIGH: 950,
            MAX_PARTICLES_ULTRA: 1500,
            MAX_DAMAGE_NUMBERS: 140,
            MAX_PROJECTILES: 1200,
            MAX_ENEMY_PROJECTILES: 320,
            MAX_ZONES: 160,
            MAX_EXP_ORBS: 140,       // Vượt ngưỡng -> gộp EXP Orb gần nhau bảo toàn EXP!
            MAX_NOTIFICATIONS: 5,    // Tối đa 5 thông báo đồng thời trên toàn màn hình
            SPATIAL_CELL_SIZE: 110,
            MAX_EVENT_DEPTH: 4,
            DPS_WINDOW_SEC: 10.0     // Cửa sổ 10 giây chiến đấu thực tế (không tính Pause)
        },

        // ---- Cài đặt Đồ họa & Readability mặc định ----
        DEFAULT_SETTINGS: {
            soundEnabled: true,
            autoUltimate: false,
            graphicsQuality: 'medium', // low | medium | high | ultra
            frameMode: 'balanced',   // smooth | balanced | save
            particleDensity: 0.7,
            playerSkillOpacity: 0.85,
            arenaEffectOpacity: 0.75,
            showDamageNumbers: true,
            screenShake: true,
            bloomIntensity: 0.7,
            enemyOutline: true,
            reducedMotion: false,
            reducedFlash: false,
            showFps: false,
            reducedEffects: false
        },

        SYNERGY_REQ: {
            WEAPON_BUFF_WEAPON_LV: 6,
            WEAPON_BUFF_BUFF_LV: 4,
            WEAPON_WEAPON_LV: 6,
            BUFF_BUFF_LV: 6,
            NEW_SYNERGY_WEAPON_LV: 1,  // 10 Synergy mới: Stage 1 Activated ngay khi sở hữu đúng Weapon + Passive!
            NEW_SYNERGY_BUFF_LV: 1
        }
    };
})(typeof window !== 'undefined' ? window : global);
