/**
 * ============================================================================
 * AudioManager v2.0 — Web Audio API SFX Offline (Chuông Nhật Thực 05:00,
 * Support Socket, Map Roll, Tier Upgrade, Arena Effect, Combat)
 * ============================================================================
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class AudioManager {
        constructor() {
            this.ctx = null;
            this.enabled = true;
            this.volume = 0.34;
            this.lastPlayed = Object.create(null);
            this.noiseBuffer = null;
        }

        init() {
            if (this.ctx) {
                if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
                return;
            }
            const AudioCtx = global.AudioContext || global.webkitAudioContext;
            if (!AudioCtx) return;
            try {
                this.ctx = new AudioCtx();
                const length = this.ctx.sampleRate * 0.7;
                this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
                const data = this.noiseBuffer.getChannelData(0);
                for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
            } catch (e) {
                this.ctx = null;
            }
        }

        setEnabled(val) { this.enabled = !!val; }

        _canPlay(key, minGapMs) {
            if (!this.enabled) return false;
            if (!this.ctx) this.init();
            if (!this.ctx) return false;
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            const now = performance.now();
            if (now - (this.lastPlayed[key] || 0) < minGapMs) return false;
            this.lastPlayed[key] = now;
            return true;
        }

        _tone(f1, f2, dur, type, peak, delay) {
            const ctx = this.ctx;
            if (!ctx) return;
            const t = ctx.currentTime + (delay || 0);
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type || 'triangle';
            osc.frequency.setValueAtTime(Math.max(25, f1), t);
            osc.frequency.exponentialRampToValueAtTime(Math.max(25, f2), t + dur);
            const vol = Math.max(0.0001, peak * this.volume);
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.linearRampToValueAtTime(vol, t + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + dur + 0.03);
        }

        _noise(dur, freq, peak, filterType, delay) {
            const ctx = this.ctx;
            if (!ctx || !this.noiseBuffer) return;
            const t = ctx.currentTime + (delay || 0);
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer;
            const filter = ctx.createBiquadFilter();
            filter.type = filterType || 'lowpass';
            filter.frequency.setValueAtTime(freq || 800, t);
            filter.frequency.exponentialRampToValueAtTime(110, t + dur);
            const gain = ctx.createGain();
            const vol = Math.max(0.0001, peak * this.volume);
            gain.gain.setValueAtTime(vol, t);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            src.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            src.start(t);
            src.stop(t + dur + 0.03);
        }

        playSpearHit() {
            if (!this._canPlay('spear_hit',120)) return;
            this._noise(.065,1450,.117,'bandpass');
            this._tone(189,68,.084,'triangle',.1);
            this._tone(2120,1310,.05,'sine',.024,.006);
        }

        playAttack(element) {
            if (!this._canPlay('attack', 55)) return;
            if (element === 'spear') {
                this._noise(.20,2600,.18,'bandpass');
                this._tone(730,180,.15,'sine',.064);
            } else if (element==='gun') {
                this._noise(.045,1900,.15,'bandpass');
                this._tone(210,70,.045,'square',.05);
            } else if (element==='shadow') {
                this._noise(.10,4100,.16,'highpass');
                this._tone(1160,377,.09,'triangle',.055);
            } else if (element === 'lightning') this._tone(920, 310, 0.08, 'sawtooth', 0.13);
            else if (element === 'fire') { this._noise(0.08, 1200, 0.14, 'bandpass'); this._tone(250, 120, 0.08, 'sawtooth', 0.11); }
            else if (element === 'cold') this._tone(1120, 640, 0.09, 'sine', 0.12);
            else if (element === 'void') this._tone(430, 155, 0.10, 'triangle', 0.13);
            else this._tone(340, 140, 0.07, 'triangle', 0.11);
        }

        playCrit() {
            if (!this._canPlay('crit', 65)) return;
            this._tone(680, 1360, 0.09, 'triangle', 0.18);
            this._tone(1020, 1520, 0.07, 'sine', 0.13, 0.02);
        }

        playExplosion() {
            if (!this._canPlay('explosion', 75)) return;
            this._noise(0.28, 640, 0.32, 'lowpass');
            this._tone(140, 36, 0.25, 'sawtooth', 0.24);
        }

        playDash() {
            if (!this._canPlay('dash', 90)) return;
            this._noise(0.13, 1800, 0.20, 'bandpass');
            this._tone(480, 180, 0.11, 'sine', 0.14);
        }

        playHurt() {
            if (!this._canPlay('hurt', 130)) return;
            this._tone(190, 72, 0.14, 'sawtooth', 0.25);
        }

        playLevelUp() {
            if (!this._canPlay('levelup', 120)) return;
            [440, 554.37, 659.25, 880].forEach((n, i) => this._tone(n, n * 1.02, 0.22, 'triangle', 0.22, i * 0.05));
        }

        playCardSelect() {
            if (!this._canPlay('card', 55)) return;
            this._tone(520, 780, 0.10, 'triangle', 0.20);
        }

        playSocketEquip() {
            if (!this._canPlay('socket', 60)) return;
            this._tone(587, 880, 0.12, 'sine', 0.22);
            this._tone(1174, 1318, 0.16, 'triangle', 0.16, 0.04);
        }

        playSocketUnequip() {
            if (!this._canPlay('socketOut', 60)) return;
            this._tone(660, 330, 0.11, 'triangle', 0.18);
        }

        playMapTick() {
            if (!this._canPlay('mapTick', 35)) return;
            this._tone(620, 480, 0.035, 'square', 0.09);
        }

        playMapReveal() {
            if (!this._canPlay('mapRev', 200)) return;
            [293.66, 440, 587.33, 880].forEach((n, i) => this._tone(n, n * 1.01, 0.40, 'triangle', 0.22, i * 0.06));
        }

        /** Tiếng chuông đồng trầm vang vọng tại đúng mốc 05:00 THE ECLIPSE */
        playEclipseBell() {
            if (!this._canPlay('eclipseBell', 400)) return;
            this._tone(196, 192, 1.4, 'sine', 0.36);
            this._tone(392, 386, 1.1, 'triangle', 0.22, 0.02);
            this._tone(587.3, 575, 0.85, 'sine', 0.14, 0.04);
            this._noise(0.35, 320, 0.22, 'lowpass', 0.01);
        }

        playTierUpgrade() {
            if (!this._canPlay('tierUp', 300)) return;
            this._tone(146.8, 110, 0.55, 'sawtooth', 0.26);
            this._tone(220, 164.8, 0.50, 'triangle', 0.22, 0.12);
        }

        playLegendary() {
            if (!this._canPlay('legendary', 140)) return;
            [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, i) => {
                this._tone(n, n * 1.01, 0.34, 'sine', 0.24, i * 0.06);
                this._tone(n * 0.5, n * 0.5, 0.28, 'triangle', 0.13, i * 0.06);
            });
        }

        playSynergy() {
            if (!this._canPlay('synergy', 150)) return;
            [392, 493.88, 587.33, 783.99, 1174.66].forEach((n, i) => this._tone(n, n * 1.03, 0.40, 'triangle', 0.22, i * 0.05));
        }

        playUltimateReady() {
            if (!this._canPlay('ultReady', 300)) return;
            this._tone(587.33, 880, 0.18, 'sine', 0.22);
            this._tone(880, 1174.66, 0.24, 'triangle', 0.18, 0.09);
        }

        playUltimateCast() {
            if (!this._canPlay('ultCast', 200)) return;
            this._noise(0.45, 1200, 0.35, 'lowpass');
            this._tone(220, 62, 0.45, 'sawtooth', 0.28);
            this._tone(440, 880, 0.35, 'triangle', 0.22, 0.04);
        }

        playBossSpawn() {
            if (!this._canPlay('bossSpawn', 300)) return;
            this._tone(110, 55, 0.65, 'sawtooth', 0.32);
            this._tone(164.81, 82.41, 0.60, 'triangle', 0.25, 0.12);
            this._noise(0.55, 420, 0.30, 'lowpass', 0.05);
        }

        playBossDeath() {
            if (!this._canPlay('bossDeath', 300)) return;
            this._noise(0.55, 900, 0.38, 'lowpass');
            [329.63, 440, 554.37, 659.25, 880].forEach((n, i) => this._tone(n, n, 0.36, 'triangle', 0.23, i * 0.08));
        }
    }

    Eclipse.AudioManager = AudioManager;
})(typeof window !== 'undefined' ? window : global);
