/* ============================================================================
 * FightArena — Chạy trận đối kháng trong phòng online: vòng lặp, phím bấm, lượt đấu
 * ----------------------------------------------------------------------------
 * - Hai người đấu, những người còn lại xem trực tiếp. Phòng đông thì thắng ở lại, thua xuống cuối hàng.
 * - Chủ phòng chuyển tiếp gói phím và quyết định cặp đấu; trạng thái của chủ phòng là chuẩn nếu có máy lệch.
 * ========================================================================== */
(function (E) {
    'use strict';
    const Sim = E.FightSim, { K } = Sim, $ = (id) => document.getElementById(id);
    const KEYS = { KeyA: K.L, ArrowLeft: K.L, KeyD: K.R, ArrowRight: K.R, KeyW: K.U, ArrowUp: K.U, KeyS: K.D, ArrowDown: K.D, KeyJ: K.A, KeyU: K.S, KeyI: K.X, KeyK: K.J, Space: K.J, KeyL: K.H, ShiftLeft: K.H,
        Numpad1: K.A, Numpad4: K.S, Numpad5: K.X, Numpad2: K.J, Numpad3: K.H };
    const FRAME = 1000 / 60, LOST_MS = 12000, REST = 5;

    class FightArena {
        constructor(net) {
            this.net = net; this.g = net.g;
            this.queue = []; this.run = null; this.match = 0; this.streak = 0; this.open = false; this.pair = [];
        }
        get me() { return this.pair.indexOf(this.net.id); }

        // ==================== CHỦ PHÒNG: CẶP ĐẤU ====================

        /** Bắt đầu buổi đấu với mọi người đang trong phòng */
        begin() {
            this.queue = this.net.roster.map((p) => p.id); this.streak = 0;
            this._next();
        }
        _next() {
            const net = this.net, here = new Set(net.roster.map((p) => p.id));
            this.queue = this.queue.filter((id) => here.has(id));
            for (const id of here) if (!this.queue.includes(id)) this.queue.push(id);
            if (this.queue.length < 2) { this.stop(true); return; }
            const pair = this.queue.slice(0, 2), cls = pair.map((id) => net.roster.find((p) => p.id === id).cls);
            const m = { t: 'fight', n: (this.match + 1) % 250, pair, cls, seed: Math.floor(Math.random() * 1000), q: this.queue, k: this.streak };
            net._broadcast(JSON.stringify(m)); this.load(m);
        }
        /** Trận đã ngã ngũ: chỉ chủ phòng quyết định */
        _decide(win, left) {
            if (this.result) return;
            const [a, b] = this.pair, lose = win === 0 ? b : win === 1 ? a : null;
            if (lose == null) { this.queue = [...this.queue.slice(2), a, b]; this.streak = 0; }
            else { const w = win ? b : a; this.streak = w === this.champ ? this.streak + 1 : 1; this.champ = w; this.queue = [w, ...this.queue.filter((id) => id !== w && id !== lose), lose]; }
            // Phòng còn người chờ thì đấu tiếp; chỉ có hai người thì về phòng chờ để đổi nhân vật
            const go = this.queue.length > 2 ? 1 : 0;
            if (left) this.queue = this.queue.filter((id) => id !== lose);
            const m = { t: 'fend', win, q: this.queue, k: this.streak, left: left ? 1 : 0, go };
            this.net._broadcast(JSON.stringify(m)); this.finish(m);
        }

        // ==================== MỌI MÁY ====================

        load(m) {
            this.match = m.n; this.pair = m.pair; this.cls = m.cls; this.queue = m.q; this.streak = m.k; this.result = null; this.rest = 0; this.reported = 0;
            const S = m.S || Sim.create(m.cls[0], m.cls[1], m.seed);
            this.run = new E.FightNet.Rollback(S, this.me);
            if (m.S) this.run.reset(S, m.known, m.later);
            this.names = this.pair.map((id) => this._name(id));
            this.acc = 0; this.bits = 0; this.wait = 0;
            if (!this.open) this._show();
            this.view.reset();
            $('fight-result').classList.add('hidden'); $('fight-menu').classList.add('hidden');
            this._crowd();
        }
        _name(id) { return (this.net.roster.find((p) => p.id === id) || { name: '?' }).name; }

        finish(m) {
            if (!this.run) return;
            this.result = m; this.queue = m.q; this.streak = m.k; this.rest = REST;
            const box = $('fight-result'), w = m.win < 0 ? null : this.pair[m.win], more = !!m.go;
            $('fight-winner').textContent = w == null ? 'HÒA' : (w === this.net.id ? 'BẠN' : this._name(w).toUpperCase()) + ' THẮNG' + (m.left ? ' · đối thủ rời trận' : '');
            $('fight-streak').textContent = more && m.k > 1 ? 'Chuỗi ' + m.k + ' trận thắng liên tiếp' : '';
            $('fight-next').textContent = more ? 'Trận sau: ' + this._name(m.q[0]) + ' gặp ' + this._name(m.q[1]) : '';
            this._count();
            box.classList.remove('hidden');
            this._crowd();
        }

        _count() { $('fight-count').textContent = (this.result.go ? 'Bắt đầu sau ' : 'Về phòng chờ sau ') + Math.max(0, Math.ceil(this.rest)) + ' giây'; }

        /** Hết buổi đấu, mọi người về phòng chờ */
        stop(tell) {
            if (tell && this.net.isHost) this.net._broadcast('{"t":"fstop"}');
            if (this.open) this._hide();
            this.run = null; this.net.arena = null;
            if (!this.net.closed) { this.g.online.show(); }
        }
        /** Đóng ngay, không đổi màn hình (rời phòng, mất chủ phòng) */
        close() { if (this.open) this._hide(); this.run = null; this.net.arena = null; }

        /** Người vào phòng giữa buổi: xem trận đang đánh rồi xếp hàng */
        admit(link, id) {
            if (!this.queue.includes(id)) this.queue.push(id);
            const s = this.run && this.run.exportSure();
            if (s) link.send(JSON.stringify({ t: 'fight', n: this.match, pair: this.pair, cls: this.cls, q: this.queue, k: this.streak, ...s, S: s.S }));
            if (this.result) link.send(JSON.stringify(this.result));
            this._crowd();
        }
        left(id) {
            this.queue = this.queue.filter((q) => q !== id);
            if (this.net.isHost && this.run && !this.result && this.pair.includes(id)) this._decide(this.pair[0] === id ? 1 : 0, true);
            this._crowd();
        }

        // ==================== MẠNG ====================

        /** Gói phím dạng nhị phân; from = người gửi (chỉ chủ phòng biết chắc) */
        receive(raw, from) {
            if (!this.run || raw.byteLength < 8) return;
            const v = new DataView(raw), slot = v.getUint8(1);
            if (v.getUint8(0) !== this.match || slot > 1 || slot === this.me || (this.net.isHost && this.pair[slot] !== from)) return;
            if (!this.run.receive(slot, raw)) return;
            if (this.net.isHost) for (const [k, l] of this.net.links) if (k !== from) l.send(raw);
        }
        message(m, from) {
            const net = this.net;
            if (m.t === 'fh' && net.isHost) this._compare(m, from);
            else if (m.t === 'fs' && net.isClient && this.run && m.n === this.match) this.run.adopt(m);
            else if (m.t === 'fend' && net.isClient) this.finish(m);
            else if (m.t === 'fstop' && net.isClient) this.stop();
        }
        /** Máy lệch với chủ phòng thì gửi lại trạng thái chuẩn */
        _compare(m, from) {
            const h = this.run && m.n === this.match && this.run.hashes.get(m.f);
            if (h == null || h === m.h || this.result) return;
            const s = this.run.exportSure(), l = this.net.links.get(from);
            console.warn('Máy ' + from + ' lệch ở khung ' + m.f + ', gửi lại trạng thái');
            if (s && l) l.send(JSON.stringify({ t: 'fs', n: this.match, ...s }));
        }

        // ==================== VÒNG LẶP ====================

        tick(now, hidden) {
            const net = this.net, run = this.run;
            if (!this.open || !run) return;
            const dt = Math.min(250, now - this.at); this.at = now;
            this.alive = (this.alive || 0) + dt;
            if (this.alive > 3000) { this.alive = 0; if (net.isHost) { net._broadcast('{"t":"hb"}'); net._dropSilent(); } else { net.hostLink.send('{"t":"hb"}'); if (Date.now() - net.hostLink.seen > LOST_MS) { net.hostLink.close(); net._hostGone(); return; } } }
            if (this.run !== run) return;
            if (this.result) {
                const old = Math.ceil(this.rest); this.rest -= dt / 1000;
                if (old !== Math.ceil(this.rest)) this._count();
                if (this.rest <= 0 && net.isHost) { if (this.result.go) this._next(); else this.stop(true); return; }
            }
            const see = (e, f) => this.view.event(e, f, run.S);
            run.fix(see);
            this.acc = Math.min(this.acc + dt, 200);
            let n = 0;
            while (this.acc >= FRAME && n < 12) {
                this.acc -= FRAME; n++;
                if (!run.ready) { if (this.me >= 0) this.wait++; continue; }
                this.wait = 0;
                const raw = run.input(this.typing ? 0 : this.bits | this.tapped, this.match); this.tapped = 0;
                if (raw) { if (net.isHost) for (const l of net.links.values()) l.send(raw); else net.hostLink.send(raw); }
                run.advance(see);
            }
            // Người xem tụt lại thì đuổi kịp dần
            if (this.me < 0) for (let i = Math.min(run.known[0], run.known[1]) - run.S.f; i > 14 && run.ready; i -= 8) run.advance(see);
            if (net.isClient && run.checkAt > this.reported) { this.reported = run.checkAt; const h = run.hashes.get(run.checkAt); if (h != null) net.hostLink.send(JSON.stringify({ t: 'fh', n: this.match, f: run.checkAt, h })); }
            if (net.isHost && !this.result && run.S.ph === 'over' && run.S.pt > 130 && run.sure >= run.S.f - run.S.pt + 1) this._decide(run.S.win);
            if (!hidden) this.view.draw(run.S, dt / 1000, { names: this.names, me: this.me, wait: this.wait > 20 });
        }

        // ==================== MÀN HÌNH, PHÍM ====================

        _show() {
            this.open = true;
            this.g.ui._hideAllScreens(); $('screen-fight').classList.remove('hidden');
            this.g.state = 'MENU'; this.g.player = null; this.g.arena = this;
            this.view = this.view || new E.FightView($('fight-canvas'), this.g);
            this.g.audio.init();
            this.tapped = 0; this.at = performance.now();
            this.onKey = (e) => {
                const b = KEYS[e.code], down = e.type === 'keydown';
                if (e.code === 'Escape' && down && !e.repeat) { e.stopImmediatePropagation(); e.preventDefault(); this._menu(); return; }
                if (!b || e.metaKey || e.ctrlKey || e.altKey) return;
                e.preventDefault(); e.stopImmediatePropagation();
                if (down) { if (!e.repeat) this.tapped |= b; this.bits |= b; } else this.bits &= ~b;
            };
            this.onBlur = () => { this.bits = 0; };
            window.addEventListener('keydown', this.onKey, true); window.addEventListener('keyup', this.onKey, true); window.addEventListener('blur', this.onBlur);
            $('btn-fight-resume').onclick = () => this._menu();
            $('btn-fight-room').onclick = () => { if (this.net.isHost) this.stop(true); };
            $('btn-fight-leave').onclick = () => { this.g.online.leave(); this.g.ui.showMainMenu(); };
            const loop = (now) => { if (!this.open) return; if (!document.hidden) this._safeTick(now); this.raf = requestAnimationFrame(loop); };
            this.raf = requestAnimationFrame(loop);
            // Trình duyệt ngừng vẽ khi chuyển tab; đồng hồ nền giữ cho đối thủ không phải chờ
            const beat = () => { if (document.hidden && this.open) this._safeTick(performance.now(), true); };
            try { const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' })); this.worker = new Worker(url); this.worker.onmessage = beat; URL.revokeObjectURL(url); } catch (e) { this.timer = setInterval(beat, 50); }
        }
        _safeTick(now, hidden) { try { this.tick(now, hidden); } catch (err) { if (!this.warned) { this.warned = true; console.error('Lỗi trận đối kháng', err); } } }

        _hide() {
            this.open = false; this.g.arena = null;
            window.removeEventListener('keydown', this.onKey, true); window.removeEventListener('keyup', this.onKey, true); window.removeEventListener('blur', this.onBlur);
            cancelAnimationFrame(this.raf); clearInterval(this.timer); if (this.worker) { this.worker.terminate(); this.worker = null; }
            for (const id of ['screen-fight', 'fight-menu', 'fight-result']) $(id).classList.add('hidden');
        }
        _menu() {
            const box = $('fight-menu'), on = box.classList.toggle('hidden');
            this.bits = 0;
            $('btn-fight-room').classList.toggle('hidden', !this.net.isHost);
            if (!on) $('btn-fight-resume').focus();
        }
        /** Hàng chờ ở phòng từ 3 người trở lên */
        _crowd() {
            const box = $('fight-queue'), rest = this.queue.filter((id) => !this.pair.includes(id));
            box.classList.toggle('hidden', !rest.length);
            box.textContent = (this.me < 0 ? 'BẠN ĐANG XEM · ' : '') + 'Hàng chờ: ' + rest.map((id, i) => (i + 1) + '. ' + (id === this.net.id ? 'Bạn' : this._name(id))).join('   ');
        }
    }

    E.FightArena = FightArena;
})(window.Eclipse = window.Eclipse || {});
