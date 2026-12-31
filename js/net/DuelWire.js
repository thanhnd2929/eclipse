/* ============================================================================
 * DuelWire — Gói tin nhị phân của chế độ đấu nhau, để tốn thật ít dữ liệu
 * ----------------------------------------------------------------------------
 * - Chỉ gửi thứ vừa thay đổi. Đạn, vùng phép... gửi một lần lúc sinh ra, máy nhận tự tính đường bay;
 *   chỉ gửi lại khi thực tế lệch khỏi phép tính đó.
 * - Số nhỏ chiếm 1–2 byte; mỗi chuỗi chữ chỉ gửi nguyên văn một lần rồi dùng số thứ tự.
 * - Kênh truyền phải đúng thứ tự và không mất gói. Mạng nghẽn thì đừng mã hóa, chứ không bỏ gói đã mã hóa.
 * ========================================================================== */
(function (E) {
    'use strict';
    const { num, txt } = E.RemotePlayer.clean;
    const MAX_STR = 4000, MAX_ARR = 2000;
    const T = { NULL: 224, INT: 225, DEC: 226, REF: 227, STR: 228, ARR: 229 };

    // ==================== SỐ, CHUỖI, MẢNG ====================
    // 0–127: số nguyên −32..95 · 128–159: số nguyên −4096..4095 · 160–207: chuỗi quen · 208–223: mảng ngắn

    class Writer {
        constructor(match) { this.match = match; this.strings = new Map(); this.buf = new Uint8Array(4096); this.n = 0; }

        encode(list) {
            this.n = 0;
            this._byte(this.match);
            this._value(list);
            return this.buf.slice(0, this.n).buffer;
        }
        _byte(b) {
            if (this.n === this.buf.length) { const old = this.buf; this.buf = new Uint8Array(old.length * 2); this.buf.set(old); }
            this.buf[this.n++] = b;
        }
        _uint(v) { while (v > 127) { this._byte(v % 128 + 128); v = Math.floor(v / 128); } this._byte(v); }
        _sint(v) { this._uint(v < 0 ? -v * 2 - 1 : v * 2); }
        _value(v) {
            if (typeof v === 'boolean') v = +v;
            if (typeof v === 'number' && isFinite(v) && Math.abs(v) < 1e12) {
                const c = Math.abs(v) >= 20 ? Math.round(v) : Math.round(v * 100) / 100;
                if (!Number.isInteger(c)) { this._byte(T.DEC); this._sint(Math.round(c * 100)); }
                else if (c >= -32 && c < 96) this._byte(c + 32);
                else if (c >= -4096 && c < 4096) { this._byte(128 + ((c + 4096) >> 8)); this._byte((c + 4096) & 255); }
                else { this._byte(T.INT); this._sint(c); }
            } else if (typeof v === 'string') {
                const at = this.strings.get(v);
                if (at != null) { if (at < 48) this._byte(160 + at); else { this._byte(T.REF); this._uint(at); } return; }
                if (this.strings.size < MAX_STR) this.strings.set(v, this.strings.size);
                const raw = new TextEncoder().encode(v);
                this._byte(T.STR); this._uint(raw.length);
                for (const b of raw) this._byte(b);
            } else if (Array.isArray(v)) {
                if (v.length < 16) this._byte(208 + v.length); else { this._byte(T.ARR); this._uint(v.length); }
                for (const x of v) this._value(x);
            } else this._byte(T.NULL);
        }
    }

    class Reader {
        constructor(match) { this.match = match; this.strings = []; }

        /** Trả về null nếu gói thuộc trận khác; ném lỗi nếu gói hỏng */
        decode(raw) {
            this.b = new Uint8Array(raw); this.n = 0;
            return this._byte() === this.match ? this._value(0) : null;
        }
        _byte() { if (this.n >= this.b.length) throw new Error('Gói tin bị cụt'); return this.b[this.n++]; }
        _uint() { let v = 0, k = 1, b; do { b = this._byte(); v += (b & 127) * k; k *= 128; } while (b > 127 && k < 1e15); return v; }
        _sint() { const v = this._uint(); return v % 2 ? -(v + 1) / 2 : v / 2; }
        _array(len, deep) {
            if (len > MAX_ARR || deep > 6) throw new Error('Gói tin quá lớn');
            const a = [];
            for (let i = 0; i < len; i++) a.push(this._value(deep + 1));
            return a;
        }
        _value(deep) {
            const b = this._byte();
            if (b < 128) return b - 32;
            if (b < 160) return ((b - 128) << 8) + this._byte() - 4096;
            if (b < 208) return this.strings[b - 160];
            if (b < 224) return this._array(b - 208, deep);
            switch (b) {
                case T.INT: return this._sint();
                case T.DEC: return this._sint() / 100;
                case T.REF: return this.strings[this._uint()];
                case T.ARR: return this._array(this._uint(), deep);
                case T.STR: {
                    const len = this._uint();
                    if (this.n + len > this.b.length) throw new Error('Gói tin bị cụt');
                    const s = new TextDecoder().decode(this.b.subarray(this.n, this.n += len));
                    if (this.strings.length < MAX_STR) this.strings.push(s);
                    return s;
                }
                default: return null;
            }
        }
    }

    // ==================== NHỮNG GÌ CẦN GỬI ====================

    const R = Math.round, r05 = (v) => R((v || 0) * 20) / 20;
    const ANY = Infinity; // Chỉ gửi lúc sinh ra, sau đó đổi cũng không cần gửi lại
    const ZONES = E.RemotePlayer.ZONES;
    /**
     * Mỗi trường: [tên, sai số cho phép, tốc độ đổi]. Tốc độ là số (mỗi giây) hoặc tên trường chứa vận tốc.
     * src: lấy danh sách từ engine.
     */
    const LISTS = [
        { key: 'pr', max: 30, src: (g) => g.weaponSystem.projectilePool.active,
            f: [['x', 14, 'vx'], ['y', 14, 'vy'], ['vx', 60], ['vy', 60], ['radius', 3], ['color', 0], ['shape', 0], ['weaponId', 0], ['returning', 0],
                ['life', 0.5, -1], ['maxLife', ANY], ['explodeRadius', ANY], ['distTraveled', ANY], ['homing', 0]] },
        { key: 'z', max: 24, src: (g) => g.weaponSystem.zones.filter((z) => ZONES.includes(z.kind) && !z.hidden && !z.waiting),
            f: [['kind', 0], ['x', 6], ['y', 6], ['radius', 6], ['color', 0], ['timer', 0.15, -1], ['maxTimer', 0.1], ['sky', ANY], ['weaponId', 0],
                ['returning', 0], ['sun', 0], ['seed', ANY]] },
        { key: 'su', max: 16, src: (g) => g.weaponSystem.summons, f: [['x', 16], ['y', 16], ['radius', 3], ['color', 0]] },
        { key: 'fx', max: 12, src: (g) => g.mastery.effects,
            f: [['style', 0], ['x', 20], ['y', 20], ['life', 0.3, -1], ['maxLife', 0], ['angle', ANY], ['r', ANY], ['n', ANY], ['flip', ANY], ['x0', ANY], ['y0', ANY],
                ['last', ANY], ['ult', ANY], ['color', ANY]] },
        { key: 'clocks', max: 6, src: (g) => g.mastery.clocks, f: [['x', 4], ['y', 4], ['r', 4], ['life', 0.2, -1], ['count', 0]] },
        { key: 'novas', max: 6, src: (g) => g.mastery.novas, f: [['x', 4], ['y', 4], ['r', 4], ['life', 0.2, -1]] },
        { key: 'flames', max: 12, src: (g) => g.mastery.flames, f: [['x', 16], ['y', 16], ['life', 0.3, -1], ['maxLife', ANY]] },
        { key: 'pins', max: 10, src: (g) => g.mastery.pins, f: [['x', 6], ['y', 6], ['life', 0.4, -1], ['angle', ANY]] },
        { key: 'totems', max: 8, src: (g) => g.mastery.totems,
            f: [['x', 6], ['y', 6], ['life', 0.4, -1], ['total', ANY], ['elder', 0], ['age', 0.4, 1], ['flash', 0.15, -1], ['aim', 0.3]] },
        { key: 'spirit', max: 1, src: (g) => (g.mastery.spirit ? [g.mastery.spirit] : []), f: [['x', ANY], ['left', 0.3, -1], ['swing', 0.2, -1], ['angle', 0.5]] }
    ];
    for (const l of LISTS) {
        l.names = l.f.map((f) => f[0]);
        l.tol = l.f.map((f) => f[1]);
        l.rate = l.f.map((f) => (typeof f[2] === 'string' ? l.names.indexOf(f[2]) : -1));
        l.slope = l.f.map((f) => (typeof f[2] === 'number' ? f[2] : 0));
    }

    const SCALARS = [['x', 0.5], ['y', 0.5], ['vx', 5], ['vy', 5], ['hp', 0.5], ['mh', 0.5], ['sh', 0.5], ['dn', 0], ['iv', 0], ['bs', 0], ['u', 0],
        ['o', 0.25], ['or', 0.3], ['fa', 0.35], ['lv', 0], ['a', 0.02], ['st', 0], ['w', 0], ['vw', 40], ['vh', 40],
        ['charges', 0], ['cash', 6], ['heat', 8], ['aim', 0.15], ['flash', 0], ['overdrive', 0], ['barrage', 0], ['garden', 0], ['defenseTimer', 0.15], ['chains', 0]];
    const AT = Object.fromEntries(SCALARS.map((s, i) => [s[0], i]));
    const FAR = ['x', 'y', 'hp', 'mh', 'sh', 'dn', 'iv', 'bs', 'lv', 'vw', 'vh'].map((k) => AT[k]); // Đủ cho bảng điểm và mũi tên chỉ hướng

    /** Trạng thái của người chơi trên máy này: { s: chỉ số, l: danh sách [vật thể gốc, giá trị] } */
    function view(net) {
        const g = net.g, p = g.player, w = g.weaponSystem, m = g.mastery, now = net.clock;
        const turn = net.lastOrbit && now > net.lastOrbit.t ? (w.orbitalAngle - net.lastOrbit.o) / (now - net.lastOrbit.t) : 0;
        net.lastOrbit = { o: w.orbitalAngle, t: now };
        const s = {
            x: R(p.x), y: R(p.y), vx: R(p.vx / 10) * 10, vy: R(p.vy / 10) * 10, fa: r05(p.facingAngle),
            hp: Math.ceil(p.hp), mh: R(p.stats.maxHp), sh: R(p.shield), lv: g.expSystem.level, dn: +p.dead,
            iv: +(p.invulnTimer > 0), bs: +net.busy, u: +(p.ultimateCharge >= E.GAME_CONFIG.ULTIMATE.MAX_CHARGE),
            a: R(p.stats.areaOfEffect * 100) / 100, o: r05(w.orbitalAngle), or: Math.abs(turn) < 20 ? r05(turn) : 0, st: R(w.starMotes || 0),
            w: w.slots.flatMap((q) => [q.id, q.level]), vw: R(g.viewWidth), vh: R(g.viewHeight),
            charges: m.charges, cash: R(m.cash), heat: R(m.heat), aim: r05(m.aim), flash: +(m.flash > 0), overdrive: +(m.overdrive > 0),
            barrage: +!!m.barrage, garden: +(m.garden > 0), defenseTimer: r05(Math.max(0, m.defenseTimer)), chains: m.chains.length
        };
        return { s: SCALARS.map(([k]) => s[k]), l: LISTS.map((l) => l.src(g).map((o) => [o, l.names.map((k) => o[k])])) };
    }

    /** Giá trị dự đoán của một vật thể sau dt giây */
    function ahead(l, v, dt) {
        return v.map((x, i) => {
            if (l.rate[i] >= 0) return num(x) + num(v[l.rate[i]]) * dt;
            return l.slope[i] && typeof x === 'number' ? (l.slope[i] < 0 ? Math.max(Math.min(x, 0.01), x - dt) : x + dt) : x;
        });
    }
    const off = (a, b, tol) => {
        if (tol === ANY || a === b) return false;
        if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) > tol;
        return (a || 0) !== (b || 0); // undefined, null, false đều là 0
    };

    // ==================== GỬI VÀ NHẬN THAY ĐỔI ====================

    /** Nhớ máy nhận đang biết gì về một người chơi, chỉ trả về phần khác */
    class Tracker {
        constructor() { this.s = null; this.ts = 0; this.l = LISTS.map(() => ({ known: new Map(), free: [], next: 0 })); }

        /** near = false: người nhận không nhìn thấy, chỉ gửi vị trí và máu */
        diff(now, v, near) {
            const first = !this.s, sc = [], out = [+first, sc];
            if (first) this.s = [];
            const orbit = this.s[AT.o] === undefined ? undefined : this.s[AT.o] + this.s[AT.or] * (now - this.ts);
            for (let i = 0; i < SCALARS.length; i++) {
                if (!near && !FAR.includes(i)) continue;
                const a = v.s[i], b = i === AT.o ? orbit : this.s[i];
                if (!first && (i === AT.w && b ? String(a) === String(b) : b !== undefined && !off(a, b, SCALARS[i][1]))) continue;
                sc.push(i, a); this.s[i] = a;
                // Góc quay và tốc độ quay luôn đi cùng nhau
                if (i === AT.o) { sc.push(AT.or, v.s[AT.or]); this.s[AT.or] = v.s[AT.or]; this.ts = now; }
                else if (i === AT.or) { sc.push(AT.o, v.s[AT.o]); this.s[AT.o] = v.s[AT.o]; this.ts = now; }
            }
            LISTS.forEach((l, li) => this._list(out, now, l, li, near ? v.l[li] : []));
            return out;
        }

        _list(out, now, l, li, items) {
            const t = this.l[li], here = new Set(items.map((q) => q[0]));
            for (const [ref, k] of t.known) if (!here.has(ref)) { out.push([li, k.id]); t.known.delete(ref); t.free.push(k.id); }
            for (const [ref, v] of items) {
                const k = t.known.get(ref);
                if (!k) {
                    if (t.known.size >= l.max) continue;
                    const id = t.free.length ? t.free.pop() : t.next++;
                    t.known.set(ref, { id, v, t: now });
                    out.push([li, id, ...v]);
                    continue;
                }
                const guess = ahead(l, k.v, now - k.t), ch = [];
                for (let i = 0; i < v.length; i++) if (off(v[i], guess[i], l.tol[i])) { ch.push(i, v[i]); guess[i] = v[i]; }
                if (!ch.length) continue;
                k.v = guess; k.t = now;
                out.push([li, k.id, ch]);
            }
        }
    }

    /** Dựng lại trạng thái đầy đủ từ các phần thay đổi */
    class Mirror {
        constructor() { this.clear(); this.ver = 0; }
        clear() { this.s = []; this.ts = 0; this.l = LISTS.map(() => new Map()); }

        apply(now, [first, sc, ...ops]) {
            if (first) this.clear(); else if (!this.s.length) return false; // Chưa nhận gói đầy đủ đầu tiên
            if (!Array.isArray(sc)) return false;
            for (let i = 0; i + 1 < sc.length; i += 2) {
                if (!SCALARS[sc[i]]) continue;
                this.s[sc[i]] = sc[i] === AT.w ? (Array.isArray(sc[i + 1]) ? sc[i + 1] : []) : num(sc[i + 1]);
                if (sc[i] === AT.o) this.ts = now;
            }
            for (const op of ops) {
                const l = Array.isArray(op) && LISTS[op[0]], map = l && this.l[op[0]], id = op && op[1];
                if (!l || typeof id !== 'number') continue;
                if (op.length === 2) map.delete(id);
                else if (Array.isArray(op[2])) {
                    const o = map.get(id);
                    if (!o) continue;
                    o.v = ahead(l, o.v, now - o.t); o.t = now;
                    for (let i = 0; i + 1 < op[2].length; i += 2) if (l.f[op[2][i]]) o.v[op[2][i]] = op[2][i + 1];
                } else if (map.size < 100) map.set(id, { v: l.names.map((_, i) => op[i + 2]), t: now });
            }
            this.ver++;
            return true;
        }

        /** Cùng dạng với view() để chủ phòng chuyển tiếp cho người khác */
        view(now) {
            const s = this.s.slice();
            s[AT.o] = num(s[AT.o]) + num(s[AT.or]) * (now - this.ts);
            return { s, l: this.l.map((map, i) => [...map.values()].map((o) => [o, ahead(LISTS[i], o.v, now - o.t)])) };
        }

        /** Dạng gói tin của RemotePlayer.apply */
        packet(now) {
            const v = this.view(now), d = {}, m = {};
            SCALARS.forEach(([k], i) => { d[k] = v.s[i]; });
            LISTS.forEach((l, i) => {
                const rows = v.l[i].map((q) => q[1]);
                if (l.key === 'pr' || l.key === 'su') { d[l.key] = rows; return; }
                const objs = rows.map((r) => { const o = {}; l.names.forEach((k, j) => { if (r[j] != null) o[k] = r[j]; }); return o; });
                if (l.key === 'z' || l.key === 'fx') d[l.key] = objs; else m[l.key] = objs;
            });
            m.spirit = m.spirit[0] || null;
            for (const k of ['charges', 'cash', 'heat', 'aim', 'overdrive', 'garden', 'defenseTimer']) m[k] = num(d[k]);
            m.barrage = d.barrage ? {} : null;
            m.chains = Array.from({ length: Math.max(0, Math.min(5, num(d.chains))) }, () => ({}));
            const w = d.w || [];
            d.w = [];
            for (let i = 0; i + 1 < w.length; i += 2) d.w.push([txt(w[i], 40), num(w[i + 1], 1)]);
            d.m = m; d.fl = d.flash ? 0.06 : 0;
            d.br = now * 12; // Nòng súng quay ở máy nhận, không cần gửi góc
            return d;
        }
    }

    E.DuelWire = { Writer, Reader, Tracker, Mirror, view };
})(window.Eclipse = window.Eclipse || {});
