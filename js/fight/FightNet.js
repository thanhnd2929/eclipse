/* ============================================================================
 * FightNet — Đồng bộ trận đối kháng qua mạng bằng cách chỉ gửi phím bấm
 * ----------------------------------------------------------------------------
 * - Máy mình chạy ngay, phím của đối thủ chưa tới thì đoán là họ vẫn giữ phím cũ.
 * - Phím thật tới mà khác điều đã đoán thì quay lại khung đó và tính lại (rollback).
 * - Người xem không đoán: chỉ chạy tới khung đã biết phím của cả hai.
 * - Gói tin khoảng 8 byte, gửi khi phím đổi hoặc mỗi 6 khung.
 * ========================================================================== */
(function (E) {
    'use strict';
    const Sim = E.FightSim;
    const DELAY = 2, KEEP = 64, MAX_AHEAD = 36, BEAT = 6, CHECK = 120;

    class Rollback {
        /** me: 0 hoặc 1 nếu là người đấu, -1 nếu là người xem */
        constructor(state, me) {
            this.me = me;
            this.reset(state, [state.f, state.f], [[], []]);
        }

        reset(state, known, later) {
            this.S = state;
            this.known = known.slice();                 // Đã biết phím tới hết khung này
            this.bits = [new Map(), new Map()];         // Khung -> phím thật
            this.used = [new Map(), new Map()];         // Khung -> phím đã dùng để tính
            this.last = [state.p[0].in, state.p[1].in]; // Phím thật mới nhất, dùng để đoán
            this.snaps = new Map();
            this.hashes = new Map();
            this.back = 0; this.sentF = this.me < 0 ? 0 : known[this.me]; this.sentBits = this.me < 0 ? 0 : this.last[this.me]; this.queue = [];
            this.theirAdv = 0; this.skip = 0; this.rolled = 0; this.checkAt = state.f;
            for (const s of [0, 1]) later[s].forEach((b, i) => { this.bits[s].set(state.f + 1 + i, b); this.last[s] = b; });
        }

        /** Khung mà phím cả hai bên đã chắc chắn */
        get sure() { return Math.min(this.known[0], this.known[1], this.S.f); }
        /** Số khung mình đang chạy trước đối thủ */
        get ahead() { return this.me < 0 ? 0 : this.S.f - this.known[1 - this.me]; }

        /** Nhận gói phím của bên slot; trả về false nếu gói vô lý */
        receive(slot, raw) {
            const v = new DataView(raw), n = v.getUint8(7), upto = v.getUint32(2);
            if (raw.byteLength !== 8 + n * 3 || upto < this.known[slot] || upto > this.known[slot] + 600) return false;
            let f = this.known[slot] + 1, cur = this.last[slot];
            for (let i = 0; i <= n; i++) {
                const at = i < n ? upto - v.getUint8(8 + i * 3) : upto + 1;
                for (; f < at; f++) this._learn(slot, f, cur);
                if (i < n) cur = v.getUint16(9 + i * 3) & 511;
            }
            this.last[slot] = cur; this.known[slot] = upto;
            this.theirAdv = v.getInt8(6);
            return true;
        }
        _learn(slot, f, b) {
            this.bits[slot].set(f, b);
            if (f <= this.S.f && this.used[slot].get(f) !== b && (!this.back || f < this.back)) this.back = f;
        }

        /** Phím của máy mình cho khung sắp tới; trả về gói cần gửi hoặc null */
        input(bits, match) {
            const s = this.me, f = this.S.f + 1 + DELAY;
            if (s < 0 || f <= this.known[s]) return null;
            for (let k = this.known[s] + 1; k < f; k++) this.bits[s].set(k, this.last[s]);
            this.bits[s].set(f, bits); this.last[s] = bits; this.known[s] = f;
            if (bits !== this.sentBits) { this.queue.push([f, bits]); this.sentBits = bits; }
            if (!this.queue.length && f - this.sentF < BEAT) return null;
            const buf = new ArrayBuffer(8 + this.queue.length * 3), v = new DataView(buf);
            v.setUint8(0, match); v.setUint8(1, s); v.setUint32(2, f); v.setInt8(6, Math.max(-127, Math.min(127, this.ahead))); v.setUint8(7, this.queue.length);
            this.queue.forEach(([at, b], i) => { v.setUint8(8 + i * 3, f - at); v.setUint16(9 + i * 3, b); });
            this.queue = []; this.sentF = f;
            return buf;
        }

        /** Được phép đi thêm khung không: người xem chờ phím thật, người đấu chờ nếu mạng trễ quá lâu */
        get ready() {
            if (this.me < 0) return this.S.f < Math.min(this.known[0], this.known[1]);
            if (this.ahead >= MAX_AHEAD) return false;
            // Máy chạy nhanh hơn đối thủ thì nhường bớt để cả hai chịu độ trễ như nhau
            if (this.ahead - this.theirAdv >= 4 && ++this.skip >= 8) { this.skip = 0; return false; }
            return true;
        }

        _step() {
            const f = this.S.f + 1, b = [0, 1].map((s) => { const v = f <= this.known[s] ? this.bits[s].get(f) ?? 0 : this.last[s]; this.used[s].set(f, v); return v; });
            this.snaps.set(f - 1, Sim.clone(this.S));
            Sim.step(this.S, b[0], b[1]);
            const old = f - KEEP;
            this.snaps.delete(old); for (const s of [0, 1]) { this.used[s].delete(old); this.bits[s].delete(old); }
        }

        /** Tính lại phần đoán sai; gọi trước khi đi tiếp hoặc trước khi vẽ. onEvent nhận sự kiện của từng khung */
        fix(onEvent) {
            if (!this.back) return;
            const to = this.S.f, from = this.snaps.get(this.back - 1);
            this.back = 0;
            if (!from) return;
            this.S = Sim.clone(from); this.rolled += to - from.f;
            while (this.S.f < to) { this._step(); for (const e of this.S.ev) onEvent(e, this.S.f); }
        }
        advance(onEvent) {
            this.fix(onEvent);
            this._step();
            for (const e of this.S.ev) onEvent(e, this.S.f);
            while (this.checkAt + CHECK <= this.sure) {
                this.checkAt += CHECK;
                const s = this.checkAt === this.S.f ? this.S : this.snaps.get(this.checkAt);
                if (s) this.hashes.set(this.checkAt, Sim.hash(s));
                if (this.hashes.size > 12) this.hashes.delete(this.hashes.keys().next().value);
            }
        }

        /** Trạng thái chắc chắn gần nhất cùng phím đã biết sau đó, cho người vào xem giữa trận */
        exportSure() {
            this.fix(() => {});
            const f = this.sure, s = f === this.S.f ? this.S : this.snaps.get(f);
            if (!s) return null;
            return { S: Sim.clone(s), known: this.known.slice(), later: [0, 1].map((k) => { const a = []; for (let i = f + 1; i <= this.known[k]; i++) a.push(this.bits[k].get(i) ?? 0); return a; }) };
        }
        /** Nhận trạng thái chuẩn từ chủ phòng */
        adopt(d) {
            const mine = this.me, own = mine < 0 ? null : { known: this.known[mine], bits: this.bits[mine], last: this.last[mine], sentF: this.sentF, sentBits: this.sentBits, queue: this.queue }, at = this.S.f;
            const known = d.known.slice(), later = d.later;
            this.reset(d.S, known, later);
            if (own && own.known > known[mine]) {
                for (let f = known[mine] + 1; f <= own.known; f++) if (own.bits.has(f)) this.bits[mine].set(f, own.bits.get(f));
                this.known[mine] = own.known; this.last[mine] = own.last; this.sentF = own.sentF; this.sentBits = own.sentBits; this.queue = own.queue;
            }
            if (mine >= 0) while (this.S.f < at) this._step();
        }
    }

    E.FightNet = { Rollback, DELAY };
})(window.Eclipse = window.Eclipse || {});
