/* ============================================================================
 * FightArt — Vẽ võ sĩ nhìn ngang có khớp tay chân, vũ khí và hình các chiêu
 * ----------------------------------------------------------------------------
 * Mỗi võ sĩ được vẽ lên khung nhỏ rồi phóng to không làm mịn, để cùng chất pixel với phần đầu.
 * Góc 0 = chĩa xuống đất, dương = ra phía trước. Góc vũ khí: 0 = chĩa thẳng ra trước, dương = lên trên.
 * ========================================================================== */
(function (E) {
    'use strict';
    const TAU = Math.PI * 2, PX = 2.6, W = 128, H = 96, FX = 56, FY = 84;
    // Vùng đầu trên hình có sẵn (tỉ lệ 0–1) và trang phục
    const LOOK = {
        ash_knight: { head: [0.1, 0, 0.8, 0.37], body: '#4a5468', trim: '#ff8a3a', limb: '#242c3a', hand: '#8c2420', cape: '#8c2420' },
        storm_weaver: { head: [0.14, 0, 0.74, 0.36], body: '#2a4f94', trim: '#e8bc66', limb: '#23407a', hand: '#5fa8ff', cape: '#1c3566' },
        void_ranger: { head: [0.14, 0, 0.74, 0.36], body: '#3a2260', trim: '#e8bc66', limb: '#2a1748', hand: '#7a42c8', cape: '#2a1748' },
        blood_reaper: { head: [0.13, 0, 0.74, 0.36], body: '#6d1326', trim: '#ff7591', limb: '#4c0c1a', hand: '#dc3657', cape: '#8c1830' },
        frost_sentinel: { head: [0.06, 0, 0.88, 0.4], body: '#34708f', trim: '#c9faff', limb: '#24506a', hand: '#72edff' },
        necromancer: { head: [0.14, 0, 0.74, 0.4], body: '#22222e', trim: '#70dd78', limb: '#181820', hand: '#7a42c8', cape: '#2c1f46' },
        starcaller: { head: [0.15, 0, 0.8, 0.54], body: '#8a4530', trim: '#f7cb76', limb: '#5c3022', hand: '#cca370', cape: '#6b3426' },
        tide_warden: { head: [0.06, 0, 0.88, 0.45], body: '#2a8f8a', trim: '#f7cb76', limb: '#1c6068', hand: '#45dfce' },
        razor_dancer: { head: [0.2, 0, 0.62, 0.5], body: '#b0568c', trim: '#ffd6ea', limb: '#6a3a66', hand: '#ff9ace' },
        thorn_seer: { head: [0.1, 0, 0.7, 0.48], body: '#5c8a3a', trim: '#f7cb76', limb: '#46552e', hand: '#a6e469', cape: '#3e5a2a' },
        sun_lancer: { head: [0.12, 0, 0.56, 0.5], body: '#c89a45', trim: '#fff1b8', limb: '#8c6a34', hand: '#ffd367', cape: '#a8742c' },
        chronist: { head: [0.1, 0, 0.8, 0.46], body: '#6a55b8', trim: '#f7cb76', limb: '#453a80', hand: '#cbb8ff', cape: '#4c3f92' },
        hex_gunner: { head: [0.12, 0.05, 0.72, 0.47], body: '#6484ae', trim: '#e9b75c', limb: '#3e4a64', hand: '#141a26' },
        raven_shinobi: { head: [0.18, 0.05, 0.54, 0.5], body: '#201e2e', trim: '#ff3b4e', limb: '#16141f', hand: '#efc6a4', cape: '#1a1826' },
        null_hunter: { head: [0.12, 0, 0.76, 0.54], body: '#2a2a3a', trim: '#9a7fb8', limb: '#f2ecdc', hand: '#efc6a4' },
        hon_heno: { head: [0.14, 0.05, 0.72, 0.56], body: '#232434', trim: '#f7cb76', limb: '#1a1a28', hand: '#efc6a4', tie: '#ffffff' }
    };

    // [hạ người, nghiêng, tay trước ×2, tay sau ×2, chân trước ×2, chân sau ×2, vũ khí, xoay cả người]
    const P = {
        idle: [4, 0.14, 0.75, 1.75, 0.35, 1.4, 0.45, -0.05, -0.4, -0.65, 0.75, 0],
        walkA: [2, 0.16, 0.9, 1.7, -0.1, 0.9, 0.65, 0.3, -0.5, -1.0, 0.6, 0],
        walkB: [0, 0.16, 0.6, 1.5, 0.5, 1.4, -0.15, -0.9, 0.15, 0.1, 0.7, 0],
        jump: [0, 0.1, 1.5, 2.4, -0.7, 0.3, 1.0, -0.6, -0.1, -1.1, 1.0, 0],
        fall: [0, 0.05, 1.9, 2.6, -1.6, -1.9, 0.5, -0.1, -0.5, -0.9, 1.2, 0],
        guard: [9, -0.05, 1.5, 2.8, 1.2, 2.5, 0.8, -0.15, -0.55, -0.85, 1.55, 0],
        dash: [10, 0.75, -0.9, -0.4, -1.1, -0.7, 1.2, 0.2, -1.1, -1.4, 3.0, 0],
        hit: [3, -0.4, 0.5, 1.2, -0.5, -0.1, 0.5, 0.05, -0.1, -0.5, -0.5, 0],
        flung: [0, -0.3, 1.8, 2.2, -1.4, -1.0, 0.9, 0.5, 0.3, -0.2, -0.6, -1.15],
        down: [0, 0, 2.7, 2.9, 0.5, 0.3, 0.25, 0.1, -0.1, 0.05, -1.5, -1.55],
        broken: [8, 0.5, 0.2, 0.3, -0.1, 0.1, 0.6, -0.4, -0.3, -0.7, -1.2, 0],
        win: [0, -0.08, 2.7, 3.0, 0.3, 1.9, 0.2, 0.05, -0.2, -0.25, 1.6, 0],
        slash0: [5, -0.15, 2.7, 3.4, 0.6, 1.4, 0.5, -0.1, -0.5, -0.8, 2.3, 0], slash1: [8, 0.45, 1.2, 1.35, -0.7, -0.2, 0.85, 0.0, -0.75, -0.95, -0.45, 0],
        thrust0: [7, 0.0, -0.7, 0.9, 1.1, 1.8, 0.4, -0.2, -0.5, -0.8, 0.1, 0], thrust1: [10, 0.55, 1.55, 1.6, -1.2, -0.9, 1.05, 0.05, -0.95, -1.15, 0.02, 0],
        upper0: [14, 0.5, 0.1, 0.5, -0.4, 0.3, 0.9, -0.4, -0.5, -1.1, -1.1, 0], upper1: [0, -0.15, 2.5, 2.8, -0.5, 0.2, 0.4, 0.0, -0.5, -0.7, 1.75, 0],
        over0: [2, -0.3, 3.1, 3.7, 2.7, 3.3, 0.6, -0.1, -0.5, -0.8, 2.7, 0], over1: [13, 0.7, 1.0, 1.1, 0.8, 1.1, 1.0, -0.05, -0.9, -1.1, -0.75, 0],
        sweep0: [18, 0.2, -0.4, 0.4, 0.8, 1.5, 0.9, -0.7, -0.7, -1.5, -0.5, 0], sweep1: [22, 0.5, 0.95, 1.1, -0.8, -0.5, 1.3, 1.2, -0.7, -1.6, -0.55, 0],
        cast0: [6, -0.1, 0.2, 1.4, 0.2, 1.4, 0.5, -0.1, -0.5, -0.8, 1.2, 0], cast1: [6, 0.3, 1.5, 1.6, 1.4, 1.5, 0.85, 0.05, -0.7, -0.95, 0.9, 0],
        raise0: [10, 0.2, 0.6, 1.2, 0.4, 1.1, 0.6, -0.3, -0.5, -0.9, 0.4, 0], raise1: [0, -0.12, 2.8, 3.1, 2.4, 2.9, 0.35, 0.0, -0.45, -0.6, 1.6, 0]
    };
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) * (1 - t));

    /** Dáng người từ trạng thái trận đấu */
    function pose(p, time, over) {
        const t = p.t;
        if (over === 'win') return mix(P.idle, P.win, 1);
        switch (p.st) {
            case 'jump': return mix(P.jump, P.fall, ease((6 - p.vy) / 12));
            case 'guard': case 'gstun': return P.guard;
            case 'dash': return p.ddir === p.dir ? P.dash : mix(P.dash, P.hit, 0.8);
            case 'hit': return p.y > 4 ? P.flung : mix(P.hit, P.idle, Math.max(0, Math.min(1, 1 - p.stun / 14)));
            case 'ko': return p.y > 4 ? P.flung : P.down;
            case 'down': return t < 24 ? P.down : mix(P.down, P.idle, (t - 24) / 9);
            case 'broken': { const q = P.broken.slice(); q[1] += Math.sin(time * 9) * 0.12; return q; }
            case 'atk': {
                const m = E.FightSim.move(p), h = m.h && m.h[0], on = h ? h.a : (m.sp ? m.sp[0].at : 8);
                if (m.an === 'guard') return P.guard;
                if (m.an === 'spin') { const q = mix(P.slash1, P.thrust1, 0.5 + 0.5 * Math.sin(t * 0.9)); q[10] = t * 0.85; return q; }
                const a = P[m.an + '0'], b = P[m.an + '1'];
                if (t < on - 1) return mix(P.idle, a, ease(t / Math.max(1, on - 2)));
                const last = m.h ? m.h[m.h.length - 1].b : m.sp[m.sp.length - 1].at + 5;
                if (t <= last + 2) return mix(a, b, ease((t - on + 2) / 3));
                return mix(b, P.idle, ease((t - last - 2) / Math.max(4, m.d - last - 2)));
            }
            default: {
                if (Math.abs(p.vx) > 1) { const k = Math.sin(p.x * 0.06 * p.dir), q = mix(P.walkB, P.walkA, Math.abs(k)); if (k < 0) { [q[6], q[8]] = [q[8], q[6]]; [q[7], q[9]] = [q[9], q[7]]; } return q; }
                const q = P.idle.slice(), b = Math.sin(time * 4.5 + p.side); q[0] += b * 1.2; q[2] += b * 0.05; q[10] += b * 0.04; return q;
            }
        }
    }

    const cans = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; });

    function limb(c, x, y, a1, a2, l1, l2, w, ink, end) {
        const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1, ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
        for (const [d, s] of [[2, '#0d0c16'], [0, ink]]) { c.strokeStyle = s; c.lineWidth = w + d; c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(ex, ey); c.stroke(); }
        if (end) { c.fillStyle = '#0d0c16'; c.fillRect(ex - 2.5, ey - 2.5, 5, 5); c.fillStyle = end; c.fillRect(ex - 1.6, ey - 1.6, 3.2, 3.2); }
        return [ex, ey];
    }

    /** Vũ khí, gốc tọa độ ở bàn tay, trục x chĩa ra trước */
    function weapon(c, kind, col, acc, len) {
        const poly = (pts, fill, line) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = 1; c.stroke(); } };
        const rod = (a, b, w, ink) => { c.fillStyle = '#0d0c16'; c.fillRect(a, -w / 2 - 0.8, b - a, w + 1.6); c.fillStyle = ink; c.fillRect(a, -w / 2, b - a, w); };
        const gem = (x, r, ink) => { c.fillStyle = '#0d0c16'; c.beginPath(); c.arc(x, 0, r + 1, 0, TAU); c.fill(); c.fillStyle = ink; c.beginPath(); c.arc(x, 0, r, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillRect(x - r * 0.4, -r * 0.5, 1.2, 1.2); };
        switch (kind) {
            case 'great': rod(-4, 3, 2, '#6b4630'); poly([3, -5, 5, -5, 5, 5, 3, 5], acc); poly([5, -3, len - 5, -3.4, len, 0, len - 5, 3.4, 5, 3], '#ffd0a0', '#7a2a14'); poly([6, -1, len - 6, -1, len - 6, 1, 6, 1], col); break;
            case 'katana': rod(-4, 3, 1.6, '#2a2233'); poly([3, -2.6, 4.4, -2.6, 4.4, 2.6, 3, 2.6], '#e8bc66'); poly([4, -1.3, len - 3, -1.8, len, 0.6, 4, 1.2], '#eef2ff', '#575c78'); break;
            case 'scythe': rod(-9, len - 3, 1.8, '#5a3a40'); poly([len - 5, -1, len - 2, -10, len - 14, -17, len - 26, -16, len - 14, -12, len - 8, -4], '#ffe3ea', col); break;
            case 'hammer': rod(-6, len - 4, 2, '#6a7f8c'); poly([len - 9, -8, len + 2, -8, len + 2, 8, len - 9, 8], '#9fefff', '#1c4a60'); poly([len - 6, -8, len - 3, -8, len - 3, 8, len - 6, 8], '#e8fdff'); break;
            case 'spear': case 'trident': rod(-14, len - 6, 1.7, kind === 'spear' ? '#c8944a' : '#c9a35c'); if (kind === 'spear') poly([len - 9, -4, len + 4, 0, len - 9, 4, len - 6, 0], '#fff5c8', '#b0761c'); else { for (const y of [-4.5, 0, 4.5]) poly([len - 7, y - 1, len + (y ? 1 : 4), y, len - 7, y + 1], '#d8fffa', '#1c6068'); poly([len - 8, -5.5, len - 6, -5.5, len - 6, 5.5, len - 8, 5.5], '#e8bc66'); } break;
            case 'staff': case 'skull': case 'orb': rod(-12, len - 5, 1.8, '#a8794a'); if (kind === 'skull') { gem(len - 1, 4, '#e9eadb'); c.fillStyle = '#1a2a1c'; c.fillRect(len - 2, -2, 1.6, 1.6); c.fillRect(len + 1, -2, 1.6, 1.6); } else gem(len - 1, 3.6, col); break;
            case 'bow': c.strokeStyle = '#0d0c16'; c.lineWidth = 3.4; c.beginPath(); c.arc(-6, 0, 14, -1.15, 1.15); c.stroke(); c.strokeStyle = col; c.lineWidth = 1.8; c.stroke(); poly([0, -12.6, 0, 12.6], null, '#efe4ff'); rod(-2, len - 8, 1, acc); break;
            case 'twin': c.lineCap = 'round'; for (const s of [-1, 1]) { c.strokeStyle = '#fff1fa'; c.lineWidth = 2.6; c.beginPath(); c.arc(len * 0.36, s * 3, len * 0.5, s * 0.2, s * 2, s < 0); c.stroke(); c.strokeStyle = col; c.lineWidth = 1.2; c.stroke(); } break;
            case 'clock': rod(0, len - 4, 1.8, '#f7cb76'); poly([len - 8, -3.6, len + 2, 0, len - 8, 3.6], '#e8dcff', col); gem(0, 3, '#f7cb76'); break;
            case 'gun': poly([-8, -5, 8, -5, 8, 5, -8, 5], '#59697c', '#121824'); for (const y of [-3.2, 0, 3.2]) { c.save(); c.translate(0, y); rod(8, len - 2, 1.4, y ? '#b9cad9' : '#8fa2b4'); c.restore(); } poly([len - 6, -5, len - 3.6, -5, len - 3.6, 5, len - 6, 5], '#8a6a3a'); break;
            case 'chain': for (let i = 0; i < 3; i++) { rod(i * len / 3 + 1, (i + 1) * len / 3 - 2, 2.4, '#b8342f'); c.fillStyle = '#e2c06a'; c.fillRect(i * len / 3 + 1, -1.6, 1.6, 3.2); } poly([len - 3, -2.4, len + 5, 0, len - 3, 2.4], '#dbe7de'); break;
            case 'cane': rod(-3, len - 3, 1.8, '#2c2434'); gem(-3, 3, '#ffcf3f'); poly([len - 5, -1.6, len, -1.6, len, 1.6, len - 5, 1.6], '#ffe68a'); break;
        }
    }

    /** o: { white: nháy trắng, alpha, ghost: bóng mờ, over: 'win' } */
    function draw(ctx, sprites, p, time, o = {}) {
        const L = LOOK[p.c] || LOOK.ash_knight, k = E.CLASS_MAP[p.c], f = E.FightData.F[p.c], cv = cans[p.side], c = cv.getContext('2d');
        const q = pose(p, time, o.over), len = Math.max(16, f.r / PX - 13);
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
        c.lineCap = 'round'; c.lineJoin = 'round';
        const leg = 9.5, hipY = -(leg * 2 - q[0] * 0.55) , torso = 12;
        c.translate(FX, FY);
        if (q[11]) { c.translate(0, p.y > 4 ? -16 : -5); c.rotate(q[11]); c.translate(0, p.y > 4 ? 16 : 12); }
        const hx = 0, hy = hipY, nx = hx + Math.sin(q[1]) * torso, ny = hy - Math.cos(q[1]) * torso;
        const sx = nx - Math.sin(q[1]) * 2, sy = ny + 2.5;
        if (L.cape) {
            const sway = Math.sin(time * 5 + p.side) * 1.5 - Math.max(-9, Math.min(9, p.vx * p.dir * 0.9)), lift = Math.max(-6, Math.min(9, -p.vy * 0.8));
            c.fillStyle = '#0d0c16'; c.beginPath(); c.moveTo(nx + 3, ny); c.lineTo(nx - 5, ny + 1); c.lineTo(hx - 11 + sway, hy + 11 - lift); c.lineTo(hx + 1 + sway * 0.4, hy + 10); c.fill();
            c.fillStyle = L.cape; c.beginPath(); c.moveTo(nx + 2, ny + 1); c.lineTo(nx - 4, ny + 2); c.lineTo(hx - 9.5 + sway, hy + 9.5 - lift); c.lineTo(hx + sway * 0.4, hy + 9); c.fill();
        }
        limb(c, sx - 2, sy, q[4], q[5], 6.5, 6.5, 3, L.body, L.hand);
        limb(c, hx - 1.5, hy, q[8], q[9], leg, leg, 3.8, L.limb, '#14121e');
        limb(c, hx + 1.5, hy, q[6], q[7], leg, leg, 3.8, L.limb, '#14121e');
        // Thân
        for (const [d, s] of [[2, '#0d0c16'], [0, L.body]]) { c.strokeStyle = s; c.lineWidth = 9 + d; c.beginPath(); c.moveTo(hx, hy - 1.5); c.lineTo(nx, ny + 3); c.stroke(); }
        c.strokeStyle = L.trim; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx - 4, hy - 1); c.lineTo(hx + 5, hy - 1.6); c.stroke();
        if (L.tie) { c.strokeStyle = L.tie; c.lineWidth = 3; c.beginPath(); c.moveTo(nx + 2.5, ny + 3); c.lineTo(hx + 3, hy - 4); c.stroke(); }
        c.strokeStyle = L.trim; c.lineWidth = 1.2; c.beginPath(); c.moveTo(nx + 3.4, ny + 2); c.lineTo(hx - 2, hy - 3); c.stroke();
        // Đầu
        const spr = sprites.get('class_' + p.c);
        if (spr) {
            const [x, y, w, h] = L.head, hw = 21 * Math.min(1.18, w / 0.72), hh = hw * (h * spr.height) / (w * spr.width);
            c.save(); c.translate(nx + 1.5, ny + 3); c.rotate(q[1] * 0.45); c.imageSmoothingEnabled = false;
            c.drawImage(spr, x * spr.width, y * spr.height, w * spr.width, h * spr.height, -hw / 2, -hh, hw, hh); c.restore();
        }
        const [ex, ey] = limb(c, sx + 1, sy, q[2], q[3], 6.5, 6.5, 3.2, L.body, null);
        c.save(); c.translate(ex, ey); c.rotate(-q[10]); weapon(c, f.w, k.color, k.accent, len); c.restore();
        c.fillStyle = '#0d0c16'; c.fillRect(ex - 2.7, ey - 2.7, 5.4, 5.4); c.fillStyle = L.hand; c.fillRect(ex - 1.8, ey - 1.8, 3.6, 3.6);
        if (o.white || o.ghost) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = o.ghost || 'rgba(255,255,255,' + o.white + ')'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }

        ctx.save(); ctx.translate(p.x + (o.dx || 0), -p.y); ctx.scale(p.dir, 1); ctx.globalAlpha *= o.alpha ?? 1; ctx.imageSmoothingEnabled = false;
        ctx.drawImage(cv, -FX * PX, -FY * PX - 4, W * PX, H * PX); ctx.restore();
    }

    // ==================== VẬT BAY VÀ CHIÊU ====================

    const glowCache = new Map();
    /** Quầng sáng dựng sẵn một lần cho mỗi màu */
    function glow(ctx, x, y, r, col, a = 1) {
        let g = glowCache.get(col);
        if (!g) {
            g = document.createElement('canvas'); g.width = g.height = 64;
            const c = g.getContext('2d'), q = c.createRadialGradient(32, 32, 0, 32, 32, 32);
            q.addColorStop(0, col + 'ff'); q.addColorStop(0.35, col + '88'); q.addColorStop(1, col + '00'); c.fillStyle = q; c.fillRect(0, 0, 64, 64);
            glowCache.set(col, g);
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= a; ctx.drawImage(g, x - r, y - r, r * 2, r * 2); ctx.restore();
    }
    const poly = (c, pts, fill, line, w = 2) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } };
    const disk = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
    const ring = (c, x, y, r, s, w) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.stroke(); };
    const TINT = { fire: '#ff7a2e', bolt: '#7fc4ff', lightning: '#9fd4ff', arrow: '#b875ff', hole: '#8a4dff', crescent: '#ff5a86', ice: '#8ff2ff', icicle: '#8ff2ff', skull: '#7bff8a', bone: '#d9e8c8', soul: '#70dd78', star: '#ffd36a', meteor: '#ff9a45',
        spear_tide: '#45dfce', water: '#4fd8f0', seed: '#a6e469', root: '#86c04a', garden: '#a6e469', spear_sun: '#ffd367', sun: '#ffd367', clock: '#b79bff', clockzone: '#b79bff', bullet: '#ffd27a', bullets: '#ffb648', grenade: '#ffb060', rocket: '#ff8a3a',
        katon: '#ff7a2e', crow: '#c4163a', blackfire: '#d01f44', chain: '#7dffb0', cash: '#4fc878', gold: '#ffcf3f' };

    function flame(c, x, y, w, h, time, cols, n = 5) {
        for (let j = 0; j < cols.length; j++) for (let i = 0; i < n; i++) {
            const k = n < 2 ? 0 : (i / (n - 1) - 0.5) * 2, hh = h * (1 - 0.55 * Math.abs(k)) * (0.78 + 0.24 * Math.sin(time * 17 + i * 2.3 + j)) * (1 - j * 0.28), px = x + k * w * 0.72 * (1 - j * 0.2), ww = w * 0.42 * (1 - j * 0.24);
            c.fillStyle = cols[j]; c.beginPath(); c.moveTo(px - ww, y); c.quadraticCurveTo(px - ww, y - hh * 0.5, px + Math.sin(time * 11 + i) * w * 0.16, y - hh); c.quadraticCurveTo(px + ww, y - hh * 0.5, px + ww, y); c.fill();
        }
    }
    /** Tia sét gãy khúc, đổi hình vài lần mỗi giây */
    function zap(c, x0, y0, x1, y1, amp, col, seed) {
        const pts = [x0, y0], n = 9;
        for (let i = 1; i < n; i++) { const r = Math.sin(seed * 12.9 + i * 78.2) * 43758.5, k = (r - Math.floor(r) - 0.5) * 2 * amp; pts.push(x0 + (x1 - x0) * i / n + k, y0 + (y1 - y0) * i / n); }
        pts.push(x1, y1); poly(c, pts, null, col, 9); poly(c, pts, null, '#ffffff', 3.5);
    }

    /** o: vật bay trong trận, s: thông số của nó */
    function shot(c, o, s, time, low) {
        const col = TINT[s.look] || '#ffffff', r = s.r, on = E.FightSim.live(o, s), y = -o.y;
        c.save();
        if (s.col) { strike(c, o, s, time, col, on, low); c.restore(); return; }
        c.translate(o.x, y);
        if (!low) glow(c, 0, 0, r * 2.3, col, on ? 0.75 : 0.35);
        const A = E.ClassArt, dir = o.vx < 0 || (!o.vx && o.d < 0) ? -1 : 1, spin = time * 14;
        const old = (shape, extra) => { c.scale(1.35, 1.35); A.projectile(c, { shape, weaponId: '', life: 2 - o.t / 60, maxLife: 2, radius: 9, distTraveled: 99, explodeRadius: 0, color: col, ...extra }, low); };
        if (!['hole', 'soul', 'garden', 'water', 'blackfire', 'fire'].includes(s.look)) c.rotate(Math.atan2(-o.vy, o.vx || o.d));
        switch (s.look) {
            case 'fire': c.scale(dir, 1); flame(c, 0, 30, r * 1.1, r * 2.9, time, ['#d63a12', '#ff8a2e', '#ffe08a']); break;
            case 'water': { c.scale(dir, 1); const h = r * 1.5, b = Math.min(y * -1, r * 1.3); c.fillStyle = '#1c7fa8'; c.beginPath(); c.moveTo(-r * 1.7, b); c.quadraticCurveTo(-r * 0.4, -h * 0.4, r * 0.2, -h); c.quadraticCurveTo(r * 1.25, -h * 0.9, r, -h * 0.1); c.quadraticCurveTo(r * 0.5, -h * 0.35, r * 0.55, b); c.fill(); c.strokeStyle = '#8ff4ff'; c.lineWidth = r * 0.13; c.beginPath(); c.moveTo(-r * 1.3, b * 0.6); c.quadraticCurveTo(-r * 0.2, -h * 0.3, r * 0.25, -h * 0.85); c.quadraticCurveTo(r * 1.1, -h * 0.75, r * 0.95, -h * 0.15); c.stroke(); for (let i = 0; i < 6; i++) disk(c, r * (0.9 - i * 0.12) + Math.sin(spin + i) * 5, -h * 0.75 + ((time * 160 + i * 23) % (h * 1.2)), r * 0.07, '#e8ffff'); break; }
            case 'hole': for (let i = 0; i < 3; i++) { c.rotate(time * (3 + i)); c.save(); c.scale(1, 0.5); ring(c, 0, 0, r * (1.2 - i * 0.22), i % 2 ? '#e2b8ff' : '#8a4dff', r * 0.1); c.restore(); } disk(c, 0, 0, r * 0.62, '#07030f'); ring(c, 0, 0, r * 0.64, '#d9a8ff', 3); break;
            case 'blackfire': flame(c, 0, r * 0.75, r, r * 1.9, time, ['#c4163a', '#12060e', '#2c0a22'], 7); break;
            case 'soul': flame(c, 0, r * 0.4, r * 0.5, r * 1.5, time, ['#2f8a48', '#9dffb0'], 3); disk(c, -6, -4, 4, '#06210e'); disk(c, 7, -4, 4, '#06210e'); break;
            case 'garden': for (let i = -3; i <= 3; i++) poly(c, [i * 15 - 6, 24, i * 15 + Math.sin(time * 5 + i) * 5, 24 - r * (on ? 1.25 : 0.4) * (1 - Math.abs(i) * 0.13), i * 15 + 6, 24], i % 2 ? '#5e8a35' : '#86b84a', '#d9ff9a', 1.5); break;
            case 'bolt': disk(c, 0, 0, r * 0.75, '#dff2ff'); for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); zap(c, 0, 0, r * 1.7, 0, 7, '#5fa8ff', Math.floor(time * 20) + i); } break;
            case 'arrow': poly(c, [-44, 0, 16, 0], null, '#d9b8ff', 4); poly(c, [10, -8, 28, 0, 10, 8], '#fff', '#8a4dff', 2); break;
            case 'crescent': c.rotate(s.back ? spin : 0); c.fillStyle = '#ffe3ea'; c.beginPath(); c.arc(-r * 0.3, 0, r * 1.35, -1.25, 1.25); c.quadraticCurveTo(r * 0.55, 0, -r * 0.3 + r * 1.35 * Math.cos(-1.25), r * 1.35 * Math.sin(-1.25)); c.fill(); c.strokeStyle = col; c.lineWidth = 4; c.stroke(); break;
            case 'ice': poly(c, [-r * 1.8, 0, -r * 0.4, -r * 0.7, r * 1.7, 0, -r * 0.4, r * 0.7], '#c9faff', '#3aa6d0', 3); poly(c, [-r, 0, r * 1.2, 0], null, '#ffffff', 3); break;
            case 'skull': c.scale(1, dir); disk(c, 0, 0, r * 0.95, '#e9eadb'); c.fillStyle = '#e9eadb'; c.fillRect(-r * 0.35, r * 0.4, r * 0.9, r * 0.75); disk(c, r * 0.02, -r * 0.05, r * 0.25, '#143018'); disk(c, r * 0.58, -r * 0.05, r * 0.22, '#143018'); disk(c, r * 0.05, -r * 0.05, r * 0.1, '#7bff8a'); break;
            case 'star': c.rotate(spin * 0.6); for (let i = 0; i < 2; i++) { poly(c, [0, -r * 1.3, r * 0.32, -r * 0.32, r * 1.3, 0, r * 0.32, r * 0.32, 0, r * 1.3, -r * 0.32, r * 0.32, -r * 1.3, 0, -r * 0.32, -r * 0.32], i ? '#fff8dc' : '#ffb347'); c.scale(0.6, 0.6); } break;
            case 'spear_tide': case 'spear_sun': c.scale(0.8, 0.8); c.translate(24, 0); A.spear(c, s.look === 'spear_tide' ? 'magnetic_spear' : 'daybreak_pike', time, low, true); break;
            case 'seed': case 'clock': case 'crow': case 'katon': case 'cash': c.scale(1, dir); old(s.look); break;
            case 'bullet': c.scale(1.2, 1.2); old('bullet'); break;
            case 'grenade': c.rotate(spin); disk(c, 0, 0, 13, '#4d6350'); ring(c, 0, 0, 13, '#1a231c', 3); disk(c, 0, 0, 4, Math.sin(time * 40) > 0 ? '#ff4b36' : '#ffd9a0'); break;
            case 'rocket': flame(c, -30, 0, 1, 1, time, ['#ff9a45'], 1); poly(c, [-62 - Math.sin(time * 60) * 9, 0, -26, -9, -26, 9], '#ffb04acc'); poly(c, [-26, -9, 14, -9, 30, 0, 14, 9, -26, 9], '#c8d6e2', '#1b2433', 2.5); poly(c, [14, -9, 30, 0, 14, 9], '#e4553a'); break;
            case 'chain': { const x0 = -Math.min(330, o.t * Math.abs(o.vx)); for (let x = x0; x < 0; x += 15) { c.save(); c.translate(x, Math.sin(x * 0.05 + spin) * 5); c.scale(1, x % 30 ? 0.5 : 0.9); ring(c, 0, 0, 7, '#aebbb4', 3); c.restore(); } poly(c, [-6, -8, 12, -12, 34, 0, 12, 12, -6, 8], '#dbe7de', '#1b2620', 2); break; }
            default: disk(c, 0, 0, r, col);
        }
        c.restore();
    }

    /** Đòn giáng từ trời hoặc trồi từ đất, có vòng báo trước */
    function strike(c, o, s, time, col, on, low) {
        const k = Math.min(1, o.t / s.wait), r = s.r, after = o.t - s.wait;
        c.translate(o.x, 0);
        if (after > 16) return;
        c.save(); c.scale(1, 0.26); c.globalAlpha = 0.35 + 0.5 * k; ring(c, 0, 0, r * 1.25, col, 4); disk(c, 0, 0, r * 1.25 * k, col + '55'); c.restore();
        const fade = after > 0 ? Math.max(0, 1 - after / 16) : 1;
        if (['meteor', 'gold'].includes(s.look)) {
            if (after < 2) { const h = 620 * (1 - k * k); c.save(); c.translate(s.look === 'gold' ? 0 : -h * 0.35, -h - r * 0.5); if (!low) glow(c, 0, 0, r * 2, col, 0.9); if (s.look === 'gold') { c.scale(1, 1); E.ClassArt.gold(c, r * 0.8, time, low); } else { poly(c, [-r * 1.3, -r * 3.2, r * 0.8, -r * 0.4, -r * 0.8, r * 0.3], '#ff8a3a88'); disk(c, 0, 0, r * 0.85, '#7a3018'); disk(c, r * 0.12, r * 0.14, r * 0.6, '#ff7a2e'); disk(c, r * 0.2, r * 0.22, r * 0.32, '#ffe08a'); } c.restore(); return; }
            c.globalAlpha = fade; if (!low) glow(c, 0, -30, r * 3, col, 0.9); ring(c, 0, -14, r * (1 + after * 0.12), '#fff3cf', 6 * fade); if (s.look === 'gold') for (let i = 0; i < 8; i++) disk(c, (i - 3.5) * after * 2.4, -20 - after * (7 - Math.abs(i - 3.5)) + after * after * 0.35, 6, '#ffcf3f'); else flame(c, 0, 0, r, r * 2.2, time, ['#d63a12', '#ff8a2e', '#ffe08a']);
            return;
        }
        if (after < 0) return;
        c.globalAlpha = fade;
        const up = Math.min(1, (after + 1) / 4);
        switch (s.look) {
            case 'lightning': zap(c, Math.sin(o.id) * 60, -720, 0, 0, 34, '#5fa8ff', Math.floor(time * 24) + o.id); zap(c, 30, -400, 0, 0, 24, '#a9dcff', Math.floor(time * 24) + o.id + 9); glow(c, 0, -10, r * 3, col, 1); break;
            case 'icicle': for (const [x, h] of [[-26, 80], [22, 100], [0, 165]]) poly(c, [x - 17, 0, x - 4, -h * up, x + 17, 0], '#bdf6ff', '#3aa6d0', 3); break;
            case 'root': for (const [x, h, b] of [[-22, 95, -18], [20, 120, 14], [0, 160, 8]]) { c.strokeStyle = '#46552e'; c.lineWidth = 13; c.beginPath(); c.moveTo(x, 4); c.quadraticCurveTo(x + b * 2, -h * up * 0.5, x + b, -h * up); c.stroke(); c.strokeStyle = '#a6e469'; c.lineWidth = 4; c.stroke(); } break;
            case 'bone': for (const x of [-20, -7, 7, 20]) { const h = (130 - Math.abs(x) * 1.6) * up; poly(c, [x, 0, x * 1.5, -h * 0.55, x * 1.15, -h], null, '#0d0c16', 13); poly(c, [x, 0, x * 1.5, -h * 0.55, x * 1.15, -h], null, '#e9eadb', 8); } glow(c, 0, -30, r * 2, '#70dd78', 0.6); break;
            case 'clockzone': glow(c, 0, -55, 110, col, 0.7); disk(c, 0, -55, 62, '#2a1f5488'); ring(c, 0, -55, 62, '#e8dcff', 5); poly(c, [0, -55, Math.cos(time * 9) * 48, -55 + Math.sin(time * 9) * 48], null, '#ffd677', 5); poly(c, [0, -55, 0, -92], null, '#fff', 5); break;
            default: glow(c, 0, -40, r * 3, col, 1);
        }
    }

    /** Hiệu ứng gắn với đòn đang tung của võ sĩ */
    function moveFx(c, p, time, low) {
        if (p.st !== 'atk') return;
        const m = E.FightSim.move(p), col = E.CLASS_MAP[p.c].color, acc = E.CLASS_MAP[p.c].accent, f = E.FightData.F[p.c], h = m.h && m.h[0], t = p.t;
        c.save(); c.translate(p.x, -p.y); c.scale(p.dir, 1);
        if (m.fx === 'beam') {
            if (t > 8 && t < 16) glow(c, 60, -58, 30 + t * 6, TINT[m.look], 1);
            if (t >= 14 && t < 80) {
                const w = Math.min(1, (t - 13) / 5) * Math.min(1, (80 - t) / 8), hh = 46 * w * (1 + 0.08 * Math.sin(time * 70)), base = TINT[m.look], L = 800;
                c.globalCompositeOperation = 'lighter';
                for (const [k, s] of [[1.5, base + '44'], [1.05, base + 'aa'], [0.55, '#ffffffdd']]) { c.fillStyle = s; c.beginPath(); c.moveTo(46, -57); c.quadraticCurveTo(80, -57 - hh * k, 140, -57 - hh * k); c.lineTo(L, -57 - hh * k); c.lineTo(L, -57 + hh * k); c.lineTo(140, -57 + hh * k); c.quadraticCurveTo(80, -57 + hh * k, 46, -57); c.fill(); }
                c.globalCompositeOperation = 'source-over';
                for (let i = 0; i < (low ? 5 : 14); i++) { const x = 60 + ((time * 1900 + i * 131) % (L - 90)), y = -57 + Math.sin(i * 4.1) * hh; if (m.look === 'bullets') poly(c, [x, y, x + 46, y], null, '#fff0c0', 5); else if (m.look === 'fire') { flame(c, x, y + 14, 12, 44, time + i, ['#ff5a1f', '#ffd27a'], 2); } else poly(c, [x, y, x + 70, y], null, '#fff7cf', 3); }
            }
        } else if (m.fx === 'nova') {
            const base = TINT[m.look], k = Math.max(0, Math.min(1, (t - 12) / 16)), r = 330 * (1 - (1 - k) * (1 - k)), fade = t > 46 ? Math.max(0, 1 - (t - 46) / 16) : 1;
            if (k > 0) {
                c.globalAlpha = fade; glow(c, 0, -60, r * 1.25, base, 0.55); c.save(); c.beginPath(); c.rect(-900, -900, 1800, 904); c.clip(); disk(c, 0, 0, r, base + '22'); ring(c, 0, 0, r, '#ffffff', 5); ring(c, 0, 0, r * 0.94, base, 8);
                if (m.look === 'ice') for (let i = -5; i <= 5; i++) poly(c, [i * 58 - 24, 0, i * 58 + i * 7, -(150 - Math.abs(i) * 11) * k * (i % 2 ? 0.65 : 1), i * 58 + 24, 0], '#bdf6ffcc', '#3aa6d0', 3);
                else { for (let i = 0; i < 12; i++) { const a = Math.PI + i * Math.PI / 11; poly(c, [Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92], null, '#ffd677', 6); } const a = -Math.PI / 2 + time * 7; poly(c, [0, 0, Math.cos(a) * r * 0.75, -Math.abs(Math.sin(a)) * r * 0.75], null, '#ffffff', 7); }
                c.restore();
            }
        } else if (m.fx === 'spin') {
            if (t > 4 && t < 37) for (let i = 0; i < 3; i++) { c.save(); c.translate(0, -50); c.scale(1, 0.42); c.rotate(-time * 22 + i * 2.1); c.strokeStyle = i ? col : '#ffffff'; c.globalAlpha = 0.85 - i * 0.2; c.lineWidth = 13 - i * 3; c.beginPath(); c.arc(0, 0, f.r * (0.98 - i * 0.12), 0, 1.7); c.stroke(); c.restore(); }
        } else if (m.fx === 'flurry') {
            if (t > 4 && t < 80) for (let i = 0; i < 4; i++) { const s = Math.floor(t / 5) + i * 7, a = Math.sin(s * 91.7) * 3, x = 60 + Math.sin(s * 37.1) * 70, y = -60 + Math.cos(s * 53.3) * 55; c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = 1 - (t % 5) / 6; poly(c, [-150, 0, 0, -8, 150, 0, 0, 8], i % 2 ? '#ffffff' : col); c.restore(); }
            if (t >= 80 && t < 96) { c.save(); c.translate(60, -60); c.rotate(-0.6); c.globalAlpha = 1 - (t - 80) / 16; poly(c, [-420, 0, 0, -26, 420, 0, 0, 26], '#ffffff'); poly(c, [-420, 0, 0, -11, 420, 0, 0, 11], col); c.restore(); }
        } else if (m.fx === 'rush') {
            if (t > 6 && t < 26) { c.globalAlpha = 0.8; poly(c, [-150, -52, 40, -78, 78, -52, 40, -24], col + '66'); poly(c, [-110, -52, 70, -52], null, '#ffffff', 5); for (const y of [-90, -30]) poly(c, [-130, y, 10, y], null, acc, 3); }
        } else if (m.fx === 'counter') { const on = t >= 3 && t <= 28; c.globalAlpha = on ? 0.9 : 0.3; ring(c, 16, -52, 54 + Math.sin(time * 20) * 3, on ? '#c9faff' : col, 6); c.globalAlpha *= 0.25; disk(c, 16, -52, 52, col); }
        else if (h && t >= h.a - 1 && t <= h.b + 5) {
            // Vệt chém hình lưỡi liềm theo từng kiểu đòn
            const k = (t - h.a + 1) / (h.b - h.a + 6), R = f.r * 0.92, arcs = { slash: [-1.9, 0.7], thrust: null, upper: [1.1, -1.9], over: [-2.3, 1.0], sweep: [-1.4, 1.4] }[m.an];
            c.globalAlpha = 1 - k * k;
            if (!arcs) { poly(c, [18, -50, R + 22, -52 - 9 * (1 - k), R + 40, -51, R + 22, -49 + 9 * (1 - k)], '#ffffff'); poly(c, [0, -50, R + 30, -51], null, col, 5 * (1 - k) + 1); }
            else {
                const [a0, a1] = arcs, e = a0 + (a1 - a0) * Math.min(1, k * 1.7 + 0.35), b = a0 + (a1 - a0) * Math.max(0, k * 1.2 - 0.1), cy = m.an === 'sweep' ? -14 : -48, ccw = a1 < a0;
                if (m.an === 'sweep') { c.translate(6, -10); c.scale(1, 0.24); c.translate(-6, -cy); }
                const mid = (b + e) / 2, open = Math.cos((e - b) / 2);
                for (const [w, ink] of [[1, col], [0.45, '#ffffff']]) { const q = (R + 8) * (2 - open) * (1 - 0.42 * w); c.fillStyle = ink; c.beginPath(); c.arc(6, cy, R + 8, b, e, ccw); c.quadraticCurveTo(6 + Math.cos(mid) * q, cy + Math.sin(mid) * q, 6 + Math.cos(b) * (R + 8), cy + Math.sin(b) * (R + 8)); c.fill(); }
            }
        }
        c.restore();
    }

    E.FightArt = { draw, shot, moveFx, glow, ring, disk, poly, flame, TINT };
})(window.Eclipse = window.Eclipse || {});
