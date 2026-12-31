/**
 * ============================================================================
 * DATA: 36 PASSIVE BUFFS (24 GỐC + 12 MỚI P01–P12) + ASCENSION + CONSUMABLES
 * ============================================================================
 * Mọi Passive đều có giới hạn / lợi ích giảm dần hợp lý để không tạo bất tử.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.BUFFS = [
        {id:'elemental_brand',name:'Elemental Brand',viName:'Nguyệt Ấn Nguyên Tố',onlyClass:'razor_dancer',color:'#ff9ace',icon:'crescent_pair',category:'offensive',
          descPerLv:'Cháy, lạnh và sốc cũng đặt Nguyệt Ấn. Mỗi cấp thêm 0,25 giây duy trì ấn và 4 điểm % sát thương chém mục tiêu mang ấn.',
          apply:(m,lv)=>{m.statusMagnitude+=.025*lv;} },
        // ==================== 24 PASSIVE GỐC ====================
        { id: 'berserker', name: 'Berserker', viName: 'Cuồng Chiến', color: '#FF623D', icon: 'buff_dmg', category: 'offensive',
          descPerLv: '+8% Increased Damage mỗi cấp.', apply: (m, lv) => { m.increasedDamage += 0.08 * lv; } },
        { id: 'rapid_strike', name: 'Rapid Strike', viName: 'Liên Kích', color: '#FFB347', icon: 'buff_as', category: 'offensive',
          descPerLv: '+5% Attack Speed mỗi cấp.', apply: (m, lv) => { m.attackSpeed += 0.05 * lv; } },
        { id: 'assassins_eye', name: "Assassin's Eye", viName: 'Mắt Sát Thủ', color: '#E8BC66', icon: 'buff_crit', category: 'offensive', capStat: 'critChance',
          descPerLv: '+3% Critical Hit Chance mỗi cấp (tối đa 100%).', apply: (m, lv) => { m.critChance += 0.03 * lv; } },
        { id: 'executioner', name: 'Executioner', viName: 'Đao Phủ', color: '#DC3657', icon: 'buff_critdmg', category: 'offensive',
          descPerLv: '+12% Critical Damage Bonus mỗi cấp.', apply: (m, lv) => { m.critDamageBonus += 0.12 * lv; } },
        { id: 'giants_reach', name: "Giant's Reach", viName: 'Tầm Vươn Khổng Lồ', color: '#F2994A', icon: 'buff_aoe', category: 'offensive',
          descPerLv: '+6% Area of Effect mỗi cấp.', apply: (m, lv) => { m.areaOfEffect += 0.06 * lv; } },
        { id: 'vitality', name: 'Vitality', viName: 'Sinh Lực', color: '#E0435B', icon: 'buff_hp', category: 'defensive',
          descPerLv: '+8% Maximum HP mỗi cấp.', apply: (m, lv) => { m.maxHpPct += 0.08 * lv; } },
        { id: 'iron_skin', name: 'Iron Skin', viName: 'Thiết Bì', color: '#9AA3B2', icon: 'buff_armour', category: 'defensive',
          descPerLv: '+14 Armour và +1.5% Damage Reduction mỗi cấp (giảm dần gần trần 85%).',
          apply: (m, lv) => { m.armour += 14 * lv; m.damageReduction += 0.015 * lv; } },
        { id: 'regeneration', name: 'Regeneration', viName: 'Tái Tạo', color: '#70DD78', icon: 'buff_regen', category: 'defensive',
          descPerLv: '+1.8 HP/giây và +0.22% Max HP Regen/giây mỗi cấp.',
          apply: (m, lv) => { m.hpRegen += 1.8 * lv; m.hpRegenPct += 0.0022 * lv; } },
        { id: 'vampirism', name: 'Vampirism', viName: 'Huyết Quỷ', color: '#DC3657', icon: 'buff_leech', category: 'defensive',
          descPerLv: '+1.1% Life Leech mỗi cấp (tăng nhẹ trần hồi máu/giây).',
          apply: (m, lv) => { m.lifeLeech += 0.011 * lv; m.lifeLeechCapBonus += 0.004 * lv; } },
        { id: 'phantom_step', name: 'Phantom Step', viName: 'Ảnh Bộ', color: '#72EDFF', icon: 'buff_speed', category: 'utility',
          descPerLv: '+4.5% Movement Speed và giảm hồi chiêu Dash mỗi cấp.',
          apply: (m, lv) => { m.moveSpeedPct += 0.045 * lv; m.dashCooldownRed += 0.03 * lv; } },
        { id: 'fortune', name: 'Fortune', viName: 'Vận Mệnh', color: '#E8BC66', icon: 'buff_luck', category: 'utility', capStat: 'luck',
          descPerLv: '+5 Luck mỗi cấp (tối đa 100 Luck).', apply: (m, lv) => { m.luck += 5 * lv; } },
        { id: 'scholar', name: 'Scholar', viName: 'Học Giả', color: '#8B7BFF', icon: 'buff_exp', category: 'utility',
          descPerLv: '+7% EXP Gain và +8% Pickup Radius mỗi cấp.',
          apply: (m, lv) => { m.expGain += 0.07 * lv; m.pickupRadiusPct += 0.08 * lv; } },
        { id: 'time_weaver', name: 'Time Weaver', viName: 'Dệt Thời Gian', color: '#5FA8FF', icon: 'buff_cdr', category: 'utility', capStat: 'cooldownReduction',
          descPerLv: '+3% Cooldown Reduction mỗi cấp (giới hạn 65%).', apply: (m, lv) => { m.cooldownReduction += 0.03 * lv; } },
        { id: 'duration', name: 'Duration', viName: 'Vĩnh Cửu', color: '#B875FF', icon: 'buff_dur', category: 'utility',
          descPerLv: '+10% Duration hiệu ứng, vùng đất & triệu hồi mỗi cấp.', apply: (m, lv) => { m.duration += 0.10 * lv; } },
        { id: 'multiplicity', name: 'Multiplicity', viName: 'Đa Phân Ảnh', color: '#B875FF', icon: 'buff_proj', category: 'offensive',
          descPerLv: '+1 Projectile Count tại Lv 1, 4, 8, 12 và +5% Projectile Speed/cấp.',
          apply: (m, lv) => {
              let e = 0; if (lv >= 1) e++; if (lv >= 4) e++; if (lv >= 8) e++; if (lv >= 12) e++;
              m.projectileCount += e; m.projectileSpeed += 0.05 * lv;
          } },
        { id: 'piercing', name: 'Piercing', viName: 'Xuyên Giáp', color: '#DCE3F0', icon: 'buff_pierce', category: 'offensive',
          descPerLv: '+1 Pierce mỗi 2 cấp & +3 Flat Physical Damage & +2% Armor Pen/cấp.',
          apply: (m, lv) => { m.pierce += Math.ceil(lv / 2); m.flatPhysicalDamage += 3 * lv; m.armorPenetration += 0.02 * lv; } },
        { id: 'chain_reaction', name: 'Chain Reaction', viName: 'Phản Ứng Chuỗi', color: '#5FA8FF', icon: 'buff_chain', category: 'offensive',
          descPerLv: '+2 lần nảy tại cấp 1, 3, 6, 9, 12. Tăng 4% sát thương mỗi cấp.',
          apply: (m, lv) => {
              let e = 0; if (lv >= 1) e++; if (lv >= 3) e++; if (lv >= 6) e++; if (lv >= 9) e++; if (lv >= 12) e++;
              m.chainCount += 2*e; m.increasedDamage += 0.04 * lv;
          } },
        { id: 'elemental_core', name: 'Elemental Core', viName: 'Lõi Nguyên Tố', color: '#72EDFF', icon: 'buff_elem', category: 'offensive',
          descPerLv: '+9% Elemental Damage & +2% Gain Physical as Extra Elemental mỗi cấp.',
          apply: (m, lv) => { m.elementalDamage += 0.09 * lv; m.gainAsExtraElemental += 0.02 * lv; } },
        { id: 'bloodlust', name: 'Bloodlust', viName: 'Khát Máu', color: '#FF623D', icon: 'buff_rage', category: 'offensive',
          descPerLv: '+5 Maximum Rage, tăng tốc độ tích Rage và mở khóa Rage cho mọi Class.',
          apply: (m, lv) => { m.maxRageBonus += 5 * lv; m.rageGainMult += 0.12 * lv; m.rageEnabled = true; } },
        { id: 'second_heart', name: 'Second Heart', viName: 'Trái Tim Thứ Hai', color: '#FF7591', icon: 'buff_revive', category: 'defensive',
          descPerLv: '+18 Flat Max HP mỗi cấp. +1 Hồi Sinh tại Lv 1, 6, 12.',
          apply: (m, lv) => {
              m.flatMaxHp += 18 * lv;
              let r = 0; if (lv >= 1) r++; if (lv >= 6) r++; if (lv >= 12) r++;
              m.maxRevives += r;
          } },
        { id: 'arcane_battery', name: 'Arcane Battery', viName: 'Lõi Tích Năng', color: '#E8BC66', icon: 'buff_ult', category: 'utility',
          descPerLv: '+12% Ultimate Charge Rate và +10 Max Shield mỗi cấp.',
          apply: (m, lv) => { m.ultimateChargeRate += 0.12 * lv; m.bonusMaxShield += 10 * lv; } },
        { id: 'thorn_armour', name: 'Thorn Armour', viName: 'Giáp Gai', color: '#70DD78', icon: 'buff_thorns', category: 'defensive',
          descPerLv: '+22 Thorns phản sát thương và +8 Armour mỗi cấp.',
          apply: (m, lv) => { m.thorns += 22 * lv; m.armour += 8 * lv; } },
        { id: 'shadow_veil', name: 'Shadow Veil', viName: 'Màn Đêm Ẩn Ảnh', color: '#B875FF', icon: 'buff_evasion', category: 'defensive', capStat: 'evasion',
          descPerLv: '+4.5% Evasion mỗi cấp (tối đa 70%) và tăng tốc sau Dash.', apply: (m, lv) => { m.evasion += 0.045 * lv; } },
        { id: 'catalyst', name: 'Catalyst', viName: 'Chất Xúc Tác', color: '#70DD78', icon: 'buff_dot', category: 'offensive',
          descPerLv: '+14% Magnitude & Sát thương trạng thái (Ignite, Poison, Bleeding, Freeze, Shock).',
          apply: (m, lv) => { m.statusMagnitude += 0.14 * lv; } },

        // ==================== 12 PASSIVE MỚI (P01 – P12) ====================
        { id: 'parallax_eye', name: 'Parallax Eye', viName: 'Mắt Thị Sai', color: '#E2B8FF', icon: 'buff_parallax', category: 'offensive',
          descPerLv: '+14% sát thương khi Projectile quay về đánh trúng mục tiêu (+4% Projectile Speed/cấp).',
          apply: (m, lv) => { m.returnDamageBonus += 0.14 * lv; m.projectileSpeed += 0.04 * lv; } },
        { id: 'tuning_fork', name: 'Tuning Fork', viName: 'Âm Thoa', color: '#C7B8FF', icon: 'buff_tuning', category: 'offensive',
          descPerLv: '+12% sát thương cho mọi đòn đánh lặp lại / Dư Chấn / Bản Sao (+3% AoE/cấp).',
          apply: (m, lv) => { m.echoDamageBonus += 0.12 * lv; m.areaOfEffect += 0.03 * lv; } },
        { id: 'grounding_wire', name: 'Grounding Wire', viName: 'Dây Tiếp Địa', color: '#5FA8FF', icon: 'buff_ground', category: 'offensive',
          descPerLv: '+8% sát thương mỗi bước nảy mỗi cấp (tối đa +120%) và +6% sát thương nguyên tố mỗi cấp.',
          apply: (m, lv) => { m.chainAmpPerBounce += 0.08 * Math.min(12, lv); m.elementalDamage += 0.06 * lv; } },
        { id: 'suture', name: 'Suture', viName: 'Vết Khâu', color: '#DC3657', icon: 'buff_suture', category: 'offensive',
          descPerLv: 'Mục tiêu bị liên kết (Night Thread / Curse) chịu thêm +10% sát thương khi tách xa nhau (+3% Crit/cấp).',
          apply: (m, lv) => { m.tetherDamageBonus += 0.10 * lv; m.critChance += 0.015 * lv; } },
        { id: 'guiding_heart', name: 'Guiding Heart', viName: 'Tim Dẫn Lối', color: '#76F5C4', icon: 'buff_guiding', category: 'defensive',
          descPerLv: 'Sinh vật triệu hồi trở về tạo Shield (8 + 4/cấp, CD 2.5s) và +10 Max Shield/cấp.',
          apply: (m, lv) => { m.summonReturnShield += 8 + 4 * lv; m.bonusMaxShield += 10 * lv; } },
        { id: 'inertia', name: 'Inertia', viName: 'Quán Tính', color: '#FF9F2E', icon: 'buff_inertia', category: 'offensive',
          descPerLv: 'Di chuyển liên tục tăng tốc độ quay vũ khí Orbital (+10%/cấp, tối đa +100%) & +2% tốc chạy.',
          apply: (m, lv) => { m.orbitalInertiaMax += 0.10 * lv; m.moveSpeedPct += 0.02 * lv; } },
        { id: 'ash_lens', name: 'Ash Lens', viName: 'Thấu Kính Tro', color: '#FF7E47', icon: 'buff_lens', category: 'offensive',
          descPerLv: 'Beam đi qua vùng cháy kích thêm nhịp sát thương nhiệt (+15% sát thương/cấp) & +4% Elemental.',
          apply: (m, lv) => { m.beamBurnBonus += 0.15 * lv; m.elementalDamage += 0.04 * lv; } },
        { id: 'stratum', name: 'Stratum', viName: 'Địa Tầng', color: '#D99B52', icon: 'buff_stratum', category: 'offensive',
          descPerLv: 'Kẻ địch đứng tại giao điểm 2 kỹ năng diện rộng giảm Armour (5% + 2.5%/cấp, tối đa 40%) trong 3s.',
          apply: (m, lv) => { m.stratumShred += Math.min(0.40, 0.05 + 0.025 * lv); m.armorPenetration += 0.015 * lv; } },
        { id: 'phase_step', name: 'Phase Step', viName: 'Bước Lệch Pha', color: '#9F8CFF', icon: 'buff_phasestep', category: 'utility',
          descPerLv: 'Dash né sát đòn nguy hiểm giúp giảm hồi chiêu kỹ năng tiếp theo (15% + 3%/cấp, tối đa 50%).',
          apply: (m, lv) => { m.perfectDashCdr += Math.min(0.50, 0.15 + 0.03 * lv); m.dashCooldownRed += 0.02 * lv; } },
        { id: 'cold_blood', name: 'Cold Blood', viName: 'Máu Lạnh', color: '#72EDFF', icon: 'buff_coldblood', category: 'offensive',
          descPerLv: 'Đánh liên tục lên cùng Elite/Boss tăng dần sát thương (+3% mỗi tầng/cấp, tối đa +60%) & +3% Dmg vs Boss/cấp.',
          apply: (m, lv) => { m.coldBloodPerStack += 0.012 * lv; m.damageVsBoss += 0.03 * lv; m.damageVsElite += 0.025 * lv; } },
        { id: 'raven_wings', name: 'Raven Wings', viName: 'Cánh Quạ', color: '#8B7BFF', icon: 'buff_raven', category: 'utility',
          descPerLv: 'Hạ quái từ xa tích năng lượng hút mạnh tinh thể EXP xung quanh & +10% Pickup Radius, +4% EXP Gain/cấp.',
          apply: (m, lv) => { m.ravenWingsLv = lv; m.pickupRadiusPct += 0.10 * lv; m.expGain += 0.04 * lv; } },
        { id: 'scale_skin', name: 'Scale Skin', viName: 'Da Vảy', color: '#5CD6FF', icon: 'buff_scale', category: 'defensive',
          descPerLv: 'Sau khi mất HP, giảm sát thương nhận vào trong 2.5s (6% + 2.5%/cấp, tối đa 35%, chịu trần tổng DR 85%).',
          apply: (m, lv) => { m.scaleSkinDr = Math.min(0.35, 0.06 + 0.025 * lv); m.armour += 6 * lv; } }
    ];

    Eclipse.BUFF_MAP = Object.create(null);
    Eclipse.BUFFS.forEach((b) => { Eclipse.BUFF_MAP[b.id] = b; });

    // ==================== ASCENSION CARDS (ENDLESS ENDGAME) ====================
    Eclipse.ASCENSION_CARDS = [
        { id: 'asc_damage', name: 'Ascension: Sức Mạnh Vô Tận', color: '#FF623D', icon: 'buff_dmg',
          desc: '+5% Increased Damage vĩnh viễn.', apply: (p) => { p.ascensionBonuses.increasedDamage += 0.05; } },
        { id: 'asc_hp', name: 'Ascension: Huyết Mạch Bất Diệt', color: '#E0435B', icon: 'buff_hp',
          desc: '+2% Maximum HP vĩnh viễn & hồi 15% HP.', apply: (p) => { p.ascensionBonuses.maxHpPct += 0.02; p.recalculateStats(); p.heal(p.stats.maxHp * 0.15); } },
        { id: 'asc_critdmg', name: 'Ascension: Trảm Sát Chí Mạng', color: '#E8BC66', icon: 'buff_critdmg',
          desc: '+3% Critical Damage Bonus vĩnh viễn.', apply: (p) => { p.ascensionBonuses.critDamageBonus += 0.03; } },
        { id: 'asc_aoe', name: 'Ascension: Bành Trướng Lãnh Địa', color: '#F2994A', icon: 'buff_aoe',
          desc: '+2% Area of Effect vĩnh viễn.', apply: (p) => { p.ascensionBonuses.areaOfEffect += 0.02; } },
        { id: 'asc_as', name: 'Ascension: Tốc Đánh Siêu Việt', color: '#FFB347', icon: 'buff_as',
          desc: '+2% Attack Speed vĩnh viễn.', apply: (p) => { p.ascensionBonuses.attackSpeed += 0.02; } },
        { id: 'asc_exp', name: 'Ascension: Trí Tuệ Bóng Đêm', color: '#8B7BFF', icon: 'buff_exp',
          desc: '+1% EXP Gain vĩnh viễn.', apply: (p) => { p.ascensionBonuses.expGain += 0.01; } },
        { id: 'asc_armour', name: 'Ascension: Khiên Giáp Cổ Đại', color: '#9AA3B2', icon: 'buff_armour',
          desc: '+18 Armour vĩnh viễn.', apply: (p) => { p.ascensionBonuses.armour += 18; } },
        { id: 'asc_shield_heal', name: 'Ascension: Thánh Quang Hộ Thể', color: '#5CD6FF', icon: 'buff_revive',
          desc: 'Hồi 40% HP tối đa & tạo 35% Max HP thành Shield.', apply: (p) => { p.heal(p.stats.maxHp * 0.40); p.addShield(p.stats.maxHp * 0.35); } },
        { id: 'asc_ult', name: 'Ascension: Bùng Nổ Năng Lượng', color: '#B875FF', icon: 'buff_ult',
          desc: 'Nạp ngay +60% thanh Ultimate & +2% Ultimate Charge Rate.', apply: (p) => { p.addUltimateCharge(60, true); p.ascensionBonuses.ultimateChargeRate += 0.02; } },
        { id: 'asc_purge', name: 'Ascension: Nhật Thực Hủy Diệt', color: '#FF9F2E', icon: 'meteor_call',
          desc: 'Kích hoạt vụ nổ năng lượng quét sạch toàn bộ quái thường quanh bạn!', apply: (p, eng) => { if (eng && eng.triggerAscensionPurge) eng.triggerAscensionPurge(); } }
    ];

    // ==================== FALLBACK CONSUMABLES ====================
    Eclipse.CONSUMABLE_CARDS = [
        { id: 'cons_heal', name: 'Huyết Dược Cổ Đại', color: '#E0435B', icon: 'buff_hp',
          desc: 'Hồi 35% Maximum HP và nhận +25% Shield tức thời.', apply: (p) => { p.heal(p.stats.maxHp * 0.35); p.addShield(p.stats.maxHp * 0.25); } },
        { id: 'cons_fury', name: 'Tinh Thể Phẫn Nộ', color: '#FF623D', icon: 'buff_dmg',
          desc: '+4% Increased Damage vĩnh viễn trong lượt chơi.', apply: (p) => { p.permanentIncreasedDamage += 0.04; } },
        { id: 'cons_charge', name: 'Mảnh Nhật Thực', color: '#B875FF', icon: 'buff_ult',
          desc: 'Nạp ngay 50% thanh Ultimate và nhận +1 lần Reroll.', apply: (p, eng) => { p.addUltimateCharge(50, true); if (eng && eng.cardRollSystem) eng.cardRollSystem.rerolls += 1; } }
    ];
})(typeof window !== 'undefined' ? window : global);
