/**
 * ============================================================================
 * SupportSystem — Hệ Thống Weapon Support (5 Socket/Vũ Khí = 25 Socket)
 * ============================================================================
 * - Mỗi viên Support trong kho có `uid` riêng: sở hữu 2 viên cùng loại có thể
 *   gắn lên 2 vũ khí khác nhau, KHÔNG được gắn 2 viên cùng loại lên 1 vũ khí!
 * - Một viên Support chỉ được trang bị cho 1 vũ khí tại một thời điểm.
 * - Hỗ trợ Equip, Unequip, Replace, Move giữa các vũ khí, kiểm tra tương thích
 *   theo Weapon Tags + trả về lý do cụ thể nếu không tương thích.
 * - Tính toán Preview Chỉ Số Trước / Sau khi gắn hoặc thay thế Support.
 * - Nhịp nhận Support tách biệt Level Up: 00:45, sau đó mỗi 90s & Boss đầu mỗi Tier.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class SupportSystem {
        constructor() {
            this.reset();
        }

        reset() {
            this.profileCache=Object.create(null);this.nextUid = 1;
            this.inventory = [];         // [{ uid, supportId, equippedWeaponId: null | string, socketIndex: -1 }]
            this.weaponSockets = Object.create(null); // { weaponId: [uid|null, uid|null, uid|null, uid|null, uid|null] }
            this.nextRewardSec = Eclipse.GAME_CONFIG.SUPPORT_REWARD.FIRST_SEC; // 00:45
            this.pendingSupportPicks = 0;
            this.tierBossRewarded = new Set(); // Boss đầu tiên mỗi Enemy Tier -> +1 lượt chọn Support
        }

        ensureWeaponSockets(weaponId) {
            if (!this.weaponSockets[weaponId]) {
                const count = Eclipse.GAME_CONFIG.SUPPORT_SOCKETS_PER_WEAPON || 5;
                this.weaponSockets[weaponId] = new Array(count).fill(null);
            }
            return this.weaponSockets[weaponId];
        }

        /**
         * Thêm 1 viên Support mới vào Inventory.
         */
        addSupportToInventory(supportId) {
            if (!Eclipse.SUPPORT_MAP[supportId]) return null;
            const item = {
                uid: 'sup_' + (this.nextUid++),
                supportId: supportId,
                equippedWeaponId: null,
                socketIndex: -1
            };
            this.inventory.push(item);
            return item;
        }

        getItemByUid(uid) {
            return this.inventory.find((i) => i.uid === uid) || null;
        }

        getEquippedSupports(weaponId) {
            const sockets = this.ensureWeaponSockets(weaponId);
            return sockets.map((uid) => (uid ? this.getItemByUid(uid) : null));
        }

        getEquippedSupportIds(weaponId) {
            const sockets = this.ensureWeaponSockets(weaponId);
            const out = [];
            for (let i = 0; i < sockets.length; i++) {
                if (sockets[i]) {
                    const it = this.getItemByUid(sockets[i]);
                    if (it) out.push(it.supportId);
                }
            }
            return out;
        }

        hasSupportEquipped(weaponId, supportId) {
            return this.computeWeaponSupportProfile(weaponId).has(supportId);
        }

        hasSupportOnAnyWeapon(supportId) {
            for (const wid in this.weaponSockets) {
                if (this.hasSupportEquipped(wid, supportId)) return true;
            }
            return false;
        }

        getFilledSocketCount(weaponId) {
            const sockets = this.ensureWeaponSockets(weaponId);
            let c = 0;
            for (let i = 0; i < sockets.length; i++) if (sockets[i]) c++;
            return c;
        }

        /**
         * Kiểm tra tính tương thích giữa Weapon và Support kèm lý do rõ ràng.
         */
        checkCompatibility(weaponId, supportId, ignoreSocketIndex) {
            const wDef = Eclipse.WEAPON_MAP[weaponId];
            const sDef = Eclipse.SUPPORT_MAP[supportId];
            if (!wDef || !sDef) return { compatible: false, reason: 'Dữ liệu không hợp lệ.' };

            // 1. Kiểm tra trùng loại Support trên cùng một vũ khí
            const sockets = this.ensureWeaponSockets(weaponId);
            for (let i = 0; i < sockets.length; i++) {
                if (i === ignoreSocketIndex) continue;
                const uid = sockets[i];
                if (!uid) continue;
                const existing = this.getItemByUid(uid);
                if (existing && existing.supportId === supportId) {
                    return { compatible: false, reason: 'Đã gắn cùng loại Support này trên vũ khí này.' };
                }
            }

            // 2. Kiểm tra Incompatible Tags
            const wTags = wDef.tags || [];
            if (sDef.incompatibleTags && sDef.incompatibleTags.length > 0) {
                for (let i = 0; i < sDef.incompatibleTags.length; i++) {
                    const bad = sDef.incompatibleTags[i];
                    if (wTags.indexOf(bad) !== -1) {
                        return { compatible: false, reason: `Không tương thích với tag [${bad.toUpperCase()}].` };
                    }
                }
            }

            // 3. Kiểm tra Compatible Tags
            if (sDef.compatibleTags.indexOf('universal') !== -1) {
                return { compatible: true, reason: '' };
            }
            for (let i = 0; i < sDef.compatibleTags.length; i++) {
                if (wTags.indexOf(sDef.compatibleTags[i]) !== -1) {
                    return { compatible: true, reason: '' };
                }
            }
            return {
                compatible: false,
                reason: `Cần vũ khí có tag: ${sDef.compatibleTags.map((t) => t.toUpperCase()).join(' / ')}.`
            };
        }

        /**
         * Gắn / Thay thế / Di chuyển một viên Support (`uid`) vào `weaponId` tại `socketIndex` (0..4).
         * KHÔNG reset cooldown vũ khí, tự động trả viên cũ về Inventory nếu thay thế.
         */
        equip(weaponId, socketIndex, uid) {
            const maxS = Eclipse.GAME_CONFIG.SUPPORT_SOCKETS_PER_WEAPON || 5;
            if (socketIndex < 0 || socketIndex >= maxS) return { ok: false, reason: 'Socket không hợp lệ.' };
            const item = this.getItemByUid(uid);
            if (!item) return { ok: false, reason: 'Không tìm thấy Support.' };

            const check = this.checkCompatibility(weaponId, item.supportId, socketIndex);
            if (!check.compatible) return { ok: false, reason: check.reason };

            // Nếu viên này đang gắn ở vũ khí/socket khác -> tháo ra (Move Support giữa các vũ khí)
            if (item.equippedWeaponId && item.socketIndex >= 0) {
                const oldSockets = this.ensureWeaponSockets(item.equippedWeaponId);
                if (oldSockets[item.socketIndex] === item.uid) {
                    oldSockets[item.socketIndex] = null;
                }
            }

            // Nếu socket đích đang có viên khác -> trả viên đó về Inventory (Replace)
            const targetSockets = this.ensureWeaponSockets(weaponId);
            const prevUid = targetSockets[socketIndex];
            if (prevUid && prevUid !== item.uid) {
                const prevItem = this.getItemByUid(prevUid);
                if (prevItem) {
                    prevItem.equippedWeaponId = null;
                    prevItem.socketIndex = -1;
                }
            }

            this.profileCache=Object.create(null);
            targetSockets[socketIndex] = item.uid;
            item.equippedWeaponId = weaponId;
            item.socketIndex = socketIndex;
            return { ok: true };
        }

        unequip(weaponId, socketIndex) {
            const sockets = this.ensureWeaponSockets(weaponId);
            const uid = sockets[socketIndex];
            if (!uid) return false;
            delete this.profileCache[weaponId];
            sockets[socketIndex] = null;
            const item = this.getItemByUid(uid);
            if (item) {
                item.equippedWeaponId = null;
                item.socketIndex = -1;
            }
            return true;
        }

        /** Khi thay thế vũ khí -> trả toàn bộ Support đang gắn vào Inventory */
        unequipAllFromWeapon(weaponId) {
            const sockets = this.ensureWeaponSockets(weaponId);
            for (let i = 0; i < sockets.length; i++) {
                this.unequip(weaponId, i);
            }
        }

        /**
         * Tính bộ modifier tổng hợp của 5 Support đang gắn lên một vũ khí cụ thể.
         * Có thể truyền `overrideSocket = { index, supportId }` để tính Preview Trước/Sau!
         */
        computeWeaponSupportProfile(weaponId, overrideSocket) {
            if(!overrideSocket && this.profileCache[weaponId])return this.profileCache[weaponId];
            const sockets = this.ensureWeaponSockets(weaponId);
            const ids = [];
            for (let i = 0; i < sockets.length; i++) {
                if (overrideSocket && overrideSocket.index === i) {
                    if (overrideSocket.supportId) ids.push(overrideSocket.supportId);
                } else if (sockets[i]) {
                    const it = this.getItemByUid(sockets[i]);
                    if (it) ids.push(it.supportId);
                }
            }

            const has = (id) => ids.indexOf(id) !== -1;
            let dmgMult = 1.0;
            let dmgVsEliteBossMult = 1.0;
            let cooldownMult = 1.0;
            let attackSpeedMult = 1.0;
            let areaMult = 1.0;
            let durationMult = 1.0;
            let projCountAdd = 0;
            let projSpeedMult = 1.0;
            let pierceAdd = 0;
            let chainAdd = 0;
            let summonAdd = 0;
            let armorPenAdd = 0;
            let rangeMult = 1.0;

            if (has('apex_hunter')) { dmgMult *= 0.92; dmgVsEliteBossMult *= 1.28 / 0.92; }
            if (has('multiple_projectiles')) { projCountAdd += 2; dmgMult *= 0.62; }
            if (has('piercing_projectiles')) { pierceAdd += 3; }
            if (has('chain_projectiles')) { chainAdd += 5; }
            if (has('spiral_projectiles')) { projSpeedMult *= 0.85; areaMult *= 1.25; }
            if (has('point_blank')) { rangeMult *= 0.80; }
            if (has('focused_beam')) { areaMult *= 0.70; }
            if (has('armor_breaker')) { armorPenAdd += 0.20; }
            if (has('counter_assault')) { areaMult *= 1.15; }
            if (has('concentrated_effect')) { areaMult *= 0.80; }
            if (has('living_area')) { durationMult *= 0.80; }
            if (has('extended_duration')) { durationMult *= 1.45; cooldownMult *= 1.15; }
            if (has('swift_affliction')) { durationMult *= 0.70; }
            if(has('totem_grove')){summonAdd+=2;dmgMult*=.85;}
            if (has('twin_summon')) { summonAdd += 1; dmgMult *= 0.78; }
            if (has('predator_command')) { dmgVsEliteBossMult *= 1.15; }
            if (has('expanding_orbit')) { areaMult *= 1.25; }
            if (has('reverse_orbit')) { attackSpeedMult *= 1.15; }

            const profile = {
                ids,
                has,
                dmgMult,
                dmgVsEliteBossMult,
                cooldownMult,
                attackSpeedMult,
                areaMult,
                durationMult,
                projCountAdd,
                projSpeedMult,
                pierceAdd,
                chainAdd,
                summonAdd,
                armorPenAdd,
                rangeMult
            };
            if(!overrideSocket)this.profileCache[weaponId]=profile;
            return profile;
        }

        /**
         * Roll 3 lựa chọn Support ưu tiên những Support tương thích với vũ khí đang sở hữu.
         * Không bao giờ trả về 3 lựa chọn vô dụng!
         */
        rollSupportChoices(weaponSystem, rng) {
            const rand = rng || Math.random;
            const ownedIds = weaponSystem.getAll().map((w) => w.id);
            const compatiblePool = [];
            const universalPool = [];

            for (let i = 0; i < Eclipse.SUPPORTS.length; i++) {
                const s = Eclipse.SUPPORTS[i];
                const compatAny = ownedIds.some((wid) => this.checkCompatibility(wid, s.id, -1).compatible);
                if (compatAny) {
                    if (s.group === 'universal') universalPool.push(s);
                    else compatiblePool.push(s);
                }
            }

            // Ưu tiên 2 Support chuyên biệt tương thích + 1 Support bất kỳ tương thích
            const shuffle = (arr) => {
                const a = arr.slice();
                for (let i = a.length - 1; i > 0; i--) {
                    const j = Math.floor(rand() * (i + 1));
                    const t = a[i]; a[i] = a[j]; a[j] = t;
                }
                return a;
            };

            const spec = shuffle(compatiblePool);
            const univ = shuffle(universalPool);
            const combined = spec.concat(univ);
            const out = [];
            const used = new Set();
            for (let i = 0; i < combined.length && out.length < 3; i++) {
                if (used.has(combined[i].id)) continue;
                used.add(combined[i].id);
                out.push(combined[i]);
            }
            // Fallback an toàn nếu vì lý do gì < 3
            for (let i = 0; i < Eclipse.SUPPORTS.length && out.length < 3; i++) {
                if (!used.has(Eclipse.SUPPORTS[i].id)) {
                    used.add(Eclipse.SUPPORTS[i].id);
                    out.push(Eclipse.SUPPORTS[i]);
                }
            }
            return out;
        }

        updateSchedule(survivalSec) {
            if (survivalSec >= this.nextRewardSec) {
                this.pendingSupportPicks += 1;
                this.nextRewardSec += Eclipse.GAME_CONFIG.SUPPORT_REWARD.INTERVAL_SEC;
                return true;
            }
            return false;
        }

        onBossKilledForTier(tier) {
            if (!this.tierBossRewarded.has(tier)) {
                this.tierBossRewarded.add(tier);
                this.pendingSupportPicks += 1;
                return true;
            }
            return false;
        }

        consumePendingPick() {
            if (this.pendingSupportPicks > 0) {
                this.pendingSupportPicks--;
                return true;
            }
            return false;
        }

        exportState() {
            return {
                nextUid: this.nextUid,
                inventory: this.inventory.map((i) => ({ ...i })),
                weaponSockets: JSON.parse(JSON.stringify(this.weaponSockets)),
                nextRewardSec: this.nextRewardSec,
                pendingSupportPicks: this.pendingSupportPicks,
                tierBossRewarded: Array.from(this.tierBossRewarded)
            };
        }

        importState(s) {
            this.reset();
            if (!s) return;
            this.nextUid = s.nextUid || 1;
            this.inventory = Array.isArray(s.inventory) ? s.inventory.map((i) => ({ ...i })) : [];
            this.weaponSockets = s.weaponSockets ? JSON.parse(JSON.stringify(s.weaponSockets)) : Object.create(null);
            this.nextRewardSec = s.nextRewardSec != null ? s.nextRewardSec : Eclipse.GAME_CONFIG.SUPPORT_REWARD.FIRST_SEC;
            this.pendingSupportPicks = s.pendingSupportPicks || 0;
            this.tierBossRewarded = new Set(Array.isArray(s.tierBossRewarded) ? s.tierBossRewarded : []);
        }
    }

    Eclipse.SupportSystem = SupportSystem;
})(typeof window !== 'undefined' ? window : global);
