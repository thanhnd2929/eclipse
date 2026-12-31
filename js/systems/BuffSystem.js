/**
 * ============================================================================
 * BuffSystem — Quản Lý Tối Đa 12 Passive Buff Slots (Mỗi Buff tối đa Lv12)
 * ============================================================================
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class BuffSystem {
        constructor() {
            this.reset();
        }

        reset() {
            this.slots = []; // [{ id, level }]
            this.map = Object.create(null);
        }

        getAll() {
            return this.slots;
        }

        getLevel(buffId) {
            return this.map[buffId] ? this.map[buffId].level : 0;
        }

        has(buffId) {
            return !!this.map[buffId];
        }

        isFull() {
            return this.slots.length >= Eclipse.GAME_CONFIG.MAX_BUFF_SLOTS;
        }

        /**
         * Thêm mới hoặc nâng cấp Buff tới targetLevel (tự động giới hạn Lv12 và 12 slot).
         */
        addOrUpgrade(buffId, targetLevel) {
            const maxLv = Eclipse.GAME_CONFIG.MAX_ITEM_LEVEL;
            const maxSlots = Eclipse.GAME_CONFIG.MAX_BUFF_SLOTS;
            if (!Eclipse.BUFF_MAP[buffId]) return false;

            const existing = this.map[buffId];
            if (existing) {
                const next = targetLevel != null ? targetLevel : existing.level + 1;
                existing.level = Math.min(maxLv, Math.max(existing.level, next));
                return true;
            }
            if (this.slots.length >= maxSlots) return false;
            const lv = Math.min(maxLv, Math.max(1, targetLevel || 1));
            const entry = { id: buffId, level: lv };
            this.slots.push(entry);
            this.map[buffId] = entry;
            return true;
        }

        setMaxLevel(buffId) {
            return this.addOrUpgrade(buffId, Eclipse.GAME_CONFIG.MAX_ITEM_LEVEL);
        }
    }

    Eclipse.BuffSystem = BuffSystem;
})(typeof window !== 'undefined' ? window : global);
