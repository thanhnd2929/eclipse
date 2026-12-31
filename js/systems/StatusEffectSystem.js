/**
 * ============================================================================
 * StatusEffectSystem — 6 Trạng Thái Bất Lợi & Xử Lý DoT Theo Thời Gian
 * ============================================================================
 * 1. Ignite   (Hỏa): Thiêu đốt theo thời gian (lấy nguồn mạnh nhất).
 * 2. Freeze   (Băng): Tích lũy Freeze Buildup; đầy 100% -> Đóng băng (Boss bị làm chậm mạnh).
 * 3. Shock    (Lôi): Tăng 20-45% sát thương phải nhận.
 * 4. Bleeding (Vật lý): Chảy máu cộng dồn tối đa 8 tầng (mạnh hơn khi quái di chuyển).
 * 5. Poison   (Độc): Sát thương độc cộng dồn nhiều tầng (tối đa 25 tầng).
 * 6. Curse    (Hư Không): Suy yếu phòng thủ (giảm Armour & Resist, tăng sát thương nhận).
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class StatusEffectSystem {
        constructor(eventBus) {
            this.eventBus = eventBus;
        }

        createEmptyStatuses() {
            return {
                ignite: { time: 0, dps: 0, weaponId: null },
                freeze: { buildup: 0, time: 0, slowTime: 0, slowFactor: 0 },
                shock: { time: 0, amp: 0 },
                bleeding: { stacks: [] }, // [{ time, dps, weaponId }]
                poison: { stacks: [] },   // [{ time, dps, weaponId }]
                curse: { time: 0, shred: 0 }
            };
        }

        applyStatus(enemy, statusType, opts) {
            if (!enemy || enemy.dead) return;
            if (!enemy.statuses) enemy.statuses = this.createEmptyStatuses();

            const st = enemy.statuses;
            const durMult = opts.durationMult || 1.0;
            const mag = opts.magnitude || 1.0;
            const weaponId = opts.weaponId || 'status';

            let applied = false;

            switch (statusType) {
                case 'ignite': {
                    const dps = (opts.dps || 10) * mag;
                    const dur = (opts.duration || 3.5) * durMult;
                    if (dps >= st.ignite.dps || st.ignite.time <= 0) {
                        st.ignite.dps = dps;
                        st.ignite.weaponId = weaponId;
                    }
                    st.ignite.time = Math.max(st.ignite.time, dur);
                    applied = true;
                    break;
                }
                case 'freeze': {
                    const buildup = (opts.buildup || 35) * mag;
                    st.freeze.slowTime = Math.max(st.freeze.slowTime, 2.2 * durMult);applied=true;
                    st.freeze.slowFactor = Math.max(st.freeze.slowFactor, enemy.isBoss ? 0.30 : 0.42);
                    if (st.freeze.time <= 0) {
                        const mult = enemy.isBoss ? 0.35 : (enemy.isElite ? 0.65 : 1.0);
                        st.freeze.buildup += buildup * mult;
                        if (st.freeze.buildup >= 100) {
                            st.freeze.buildup = 0;
                            if (enemy.isBoss) {
                                // Boss không bị đứng yên hoàn toàn, chỉ bị làm chậm sâu
                                st.freeze.slowTime = Math.max(st.freeze.slowTime, 3.0 * durMult);
                                st.freeze.slowFactor = 0.45;
                            } else {
                                st.freeze.time = (opts.freezeDuration || 2.0) * durMult * (enemy.isElite ? 0.65 : 1.0);
                            }
                            applied = true;
                        }
                    }
                    break;
                }
                case 'shock': {
                    const amp = Math.min(0.50, (opts.amp || 0.22) * mag);
                    const dur = (opts.duration || 4.0) * durMult;
                    st.shock.amp = Math.max(st.shock.amp, amp);
                    st.shock.time = Math.max(st.shock.time, dur);
                    applied = true;
                    break;
                }
                case 'bleeding': {
                    const dps = (opts.dps || 8) * mag;
                    const dur = (opts.duration || 4.0) * durMult;
                    if (st.bleeding.stacks.length >= 8) {
                        // Thay thế tầng yếu nhất
                        st.bleeding.stacks.sort((a, b) => a.dps - b.dps);
                        if (dps > st.bleeding.stacks[0].dps) {
                            st.bleeding.stacks[0] = { time: dur, dps, weaponId };
                        }
                    } else {
                        st.bleeding.stacks.push({ time: dur, dps, weaponId });
                    }
                    applied = true;
                    break;
                }
                case 'poison': {
                    const dps = (opts.dps || 6) * mag;
                    const dur = (opts.duration || 4.5) * durMult;
                    if (st.poison.stacks.length >= 25) {
                        st.poison.stacks.shift();
                    }
                    st.poison.stacks.push({ time: dur, dps, weaponId });
                    applied = true;
                    break;
                }
                case 'curse': {
                    const shred = Math.min(0.45, (opts.shred || 0.25) * mag);
                    const dur = (opts.duration || 5.0) * durMult;
                    st.curse.shred = Math.max(st.curse.shred, shred);
                    st.curse.time = Math.max(st.curse.time, dur);
                    applied = true;
                    break;
                }
            }

            if (applied && this.eventBus) {
                this.eventBus.emit('OnStatusApplied', {
                    enemy,
                    statusType,
                    weaponId,
                    triggerTag: 'status_' + statusType
                });
            }
        }

        /**
         * Cập nhật toàn bộ hiệu ứng trạng thái và DoT cho một kẻ địch mỗi frame.
         */
        updateEnemy(enemy, dt, engine) {
            const st = enemy.statuses;
            if (!st) return;

            // Giảm dần Freeze Buildup khi không đóng băng
            if (st.freeze.time > 0) {
                st.freeze.time -= dt;
                if (st.freeze.time < 0) st.freeze.time = 0;
            } else if (st.freeze.buildup > 0) {
                st.freeze.buildup = Math.max(0, st.freeze.buildup - 14 * dt);
            }
            if (st.freeze.slowTime > 0) {
                st.freeze.slowTime -= dt;
                if (st.freeze.slowTime <= 0) st.freeze.slowFactor = 0;
            }

            if (st.shock.time > 0) {
                st.shock.time -= dt;
                if (st.shock.time <= 0) st.shock.amp = 0;
            }

            if (st.curse.time > 0) {
                st.curse.time -= dt;
                if (st.curse.time <= 0) st.curse.shred = 0;
            }

            // Ignite DoT
            if (st.ignite.time > 0) {
                st.ignite.time -= dt;
                const dmg = Eclipse.DamageCalculator.calculateDoTTick(st.ignite.dps, dt, 'fire', enemy, 1.0);
                engine.applyRawDoTDamage(enemy, dmg, 'fire', st.ignite.weaponId || 'ignite');
                if (st.ignite.time <= 0) st.ignite.dps = 0;
            }

            // Bleeding DoT (cộng dồn, +35% sát thương nếu quái đang di chuyển)
            if (st.bleeding.stacks.length > 0 && !enemy.dead) {
                let totalDps = 0;
                let sourceWeapon = 'bleeding';
                const moveBonus = (Math.abs(enemy.vx) + Math.abs(enemy.vy) > 15) ? 1.35 : 1.0;
                for (let i = st.bleeding.stacks.length - 1; i >= 0; i--) {
                    const s = st.bleeding.stacks[i];
                    s.time -= dt;
                    totalDps += s.dps;
                    sourceWeapon = s.weaponId || sourceWeapon;
                    if (s.time <= 0) st.bleeding.stacks.splice(i, 1);
                }
                const dmg = Eclipse.DamageCalculator.calculateDoTTick(totalDps * moveBonus, dt, 'physical', enemy, 1.0);
                engine.applyRawDoTDamage(enemy, dmg, 'physical', sourceWeapon);
            }

            // Poison DoT (cộng dồn)
            if (st.poison.stacks.length > 0 && !enemy.dead) {
                let totalDps = 0;
                let sourceWeapon = 'poison';
                for (let i = st.poison.stacks.length - 1; i >= 0; i--) {
                    const s = st.poison.stacks[i];
                    s.time -= dt;
                    totalDps += s.dps;
                    sourceWeapon = s.weaponId || sourceWeapon;
                    if (s.time <= 0) st.poison.stacks.splice(i, 1);
                }
                const dmg = Eclipse.DamageCalculator.calculateDoTTick(totalDps, dt, 'poison', enemy, 1.0);
                engine.applyRawDoTDamage(enemy, dmg, 'poison', sourceWeapon);
            }
        }
    }

    Eclipse.StatusEffectSystem = StatusEffectSystem;
})(typeof window !== 'undefined' ? window : global);
