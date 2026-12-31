/* FightView — Sân đấu, camera, thanh máu và hiệu ứng của trận đối kháng. Chỉ đọc trạng thái, không đổi luật. */
(function (E) {
    'use strict';
    const TAU = Math.PI * 2, A = E.FightArt, { C, K } = E.FightSim, HP = E.FightData;
    const FONT = '"Segoe UI", system-ui, sans-serif';
    const STAGES = [
        { name: 'ĐỀN NHẬT THỰC', sky: ['#120b24', '#3a1c4a', '#a8433f'], far: '#2a1636', mid: '#1b0f26', floor: ['#4a2c3c', '#1c111d'], line: '#8a4a55', moon: '#ffb36b', kind: 'gate' },
        { name: 'THUNG LŨNG THÁC NƯỚC', sky: ['#081827', '#12405a', '#5fa9a8'], far: '#164052', mid: '#0c2733', floor: ['#2d5258', '#0d1f27'], line: '#5fa9a8', moon: '#e6fff8', kind: 'falls' },
        { name: 'SA MẠC TRẮNG', sky: ['#05060d', '#1a1f33', '#5a6480'], far: '#39415a', mid: '#20263a', floor: ['#c4c8d6', '#5c637a'], line: '#ffffff', moon: '#f3f6ff', kind: 'dunes' },
        { name: 'LÀNG TRONG ĐÊM', sky: ['#0c1028', '#27305e', '#c46a5a'], far: '#1e2549', mid: '#121731', floor: ['#5a4334', '#241a18'], line: '#a87a52', moon: '#ffe0a0', kind: 'village' }
    ];

    class FightView {
        constructor(canvas, g) {
            this.cv = canvas; this.ctx = canvas.getContext('2d'); this.g = g;
            this.bg = null; this.reset();
        }
        reset() { this.parts = []; this.nums = []; this.seen = new Map(); this.shake = 0; this.flash = 0; this.time = 0; this.cam = null; this.lag = [1, 1]; this.ghosts = []; this.combo = [null, null]; this.old = [0, 0]; }
        get low() { return this.g.settings.graphicsQuality === 'low' || this.g.settings.reducedMotion; }

        resize() {
            const q = this.g.settings.graphicsQuality, dpr = Math.min(window.devicePixelRatio || 1, q === 'low' ? 0.8 : q === 'medium' ? 1 : 1.5);
            const w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr);
            if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; this.bg = null; }
            this.W = w; this.H = h; this.u = Math.min(w / 1280, h / 720);
        }

        // ==================== SỰ KIỆN TỪ TRẬN ĐẤU ====================

        /** Tính lại khung cũ có thể báo cùng một sự kiện lần nữa: mỗi sự kiện chỉ diễn một lần */
        event(e, f, S) {
            const key = f + e.k + (e.who ?? '') + (e.look || e.n || '');
            if (this.seen.has(key) || f < this.top - 40) return;
            this.seen.set(key, f); this.top = Math.max(this.top || 0, f);
            if (this.seen.size > 300) for (const [k, v] of this.seen) if (v < f - 90) this.seen.delete(k);
            const a = this.g.audio, y = -(e.y || 0), n = this.low ? 0.45 : 1, burst = (cnt, col, sp, size, up = 0) => { for (let i = 0; i < cnt * n; i++) { const t = Math.random() * TAU, v = sp * (0.3 + Math.random()); this.parts.push({ x: e.x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v - up, l: 0.35 + Math.random() * 0.3, t: 0, r: size * (0.5 + Math.random()), col }); } };
            const own = e.who != null ? E.CLASS_MAP[S.p[e.who].c].color : '#fff';
            switch (e.k) {
                case 'hit': burst(e.big ? 22 : 10, own, e.big ? 620 : 420, e.big ? 7 : 5); this.parts.push({ star: 1, x: e.x, y, l: 0.16, t: 0, r: e.big ? 84 : 52, col: '#ffffff', a: Math.random() * 3 });
                    this.shake = Math.max(this.shake, e.big ? 13 : 5); this.nums.push({ x: e.x + (Math.random() - 0.5) * 36, y: y - 45, t: 0, s: e.d, big: e.big });
                    e.big ? a.playCrit() : a.playSpearHit(); this.combo[e.who] = { n: e.n, d: (e.n > 1 && this.combo[e.who] ? this.combo[e.who].d : 0) + e.d, t: this.time }; break;
                case 'block': burst(8, '#9fe8ff', 340, 4); this.parts.push({ ring: 1, x: e.x, y, l: 0.2, t: 0, r: 44, col: '#9fe8ff' }); a.playSocketUnequip(); break;
                case 'break': burst(30, '#ffd36a', 560, 7); this.shake = 14; this.say(S, e.who, 'VỠ ĐỠ!'); a.playExplosion(); break;
                case 'counter': burst(20, '#c9faff', 520, 6); this.say(S, e.who, 'PHẢN ĐÒN!'); a.playCrit(); break;
                case 'sub': burst(18, '#d9d4c8', 260, 13, 80); this.parts.push({ log: 1, x: e.x, y, vx: 0, vy: -160, l: 0.8, t: 0, r: 20, col: '#a8794a' }); this.say(S, e.who, 'THẾ THÂN'); a.playDash(); break;
                case 'blink': burst(14, own, 260, 9); a.playDash(); break;
                case 'dash': this.parts.push({ ring: 1, flat: 1, x: e.x, y: y + 38, l: 0.25, t: 0, r: 60, col: '#ffffff' }); a.playDash(); break;
                case 'jump': case 'land': for (let i = 0; i < 6 * n; i++) this.parts.push({ x: e.x + (Math.random() - 0.5) * 30, y: -2, vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 60, l: 0.3, t: 0, r: 8, col: '#c9b8a8', soft: 1 }); if (e.v < -9) { this.shake = 6; } break;
                case 'boom': burst(14, A.TINT[e.look] || '#fff', 420, 7); this.parts.push({ ring: 1, x: e.x, y, l: 0.3, t: 0, r: (e.r || 20) * 2.4, col: A.TINT[e.look] || '#fff' }); if (e.r > 30) a.playExplosion(); break;
                case 'super': this.flash = 0.5; a.playUltimateCast(); break;
                case 'swing': case 'shot': if (e.k === 'shot' || !'uwusu'.includes(e.m)) a.playAttack('physical'); break;
                case 'ko': this.shake = 26; this.flash = 0.7; burst(40, '#ffffff', 760, 8); a.playBossDeath(); break;
                case 'time': a.playEclipseBell(); break;
            }
        }
        say(S, who, s) { this.nums.push({ x: S.p[who].x, y: -S.p[who].y - 135, t: 0, s, big: 2 }); }

        // ==================== VẼ ====================

        /** info: { names, me, wait } */
        draw(S, dt, info) {
            this.resize();
            const c = this.ctx, { W, H, u } = this, [a, b] = S.p;
            dt = Math.min(0.05, dt); this.time += dt;
            const frozen = S.cine > 0;
            // Camera ôm cả hai người
            const span = Math.max(640, Math.abs(a.x - b.x) + 420), high = Math.max(0, Math.max(a.y, b.y) - 170);
            const want = { x: (a.x + b.x) / 2, z: Math.min(W / span, (H * 0.74) / (430 + high * 0.75), 1.45 * u), y: high * 0.45 };
            if (frozen) { want.x = S.p[S.who].x; want.z = 1.75 * u; want.y = 10; }
            if (!this.cam) this.cam = want;
            const k = 1 - Math.exp(-dt * (frozen ? 14 : 9));
            for (const q of ['x', 'y', 'z']) this.cam[q] += (want[q] - this.cam[q]) * k;
            const half = W / 2 / this.cam.z, lim = Math.max(0, C.WALL + 130 - half), cx = Math.max(-lim, Math.min(lim, this.cam.x)), z = this.cam.z;
            this.shake *= Math.exp(-dt * 9);
            const sh = this.g.settings.reducedMotion ? 0 : this.shake * u, jx = (Math.random() - 0.5) * sh, jy = (Math.random() - 0.5) * sh;
            const ground = H * 0.8 + this.cam.y * z;

            this._stage(c, STAGES[S.seed % STAGES.length], cx, z, ground, jx, jy);
            if (frozen) this._superBack(c, S);
            c.save(); c.translate(W / 2 + jx, ground + jy); c.scale(z, z); c.translate(-cx, 0);
            for (const p of S.p) { const w = 46 * Math.max(0.35, 1 - p.y / 420); c.fillStyle = 'rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(p.x, 5, w, w * 0.2, 0, 0, TAU); c.fill(); }
            for (const o of S.shots) { const s = E.FightSim.def(o); if (s.col) A.shot(c, o, s, this.time, this.low); }
            this._fighters(c, S, info);
            for (const o of S.shots) { const s = E.FightSim.def(o); if (!s.col) A.shot(c, o, s, this.time, this.low); }
            for (const p of S.p) A.moveFx(c, p, this.time, this.low);
            this._particles(c, frozen ? 0 : dt);
            c.restore();
            if (this.flash > 0 && !this.g.settings.dimFlash && !this.g.settings.reducedMotion) { c.fillStyle = 'rgba(255,255,255,' + Math.min(0.6, this.flash) + ')'; c.fillRect(0, 0, W, H); }
            this.flash = Math.max(0, this.flash - dt * 2.4);
            if (frozen) this._superCut(c, S);
            this._hud(c, S, dt, info);
        }

        _fighters(c, S, info) {
            const sp = this.g.sprites, order = S.p[0].st === 'atk' ? [1, 0] : [0, 1];
            for (const p of S.p) if (!this.low && (p.st === 'dash' || (p.st === 'atk' && Math.abs(p.vx) > 9))) this.ghosts.push({ p: { ...p }, t: this.time });
            this.ghosts = this.ghosts.filter((q) => this.time - q.t < 0.16).slice(-10);
            for (const q of this.ghosts) A.draw(c, sp, q.p, this.time, { ghost: E.CLASS_MAP[q.p.c].color, alpha: 0.32 * (1 - (this.time - q.t) / 0.16) });
            for (const i of order) {
                const p = S.p[i], hurt = p.st === 'hit' && S.stop > 0, won = (S.ph === 'over' || (S.ph === 'ko' && S.pt > 80)) && S.win === i && p.y <= 0 && p.hp > 0;
                if (p.en >= 100 && !this.low) A.glow(c, p.x, -p.y - 50, 82 + Math.sin(this.time * 6) * 6, E.CLASS_MAP[p.c].color, 0.13 + 0.05 * Math.floor(p.en / 100));
                if (S.cine > 0 && S.who === i) A.glow(c, p.x, -p.y - 50, 170, E.CLASS_MAP[p.c].color, 0.7);
                A.draw(c, sp, p, this.time, { white: hurt ? 0.65 : 0, dx: hurt ? (S.stop % 2 ? 4 : -4) : 0, alpha: p.inv > 0 && p.st === 'idle' ? 0.55 : 1, over: won ? 'win' : '' });
                if (p.st === 'guard' || p.st === 'gstun') { c.save(); c.globalAlpha = 0.25 + (p.st === 'gstun' ? 0.4 : 0); c.strokeStyle = '#9fe8ff'; c.lineWidth = 6; c.beginPath(); c.arc(p.x, -p.y - 50, 60, p.dir > 0 ? -1.1 : Math.PI - 1.1, p.dir > 0 ? 1.1 : Math.PI + 1.1); c.stroke(); c.restore(); }
                if (p.st === 'broken') for (let j = 0; j < 3; j++) { const a = this.time * 5 + j * TAU / 3; A.disk(c, p.x + Math.cos(a) * 32, -p.y - 118 + Math.sin(a) * 9, 5, '#ffd36a'); }
                c.save(); c.font = 'bold 15px ' + FONT; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(6,8,14,.9)'; c.fillStyle = i ? '#ff9aa8' : '#8fd0ff';
                const tag = info.me === i ? '▼ BẠN' : info.names[i]; c.strokeText(tag, p.x, -p.y - 128); c.fillText(tag, p.x, -p.y - 128); c.restore();
            }
        }

        _particles(c, dt) {
            for (const q of this.parts) {
                q.t += dt; const k = 1 - q.t / q.l; if (k <= 0) continue;
                q.x += (q.vx || 0) * dt; q.y += (q.vy || 0) * dt; if (q.vx) q.vx *= 0.93; if (q.vy != null) q.vy = q.vy * 0.95 + 500 * dt;
                c.globalAlpha = q.soft ? k * 0.4 : k;
                if (q.ring) { c.save(); c.translate(q.x, q.y); if (q.flat) c.scale(1, 0.3); A.ring(c, 0, 0, q.r * (1 - k * k) + 4, q.col, 7 * k); c.restore(); }
                else if (q.star) { c.save(); c.translate(q.x, q.y); c.rotate(q.a); for (let i = 0; i < 4; i++) { c.rotate(TAU / 8 * (i % 2 ? 1 : 3)); A.poly(c, [-q.r * (1.3 - k * 0.3), 0, 0, -9 * k, q.r * (1.3 - k * 0.3), 0, 0, 9 * k], q.col); } c.restore(); }
                else if (q.log) { c.save(); c.translate(q.x, q.y); c.rotate(q.t * 5); c.fillStyle = '#5c3a22'; c.fillRect(-17, -34, 34, 68); c.fillStyle = '#8a5c36'; c.fillRect(-12, -34, 12, 68); A.disk(c, 0, -34, 15, '#d9b07a'); A.ring(c, 0, -34, 8, '#8a5c36', 2); c.restore(); }
                else { c.fillStyle = q.col; const r = q.r * k; c.fillRect(q.x - r, q.y - r, r * 2, r * 2); }
            }
            this.parts = this.parts.filter((q) => q.t < q.l).slice(-220);
            c.globalAlpha = 1; c.textAlign = 'center'; c.lineJoin = 'round';
            for (const q of this.nums) {
                q.t += dt; const k = q.t / 0.75, y = q.y - 46 * (1 - (1 - k) * (1 - k)), s = q.big === 2 ? 30 : q.big ? 34 : 22;
                c.globalAlpha = Math.max(0, Math.min(1, (1 - k) * 2.5)); c.font = '900 ' + s + 'px ' + FONT; c.lineWidth = 6; c.strokeStyle = '#0b0a14'; c.strokeText(q.s, q.x, y); c.fillStyle = q.big === 2 ? '#9fe8ff' : q.big ? '#ffd36a' : '#ffffff'; c.fillText(q.s, q.x, y);
            }
            this.nums = this.nums.filter((q) => q.t < 0.75).slice(-24); c.globalAlpha = 1;
        }

        // ---------- Sân đấu ----------

        /** Phong cảnh dựng sẵn thành hai lớp để mỗi khung chỉ còn vài lần chép ảnh */
        _layers(st) {
            if (this.bg && this.bg.st === st) return this.bg;
            const mk = (w, h) => { const q = document.createElement('canvas'); q.width = w; q.height = h; return [q, q.getContext('2d')]; };
            let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
            const [sky, c] = mk(1280, 600), g = c.createLinearGradient(0, 0, 0, 600);
            g.addColorStop(0, st.sky[0]); g.addColorStop(0.62, st.sky[1]); g.addColorStop(1, st.sky[2]); c.fillStyle = g; c.fillRect(0, 0, 1280, 600);
            for (let i = 0; i < 130; i++) { c.globalAlpha = 0.2 + rnd() * 0.7; c.fillStyle = '#fff'; const r = rnd() < 0.1 ? 3 : 1.6; c.fillRect(rnd() * 1280, rnd() * 380, r, r); }
            c.globalAlpha = 1; A.glow(c, 860, 190, 330, st.moon, 0.55); A.disk(c, 860, 190, 92, st.moon); A.disk(c, st.kind === 'gate' ? 850 : 832, st.kind === 'gate' ? 184 : 176, st.kind === 'gate' ? 88 : 84, st.kind === 'gate' ? '#0d0716' : st.sky[1] + 'aa');
            const [far, f] = mk(1700, 520), [mid, m] = mk(2000, 560);
            const hills = (x, w, h, base, amp, step, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); let y = base; for (let i = 0; i <= w; i += step) { y = base - amp * rnd(); x.lineTo(i, y); } x.lineTo(w, h); x.fill(); };
            hills(f, 1700, 520, 330, 230, 120, st.far); hills(f, 1700, 520, 440, 90, 70, st.mid + 'cc');
            m.fillStyle = m.strokeStyle = st.mid;
            const roof = (x, y, w, h) => { m.beginPath(); m.moveTo(x - w * 0.62, y); m.quadraticCurveTo(x - w * 0.3, y - h * 0.3, x - w * 0.22, y - h); m.lineTo(x + w * 0.22, y - h); m.quadraticCurveTo(x + w * 0.3, y - h * 0.3, x + w * 0.62, y); m.fill(); };
            const house = (x, w, n) => { for (let i = 0, y = 560; i < n; i++) { const k = 1 - i * 0.2; m.fillStyle = st.mid; m.fillRect(x - w * k * 0.4, y - 95, w * k * 0.8, 96); m.fillStyle = '#ffcf7a'; for (let j = -1; j <= 1; j++) if (rnd() < 0.75) m.fillRect(x + j * w * k * 0.24 - 9, y - 72, 18, 26); m.fillStyle = st.mid; roof(x, y - 88, w * k, 46); y -= 118; } };
            if (st.kind === 'gate') { house(250, 250, 3); house(1760, 270, 2); m.fillStyle = '#7a2230'; m.fillRect(800, 190, 34, 370); m.fillRect(1170, 190, 34, 370); m.fillRect(770, 236, 464, 26); m.beginPath(); m.moveTo(724, 150); m.quadraticCurveTo(1000, 196, 1280, 150); m.lineTo(1262, 196); m.quadraticCurveTo(1000, 226, 742, 196); m.fill(); }
            else if (st.kind === 'falls') { for (const [x, w, h] of [[120, 420, 470], [1880, 460, 500], [990, 660, 440], [640, 300, 300], [1330, 320, 340]]) { m.beginPath(); m.moveTo(x - w / 2, 560); m.lineTo(x - w * 0.36, 560 - h); m.lineTo(x + w * 0.3, 560 - h * 0.94); m.lineTo(x + w / 2, 560); m.fill(); } const q = m.createLinearGradient(0, 120, 0, 560); q.addColorStop(0, '#e6fff8dd'); q.addColorStop(1, '#8fe0e055'); m.fillStyle = q; m.fillRect(910, 150, 170, 410); m.fillStyle = '#ffffff55'; for (let i = 0; i < 9; i++) m.fillRect(915 + i * 19, 150, 5, 410); }
            else if (st.kind === 'dunes') { hills(m, 2000, 560, 500, 60, 260, st.mid); m.strokeStyle = '#8c93a8'; m.lineCap = 'round'; for (let i = 0; i < 11; i++) { const x = 90 + i * 185 + rnd() * 60, h = 90 + rnd() * 150; m.lineWidth = 9; m.beginPath(); m.moveTo(x, 560); m.lineTo(x + 8, 560 - h); m.stroke(); m.lineWidth = 5; for (const d of [-1, 1]) { m.beginPath(); m.moveTo(x + 5, 560 - h * 0.6); m.lineTo(x + d * 46, 560 - h * (0.8 + rnd() * 0.2)); m.stroke(); } } }
            else for (const [x, w, n] of [[130, 230, 2], [420, 200, 1], [700, 240, 3], [1010, 210, 1], [1290, 250, 2], [1580, 210, 1], [1860, 250, 3]]) house(x, w, n);
            return (this.bg = { st, sky, far, mid });
        }

        _stage(c, st, cx, z, ground, jx, jy) {
            const { W, H } = this, L = this._layers(st);
            const cover = Math.max(W / 1280, (ground + 20) / 600); c.imageSmoothingEnabled = true;
            c.drawImage(L.sky, (W - 1280 * cover) / 2 - cx * z * 0.04, ground + 6 - 600 * cover, 1280 * cover, 600 * cover);
            const lay = (img, k, s) => { const w = img.width * s, h = img.height * s; c.drawImage(img, W / 2 - w / 2 - cx * z * k + jx * k, ground - h + 4 + jy * k, w, h); };
            const s = Math.max(W / 1280, z); lay(L.far, 0.18, s * 0.92); lay(L.mid, 0.5, s * 0.95);
            const g = c.createLinearGradient(0, ground - 14, 0, H); g.addColorStop(0, st.floor[0]); g.addColorStop(1, st.floor[1]); c.fillStyle = g; c.fillRect(0, ground - 14 * z, W, H);
            c.strokeStyle = st.line; c.lineWidth = Math.max(1, 2 * z); c.globalAlpha = 0.3;
            for (let i = -16; i <= 16; i++) { const x = W / 2 + (i * 110 - cx) * z + jx; c.beginPath(); c.moveTo(x, ground - 14 * z); c.lineTo(W / 2 + (x - W / 2) * 1.9, H); c.stroke(); }
            for (const k of [0.12, 0.34, 0.68]) { c.beginPath(); c.moveTo(0, ground + (H - ground) * k); c.lineTo(W, ground + (H - ground) * k); c.stroke(); }
            c.globalAlpha = 1;
        }

        // ---------- Tuyệt chiêu ----------

        _superBack(c, S) {
            const { W, H } = this, col = E.CLASS_MAP[S.p[S.who].c].color, k = Math.min(1, (46 - S.cine) / 8);
            c.fillStyle = 'rgba(4,3,10,' + 0.8 * k + ')'; c.fillRect(0, 0, W, H);
            c.save(); c.translate(W / 2, H / 2); c.fillStyle = col; c.globalAlpha = 0.22 * k;
            for (let i = 0; i < 26; i++) { c.rotate(TAU / 26); const j = 0.02 + 0.03 * Math.abs(Math.sin(i * 7.3 + this.time * 20)); c.beginPath(); c.moveTo(W * 0.16, 0); c.lineTo(W, -W * j); c.lineTo(W, W * j); c.fill(); }
            c.restore();
        }
        _superCut(c, S) {
            const { W, H, u } = this, p = S.p[S.who], k = Math.min(1, (46 - S.cine) / 9), out = Math.min(1, S.cine / 7), left = S.who === 0, m = HP.F[p.c].m.x, cls = E.CLASS_MAP[p.c];
            c.save(); c.globalAlpha = out;
            const y = H * 0.63, h = 118 * u, dir = left ? 1 : -1, off = (1 - k) * W * -dir;
            c.translate(off, 0); c.fillStyle = 'rgba(8,6,16,.9)'; c.beginPath(); c.moveTo(0, y + 16 * u); c.lineTo(W, y - 16 * u); c.lineTo(W, y + h - 16 * u); c.lineTo(0, y + h + 16 * u); c.fill();
            c.strokeStyle = cls.color; c.lineWidth = 4 * u; c.stroke();
            const spr = this.g.sprites.get('class_' + p.c), s = 190 * u; c.imageSmoothingEnabled = false;
            if (spr) c.drawImage(spr, left ? 60 * u : W - 60 * u - s, y + h / 2 - s * 0.62, s, s);
            c.textAlign = 'center'; c.lineJoin = 'round'; let fs = 50 * u; c.font = '900 ' + fs + 'px ' + FONT; const max = W - 520 * u, tw = c.measureText(m.nm).width; if (tw > max) { fs *= max / tw; c.font = '900 ' + fs + 'px ' + FONT; }
            c.lineWidth = 10 * u; c.strokeStyle = '#0b0a14'; c.strokeText(m.nm, W / 2, y + h * 0.7); c.fillStyle = '#fff'; c.fillText(m.nm, W / 2, y + h * 0.7);
            c.font = 'bold ' + 18 * u + 'px ' + FONT; c.fillStyle = cls.color; c.fillText(cls.name, W / 2, y + h * 0.2); c.restore();
        }

        // ---------- Thanh máu ----------

        _hud(c, S, dt, info) {
            const { W, u } = this, bw = Math.min(470 * u, W * 0.37), top = 26 * u, bh = 24 * u, mid = 46 * u;
            c.save(); c.lineJoin = 'round'; c.textBaseline = 'alphabetic';
            for (const i of [0, 1]) {
                const p = S.p[i], f = HP.F[p.c], cls = E.CLASS_MAP[p.c], d = i ? 1 : -1, x0 = W / 2 + d * mid, X = (v) => x0 + d * v, hp = p.hp / f.hp;
                const bar = (x, y, w, h, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(X(x), y); c.lineTo(X(x + w), y); c.lineTo(X(x + w - h * 0.45), y + h); c.lineTo(X(x - h * 0.45), y + h); c.fill(); };
                if (p.st !== 'hit') this.lag[i] += (hp - this.lag[i]) * Math.min(1, dt * 5); if (this.lag[i] < hp) this.lag[i] = hp;
                bar(-4 * u, top - 4 * u, bw + 8 * u, bh + 8 * u, 'rgba(8,7,16,.92)'); bar(0, top, bw, bh, '#3a1420'); bar(0, top, bw * this.lag[i], bh, '#fff0d0');
                const g = c.createLinearGradient(0, top, 0, top + bh); const lowHp = hp < 0.25; g.addColorStop(0, lowHp ? '#ff9a6a' : '#fff08a'); g.addColorStop(0.5, lowHp ? '#e83a3a' : '#f2a62a'); g.addColorStop(1, lowHp ? '#8c1626' : '#c4571a'); if (hp > 0) bar(0, top, bw * hp, bh, g);
                // Đỡ và thế thân
                bar(-12 * u, top + bh + 6 * u, bw * 0.55, 6 * u, 'rgba(8,7,16,.9)'); bar(-12 * u, top + bh + 6 * u, bw * 0.55 * p.gd / C.GUARD_MAX, 6 * u, p.st === 'broken' ? '#ff5c77' : '#8fdcff');
                c.textAlign = i ? 'left' : 'right'; c.font = 'bold ' + 17 * u + 'px ' + FONT; c.lineWidth = 4 * u; c.strokeStyle = 'rgba(6,5,12,.9)';
                const nm = info.names[i] + (info.me === i ? ' (bạn)' : ''), ny = top + bh + 34 * u; c.strokeText(nm, X(0), ny); c.fillStyle = i ? '#ff9aa8' : '#8fd0ff'; c.fillText(nm, X(0), ny);
                c.font = 13 * u + 'px ' + FONT; c.strokeText(cls.name, X(0), ny + 18 * u); c.fillStyle = '#d9d4e8'; c.fillText(cls.name, X(0), ny + 18 * u);
                for (let j = 0; j < C.WINS; j++) { const x = X(bw - 14 * u - j * 25 * u), y = top + bh + 20 * u; A.disk(c, x, y, 9 * u, 'rgba(8,7,16,.9)'); A.disk(c, x, y, 6.5 * u, j < p.wins ? '#ffcf3f' : '#3a3448'); }
                // Chân dung
                const s = 74 * u, px = i ? X(bw + 12 * u) : X(bw + 12 * u) - s; if (px > -s * 0.4 && px < W - s * 0.6) { c.fillStyle = 'rgba(8,7,16,.92)'; c.fillRect(px, top - 8 * u, s, s); c.strokeStyle = cls.color; c.lineWidth = 3 * u; c.strokeRect(px, top - 8 * u, s, s); const spr = this.g.sprites.get('class_' + p.c); if (spr) { c.imageSmoothingEnabled = false; c.drawImage(spr, 0, 0, spr.width, spr.height * 0.72, px + 5 * u, top - 2 * u, s - 10 * u, s * 0.82); } }
                this._bottom(c, S, i, info);
                const q = this.combo[i];
                if (q && q.n > 1 && this.time - q.t < 1.5) { const pop = Math.max(0, 0.16 - (this.time - q.t)) * 4, x = i ? W - 40 * u : 40 * u, y = 250 * u; c.save(); c.globalAlpha = Math.min(1, (1.5 - this.time + q.t) * 3); c.textAlign = i ? 'right' : 'left'; c.translate(x, y); c.scale(1 + pop, 1 + pop); c.font = '900 ' + 62 * u + 'px ' + FONT; c.lineWidth = 10 * u; c.strokeStyle = '#0b0a14'; c.strokeText(q.n, 0, 0); c.fillStyle = q.n >= 10 ? '#ff8a3a' : '#ffe08a'; c.fillText(q.n, 0, 0); const w = c.measureText(q.n).width * (i ? -1 : 1) + (i ? -12 : 12) * u; c.font = '900 ' + 28 * u + 'px ' + FONT; c.strokeText('ĐÒN', w, 0); c.fillStyle = '#fff'; c.fillText('ĐÒN', w, 0); c.font = 'bold ' + 18 * u + 'px ' + FONT; c.lineWidth = 5 * u; c.strokeText(q.d + ' sát thương', 0, 30 * u); c.fillText(q.d + ' sát thương', 0, 30 * u); c.restore(); }
            }
            c.textAlign = 'center'; const sec = Math.ceil(S.time / 60); c.font = '900 ' + 42 * u + 'px ' + FONT; c.lineWidth = 8 * u; c.strokeStyle = '#0b0a14'; c.strokeText(sec, W / 2, top + 32 * u); c.fillStyle = sec <= 10 ? '#ff5c77' : '#fff3cf'; c.fillText(sec, W / 2, top + 32 * u);
            c.font = 'bold ' + 13 * u + 'px ' + FONT; c.fillStyle = '#d9d4e8'; c.fillText('HIỆP ' + S.rd, W / 2, top + 54 * u);
            this._banner(c, S, info);
            c.restore();
        }

        /** Góc dưới: năng lượng, thế thân và hồi chiêu */
        _bottom(c, S, i, info) {
            const { W, H, u } = this, p = S.p[i], cls = E.CLASS_MAP[p.c], y = H - 42 * u, w = 92 * u, d = i ? -1 : 1, x0 = i ? W - 26 * u : 26 * u;
            for (let j = 0; j < 3; j++) { const a = x0 + d * j * (w + 6 * u), v = Math.max(0, Math.min(1, p.en / 100 - j)), l = i ? a - w : a; c.fillStyle = 'rgba(8,7,16,.85)'; c.fillRect(l - 2 * u, y - 2 * u, w + 4 * u, 18 * u); c.fillStyle = v >= 1 ? cls.color : cls.color + '88'; c.fillRect(i ? l + w * (1 - v) : l, y, w * v, 14 * u); if (v >= 1) { c.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.2 * Math.sin(this.time * 7)) + ')'; c.fillRect(l, y, w, 5 * u); } }
            const cell = 40 * u, items = [['L', 1 - p.sub / C.SUB_FULL, '#d9b07a', 'Thế thân'], ['U', p.cu / HP.F[p.c].m.u.cd, cls.color], ['W U', p.cw / HP.F[p.c].m.wu.cd, cls.color], ['S U', p.cs / HP.F[p.c].m.su.cd, cls.color], ['I', p.en >= 100 ? 0 : 1 - p.en / 100, '#ffcf3f']];
            items.forEach(([key, cd, col], j) => {
                const a = x0 + d * j * (cell + 6 * u), l = i ? a - cell : a, t = y - cell - 10 * u; cd = Math.max(0, Math.min(1, cd));
                c.fillStyle = 'rgba(8,7,16,.85)'; c.fillRect(l, t, cell, cell); c.fillStyle = col + (cd > 0 ? '33' : 'aa'); c.fillRect(l, t + cell * cd, cell, cell * (1 - cd)); c.strokeStyle = cd > 0 ? '#4a4560' : '#ffffff'; c.lineWidth = 2 * u; c.strokeRect(l, t, cell, cell);
                c.textAlign = 'center'; c.font = '900 ' + (key.length > 1 ? 14 : 19) * u + 'px ' + FONT; c.lineWidth = 4 * u; c.strokeStyle = '#0b0a14'; c.strokeText(key, l + cell / 2, t + cell * 0.63); c.fillStyle = cd > 0 ? '#9a94ac' : '#fff'; c.fillText(key, l + cell / 2, t + cell * 0.63);
            });
            if (info.wait && !i) { c.textAlign = 'center'; c.font = 'bold ' + 17 * u + 'px ' + FONT; c.fillStyle = '#ffb4c0'; c.fillText('Đang chờ mạng của đối thủ…', W / 2, H - 24 * u); }
        }

        _banner(c, S, info) {
            if (S.cine > 0) return;
            const { W, H, u } = this;
            const big = (s, col, k, sub) => { const z = 1 + Math.max(0, 1 - k * 5) * 1.6; c.save(); c.translate(W / 2, H * 0.42); c.scale(z, z); c.globalAlpha = Math.min(1, k * 5); c.font = '900 ' + 96 * u + 'px ' + FONT; const w = c.measureText(s).width; if (w > W * 0.86) c.scale(W * 0.86 / w, W * 0.86 / w); c.lineWidth = 18 * u; c.strokeStyle = '#0b0a14'; c.strokeText(s, 0, 0); c.fillStyle = col; c.fillText(s, 0, 0); if (sub) { c.font = 'bold ' + 24 * u + 'px ' + FONT; c.lineWidth = 7 * u; c.strokeText(sub, 0, 46 * u); c.fillStyle = '#fff'; c.fillText(sub, 0, 46 * u); } c.restore(); };
            const t = S.pt / 60, last = S.p.some((p) => p.wins >= C.WINS);
            if (S.ph === 'intro') { if (S.pt < 66) big(S.p[0].wins === 1 && S.p[1].wins === 1 ? 'HIỆP CUỐI' : 'HIỆP ' + S.rd, '#ffe08a', t, STAGES[S.seed % STAGES.length].name); else big('ĐẤU!', '#ff6a4a', t - 1.1); }
            else if (S.ph === 'fight' && S.time > C.ROUND - 22) big('ĐẤU!', '#ff6a4a', 1);
            else if (S.ph === 'ko' && S.pt < 100) big(S.p[0].hp > 0 && S.p[1].hp > 0 ? 'HẾT GIỜ' : 'K.O.', '#ff4a5e', S.pt < 71 ? t : t - 1.18);
            else if (S.ph === 'ko' || S.ph === 'over') { const w = S.win, perfect = w >= 0 && !last && S.p[w].hp >= HP.F[S.p[w].c].hp; const s = w < 0 ? 'HÒA' : last && info.me >= 0 ? (w === info.me ? 'CHIẾN THẮNG!' : 'THẤT BẠI') : info.names[w].toUpperCase() + ' THẮNG'; big(s, w === info.me || info.me < 0 ? '#ffe08a' : '#9fb4d8', S.ph === 'over' ? 1 : t - 1.6, perfect ? 'HOÀN HẢO' : last && w >= 0 ? info.names[w] + ' thắng ' + S.p[w].wins + '–' + S.p[1 - w].wins : ''); }
        }
    }
    E.FightView = FightView;
})(window.Eclipse = window.Eclipse || {});
