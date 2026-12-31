/* ============================================================================
 * NetSession — Phòng chơi online: hợp tác 2–6 máy, đấu nhau 2–12 máy
 * ----------------------------------------------------------------------------
 * - Mỗi máy tự mô phỏng nhân vật của mình (di chuyển, vũ khí, EXP, thẻ) nên không có độ trễ điều khiển.
 * - Máy chủ phòng quyết định quái, Boss, đợt sinh, thời gian và đạn địch.
 * - Máy khách hiển thị quái theo ảnh chụp ~12 lần/giây, gửi sát thương về máy chủ phòng.
 * - Đòn địch trúng ai thì máy người đó tự xử lý: thấy sao trúng vậy.
 * ========================================================================== */
(function (E) {
    'use strict';
    const VERSION = 'eclipse-3.7-net7';
    const MAX_PLAYERS = 12, MAX_COOP = 6; // Máu và số lượng quái chỉ được chỉnh cho tối đa 6 người
    const SNAP = 1 / 12, STATE = 1 / 12, HITS = 1 / 15, EVENTS = 1 / 30;
    const LOST_MS = 12000;
    // Đấu nhau: loại bản ghi trong gói gộp, số nhịp mới gửi một lần cho người ở xa, lề ngoài màn hình vẫn coi là nhìn thấy
    const REC = { state: 0, fx: 1, hit: 2 }, FAR_EVERY = 4, MARGIN = 350, DUEL_BACKLOG = 30000;
    const MODES = ['coop', 'fight', 'pvp', 'last'];
    const MAX_BACKLOG = 120000;
    const REVIVE_RANGE = 95, REVIVE_SEC = 3;
    const FX = ['spawnSlash', 'spawnShockwave', 'spawnBeam', 'spawnLightning', 'spawnSkyStrike', 'impact'];
    const BUSY = ['LEVEL_UP', 'SUPPORT_PICK', 'ENEMY_PICK', 'WEAPON_DETAILS', 'PAUSED'];
    const F = { frozen: 1, stumble: 2, hidden: 4, shield: 8, aim: 16, windup: 32, fuse: 64 };
    const clean = E.RemotePlayer.clean, { num, col, txt, list } = clean;
    const round = (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
    const json = (o) => JSON.stringify(o, round);
    const noop = () => null;
    const cls = (id) => (E.CLASS_MAP[id] ? id : E.CLASSES[0].id);

    class NetSession {
        constructor(engine, ui) {
            this.g = engine;
            this.ui = ui;
            this.role = null;
            this.mode = 'coop';   // 'coop' = cùng đánh quái, 'fight' = đối kháng nhìn ngang, 'pvp' = đấu điểm, 'last' = sinh tử
            this.arena = null;    // Buổi đấu đối kháng đang diễn ra (E.FightArena)
            this.duel = null;
            this.id = 0;
            this.roster = [];
            this.links = new Map();
            this.hostLink = null;
            this.playing = false;
            this.closed = false;
            this.remotes = new Map();
            this.inbox = [];
        }

        get isHost() { return this.role === 'host'; }
        get isClient() { return this.role === 'client'; }

        // ==================== PHÒNG CHỜ ====================

        openAsHost(name, classId, code) {
            this.role = 'host'; this.id = 0; this.code = code;
            this.roster = [{ id: 0, name: txt(name, 16) || 'Chủ phòng', cls: cls(classId) }];
        }

        addLink(link) {
            let id = null;
            const say = (o) => link.send(json(o));
            link.ondata = (raw) => {
                if (id != null) { this._fromClient(id, link, raw); return; }
                const m = this._parse(raw);
                if (!m || m.t !== 'hello') return;
                if (m.v !== VERSION) { say({ t: 'no', why: 'Hai máy đang dùng hai phiên bản game khác nhau. Hãy chép cùng một bản cho mọi người.' }); return; }
                for (let i = 1; i < this.capacity && id == null; i++) if (!this.links.has(i)) id = i;
                if (id == null || this.roster.length >= this.capacity) { id = null; say({ t: 'no', why: 'Phòng đã đủ ' + this.capacity + ' người.' }); return; }
                link.seen = Date.now(); link.ack = 0;
                this.links.set(id, link);
                this.roster.push({ id, name: txt(m.name, 16) || 'Người chơi ' + (id + 1), cls: cls(m.cls) });
                say({ t: 'welcome', id });
                this._sendRoom();
                if (this.playing) this._admitLate(id, link);
                else if (this.arena) this.arena.admit(link, id);
            };
            link.onclose = () => { if (id != null) this._dropClient(id); };
        }

        openAsClient(link, name, classId) {
            this.role = 'client';
            this.hostLink = link;
            link.seen = Date.now();
            link.ondata = (raw) => this._fromHost(raw);
            link.onclose = () => this._hostGone();
            link.send(json({ t: 'hello', v: VERSION, name, cls: classId }));
        }

        setClass(classId) {
            const me = this.roster.find((p) => p.id === this.id);
            if (!me || this.playing) return;
            me.cls = cls(classId);
            if (this.isHost) this._sendRoom(); else { this.hostLink.send(json({ t: 'cls', cls: me.cls })); this.ui.changed(); }
        }

        setMode(mode) {
            if (!this.isHost || this.playing || this.arena) return;
            mode = MODES.includes(mode) ? mode : 'coop';
            if (mode === 'coop' && this.roster.length > MAX_COOP) return;
            this.mode = mode;
            this._sendRoom();
        }
        get capacity() { return this.mode === 'coop' ? MAX_COOP : MAX_PLAYERS; }

        _sendRoom() {
            this._broadcast({ t: 'room', md: this.mode, p: this.roster, on: this.playing });
            this.ui.changed();
        }

        _parse(raw) {
            if (typeof raw !== 'string') return null;
            try { const m = JSON.parse(raw); return m && typeof m === 'object' ? m : null; } catch (e) { return null; }
        }

        _broadcast(msg, except) {
            const raw = typeof msg === 'string' ? msg : json(msg);
            for (const [id, link] of this.links) if (id !== except) link.send(raw);
        }

        _fromClient(id, link, raw) {
            if (this.links.get(id) !== link) return;
            link.seen = Date.now();
            if (typeof raw !== 'string') { if (this.arena) this.arena.receive(raw, id); else if (this.duel) this.inbox.push({ t: 'b', raw, i: id }); return; }
            const m = this._parse(raw);
            if (!m) return;
            if (m.t === 'bye') { this._dropClient(id); link.close(); }
            else if (m.t === 'fh') { if (this.arena) this.arena.message(m, id); }
            else if (m.t === 'cls') {
                const p = this.roster.find((q) => q.id === id);
                if (p && !this.playing) { p.cls = cls(m.cls); this._sendRoom(); }
            } else if (this.duel && (m.t === 'die')) {
                m.i = id;
                this.inbox.push(m);
            } else if (this.playing && !this.duel && ['p', 'fx', 'h'].includes(m.t)) {
                m.i = id;
                this.inbox.push(m);
                // Máy chủ phòng chuyển tiếp hình ảnh của người này cho những máy khách còn lại
                if (m.t !== 'h' && this.links.size > 1) {
                    const out = JSON.stringify(m);
                    for (const [k, l] of this.links) if (k !== id && l.backlog < MAX_BACKLOG) l.send(out);
                }
            }
        }

        _fromHost(raw) {
            if (this.closed) return;
            this.hostLink.seen = Date.now();
            if (typeof raw !== 'string') { if (this.arena) this.arena.receive(raw, 0); else if (this.playing) this.inbox.push({ t: this.duel ? 'b' : 'snap', raw }); return; }
            const m = this._parse(raw);
            if (!m) return;
            switch (m.t) {
                case 'welcome': this.id = num(m.id, 1); this.ui.joined(); break;
                case 'no': this.ui.refused(txt(m.why)); break;
                case 'room':
                    this.roster = list(m.p, MAX_PLAYERS).map((p) => ({ id: num(p.id), name: txt(p.name, 16), cls: cls(p.cls) }));
                    this.hostPlaying = !!m.on;
                    this.mode = MODES.includes(m.md) ? m.md : 'coop';
                    if (this.playing) this._syncRemotes();
                    if (this.arena) this.arena.left(-1); // Danh sách người đổi: vẽ lại hàng chờ
                    this.ui.changed();
                    break;
                case 'start': this._begin(m); break;
                case 'fight': if (!this.arena) this.arena = new E.FightArena(this); this.arena.load(m); break;
                case 'fs': case 'fend': case 'fstop': if (this.arena) this.arena.message(m); break;
                default: if (this.playing) this.inbox.push(m);
            }
        }

        _dropClient(id) {
            if (!this.links.has(id)) return;
            const who = this.roster.find((p) => p.id === id);
            this.links.delete(id);
            this.roster = this.roster.filter((p) => p.id !== id);
            if (this.playing) {
                // Người sau có thể dùng lại số này: mọi máy phải nhận lại từ đầu
                this.mirrors.delete(id);
                for (const l of this.links.values()) if (l.wire) l.wire.sent.delete(id);
                this._syncRemotes();
                if (who) this.g.notify({ title: who.name + ' đã rời trận', desc: '', priority: 'MEDIUM', color: '#ff8aa0', icon: '•' });
            }
            if (this.arena) this.arena.left(id);
            this._sendRoom();
        }

        _hostGone() {
            if (this.closed) return;
            this.closed = true;
            if (this.arena) this.arena.close();
            if (this.playing) {
                this.g.player.lastDamageSource = 'Mất kết nối với chủ phòng';
                this._finish();
            }
            this.ui.lostHost();
        }

        leave() {
            if (this.closed) return;
            this.closed = true;
            if (this.arena) this.arena.close();
            if (this.playing) this._teardown();
            for (const l of this.links.values()) l.close();
            this.links.clear();
            if (this.hostLink) { this.hostLink.send('{"t":"bye"}'); const l = this.hostLink; setTimeout(() => l.close(), 150); }
        }

        // ==================== BẮT ĐẦU / KẾT THÚC TRẬN ====================

        startMatch() {
            if (!this.isHost || this.playing || this.arena || (this.mode !== 'coop' && this.roster.length < 2)) return;
            if (this.mode === 'fight') { for (const l of this.links.values()) l.seen = Date.now(); this.arena = new E.FightArena(this); this.arena.begin(); return; }
            this.g.mapSystem.reset();
            this.g.mapSystem.rollNewMap();
            const map = this.g.mapSystem;
            const msg = { t: 'start', md: this.mode, map: map.mapId, seed: map.seed, time: 0, lv: 1, x: 0, y: 0, n: this.matchNo = ((this.matchNo || 0) + 1) % 200 };
            for (const [, link] of this.links) { link.ack = 0; link.seen = Date.now(); }
            this._broadcast(msg);
            this._begin(msg);
            this._sendRoom();
        }

        _admitLate(id, link) {
            const g = this.g, all = [g.expSystem.level, ...[...this.remotes.values()].map((r) => r.level)];
            const lv = Math.max(1, Math.floor(all.reduce((a, b) => a + b, 0) / all.length * 0.8));
            this._syncRemotes();
            this._flushEvents(); // Máy mới chỉ nhận quái qua danh sách đầy đủ dưới đây
            if (this.duel) {
                this.duel.watchOnly(id);
                this.duel.shareScore();
                this._openWire(link);
                link.send(json({ t: 'start', md: this.mode, map: g.mapSystem.mapId, seed: g.mapSystem.seed, time: g.survivalTime, sc: this.duel.table, n: this.matchNo }));
                return;
            }
            link.send(json({ t: 'start', map: g.mapSystem.mapId, seed: g.mapSystem.seed, time: g.survivalTime, lv, x: g.player.x, y: g.player.y }));
            link.send(json({ t: 'e', s: [...this.known.values()].filter((e) => !e.dead).map((e) => this._packEnemy(e)) }));
            this._sendWorld(link);
            g.notify({ title: this.roster.find((p) => p.id === id).name + ' đã vào trận', desc: '', priority: 'MEDIUM', color: '#93ef7c', icon: '•' });
        }

        _begin(m) {
            if (this.playing) return;
            const g = this.g, me = this.roster.find((p) => p.id === this.id);
            this.playing = true;
            this.duel = m.md === 'pvp' || m.md === 'last' ? new E.Duel(this, m) : null;
            this.inbox.length = 0;
            this.matchNo = num(m.n);
            this.clock = 0; this.lastOrbit = null; this.beat = 0;
            this.mirrors = new Map(); // Trạng thái mới nhất của từng người chơi khác (đấu nhau)
            this.fxOf = [];           // Hiệu ứng nhận từ máy khách, chờ chuyển tiếp ở nhịp sau
            if (this.duel) for (const l of this.isHost ? this.links.values() : [this.hostLink]) this._openWire(l);
            this.known = new Map();
            this.nextNid = 0;
            this.out = this._emptyEvents();
            this.fx = [];
            this.seq = 0; this.acked = 0; this.sentAt = []; this.ping = 0;
            this.snapSpan = SNAP; this.snapAge = 0;
            this.tSnap = 0; this.tState = Math.random() * STATE; this.tHits = 0; this.tEvents = 0; this.tWorld = 0; this.tHud = 0;
            this.reviveProgress = 0;
            this.hostPlayer = null;
            this.replaying = null; this.muteFx = false; this.forward = false;
            this.remotes.clear();
            this._syncRemotes();
            for (const r of this.remotes.values()) { r.x = num(m.x); r.y = num(m.y); }
            this._install();
            const at = this.duel ? this.duel.spot(this.roster.findIndex((p) => p.id === this.id)) : null;
            if (at) m = { ...m, lv: 1 };
            g.startOnlineRun(this, { classId: me ? me.cls : null, map: m.map, seed: num(m.seed, 1), time: num(m.time), level: Math.min(400, num(m.lv, 1)),
                x: at ? at.x : num(m.x) + (this.id ? Math.cos(this.id * 2.1) * 70 : 0), y: at ? at.y : num(m.y) + (this.id ? Math.sin(this.id * 2.1) * 70 : 0) });
            if (this.duel) this.duel.begin();
            this._startClock();
            this.ui.started();
        }

        _syncRemotes() {
            const alive = new Set();
            for (const p of this.roster) {
                if (p.id === this.id) continue;
                alive.add(p.id);
                if (!this.remotes.has(p.id)) this.remotes.set(p.id, new E.RemotePlayer({ ...p, x: this.g.player ? this.g.player.x : 0, y: this.g.player ? this.g.player.y : 0 }, this.g));
            }
            for (const id of this.remotes.keys()) if (!alive.has(id)) this.remotes.delete(id);
        }

        /** Thay các cổng ra/vào của engine trong lúc chơi online; gỡ sạch khi hết trận */
        _install() {
            const g = this.g, sm = g.spawnManager, net = this;
            this._patched = [];
            const patch = (obj, key, fn) => { const old = obj[key].bind(obj); this._patched.push([obj, key]); obj[key] = (...a) => fn(old, ...a); };
            for (const key of FX) patch(g.particles, key, (old, ...a) => {
                if (!net.muteFx && net.fx.length < 26) net.fx.push([FX.indexOf(key), ...a]);
                return old(...a);
            });
            if (this.duel) this.duel.install(patch);
            else if (this.isHost) {
                patch(g, 'spawnEnemyHazard', (old, h) => { if (!h.local) net.out.hz.push({ ...h }); return old(h); });
                patch(g, 'spawnEnemyProjectile', (old, ...a) => { net.out.pj.push(a); return old(...a); });
                patch(g, 'notify', (old, o) => { if (net.forward) net.out.n.push(o); return old(o); });
                patch(sm, 'getTargetEnemyCount', (old, e) => Math.min(sm.getPerformanceCap(e), Math.round(old(e) * (1 + 0.3 * (net.roster.length - 1)))));
                patch(sm, 'onEnemyKilled', (old, ...a) => net._forwarding(() => old(...a)));
                patch(sm, '_getOffscreenPosition', (old, ...a) => net._clearSpot(() => old(...a), a[0]));
            } else {
                patch(g, 'spawnEnemyHazard', (old, h) => (net.replaying ? null : old(h)));
                patch(g, 'spawnEnemyProjectile', (old, ...a) => (net.replaying ? null : old(...a)));
                for (const k of ['update', 'spawnSpecificEnemy', 'spawnElite', 'spawnBoss', 'spawnEclipseRing', 'spawnEclipseAmbushFormation', 'onEnemyKilled']) patch(sm, k, noop);
                for (const k of ['update', 'triggerNextMutation']) patch(g.mutationSystem, k, noop);
            }
        }

        _teardown() {
            this.playing = false;
            for (const [obj, key] of this._patched) delete obj[key];
            this._patched = [];
            if (this.worker) { this.worker.terminate(); this.worker = null; }
            clearInterval(this.fallbackClock);
            this.remotes.clear();
            this.inbox.length = 0;
            this.g.net = null;
            this.ui.ended();
        }

        /** Trình duyệt ngừng vẽ khi chuyển tab; đồng hồ nền giữ cho trận đấu chung không đứng lại */
        _startClock() {
            const beat = () => { if (document.hidden && this.playing) this.g._tick(performance.now(), true); };
            try {
                const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }));
                this.worker = new Worker(url);
                this.worker.onmessage = beat;
                URL.revokeObjectURL(url);
            } catch (e) {
                this.fallbackClock = setInterval(beat, 50);
            }
        }

        _finish() {
            if (!this.playing) return;
            const ranking = this.duel && this.duel.ranking();
            this._teardown();
            this.duel = null;
            if (ranking) this.g.finishDuel(ranking); else this.g.finishOnlineRun();
        }

        // ==================== MỖI KHUNG HÌNH ====================

        get simulating() { return this.g.state === 'PLAYING' || BUSY.includes(this.g.state); }
        /** Đang mở bảng chọn: nhân vật đứng yên và miễn thương, đồng đội vẫn đánh tiếp */
        get busy() { return this.g.state !== 'PLAYING' || this.g.ui.isCharacterSheetOpen(); }
        get canAct() { return !this.busy && !this.g.player.dead; }

        /** Xử lý mọi tin đã nhận trước khi mô phỏng khung mới */
        receive() {
            if (this.duel) { // Chỉ gỡ trận ở đầu khung, khi không có gì đang mô phỏng dở
                if (this.duel.over) { this._finish(); this._sendRoom(); return; }
                if (this.isClient && Date.now() - this.hostLink.seen > LOST_MS) { this.hostLink.close(); this._hostGone(); return; }
            }
            const box = this.inbox;
            this.inbox = [];
            for (const m of box) {
                if (!this.playing) return;
                switch (m.t) {
                    case 'p': { const r = this.remotes.get(m.i); if (r) r.apply(m); break; }
                    case 'fx': if (this.remotes.has(m.i)) this._playFx(m); break;
                    case 'h': if (this.isHost) this._applyHits(m); break;
                    case 'snap': if (this.isClient) this._applySnapshot(m.raw); break;
                    case 'e': if (this.isClient) this._applyEvents(m); break;
                    case 'w': if (this.isClient) this._applyWorld(m); break;
                    case 'over': if (this.isClient) this._finish(); break;
                    case 'b': this._receiveBundle(m); break;
                    case 'die': case 'sc': case 'end': if (this.duel) this.duel.receive(m); break;
                }
            }
        }

        beginStep(dt) {
            const p = this.g.player;
            this.clock += dt;
            if (this.duel) this.duel.beginStep(dt);
            else if (this.busy && !p.dead) p.invulnTimer = Math.max(p.invulnTimer, 0.3);
            for (const r of this.remotes.values()) r.step(dt);
            this.snapAge += dt;
        }

        endStep(dt) {
            const g = this.g;
            if (this.duel) this.duel.endStep(dt);
            else this._updateRevive(dt);
            if (this.duel) { /* điểm số và sát thương đã gửi ở trên */ }
            else if (this.isHost) {
                this._trackEnemies();
                if ((this.tEvents += dt) >= EVENTS) { this.tEvents = 0; this._flushEvents(); }
                if ((this.tSnap += dt) >= SNAP) { this.tSnap %= SNAP; this._sendSnapshot(); }
                if ((this.tWorld += dt) >= 1) { this.tWorld = 0; this._sendWorld(); this._dropSilent(); }
                if (g.player.dead && [...this.remotes.values()].every((r) => r.dead)) {
                    this._flushEvents();
                    this._broadcast({ t: 'over' });
                    this._finish();
                    this._sendRoom();
                    return;
                }
            } else {
                if ((this.tHits += dt) >= HITS) { this.tHits %= HITS; this._sendHits(); }
                if (Date.now() - this.hostLink.seen > LOST_MS) { this.hostLink.close(); this._hostGone(); return; }
            }
            const n = this.roster.length, every = this.duel ? (n > MAX_COOP ? 1 / 8 : 1 / 10) : STATE * (n > 3 ? 1.5 : 1);
            if ((this.tState += dt) >= every) { this.tState %= every; if (this.duel) this._sendBundles(); else this._sendState(); }
            if ((this.tHud += dt) >= 0.2) { this.tHud = 0; this.ui.hud(this); }
        }

        _dropSilent() {
            for (const [id, link] of [...this.links]) if (Date.now() - link.seen > LOST_MS) { this._dropClient(id); link.close(); }
        }

        _sendState() {
            const g = this.g;
            const msg = E.RemotePlayer.pack(g, this.roster.length > 3 ? 24 : 48, { i: this.id, bs: +this.busy, vw: g.viewWidth, vh: g.viewHeight, rv: this.reviveProgress,
                u: +(g.player.ultimateCharge >= E.GAME_CONFIG.ULTIMATE.MAX_CHARGE) });
            const out = [json(msg)];
            if (this.fx.length) { out.push(json({ t: 'fx', i: this.id, l: this.fx })); this.fx = []; }
            const links = this.isHost ? [...this.links.values()] : [this.hostLink];
            for (const l of links) if (l.backlog < MAX_BACKLOG) out.forEach((raw) => l.send(raw));
        }

        // ---------- Đấu nhau: mỗi nhịp một gói gộp cho mỗi máy, chỉ chứa phần thay đổi ----------

        _openWire(link) {
            const W = E.DuelWire;
            link.wire = { out: new W.Writer(this.matchNo), in: new W.Reader(this.matchNo), sent: new Map(), ver: new Map(), hits: [] };
        }

        /** Người r có đang nhìn thấy điểm (x, y) không */
        _sees(r, x, y) {
            return Math.abs(x - r.x) < (r.viewW || 1920) / 2 + MARGIN && Math.abs(y - r.y) < (r.viewH || 1080) / 2 + MARGIN;
        }

        _sendBundles() {
            const W = E.DuelWire, now = this.clock, p = this.g.player, beat = this.beat++;
            const views = new Map(), mine = () => views.get(this.id) || views.set(this.id, W.view(this)).get(this.id);
            const fx = this.fx.length ? [[this.id, this.fx.slice(-10)], ...this.fxOf] : this.fxOf;
            this.fx = []; this.fxOf = [];
            const hits = this.duel.takeHits();
            const record = (wire, id, view, near) => {
                if (!wire.sent.has(id)) wire.sent.set(id, new W.Tracker());
                return [REC.state, id, ...wire.sent.get(id).diff(now, view, near)];
            };
            if (this.isClient) {
                const link = this.hostLink, out = hits.map((h) => [REC.hit, ...h]);
                if (link.backlog > DUEL_BACKLOG) { link.wire.hits.push(...out); return; }
                // Không ai nhìn thấy mình thì không cần gửi chiêu thức
                const near = [...this.remotes.values()].some((r) => this._sees(r, p.x, p.y));
                if (near || beat % FAR_EVERY === 0) out.push(record(link.wire, this.id, mine(), near));
                if (near) for (const [id, l] of fx) out.push([REC.fx, id, l]);
                this._post(link, out);
                return;
            }
            for (const [to, ...h] of hits) { const l = this.links.get(to); if (l && l.wire) l.wire.hits.push([REC.hit, this.id, ...h]); }
            for (const [k, link] of this.links) {
                const r = this.remotes.get(k), wire = link.wire, out = [];
                if (!r || !wire || link.backlog > DUEL_BACKLOG) continue;
                const nearMe = this._sees(r, p.x, p.y);
                if (nearMe || beat % FAR_EVERY === 0) out.push(record(wire, this.id, mine(), nearMe));
                for (const [id, mirror] of this.mirrors) {
                    const q = this.remotes.get(id);
                    if (id === k || !q || wire.ver.get(id) === mirror.ver) continue;
                    const near = this._sees(r, q.bx, q.by);
                    if (!near && (beat + id) % FAR_EVERY) continue;
                    wire.ver.set(id, mirror.ver);
                    if (!views.has(id)) views.set(id, mirror.view(now));
                    out.push(record(wire, id, views.get(id), near));
                }
                for (const [id, l] of fx) {
                    const seen = id === k ? [] : l.filter((f) => this._sees(r, num(f[1]), num(f[2])));
                    if (seen.length) out.push([REC.fx, id, seen]);
                }
                this._post(link, out);
            }
        }

        _post(link, out) {
            const all = [...link.wire.hits, ...out];
            link.wire.hits = [];
            if (all.length) link.send(link.wire.out.encode(all));
        }

        _receiveBundle(m) {
            const link = this.isHost ? this.links.get(m.i) : this.hostLink;
            if (!link || !link.wire || !this.duel) return;
            let recs;
            try { recs = link.wire.in.decode(m.raw); } catch (err) { console.warn('Gói tin hỏng', err); return; }
            for (const rec of list(recs, 400)) {
                if (!Array.isArray(rec)) continue;
                const [type, who, ...rest] = rec;
                if (type === REC.hit) {
                    // Máy khách ghi người nhận, chủ phòng ghi người đánh
                    const [d, x, y, fz, sl] = rest, hit = { i: this.isHost ? m.i : who, d, x: num(x), y: num(y), fz, sl };
                    if (this.isClient || who === this.id) this.duel.hurt(hit);
                    else { const l = who !== m.i && this.links.get(who); if (l && l.wire && l.wire.hits.length < 200) l.wire.hits.push([REC.hit, m.i, ...rest.slice(0, 5).map((v) => num(v))]); }
                    continue;
                }
                const id = this.isHost ? m.i : who, r = this.remotes.get(id);
                if (type === REC.state) {
                    if (!this.mirrors.has(id)) this.mirrors.set(id, new E.DuelWire.Mirror());
                    const mirror = this.mirrors.get(id);
                    if (mirror.apply(this.clock, rest) && r) r.apply(mirror.packet(this.clock));
                } else if (type === REC.fx && r) {
                    const l = list(rest[0], 26).filter(Array.isArray);
                    this._playFx({ l });
                    if (this.isHost && this.links.size > 1) this.fxOf.push([id, l]);
                }
            }
        }

        _playFx(m) {
            const g = this.g, proto = E.ParticleSystem.prototype;
            this.muteFx = true;
            for (const f of list(m.l, 26)) {
                const key = FX[f && f[0]];
                if (!key) continue;
                const a = f.slice(1).map((v) => (typeof v === 'string' ? (v[0] === '#' ? col(v) : txt(v, 20)) : v == null ? undefined : num(v)));
                if (Math.hypot(num(a[0]) - g.camX, num(a[1]) - g.camY) > 1700) continue;
                proto[key].apply(g.particles, a);
            }
            this.muteFx = false;
        }

        // ==================== GỤC NGÃ & CỨU ĐỒNG ĐỘI ====================

        downed() {
            if (this.duel) return;
            this.reviveProgress = 0;
            this.g.notify({ title: 'BẠN ĐÃ GỤC NGÃ', desc: 'Đồng đội đứng cạnh 3 giây để cứu bạn dậy.', priority: 'CRITICAL', color: '#ff5c77', icon: '✚' });
        }

        _updateRevive(dt) {
            const g = this.g, p = g.player;
            if (!p.dead) { this.reviveProgress = 0; return; }
            const near = [...this.remotes.values()].some((r) => r.seen && !r.dead && Math.hypot(r.x - p.x, r.y - p.y) < REVIVE_RANGE);
            this.reviveProgress = Math.max(0, this.reviveProgress + (near ? dt / REVIVE_SEC : -dt / 6));
            if (this.reviveProgress < 1) return;
            this.reviveProgress = 0;
            p.dead = false;
            p.hp = p.stats.maxHp * 0.5;
            p.invulnTimer = 2.5;
            p.bleedTimer = 0; p.slowTimer = 0; p.slowFactor = 0;
            g.audio.playLevelUp();
            g.particles.spawnShockwave(p.x, p.y, 230, '#93ef7c', 0.5, 8);
            g.notify({ title: 'ĐỒNG ĐỘI ĐÃ CỨU BẠN!', desc: 'Hồi 50% máu.', priority: 'HIGH', color: '#93ef7c', icon: '✚' });
        }

        // ==================== QUÁI ====================

        /** Người chơi còn sống gần nhất; ưu tiên người không mở bảng chọn */
        _nearest(x, y) {
            const p = this.g.player;
            let best = null, bd = Infinity;
            const look = (q, busy) => {
                if (q.dead) return;
                const d = Math.hypot(q.x - x, q.y - y) + (busy ? 1e6 : 0);
                if (d < bd) { bd = d; best = q; }
            };
            look(p, this.busy);
            for (const r of this.remotes.values()) if (r.seen || this.isHost) look(r, r.busy);
            return best || p;
        }

        updateEnemy(e, dt) {
            if (this.duel) { if (e.mate) this.duel.updateFoe(e, dt); return; }
            if (this.isClient) { this._updatePuppet(e, dt); return; }
            const g = this.g, p = g.player, t = this._nearest(e.x, e.y);
            if (!e.isBoss && !e.isElite && Math.hypot(e.x - t.x, e.y - t.y) > 1550) {
                const pos = g.spawnManager._getOffscreenPosition(t, g.viewWidth, g.viewHeight);
                e.x = pos.x; e.y = pos.y;
            }
            const beam = e.beamState;
            this.forward = true;
            e.update(dt, t, g);
            this.forward = false;
            if (e.beamState && e.beamState !== beam) { this._register(e); this.out.b.push([e._nid, { ...e.beamState }]); }
            if (t === p) return;
            // Quái đang đuổi đồng đội vẫn gây sát thương nếu đi trúng chủ phòng
            if (e.detonated) {
                if (Math.hypot(p.x - e.x, p.y - e.y) <= (e.def.explodeRadius || 76) + p.radius) p.takeDamage(e.damage * 1.4, false, 'Bóng Ma Tự Bạo (Exploder)', e, g);
            } else {
                this._contact(e, p);
                if (e.beamState && !(e.beamState.telegraphTimer > 0)) e._beamHits(p, g);
            }
        }

        _contact(e, p) {
            if (p.dead || e.dead || e._dying || e.entranceTimer > 0 || e.stumbleTimer > 0) return;
            if (!e.isBoss && e.statuses && e.statuses.freeze.time > 0) return;
            const r = e.radius + p.radius, dx = p.x - e.x, dy = p.y - e.y;
            if (dx * dx + dy * dy > r * r) return;
            const g = this.g;
            if (e.isBoss) { p.takeDamage(e.damage * 1.1, true, `${e.name} (${e.subtitle})`, e, g); return; }
            const dmg = e.getEffectiveContactDamage();
            if (p.takeDamage(dmg, true, e.isElite ? 'Elite ' + e.name : e.viName, e, g) && e.traits.has('corrupted_blood')) {
                p.bleedTimer = 3; p.bleedDps = Math.max(p.bleedDps, dmg * 0.35);
            }
        }

        updateWorld(dt) {
            if (this.isClient || this.duel) return;
            const g = this.g;
            this._withAnchor(() => {
                this._forwarding(() => g.spawnManager.update(dt, g));
                g.mutationSystem.update(dt, g);
            });
        }

        _forwarding(fn) {
            const was = this.forward;
            this.forward = true;
            try { return fn(); } finally { this.forward = was; }
        }

        /** Sinh quái quanh một người chơi còn sống bất kỳ thay vì luôn quanh chủ phòng */
        _withAnchor(fn) {
            const g = this.g, me = g.player, vw = g.viewWidth, vh = g.viewHeight;
            this.hostPlayer = me;
            const all = [me, ...this.remotes.values()].filter((q) => !q.dead && (q === me || q.seen));
            g.player = all[Math.floor(Math.random() * all.length)] || me;
            for (const r of this.remotes.values()) {
                g.viewWidth = Math.max(g.viewWidth, Math.min(3840, r.viewW));
                g.viewHeight = Math.max(g.viewHeight, Math.min(2160, r.viewH));
            }
            try { fn(); } finally { g.player = me; g.viewWidth = vw; g.viewHeight = vh; }
        }

        /** Tránh sinh quái ngay cạnh một đồng đội đang đứng ở rìa màn hình người khác */
        _clearSpot(roll, anchor) {
            const all = [this.hostPlayer || this.g.player, ...this.remotes.values()].filter((q) => q && q !== anchor && !q.dead);
            let pos = roll();
            for (let i = 0; i < 7 && all.some((q) => Math.hypot(q.x - pos.x, q.y - pos.y) < 420); i++) pos = roll();
            return pos;
        }

        // ---------- Phía máy chủ phòng ----------

        _emptyEvents() { return { s: [], k: [], g: [], pj: [], hz: [], b: [], n: [] }; }

        _register(e) {
            if (e._nid) return;
            do this.nextNid = this.nextNid % 65000 + 1; while (this.known.has(this.nextNid));
            e._nid = this.nextNid;
            this.known.set(e._nid, e);
            const k = 1 + 0.6 * (this.roster.length - 1);
            e.maxHp = Math.round(e.maxHp * k); e.hp *= k;
            if (e._preEdict) e._preEdict.hp *= k;
            this.out.s.push(e);
        }

        _trackEnemies() {
            for (const e of this.g.enemies) if (!e._nid && !e.dead) this._register(e);
            for (const [nid, e] of this.known) {
                if (!e.dead) continue;
                if (!e._killSent) this.out.g.push([nid, +!!e.detonated]);
                this.known.delete(nid);
            }
        }

        /** Gọi khi một quái chết thật; mọi máy đều nhận thưởng EXP từ quái này */
        onKill(e) {
            if (!this.isHost) return;
            this._register(e);
            e._killSent = true;
            this.out.k.push([e._nid, this.killer || 0]);
        }

        _packEnemy(e) {
            if (e.isBoss) { const s = e.exportState(); delete s.statuses; return { i: e._nid, b: 1, s }; }
            return { i: e._nid, k: e.typeId, x: e.x, y: e.y, e: +e.isElite, c: +e.isSplitChild, h: e.hp, m: e.maxHp, sh: e.shield, d: e.damage,
                v: e.baseRunSpeed, a: e.armour, p: e.expValue, r: e.radius, t: [...e.traits], mb: e.magicBarrierType, pe: e._preEdict };
        }

        _flushEvents() {
            const o = this.out;
            if (!Object.values(o).some((l) => l.length)) return;
            this.out = this._emptyEvents();
            // Quái vừa sinh đã chết vẫn phải gửi để máy khách nhận thưởng đúng
            o.s = o.s.map((e) => { const s = this._packEnemy(e); if (s.b) s.s.hp = Math.max(1, s.s.hp); return s; });
            o.t = 'e';
            for (const k of Object.keys(o)) if (o[k].length === 0) delete o[k];
            this._broadcast(o);
        }

        _sendSnapshot() {
            if (!this.links.size) return;
            const all = [...this.known.values()];
            const buf = new ArrayBuffer(12 + all.length * 48), v = new DataView(buf);
            let o = 12;
            const f = (x) => { v.setFloat32(o, x); o += 4; };
            for (const e of all) {
                const st = e.statuses;
                const flags = (st && st.freeze.time > 0 ? F.frozen : 0) | (e.stumbleTimer > 0 ? F.stumble : 0) | (e.untargetable ? F.hidden : 0) |
                    (e.shield > 0 ? F.shield : 0) | (e.sniperAimTimer > 0 ? F.aim : 0) | (e.chargeWindupTimer > 0 ? F.windup : 0) | (e.explodeFuse > 0 ? F.fuse : 0);
                v.setUint16(o, e._nid); v.setUint8(o + 2, flags); o += 3;
                f(e.x); f(e.y); f(e.hp);
                if (flags & F.shield) f(e.shield);
                if (flags & F.aim) { f(e.sniperAimTimer); f(e.sniperTargetX); f(e.sniperTargetY); }
                if (flags & F.windup) { f(e.chargeWindupTimer); f(e.lungeDirX); f(e.lungeDirY); }
                if (flags & F.fuse) f(e.explodeFuse);
            }
            v.setFloat32(4, this.g.survivalTime);
            v.setUint32(8, all.length);
            for (const link of this.links.values()) {
                if (link.backlog > MAX_BACKLOG) continue; // Mạng nghẽn: bỏ ảnh này, ảnh sau mới hơn
                v.setUint32(0, link.ack);
                link.send(buf.slice(0, o));
            }
        }

        _applyHits(m) {
            const g = this.g, link = this.links.get(m.i);
            if (!link) return;
            link.ack = Math.max(link.ack, num(m.q));
            for (const h of list(m.d, 1000)) {
                const e = this.known.get(h[0]);
                if (!e || e.dead) continue;
                let dmg = Math.max(0, num(h[1]));
                if (!e.isBoss) {
                    e.x += Math.max(-150, Math.min(150, num(h[2])));
                    e.y += Math.max(-150, Math.min(150, num(h[3])));
                    if (num(h[7]) > 0) { if (h[7] >= 0.7) e.interruptCast(); e.stumbleTimer = Math.max(e.stumbleTimer, Math.min(4, h[7])); }
                }
                if (num(h[4]) > 0 || num(h[5]) > 0) {
                    const fr = (e.statuses || (e.statuses = g.statusSystem.createEmptyStatuses())).freeze;
                    if (!e.isBoss) fr.time = Math.max(fr.time, Math.min(12, num(h[4])));
                    fr.slowTime = Math.max(fr.slowTime, Math.min(12, num(h[5])));
                    fr.slowFactor = Math.max(fr.slowFactor, Math.min(0.6, num(h[6])));
                }
                if (dmg <= 0) continue;
                e.hitFlash = 0.1;
                if (e.shield > 0) { const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; }
                e.hp -= dmg;
                if (e.hp <= 0) {
                    this.killer = m.i;
                    try { g._handleEnemyDeath(e, null, null, false); } finally { this.killer = 0; }
                }
            }
        }

        _sendWorld(link) {
            const g = this.g, mu = g.mutationSystem.exportState();
            mu.order = [];
            const msg = { t: 'w', mu, ed: g.tierSystem.edictLog, bt: g.spawnManager.bossTimer, bs: g.spawnManager.bossShortenAccum };
            if (link) link.send(json(msg)); else this._broadcast(msg);
        }

        // ---------- Phía máy khách ----------

        _applyEvents(m) {
            const g = this.g;
            for (const s of list(m.s, 3000)) this._addPuppet(s);
            for (const a of list(m.pj, 400)) g.spawnEnemyProjectile(num(a[0]), num(a[1]), num(a[2]), num(a[3]), num(a[4]), col(a[5]), Math.max(1, num(a[6], 6)), txt(a[7]));
            for (const h of list(m.hz, 100)) if (h && h.radius > 0) g.spawnEnemyHazard({ ...h, color: col(h.color), sourceName: txt(h.sourceName) });
            for (const b of list(m.b, 50)) { const e = this.known.get(b[0]); if (e && b[1]) e.beamState = b[1]; }
            for (const [nid, by] of list(m.k, 2000)) {
                const e = this.known.get(nid);
                this.known.delete(nid);
                if (!e || e.dead) continue;
                const mine = by === this.id;
                e._dying = false; e.hasResurrected = true;
                if (e.hp > 0) e.hp = 0;
                this.replaying = e;
                try { g._handleEnemyDeath(e, null, mine ? e._killWeapon : null, mine && e._killExec); } finally { this.replaying = null; }
            }
            for (const [nid, boom] of list(m.g, 2000)) {
                const e = this.known.get(nid);
                this.known.delete(nid);
                if (!e) continue;
                if (boom) { e._dying = false; e._detonateExploder(g.player, g); }
                e.dead = true;
            }
            for (const n of list(m.n, 12)) g.notify({ title: txt(n.title), desc: txt(n.desc, 240), priority: txt(n.priority, 10), color: col(n.color), icon: txt(n.icon, 4), duration: num(n.duration, undefined) });
        }

        _addPuppet(s) {
            const g = this.g;
            if (!s || !num(s.i) || this.known.has(s.i)) return;
            let e;
            if (s.b) {
                e = E.Boss.restore(s.s || {}, g.tierSystem.getTierModifiers());
                if (!e) return;
                g.activeBosses.push(e);
                g.activeBoss = g.activeBosses[0];
                g.audio.playBossSpawn();
                g.addScreenShake(8, 0.35);
            } else {
                e = new E.Enemy(s.k, num(s.x), num(s.y), 0, !!s.e, null, !!s.c, null);
                Object.assign(e, { hp: num(s.h, 1), maxHp: Math.max(1, num(s.m, 1)), shield: num(s.sh), damage: num(s.d), baseRunSpeed: num(s.v), armour: num(s.a),
                    expValue: num(s.p), radius: Math.max(4, num(s.r, 14)), traits: new Set(list(s.t, 8)), magicBarrierType: s.mb || null });
                if (s.pe) e._preEdict = s.pe;
            }
            e.id = e._nid = s.i;
            Object.assign(e, { _ax: e.x, _ay: e.y, _bx: e.x, _by: e.y, _lx: e.x, _ly: e.y, _k: 1, _px: 0, _py: 0,
                _h0: e.hp, _s0: e.shield, _un: [], _fz: 0, _sl: 0, _sb: 0, _dying: false });
            this.known.set(s.i, e);
            g.enemies.push(e);
        }

        /** Máy khách đánh cạn máu: ẩn quái ngay, chờ chủ phòng xác nhận rồi mới nhận thưởng */
        markDying(e, weaponId, exec) {
            e._dying = true; e._killWeapon = weaponId; e._killExec = exec;
        }

        _updatePuppet(e, dt) {
            const g = this.g;
            const px = e.x - e._lx, py = e.y - e._ly; // Bị kỹ năng của máy này đẩy/hút
            if (px || py) { e._px += px; e._py += py; e._ax += px; e._ay += py; e._bx += px; e._by += py; }
            e._k = Math.min(1.35, e._k + dt / (this.snapSpan * 1.1));
            const nx = e._ax + (e._bx - e._ax) * e._k, ny = e._ay + (e._by - e._ay) * e._k;
            e.vx = (nx - e.x) / dt; e.vy = (ny - e.y) / dt;
            e.x = e._lx = nx; e.y = e._ly = ny;

            e.animPhase = (e.animPhase || 0) + dt * 7.5;
            if (e.hitFlash > 0) e.hitFlash -= dt;
            for (const k of ['sniperAimTimer', 'chargeWindupTimer', 'explodeFuse', 'stumbleTimer', 'entranceTimer', '_fz', '_sl', '_sb']) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt);
            if (e.corrosionTimer > 0 && (e.corrosionTimer -= dt) <= 0) e.corrosionStacks = 0;
            if (e.stratumTimer > 0 && (e.stratumTimer -= dt) <= 0) e.stratumShred = 0;
            if (e._shieldAuraTimer > 0 && (e._shieldAuraTimer -= dt) <= 0) e.shieldAuraReduction = 0;
            const mu = g.mutationSystem, adapt = mu.has('adaptive_resistance') && mu.adaptiveType;
            e.adaptiveResistType = adapt ? mu.adaptiveType : null;
            e.adaptiveResistAmount = adapt ? mu.adaptiveAmount : 0;

            const t = this._nearest(e.x, e.y), d = Math.hypot(t.x - e.x, t.y - e.y) || 1;
            e.facingX = (t.x - e.x) / d; e.facingY = (t.y - e.y) / d;
            if (e.isBoss) e.phase = e.getPhase();
            if (e.behavior === 'shield_bearer' && (e.actionTimer -= dt) <= 0) {
                e.actionTimer = 0.45;
                for (const a of g.grid.queryRadius(e.x, e.y, e.def.auraRadius || 125, [])) if (a !== e) { a.shieldAuraReduction = 0.30; a._shieldAuraTimer = 0.6; }
            }
            if (e._dying) return;
            if (!(e.entranceTimer > 0)) g.statusSystem.updateEnemy(e, dt, g);
            if (e.beamState) e._updateRotatingBeam(dt, g.player, g);
            this._contact(e, g.player);
        }

        _sendHits() {
            const d = [], q = ++this.seq;
            for (const e of this.known.values()) {
                if (e.dead) continue;
                let dmg = (e._h0 - e.hp) + (e._s0 - e.shield); const fr = e.statuses && e.statuses.freeze;
                const fz = fr && fr.time > e._fz + 0.03 ? fr.time : 0;
                const sl = fr && fr.slowTime > e._sl + 0.03 ? fr.slowTime : 0;
                const sb = !e.isBoss && e.stumbleTimer > e._sb + 0.03 ? e.stumbleTimer : 0;
                const px = e.isBoss ? 0 : e._px, py = e.isBoss ? 0 : e._py;
                if (dmg < 0.005 && !fz && !sl && !sb && Math.abs(px) + Math.abs(py) < 0.5) continue;
                if (e._dying && dmg > 0) dmg += 1; // Bù sai số làm tròn để đòn kết liễu chắc chắn hạ được
                d.push([e._nid, dmg, px, py, fz, sl, sl ? fr.slowFactor : 0, sb]);
                e._un.push([q, dmg, px, py]);
                e._h0 = e.hp; e._s0 = e.shield; e._px = 0; e._py = 0;
                if (fz) e._fz = fz;
                if (sl) e._sl = sl;
                if (sb) e._sb = sb;
            }
            this.sentAt[q % 64] = performance.now();
            this.hostLink.send(json({ t: 'h', q, d }));
        }

        _applySnapshot(raw) {
            const buf = raw instanceof ArrayBuffer ? raw : ArrayBuffer.isView(raw) ? raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) : null;
            if (!buf || buf.byteLength < 12) return;
            const g = this.g, v = new DataView(buf), ack = v.getUint32(0), time = v.getFloat32(4), n = v.getUint32(8);
            this.snapSpan += (Math.min(0.25, Math.max(0.04, this.snapAge)) - this.snapSpan) * 0.12;
            this.snapAge = 0;
            if (ack > this.acked) {
                this.acked = ack;
                if (this.seq - ack < 60 && this.sentAt[ack % 64]) this.ping += (performance.now() - this.sentAt[ack % 64] - this.ping) * 0.2;
            }
            const lag = time - g.survivalTime;
            g.survivalTime += Math.abs(lag) > 0.6 ? lag : lag * 0.12;

            let o = 12;
            const f = () => { const x = v.getFloat32(o); o += 4; return x; };
            for (let i = 0; i < n && o + 15 <= buf.byteLength; i++) {
                const e = this.known.get(v.getUint16(o)), flags = v.getUint8(o + 2);
                o += 3;
                let x = f(), y = f(), hp = f();
                const shield = flags & F.shield ? f() : 0;
                const aim = flags & F.aim ? [f(), f(), f()] : null;
                const wind = flags & F.windup ? [f(), f(), f()] : null;
                const fuse = flags & F.fuse ? f() : 0;
                if (!e || e.dead) continue;

                // Cộng lại những đòn máy này đã đánh mà chủ phòng chưa kịp tính
                e._un = e._un.filter((u) => u[0] > ack);
                x += e._px; y += e._py;
                for (const u of e._un) { hp -= u[1]; x += u[2]; y += u[3]; }
                const fresh = (e._h0 - e.hp) + (e._s0 - e.shield);
                e.hp = hp - fresh; e._h0 = hp;
                e.shield = e._s0 = shield;
                if (e._dying && e.hp > 0) e._dying = false;

                if (Math.hypot(x - e.x, y - e.y) > 260) { e.x = e._lx = x; e.y = e._ly = y; }
                e._ax = e.x; e._ay = e.y; e._bx = x; e._by = y; e._k = 0;
                e.untargetable = !!(flags & F.hidden);
                e.sniperAimTimer = aim ? aim[0] : 0;
                if (aim) { e.sniperTargetX = aim[1]; e.sniperTargetY = aim[2]; }
                e.chargeWindupTimer = wind ? wind[0] : 0;
                if (wind) { e.lungeDirX = wind[1]; e.lungeDirY = wind[2]; }
                e.explodeFuse = fuse;
                // Trạng thái nhìn thấy từ máy chủ, đánh dấu để không gửi ngược lại
                if (flags & F.frozen) {
                    const fr = (e.statuses || (e.statuses = g.statusSystem.createEmptyStatuses())).freeze;
                    if (fr.time < 0.15) fr.time = 0.15;
                    e._fz = Math.max(e._fz, 0.15);
                }
                if (flags & F.stumble) { if (!(e.stumbleTimer > 0.15)) e.stumbleTimer = 0.15; e._sb = Math.max(e._sb, 0.15); }
            }
        }

        _applyWorld(m) {
            const g = this.g;
            if (m.mu) g.mutationSystem.importState({ ...m.mu, order: [] });
            g.spawnManager.bossTimer = num(m.bt); g.spawnManager.bossShortenAccum = num(m.bs);
            const log = list(m.ed, 200), tier = g.tierSystem;
            if (log.length !== tier.edictLog.length) {
                tier.edictLog = log.map((e) => ({ level: num(e.level), id: txt(e.id, 20) }));
                tier._recount();
                for (const e of this.known.values()) {
                    if (e.dead) continue;
                    const fresh = e._h0 - e.hp, was = e.maxHp;
                    E.EnemyTierSystem.applyBonuses(e, tier.bonus);
                    for (const u of e._un) u[1] *= e.maxHp / was;
                    e._h0 = e.hp + fresh;
                }
                const d = E.EDICTS.find((q) => q.id === log[log.length - 1].id);
                if (d) g.notify({ title: 'QUÁI TIẾN HÓA • ' + d.name, desc: d.label + ' +' + tier.bonus[d.key] + d.unit, color: d.color, icon: '◆', priority: 'HIGH' });
            }
        }

        // ==================== VẼ ====================

        draw(ctx, layer, op) {
            if (this.duel && layer === 'low') this.duel.draw(ctx);
            for (const r of this.remotes.values()) r.draw(ctx, layer, op);
            if (this.duel || layer !== 'body' || !this.g.player.dead) return;
            const p = this.g.player;
            NetSession.drawDowned(ctx, p.x, p.y, this.g.sprites.get('class_' + p.classId), E.RemotePlayer.COLORS[this.id], this.reviveProgress, this.g.survivalTime);
        }

        static drawDowned(ctx, x, y, spr, color, progress, time) {
            ctx.save();
            ctx.strokeStyle = color; ctx.globalAlpha = 0.35 + 0.2 * Math.sin(time * 5); ctx.lineWidth = 2; ctx.setLineDash([7, 7]);
            ctx.beginPath(); ctx.arc(x, y, REVIVE_RANGE, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
            ctx.globalAlpha = 0.6;
            if (spr) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 2); ctx.drawImage(spr, -23, -23, 46, 46); ctx.restore(); }
            ctx.globalAlpha = 1;
            if (progress > 0) {
                ctx.strokeStyle = '#93ef7c'; ctx.lineWidth = 6;
                ctx.beginPath(); ctx.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress)); ctx.stroke();
            }
            ctx.restore();
        }

        drawArrows(ctx, w, h) {
            const g = this.g;
            for (const r of this.remotes.values()) {
                if (!r.seen || (this.duel && r.dead)) continue;
                const sx = r.x - g.camX + w / 2, sy = r.y - g.camY + h / 2;
                if (sx > 24 && sx < w - 24 && sy > 24 && sy < h - 24) continue;
                const a = Math.atan2(sy - h / 2, sx - w / 2), c = Math.cos(a), s = Math.sin(a);
                const k = Math.min((w / 2 - 46) / Math.max(1e-3, Math.abs(c)), (h / 2 - 104) / Math.max(1e-3, Math.abs(s)));
                ctx.save();
                ctx.translate(w / 2 + c * k, h / 2 + s * k);
                ctx.fillStyle = r.dead ? '#ff5c77' : r.color; ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 2;
                ctx.save(); ctx.rotate(a);
                ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-7, 10); ctx.lineTo(-2, 0); ctx.lineTo(-7, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.restore();
                ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3;
                const label = (r.dead ? '✚ ' : '') + r.name + ' ' + Math.round(Math.hypot(r.x - g.camX, r.y - g.camY) / 30) + 'm';
                ctx.strokeText(label, -c * 24, -s * 22 + 4); ctx.fillText(label, -c * 24, -s * 22 + 4);
                ctx.restore();
            }
        }
    }

    NetSession.MAX_PLAYERS = MAX_PLAYERS;
    NetSession.MAX_COOP = MAX_COOP;
    NetSession.VERSION = VERSION;
    E.NetSession = NetSession;
})(window.Eclipse = window.Eclipse || {});
