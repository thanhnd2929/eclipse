/**
 * ============================================================================
 * EventBus — Hệ thống sự kiện (Event-Driven) có chống đệ quy vô hạn
 * ============================================================================
 * Hỗ trợ các sự kiện cốt lõi:
 * - OnHit, OnCriticalHit, OnKill, OnDamageTaken, OnDash,
 *   OnLevelUp, OnStatusApplied, OnBossKilled, OnSynergyUnlocked, OnMutationChanged
 *
 * Cơ chế chống đệ quy:
 * 1. Giới hạn độ sâu lồng nhau (maxDepth = GAME_CONFIG.LIMITS.MAX_EVENT_DEPTH).
 * 2. Chuỗi tag nguồn (`payload._triggerChain`): nếu một nguồn trigger đã xuất hiện
 *    trong chuỗi hiện tại, sự kiện từ cùng nguồn đó sẽ không thể kích hoạt lại chính nó.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class EventBus {
        constructor(maxDepth) {
            this.listeners = Object.create(null);
            this.maxDepth = maxDepth || (Eclipse.GAME_CONFIG ? Eclipse.GAME_CONFIG.LIMITS.MAX_EVENT_DEPTH : 4);
            this.currentDepth = 0;
            this.blockedRecursiveCalls = 0;
        }

        /**
         * Đăng ký lắng nghe một sự kiện.
         * @param {string} eventName
         * @param {Function} handler
         * @param {string} [tag] - Định danh nguồn để chống tự kích hoạt đệ quy
         * @returns {Function} hàm hủy đăng ký
         */
        on(eventName, handler, tag) {
            if (!this.listeners[eventName]) {
                this.listeners[eventName] = [];
            }
            const entry = { handler, tag: tag || null };
            this.listeners[eventName].push(entry);
            return () => this.off(eventName, handler);
        }

        off(eventName, handler) {
            const list = this.listeners[eventName];
            if (!list) return;
            for (let i = list.length - 1; i >= 0; i--) {
                if (list[i].handler === handler) {
                    list.splice(i, 1);
                }
            }
        }

        /**
         * Phát sự kiện kèm bảo vệ chống vòng lặp đệ quy vô hạn.
         */
        emit(eventName, payload) {
            if (this.currentDepth >= this.maxDepth) {
                this.blockedRecursiveCalls++;
                return false;
            }
            const list = this.listeners[eventName];
            if (!list || list.length === 0) return true;

            const data = payload || {};
            const chain = data._triggerChain ? data._triggerChain.slice() : [];
            const originTag = data.triggerTag || null;
            if (originTag) {
                if (chain.indexOf(originTag) !== -1) {
                    this.blockedRecursiveCalls++;
                    return false;
                }
                chain.push(originTag);
            }
            data._triggerChain = chain;
            data._depth = this.currentDepth;

            this.currentDepth++;
            try {
                // Duyệt snapshot phòng trường hợp handler đăng ký/hủy trong lúc chạy
                const snapshot = list.slice();
                for (let i = 0; i < snapshot.length; i++) {
                    const entry = snapshot[i];
                    if (entry.tag && chain.indexOf(entry.tag) !== -1) {
                        this.blockedRecursiveCalls++;
                        continue;
                    }
                    entry.handler(data);
                }
            } finally {
                this.currentDepth--;
            }
            return true;
        }

        clear() {
            this.listeners = Object.create(null);
            this.currentDepth = 0;
            this.blockedRecursiveCalls = 0;
        }
    }

    Eclipse.EventBus = EventBus;
})(typeof window !== 'undefined' ? window : global);
