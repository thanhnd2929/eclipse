/**
 * ============================================================================
 * ExperienceSystem v2.0 — EXP Scaling Theo Thời Gian Sống + EXP Orb Merging
 * ============================================================================
 * QUAN TRỌNG:
 * - Chốt Required EXP ngay khi bắt đầu cấp độ mới! Nếu người chơi đang có
 *   95% EXP tại 04:59, sang 05:00 thanh EXP vẫn giữ nguyên 95%. Hệ số mới
 *   áp dụng cho cấp tiếp theo.
 * - Khi nhận nhiều EXP cùng lúc: bảo toàn toàn bộ EXP dư và đưa vào hàng chờ.
 * - Tự động gộp các tinh thể EXP gần nhau khi quá đông (bảo toàn tổng EXP).
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class ExperienceSystem {
        constructor(eventBus) {
            this.eventBus = eventBus;
            this.reset();
        }

        reset() {
            this.level = 1;
            this.exp = 0;
            this.requiredExp = Eclipse.GAME_CONFIG.requiredExp(1, 0, 0);
            this.currentTimeMult = 1.0;
            this.paceMult = 1.0;
            this.pendingLevelUps = 0;
            this.totalExpEarned = 0;
            this.orbs = [];
            this.expHistory = []; this.expHead=0; this.expWindow=0; // Đo EXP/phút thực tế (cửa sổ 60s)
            this.expPerMinute = 0;
        }

        /**
         * Cộng EXP với thời gian sống thực tế (không tính Pause).
         * Chốt Required EXP cho mỗi cấp độ mới mà không làm tụt tiến độ cấp hiện tại.
         */
        addExp(baseAmount, expGainMult, survivalSec) {
            const gained = baseAmount * (expGainMult != null ? expGainMult : 1.0);
            if (gained <= 0) return 0;

            const tSec = survivalSec || 0;
            this.exp += gained;
            this.totalExpEarned += gained;
            this.expHistory.push({ t: tSec, v: gained });this.expWindow+=gained;

            let levelsGained = 0;
            while (this.exp >= this.requiredExp) {
                this.exp -= this.requiredExp;
                this.level += 1;
                this.pendingLevelUps += 1;
                levelsGained += 1;

                // Chốt Required EXP cho cấp mới theo thời gian sống hiện tại
                this.currentTimeMult = Eclipse.GAME_CONFIG.getExpTimeMultiplier(tSec, this.expPerMinute);
                this.paceMult = Eclipse.GAME_CONFIG.getPaceMultiplier(this.level,tSec);
                this.requiredExp = Eclipse.GAME_CONFIG.requiredExp(this.level, tSec, this.expPerMinute);

                if (this.eventBus) {
                    this.eventBus.emit('OnLevelUp', {
                        level: this.level,
                        triggerTag: 'level_up_' + this.level
                    });
                }
            }
            return levelsGained;
        }

        /**
         * Sinh hạt năng lượng EXP bay về người chơi.
         * Khi số lượng vượt ngưỡng -> gộp các hạt gần nhau bảo toàn tổng giá trị.
         */
        spawnVisualOrb(x, y, isElite, isBoss, expValue) {
            const maxOrbs = Eclipse.GAME_CONFIG.LIMITS.MAX_EXP_ORBS || 140;
            if (this.orbs.length >= maxOrbs) {
                // EXP Orb Merging: gộp vào hạt gần nhất để bảo toàn tổng EXP & giữ 60 FPS
                let nearest = null;
                let bestD2 = 160 * 160;
                for (let i = 0; i < this.orbs.length; i++) {
                    const o = this.orbs[i];
                    const d2 = (o.x - x) ** 2 + (o.y - y) ** 2;
                    if (d2 < bestD2) { bestD2 = d2; nearest = o; }
                }
                if (nearest) {
                    nearest.value += (expValue || 10);
                    nearest.size = Math.min(8, nearest.size + 0.5);
                    nearest.color = '#E8BC66';
                    return;
                }
                return;
            }
            const count = isBoss ? 10 : (isElite ? 3 : 1);
            for (let i = 0; i < count; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 55 + Math.random() * 95;
                this.orbs.push({
                    x: x + Math.cos(ang) * (isBoss ? 16 : 4),
                    y: y + Math.sin(ang) * (isBoss ? 16 : 4),
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd,
                    age: 0,
                    value: (expValue || 8) / count,
                    size: isBoss ? 5.5 : (isElite ? 4.2 : 2.8),
                    color: isBoss ? '#FF9F2E' : (isElite ? '#E8BC66' : '#8B7BFF')
                });
            }
        }

        /** Kéo mạnh toàn bộ tinh thể EXP gần (dùng cho Raven Wings & Void Well) */
        magnetAllOrbs(targetX, targetY, radius) {
            const r2 = radius * radius;
            for (let i = 0; i < this.orbs.length; i++) {
                const o = this.orbs[i];
                const dx = targetX - o.x;
                const dy = targetY - o.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < r2 && d2 > 4) {
                    const d = Math.sqrt(d2);
                    o.vx += (dx / d) * 320;
                    o.vy += (dy / d) * 320;
                    o.age = Math.max(o.age, 0.25);
                }
            }
        }

        updateOrbs(dt, player, survivalSec) {
            // Cập nhật EXP/phút (cửa sổ 60s gần nhất)
            const cutoff = (survivalSec || 0) - 60;
            while (this.expHead < this.expHistory.length && this.expHistory[this.expHead].t < cutoff)
                this.expWindow-=this.expHistory[this.expHead++].v;
            if(this.expHead>512 && this.expHead*2>=this.expHistory.length){
                this.expHistory=this.expHistory.slice(this.expHead); this.expHead=0;
            }
            const sum60=Math.max(0,this.expWindow);

            const span = Math.max(10, Math.min(60, survivalSec || 10));
            this.expPerMinute = (sum60 / span) * 60;

            const pickupBoost = Math.max(1, (player.stats.pickupRadius || 115) / 115);
            for (let i = this.orbs.length - 1; i >= 0; i--) {
                const o = this.orbs[i];
                o.age += dt;
                const dx = player.x - o.x;
                const dy = player.y - o.y;
                const dist = Math.hypot(dx, dy) || 1;
                if (o.age > 0.12) {
                    const pull = (520 + o.age * 700) * pickupBoost;
                    o.vx += (dx / dist) * pull * dt;
                    o.vy += (dy / dist) * pull * dt;
                    o.vx *= 0.92;
                    o.vy *= 0.92;
                }
                o.x += o.vx * dt;
                o.y += o.vy * dt;
                if (dist < 22 || o.age > 2.4) this.orbs.splice(i, 1);
            }
        }

        consumePendingLevelUp() {
            if (this.pendingLevelUps > 0) {
                this.pendingLevelUps--;
                return true;
            }
            return false;
        }

        exportState() {
            return {
                level: this.level,
                exp: this.exp,
                requiredExp: this.requiredExp,
                currentTimeMult: this.currentTimeMult, paceMult:this.paceMult,
                pendingLevelUps: this.pendingLevelUps,
                totalExpEarned: this.totalExpEarned
            };
        }

        importState(s) {
            if (!s) return;
            this.level = s.level || 1;
            this.exp = s.exp || 0;
            this.requiredExp = s.requiredExp || Eclipse.GAME_CONFIG.requiredExp(this.level, 0, 0);
            this.currentTimeMult = s.currentTimeMult || 1.0;
            this.paceMult = s.paceMult || 1.0;
            this.expPerMinute = 0;
            this.pendingLevelUps = s.pendingLevelUps || 0;
            this.totalExpEarned = s.totalExpEarned || 0;
            this.orbs = [];
            this.expHistory = []; this.expHead=0; this.expWindow=0;
        }
    }

    Eclipse.ExperienceSystem = ExperienceSystem;
})(typeof window !== 'undefined' ? window : global);
