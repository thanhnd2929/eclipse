/**
 * ============================================================================
 * EnemyTierSystem — Hệ Thống 6 Enemy Tier & Sự Kiện Nhật Thực 04:55 -> 05:00
 * ============================================================================
 * - Chạy theo thời gian chiến đấu thực tế (KHÔNG tính Pause / Level Up / Support /
 *   Weapon Details / Map Roll / Settings).
 * - Đúng 04:55: Mặt trăng trên HUD bắt đầu khép lại + sóng năng lượng tối lan dần.
 * - Đúng 05:00: Tiếng chuông đồng vang lên, hiển thị "THE ECLIPSE HAS BEGUN",
 *   sinh đội hình đặc biệt (hai cánh Shield Bearer tách ra để lộ Sniper ngắm laser!)
 *   và đẩy mật độ quái tăng > 50%!
 * - Sau 18:00 (Tier VI): Mỗi 3 phút tạo 1 chu kỳ tiến hóa mới.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    const edicts = [
        ['vitality', 'Huyết thạch', 'Máu tối đa', 'hp', 18, '%', '#ff869c', 'Quái sống lâu hơn. Giữ nguyên tỉ lệ máu hiện tại.'],
        ['ruin', 'Cuồng nộ', 'Sát thương', 'power', 12, '%', '#ffad70', 'Cả đòn áp sát và kỹ năng sẽ gây thêm sát thương.'],
        ['chase', 'Truy sát', 'Tốc độ di chuyển', 'speed', 9, '%', '#79e2dc', 'Quái áp sát nhanh hơn, kể cả những con đã có trên sân.'],
        ['steel', 'Thiết giáp', 'Giáp', 'armour', 10, '', '#b5c6f7', 'Mọi kẻ địch nhận thêm giáp. Ưu tiên đòn xuyên giáp.'],
        ['horde', 'Bầy đàn', 'Nhịp sinh quái', 'spawn', 16, '%', '#e1a1ff', 'Đàn quái được bổ sung nhanh hơn khi còn chỗ trên sân.'],
        ['royal', 'Vương miện đen', 'Máu Elite và Boss', 'crown', 32, '%', '#ffd78d', 'Tăng sức chịu đòn cho Elite và Boss. Quái thường giữ nguyên.']
    ].map(([id,name,label,key,step,unit,color,desc])=>({id,name,label,key,step,unit,color,desc}));
    Eclipse.EDICTS = edicts;

    class EnemyTierSystem {
        constructor() {
            this.reset();
        }

        reset() {
            this.edictLog = [];
            this.draft = [];
            this.nextEdictLevel = 10;
            this._recount();
            this.setTime(0);
            this.currentTierIndex = 0;
            this.currentTier = Eclipse.GAME_CONFIG.ENEMY_TIERS[0];
            this.eclipseCountdownTriggered = false; // 04:55
            this.eclipseBegunTriggered = false;     // 05:00
            this.eclipseSurgeTimer = 0;             // 12 giây tăng mật độ bùng nổ sau 05:00
            this.endlessCycleCount = 0;
            this.nextEndlessCycleSec = 1080 + Eclipse.GAME_CONFIG.SPAWN.ENDLESS_CYCLE_SEC;
        }

        /** Trả về tiến độ che khuất mặt trăng trên HUD (0 = trăng tròn, 1 = nhật thực toàn phần từ 05:00) */
        getMoonEclipseProgress(survivalSec) {
            if (survivalSec < 295) return Math.min(0.12, (survivalSec / 295) * 0.12);
            if (survivalSec >= 300) return 1.0;
            return 0.12 + ((survivalSec - 295) / 5.0) * 0.88;
        }

        _recount() {
            this.bonus = {hp:0, power:0, speed:0, armour:0, spawn:0, crown:0};
            for (const {id} of this.edictLog) {
                const d = edicts.find(x => x.id === id);
                if (d) this.bonus[d.key] += d.step;
            }
        }

        setTime(sec) {
            this.elapsed = sec;
            this.pursuit = this.pursuitAt(sec);
        }

        pursuitAt(sec) {
            // Continuous acceleration, with the steeper stretch starting at 05:00.
            const m = sec / 60;
            return (1 + 0.052 * Math.min(5, m) + 0.32 * Math.log1p(Math.max(0, m - 5) / 3)) * (1 + this.bonus.speed/100);
        }

        // Roll exactly once, before showing the animation. Save and continue
        // keep the same winner. A v3.1 three-card draft is resolved only once.
        roll(){
            if(this.draft.length!==1 || !edicts.some(d=>d.id===this.draft[0])){
                const valid=this.draft.filter(id=>edicts.some(d=>d.id===id));
                const ids=valid.length?valid:edicts.map(d=>d.id);
                this.draft=[ids[Math.floor(Math.random()*ids.length)]];
            }
            return edicts.find(d=>d.id===this.draft[0]);
        }

        resolveRoll(enemies) {
            const id = this.draft[0];
            if (this.draft.length!==1 || !edicts.some(d=>d.id===id))return;
            this.edictLog.push({level:this.nextEdictLevel, id});
            this.nextEdictLevel += 10;
            this.draft = [];
            this._recount();
            this.setTime(this.elapsed);
            for (const e of enemies) if (!e.dead) EnemyTierSystem.applyBonuses(e, this.bonus);
            return edicts.find(d=>d.id === id);
        }

        static applyBonuses(enemy, bonus) {
            if (!bonus) return;
            // Always evaluate from the original spawn stats. Never heal on a new selection.
            const base = enemy._preEdict || (enemy._preEdict = {hp:enemy.maxHp, damage:enemy.damage, armour:enemy.armour});
            const ratio = enemy.hp / enemy.maxHp;
            const extra = bonus.hp + (enemy.isBoss || enemy.isElite ? bonus.crown : 0);
            enemy.maxHp = Math.round(base.hp * (1 + extra/100));
            enemy.hp = ratio * enemy.maxHp;
            enemy.damage = base.damage * (1 + bonus.power/100);
            enemy.armour = base.armour + bonus.armour;
        }

        getTierModifiers() {
            const t = this.currentTier;
            const cyc = this.endlessCycleCount;
            return {
                tier: t.tier,
                spawnRateMult: t.spawnRateMult * (1 + cyc * 0.18) * (1 + this.bonus.spawn/100),
                hpMult: t.hpMult * Math.pow(1.38, cyc),
                dmgMult: t.dmgMult * Math.pow(1.22, cyc),
                speedMult: (t.speedMult + cyc * 0.015) * this.pursuit,
                bonuses: this.bonus,
                armourBonus: t.armourBonus + cyc * 14,
                eliteMutCount: t.eliteMutCount,
                targetVisibleMin: t.targetVisibleMin + cyc * 25
            };
        }

        update(dt, survivalSec, engine) {
            this.setTime(survivalSec);
            if (this.eclipseSurgeTimer > 0) this.eclipseSurgeTimer = Math.max(0, this.eclipseSurgeTimer - dt);

            // 04:55 — Cảnh báo Nhật Thực chuẩn bị khép lại
            if (!this.eclipseCountdownTriggered && survivalSec >= 295) {
                this.eclipseCountdownTriggered = true;
                engine.audio.playTierUpgrade();
                engine.particles.spawnShockwave(engine.player.x, engine.player.y, 460, '#DC3657', 1.2, 6);
                engine.notify({
                    title: '04:55 — MẶT TRĂNG ĐANG KHÉP LẠI...',
                    desc: 'Chuẩn bị di chuyển! Nhật Thực sẽ giáng lâm sau 5 giây!',
                    priority: 'CRITICAL',
                    color: '#DC3657',
                    icon: '🌒',
                    duration: 4.8
                });
            }

            // Kiểm tra chuyển Tier I -> VI
            const tiers = Eclipse.GAME_CONFIG.ENEMY_TIERS;
            for (let i = tiers.length - 1; i >= 0; i--) {
                if (survivalSec >= tiers[i].startSec) {
                    if (i > this.currentTierIndex) {
                        this.currentTierIndex = i;
                        this.currentTier = tiers[i];
                        this._onTierChanged(tiers[i], engine);
                    }
                    break;
                }
            }

            // Sau 18:00 (Tier VI): mỗi 3 phút tạo chu kỳ tiến hóa mới
            if (this.currentTier.tier >= 6 && survivalSec >= this.nextEndlessCycleSec) {
                this.endlessCycleCount++;
                this.nextEndlessCycleSec += Eclipse.GAME_CONFIG.SPAWN.ENDLESS_CYCLE_SEC;
                engine.audio.playTierUpgrade();
                engine.mutationSystem.triggerNextMutation(engine);
                engine.notify({
                    title: `ENDLESS EVOLUTION CYCLE #${this.endlessCycleCount}`,
                    desc: 'Đêm tối đặc quánh hơn! Quái tiến hóa sức mạnh & tổ hợp Mutation mới!',
                    priority: 'CRITICAL',
                    color: '#E8BC66',
                    icon: '🌑'
                });
            }
        }

        _onTierChanged(tierObj, engine) {
            if (tierObj.tier === 3 && !this.eclipseBegunTriggered) {
                // ĐÚNG 05:00 — THE ECLIPSE HAS BEGUN!
                this.eclipseBegunTriggered = true;
                this.eclipseSurgeTimer = 14.0;
                engine.audio.playEclipseBell();
                engine.addScreenShake(10, 0.45);
                engine.particles.spawnShockwave(engine.player.x, engine.player.y, 620, '#DC3657', 0.9, 10);

                engine.notify({
                    title: 'THE ECLIPSE HAS BEGUN — TIER III',
                    desc: 'Hai cánh Khiên tách mở lộ Xạ Thủ ngắm laser! Đứng yên đồng nghĩa với cái chết!',
                    priority: 'CRITICAL',
                    color: '#DC3657',
                    icon: '🌑',
                    duration: 5.0
                });

                // Kích hoạt đợt đội hình biểu tượng: Shield Bearer tách cánh + Sniper ngắm tuyến sau + vòng vây!
                if (engine.spawnManager && engine.spawnManager.spawnEclipseAmbushFormation) {
                    engine.spawnManager.spawnEclipseAmbushFormation(engine);
                }
                // Bảo đảm có ít nhất 1 Mutation cho Elite ở Tier III
                if (engine.mutationSystem.active.length === 0) {
                    engine.mutationSystem.triggerNextMutation(engine);
                }
            } else {
                engine.audio.playTierUpgrade();
                engine.particles.spawnShockwave(engine.player.x, engine.player.y, 440, tierObj.color, 0.7, 7);
                engine.notify({
                    title: tierObj.name,
                    desc: tierObj.desc,
                    priority: 'CRITICAL',
                    color: tierObj.color,
                    icon: '⚔',
                    duration: 4.5
                });
            }
        }

        exportState() {
            return {
                edicts: this.edictLog.slice(), nextEdictLevel: this.nextEdictLevel, draft: this.draft.slice(), elapsed:this.elapsed,
                currentTierIndex: this.currentTierIndex,
                eclipseCountdownTriggered: this.eclipseCountdownTriggered,
                eclipseBegunTriggered: this.eclipseBegunTriggered,
                endlessCycleCount: this.endlessCycleCount,
                nextEndlessCycleSec: this.nextEndlessCycleSec
            };
        }

        importState(s, level = 1) {
            this.reset();
            this.nextEdictLevel = s?.nextEdictLevel || (Math.floor(level/10)+1)*10;
            if (!s) return;
            this.edictLog = s.edicts || [];
            this.draft = s.draft || [];
            this._recount();
            this.setTime(s.elapsed || 0);
            this.currentTierIndex = Math.min(Eclipse.GAME_CONFIG.ENEMY_TIERS.length - 1, s.currentTierIndex || 0);
            this.currentTier = Eclipse.GAME_CONFIG.ENEMY_TIERS[this.currentTierIndex];
            this.eclipseCountdownTriggered = !!s.eclipseCountdownTriggered;
            this.eclipseBegunTriggered = !!s.eclipseBegunTriggered;
            this.endlessCycleCount = s.endlessCycleCount || 0;
            this.nextEndlessCycleSec = s.nextEndlessCycleSec || (1080 + Eclipse.GAME_CONFIG.SPAWN.ENDLESS_CYCLE_SEC);
        }
    }

    Eclipse.EnemyTierSystem = EnemyTierSystem;
})(typeof window !== 'undefined' ? window : global);
