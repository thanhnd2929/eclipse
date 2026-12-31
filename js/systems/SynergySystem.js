/**
 * ============================================================================
 * SynergySystem v2.0 — 28 Synergies với Stage 1 (Activated) & Stage 2 (Awakened)
 * ============================================================================
 * - Stage 1 (ACTIVATED): Đủ Weapon + Passive (hoặc Weapon+Weapon / Buff+Buff).
 * - Stage 2 (AWAKENED): Gắn đúng `awakeningSupport` trên `primaryWeapon` (hoặc bất kỳ vũ khí nếu Buff+Buff).
 * - Tháo Support -> trở về Stage 1 Activated; KHÔNG làm mất cấp độ hay reset cooldown!
 * - Không phát lại hoạt ảnh mở khóa nếu tháo/gắn Support lặp đi lặp lại (`announcedAwakened`).
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class SynergySystem {
        constructor(eventBus) {
            this.eventBus = eventBus;
            this.reset();
        }

        reset() {
            this.activeIds = new Set();
            this.awakenedIds = new Set();
            this.announcedActive = new Set();
            this.announcedAwakened = new Set();
            this.activeList = [];
            this.finisherCooldowns = Object.create(null); // { synergyId: remainingSec }
        }

        isActive(id) { return this.activeIds.has(id); }
        isAwakened(id) { return this.awakenedIds.has(id); }
        getActiveList() { return this.activeList; }
        getAwakenedList() { return this.activeList.filter((s) => this.awakenedIds.has(s.id)); }

        updateCooldowns(dt) {
            for (const id in this.finisherCooldowns) {
                if (this.finisherCooldowns[id] > 0) {
                    this.finisherCooldowns[id] = Math.max(0, this.finisherCooldowns[id] - dt);
                }
            }
        }

        canTriggerFinisher(synergyId) {
            return (this.finisherCooldowns[synergyId] || 0) <= 0;
        }

        markFinisherUsed(synergyId) {
            const def = Eclipse.SYNERGY_MAP[synergyId];
            this.finisherCooldowns[synergyId] = (def && def.finisherCooldown) ? def.finisherCooldown : 5.0;
        }

        getFinisherCooldown(synergyId) {
            return this.finisherCooldowns[synergyId] || 0;
        }

        _meetsReq(req, weaponSystem, buffSystem, override) {
            let lv = 0;
            if (override && override.type === req.type && override.id === req.id) lv = override.level;
            else if (req.type === 'weapon') lv = weaponSystem.getLevel(req.id);
            else if (req.type === 'buff') lv = buffSystem.getLevel(req.id);
            return lv >= req.level;
        }

        _meetsAwakening(syn, supportSystem, overrideSupport) {
            if (!syn.awakeningSupport || !supportSystem) return false;
            if (syn.primaryWeapon) {
                if (overrideSupport && overrideSupport.weaponId === syn.primaryWeapon) {
                    const prof = supportSystem.computeWeaponSupportProfile(syn.primaryWeapon, overrideSupport.overrideSocket);
                    return prof.has(syn.awakeningSupport);
                }
                return supportSystem.hasSupportEquipped(syn.primaryWeapon, syn.awakeningSupport);
            }
            return supportSystem.hasSupportOnAnyWeapon(syn.awakeningSupport);
        }

        /**
         * Đánh giá lại toàn bộ 28 Synergy (Stage 1 Activated + Stage 2 Awakened).
         * KHÔNG reset cooldown khi tháo/gắn Support!
         */
        evaluate(weaponSystem, buffSystem, engine, supportSystem) {
            const supSys = supportSystem || (engine && engine.supportSystem) || null;
            const newlyActivated = [];
            const newlyAwakened = [];

            for (let i = 0; i < Eclipse.SYNERGIES.length; i++) {
                const syn = Eclipse.SYNERGIES[i];
                const metBase = syn.requires.every((r) => this._meetsReq(r, weaponSystem, buffSystem, null));

                if (metBase) {
                    if (!this.activeIds.has(syn.id)) {
                        this.activeIds.add(syn.id);
                        this.activeList.push(syn);
                        newlyActivated.push(syn);
                        if (!this.announcedActive.has(syn.id)) {
                            this.announcedActive.add(syn.id);
                            if (this.eventBus) this.eventBus.emit('OnSynergyUnlocked', { synergy: syn, stage: 1, triggerTag: 'syn1_' + syn.id });
                            if (engine && engine.onSynergyActivated) engine.onSynergyActivated(syn, false);
                        }
                    }

                    // Kiểm tra Stage 2 AWAKENED
                    const metAwaken = this._meetsAwakening(syn, supSys, null);
                    if (metAwaken && !this.awakenedIds.has(syn.id)) {
                        this.awakenedIds.add(syn.id);
                        newlyAwakened.push(syn);
                        // Chỉ phát hoạt ảnh lớn lần đầu mở khóa Awakening
                        if (!this.announcedAwakened.has(syn.id)) {
                            this.announcedAwakened.add(syn.id);
                            if (this.eventBus) this.eventBus.emit('OnSynergyUnlocked', { synergy: syn, stage: 2, triggerTag: 'syn2_' + syn.id });
                            if (engine && engine.onSynergyActivated) engine.onSynergyActivated(syn, true);
                        }
                    } else if (!metAwaken && this.awakenedIds.has(syn.id)) {
                        // Tháo Support -> trở về Stage 1 Activated gọn gàng, không reset CD!
                        this.awakenedIds.delete(syn.id);
                    }
                }
            }
            return newlyActivated;
        }

        activate(synergyId, engine, forceAwaken) {
            const syn = Eclipse.SYNERGY_MAP[synergyId];
            if (!syn) return false;
            if (!this.activeIds.has(synergyId)) {
                this.activeIds.add(synergyId);
                this.activeList.push(syn);
                this.announcedActive.add(synergyId);
                if (engine && engine.onSynergyActivated) engine.onSynergyActivated(syn, false);
            }
            if (forceAwaken && !this.awakenedIds.has(synergyId)) {
                this.awakenedIds.add(synergyId);
                this.announcedAwakened.add(synergyId);
                if (engine && engine.onSynergyActivated) engine.onSynergyActivated(syn, true);
            }
            return true;
        }

        /**
         * Gợi ý Synergy trên thẻ Level Up (hiển thị thành phần đã có, còn thiếu, Activated/Awakened).
         */
        getCardSynergyHints(kind, id, nextLevel, weaponSystem, buffSystem) {
            const hints = [];
            const override = { type: kind, id, level: nextLevel };
            for (let i = 0; i < Eclipse.SYNERGIES.length; i++) {
                const syn = Eclipse.SYNERGIES[i];
                if (this.activeIds.has(syn.id)) continue;
                const involves = syn.requires.some((r) => r.type === kind && r.id === id);
                if (!involves) continue;

                const allMetNow = syn.requires.every((r) => this._meetsReq(r, weaponSystem, buffSystem, override));
                if (allMetNow) {
                    hints.push({ synergy: syn, completesNow: true });
                } else {
                    const partnerOwned = syn.requires.every((r) => {
                        if (r.type === kind && r.id === id) return true;
                        const cur = r.type === 'weapon' ? weaponSystem.getLevel(r.id) : buffSystem.getLevel(r.id);
                        return cur > 0;
                    });
                    if (partnerOwned) hints.push({ synergy: syn, completesNow: false });
                }
            }
            return hints;
        }

        /** Trả về danh sách Synergy liên quan tới một vũ khí cụ thể (dùng cho Weapon Details Panel) */
        getWeaponSynergies(weaponId, weaponSystem, buffSystem, supportSystem) {
            const list = [];
            for (let i = 0; i < Eclipse.SYNERGIES.length; i++) {
                const syn = Eclipse.SYNERGIES[i];
                const matches = syn.primaryWeapon === weaponId || syn.requires.some((r) => r.type === 'weapon' && r.id === weaponId);
                if (!matches) continue;
                const active = this.isActive(syn.id);
                const awakened = this.isAwakened(syn.id);
                const reqStatus = syn.requires.map((r) => {
                    const cur = r.type === 'weapon' ? weaponSystem.getLevel(r.id) : buffSystem.getLevel(r.id);
                    const def = r.type === 'weapon' ? Eclipse.WEAPON_MAP[r.id] : Eclipse.BUFF_MAP[r.id];
                    return { name: def ? def.name : r.id, current: cur, needed: r.level, met: cur >= r.level };
                });
                const supDef = syn.awakeningSupport ? Eclipse.SUPPORT_MAP[syn.awakeningSupport] : null;
                list.push({
                    synergy: syn,
                    active,
                    awakened,
                    reqStatus,
                    awakeningSupportName: supDef ? supDef.name : null,
                    cooldownLeft: this.getFinisherCooldown(syn.id)
                });
            }
            return list;
        }

        /** Dự báo Synergy sẽ được Awakening hoặc mất Awakening khi thay đổi 1 Socket */
        previewSupportSynergyDelta(weaponId, socketIndex, newSupportId, weaponSystem, buffSystem, supportSystem) {
            const gained = [];
            const lost = [];
            for (let i = 0; i < Eclipse.SYNERGIES.length; i++) {
                const syn = Eclipse.SYNERGIES[i];
                if (syn.primaryWeapon !== weaponId || !this.isActive(syn.id)) continue;
                const before = this.isAwakened(syn.id);
                const after = this._meetsAwakening(syn, supportSystem, {
                    weaponId,
                    overrideSocket: { index: socketIndex, supportId: newSupportId }
                });
                if (!before && after) gained.push(syn);
                if (before && !after) lost.push(syn);
            }
            return { gained, lost };
        }

        exportState() {
            return {
                activeIds: Array.from(this.activeIds),
                awakenedIds: Array.from(this.awakenedIds),
                announcedActive: Array.from(this.announcedActive),
                announcedAwakened: Array.from(this.announcedAwakened),
                finisherCooldowns: { ...this.finisherCooldowns }
            };
        }

        importState(s) {
            this.reset();
            if (!s) return;
            (s.activeIds || []).forEach((id) => {
                const syn = Eclipse.SYNERGY_MAP[id];
                if (syn) { this.activeIds.add(id); this.activeList.push(syn); }
            });
            (s.awakenedIds || []).forEach((id) => this.awakenedIds.add(id));
            (s.announcedActive || []).forEach((id) => this.announcedActive.add(id));
            (s.announcedAwakened || []).forEach((id) => this.announcedAwakened.add(id));
            this.finisherCooldowns = { ...(s.finisherCooldowns || {}) };
        }
    }

    Eclipse.SynergySystem = SynergySystem;
})(typeof window !== 'undefined' ? window : global);
