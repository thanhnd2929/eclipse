/**
 * ============================================================================
 * MutationSystem — Tiến Hóa Quái Vật Mỗi 90 Giây (18 Mutations)
 * ============================================================================
 * Quy tắc cân bằng:
 * - Mỗi 90 giây sinh tồn kích hoạt 1 Mutation mới.
 * - Tối đa 6 Mutation toàn cục hoạt động cùng lúc; khi đủ 6 sẽ thay thế
 *   Mutation cũ nhất và tăng Mutation Tier sau mỗi chu kỳ.
 * - Quái thường chỉ nhận tối đa 2 thuộc tính; Elite tối đa 4.
 * - Adaptive Resistance tự giảm dần theo thời gian và giới hạn trần 45%.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class MutationSystem {
        constructor(eventBus) {
            this.eventBus = eventBus;
            this.reset();
        }

        reset() {
            this.active = [];                // Mảng tối đa 6 Mutation object đang hoạt động
            this.activeSet = new Set();
            this.timer = 0;
            this.totalTriggered = 0;
            this.tier = 1;
            this.poolCursor = 0;
            this.shuffledOrder = this._createOrder();
            this.eclipseWaveTimer = 25;

            // Theo dõi sát thương gần đây cho Adaptive Resistance (tự giảm dần)
            this.recentDamageByType = {
                physical: 0, fire: 0, cold: 0, lightning: 0, poison: 0, void: 0
            };
            this.adaptiveType = null;
            this.adaptiveAmount = 0;
        }

        exportState() {
            return {
                active:this.active.map(m => m.id), timer:this.timer, total:this.totalTriggered,
                order:this.shuffledOrder.map(m => m.id), cursor:this.poolCursor, wave:this.eclipseWaveTimer,
                recent:{...this.recentDamageByType}, type:this.adaptiveType, amount:this.adaptiveAmount
            };
        }

        importState(s) {
            this.reset();
            if (!s) return;
            const defs = ids => ids.map(id=>Eclipse.MUTATION_MAP[id]).filter(Boolean);
            this.active = defs(s.active);
            this.activeSet = new Set(this.active.map(m => m.id));
            this.timer = s.timer;
            this.totalTriggered = s.total;
            this.tier = 1 + Math.floor(Math.max(0,s.total-1)/Eclipse.GAME_CONFIG.SPAWN.MAX_ACTIVE_MUTATIONS);
            this.shuffledOrder = defs(s.order);
            this.poolCursor = s.cursor;
            this.eclipseWaveTimer = s.wave;
            this.recentDamageByType = {...s.recent};
            this.adaptiveType = s.type;
            this.adaptiveAmount = s.amount;
        }

        _createOrder() {
            const arr = Eclipse.MUTATIONS.slice();
            for (let i = arr.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = arr[i];
                arr[i] = arr[j];
                arr[j] = tmp;
            }
            return arr;
        }

        has(mutationId) {
            return this.activeSet.has(mutationId);
        }

        update(dt, engine) {
            const cfg = Eclipse.GAME_CONFIG.SPAWN;
            this.timer += dt;
            if (this.timer >= cfg.MUTATION_INTERVAL) {
                this.timer -= cfg.MUTATION_INTERVAL;
                this.triggerNextMutation(engine);
            }

            // Giảm dần Adaptive Resistance theo thời gian để người chơi xoay nguyên tố đối phó
            for (let i = 0; i < Eclipse.DAMAGE_TYPES.length; i++) {
                const t = Eclipse.DAMAGE_TYPES[i];
                this.recentDamageByType[t] = Math.max(0, this.recentDamageByType[t] * Math.pow(0.82, dt));
            }
            if (this.has('adaptive_resistance')) {
                let topType = null;
                let topVal = 0;
                let total = 0;
                for (let i = 0; i < Eclipse.DAMAGE_TYPES.length; i++) {
                    const t = Eclipse.DAMAGE_TYPES[i];
                    const v = this.recentDamageByType[t];
                    total += v;
                    if (v > topVal) {
                        topVal = v;
                        topType = t;
                    }
                }
                const maxAdapt = Eclipse.GAME_CONFIG.CAPS.adaptiveResistMax;
                if (topType && total > 150) {
                    const ratio = topVal / total;
                    const target = Math.min(maxAdapt, Math.max(0, (ratio - 0.30) * 0.75 * (1 + (this.tier - 1) * 0.12)));
                    this.adaptiveType = topType;
                    this.adaptiveAmount += (target - this.adaptiveAmount) * Math.min(1, dt * 0.8);
                } else {
                    this.adaptiveAmount = Math.max(0, this.adaptiveAmount - 0.08 * dt);
                }
            } else {
                this.adaptiveAmount = 0;
                this.adaptiveType = null;
            }

            // Eclipse Mutation: Định kỳ triệu hồi đội hình bao vây
            if (this.has('eclipse_mutation') && engine && engine.spawnManager) {
                this.eclipseWaveTimer -= dt;
                if (this.eclipseWaveTimer <= 0) {
                    this.eclipseWaveTimer = Math.max(18, 32 - this.tier * 2);
                    engine.spawnManager.spawnEclipseRing(engine);
                }
            }
        }

        recordPlayerDamageType(dmgType, amount) {
            if (this.recentDamageByType[dmgType] != null) {
                this.recentDamageByType[dmgType] += amount;
            }
        }

        triggerNextMutation(engine, forcedId) {
            let mut = null;
            if (forcedId && Eclipse.MUTATION_MAP[forcedId]) {
                mut = Eclipse.MUTATION_MAP[forcedId];
                if (this.activeSet.has(mut.id)) return mut;
            } else {
                // Tìm mutation chưa hoạt động
                for (let tries = 0; tries < this.shuffledOrder.length; tries++) {
                    const cand = this.shuffledOrder[this.poolCursor % this.shuffledOrder.length];
                    this.poolCursor++;
                    if (this.poolCursor >= this.shuffledOrder.length) {
                        this.shuffledOrder = this._createOrder();
                        this.poolCursor = 0;
                    }
                    if (!this.activeSet.has(cand.id)) {
                        mut = cand;
                        break;
                    }
                }
            }
            if (!mut) return null;

            const maxActive = Eclipse.GAME_CONFIG.SPAWN.MAX_ACTIVE_MUTATIONS;
            let replaced = null;
            if (this.active.length >= maxActive) {
                replaced = this.active.shift();
                this.activeSet.delete(replaced.id);
            }

            this.active.push(mut);
            this.activeSet.add(mut.id);
            this.totalTriggered++;
            this.tier = 1 + Math.floor((this.totalTriggered - 1) / maxActive);

            if (this.eventBus) {
                this.eventBus.emit('OnMutationChanged', {
                    added: mut,
                    replaced: replaced,
                    tier: this.tier,
                    triggerTag: 'mutation_' + mut.id
                });
            }
            if (engine && engine.onMutationTriggered) {
                engine.onMutationTriggered(mut, replaced, this.tier);
            }
            return mut;
        }

        /**
         * Gán thuộc tính Mutation cho 1 kẻ địch mới sinh ra.
         * Đảm bảo: Quái thường tối đa 2 thuộc tính, Elite tối đa 4.
         * Ở Tier III+ (`minEliteTraits >= 1`), Elite luôn nhận ít nhất `minEliteTraits` Mutation!
         */
        assignTraitsToEnemy(enemy, minEliteTraits) {
            enemy.traits = new Set();
            const minReq = (enemy.isElite || enemy.isBoss) ? (minEliteTraits || 0) : 0;
            if (this.active.length === 0 && minReq <= 0) return;

            const maxTraits = enemy.isElite || enemy.isBoss
                ? Eclipse.GAME_CONFIG.SPAWN.MAX_ELITE_TRAITS
                : Eclipse.GAME_CONFIG.SPAWN.MAX_NORMAL_TRAITS;

            const eliteOnly = { magic_barrier: true, unstable_core: true, soul_eater: true };
            const sourcePool = this.active.length > 0 ? this.active : Eclipse.MUTATIONS;
            const candidates = sourcePool.filter((m) => {
                if (m.id === 'eclipse_mutation' || m.id === 'adaptive_resistance') return false;
                if (eliteOnly[m.id] && !enemy.isElite && !enemy.isBoss) return false;
                return true;
            });

            for (let i = candidates.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = candidates[i];
                candidates[i] = candidates[j];
                candidates[j] = tmp;
            }

            const chancePerTrait = enemy.isElite || enemy.isBoss ? 0.85 : 0.48;
            for (let i = 0; i < candidates.length && enemy.traits.size < maxTraits; i++) {
                if (enemy.traits.size < minReq || Math.random() < chancePerTrait) {
                    enemy.traits.add(candidates[i].id);
                }
            }

            if (enemy.traits.has('magic_barrier')) {
                const types = Eclipse.DAMAGE_TYPES;
                enemy.magicBarrierType = types[Math.floor(Math.random() * types.length)];
            }
        }
    }

    Eclipse.MutationSystem = MutationSystem;
})(typeof window !== 'undefined' ? window : global);
