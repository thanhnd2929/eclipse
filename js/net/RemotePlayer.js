/* Đồng đội trên máy khác: nội suy vị trí và vẽ lại nhân vật, vũ khí, chiêu thức. */
(function (E) {
    'use strict';
    const TAU = Math.PI * 2;
    const COLORS = ['#ffd35c', '#5fd0ff', '#ff86b7', '#93ef7c', '#c9a2ff', '#ffa25e',
        '#ff6b6b', '#4fe0c4', '#e8e8f2', '#b5c94a', '#8f9bff', '#d99a6c'];
    const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
    const col = (s, d = '#ffffff') => (typeof s === 'string' && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s) ? s : d);
    const txt = (s, n = 160) => String(s == null ? '' : s).replace(/[<>&"'`]/g, '').slice(0, n);
    const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
    const ZONES = ['death_bell_wave', 'meteor', 'cast', 'black_hole', 'burning', 'venom', 'fissure', 'relay'];

    /** Gói trạng thái người chơi của máy này để gửi cho đồng đội */
    function pack(g, shots, extra) {
        const p = g.player, w = g.weaponSystem, m = g.mastery, tm = {};
        for (const k of E.ClassMechanics.persisted) {
            const v = m[k];
            if (v && !(Array.isArray(v) && !v.length)) tm[k] = v;
        }
        return {
            t: 'p', x: p.x, y: p.y, vx: p.vx, vy: p.vy, fa: p.facingAngle,
            hp: p.hp, mh: p.stats.maxHp, sh: p.shield, lv: g.expSystem.level, dn: +p.dead,
            iv: +(p.invulnTimer > 0), a: p.stats.areaOfEffect, o: w.orbitalAngle, st: w.starMotes,
            w: w.slots.map((s) => [s.id, s.level]), m: tm, br: m.barrel, fl: m.flash,
            fx: m.effects.slice(-14),
            pr: w.projectilePool.active.slice(-shots).map((q) => [q.x, q.y, q.vx, q.vy, q.radius, q.color, q.shape,
                q.weaponId, +!!q.returning, q.life, q.maxLife, q.explodeRadius, q.distTraveled, +!!q.homing]),
            z: w.zones.filter((z) => ZONES.includes(z.kind) && !z.hidden && !z.waiting).slice(-24).map((z) => ({
                kind: z.kind, x: z.x, y: z.y, radius: z.radius, color: z.color, timer: z.timer, maxTimer: z.maxTimer,
                sky: z.sky, hidden: z.hidden, weaponId: z.weaponId, returning: z.returning, life: z.life, maxLife: z.maxLife,
                sun: z.sun ? 1 : undefined, seed: z.seed
            })),
            su: w.summons.slice(-20).map((s) => [s.x, s.y, s.radius, s.color]),
            ...extra
        };
    }

    class RemotePlayer {
        constructor(info, g) {
            this.id = info.id;
            this.name = info.name;
            this.color = COLORS[info.id % COLORS.length];
            this.classId = E.CLASS_MAP[info.cls] ? info.cls : E.CLASSES[0].id;
            this.classData = E.CLASS_MAP[this.classId];
            this.g = g;
            this.x = num(info.x); this.y = num(info.y);
            this.ax = this.bx = this.x; this.ay = this.by = this.y;
            this.k = 1; this.span = 0.09; this.age = 0;
            this.vx = 0; this.vy = 0; this.radius = 15; this.facingAngle = 0;
            this.hp = 1; this.shield = 0; this.level = 1;
            this.stats = { maxHp: 1, areaOfEffect: 1 };
            this.dead = false; this.busy = false; this.invuln = false; this.revive = 0;
            this.bleedTimer = 0; this.bleedDps = 0;
            this.viewW = 0; this.viewH = 0;
            this.seen = false; this.artOff = false;
            this.mastery = new E.ClassMechanics(this);
            const ws = Object.create(E.WeaponSystem.prototype);
            Object.assign(ws, {
                map: Object.create(null), orbitalAngle: 0, starMotes: 0, summons: [], zones: [], projectilePool: { active: [] },
                pinnedSpears: [], nightThreads: [], solarAxeOrbits: [], synergyVfx: []
            });
            this.weapons = ws;
            this.orbitRate = 0;
        }

        /** Đòn trúng đồng đội do chính máy của họ xử lý (thấy sao trúng vậy) */
        takeDamage() { return false; }

        apply(d) {
            this.busy = !!d.bs; this.dead = !!d.dn; this.invuln = !!d.iv;
            const x = num(d.x), y = num(d.y);
            if (!this.seen || Math.hypot(x - this.x, y - this.y) > 420) { this.x = x; this.y = y; }
            if (this.seen) {
                this.span += (Math.min(0.2, Math.max(0.05, this.age)) - this.span) * 0.15;
                let turn = num(d.o) - num(this.lastOrbit);
                if (Math.abs(turn) < 4) this.orbitRate = turn / Math.max(0.05, this.age);
            }
            this.lastOrbit = num(d.o);
            this.seen = true;
            this.ax = this.x; this.ay = this.y; this.bx = x; this.by = y; this.k = 0; this.age = 0;
            this.vx = num(d.vx); this.vy = num(d.vy); this.facingAngle = num(d.fa);
            this.hp = num(d.hp); this.shield = num(d.sh); this.level = Math.floor(num(d.lv, 1));
            this.stats.maxHp = Math.max(1, num(d.mh, 1));
            this.stats.areaOfEffect = Math.min(6, Math.max(0.2, num(d.a, 1)));
            this.revive = num(d.rv); this.viewW = num(d.vw); this.viewH = num(d.vh);
            this.ultReady = !!d.u;

            const ws = this.weapons;
            ws.orbitalAngle = num(d.o); ws.starMotes = Math.min(12, num(d.st));
            ws.map = Object.create(null);
            for (const w of list(d.w, 8)) if (w && E.WEAPON_MAP[w[0]]) ws.map[w[0]] = { id: w[0], level: num(w[1], 1) };
            ws.projectilePool.active = list(d.pr, 48).map((q) => ({
                x: num(q[0]), y: num(q[1]), vx: num(q[2]), vy: num(q[3]), radius: Math.max(1, num(q[4], 5)), color: col(q[5]),
                shape: String(q[6]), weaponId: String(q[7]), returning: !!q[8], life: num(q[9], 1), maxLife: num(q[10], 1),
                explodeRadius: num(q[11]), distTraveled: num(q[12]), homing: !!q[13]
            }));
            ws.zones = list(d.z, 24).filter((z) => z && ZONES.includes(z.kind)).map((z) => ({
                ...z, x: num(z.x), y: num(z.y), radius: Math.max(1, num(z.radius, 20)), color: col(z.color, '#ff8a4c'),
                timer: num(z.timer), maxTimer: Math.max(0.01, num(z.maxTimer, 1)), sun: !!z.sun, seed: z.seed == null ? undefined : num(z.seed),
                render: z.sun ? E.SkyCombat.circle : z.kind === 'relay' ? E.StarfallCombat.totem : null
            }));
            ws.summons = list(d.su, 20).map((s) => ({ x: num(s[0]), y: num(s[1]), radius: Math.max(1, num(s[2], 10)), color: col(s[3]) }));
            this.mastery = new E.ClassMechanics(this, { ...(d.m || {}), id: this.classId });
            this.mastery.barrel = num(d.br); this.mastery.flash = num(d.fl);
            this.mastery.effects = list(d.fx, 14).filter((z) => z && z.maxLife > 0);
        }

        step(dt) {
            this.age += dt;
            this.k = Math.min(1.5, this.k + dt / (this.span * 1.1));
            this.x = this.ax + (this.bx - this.ax) * this.k;
            this.y = this.ay + (this.by - this.ay) * this.k;
            const ws = this.weapons, m = this.mastery;
            ws.orbitalAngle += this.orbitRate * dt;
            for (const q of ws.projectilePool.active) { q.x += q.vx * dt; q.y += q.vy * dt; q.life = Math.max(0.01, q.life - dt); }
            for (const z of ws.zones) z.timer = Math.max(0, z.timer - dt);
            for (const l of [m.effects, m.novas, m.clocks]) {
                for (let i = l.length - 1; i >= 0; i--) if ((l[i].life -= dt) <= 0) l.splice(i, 1);
            }
            if (m.flash > 0) m.flash -= dt;
        }

        _view() {
            const g = this.g;
            return {
                player: this, mastery: this.mastery, particles: g.particles, settings: g.settings, sprites: g.sprites,
                survivalTime: g.survivalTime, camX: g.camX, camY: g.camY, viewWidth: g.viewWidth, viewHeight: g.viewHeight,
                weaponSystem: this.weapons, enemyHazards: []
            };
        }

        /** layer: 'low' = dưới quái, 'art' = chiêu đặc trưng, 'body' = nhân vật */
        draw(ctx, layer, op) {
            if (!this.seen) return;
            if (layer === 'body') { this._drawBody(ctx); return; }
            if (this.artOff || this.dead) return;
            const g = this.g, ws = this.weapons, low = g.particles.reducedEffects, soft = op * (g.net && g.net.duel ? 1 : 0.62); // Đấu nhau: chiêu đối thủ phải thấy rõ
            ws._lowArt = low;
            try {
                if (layer === 'low') {
                    ws.renderZones(ctx, g.survivalTime, soft, low);
                    ws.renderOrbitalsAndSummons(ctx, this, g.survivalTime, soft);
                    ws.renderProjectiles(ctx, soft);
                } else {
                    const view = this._view();
                    E.ClassArt.render(ctx, view, soft);
                    E.SpellArt.air(ctx, view);
                }
            } catch (err) {
                // Hình chiêu lỗi thì chỉ tắt hình của người này, không làm đứng trận đấu
                console.warn('Không vẽ được chiêu của đồng đội', err);
                this.artOff = true;
                g._handleResize();
            }
        }

        _drawBody(ctx) {
            if (this.dead && this.g.net && this.g.net.duel) return;
            const g = this.g, x = this.x, y = this.y, r = this.radius;
            const spr = g.sprites.get('class_' + this.classId), size = 46;
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.beginPath(); ctx.ellipse(x, y + r * 0.85, r, r * 0.46, 0, 0, TAU); ctx.fill();
            if (this.dead) {
                E.NetSession.drawDowned(ctx, x, y, spr, this.color, this.revive, g.survivalTime);
            } else {
                ctx.strokeStyle = this.color; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.85;
                ctx.beginPath(); ctx.arc(x, y, r + 6, 0, TAU); ctx.stroke();
                if (this.shield > 0) { ctx.strokeStyle = '#5CD6FF'; ctx.beginPath(); ctx.arc(x, y, r + 10, 0, TAU); ctx.stroke(); }
                ctx.globalAlpha = this.busy || (this.invuln && this.g.net && this.g.net.duel) ? 0.55 : 1;
                if (spr && !this.mastery.chains.length) ctx.drawImage(spr, x - size / 2, y - size / 2, size, size);
                ctx.globalAlpha = 1;
                ctx.fillStyle = 'rgba(11,13,20,0.9)'; ctx.fillRect(x - 20, y + 25, 40, 5);
                ctx.fillStyle = this.color; ctx.fillRect(x - 20, y + 25, 40 * Math.max(0, Math.min(1, this.hp / this.stats.maxHp)), 5);
            }
            ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center';
            const label = this.name + (this.dead ? ' · CẦN CỨU' : this.busy ? ' · đang chọn' : '');
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,8,14,0.9)'; ctx.strokeText(label, x, y - 32);
            ctx.fillStyle = this.dead ? '#ff8aa0' : this.color; ctx.fillText(label, x, y - 32);
            ctx.restore();
        }
    }

    RemotePlayer.pack = pack;
    RemotePlayer.COLORS = COLORS;
    RemotePlayer.ZONES = ZONES;
    RemotePlayer.clean = { num, col, txt, list };
    E.RemotePlayer = RemotePlayer;
})(window.Eclipse = window.Eclipse || {});
