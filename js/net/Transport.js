/* Kết nối trực tiếp giữa các máy (WebRTC). Máy chủ PeerJS công cộng chỉ dùng để
 * các máy tìm thấy nhau bằng mã phòng; dữ liệu trận đấu đi thẳng giữa người chơi. */
(function (E) {
    'use strict';
    const PREFIX = 'r7k2-';
    const JOIN_TIMEOUT = 20000;

    class PeerLink {
        constructor(conn) {
            this.conn = conn;
            this.closed = false;
            this.ondata = null;
            this.onclose = null;
            conn.on('data', (d) => { if (this.ondata) this.ondata(d); });
            conn.on('close', () => this._drop());
            conn.on('error', () => this._drop());
        }
        _drop() {
            if (this.closed) return;
            this.closed = true;
            if (this.onclose) this.onclose();
        }
        send(data) { if (!this.closed && this.conn.open) this.conn.send(data); }
        get backlog() { return (this.conn.dataChannel && this.conn.dataChannel.bufferedAmount) || 0; }
        close() { this.conn.close(); this._drop(); }
    }

    function errorText(err) {
        switch (err && err.type) {
            case 'peer-unavailable': return 'Không tìm thấy phòng. Kiểm tra lại mã và chắc chắn chủ phòng vẫn đang mở game.';
            case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
                return 'Không liên lạc được máy chủ ghép phòng. Kiểm tra mạng Internet rồi thử lại.';
            case 'browser-incompatible': return 'Trình duyệt này không hỗ trợ chơi online. Hãy dùng Chrome, Edge hoặc Firefox bản mới.';
            case 'timeout': return 'Quá thời gian chờ. Mạng của một trong hai bên có thể đang chặn kết nối trực tiếp.';
            default: return 'Không kết nối được. Hãy thử lại.';
        }
    }

    /** Mở phòng; trả về { code, close }. onLink được gọi cho mỗi máy vào phòng. */
    function host(onLink) {
        return new Promise((resolve, reject) => {
            if (!window.Peer) { reject({ type: 'browser-incompatible' }); return; }
            let tries = 0;
            const open = () => {
                const code = String(100000 + Math.floor(Math.random() * 900000));
                const peer = new window.Peer(PREFIX + code, { debug: 0 });
                let ready = false, closed = false;
                peer.on('open', () => {
                    if (ready) return;
                    ready = true;
                    resolve({ code, close() { closed = true; peer.destroy(); } });
                });
                peer.on('error', (err) => {
                    if (ready) return;
                    peer.destroy();
                    if (err.type === 'unavailable-id' && ++tries < 6) open(); else reject(err);
                });
                peer.on('connection', (conn) => {
                    const link = new PeerLink(conn);
                    if (conn.open) onLink(link); else conn.on('open', () => onLink(link));
                });
                // Mất liên lạc máy chủ ghép phòng không ảnh hưởng trận đang chơi; nối lại để người khác còn vào được
                peer.on('disconnected', () => {
                    if (ready && !closed) setTimeout(() => {
                        if (!closed && !peer.destroyed && peer.disconnected) peer.reconnect();
                    }, 2500);
                });
            };
            open();
        });
    }

    function join(code) {
        return new Promise((resolve, reject) => {
            if (!window.Peer) { reject({ type: 'browser-incompatible' }); return; }
            const peer = new window.Peer({ debug: 0 });
            let done = false;
            const fail = (err) => { if (done) return; done = true; clearTimeout(timer); peer.destroy(); reject(err); };
            const timer = setTimeout(() => fail({ type: 'timeout' }), JOIN_TIMEOUT);
            peer.on('error', fail);
            peer.on('open', () => {
                if (done) return;
                const conn = peer.connect(PREFIX + code, { serialization: 'raw', reliable: true });
                const link = new PeerLink(conn);
                conn.on('open', () => {
                    if (done) return;
                    done = true; clearTimeout(timer);
                    resolve({ link, close() { peer.destroy(); } });
                });
            });
        });
    }

    E.NetTransport = { host, join, errorText };
})(window.Eclipse = window.Eclipse || {});
