/**
 * ============================================================================
 * SpatialHashGrid — Lưới phân hoạch không gian tối ưu O(1)
 * ============================================================================
 * Dùng để:
 * - Tìm quái gần nhất cho Auto-Attack & Homing Projectiles.
 * - Truy vấn toàn bộ quái trong bán kính AoE / Nova / Explosion.
 * - Kiểm tra va chạm đạn <-> quái mà không cần duyệt O(N * M).
 * - Tính lực tách nhau (separation) giữa hàng trăm quái trên màn hình.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class SpatialHashGrid {
        constructor(cellSize) {
            this.cellSize = cellSize || 110;
            this.invCellSize = 1 / this.cellSize;
            this.cells = new Map();
            this._resultBuffer = []; this.freeCells = [];
        }

        clear() {
            for (const bucket of this.cells.values()){bucket.length=0;this.freeCells.push(bucket);}
            this.cells.clear();
        }

        _key(cx, cy) {
            // Đóng gói 2 số nguyên 32-bit có dấu vào khóa số nguyên an toàn của JS
            return ((cx + 32768) * 65536) + (cy + 32768);
        }

        insert(entity) {
            const cx = Math.floor(entity.x * this.invCellSize);
            const cy = Math.floor(entity.y * this.invCellSize);
            const key = this._key(cx, cy);
            let bucket = this.cells.get(key);
            if (!bucket) {
                bucket = this.freeCells.pop() || [];
                this.cells.set(key, bucket);
            }
            bucket.push(entity);
        }

        /**
         * Truy vấn tất cả thực thể trong hình tròn (x, y, radius).
         * @param {number} x
         * @param {number} y
         * @param {number} radius
         * @param {Array} [out] - Mảng đầu ra tùy chọn để tránh cấp phát rác GC
         */
        queryRadius(x, y, radius, out, limit = Infinity) {
            const results = out || [];
            results.length = 0;
            const r = radius;
            const minX = Math.floor((x - r) * this.invCellSize);
            const maxX = Math.floor((x + r) * this.invCellSize);
            const minY = Math.floor((y - r) * this.invCellSize);
            const maxY = Math.floor((y + r) * this.invCellSize);

            for (let cx = minX; cx <= maxX; cx++) {
                for (let cy = minY; cy <= maxY; cy++) {
                    const bucket = this.cells.get(this._key(cx, cy));
                    if (!bucket) continue;
                    for (let i = 0; i < bucket.length; i++) {
                        const e = bucket[i];
                        if (e.dead) continue;
                        const dx = e.x - x;
                        const dy = e.y - y;
                        const rad = r + (e.radius || 0);
                        if (dx * dx + dy * dy <= rad * rad) {
                            results.push(e);
                            if (results.length === limit) return results;
                        }
                    }
                }
            }
            return results;
        }

        /**
         * Tìm thực thể sống gần nhất trong bán kính maxRadius.
         */
        findNearest(x, y, maxRadius, excludeSet) {
            const r = maxRadius || 700;
            const minX = Math.floor((x - r) * this.invCellSize);
            const maxX = Math.floor((x + r) * this.invCellSize);
            const minY = Math.floor((y - r) * this.invCellSize);
            const maxY = Math.floor((y + r) * this.invCellSize);

            let best = null;
            let bestDistSq = r * r;

            for (let cx = minX; cx <= maxX; cx++) {
                for (let cy = minY; cy <= maxY; cy++) {
                    const bucket = this.cells.get(this._key(cx, cy));
                    if (!bucket) continue;
                    for (let i = 0; i < bucket.length; i++) {
                        const e = bucket[i];
                        if (e.dead || e.untargetable) continue;
                        if (excludeSet && excludeSet.has(e.id)) continue;
                        const dx = e.x - x;
                        const dy = e.y - y;
                        const d2 = dx * dx + dy * dy;
                        if (d2 < bestDistSq) {
                            bestDistSq = d2;
                            best = e;
                        }
                    }
                }
            }
            return best;
        }

        /**
         * Tìm tâm cụm quái đông nhất xung quanh (x, y) trong phạm vi searchRadius.
         * Rất hữu ích cho Meteor Call, Heaven's Judgment, Void Core.
         */
        findDensestCluster(x, y, searchRadius, clusterRadius) {
            const candidates = this.queryRadius(x, y, searchRadius, []).filter(e=>!e.untargetable);
            if (candidates.length === 0) return null;
            const cr2 = clusterRadius * clusterRadius;
            let bestTarget = candidates[0];
            let bestCount = -1;
            const step = candidates.length > 40 ? Math.ceil(candidates.length / 40) : 1;

            for (let i = 0; i < candidates.length; i += step) {
                const c = candidates[i];
                let count = 0;
                for (let j = 0; j < candidates.length; j++) {
                    const o = candidates[j];
                    const dx = o.x - c.x;
                    const dy = o.y - c.y;
                    if (dx * dx + dy * dy <= cr2) count++;
                }
                if (count > bestCount) {
                    bestCount = count;
                    bestTarget = c;
                }
            }
            return { x: bestTarget.x, y: bestTarget.y, count: bestCount, target: bestTarget };
        }
    }

    Eclipse.SpatialHashGrid = SpatialHashGrid;
})(typeof window !== 'undefined' ? window : global);
