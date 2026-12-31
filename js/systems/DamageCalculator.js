/**
 * ============================================================================
 * DamageCalculator v2.0 — Engine Tính Toán Sát Thương Phân Tầng
 * ============================================================================
 * Bổ sung hỗ trợ:
 * - Armor Penetration + Corrosion (S29) + Stratum (P08)
 * - Damage vs Elite & Boss (Apex Hunter S02, Cold Blood P10, Lost Archive Mark +25%)
 * - Shield Bearer khiên mặt trước (giảm 45% trực diện, đánh sau lưng gây full sát thương!)
 * - Armor Breaker (S18): gấp đôi sát thương lên Shield của quái!
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    const ELEMENTAL_TYPES = { fire: true, cold: true, lightning: true };

    class DamageCalculator {
        static computeArmourReduction(armour, incomingPhysical) {
            if (armour <= 0 || incomingPhysical <= 0) return 0;
            const red = armour / (armour + 10 * incomingPhysical);
            const maxDR = Eclipse.GAME_CONFIG ? Eclipse.GAME_CONFIG.CAPS.damageReduction : 0.85;
            return Math.min(maxDR, Math.max(0, red));
        }

        static computeAverageCritFactor(critChance, critDamageBonus) {
            const c = Math.max(0, Math.min(1, critChance));
            return 1 + c * Math.max(0, critDamageBonus);
        }

        static calculateHit(params) {
            const stats = params.stats;
            const dmgType = params.damageType || 'physical';
            const skillMult = params.skillMultiplier != null ? params.skillMultiplier : 1.0;
            const rand = params.rng || Math.random;
            const enemy = params.enemy || null;

            // Tầng 1: Base Damage + Flat Physical Damage + Conversion + Gain as Extra
            const weaponDmg = params.weaponDamage || 0;
            const flatPhys = (stats.flatPhysicalDamage || 0) * (params.flatEffectiveness != null ? params.flatEffectiveness : 1.0);
            const baseFromPlayer = (stats.baseDamage || 0) * 0.4;

            const convRatio = Math.max(0, Math.min(1, params.conversionFromPhysical || 0));
            const rawPhysicalPool = dmgType === 'physical' ? (weaponDmg + baseFromPlayer + flatPhys) : flatPhys;
            const convertedAmount = dmgType !== 'physical' ? rawPhysicalPool * convRatio : 0;
            const remainingPhysical = dmgType === 'physical' ? rawPhysicalPool : (rawPhysicalPool - convertedAmount);
            const primaryNonPhys = dmgType !== 'physical' ? (weaponDmg + baseFromPlayer + convertedAmount) : 0;
            const gainExtraElem = (rawPhysicalPool + primaryNonPhys) * (stats.gainAsExtraElemental || 0);

            // Tầng 2: Increased Damage (Cộng dồn)
            const isElemPrimary = !!ELEMENTAL_TYPES[dmgType];
            const incBase = 1 + (stats.increasedDamage || 0);
            const incElem = 1 + (stats.increasedDamage || 0) + (stats.elementalDamage || 0);

            // Tầng 3: More Damage (Nhân độc lập) + Bonus Elite/Boss + Lost Archive Mark + Cold Blood
            let moreMult = stats.moreDamage != null ? stats.moreDamage : 1.0;
            if (Array.isArray(params.extraMoreMultipliers)) {
                for (let i = 0; i < params.extraMoreMultipliers.length; i++) {
                    moreMult *= params.extraMoreMultipliers[i];
                }
            }
            if (enemy) {
                if (enemy.isBoss) moreMult *= (1 + (stats.damageVsBoss || 0));
                else if (enemy.isElite) moreMult *= (1 + (stats.damageVsElite || 0));

                if (params.archiveMarkActive && (enemy.isElite || enemy.isBoss)) {
                    moreMult *= 1.25; // MAP 12 Lost Archive Forbidden Knowledge
                }
                if (enemy.coldBloodStacks > 0 && (stats.coldBloodPerStack || 0) > 0) {
                    moreMult *= (1 + Math.min(0.60, enemy.coldBloodStacks * stats.coldBloodPerStack));
                }
            }

            // Tầng 4: Critical Hit
            const capCrit = Eclipse.GAME_CONFIG ? Eclipse.GAME_CONFIG.CAPS.critChance : 1.0;
            const totalCritChance = Math.min(capCrit, Math.max(0, (stats.critChance || 0) + (params.extraCritChance || 0)));
            const isCrit = params.forceCrit !== undefined ? !!params.forceCrit : (rand() < totalCritChance);
            const critMult = isCrit ? (1 + (stats.critDamageBonus || 0)) : 1.0;

            const preMitPhysical = remainingPhysical * skillMult * incBase * moreMult * critMult;
            const preMitPrimary = primaryNonPhys * skillMult * (isElemPrimary ? incElem : incBase) * moreMult * critMult;
            const preMitExtraElem = gainExtraElem * skillMult * incElem * moreMult * critMult;

            // Tầng 5: Enemy Mitigation (Armour - ArmorPen - Corrosion - Stratum - Curse)
            const maxRes = Eclipse.GAME_CONFIG ? Eclipse.GAME_CONFIG.CAPS.enemyResistMax : 0.75;
            let curseShred = 0;
            if (enemy && enemy.statuses && enemy.statuses.curse && enemy.statuses.curse.time > 0) {
                curseShred = enemy.statuses.curse.shred || 0.25;
            }
            const corrosionShred = enemy && enemy.corrosionStacks > 0 ? Math.min(0.20, enemy.corrosionStacks * 0.04) : 0;
            const stratumShred = enemy && enemy.stratumTimer > 0 ? (enemy.stratumShred || 0) : 0;
            const totalArmorPen = Math.min(0.80, (stats.armorPenetration || 0) + (params.extraArmorPen || 0) + curseShred + corrosionShred + stratumShred);

            let finalPhysical = preMitPhysical;
            if (finalPhysical > 0 && enemy) {
                const effArmour = Math.max(0, (enemy.armour || 0) * (1 - totalArmorPen));
                const armourRed = DamageCalculator.computeArmourReduction(effArmour, finalPhysical);
                const physRes = DamageCalculator._getEnemyResistance(enemy, 'physical', curseShred, maxRes);
                const combinedMit = Math.min(maxRes, 1 - (1 - armourRed) * (1 - physRes));
                finalPhysical *= (1 - combinedMit);
            }

            let finalPrimary = preMitPrimary;
            if (finalPrimary > 0 && enemy) {
                const res = DamageCalculator._getEnemyResistance(enemy, dmgType, curseShred, maxRes);
                finalPrimary *= (1 - res);
            }

            let finalExtraElem = preMitExtraElem;
            if (finalExtraElem > 0 && enemy) {
                const elemType = isElemPrimary ? dmgType : 'fire';
                const res = DamageCalculator._getEnemyResistance(enemy, elemType, curseShred, maxRes);
                finalExtraElem *= (1 - res);
            }

            // Tầng 6: Enemy Damage Taken Factor (Shock, Curse, Shield Bearer Aura, Frontal Shield)
            let damageTakenFactor = 1.0;
            if (enemy) {
                if (enemy.statuses && enemy.statuses.shock && enemy.statuses.shock.time > 0) {
                    damageTakenFactor += enemy.statuses.shock.amp || 0.20;
                }
                if (curseShred > 0) damageTakenFactor += 0.15;
                if (enemy.shieldAuraReduction > 0) {
                    damageTakenFactor *= (1 - Math.min(0.38, enemy.shieldAuraReduction));
                }
                // Shield Bearer có điểm yếu sau lưng! Nếu đòn tấn công từ phía trước (không phải Armor Breaker) giảm 40%
                if (enemy.behavior === 'shield_bearer' && params.hitFromX != null && !params.ignoreFrontShield) {
                    const fx = enemy.facingX || 1;
                    const fy = enemy.facingY || 0;
                    const toAttX = params.hitFromX - enemy.x;
                    const toAttY = params.hitFromY - enemy.y;
                    const len = Math.hypot(toAttX, toAttY) || 1;
                    const dot = (toAttX / len) * fx + (toAttY / len) * fy;
                    if (dot > 0.35) {
                        damageTakenFactor *= 0.60; // Đánh vào mặt khiên bị giảm 40%, vòng sau lưng gây 100%!
                    }
                }
            }

            const totalDamage = Math.max(1, (finalPhysical + finalPrimary + finalExtraElem) * damageTakenFactor);

            return {
                damage: totalDamage,
                isCrit,
                critMultiplier: critMult,
                damageType: dmgType,
                breakdown: {
                    physical: finalPhysical * damageTakenFactor,
                    primary: finalPrimary * damageTakenFactor,
                    extraElemental: finalExtraElem * damageTakenFactor
                }
            };
        }

        static _getEnemyResistance(enemy, dmgType, curseShred, maxRes) {
            let res = 0;
            if (enemy.resistances && enemy.resistances[dmgType]) res += enemy.resistances[dmgType];
            if (enemy.magicBarrierType === dmgType) res += 0.35;
            if (enemy.adaptiveResistType === dmgType && enemy.adaptiveResistAmount > 0) res += enemy.adaptiveResistAmount;
            res = Math.max(-0.25, res - curseShred * 0.5);
            return Math.min(maxRes, res);
        }

        static calculateDoTTick(baseDps, dt, dmgType, enemy, statusMagnitude) {
            const maxRes = Eclipse.GAME_CONFIG ? Eclipse.GAME_CONFIG.CAPS.enemyResistMax : 0.75;
            let curseShred = 0;
            if (enemy && enemy.statuses && enemy.statuses.curse && enemy.statuses.curse.time > 0) {
                curseShred = enemy.statuses.curse.shred || 0.25;
            }
            const res = enemy ? DamageCalculator._getEnemyResistance(enemy, dmgType, curseShred, maxRes) : 0;
            let takenFactor = 1.0;
            if (enemy && enemy.statuses && enemy.statuses.shock && enemy.statuses.shock.time > 0) {
                takenFactor += enemy.statuses.shock.amp || 0.20;
            }
            if (curseShred > 0) takenFactor += 0.15;
            return Math.max(0.1, baseDps * dt * (statusMagnitude || 1) * (1 - res) * takenFactor);
        }

        static calculateIncomingPlayerDamage(rawDamage, isPhysical, playerStats, rng) {
            const rand = rng || Math.random;
            const caps = Eclipse.GAME_CONFIG.CAPS;
            const eva = Math.min(caps.evasion, playerStats.evasion || 0);
            if (rand() < eva) return { evaded: true, damage: 0 };

            let dmg = rawDamage;
            let armourRed = 0;
            if (isPhysical) armourRed = DamageCalculator.computeArmourReduction(playerStats.armour || 0, dmg);
            const flatDR = Math.min(caps.damageReduction, playerStats.damageReduction || 0);
            const combinedDR = Math.min(caps.damageReduction, 1 - (1 - armourRed) * (1 - flatDR));
            dmg = Math.max(1, dmg * (1 - combinedDR));
            return { evaded: false, damage: dmg, mitigatedPct: combinedDR };
        }
    }

    Eclipse.DamageCalculator = DamageCalculator;
})(typeof window !== 'undefined' ? window : global);
