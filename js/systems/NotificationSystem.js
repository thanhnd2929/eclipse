/**
 * ============================================================================
 * NotificationSystem — Hàng Chờ Thông Báo Chung (GIỚI HẠN CỨNG TỐI ĐA 5)
 * ============================================================================
 * Quy tắc bắt buộc:
 * - Tối đa 5 thông báo đồng thời trên toàn màn hình (tính cả banner lớn).
 * - 4 mức ưu tiên: CRITICAL (4), HIGH (3), MEDIUM (2), LOW (1).
 * - CRITICAL có thể thay thế thông báo ưu tiên thấp nhất đang hiển thị.
 * - Thông báo giống nhau trong vòng 1.5 giây được gộp lại (count x2, x3...).
 * - Không xả hàng loạt thông báo cũ khi người chơi vừa thoát Pause!
 * - Không che khu vực chiến đấu trung tâm & nhân vật.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    const PRIORITY = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };
    const DEFAULT_DUR = { 1: 1.8, 2: 2.6, 3: 3.6, 4: 4.6 };

    class NotificationSystem {
        constructor() {
            this.maxVisible = Eclipse.GAME_CONFIG ? Eclipse.GAME_CONFIG.LIMITS.MAX_NOTIFICATIONS : 5;
            this.nextId = 1;
            this.reset();
        }

        reset() {
            this.active = [];  // Tối đa 5 phần tử đang hiển thị
            this.queue = [];   // Hàng chờ cho thông báo vượt quá 5
            this.history = []; // Lịch sử 25 thông báo gần nhất
            this.dirty = true;
            this._container = null;
        }

        /**
         * Đẩy một thông báo mới vào hệ thống.
         * @param {Object} opts { title, desc, priority: 'LOW'|'MEDIUM'|'HIGH'|'CRITICAL', color, icon, dedupeKey, duration }
         */
        push(opts) {
            const now = performance.now();
            const prioName = (opts.priority || 'MEDIUM').toUpperCase();
            const prio = PRIORITY[prioName] || PRIORITY.MEDIUM;
            const dur = opts.duration || DEFAULT_DUR[prio] || 2.5;
            const dedupeKey = opts.dedupeKey || (prioName + ':' + (opts.title || ''));

            // 1. Gộp thông báo trùng trong vòng 1.5 giây (cả đang hiện lẫn trong hàng chờ)
            const mergeTarget = this.active.find((n) => n.dedupeKey === dedupeKey && (now - n.lastUpdatedAt) <= 1500)
                || this.queue.find((n) => n.dedupeKey === dedupeKey && (now - n.lastUpdatedAt) <= 1500);
            if (mergeTarget) {
                mergeTarget.count = (mergeTarget.count || 1) + 1;
                mergeTarget.remaining = Math.max(mergeTarget.remaining, dur);
                mergeTarget.lastUpdatedAt = now;
                if (opts.desc) mergeTarget.desc = opts.desc;
                this.dirty = true;
                return mergeTarget;
            }

            const item = {
                id: this.nextId++,
                title: opts.title || '',
                desc: opts.desc || '',
                priority: prio,
                priorityName: prioName,
                color: opts.color || '#E8BC66',
                icon: opts.icon || '✦',
                dedupeKey: dedupeKey,
                duration: dur,
                remaining: dur,
                count: 1,
                createdAt: now,
                lastUpdatedAt: now,
                expiresAt: now + 7000 // Hết giá trị nếu chờ quá 7s
            };

            this.history.unshift({ title: item.title, desc: item.desc, priority: prioName, color: item.color });
            if (this.history.length > 25) this.history.length = 25;

            if (this.active.length < this.maxVisible) {
                this.active.push(item);
                this._sortActive();
                this.dirty = true;
            } else if (prio === PRIORITY.CRITICAL) {
                // CRITICAL thay thế thông báo ưu tiên thấp nhất đang hiển thị
                let lowestIdx = -1;
                let lowestPrio = PRIORITY.CRITICAL;
                for (let i = 0; i < this.active.length; i++) {
                    if (this.active[i].priority < lowestPrio) {
                        lowestPrio = this.active[i].priority;
                        lowestIdx = i;
                    }
                }
                if (lowestIdx !== -1) {
                    this.active.splice(lowestIdx, 1);
                    this.active.push(item);
                    this._sortActive();
                    this.dirty = true;
                } else {
                    this._enqueue(item);
                }
            } else {
                this._enqueue(item);
            }
            return item;
        }

        _enqueue(item) {
            // Giới hạn hàng chờ gọn để không dồn ứ
            if (this.queue.length >= 12) {
                // Bỏ phần tử ưu tiên thấp nhất trong hàng chờ
                let lowIdx = 0;
                for (let i = 1; i < this.queue.length; i++) {
                    if (this.queue[i].priority < this.queue[lowIdx].priority) lowIdx = i;
                }
                if (item.priority >= this.queue[lowIdx].priority) {
                    this.queue.splice(lowIdx, 1);
                    this.queue.push(item);
                }
            } else {
                this.queue.push(item);
            }
        }

        _sortActive() {
            this.active.sort((a, b) => b.priority - a.priority || b.id - a.id);
        }

        /**
         * Gọi khi người chơi vừa thoát Pause: loại bỏ các thông báo thấp/hết hạn khỏi queue
         * để không xả hàng loạt thông báo cũ!
         */
        onResumeFromPause() {
            this.queue = this.queue.filter((q) => q.priority >= PRIORITY.HIGH).slice(0, 2);
            this.dirty = true;
        }

        update(dt) {
            const now = performance.now();
            let changed = false;

            for (let i = this.active.length - 1; i >= 0; i--) {
                this.active[i].remaining -= dt;
                if (this.active[i].remaining <= 0) {
                    this.active.splice(i, 1);
                    changed = true;
                }
            }

            // Loại bỏ thông báo quá hạn trong hàng chờ & đẩy thông báo mới vào slot trống
            for (let i = this.queue.length - 1; i >= 0; i--) {
                if (now > this.queue[i].expiresAt) {
                    this.queue.splice(i, 1);
                }
            }
            while (this.active.length < this.maxVisible && this.queue.length > 0) {
                // Ưu tiên lấy phần tử priority cao nhất từ hàng chờ
                let bestIdx = 0;
                for (let i = 1; i < this.queue.length; i++) {
                    if (this.queue[i].priority > this.queue[bestIdx].priority) bestIdx = i;
                }
                const next = this.queue.splice(bestIdx, 1)[0];
                this.active.push(next);
                this._sortActive();
                changed = true;
            }

            if (changed || this.dirty) {
                this.dirty = false;
                this.renderDOM();
            }
        }

        renderDOM() {
            if (typeof document === 'undefined') return;
            if (!this._container) this._container = document.getElementById('hud-notifications');
            if (!this._container) return;

            this._container.innerHTML = this.active.map((n) => {
                const countTag = n.count > 1 ? ` <span class="notif-count">×${n.count}</span>` : '';
                const prioCls = 'notif-' + n.priorityName.toLowerCase();
                return `
                    <div class="notif-card ${prioCls}" style="border-left-color:${n.color}">
                        <div class="notif-icon" style="color:${n.color}">${n.icon}</div>
                        <div class="notif-body">
                            <div class="notif-title" style="color:${n.color}">${n.title}${countTag}</div>
                            ${n.desc ? `<div class="notif-desc">${n.desc}</div>` : ''}
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    Eclipse.NOTIFICATION_PRIORITY = PRIORITY;
    Eclipse.NotificationSystem = NotificationSystem;
})(typeof window !== 'undefined' ? window : global);
