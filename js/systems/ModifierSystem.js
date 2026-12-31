/**
 * ============================================================================
 * ModifierSystem v2.0 — Tổng Hợp Chỉ Số Phân Tầng + Stat Breakdown + Diminishing Returns
 * ============================================================================
 * - Hỗ trợ đủ 36 Passive (24 cũ + 12 mới P01–P12), Arena Effect, Fortification,
 *   Scale Skin, Immortal Rage, Blood Reaper Low-Life, Rage.
 * - Xuất `stats.breakdown` cho từng chỉ số để Character Stats Panel hiển thị
 *   nguồn chi tiết (Base / Passive / Arena / Dynamic / Final) trực tiếp từ engine!
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class ModifierSystem {
        computeStats(player, buffSystem, synergySystem, arenaEffectSystem) {
            const cfg = Eclipse.GAME_CONFIG;
            const caps = cfg.CAPS;
            const base = { ...cfg.BASE_PLAYER_STATS, ...(player.classData.stats || {}) };

            const mods = {
                increasedDamage: 0, flatPhysicalDamage: 0, attackSpeed: 0,
                critChance: 0, critDamageBonus: 0, armorPenetration: 0,
                areaOfEffect: 0, projectileCount: 0, projectileSpeed: 0,
                pierce: 0, chainCount: 0, cooldownReduction: 0,
                elementalDamage: 0, gainAsExtraElemental: 0,
                damageVsElite: 0, damageVsBoss: 0,

                // 12 Passive mới (P01–P12)
                returnDamageBonus: 0, echoDamageBonus: 0, chainAmpPerBounce: 0,
                tetherDamageBonus: 0, summonReturnShield: 0, orbitalInertiaMax: 0,
                beamBurnBonus: 0, stratumShred: 0, perfectDashCdr: 0,
                coldBloodPerStack: 0, ravenWingsLv: 0, scaleSkinDr: 0,

                maxHpPct: 0, flatMaxHp: 0, hpRegen: 0, hpRegenPct: 0,
                armour: 0, damageReduction: 0, evasion: 0,
                lifeLeech: 0, lifeLeechCapBonus: 0, bonusMaxShield: 0, thorns: 0,

                moveSpeedPct: 0, dashCooldownRed: 0, luck: 0, expGain: 0,
                pickupRadiusPct: 0, ultimateChargeRate: 0, duration: 0,

                maxRageBonus: 0, rageGainMult: 1.0,
                rageEnabled: player.classId === 'ash_knight',
                maxRevives: 0, statusMagnitude: 0
            };

            if (buffSystem) {
                const slots = buffSystem.getAll();
                for (let i = 0; i < slots.length; i++) {
                    const def = Eclipse.BUFF_MAP[slots[i].id];
                    if (def && typeof def.apply === 'function') def.apply(mods, slots[i].level);
                }
            }

            // Cộng dồn Ascension bonuses
            const asc = player.ascensionBonuses || {};
            mods.increasedDamage += asc.increasedDamage || 0;
            mods.maxHpPct += asc.maxHpPct || 0;
            mods.critDamageBonus += asc.critDamageBonus || 0;
            mods.areaOfEffect += asc.areaOfEffect || 0;
            mods.attackSpeed += asc.attackSpeed || 0;
            mods.expGain += asc.expGain || 0;
            mods.armour += asc.armour || 0;
            mods.ultimateChargeRate += asc.ultimateChargeRate || 0;

            // Bonus từ Arena Effect đang hoạt động (Astral Haste, Sanguine Altar)
            const aeBuff = arenaEffectSystem && arenaEffectSystem.tempBuffs
                ? arenaEffectSystem.tempBuffs
                : { speedBonus: 0, asBonus: 0, cdrBonus: 0, moreDmgMult: 1.0 };

            const totalIncreasedDamage =
                base.increasedDamage +
                mods.increasedDamage +
                (player.permanentIncreasedDamage || 0);

            // Tích các hệ số More Damage độc lập
            const power = Eclipse.GAME_CONFIG.SKILL_POWER;
            const moreMultipliers = [];
            if (power.damage !== 1) moreMultipliers.push({ source: 'Sức mạnh kỹ năng', mult: power.damage });
            const maxRage = (player.classId === 'ash_knight' ? 30 : 0) + mods.maxRageBonus;
            if (maxRage > 0 && player.rage > 0) {
                moreMultipliers.push({ source: 'Rage', mult: 1 + player.rage * 0.01 });
            }
            if (player.classId === 'blood_reaper' && player.stats && player.stats.maxHp > 0) {
                const missingRatio = Math.max(0, Math.min(1, 1 - player.hp / player.stats.maxHp));
                if (missingRatio > 0.01) {
                    moreMultipliers.push({ source: 'Sanguine Pact (Low Life)', mult: 1 + missingRatio * 0.60 });
                }
            }
            const hasImmortalRage = synergySystem && synergySystem.isActive('immortal_rage');
            const lowLifeWithRage = hasImmortalRage && player.rage > 0 && player.stats && player.hp < player.stats.maxHp * 0.5;
            if (lowLifeWithRage) {
                moreMultipliers.push({ source: 'Synergy: Immortal Rage', mult: 1.20 });
            }
            if (aeBuff.moreDmgMult > 1.0) {
                moreMultipliers.push({ source: 'Arena Effect: Sanguine Altar', mult: aeBuff.moreDmgMult });
            }

            let moreDamageProduct = 1.0;
            for (let i = 0; i < moreMultipliers.length; i++) moreDamageProduct *= moreMultipliers[i].mult;

            // Max HP & Regen
            const maxHp = Math.round((base.maxHp + mods.flatMaxHp) * (1 + mods.maxHpPct));
            let hpRegen = base.hpRegen + mods.hpRegen + maxHp * mods.hpRegenPct;
            if (lowLifeWithRage) hpRegen += maxHp * 0.03;

            let lifeLeechCapPct = caps.lifeLeechPerSecPct + mods.lifeLeechCapBonus;
            if (lowLifeWithRage) lifeLeechCapPct += 0.08;

            // Lợi ích giảm dần (Diminishing Returns) cho Damage Reduction + Scale Skin + Hard Cap 85%
            const rawDR = base.damageReduction + mods.damageReduction + (player.scaleSkinTimer > 0 ? mods.scaleSkinDr : 0);
            const effDR = Math.min(caps.damageReduction, 1 - Math.exp(-rawDR * 1.15)); // Mượt & không thể đạt 100%

            const cdr = Math.min(caps.cooldownReduction, Math.max(0, base.cooldownReduction + mods.cooldownReduction + aeBuff.cdrBonus));
            const dashCd = Math.max(0.75, base.dashCooldown * (1 - cdr * 0.5) * Math.max(0.55, 1 - mods.dashCooldownRed));
            const dashSpeedBoost = (player.dashPostBoostTimer > 0 && buffSystem && buffSystem.getLevel('shadow_veil') > 0) ? 0.25 : 0;

            const finalAttackSpeed = Math.max(0.3, base.attackSpeed + mods.attackSpeed + aeBuff.asBonus);
            const finalMoveSpeed = base.moveSpeed * (1 + mods.moveSpeedPct + dashSpeedBoost + aeBuff.speedBonus);
            const luck = Math.min(caps.luck, Math.max(0, base.luck + mods.luck + (player.debugLuckBonus || 0)));
            const finalCritChance = Math.min(caps.critChance, Math.max(0, base.critChance + mods.critChance));
            const finalEvasion = Math.min(caps.evasion, Math.max(0, base.evasion + mods.evasion));
            const finalArmorPen = Math.min(caps.armorPenetration, Math.max(0, base.armorPenetration + mods.armorPenetration));

            // Bảng Stat Breakdown trực tiếp từ pipeline tính toán (cho Character Stats Panel!)
            const breakdown = {
                attackSpeed: [
                    ['Giá trị gốc (Class)', base.attackSpeed.toFixed(2)],
                    ['Passive Buffs', '+' + Math.round(mods.attackSpeed * 100) + '%'],
                    ['Arena Effect', '+' + Math.round(aeBuff.asBonus * 100) + '%'],
                    ['Tổng Attack Speed', finalAttackSpeed.toFixed(2) + 'x']
                ],
                increasedDamage: [
                    ['Gốc + Passive Buffs', '+' + Math.round((base.increasedDamage + mods.increasedDamage) * 100) + '%'],
                    ['Level Up & Overflow', '+' + Math.round((player.permanentIncreasedDamage || 0) * 100) + '%'],
                    ['Tổng Increased Damage', '+' + Math.round(totalIncreasedDamage * 100) + '%']
                ],
                moreDamage: moreMultipliers.length > 0
                    ? moreMultipliers.map((m) => [m.source, '×' + m.mult.toFixed(2)]).concat([['Tổng More Damage', '×' + moreDamageProduct.toFixed(2)]])
                    : [['Không có nguồn More hoạt động', '×1.00']],
                critChance: [
                    ['Giá trị gốc', Math.round(base.critChance * 100) + '%'],
                    ['Passive Buffs', '+' + Math.round(mods.critChance * 100) + '%'],
                    ['Trần cứng (Hard Cap)', '100%'],
                    ['Tổng Critical Chance', Math.round(finalCritChance * 100) + '%']
                ],
                damageReduction: [
                    ['Gốc + Passive + Scale Skin', Math.round(rawDR * 100) + '% (trước giảm dần)'],
                    ['Sau Diminishing Returns (Cap 85%)', Math.round(effDR * 100) + '%']
                ],
                cooldownReduction: [
                    ['Giá trị gốc', Math.round(base.cooldownReduction * 100) + '%'],
                    ['Passive Buffs', '+' + Math.round(mods.cooldownReduction * 100) + '%'],
                    ['Arena Effect', '+' + Math.round(aeBuff.cdrBonus * 100) + '%'],
                    ['Tổng CDR (Cap 65%)', Math.round(cdr * 100) + '%']
                ],
                moveSpeed: [
                    ['Giá trị gốc', Math.round(base.moveSpeed)],
                    ['Passive + Dash Boost', '+' + Math.round((mods.moveSpeedPct + dashSpeedBoost) * 100) + '%'],
                    ['Arena Effect', '+' + Math.round(aeBuff.speedBonus * 100) + '%'],
                    ['Tổng Movement Speed', Math.round(finalMoveSpeed)]
                ]
            };

            return {
                // OFFENSIVE
                vows:mods.vows||null,
                baseDamage: base.baseDamage,
                flatPhysicalDamage: base.flatPhysicalDamage + mods.flatPhysicalDamage,
                increasedDamage: totalIncreasedDamage,
                moreDamage: moreDamageProduct,
                moreMultipliers,
                attackSpeed: finalAttackSpeed,
                critChance: finalCritChance,
                critDamageBonus: Math.max(0, base.critDamageBonus + mods.critDamageBonus),
                armorPenetration: finalArmorPen,
                areaOfEffect: Math.max(0.5, base.areaOfEffect + mods.areaOfEffect) * power.area,
                projectileCount: Math.max(0, Math.floor(base.projectileCount + mods.projectileCount)),
                projectileSpeed: Math.max(0.5, base.projectileSpeed + mods.projectileSpeed),
                pierce: Math.max(0, Math.floor(base.pierce + mods.pierce)),
                chainCount: Math.max(0, Math.floor(base.chainCount + mods.chainCount)),
                cooldownReduction: cdr,
                elementalDamage: Math.max(0, base.elementalDamage + mods.elementalDamage),
                gainAsExtraElemental: mods.gainAsExtraElemental,
                statusMagnitude: 1 + mods.statusMagnitude,
                damageVsElite: base.damageVsElite + mods.damageVsElite,
                damageVsBoss: base.damageVsBoss + mods.damageVsBoss,

                // 12 Passive mới
                returnDamageBonus: mods.returnDamageBonus,
                echoDamageBonus: mods.echoDamageBonus,
                chainAmpPerBounce: mods.chainAmpPerBounce,
                tetherDamageBonus: mods.tetherDamageBonus,
                summonReturnShield: mods.summonReturnShield,
                orbitalInertiaMax: mods.orbitalInertiaMax,
                beamBurnBonus: mods.beamBurnBonus,
                stratumShred: mods.stratumShred,
                perfectDashCdr: mods.perfectDashCdr,
                coldBloodPerStack: mods.coldBloodPerStack,
                ravenWingsLv: mods.ravenWingsLv,
                scaleSkinDr: mods.scaleSkinDr,

                // DEFENSIVE
                maxHp,
                hpRegen,
                armour: Math.max(0, base.armour + mods.armour),
                damageReduction: effDR,
                evasion: finalEvasion,
                lifeLeech: Math.max(0, base.lifeLeech + mods.lifeLeech),
                lifeLeechCapPerSec: maxHp * lifeLeechCapPct,
                maxShield: Math.round(maxHp * 0.65 + mods.bonusMaxShield),
                thorns: Math.max(0, base.thorns + mods.thorns),
                maxRevives: mods.maxRevives,

                // UTILITY
                moveSpeed: finalMoveSpeed,
                dashCooldown: dashCd,
                dashDistance: Math.round(finalMoveSpeed * base.dashSpeedMult * base.dashDuration),
                dashInvulnDuration: base.dashInvulnDuration,
                dashDuration: base.dashDuration,
                dashSpeedMult: base.dashSpeedMult,
                luck,
                expGain: Math.max(0.5, base.expGain + mods.expGain),
                pickupRadius: Math.round(base.pickupRadius * (1 + mods.pickupRadiusPct)),
                ultimateChargeRate: Math.max(0.5, base.ultimateChargeRate + mods.ultimateChargeRate),
                duration: Math.max(0.5, base.duration + mods.duration),

                // RAGE & SPECIAL
                maxRage,
                rageGainMult: mods.rageGainMult,
                rageEnabled: mods.rageEnabled || maxRage > 0,

                // BREAKDOWN
                breakdown
            };
        }
    }

    Eclipse.ModifierSystem = ModifierSystem;
})(typeof window !== 'undefined' ? window : global);
