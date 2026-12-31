/**
 * ============================================================================
 * DATA: 6 CLASS NHÂN VẬT — ECLIPSE: THE ENDLESS NIGHT
 * ============================================================================
 * Mỗi Class sở hữu:
 * - Vũ khí độc quyền (khóa cố định tại slot 0, tối đa Lv12)
 * - Passive đặc trưng ảnh hưởng trực tiếp tới công thức sát thương/sinh tồn
 * - Ultimate chủ động (phím Q khi đầy 100%)
 * - Bộ chỉ số khởi đầu và bản sắc màu sắc/hình ảnh riêng
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.CLASSES = [
        {
            id: 'ash_knight',
            name: 'ASH KNIGHT',
            title: 'Kỵ Sĩ Tro Tàn',
            color: '#FF623D',
            accent: '#FFB347',
            weaponId: 'infernal_greatsword',
            weaponName: 'Infernal Greatsword',
            playstyle: 'Cận chiến • Hỏa • Hồi phục • Cuồng Nộ (Rage)',
            resourceName: 'RAGE',
            resourceColor: '#FF623D',
            passiveName: 'Cinder Fury',
            passiveDesc: 'Tích 1 Rage mỗi đòn đánh trúng (tối đa 30). Mỗi điểm Rage tăng +1% More Damage độc lập. Rage giảm dần sau 2.5s rời chiến đấu.',
            ultimateName: 'Solar Execution',
            ultimateDesc: 'Triệu hồi 8 thanh đại kiếm lửa từ bầu trời đâm xuống xung quanh, tạo vụ nổ lửa khổng lồ và để lại vùng đất thiêu đốt.',
            stats: {
                maxHp: 185,
                hpRegen: 1.6,
                armour: 28,
                baseDamage: 16,
                flatPhysicalDamage: 4,
                attackSpeed: 1.0,
                critChance: 0.10,
                critDamageBonus: 0.55,
                moveSpeed: 210,
                areaOfEffect: 1.08,
                elementalDamage: 0.10
            }
        },
        {
            id: 'storm_weaver',
            name: 'STORM WEAVER',
            title: 'Kẻ Dệt Bão Tố',
            color: '#5FA8FF',
            accent: '#A9DCFF',
            weaponId: 'thunder_codex',
            weaponName: 'Thunder Codex',
            playstyle: 'Lôi • Sét Nảy (Chain) • Dọn Quái Đám Đông',
            resourceName: 'CHARGE',
            resourceColor: '#5FA8FF',
            passiveName: 'Arc Resonance',
            passiveDesc: 'Mỗi lần sét nảy tăng +10% sát thương cho lần nảy tiếp theo. Số lần nảy tối đa tăng theo level vũ khí và chỉ số Chain Count.',
            ultimateName: "Heaven's Judgment",
            ultimateDesc: 'Tạo cơn bão sét kéo dài 5 giây, liên tục giáng hàng loạt tia thiên lôi xuống các cụm quái đông nhất.',
            stats: {
                maxHp: 130,
                hpRegen: 0.8,
                armour: 10,
                baseDamage: 14,
                attackSpeed: 1.12,
                critChance: 0.10,
                critDamageBonus: 0.50,
                moveSpeed: 228,
                chainCount: 3,
                cooldownReduction: 0.06,
                elementalDamage: 0.14
            }
        },
        {
            id: 'void_ranger',
            name: 'VOID RANGER',
            title: 'Cung Thủ Hư Không',
            color: '#B875FF',
            accent: '#E2B8FF',
            weaponId: 'eclipse_bow',
            weaponName: 'Eclipse Bow',
            playstyle: 'Tầm Xa • Chí Mạng (Crit) • Xuyên Thấu (Pierce)',
            resourceName: 'FOCUS',
            resourceColor: '#B875FF',
            passiveName: 'Event Horizon',
            passiveDesc: 'Khoảng cách tới mục tiêu càng xa, Critical Chance càng cao (tối đa +25%). Đòn chí mạng có 40% cơ hội bắn thêm mũi tên hư không phụ.',
            ultimateName: 'Thousand Stars',
            ultimateDesc: 'Giải phóng cơn mưa tên tím từ nhiều hướng xung quanh, để lại vệt ánh sao và phát nổ khi va chạm.',
            stats: {
                maxHp: 125,
                hpRegen: 0.7,
                armour: 8,
                evasion: 0.12,
                baseDamage: 15,
                attackSpeed: 1.15,
                critChance: 0.18,
                critDamageBonus: 0.75,
                projectileSpeed: 1.2,
                pierce: 2,
                moveSpeed: 235
            }
        },
        {
            id: 'blood_reaper',
            name: 'BLOOD REAPER',
            title: 'Tử Thần Huyết Nguyệt',
            color: '#DC3657',
            accent: '#FF7591',
            weaponId: 'crimson_scythe',
            weaponName: 'Crimson Scythe',
            playstyle: 'Chảy Máu (Bleeding) • Hút Máu • Máu Thấp Đánh Mạnh',
            resourceName: 'BLOOD',
            resourceColor: '#DC3657',
            passiveName: 'Sanguine Pact',
            passiveDesc: 'Hồi máu dựa trên sát thương gây ra (+4% Life Leech mặc định, có giới hạn hồi/giây). Máu càng thấp, nhận thêm tối đa +60% More Damage.',
            ultimateName: 'Red Harvest',
            ultimateDesc: 'Tạo 6 phân thân huyết ảnh đồng loạt chém vòng cung diện rộng xung quanh nhân vật và hút mạnh sinh lực kẻ địch.',
            stats: {
                maxHp: 160,
                hpRegen: 0.4,
                armour: 14,
                lifeLeech: 0.04,
                baseDamage: 16,
                flatPhysicalDamage: 5,
                attackSpeed: 1.05,
                critChance: 0.12,
                critDamageBonus: 0.60,
                moveSpeed: 224,
                areaOfEffect: 1.06
            }
        },
        {
            id: 'frost_sentinel',
            name: 'FROST SENTINEL',
            title: 'Vệ Binh Băng Giá',
            color: '#72EDFF',
            accent: '#C9FAFF',
            weaponId: 'glacier_hammer',
            weaponName: 'Glacier Hammer',
            playstyle: 'Giáp Cao • Đóng Băng (Freeze) • Nổ Mảnh Băng (Shatter)',
            resourceName: 'FROST',
            resourceColor: '#72EDFF',
            passiveName: 'Permafrost Shatter',
            passiveDesc: 'Tích Freeze Buildup lên kẻ địch. Quái bị đóng băng khi chết sẽ phát nổ thành mảnh băng sắc nhọn gây sát thương lan và đóng băng tiếp.',
            ultimateName: 'Absolute Zero',
            ultimateDesc: 'Đóng băng toàn bộ chiến trường, sau 0.8 giây kích nổ vỡ băng đồng loạt. Boss bị làm chậm mạnh và chịu sát thương xuyên giáp đặc biệt.',
            stats: {
                maxHp: 210,
                hpRegen: 1.2,
                armour: 42,
                damageReduction: 0.06,
                thorns: 12,
                baseDamage: 15,
                attackSpeed: 0.94,
                critChance: 0.08,
                critDamageBonus: 0.45,
                areaOfEffect: 1.15,
                moveSpeed: 202,
                elementalDamage: 0.12
            }
        },
        {
            id: 'necromancer',
            name: 'NECROMANCER',
            title: 'Tử Linh Pháp Sư',
            color: '#70DD78',
            accent: '#B875FF',
            weaponId: 'soul_lantern',
            weaponName: 'Soul Lantern',
            playstyle: 'Triệu Hồi • Nguyền Rủa (Curse) • Nổ Linh Hồn',
            resourceName: 'SOULS',
            resourceColor: '#70DD78',
            passiveName: 'Soul Harvester',
            passiveDesc: 'Quái bị hạ có 32% cơ hội rơi Linh Hồn (tối đa 40). Mỗi Linh Hồn tăng +1.5% sát thương triệu hồi và tăng số lượng bóng ma chiến đấu.',
            ultimateName: 'Army of the Forgotten',
            ultimateDesc: 'Triệu hồi một quân đoàn 16 linh hồn chiến đấu điên cuồng trong 10 giây; khi hết giờ, tất cả đồng loạt tự phát nổ gây sát thương Hư Không.',
            stats: {
                maxHp: 140,
                hpRegen: 1.0,
                armour: 12,
                baseDamage: 13,
                attackSpeed: 1.0,
                critChance: 0.09,
                critDamageBonus: 0.50,
                duration: 1.18,
                pickupRadius: 145,
                moveSpeed: 218,
                ultimateChargeRate: 1.10
            }
        }
    ];

    Eclipse.CLASS_MAP = Object.create(null);
    Eclipse.CLASSES.forEach((c) => {
        Eclipse.CLASS_MAP[c.id] = c;
    });
})(typeof window !== 'undefined' ? window : global);
