/* Màn hình chơi online: tạo/vào phòng bằng mã, chọn nhân vật, danh sách đồng đội trong trận. */
(function (E) {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

    class OnlineUI {
        constructor(engine, ui) {
            this.g = engine;
            this.ui = ui;
            this.session = null;
            this.room = null;     // { close } của lớp kết nối
            this.attempt = 0;     // Bỏ qua kết quả của lần kết nối đã hủy
            this.classId = null;
            const on = (id, fn) => $(id).addEventListener('click', fn);
            this.want = 'coop';   // Chế độ sẽ đặt sẵn khi tự tạo phòng, theo nút bấm ở menu
            on('btn-open-online', () => { this.want = 'coop'; this.show(); });
            on('btn-open-duel', () => { this.want = 'fight'; this.show(); });
            on('btn-online-back', () => { this.leave(); this.ui.showMainMenu(); });
            on('btn-room-create', () => this.create());
            on('btn-room-join', () => this.join());
            on('btn-room-start', () => this.session && this.session.startMatch());
            on('btn-room-copy', () => this.copyCode());
            document.querySelectorAll('.room-mode button').forEach((b) => b.addEventListener('click', () => this.session && this.session.setMode(b.dataset.mode)));
            $('online-name').value = this.g.settings.onlineName || '';
            $('online-name').addEventListener('change', () => this.g.save.updateSetting('onlineName', $('online-name').value.trim()));
            $('online-code').addEventListener('input', () => { $('online-code').value = $('online-code').value.replace(/\D/g, '').slice(0, 6); });
            $('online-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.join(); });
            window.addEventListener('pagehide', () => this.leave());
        }

        // ---------- Điều hướng ----------

        show() {
            this.ui._hideAllScreens();
            this.g.state = 'MENU';
            this.g.player = null;
            if (!this.classId) this.classId = this.ui.selectedClassId;
            $('screen-online').classList.remove('hidden');
            this._renderClasses();
            this.changed();
        }

        /** Bảng xếp hạng sau trận đấu nhau; phòng vẫn mở để đấu tiếp */
        showResult(ranking) {
            this.show();
            const box = $('duel-result'), top = ranking[0], tie = ranking.filter((r) => r.k === top.k && r.d === top.d && r.o === top.o).length > 1;
            box.replaceChildren(el('h3', '', tie ? 'HÒA' : top.me ? 'BẠN THẮNG!' : top.name + ' THẮNG'));
            ranking.forEach((r, i) => {
                const row = el('div', 'duel-row' + (r.me ? ' me' : ''));
                row.style.setProperty('--pc', E.RemotePlayer.COLORS[r.id]);
                row.append(el('span', '', '#' + (i + 1)), el('b', '', r.name + (r.me ? ' (bạn)' : '')), el('span', '', r.note));
                box.append(row);
            });
            box.classList.remove('hidden');
            $('online-room').scrollIntoView?.();
        }

        /** Nút "Chơi lại" / "Đổi class" sau trận online đưa về phòng chờ thay vì mở trận một mình */
        intercept(classId) {
            if (!this.session) return false;
            if (classId && E.CLASS_MAP[classId]) { this.classId = classId; this.session.setClass(classId); }
            this.show();
            return true;
        }

        leave() {
            this.attempt++;
            const s = this.session, room = this.room;
            this.session = this.room = null;
            if (s) s.leave();
            // Chờ lời chào tạm biệt gửi xong rồi mới đóng kết nối
            if (room) setTimeout(() => room.close(), 300);
            this._matchChrome(false);
        }

        // ---------- Tạo / vào phòng ----------

        _name() {
            const name = $('online-name').value.trim().slice(0, 16);
            this.g.save.updateSetting('onlineName', name);
            return name;
        }

        _busy(text) {
            for (const id of ['btn-room-create', 'btn-room-join']) $(id).disabled = !!text;
            this.status(text || '');
        }

        status(text, bad) {
            const s = $('online-status');
            s.textContent = text;
            s.classList.toggle('bad', !!bad);
        }

        async create() {
            const mine = ++this.attempt, name = this._name();
            this._busy('Đang tạo phòng…');
            const early = [];
            let session = null;
            try {
                const room = await E.NetTransport.host((link) => { if (session) session.addLink(link); else early.push(link); });
                if (mine !== this.attempt) { room.close(); return; }
                this.room = room;
                session = this.session = new E.NetSession(this.g, this);
                session.openAsHost(name, this.classId, room.code);
                session.setMode(this.want);
                early.forEach((l) => session.addLink(l));
                this._busy('');
                this.changed();
            } catch (err) {
                if (mine !== this.attempt) return;
                this._busy('');
                this.status(E.NetTransport.errorText(err), true);
            }
        }

        async join() {
            const code = $('online-code').value.trim();
            if (code.length !== 6) { this.status('Mã phòng gồm 6 chữ số.', true); return; }
            const mine = ++this.attempt, name = this._name();
            this._busy('Đang vào phòng ' + code + '…');
            try {
                const room = await E.NetTransport.join(code);
                if (mine !== this.attempt) { room.close(); return; }
                this.room = room;
                this.session = new E.NetSession(this.g, this);
                this.session.code = code;
                this.session.openAsClient(room.link, name, this.classId);
                this._busy('');
                this.status('Đang chờ chủ phòng trả lời…');
            } catch (err) {
                if (mine !== this.attempt) return;
                this._busy('');
                this.status(E.NetTransport.errorText(err), true);
            }
        }

        async copyCode() {
            const code = this.session && this.session.code;
            if (!code) return;
            try {
                await navigator.clipboard.writeText(code);
                this.status('Đã chép mã phòng ' + code + '.');
            } catch (e) {
                this.status('Không chép được, hãy đọc mã ' + code + ' cho đồng đội.', true);
            }
        }

        // ---------- NetSession gọi về ----------

        joined() { this.status(''); this.changed(); }

        refused(why) { this.leave(); this.show(); this.status(why, true); }

        lostHost() {
            this.session = null;
            const room = this.room;
            this.room = null;
            if (room) room.close();
            this._matchChrome(false);
            if (this.g.state === 'MENU') { this.show(); this.status('Chủ phòng đã đóng phòng hoặc mất kết nối.', true); }
        }

        started() {
            this._matchChrome(true);
            $('duel-result').classList.add('hidden');
            document.body.classList.toggle('in-duel', !!this.session?.duel);
        }

        ended() { $('net-team').classList.add('hidden'); document.body.classList.remove('in-duel'); }

        /** Đổi chữ/nút cho hợp với trận online */
        _matchChrome(online) {
            $('net-team').classList.toggle('hidden', !online);
            $('btn-pause-retry').classList.toggle('hidden', online);
            $('btn-pause-menu').textContent = online ? 'Rời Trận Online' : 'Lưu & Về Màn Hình Chính';
            $('pause-title').textContent = online ? 'TRẬN ĐẤU VẪN TIẾP DIỄN' : 'TẠM DỪNG';
            $('btn-go-retry').textContent = online ? 'Về Phòng Chờ' : 'Chơi Lại (Roll Map Mới)';
        }

        changed() {
            $('fight-keys').classList.toggle('hidden', (this.session && this.session.roster.length ? this.session.mode : this.want) !== 'fight');
            const s = this.session, inRoom = !!s && s.roster.length > 0;
            $('online-title').textContent = (inRoom ? s.mode : this.want) === 'coop' ? 'HỢP TÁC ĐÁNH QUÁI · 2–6 NGƯỜI' : (inRoom ? s.mode : this.want) === 'fight' ? 'ĐỐI KHÁNG 1 CHỌI 1 · PHÒNG 2–12 NGƯỜI' : 'ĐẤU NHAU · NGƯỜI VỚI NGƯỜI · 2–12 NGƯỜI';
            $('online-entry').classList.toggle('hidden', inRoom);
            $('online-room').classList.toggle('hidden', !inRoom);
            $('btn-online-back').textContent = inRoom ? 'Rời Phòng' : 'Quay Lại';
            if (!inRoom) return;
            const me = s.roster.find((p) => p.id === s.id);
            if (me && me.cls !== this.classId) { this.classId = me.cls; this._markClass(); }
            $('room-code').textContent = s.code.replace(/(\d{3})(\d{3})/, '$1 $2');
            const box = $('room-players');
            box.replaceChildren();
            box.classList.toggle('many', s.capacity > 6);
            for (let i = 0; i < s.capacity; i++) {
                const p = s.roster[i], row = el('div', 'room-player' + (p ? '' : ' empty'));
                if (p) {
                    const c = E.CLASS_MAP[p.cls], img = el('img');
                    img.src = this.ui.sprites.getDataUrl('class_' + p.cls); img.alt = '';
                    row.style.setProperty('--pc', E.RemotePlayer.COLORS[p.id]);
                    const t = el('div');
                    t.append(el('b', '', p.name + (p.id === s.id ? ' (bạn)' : '')), el('span', '', c.name + (p.id === 0 ? ' · Chủ phòng' : '')));
                    row.append(img, t);
                } else row.append(el('span', '', 'Chỗ trống'));
                box.append(row);
            }
            const start = $('btn-room-start');
            start.classList.toggle('hidden', !s.isHost);
            const pvp = s.mode !== 'coop', alone = pvp && s.roster.length < 2;
            document.querySelectorAll('.room-mode button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.mode === s.mode)); b.disabled = !s.isHost || (b.dataset.mode === 'coop' && s.roster.length > E.NetSession.MAX_COOP); });
            start.disabled = alone;
            start.textContent = pvp ? (alone ? 'Chờ đối thủ vào (1/2)' : (s.mode === 'fight' ? 'Bắt Đầu Đối Kháng' : 'Bắt Đầu Đấu') + ' (' + s.roster.length + ' người)') : s.roster.length > 1 ? 'Bắt Đầu Trận (' + s.roster.length + ' người)' : 'Bắt Đầu Một Mình (đồng đội vào sau được)';
            $('room-hint').textContent = alone && s.isHost ? 'Phòng mới có mình bạn. Gửi mã này cho đối thủ; khi họ vào phòng thì nút Bắt Đầu Đấu mới sáng lên.' : s.isHost ? 'Gửi mã này cho đồng đội. Họ mở game, bấm Đối Kháng hoặc Hợp Tác Online rồi nhập mã.' : 'Chế độ do chủ phòng chọn. Đang chờ chủ phòng bắt đầu…';
        }

        _renderClasses() {
            const box = $('online-classes');
            box.replaceChildren();
            for (const c of E.CLASSES) {
                const b = el('button', 'online-class');
                b.type = 'button'; b.dataset.id = c.id; b.title = c.name + ' — ' + c.playstyle;
                b.style.setProperty('--cls-color', c.color);
                const img = el('img');
                img.src = this.ui.sprites.getDataUrl('class_' + c.id); img.alt = '';
                b.append(img, el('span', '', c.name));
                b.addEventListener('click', () => {
                    this.classId = c.id;
                    this._markClass();
                    if (this.session) this.session.setClass(c.id);
                });
                box.append(b);
            }
            this._markClass();
        }

        _markClass() {
            document.querySelectorAll('.online-class').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === this.classId)));
        }

        // ---------- Danh sách đồng đội trong trận ----------

        hud(net) {
            const box = $('net-team');
            if (net.duel) { this._duelHud(net, box); return; }
            box.classList.remove('many');
            const rows = [...net.remotes.values()];
            while (box.children.length > rows.length + 1) box.lastChild.remove();
            if (!box.children.length) box.append(el('div', 'net-head'));
            box.firstChild.textContent = 'PHÒNG ' + (net.code || '') + (net.isClient ? ' · ' + Math.round(net.ping) + ' ms' : ' · Chủ phòng');
            rows.forEach((r, i) => {
                let row = box.children[i + 1];
                if (!row) {
                    row = el('div', 'net-mate');
                    row.append(el('b'), el('span'), el('div', 'net-hp'));
                    row.lastChild.append(el('i'));
                    box.append(row);
                }
                row.style.setProperty('--pc', r.color);
                row.classList.toggle('down', r.dead);
                row.children[0].textContent = r.name;
                row.children[1].textContent = r.dead ? 'Gục · đến cứu' : 'Lv ' + r.level + (r.busy ? ' · đang chọn' : r.ultReady ? ' · Q' : '');
                row.querySelector('i').style.width = Math.max(0, Math.min(100, 100 * r.hp / r.stats.maxHp)) + '%';
            });
        }
    }

    /** Bảng điểm trong trận đấu: chỉ dựng lại khi điểm, máu hoặc đồng hồ đổi */
    OnlineUI.prototype._duelHud = function (net, box) {
        const d = net.duel, p = this.g.player;
        const rows = d.ranking().map((r) => { const o = r.me ? null : net.remotes.get(r.id);
            return { ...r, dead: o ? o.dead : p.dead, hp: Math.round(100 * (o ? o.hp / o.stats.maxHp : p.hp / p.stats.maxHp)) }; });
        const head = d.headline;
        const sig = head + JSON.stringify(rows);
        if (sig === this._duelSig) return;
        this._duelSig = sig;
        box.classList.toggle('many', rows.length > 6);
        box.replaceChildren(el('div', 'net-head', head));
        for (const r of rows) {
            const row = el('div', 'net-mate' + (r.dead ? ' down' : '')), hp = el('div', 'net-hp'), bar = el('i');
            row.style.setProperty('--pc', E.RemotePlayer.COLORS[r.id]);
            bar.style.width = Math.max(0, Math.min(100, r.hp)) + '%';
            hp.append(bar);
            row.append(el('b', '', r.name + (r.me ? ' (bạn)' : '')), el('span', '', d.last && r.dead ? 'Đã loại' : r.dead ? 'Đã gục · ' + r.k : r.k + ' hạ'), hp);
            box.append(row);
        }
    };

    E.OnlineUI = OnlineUI;
})(window.Eclipse = window.Eclipse || {});
