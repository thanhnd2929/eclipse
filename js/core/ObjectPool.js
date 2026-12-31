/**
 * ============================================================================
 * ObjectPool — Bộ tái sử dụng đối tượng giúp giảm GC và giữ vững 60 FPS
 * ============================================================================
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class ObjectPool {
        constructor(factory, resetFn, maxSize) {
            this.factory = factory;
            this.resetFn = resetFn;
            this.maxSize = maxSize || 1000;
            this.pool = [];
            this.active = [];
        }

        acquire() {
            if (this.active.length >= this.maxSize) {
                // Tái chế phần tử cũ nhất nếu đã chạm ngưỡng giới hạn
                const recycled = this.active.shift();
                if (this.resetFn) this.resetFn(recycled);
                this.active.push(recycled);
                return recycled;
            }
            let obj = this.pool.length > 0 ? this.pool.pop() : this.factory();
            if (this.resetFn) this.resetFn(obj);
            this.active.push(obj);
            return obj;
        }

        releaseAt(index) {
            const lastIdx = this.active.length - 1;
            const obj = this.active[index];
            if (index !== lastIdx) {
                this.active[index] = this.active[lastIdx];
            }
            this.active.pop();
            this.pool.push(obj);
        }

        clear() {
            while (this.active.length > 0) {
                this.pool.push(this.active.pop());
            }
        }
    }

    Eclipse.ObjectPool = ObjectPool;
})(typeof window !== 'undefined' ? window : global);
