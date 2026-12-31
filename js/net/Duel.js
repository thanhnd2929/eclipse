/* ============================================================================
 * Duel — Chế độ đấu nhau (2–6 người) chạy trên phòng online có sẵn
 * ----------------------------------------------------------------------------
 * - Mỗi đối thủ là một "quái" bù nhìn trên máy này nên mọi vũ khí tự ngắm và đánh trúng như thường.
 * - Người đánh gửi sát thương thô; máy của người bị đánh tự quy đổi ra máu mất (xem hurt).
 * - Chủ phòng giữ bảng điểm và quyết định lúc hết trận.
 * ========================================================================== */
(function (E) {
    'use strict';
    const GOAL = 10, LIMIT = 360, RESPAWN = 4, SAFE = 2.5, PICK = 8;
    const RING_FROM = 45, RING_TO = 150, RING_MIN = 170; // Sinh tử: giây bắt đầu/kết thúc thu nhỏ, bán kính cuối
    const START_LEVEL = 4, LEVEL_EVERY = 18, MAX_LEVEL = 24;
    const HITS = 1 / 15, HP = 5000; // Mức máu bình thường, vì vài chiêu tính theo % máu tối đa
    /**
     * Sát thương thô mỗi giây lên MỘT mục tiêu ở cấp 4, 12, 24 (đo bằng mô phỏng, 3 bộ thẻ ngẫu nhiên mỗi class).
     * Sát thương gây ra được chia cho số này nên class yếu và mạnh khi đánh quái vẫn ngang nhau khi đấu.
     */
    const POWER = {
        blood_reaper: [225, 595, 600],
        tide_warden: [125, 560, 580],
        chronist: [185, 555, 585],
        ash_knight: [165, 890, 1135],
        frost_sentinel: [150, 500, 510],
        razor_dancer: [105, 610, 365],
        hex_gunner: [265, 675, 470],
        storm_weaver: [200, 835, 1565],
        necromancer: [290, 3835, 4520],
        thorn_seer: [515, 2120, 1890],
        raven_shinobi: [245, 825, 755],
        void_ranger: [195, 670, 500],
        starcaller: [270, 1210, 835],
        sun_lancer: [215, 550, 620],
        null_hunter: [240, 1075, 945],
        hon_heno: [385, 1185, 800]
    };
    // Chỉnh thêm theo kết quả đấu thử 4 người: trên 1 = giảm sức đánh, dưới 1 = tăng
    const TRIM = { hon_heno: 2.4, storm_weaver: 0.5, thorn_seer: 0.55, starcaller: 0.75, chronist: 0.75, tide_warden: 1.4, blood_reaper: 1.6, frost_sentinel: 1.2 };
    const { num, list } = E.RemotePlayer.clean;

    class Duel {
        constructor(net, m) {
            this.net = net; this.g = net.g;
            this.score = new Map();
            this.last = m.md === 'last';        // Sinh tử: một mạng, không hồi sinh, sân thu nhỏ
            this.late = this.last && num(m.time) > 3; // Vào giữa trận sinh tử thì chỉ được xem
            this.base = 560 + 60 * net.roster.length;
            this._read(m.sc);
            this.foes = new Map();
            this.press = new Map();   // Áp lực sát thương gần đây của từng đối thủ
            this.tHits = 0; this.tScore = 0; this.respawn = 0; this.pick = 0; this.freezeCd = 0; this.soul = 0;
            this.over = false;
        }

        static levelAt(t, last) { return Math.min(MAX_LEVEL, (last ? 6 : START_LEVEL) + Math.floor(Math.max(0, t) / (last ? 15 : LEVEL_EVERY))); }
        static ringAt(base, t) { return base + (RING_MIN - base) * Math.max(0, Math.min(1, (t - RING_FROM) / (RING_TO - RING_FROM))); }
        get radius() { return this.last ? Duel.ringAt(this.base, this.g.survivalTime) : 560 + 60 * this.net.roster.length; }
        get alive() { return this.net.roster.filter((p) => !this._row(p.id).o); }
        get left() { return Math.max(0, LIMIT - this.g.survivalTime); }

        /** Không có quái, Boss hay biến dị: tiết kiệm phần lớn phép tính của trận thường */
        install(patch) {
            const none = () => null, g = this.g;
            for (const k of ['update', 'spawnSpecificEnemy', 'spawnElite', 'spawnBoss', 'spawnEclipseRing', 'spawnEclipseAmbushFormation', 'onEnemyKilled']) patch(g.spawnManager, k, none);
            for (const k of ['update', 'triggerNextMutation']) patch(g.mutationSystem, k, none);
        }

        spot(id) {
            const a = id * Math.PI * 2 / E.NetSession.MAX_PLAYERS * (this.net.roster.length > 3 ? 1 : 3), r = (this.last ? this.base : this.radius) * 0.62;
            return { x: Math.cos(a) * r, y: Math.sin(a) * r };
        }

        begin() {
            this.g.player.invulnTimer = SAFE;
            if (this.late) {
                this.g.player.dead = true; this.g.player.hp = 0;
                this.g.notify({ title: 'BẠN ĐANG XEM', desc: 'Trận sinh tử đã bắt đầu. Bạn sẽ vào đánh ở trận sau.', priority: 'HIGH', color: '#ff8aa0', icon: '☠' });
            } else if (this.last) this.g.notify({ title: 'SINH TỬ', desc: 'Mỗi người một mạng. Sân sẽ thu nhỏ, ai sống sót cuối cùng thì thắng.', priority: 'HIGH', color: '#ff8aa0', icon: '☠' });
            else this.g.notify({ title: 'ĐẤU NHAU', desc: `Hạ ${GOAL} mạng trước để thắng, hoặc nhiều mạng nhất sau ${LIMIT / 60} phút.`, priority: 'HIGH', color: '#ff8aa0', icon: '⚔' });
        }

        // ==================== MỖI BƯỚC ====================

        /** Đang chọn thẻ thì miễn thương, nhưng quá giờ sẽ tự chọn thẻ đầu tiên */
        get choosing() { return this.g.state === 'LEVEL_UP' || this.g.state === 'SUPPORT_PICK'; }

        beginStep(dt) {
            const g = this.g, p = g.player;
            if (this.choosing) {
                if (!p.dead) p.invulnTimer = Math.max(p.invulnTimer, 0.6);
                if ((this.pick += dt) > PICK) { this.pick = 0; if (g.state === 'LEVEL_UP') g.selectCard(0); else g.selectSupportChoice(0); }
            } else this.pick = 0;
            for (const r of this.net.remotes.values()) this._sync(r);
            for (const [id, e] of this.foes) if (!this.net.remotes.has(id)) { e.dead = true; this.foes.delete(id); }

            const ex = g.expSystem, want = Duel.levelAt(g.survivalTime, this.last);
            while (ex.level < want) ex.addExp(ex.requiredExp - ex.exp + 0.01, 1, g.survivalTime);
            const every = this.last ? 15 : LEVEL_EVERY;
            ex.exp = ex.level >= MAX_LEVEL ? 0 : ex.requiredExp * (g.survivalTime % every) / every;
            if (!p.dead) {
                p.addUltimateCharge(2.5 * dt);
                if (p.classId === 'necromancer' && (this.soul += dt) > 2.5) { this.soul = 0; p.addSoul(1); }
            }
        }

        _sync(r) {
            if (this.foes.has(r.id)) return;
            const e = new E.Enemy('hollow', r.x, r.y, 0, false, null, false, null);
            Object.assign(e, { id: 900000 + r.id, mate: r, name: r.name, isElite: true, radius: 16, armour: 0, shield: 0, damage: 0, traits: new Set(), magicBarrierType: null,
                maxHp: HP, hp: HP, untargetable: true, _h0: HP, _lx: r.x, _ly: r.y, _raw: 0, _px: 0, _py: 0, _fz: 0, _sl: 0 });
            this.foes.set(r.id, e);
            this.g.enemies.push(e);
        }

        /** Gom sát thương, lực đẩy vừa gây lên bù nhìn */
        collect(e) {
            const ratio = Math.max(0.001, Math.min(1, e.mate.hp / e.mate.stats.maxHp));
            e._raw += Math.max(0, e._h0 - e.hp) + Math.max(0, -e.shield);
            e.hp = e._h0 = HP * ratio;
        }

        updateFoe(e, dt) {
            const g = this.g, r = e.mate;
            this.collect(e);
            e._px += e.x - e._lx; e._py += e.y - e._ly;
            e.untargetable = !r.seen || r.dead || r.invuln;
            if (r.dead) { e.statuses = null; e.lunarUntil = 0; }
            else if (!e.untargetable) { g.statusSystem.updateEnemy(e, dt, g); this.collect(e); }
            if (e.hitFlash > 0) e.hitFlash -= dt;
            if (e.stumbleTimer > 0) e.stumbleTimer -= dt;
            e.x = e._lx = r.x; e.y = e._ly = r.y; e.vx = r.vx; e.vy = r.vy;
            if (r.seen) {
                if (r.shownHp > r.hp + 0.5 && !r.dead) g.particles.spawnDamageNumber(r.x, r.y - 20, r.shownHp - r.hp, false, '#ffd35c');
                r.shownHp = r.hp;
            }
        }

        endStep(dt) {
            const g = this.g, p = g.player, net = this.net;
            this._limitHealing(p, dt);
            const d = Math.hypot(p.x, p.y), max = this.radius - p.radius;
            if (d > max) { p.x *= max / d; p.y *= max / d; }
            for (const [id, h] of this.press) { h.v *= Math.exp(-dt); if (h.v < 1e-4) this.press.delete(id); }
            if (this.freezeCd > 0) this.freezeCd -= dt;
            if (this.last) { if (p.dead) this._spectate(p, dt); else this._burn(p, dt); }
            else if (p.dead && (this.respawn -= dt) <= 0) this._revive();
            if ((this.tHits += dt) >= HITS) { this.tHits %= HITS; this._sendHits(); }
            if (net.isHost && !this.over) {
                if ((this.tScore += dt) >= 1) { this.tScore = 0; this._sendScore(); net._dropSilent(); }
                const top = Math.max(0, ...[...this.score.values()].map((s) => s.k));
                if (this.last ? this.alive.length < 2 : top >= GOAL || g.survivalTime >= LIMIT || net.roster.length < 2) this._end();
            }
        }

        /** Hút máu tính theo sát thương thô (rất lớn) nên phải chặn: tối đa 4% máu mỗi giây, dồn được 12% */
        _limitHealing(p, dt) {
            const max = p.stats.maxHp;
            this.healPool = Math.min(max * 0.12, (this.healPool ?? max * 0.12) + max * 0.04 * dt);
            const gain = p.hp - (this.lastHp ?? p.hp);
            if (gain > 0) { const ok = Math.min(gain, this.healPool); this.healPool -= ok; p.hp -= gain - ok; }
            this.lastHp = p.hp;
            // Khiên cũng vậy: tối đa 3% máu mỗi giây, dồn được 15%, để không ai lướt liên tục mà bất tử
            this.shieldPool = Math.min(max * 0.15, (this.shieldPool ?? max * 0.15) + max * 0.03 * dt);
            const extra = p.shield - (this.lastShield ?? 0);
            if (extra > 0) { const ok = Math.min(extra, this.shieldPool); this.shieldPool -= ok; p.shield -= extra - ok; }
            this.lastShield = p.shield = Math.min(p.shield, max * 0.35);
        }

        /** Bị loại: màn hình bám theo người còn sống gần nhất */
        _spectate(p, dt) {
            let best = null, near = 1e9;
            for (const r of this.net.remotes.values()) {
                const d = Math.hypot(r.x - p.x, r.y - p.y) - (r.id === this.watch ? 300 : 0);
                if (r.seen && !r.dead && d < near) { near = d; best = r; }
            }
            if (!best) return;
            this.watch = best.id;
            const k = 1 - Math.exp(-5 * dt);
            p.x += (best.x - p.x) * k; p.y += (best.y - p.y) * k;
        }

        /** Sân đã nhỏ nhất: mọi người mất máu nhanh dần để trận luôn có hồi kết */
        _burn(p, dt) {
            const over = this.g.survivalTime - RING_TO;
            if (over <= 0 || this.choosing || p.godMode) return;
            p.hp -= p.stats.maxHp * (0.02 + over * 0.002) * dt;
            this.lastHp = Math.min(this.lastHp ?? p.hp, p.hp);
            if (p.hp > 0) return;
            const by = [...this.press].sort((a, b) => b[1].v - a[1].v)[0]; // Người vừa đánh mạnh nhất được tính hạ
            this._die({ id: by ? by[0] : -1 });
        }

        // ==================== ĐÁNH NHAU ====================

        _sendHits() {
            const net = this.net;
            for (const [id, e] of this.foes) {
                const fr = e.statuses && e.statuses.freeze;
                const fz = fr && fr.time > e._fz + 0.03 ? 1 : 0, sl = fr && fr.slowTime > e._sl + 0.03 ? fr.slowFactor : 0;
                e._fz = fr ? fr.time : 0; e._sl = fr ? fr.slowTime : 0;
                const push = Math.hypot(e._px, e._py);
                if (e._raw < 0.01 && !fz && !sl && push < 1) continue;
                const m = { t: 'ph', i: net.id, to: id, d: e._raw, x: e._px, y: e._py, fz, sl };
                e._raw = e._px = e._py = 0;
                net.sendTo(id, m);
            }
        }

        /**
         * Quy đổi sát thương thô thành máu mất.
         * Đường cong lô-ga: đánh mạnh gấp đôi thì mất máu nhanh hơn, nhưng mỗi gói không quá 40% máu tối đa.
         * Nhờ vậy class nào cũng cần vài giây để hạ đối thủ, và né/lướt luôn có ý nghĩa.
         */
        hurt(m) {
            const g = this.g, p = g.player, from = this.net.remotes.get(m.i);
            if (!from || p.dead || p.godMode || p.invulnTimer > 0 || this.over) return;
            const x = Math.max(0, num(m.d)) / Duel.reference(from.classId, from.level);
            const h = this.press.get(from.id) || { v: 0 };
            let dmg = 40 * Math.log((1 + h.v + x) / (1 + h.v));
            h.v += x; this.press.set(from.id, h);
            if (this.last && this.alive.length > 2) dmg *= 0.7; // Một mạng mà bị nhiều người vây: cho thêm thời gian chạy
            const s = p.stats;
            dmg *= (1 - Math.min(0.5, s.evasion || 0)) * (1 - Math.min(0.5, s.damageReduction || 0)) * 100 / (100 + Math.max(0, s.armour || 0));
            dmg = Math.min(dmg, s.maxHp * 0.4);
            if (dmg > 0.01) {
                const abs = Math.min(p.shield, dmg);
                p.shield -= abs; p.hp -= dmg - abs; this.lastHp = Math.min(this.lastHp ?? p.hp, p.hp);
                this.lastShield = Math.min(this.lastShield ?? 0, p.shield);
                p.lastDamageSource = from.name;
                if (p.hitFlash <= 0) { p.hitFlash = 0.2; g.audio.playHurt(); }
            }
            if (p.dashTimer <= 0) {
                const push = Math.hypot(num(m.x), num(m.y));
                if (push > 1) { const k = Math.min(24, push * 0.35) / push; p.x += m.x * k; p.y += m.y * k; }
                if (num(m.sl) > 0) { p.slowTimer = Math.max(p.slowTimer, 0.8); p.slowFactor = Math.max(p.slowFactor, Math.min(0.3, m.sl)); }
                if (m.fz && this.freezeCd <= 0) { this.freezeCd = 3; p.slowTimer = 0.9; p.slowFactor = 0.45; }
            }
            if (p.hp <= 0) this._die(from);
        }

        static reference(cls, level) {
            const known = Object.hasOwn(POWER, cls), trim = known && TRIM[cls] || 1;
            const p = (known ? POWER[cls] : [200, 700, 800]).map((v) => v * trim), lv = Math.max(4, Math.min(24, level));
            return lv < 12 ? p[0] * Math.pow(p[1] / p[0], (lv - 4) / 8) : p[1] * Math.pow(p[2] / p[1], (lv - 12) / 12);
        }

        _die(by) {
            const g = this.g, p = g.player;
            p.hp = 0; p.shield = 0; p.dead = true; p.dashTimer = 0; p.bleedTimer = p.slowTimer = p.slowFactor = 0;
            g.mastery.chains.length = 0;
            this.press.clear();
            this.respawn = RESPAWN;
            g.particles.spawnShockwave(p.x, p.y, 130, '#ff5c77', 0.45, 7);
            g.addScreenShake(8, 0.3);
            if (this.net.isHost) this.kill(by.id, 0); else this.net.hostLink.send(JSON.stringify({ t: 'die', by: by.id }));
        }

        _revive() {
            const g = this.g, p = g.player, foes = [...this.net.remotes.values()].filter((r) => r.seen && !r.dead);
            let best = this.spot(this.net.id), far = -1;
            for (let i = 0; i < 6; i++) {
                const s = this.spot(i / (this.net.roster.length > 3 ? 1 : 3)), d = Math.min(1e6, ...foes.map((r) => Math.hypot(r.x - s.x, r.y - s.y)));
                if (d > far) { far = d; best = s; }
            }
            p.dead = false; p.hp = this.lastHp = p.stats.maxHp; p.invulnTimer = SAFE; p.vx = p.vy = 0;
            p.x = g.camX = best.x; p.y = g.camY = best.y;
            g.particles.spawnShockwave(p.x, p.y, 120, '#93ef7c', 0.4, 5);
        }

        // ==================== BẢNG ĐIỂM (chủ phòng giữ) ====================

        _row(id) { if (!this.score.has(id)) this.score.set(id, { k: 0, d: 0, o: 0 }); return this.score.get(id); }
        get table() { return this.net.roster.map((p) => { const s = this._row(p.id); return [p.id, s.k, s.d, s.o]; }); }
        /** o = thứ tự bị loại ở trận sinh tử; 0 là còn sống */
        _read(rows) { for (const s of list(rows, 6)) this.score.set(num(s[0]), { k: num(s[1]), d: num(s[2]), o: num(s[3]) }); }
        watchOnly(id) { if (this.last) this.score.set(id, { k: 0, d: 0, o: 0.5 }); }

        kill(by, who) {
            const here = (id) => this.net.roster.some((p) => p.id === id);
            if (this.over || by === who || !here(who) || !(this.last || here(by))) return;
            if (this.last) {
                if (this._row(who).o) return;
                this._row(who).o = 1 + Math.max(0, ...[...this.score.values()].map((s) => Math.floor(s.o)));
            }
            if (here(by)) this._row(by).k++;
            this._row(who).d++;
            this._sendScore([by, who]);
            this._announce(by, who);
        }

        _sendScore(ev) { this.net._broadcast({ t: 'sc', s: this.table, ev, time: this.g.survivalTime }); }

        receive(m) {
            const net = this.net, g = this.g;
            if (m.t === 'ph') this.hurt(m);
            else if (m.t === 'die' && net.isHost) this.kill(num(m.by, -1), m.i);
            else if (m.t === 'sc' && net.isClient) {
                this._read(m.s);
                const lag = num(m.time) - g.survivalTime;
                if (Math.abs(lag) > 0.4) g.survivalTime += lag;
                if (Array.isArray(m.ev)) this._announce(num(m.ev[0]), num(m.ev[1]));
            } else if (m.t === 'end' && net.isClient) {
                this._read(m.s);
                this.over = true;
            }
        }

        _announce(by, who) {
            const g = this.g, name = (id) => (this.net.roster.find((p) => p.id === id) || { name: '?' }).name;
            const mine = by === this.net.id, me = who === this.net.id;
            if (mine && !g.player.dead) {
                g.player.heal(g.player.stats.maxHp * 0.35);
                this.lastHp = g.player.hp;
                g.player.addUltimateCharge(25, true);
                g.audio.playLevelUp();
            }
            if (this.last) {
                const left = this.alive.length, who2 = name(who), lone = !this.net.roster.some((p) => p.id === by);
                g.notify({ title: me ? 'BẠN ĐÃ BỊ LOẠI' : mine ? 'BẠN ĐÃ LOẠI ' + who2 : lone ? who2 + ' kiệt sức' : name(by) + ' loại ' + who2,
                    desc: me ? 'Bạn đang xem những người còn lại.' : 'Còn ' + left + ' người.', priority: 'HIGH', color: mine ? '#93ef7c' : '#ff8aa0', icon: '☠' });
                return;
            }
            g.notify({ title: mine ? 'BẠN ĐÃ HẠ ' + name(who) : me ? 'BẠN BỊ ' + name(by) + ' HẠ' : name(by) + ' hạ ' + name(who),
                desc: mine ? 'Hồi 35% máu, +25% chiêu cuối.' : me ? 'Hồi sinh sau ' + RESPAWN + ' giây.' : '', priority: mine || me ? 'HIGH' : 'MEDIUM', color: mine ? '#93ef7c' : '#ff8aa0', icon: '⚔' });
        }

        _end() {
            this.over = true;
            this.net._broadcast({ t: 'end', s: this.table });
        }

        /** Đấu điểm: nhiều mạng hơn, rồi ít lần bị hạ hơn. Sinh tử: sống lâu hơn */
        ranking() {
            return this.table.map(([id, k, d, o]) => ({ id, k, d, o, me: id === this.net.id, ...this.net.roster.find((p) => p.id === id) }))
                .map((r) => ({ ...r, note: !this.last ? r.k + ' hạ · ' + r.d + ' bị hạ' : (r.o === 0.5 ? 'Chỉ xem' : r.o ? 'Bị loại' : 'Sống sót') + ' · ' + r.k + ' hạ' }))
                .sort((a, b) => (this.last ? (b.o || 99) - (a.o || 99) : 0) || b.k - a.k || a.d - b.d);
        }

        /** Dòng đầu bảng điểm trên màn hình */
        get headline() {
            const clock = (t) => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), t = this.g.survivalTime;
            if (!this.last) return clock(Math.ceil(this.left)) + ' · ' + GOAL + ' mạng thắng';
            return 'Còn ' + this.alive.length + ' người · ' + (t < RING_FROM ? 'thu nhỏ sau ' + Math.ceil(RING_FROM - t) + 's' : t < RING_TO ? 'sân đang thu nhỏ' : 'mất máu dần!');
        }

        // ==================== VẼ ====================

        draw(ctx) {
            ctx.save();
            ctx.strokeStyle = '#ff5c77'; ctx.lineWidth = 5; ctx.globalAlpha = 0.75;
            ctx.beginPath(); ctx.arc(0, 0, this.radius, 0, Math.PI * 2); ctx.stroke();
            ctx.lineWidth = 26; ctx.globalAlpha = 0.12;
            ctx.beginPath(); ctx.arc(0, 0, this.radius + 15, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }
    }

    Object.assign(Duel, { GOAL, LIMIT, POWER });
    E.Duel = Duel;
})(window.Eclipse = window.Eclipse || {});
