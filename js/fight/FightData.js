/* ============================================================================
 * FightData — Bộ chiêu của 16 nhân vật trong chế độ đối kháng nhìn ngang
 * ----------------------------------------------------------------------------
 * Đơn vị: khung hình (60/giây) và điểm ảnh thế giới. y hướng lên, mặt đất là 0.
 * h = vùng trúng đòn [từ khung, tới khung, x0, x1, y0, y1, thông số]; sp = vật bay ra ở khung nào.
 * Chỉ dùng cộng trừ nhân chia để mọi trình duyệt tính ra kết quả y hệt nhau.
 * ========================================================================== */
(function (E) {
    'use strict';
    const box = (a, b, x0, x1, y0, y1, o) => ({ a, b, x0, x1, y0, y1, dmg: 30, kx: 4, ky: 0, st: 18, ...o });

    /** Đòn thường: r = tầm với, s = độ nặng (1 = vừa, >1 chậm và đau hơn) */
    function normals(r, s) {
        const f = (n) => Math.round(n * s), d = (n) => Math.round(n * (0.55 + 0.45 * s));
        return {
            j1: { d: f(20), an: 'slash', can: f(9), nx: 'j2', v: [[1, 4]], h: [box(f(5), f(8), 0, r, 25, 80, { dmg: d(26), kx: 2.5, st: 19 })] },
            j2: { d: f(21), an: 'thrust', can: f(10), nx: 'j3', v: [[1, 5]], h: [box(f(5), f(8), 0, r + 8, 30, 72, { dmg: d(28), kx: 2.5, st: 20 })] },
            j3: { d: f(24), an: 'upper', can: f(12), nx: 'j4', v: [[1, 5]], h: [box(f(6), f(10), -5, r, 15, 95, { dmg: d(32), kx: 2.5, st: 23 })] },
            j4: { d: f(34), an: 'over', can: f(15), v: [[4, 7]], h: [box(f(10), f(14), 0, r + 14, 0, 100, { dmg: d(52), kx: 11, ky: 6, st: 30, kd: 1, big: 1 })] },
            up: { d: f(30), an: 'upper', can: f(9), jc: 1, v: [[2, 3]], h: [box(f(6), f(11), -8, r - 6, 20, 135, { dmg: d(42), kx: 1.5, ky: 13.5, st: 40, big: 1 })] },
            dn: { d: f(28), an: 'sweep', can: f(13), v: [[2, 4]], h: [box(f(7), f(11), 0, r + 16, 0, 32, { dmg: d(36), kx: 4, ky: 5, st: 24, kd: 1 })] },
            a1: { d: f(20), an: 'slash', can: f(8), nx: 'a2', air: 1, hop: 2.5, h: [box(f(4), f(9), -5, r, -10, 80, { dmg: d(28), kx: 2, ky: 5, st: 26 })] },
            a2: { d: f(26), an: 'over', can: f(14), air: 1, h: [box(f(7), f(12), -5, r + 6, -35, 85, { dmg: d(46), kx: 6, ky: -10, st: 30, kd: 1, big: 1 })] }
        };
    }

    // ---------- Khuôn chiêu ----------
    const shot = (nm, look, o = {}) => ({ nm, d: 30, an: 'cast', cd: 70, sp: (o.fan || [[0, 0]]).map(([vy, y, at]) =>
        ({ at: at || 11, look, x: 34, y: 52 + y, vx: 12, vy, r: 16, life: 80, dmg: 46, kx: 5, st: 20, ...o, fan: undefined })) });
    const wave = (nm, look, o = {}) => ({ nm, d: 34, an: 'over', cd: 95, sp: [{ at: 13, look, x: 40, y: 30, vx: 10, vy: 0, r: 30, life: 70, dmg: 58, kx: 6, ky: 7, st: 26, ...o }] });
    /** Đòn giáng tại chỗ đối thủ; off = lệch so với đối thủ, wait = thời gian báo trước */
    const strike = (nm, look, offs, o = {}) => ({ nm, d: 34, an: 'raise', cd: 210, sp: offs.map((off, i) =>
        ({ at: 10, look, aim: 1, x: off, y: 0, vx: 0, vy: 0, r: 36, life: 40, wait: 24 + i * (o.gap ?? 8), col: 1, dmg: 62, kx: 3, ky: 9, st: 30, ...o })) });
    const trap = (nm, look, o = {}) => ({ nm, d: 28, an: 'cast', cd: 420, sp: [{ at: 11, look, x: 90, y: 24, vx: 0, vy: 0, r: 42, life: 260, wait: 20, dmg: 60, kx: 3, ky: 7, st: 34, ...o }] });
    const rise = (nm, r, o = {}) => ({ nm, d: 44, an: 'upper', cd: 170, inv: [1, 9], air: 1, fx: 'rise', v: [[5, 4, 13]],
        h: [box(5, 9, -15, r, 0, 110, { dmg: 40, kx: 2, ky: 13, st: 34, big: 1, ...o }), box(12, 22, -15, r, 0, 130, { dmg: 26, kx: 4, ky: 9, st: 34, kd: 1, ...o })] });
    const rush = (nm, r, o = {}) => ({ nm, d: 40, an: 'thrust', cd: 190, fx: 'rush', v: [[8, 19], [22, 5]], arm: o.arm,
        h: [box(8, 22, -10, r, 10, 85, { dmg: 72, kx: 9, ky: 6, st: 28, kd: 1, big: 1, ...o })] });
    const spin = (nm, r, o = {}) => ({ nm, d: 46, an: 'spin', cd: 220, fx: 'spin', v: [[6, 5], [14, 5], [22, 5]],
        h: [box(6, 29, -r, r, 5, 100, { n: 6, dmg: 19, kx: 1.5, st: 22, ...o }), box(31, 35, -r, r, 5, 105, { dmg: 34, kx: 9, ky: 7, st: 28, kd: 1, big: 1 })] });
    const blink = (nm, r, o = {}) => ({ nm, d: 36, an: 'over', cd: 260, tp: 10, inv: [6, 14], fx: 'blink',
        h: [box(16, 20, -10, r + 10, 0, 100, { dmg: 66, kx: 8, ky: 5, st: 28, kd: 1, big: 1, ...o })] });
    const guard = (nm, o = {}) => ({ nm, d: 40, an: 'guard', cd: 300, ctr: [3, 28], fx: 'counter', ...o });

    // ---------- Tuyệt chiêu ----------
    const sBeam = (nm, look, o = {}) => ({ nm, sup: 1, d: 92, an: 'cast', fx: 'beam', look, inv: [1, 14],
        h: [box(16, 70, 20, 780, 14, 100, { n: 7, dmg: 30, kx: 4, st: 26, chip: 0.2, ...o }), box(72, 75, 20, 780, 10, 110, { dmg: 80, kx: 13, ky: 9, st: 40, kd: 1, big: 1 })] });
    const sRain = (nm, look, n, o = {}) => ({ nm, sup: 1, d: 74, an: 'raise', inv: [1, 14], sp: Array.from({ length: n }, (_, i) =>
        ({ at: 14, look, aim: 1, x: ((i * 5) % n - (n - 1) / 2) * 62, y: 0, vx: 0, vy: 0, r: 44, life: 40, wait: 14 + i * 7, col: 1, follow: 1, dmg: 66, kx: 1, ky: 6, st: 34, sup: 1, big: 1, ...o })) });
    const sNova = (nm, look, o = {}) => ({ nm, sup: 1, d: 66, an: 'raise', fx: 'nova', look, inv: [1, 30],
        h: [box(18, 38, -330, 330, 0, 260, { n: 7, dmg: 48, kx: -1, st: 34, ...o }), box(41, 45, -350, 350, 0, 280, { dmg: 120, kx: 12, ky: 11, st: 44, kd: 1, big: 1 })] });
    const sOrb = (nm, look, o = {}) => ({ nm, sup: 1, d: 60, an: 'cast', inv: [1, 14], sp: [{ at: 18, look, x: 60, y: 58, vx: 6.5, vy: 0, r: 74, life: 190, dmg: 38, hits: 9, iv: 7, kx: 5, ky: 5, st: 32, sup: 1, big: 1, ...o }] });
    /** Trúng đòn mở đầu thì khóa đối thủ lại và tung cả chuỗi (xr) */
    const sLock = (nm, r, o = {}) => ({ nm, sup: 1, d: 48, an: 'thrust', fx: 'rush', inv: [1, 16], v: [[8, 24], [22, 6]], h: [box(8, 24, -10, r + 10, 0, 110, { dmg: 30, kx: 0, st: 60, lock: 1, big: 1, ...o })] });
    const chain = (r) => ({ d: 104, an: 'spin', fx: 'flurry', inv: [0, 104], h: [box(6, 76, -260, 260, -40, 200, { n: 6, dmg: 19, kx: 0, st: 34, nog: 1 }), box(84, 88, -260, 260, -40, 220, { dmg: 95, kx: 14, ky: 11, st: 44, kd: 1, big: 1, nog: 1 })] });

    const F = {
        ash_knight: { hp: 1080, sp: 4.8, r: 92, s: 1.14, w: 'great', u: wave('Sóng Lửa', 'fire'), wu: rise('Trảm Thăng Thiên', 88), su: rush('Xung Phong Tro Tàn', 78, { arm: [6, 22] }), x: sBeam('HỎA NGỤC TRẢM', 'fire') },
        storm_weaver: { hp: 960, sp: 5.6, r: 76, s: 0.94, w: 'orb', u: shot('Cầu Sét', 'bolt', { vx: 13 }), wu: strike('Thiên Lôi', 'lightning', [0]), su: blink('Sét Dịch Chuyển', 72), x: sRain('BÃO SẤM DIỆT THẾ', 'lightning', 7) },
        void_ranger: { hp: 960, sp: 5.6, r: 74, s: 0.92, w: 'bow', u: shot('Tên Hư Không', 'arrow', { vx: 18, r: 11, dmg: 44, life: 60 }), wu: shot('Mưa Tên', 'arrow', { fan: [[9, 20], [11, 20, 15], [13, 20, 19]], vx: 9, g: 0.42, r: 13, dmg: 28, cd: 0, life: 110 }), su: trap('Hố Đen', 'hole', { hits: 5, iv: 12, dmg: 18, kx: -3, ky: 0, st: 24, life: 110, x: 150, y: 46 }), x: sOrb('VỰC THẲM NUỐT TRỜI', 'hole') },
        blood_reaper: { hp: 1000, sp: 5.4, r: 94, s: 1.06, w: 'scythe', u: shot('Huyết Nguyệt', 'crescent', { vx: 11, r: 22 }), wu: spin('Liềm Cuốn', 96), su: rush('Hút Máu', 72, { heal: 0.5, dmg: 62 }), x: sLock('HUYẾT NGUYỆT THẨM PHÁN', 90) },
        frost_sentinel: { hp: 1120, sp: 4.6, r: 84, s: 1.16, w: 'hammer', u: shot('Thương Băng', 'ice', { vx: 11, r: 18, st: 26 }), wu: strike('Cột Băng', 'icicle', [0], { st: 40, ky: 6 }), su: guard('Khiên Phản Kích'), x: sNova('KỶ BĂNG HÀ', 'ice') },
        necromancer: { hp: 960, sp: 5, r: 88, s: 1.04, w: 'skull', u: shot('Đầu Lâu Truy Hồn', 'skull', { vx: 7.5, r: 18, home: 0.16, life: 110 }), wu: strike('Tay Xương', 'bone', [0], { st: 38, ky: 5 }), su: trap('Hồn Canh Gác', 'soul', { x: 60, y: 60 }), x: sRain('QUÂN ĐOÀN BẤT TỬ', 'bone', 8, { dmg: 60 }) },
        starcaller: { hp: 940, sp: 5.2, r: 80, s: 0.98, w: 'staff', u: shot('Sao Băng', 'star', { vx: 12, r: 18 }), wu: strike('Mưa Sao', 'meteor', [-70, 0, 70], { dmg: 40, r: 32 }), su: spin('Sao Hộ Thể', 82), x: sRain('THIÊN THẠCH TẬN THẾ', 'meteor', 5, { r: 70, dmg: 88 }) },
        tide_warden: { hp: 1080, sp: 4.8, r: 100, s: 1.1, w: 'trident', u: shot('Phóng Đinh Ba', 'spear_tide', { vx: 15, r: 15 }), wu: rise('Cột Nước', 86), su: wave('Sóng Thần', 'water', { vx: 8, r: 40, dmg: 64, cd: 150 }), x: sOrb('ĐẠI HỒNG THỦY', 'water', { y: 74, vx: 8 }) },
        razor_dancer: { hp: 920, sp: 6.2, r: 72, s: 0.84, w: 'twin', u: shot('Phi Nguyệt', 'crescent', { vx: 13, back: 34, hits: 2, iv: 18, life: 74, dmg: 30, r: 20 }), wu: spin('Nguyệt Vũ', 82), su: blink('Ảnh Bộ', 72), x: sLock('THẤT NGUYỆT TRẢM', 80) },
        thorn_seer: { hp: 1000, sp: 4.9, r: 86, s: 1.02, w: 'staff', u: shot('Hạt Gai', 'seed', { fan: [[1.6, 0], [-0.8, 0, 16]], vx: 12, dmg: 27, r: 14 }), wu: strike('Rễ Trồi', 'root', [0], { st: 40, ky: 5 }), su: trap('Vườn Gai', 'garden', { hits: 3, iv: 18, dmg: 26, ky: 2, r: 56 }), x: sRain('RỪNG GAI THỨC TỈNH', 'root', 8, { dmg: 60 }) },
        sun_lancer: { hp: 1000, sp: 5.3, r: 104, s: 1.06, w: 'spear', u: shot('Thương Mặt Trời', 'spear_sun', { vx: 16, r: 15 }), wu: rise('Nhật Thăng', 90), su: rush('Lao Thương', 100), x: sBeam('BÌNH MINH THIÊU ĐỐT', 'sun') },
        chronist: { hp: 960, sp: 5.2, r: 78, s: 0.96, w: 'clock', u: shot('Kim Đồng Hồ', 'clock', { fan: [[2.4, 0], [0, 0], [-1.6, 0]], vx: 12, dmg: 21, r: 13 }), wu: strike('Ngưng Đọng', 'clockzone', [0], { dmg: 44, st: 54, ky: 3, kx: 0 }), su: blink('Tua Thời Gian', 74), x: sNova('THỜI GIAN NGỪNG TRÔI', 'clock') },
        hex_gunner: { hp: 1000, sp: 5, r: 74, s: 1, w: 'gun', u: shot('Liên Thanh', 'bullet', { fan: [[0, 0, 9], [0.4, 4, 13], [-0.4, -4, 17], [0.2, 2, 21]], vx: 19, dmg: 15, r: 9, life: 48, kx: 3 }), wu: shot('Lựu Đạn', 'grenade', { fan: [[11, 24]], vx: 7, g: 0.5, r: 24, dmg: 58, ky: 8, kd: 1, life: 100, boom: 1 }), su: shot('Tên Lửa', 'rocket', { vx: 9, ax: 0.35, r: 22, dmg: 62, ky: 6, kd: 1, boom: 1 }), x: sBeam('SÁU NÒNG NÓNG ĐỎ', 'bullets') },
        raven_shinobi: { hp: 940, sp: 6, r: 78, s: 0.9, w: 'katana', u: shot('Cầu Lửa', 'katon', { vx: 10, r: 26, dmg: 50 }), wu: shot('Đàn Quạ', 'crow', { fan: [[3, 10], [0, 0, 16], [-1, 20, 21]], vx: 8, home: 0.2, dmg: 21, r: 13, life: 100 }), su: blink('Quạ Phân Thân', 76), x: sOrb('HẮC HỎA THIÊU RỤI', 'blackfire', { vx: 7.5 }) },
        null_hunter: { hp: 1000, sp: 6, r: 84, s: 0.94, w: 'chain', u: shot('Xích Thương', 'chain', { vx: 19, r: 15, life: 26, kx: -13, ky: 3, st: 32, dmg: 34 }), wu: spin('Côn Tam Khúc', 90), su: blink('Ám Sát', 78), x: sLock('THIÊN NGHỊCH MÂU', 88) },
        hon_heno: { hp: 1060, sp: 5, r: 80, s: 1.04, w: 'cane', u: shot('Vung Tiền', 'cash', { fan: [[2.2, 6], [0, 0, 14], [-1.4, 4, 17]], vx: 12, dmg: 21, r: 15 }), wu: strike('Thỏi Vàng Rơi', 'gold', [0, 60], { dmg: 46 }), su: rush('Két Sắt Húc', 76, { arm: [4, 22] }), x: sRain('MƯA TIỀN NGẬP PHỐ', 'gold', 8, { dmg: 62 }) }
    };

    /** Hệ số sát thương sau khi cho máy đấu với máy hàng nghìn trận; lớn hơn = đánh đau hơn */
    const POWER = {
        ash_knight: 1.06, starcaller: 0.97, storm_weaver: 1.01, void_ranger: 1.13, null_hunter: 0.88, blood_reaper: 0.79, frost_sentinel: 0.9, hon_heno: 0.84, necromancer: 0.9, tide_warden: 1.03, raven_shinobi: 1.13, razor_dancer: 0.85, thorn_seer: 0.85, sun_lancer: 0.87, chronist: 0.97, hex_gunner: 1.16
    };

    const ids = Object.keys(F);
    for (const id of ids) {
        const c = F[id];
        c.id = id; c.pw = POWER[id] || 1;
        c.m = { ...normals(c.r, c.s), u: c.u, wu: c.wu, su: c.su, x: c.x, xr: chain(c.r),
            cx: { d: 34, an: 'over', inv: [0, 20], tp: 4, h: [box(9, 14, -20, c.r + 14, 0, 110, { dmg: 96, kx: 10, ky: 8, st: 34, kd: 1, big: 1 })] } };
        if (!c.wu.cd) c.wu.cd = 200;
        if (id === 'hex_gunner') { c.wu.cd = 190; c.su.cd = 200; }
        if (id === 'raven_shinobi') c.wu.cd = 210;
        for (const k of Object.keys(c.m)) c.m[k].k = k;
    }
    E.FightData = { F, ids, POWER, HP: 1000 };
})(window.Eclipse = window.Eclipse || {});
