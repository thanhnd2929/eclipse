/* ============================================================================
 * FightSim — Luật trận đối kháng. Thuần tính toán, không vẽ, không âm thanh
 * ----------------------------------------------------------------------------
 * step(S, a, b) đi đúng một khung với phím của hai bên. Cùng trạng thái và cùng phím thì mọi máy
 * ra cùng kết quả, nên qua mạng chỉ cần gửi phím bấm. Không dùng Math.random/sin/cos ở đây.
 * ========================================================================== */
(function (E) {
    'use strict';
    const { F, ids } = E.FightData;
    const K = { L: 1, R: 2, U: 4, D: 8, A: 16, S: 32, X: 64, J: 128, H: 256 };
    const WALL = 700, FAR = 860, BODY = 24, TALL = 92, GRAV = 0.72;
    const ROUND = 60 * 60, WINS = 2, INTRO = 110, KO = 170, MAX_ROUNDS = 5;
    const SUB_FULL = 660, EN_MAX = 300, GUARD_MAX = 200, MAX_COMBO = 24;

    function fighter(cls, side) {
        return { c: ids.includes(cls) ? cls : ids[0], side, x: side ? 190 : -190, y: 0, vx: 0, vy: 0, dir: side ? -1 : 1, hp: 0, en: 0, gd: GUARD_MAX, sub: SUB_FULL,
            st: 'idle', t: 0, mv: '', hm: 0, con: 0, stun: 0, kd: 0, cmb: 0, cdm: 0, jmp: 0, adash: 0, dcd: 0, inv: 0, cu: 0, cw: 0, cs: 0, in: 0, bk: 0, bd: 0, bt: 0, wins: 0, ddir: 1 };
    }

    function create(clsA, clsB, seed = 1) {
        const S = { f: 0, ph: 'intro', pt: 0, rd: 1, time: ROUND, stop: 0, cine: 0, who: 0, seed, id: 0, win: -1, p: [fighter(clsA, 0), fighter(clsB, 1)], shots: [], ev: [] };
        reset(S);
        return S;
    }
    function reset(S) {
        S.p = S.p.map((o, i) => ({ ...fighter(o.c, i), wins: o.wins, hp: F[o.c].hp, en: Math.max(S.rd > 1 ? 50 : 0, Math.min(200, o.en)), in: o.in }));
        S.ph = 'intro'; S.pt = 0; S.time = ROUND; S.stop = S.cine = 0; S.shots = [];
    }
    const clone = (S) => ({ ...S, p: [{ ...S.p[0] }, { ...S.p[1] }], shots: S.shots.map((s) => ({ ...s })), ev: [] });
    const move = (p) => F[p.c].m[p.mv];
    const grounded = (p) => p.y <= 0;
    const free = (p) => p.st === 'idle' || p.st === 'jump' || p.st === 'guard';

    // ==================== MỘT KHUNG ====================

    function step(S, ia, ib) {
        S.f++; S.ev = [];
        const [a, b] = S.p;
        press(a, ia); press(b, ib);
        if (S.ph === 'intro') { a.bt = b.bt = 0; if (++S.pt >= INTRO) { S.ph = 'fight'; S.pt = 0; } return S; }
        if (S.ph === 'over') { S.pt++; return S; }
        if (S.cine > 0) { S.cine--; return S; }
        if (S.stop > 0) { S.stop--; return S; }
        if (S.ph === 'ko') {
            S.pt++;
            if (S.pt >= KO) { next(S); return S; }
            if (S.pt < 70 && S.pt % 3) return S; // Pha chậm lúc hạ gục
            a.bt = b.bt = 0;
        } else if (--S.time <= 0) { end(S, a.hp / F[a.c].hp, b.hp / F[b.c].hp); return S; }

        act(S, a, b, S.ph === 'ko' ? 0 : ia); act(S, b, a, S.ph === 'ko' ? 0 : ib);
        body(S, a, b); body(S, b, a);
        separate(a, b);
        hits(S, a, b); hits(S, b, a);
        shots(S);
        if (S.ph === 'fight' && (a.hp <= 0 || b.hp <= 0)) { S.shots.forEach((s) => { s.dead = 1; }); end(S, a.hp, b.hp); }
        return S;
    }

    function end(S, ha, hb) {
        const [a, b] = S.p, d = ha - hb;
        S.win = Math.abs(d) < 1e-9 ? -1 : d > 0 ? 0 : 1;
        if (S.win !== 1) a.wins++;
        if (S.win !== 0) b.wins++;
        S.ph = 'ko'; S.pt = a.hp <= 0 || b.hp <= 0 ? 0 : 71;
        S.ev.push({ k: S.pt ? 'time' : 'ko', x: (a.x + b.x) / 2, y: 60 });
    }
    function next(S) {
        const [a, b] = S.p;
        if (a.wins >= WINS || b.wins >= WINS || S.rd >= MAX_ROUNDS) { S.ph = 'over'; S.pt = 0; S.win = a.wins === b.wins ? -1 : a.wins > b.wins ? 0 : 1; return; }
        S.rd++; reset(S);
    }

    /** Nhớ phím vừa nhấn thêm vài khung để ra đòn liền tay hơn */
    function press(p, bits) {
        const hit = bits & ~p.in;
        p.in = bits;
        for (const k of [K.X, K.S, K.A, K.H, K.J]) if (hit & k) { p.bk = k; p.bd = bits & 15; p.bt = 9; break; }
    }

    // ==================== RA ĐÒN, DI CHUYỂN ====================

    function set(p, st, t = 0) { p.st = st; p.t = t; }
    const face = (p, q) => { if (q.x !== p.x) p.dir = q.x > p.x ? 1 : -1; };

    function start(S, p, q, k) {
        const m = F[p.c].m[k];
        face(p, q);
        set(p, 'atk'); p.mv = k; p.hm = 0; p.con = 0; p.bt = 0;
        if (k === 'u') p.cu = m.cd; else if (k === 'wu') p.cw = m.cd; else if (k === 'su') p.cs = m.cd;
        if (m.hop && p.vy < m.hop) p.vy = m.hop;
        if (m.sup) { p.en -= 100; S.cine = 46; S.who = p.side; S.ev.push({ k: 'super', x: p.x, y: 60, who: p.side }); }
        else S.ev.push({ k: 'swing', x: p.x, y: 50, who: p.side, m: k });
    }

    /** Chiêu mà phím đang nhớ muốn ra; '' nếu chưa ra được */
    function wanted(p) {
        const up = p.bd & K.U, dn = p.bd & K.D, air = !grounded(p);
        if (p.bk === K.X) return p.en >= 100 && !air ? 'x' : '';
        if (p.bk === K.S) {
            if (up) return p.cw <= 0 && !air ? 'wu' : '';
            if (dn) return p.cs <= 0 && !air ? 'su' : '';
            return p.cu <= 0 ? 'u' : '';
        }
        if (p.bk === K.A) return air ? 'a1' : up ? 'up' : dn ? 'dn' : 'j1';
        return '';
    }

    function act(S, p, q, bits) {
        for (const k of ['cu', 'cw', 'cs', 'dcd', 'inv', 'bt']) if (p[k] > 0) p[k]--;
        if (p.sub < SUB_FULL) p.sub++;
        if (p.st !== 'guard' && p.st !== 'gstun' && p.gd < GUARD_MAX) p.gd = Math.min(GUARD_MAX, p.gd + 0.45);
        if (S.ph === 'fight') p.en = Math.min(EN_MAX, p.en + 0.045);
        p.t++;
        if (p.st !== 'hit' && p.st !== 'down') { p.cmb = 0; p.cdm = 0; }
        const f = F[p.c], ax = (bits & K.R ? 1 : 0) - (bits & K.L ? 1 : 0);

        // Thế thân: đang bị đánh mà bấm Lướt thì biến ra sau lưng đối thủ
        if (p.st === 'hit' && p.bt > 0 && p.bk === K.H && p.sub >= SUB_FULL && p.hp > 0 && q.mv !== 'xr') {
            p.sub = 0; p.bt = 0;
            S.ev.push({ k: 'sub', x: p.x, y: p.y + 45, who: p.side });
            p.x = clampX(q.x - q.dir * 95); p.y = 0; p.vx = p.vy = 0; p.inv = 26;
            set(p, 'idle'); face(p, q);
            return;
        }
        if (p.st === 'atk') {
            const m = move(p);
            if (p.bt > 0 && p.con && p.t >= (m.can || 999)) {
                if (p.bk === K.J && m.jc) { p.bt = 0; jump(S, p, ax); return; }
                if (p.bk === K.A && m.nx && !(p.bd & (K.U | K.D))) { start(S, p, q, m.nx); return; }
                const w = wanted(p);
                if (w && w !== p.mv && (p.bk !== K.A || (p.bd & (K.U | K.D) && !'up dn a1 a2'.includes(p.mv)))) { start(S, p, q, w); return; }
                if (p.bk === K.H && p.dcd <= 0) { dash(S, p, ax, q); return; }
            }
            // Đánh hụt vẫn nối được chuỗi J, nhưng chậm hơn
            if (p.bt > 0 && p.bk === K.A && m.nx && p.t >= m.d - 6 && !(p.bd & (K.U | K.D))) { start(S, p, q, m.nx); return; }
            if (p.t >= m.d) set(p, grounded(p) ? 'idle' : 'jump');
            else return;
        }
        if (p.st === 'dash') {
            if (p.t >= 5 && p.bt > 0 && p.bk !== K.H && p.bk !== K.J) { const w = wanted(p); if (w) { p.vx *= 0.5; start(S, p, q, w); return; } }
            if (p.t < 15) return;
            p.vx *= 0.4; set(p, grounded(p) ? 'idle' : 'jump');
        }
        if (p.st === 'gstun') { if (--p.stun <= 0) set(p, 'guard'); else return; }
        if (p.st === 'broken') { if (--p.stun <= 0) { p.gd = GUARD_MAX; set(p, 'idle'); } else return; }
        if (!free(p)) return;

        if (p.bt > 0) {
            if (p.bk === K.J) {
                if (grounded(p) || p.jmp < 1) { if (!grounded(p)) p.jmp++; p.bt = 0; jump(S, p, ax); return; }
            } else if (p.bk === K.H) {
                if (p.dcd <= 0 && (grounded(p) || !p.adash)) { if (!grounded(p)) p.adash = 1; dash(S, p, ax, q); return; }
            } else { const w = wanted(p); if (w) { start(S, p, q, w); return; } }
        }
        if (!grounded(p)) { if (p.st !== 'jump') set(p, 'jump'); p.vx += (ax * f.sp * 1.05 - p.vx) * 0.12; return; }
        if (bits & K.D) { if (p.st !== 'guard') { face(p, q); set(p, 'guard'); } p.vx *= 0.7; return; }
        if (p.st !== 'idle') set(p, 'idle');
        face(p, q);
        p.vx = ax * f.sp * (ax === p.dir ? 1 : 0.82);
    }

    function jump(S, p, ax) { set(p, 'jump'); p.vy = 14.6; p.y = Math.max(p.y, 0.01); p.vx = ax * F[p.c].sp * 1.05; S.ev.push({ k: 'jump', x: p.x, y: p.y }); }
    function dash(S, p, ax, q) {
        if (p.st !== 'dash') face(p, q);
        p.ddir = ax || p.dir; p.bt = 0; p.dcd = 34; p.vx = p.ddir * 16.5; if (p.vy < 1) p.vy = grounded(p) ? 0 : 1; p.inv = Math.max(p.inv, 8);
        set(p, 'dash'); S.ev.push({ k: 'dash', x: p.x, y: p.y + 40, who: p.side });
    }
    const clampX = (x) => Math.max(-WALL, Math.min(WALL, x));

    function body(S, p, q) {
        if (p.st === 'atk') {
            const m = move(p);
            for (const v of m.v || []) if (v[0] === p.t) { p.vx = p.dir * v[1]; if (v[2]) { p.vy = v[2]; p.y = Math.max(p.y, 0.01); } }
            if (m.inv && p.t >= m.inv[0] && p.t <= m.inv[1]) p.inv = Math.max(p.inv, 1);
            if (m.tp === p.t) {
                S.ev.push({ k: 'blink', x: p.x, y: p.y + 45, who: p.side });
                p.x = clampX(q.x + (q.x >= p.x ? 52 : -52)); p.y = q.st === 'hit' ? q.y : 0; p.vx = p.vy = 0; face(p, q);
                S.ev.push({ k: 'blink', x: p.x, y: p.y + 45, who: p.side });
            }
            for (const [i, s] of (m.sp || []).entries()) if (s.at === p.t) spawn(S, p, q, i, s);
            if (grounded(p)) p.vx *= 0.88;
        } else if (p.st === 'hit') {
            if (p.stun > 0) p.stun--;
            if (grounded(p) && p.vy <= 0) { p.vx *= 0.86; if (p.stun <= 0) { if (p.hp <= 0) set(p, 'ko'); else set(p, 'idle'); } }
        } else if (p.st === 'down') {
            p.vx *= 0.85; p.inv = 2;
            if (p.hp <= 0) set(p, 'ko');
            else if (p.t >= 32) { set(p, 'idle'); p.inv = 16; p.cmb = p.cdm = 0; }
        } else if (p.st === 'gstun' || p.st === 'broken' || p.st === 'ko') p.vx *= 0.84;

        p.x += p.vx;
        if (p.y > 0 || p.vy > 0) {
            const hang = p.st === 'dash' ? 0 : p.st === 'hit' ? 0.6 + p.cmb * 0.018 : GRAV;
            p.vy -= hang; p.y += p.vy;
            if (p.y <= 0) {
                p.y = 0; p.jmp = 0; p.adash = 0;
                const fall = p.vy; p.vy = 0;
                if (p.st === 'hit' || p.st === 'ko') {
                    S.ev.push({ k: 'land', x: p.x, y: 0, v: fall });
                    if (p.st === 'hit') set(p, 'down');
                } else if (p.st === 'jump' || (p.st === 'atk' && 'a1 a2'.includes(p.mv))) set(p, 'idle');
            }
        }
        // Hai người không được cách nhau quá xa để luôn nằm trong một màn hình
        const lim = q.x + (p.x > q.x ? FAR : -FAR);
        if (Math.abs(p.x - q.x) > FAR) p.x = lim;
        p.x = clampX(p.x);
    }

    function separate(a, b) {
        if (Math.abs(a.y - b.y) > 70 || [a, b].some((p) => p.st === 'dash' || p.st === 'down' || p.st === 'ko')) return;
        const d = b.x - a.x, gap = BODY * 2 - 6;
        if (Math.abs(d) >= gap) return;
        const s = d === 0 ? (a.dir > 0 ? 1 : -1) : d > 0 ? 1 : -1, k = (gap - Math.abs(d)) / 2;
        a.x = clampX(a.x - s * k); b.x = clampX(b.x + s * k);
    }

    // ==================== TRÚNG ĐÒN ====================

    function hits(S, p, q) {
        if (p.st !== 'atk') return;
        const m = move(p);
        for (const [i, h] of (m.h || []).entries()) {
            if (p.t < h.a || p.t > h.b) continue;
            if (h.n ? (p.t - h.a) % h.n : p.hm & (1 << i)) continue;
            const x0 = p.x + p.dir * h.x0, x1 = p.x + p.dir * h.x1;
            if (Math.max(x0, x1) < q.x - BODY || Math.min(x0, x1) > q.x + BODY || p.y + h.y1 < q.y || p.y + h.y0 > q.y + TALL) continue;
            if (!hurt(S, p, q, h, p.x, p.dir, m)) continue;
            p.hm |= 1 << i; p.con = 1;
            if (h.lock && q.st === 'hit') { p.mv = 'xr'; p.t = 0; p.hm = 0; p.vx = 0; q.vx = 0; q.vy = 0; q.stun = 90; return; }
        }
    }

    /** Trả về true nếu chạm (kể cả bị đỡ) */
    function hurt(S, p, q, h, fromX, dir, m) {
        if (q.inv > 0 && !(m.k === 'xr' && q.st === 'hit') || q.st === 'down' || q.st === 'ko' || q.hp <= 0 || S.ph !== 'fight') return false;
        const qm = q.st === 'atk' ? move(q) : null, c = F[p.c], x = q.x - dir * 8, y = q.y + 50;
        if (qm && qm.ctr && q.t >= qm.ctr[0] && q.t <= qm.ctr[1] && !m.sup) {
            q.mv = 'cx'; q.t = 0; q.hm = 0; q.con = 0; q.inv = 12; S.stop = 14;
            S.ev.push({ k: 'counter', x, y, who: q.side });
            return true;
        }
        if ((q.st === 'guard' || q.st === 'gstun') && !h.nog && (fromX - q.x) * q.dir >= 0) {
            const raw = h.dmg * c.pw;
            q.hp = Math.max(1, q.hp - raw * (h.chip || 0.08)); q.gd -= raw * 0.95; q.en = Math.min(EN_MAX, q.en + raw * 0.05); p.en = Math.min(EN_MAX, p.en + raw * 0.05);
            q.vx = dir * Math.min(9, 3 + Math.abs(h.kx) * 0.5); S.stop = 3;
            if (q.gd <= 0) { q.gd = 0; q.stun = 80; set(q, 'broken'); S.stop = 14; S.ev.push({ k: 'break', x, y, who: q.side }); }
            else { q.stun = 12; set(q, 'gstun'); S.ev.push({ k: 'block', x, y, who: q.side }); }
            return true;
        }
        const arm = qm && qm.arm && q.t >= qm.arm[0] && q.t <= qm.arm[1] && !m.sup;
        const scale = Math.max(m.sup || m.k === 'xr' ? 0.45 : 0.22, 1 - q.cmb * 0.075), dmg = h.dmg * c.pw * scale * (arm ? 0.6 : 1);
        q.hp = Math.max(0, q.hp - dmg); q.cmb++; q.cdm += dmg;
        if (!m.sup && m.k !== 'xr') p.en = Math.min(EN_MAX, p.en + dmg * 0.2);
        q.en = Math.min(EN_MAX, q.en + dmg * 0.16);
        if (h.heal) p.hp = Math.min(c.hp, p.hp + dmg * h.heal);
        S.stop = h.big ? 9 : h.n || h.iv ? 3 : 6;
        S.ev.push({ k: 'hit', x, y, who: p.side, big: h.big ? 1 : 0, d: Math.round(dmg), n: q.cmb, dir });
        if (arm && q.hp > 0) return true;
        q.stun = Math.max(8, h.st - Math.floor(q.cmb * 0.5));
        q.vx = dir * h.kx; q.dir = -dir;
        const air = q.y > 0;
        q.vy = h.ky || (air ? 4.5 : 0);
        if (q.vy > 0) q.y = Math.max(q.y, 0.01); else if (!air) q.vy = 0;
        if (q.hp <= 0) { q.vy = 9; q.y = Math.max(q.y, 0.01); q.vx = dir * 8; q.stun = 60; }
        set(q, 'hit');
        // Chuỗi quá dài thì văng ra và được miễn thương, không ai bị đánh tới chết trong một lần
        if (q.cmb >= MAX_COMBO && m.k !== 'xr' && !m.sup) { q.vx = dir * 12; q.vy = 9; q.y = Math.max(q.y, 0.01); q.inv = 50; }
        return true;
    }

    // ==================== VẬT BAY ====================

    function spawn(S, p, q, i, s) {
        if (S.shots.length > 40) return;
        S.shots.push({ id: ++S.id, o: p.side, c: p.c, m: p.mv, i, d: p.dir, t: 0, n: s.hits || 1, cd: 0, dead: 0,
            x: s.aim ? clampX(q.x + s.x) : p.x + p.dir * s.x, y: s.aim ? 0 : p.y + s.y, vx: p.dir * s.vx, vy: s.vy });
        S.ev.push({ k: 'shot', x: p.x, y: p.y + 50, who: p.side, look: s.look });
    }
    const def = (o) => F[o.c].m[o.m].sp[o.i];
    const live = (o, s) => o.t >= (s.wait || 0) && (!s.col || o.t <= s.wait + 9);

    function shots(S) {
        for (const o of S.shots) {
            const s = def(o), q = S.p[1 - o.o];
            o.t++;
            if (o.cd > 0) o.cd--;
            if (s.follow && o.t < s.wait - 12) o.x += Math.max(-3.2, Math.min(3.2, q.x + s.x * 0.5 - o.x));
            if (s.g) o.vy -= s.g;
            if (s.ax) o.vx += o.d * s.ax;
            if (s.back) o.vx -= o.d * 26 / s.back;
            if (s.home) { const dy = q.y + 45 - o.y; o.vy += Math.max(-s.home, Math.min(s.home, dy * 0.02)); o.vy *= 0.97; }
            o.x += o.vx; o.y += o.vy;
            if (o.t > (s.wait || 0) + s.life || Math.abs(o.x) > WALL + 160 || (o.y < 4 && s.g)) { o.dead = 1; if (s.g) S.ev.push({ k: 'boom', x: o.x, y: 10, r: s.r, look: s.look }); continue; }
            if (!live(o, s) || o.cd > 0) continue;
            if (Math.abs(o.x - q.x) > s.r + BODY || (!s.col && (o.y + s.r < q.y || o.y - s.r > q.y + TALL)) || (s.col && q.y > 330)) continue;
            const m = F[o.c].m[o.m], side = s.col ? (q.x >= S.p[o.o].x ? 1 : -1) : s.kx < 0 && !s.vx ? (q.x >= o.x ? 1 : -1) : o.vx < 0 || (!o.vx && o.d < 0) ? -1 : 1;
            if (!hurt(S, S.p[o.o], q, s, S.p[o.o].x, side, m)) continue;
            o.cd = s.iv || 12;
            if (--o.n <= 0) { o.dead = 1; S.ev.push({ k: 'boom', x: o.x, y: s.col ? 40 : o.y, r: s.r, look: s.look }); }
        }
        // Hai vật bay chạm nhau thì triệt tiêu; tuyệt chiêu quét sạch chiêu thường
        for (let i = 0; i < S.shots.length; i++) for (let j = i + 1; j < S.shots.length; j++) {
            const a = S.shots[i], b = S.shots[j];
            if (a.o === b.o || a.dead || b.dead) continue;
            const s = def(a), r = def(b);
            if (s.col || r.col || Math.abs(a.x - b.x) > s.r + r.r || Math.abs(a.y - b.y) > s.r + r.r) continue;
            if (!s.sup || r.sup) a.dead = 1;
            if (!r.sup || s.sup) b.dead = 1;
            S.ev.push({ k: 'boom', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: 20, look: s.look });
        }
        S.shots = S.shots.filter((o) => !o.dead);
    }

    /** Dấu vân tay của trạng thái, để hai máy so xem có còn khớp nhau không */
    function hash(S) {
        let h = 2166136261;
        const mix = (v) => { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619); };
        mix(S.f); mix(S.time); mix(S.rd); mix(S.shots.length);
        for (const p of S.p) for (const k of ['x', 'y', 'vx', 'vy', 'hp', 'en', 'gd', 't', 'stun', 'wins']) mix(p[k]);
        for (const o of S.shots) { mix(o.x); mix(o.y); }
        return h >>> 0;
    }

    E.FightSim = { K, create, clone, step, hash, def, live, move, C: { WALL, ROUND, WINS, INTRO, KO, SUB_FULL, EN_MAX, GUARD_MAX, TALL } };
})(window.Eclipse = window.Eclipse || {});
