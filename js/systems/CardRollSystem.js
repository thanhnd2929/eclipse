/**
 * ============================================================================
 * CardRollSystem — Hệ Thống Roll Thẻ Nâng Cấp, 5 Độ Hiếm, Luck & Ascension
 * ============================================================================
 * Đảm bảo toàn bộ ràng buộc:
 * 1. Linear Interpolation xác suất độ hiếm theo Level (tổng luôn = 100%).
 * 2. Cơ chế Luck (0..100): Roll độ hiếm lần 1 -> xác suất Luck% được roll thêm
 *    lần 2 -> giữ độ hiếm cao hơn. Đảm bảo Luck luôn tăng kỳ vọng độ hiếm.
 * 3. Tối đa 5 Weapon Slots (1 vũ khí Class khóa cứng) và 12 Buff Slots.
 * 4. Tối đa Level 12 mỗi món; món đã Lv12 bị loại hoàn toàn khỏi pool.
 * 5. Không bao giờ xuất hiện trùng cùng một Weapon/Buff trong 3 thẻ.
 * 6. Level vượt quá 12 được chuyển đổi: mỗi level dư = +2% Increased Damage.
 * 7. Sau khi max 5 Weapon Lv12 + 12 Buff Lv12 -> mở khóa ASCENSION ENDLESS.
 * 8. Luôn bổ sung thẻ tiêu hao dự phòng nếu pool còn < 3 thẻ -> Không deadlock!
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class CardRollSystem {
        constructor() {
            this.reset();
        }

        reset() {
            this.pinOffered=false;
            this.rerolls = Eclipse.GAME_CONFIG.STARTING_REROLLS;
            this.legendariesReceived = 0;
            this.ascensionUnlocked = false;
        }

        /**
         * Nội suy tuyến tính bảng tỷ lệ độ hiếm theo cấp độ nhân vật.
         * Trả về mảng 5 phần tử [Common, Uncommon, Rare, Epic, Legendary] có tổng = 100.
         */
        static getBaseRarityWeights(level) {
            const table = Eclipse.GAME_CONFIG.RARITY_TABLE;
            const lv = Math.max(1, level || 1);

            if (lv <= table[0].level) return table[0].probs.slice();
            const last = table[table.length - 1];
            if (lv >= last.level) return last.probs.slice();

            for (let i = 0; i < table.length - 1; i++) {
                const a = table[i];
                const b = table[i + 1];
                if (lv >= a.level && lv <= b.level) {
                    const t = (lv - a.level) / (b.level - a.level);
                    const out = [];
                    let sum = 0;
                    for (let k = 0; k < 5; k++) {
                        const v = a.probs[k] + (b.probs[k] - a.probs[k]) * t;
                        out.push(v);
                        sum += v;
                    }
                    // Chuẩn hóa đảm bảo tổng chính xác tuyệt đối = 100
                    for (let k = 0; k < 5; k++) {
                        out[k] = (out[k] / sum) * 100;
                    }
                    return out;
                }
            }
            return last.probs.slice();
        }

        /**
         * Tính xác suất thực tế sau khi áp dụng Luck (công thức giải tích chính xác).
         * Gọi p_k = P(roll = k), F_k = sum_{j<=k} p_j (với F_{-1} = 0).
         * Xác suất max(R1, R2) = k là F_k^2 - F_{k-1}^2.
         * Với tỷ lệ L = Luck / 100:
         *    P_final(k) = (1 - L) * p_k + L * (F_k^2 - F_{k-1}^2)
         * Tổng các P_final(k) luôn bằng 100%.
         */
        static getPostLuckProbabilities(level, luck) {
            const basePct = CardRollSystem.getBaseRarityWeights(level);
            const capLuck = Eclipse.GAME_CONFIG.CAPS.luck;
            const L = Math.max(0, Math.min(capLuck, luck || 0)) / 100;
            const p = basePct.map((v) => v / 100);

            const out = [];
            let cdfPrev = 0;
            let sum = 0;
            for (let k = 0; k < 5; k++) {
                const cdfCurr = Math.min(1, cdfPrev + p[k]);
                const pMax = cdfCurr * cdfCurr - cdfPrev * cdfPrev;
                const finalP = (1 - L) * p[k] + L * pMax;
                out.push(finalP * 100);
                sum += finalP * 100;
                cdfPrev = cdfCurr;
            }
            // Chuẩn hóa chống sai số dấu phẩy động
            for (let k = 0; k < 5; k++) out[k] = (out[k] / sum) * 100;
            return out;
        }

        /**
         * Roll 1 lần theo mảng trọng số (tổng = 100), trả về index 0..4.
         */
        static _rollOnce(weights, rng) {
            const r = (rng ? rng() : Math.random()) * 100;
            let acc = 0;
            for (let i = 0; i < weights.length; i++) {
                acc += weights[i];
                if (r <= acc) return i;
            }
            return weights.length - 1;
        }

        /**
         * Roll độ hiếm cho 1 thẻ có áp dụng Luck và tùy chọn minRank / forceRank.
         */
        static rollRarity(level, luck, opts) {
            const options = opts || {};
            const rng = options.rng || Math.random;

            if (options.forceRarityRank != null) {
                return Eclipse.RARITIES[Math.max(0, Math.min(4, options.forceRarityRank))];
            }

            const weights = CardRollSystem.getBaseRarityWeights(level);
            const capLuck = Eclipse.GAME_CONFIG.CAPS.luck;
            const luckFrac = Math.max(0, Math.min(capLuck, luck || 0)) / 100;

            let rank = CardRollSystem._rollOnce(weights, rng);
            // Cơ chế Luck: có Luck% cơ hội roll thêm 1 lần và giữ độ hiếm cao hơn
            if (luckFrac > 0 && rng() < luckFrac) {
                const secondRank = CardRollSystem._rollOnce(weights, rng);
                if (secondRank > rank) rank = secondRank;
            }

            // Nếu là phần thưởng Boss (từ Rare trở lên: rank >= 2)
            if (options.minRarityRank != null && rank < options.minRarityRank) {
                // Roll lại trong nhóm >= minRarityRank theo đúng tỷ trọng tương đối
                const subWeights = weights.slice(options.minRarityRank);
                const subSum = subWeights.reduce((a, b) => a + b, 0) || 1;
                const norm = subWeights.map((w) => (w / subSum) * 100);
                rank = options.minRarityRank + CardRollSystem._rollOnce(norm, rng);
            }

            return Eclipse.RARITIES[rank];
        }

        /**
         * Kiểm tra xem nhân vật đã hoàn thiện toàn bộ 5 Weapon Lv12 + 12 Buff Lv12 chưa.
         */
        isBuildMaxed(weaponSystem, buffSystem) {
            const cfg = Eclipse.GAME_CONFIG;
            const weapons = weaponSystem.getAll();
            const buffs = buffSystem.getAll();
            if (weapons.length < cfg.MAX_WEAPON_SLOTS) return false;
            if (buffs.length < cfg.MAX_BUFF_SLOTS) return false;
            for (let i = 0; i < weapons.length; i++) {
                if (weapons[i].level < cfg.MAX_ITEM_LEVEL) return false;
            }
            for (let i = 0; i < buffs.length; i++) {
                if (buffs[i].level < cfg.MAX_ITEM_LEVEL) return false;
            }
            return true;
        }

        /**
         * Xây dựng danh sách toàn bộ ứng viên nâng cấp hợp lệ hiện tại.
         */
        buildCandidatePool(player, weaponSystem, buffSystem) {
            const cfg = Eclipse.GAME_CONFIG;
            const pool = [];
            const unlocked=this.save?.data.hall[player.classId]?.unlocked||[];

            const ownedWeapons = weaponSystem.getAll();
            const weaponSlotsFull = ownedWeapons.length >= cfg.MAX_WEAPON_SLOTS;

            // 1. Ứng viên Weapon:
            // - Đang sở hữu và level < 12 -> hợp lệ (upgrade)
            // - Chưa sở hữu, chưa đầy 5 slot và không phải vũ khí độc quyền Class khác -> hợp lệ (new)
            for (let i = 0; i < Eclipse.WEAPONS.length; i++) {
                const w = Eclipse.WEAPONS[i];
                if(w.legacy && (w.exclusiveClass!==player.classId || !unlocked.includes(w.id)))continue;
                const curLv = weaponSystem.getLevel(w.id);
                if (curLv > 0) {
                    if (curLv < cfg.MAX_ITEM_LEVEL) {
                        pool.push({ kind: 'weapon', id: w.id, isNew: false, currentLevel: curLv, def: w });
                    }
                } else if (!weaponSlotsFull && (!w.exclusiveClass||w.legacy)) {
                    pool.push({ kind: 'weapon', id: w.id, isNew: true, currentLevel: 0, def: w });
                }
            }

            // 2. Ứng viên Buff:
            const ownedBuffs = buffSystem.getAll();
            const buffSlotsFull = ownedBuffs.length >= cfg.MAX_BUFF_SLOTS;
            const stats = player.stats || {};
            const caps = cfg.CAPS;

            for (let i = 0; i < Eclipse.BUFFS.length; i++) {
                const b = Eclipse.BUFFS[i];
                if(b.onlyClass && b.onlyClass!==player.classId)continue;
                if(b.legacy && !unlocked.includes(b.id))continue;
                const curLv = buffSystem.getLevel(b.id);
                // Loại bỏ Buff có chỉ số hard cap đã chạm trần (chỉ áp dụng khi chưa sở hữu hoặc đã đạt trần)
                if (b.capStat && stats[b.capStat] != null) {
                    const capVal = caps[b.capStat];
                    if (capVal != null && stats[b.capStat] >= capVal - 1e-6) {
                        continue;
                    }
                }
                if (curLv > 0) {
                    if (curLv < cfg.MAX_ITEM_LEVEL) {
                        pool.push({ kind: 'buff', id: b.id, isNew: false, currentLevel: curLv, def: b });
                    }
                } else if (!buffSlotsFull) {
                    pool.push({ kind: 'buff', id: b.id, isNew: true, currentLevel: 0, def: b });
                }
            }

            return pool;
        }

        /**
         * Tạo ra đúng 3 thẻ nâng cấp duy nhất (không trùng) để hiển thị cho người chơi.
         * @param {Object} ctx - { player, level, weaponSystem, buffSystem, synergySystem, minRarityRank, forceRarityRank, rng }
         */
        rollChoices(ctx) {
            const rng = ctx.rng || Math.random;
            const cfg = Eclipse.GAME_CONFIG;
            const player = ctx.player;
            const level = ctx.level || 1;
            const luck = player.stats ? player.stats.luck : 0;

            // Kiểm tra kích hoạt Ascension Endless Mode
            if (this.isBuildMaxed(ctx.weaponSystem, ctx.buffSystem)) {
                this.ascensionUnlocked = true;
                return this._rollAscensionChoices(level, luck, rng, ctx);
            }

            const pool = this.buildCandidatePool(player, ctx.weaponSystem, ctx.buffSystem);
            const chosen = [];
            const usedKeys = new Set();

            // Xáo trộn pool (Fisher-Yates)
            const shuffled = pool.slice();
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(rng() * (i + 1));
                const tmp = shuffled[i];
                shuffled[i] = shuffled[j];
                shuffled[j] = tmp;
            }

            // Pin only affects the first regular draft. It never bypasses the slot rules.
            const pin=this.save?.data.hall[player.classId]?.pin;
            if(pin&&!this.pinOffered && !ctx.minRarityRank){
                const j=shuffled.findIndex(c=>c.id===pin);
                if(j>=0){
                    [shuffled[0],shuffled[j]]=[shuffled[j],shuffled[0]];
                    this.pinOffered=true;
                }
            }else if(player.classId==='razor_dancer'&&rng()<.22){
                const j=shuffled.findIndex(c=>c.id==='elemental_brand');
                if(j>=0)[shuffled[0],shuffled[j]]=[shuffled[j],shuffled[0]];
            }

            // Ưu tiên chọn tối đa 3 thẻ từ pool hợp lệ (đảm bảo không trùng loại+id)
            for (let i = 0; i < shuffled.length && chosen.length < 3; i++) {
                const item = shuffled[i];
                const key = item.kind + ':' + item.id;
                if (usedKeys.has(key)) continue;
                usedKeys.add(key);

                const rarity = CardRollSystem.rollRarity(level, luck, {
                    minRarityRank: ctx.minRarityRank,
                    forceRarityRank: ctx.forceRarityRank,
                    rng
                });

                const rawTargetLv = item.currentLevel + rarity.levelGain;
                const finalLevel = Math.min(cfg.MAX_ITEM_LEVEL, rawTargetLv);
                const overflowLevels = Math.max(0, rawTargetLv - cfg.MAX_ITEM_LEVEL);

                // Kiểm tra gợi ý Synergy
                const synergyHints = ctx.synergySystem
                    ? ctx.synergySystem.getCardSynergyHints(item.kind, item.id, finalLevel, ctx.weaponSystem, ctx.buffSystem)
                    : [];

                chosen.push({
                    kind: item.kind,
                    id: item.id,
                    isNew: item.isNew,
                    name: item.def.name,
                    viName: item.def.viName || '',
                    icon: item.def.icon,
                    color: item.def.color,
                    rarity: rarity,
                    currentLevel: item.currentLevel,
                    nextLevel: finalLevel,
                    overflowLevels: overflowLevels,
                    def: item.def,
                    synergyHints: synergyHints,
                    description: this._buildCardDescription(item, finalLevel, rarity, overflowLevels)
                });
            }

            // Nếu gần max build mà pool còn ít hơn 3 ứng viên -> Bổ sung thẻ tiêu hao dự phòng
            if (chosen.length < 3) {
                const fallbacks = Eclipse.CONSUMABLE_CARDS.slice();
                for (let i = 0; i < fallbacks.length && chosen.length < 3; i++) {
                    const c = fallbacks[i];
                    const rarity = CardRollSystem.rollRarity(level, luck, {
                        minRarityRank: ctx.minRarityRank,
                        forceRarityRank: ctx.forceRarityRank,
                        rng
                    });
                    chosen.push({
                        kind: 'consumable',
                        id: c.id,
                        isNew: false,
                        name: c.name,
                        viName: 'Vật Phẩm Tức Thời',
                        icon: c.icon,
                        color: c.color,
                        rarity: rarity,
                        currentLevel: 0,
                        nextLevel: 0,
                        overflowLevels: 0,
                        def: c,
                        synergyHints: [],
                        description: c.desc
                    });
                }
            }

            return chosen;
        }

        _rollAscensionChoices(level, luck, rng, ctx) {
            const list = Eclipse.ASCENSION_CARDS.slice();
            for (let i = list.length - 1; i > 0; i--) {
                const j = Math.floor(rng() * (i + 1));
                const tmp = list[i];
                list[i] = list[j];
                list[j] = tmp;
            }
            const out = [];
            for (let i = 0; i < 3 && i < list.length; i++) {
                const asc = list[i];
                const rarity = CardRollSystem.rollRarity(level, luck, {
                    minRarityRank: ctx.minRarityRank != null ? ctx.minRarityRank : 2,
                    forceRarityRank: ctx.forceRarityRank,
                    rng
                });
                out.push({
                    kind: 'ascension',
                    id: asc.id,
                    isNew: false,
                    name: asc.name,
                    viName: 'ENDLESS ASCENSION',
                    icon: asc.icon,
                    color: asc.color,
                    rarity: rarity,
                    currentLevel: 0,
                    nextLevel: 0,
                    overflowLevels: 0,
                    def: asc,
                    synergyHints: [],
                    description: asc.desc
                });
            }
            return out;
        }

        _buildCardDescription(item, nextLevel, rarity, overflowLevels) {
            const lines = [];
            if (item.kind === 'weapon') {
                const w = item.def;
                if (item.isNew) {
                    lines.push(w.desc);
                } else {
                    const curDmg = Math.round(w.baseDamage + (item.currentLevel - 1) * w.dmgPerLv);
                    const nextDmg = Math.round(w.baseDamage + (nextLevel - 1) * w.dmgPerLv);
                    lines.push(`Sát thương cơ bản: ${curDmg} → ${nextDmg}`);
                    // Hiển thị mốc tiến hóa nếu bước qua Lv4, Lv8, hoặc Lv12
                    const milestones = [4, 8, 12];
                    for (let i = 0; i < milestones.length; i++) {
                        const m = milestones[i];
                        if (item.currentLevel < m && nextLevel >= m && w.milestones && w.milestones[m]) {
                            lines.push('★ ' + w.milestones[m]);
                        }
                    }
                    if (lines.length === 1) {
                        lines.push('Giảm hồi chiêu & tăng sức mạnh cơ chế vũ khí.');
                    }
                }
            } else if (item.kind === 'buff') {
                lines.push(item.def.descPerLv);
            }

            if (rarity.healPercent) {
                lines.push(`+ Hồi ${Math.round(rarity.healPercent * 100)}% Max HP (dư chuyển thành Shield).`);
            }
            if (rarity.bonusReroll) {
                lines.push(`+ Nhận thêm ${rarity.bonusReroll} lượt Reroll miễn phí!`);
            }
            if (overflowLevels > 0) {
                const pct = Math.round(overflowLevels * Eclipse.GAME_CONFIG.OVERFLOW_LEVEL_INC_DMG * 100);
                lines.push(`+ ${overflowLevels} cấp dư chuyển thành +${pct}% Increased Damage.`);
            }
            return lines.join('\n');
        }

        /**
         * Áp dụng thẻ đã chọn lên Player, WeaponSystem, BuffSystem.
         */
        applyCardChoice(card, player, weaponSystem, buffSystem, engine) {
            const cfg = Eclipse.GAME_CONFIG;

            if (card.kind === 'weapon') {
                weaponSystem.addOrUpgrade(card.id, card.nextLevel);
            } else if (card.kind === 'buff') {
                buffSystem.addOrUpgrade(card.id, card.nextLevel);
            } else if (card.kind === 'ascension' || card.kind === 'consumable') {
                if (card.def && typeof card.def.apply === 'function') {
                    card.def.apply(player, engine);
                }
            }

            // Chuyển đổi level dư sau Lv12 -> +2% Increased Damage mỗi cấp dư
            if (card.overflowLevels > 0) {
                player.permanentIncreasedDamage += card.overflowLevels * cfg.OVERFLOW_LEVEL_INC_DMG;
            }

            // Hiệu ứng độ hiếm UNCOMMON: hồi 10% Max HP, phần dư chuyển thành Shield
            if (card.rarity && card.rarity.healPercent) {
                const amount = player.stats.maxHp * card.rarity.healPercent;
                const overflow = player.healWithOverflow(amount);
                if (overflow > 0) {
                    player.addShield(overflow);
                }
            }

            // Hiệu ứng độ hiếm LEGENDARY: +1 Reroll miễn phí & ghi nhận thống kê
            if (card.rarity && card.rarity.id === 'legendary') {
                this.legendariesReceived += 1;
                if (card.rarity.bonusReroll) {
                    this.rerolls += card.rarity.bonusReroll;
                }
                if (engine && engine.onLegendaryCardPicked) {
                    engine.onLegendaryCardPicked(card);
                }
            }

            // Cập nhật lại toàn bộ chỉ số & kiểm tra Synergy mới
            player.recalculateStats();
            if (engine && engine.synergySystem) {
                engine.synergySystem.evaluate(weaponSystem, buffSystem, engine);
            }
        }
    }

    Eclipse.CardRollSystem = CardRollSystem;
})(typeof window !== 'undefined' ? window : global);
