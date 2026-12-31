/**
 * ============================================================================
 * ParticleSystem — Hệ Thống Hiệu Ứng Chiến Đấu & Damage Numbers (Pooled)
 * ============================================================================
 * Bao gồm:
 * - Object Pool cho Particles & Damage Numbers (giới hạn cứng tránh giật lag).
 * - Slash Arcs (chém vòng cung có dư ảnh).
 * - Branched Lightning (tia sét phân nhánh nhiều đoạn).
 * - Shockwaves (Level Up, Frost Nova, Earthquake, Awakening, Shatter).
 * - Dash Afterimages (dư ảnh nhân vật khi Dash).
 * - Ground Decals / Telegraphs (vùng cảnh báo Boss, vết nứt).
 * - Tự động giảm mật độ hạt khi FPS tụt thấp mà KHÔNG giảm số lượng quái.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class ParticleSystem {
        constructor() {
            const limits = Eclipse.GAME_CONFIG.LIMITS;
            this.reducedEffects = false;
            this.showDamageNumbers = true;
            this.qualityScale = 1.0; // Tự động giảm xuống 0.35..0.6 khi FPS thấp

            this.particlePool = new Eclipse.ObjectPool(
                () => ({ x: 0, y: 0, vx: 0, vy: 0, size: 3, color: '#fff', life: 0, maxLife: 0.5, drag: 0.94, shape: 'square', glow: false }),
                (p) => { p.life = 0; p.glow = false; p.shape = 'square'; p.drag = 0.94; },
                limits.MAX_PARTICLES_HIGH
            );

            this.dmgNumPool = new Eclipse.ObjectPool(
                () => ({ x: 0, y: 0, vy: -45, text: '', color: '#fff', crit: false, life: 0, maxLife: 0.75, scale: 1 }),
                (d) => { d.life = 0; d.crit = false; d.scale = 1; },
                limits.MAX_DAMAGE_NUMBERS
            );

            this.slashes = [];      // Vòng cung chém
            this.lightnings = [];   // Tia sét phân nhánh
            this.shockwaves = [];   // Vòng sóng lan
            this.afterimages = [];  // Dư ảnh Dash / Kiếm lửa
            this.beams = [];        // Tia năng lượng Solar Beam / Boss Laser
            this.impacts = [];
            this.skyStrikes = [];   // Kiếm rơi từ trời / Thiên thạch rơi / Quang trụ
        }

        clear() {
            this.particlePool.clear();
            this.dmgNumPool.clear();
            this.slashes.length = 0;
            this.lightnings.length = 0;
            this.shockwaves.length = 0;
            this.afterimages.length = 0;
            this.beams.length = 0;
            this.impacts.length = 0;
            this.skyStrikes.length = 0;
        }

        setQualityFromFps(fps, settings) {
            const s = settings || {};
            const q = s.graphicsQuality || 'high';
            const density = s.particleDensity != null ? s.particleDensity : 1.0;
            const lim = Eclipse.GAME_CONFIG.LIMITS;
            const maxByQ = q === 'low' ? lim.MAX_PARTICLES_LOW : (q === 'medium' ? lim.MAX_PARTICLES_MED : (q === 'ultra' ? lim.MAX_PARTICLES_ULTRA : lim.MAX_PARTICLES_HIGH));

            if (this.reducedEffects || q === 'low') {
                this.qualityScale = Math.min(0.45, density);
                this.particlePool.maxSize = lim.MAX_PARTICLES_LOW;
                return;
            }
            if (fps < 42) this.qualityScale = Math.max(0.35, this.qualityScale - 0.08);
            else if (fps > 54) this.qualityScale = Math.min(density, this.qualityScale + 0.04);
            this.particlePool.maxSize = Math.round(maxByQ * (0.45 + 0.55 * Math.min(1.2, this.qualityScale)));
        }

        spawnBurst(x, y, color, count, speedMin, speedMax, sizeMin, sizeMax, lifeMin, lifeMax, shape) {
            const actualCount = Math.min(this.particlePool.maxSize-this.particlePool.active.length,
                Math.max(1, Math.round(count * (this.reducedEffects?Math.min(.42,this.qualityScale):this.qualityScale))));
            for (let i = 0; i < actualCount; i++) {
                const p = this.particlePool.acquire();
                const ang = Math.random() * Math.PI * 2;
                const spd = speedMin + Math.random() * (speedMax - speedMin);
                p.x = x;
                p.y = y;
                p.vx = Math.cos(ang) * spd;
                p.vy = Math.sin(ang) * spd;
                p.size = sizeMin + Math.random() * (sizeMax - sizeMin);
                p.color = color;
                p.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
                p.life = p.maxLife;
                p.shape = shape || 'square';
                p.drag = 0.91;
            }
        }

        spawnTrail(x, y, color, size, life) {
            if(this.particlePool.active.length>=this.particlePool.maxSize || Math.random()>(this.reducedEffects?.28:this.qualityScale))return;
            const p = this.particlePool.acquire();
            p.x = x + (Math.random() - 0.5) * 4;
            p.y = y + (Math.random() - 0.5) * 4;
            p.vx = (Math.random() - 0.5) * 18;
            p.vy = (Math.random() - 0.5) * 18;
            p.size = size || 3;
            p.color = color;
            p.maxLife = life || 0.25;
            p.life = p.maxLife;
            p.shape = 'square';
            p.drag = 0.90;
        }

        spawnFrostShatter(x, y, radius) {
            this.spawnShockwave(x, y, radius || 65, '#72EDFF', 0.30, 3);
            this.spawnBurst(x, y, '#72EDFF', 14, 90, 240, 3, 6, 0.25, 0.55, 'shard');
            this.spawnBurst(x, y, '#FFFFFF', 6, 50, 150, 2, 4, 0.2, 0.4, 'shard');
        }

        spawnDamageNumber(x, y, amount, isCrit, color, labelOverride) {
            if (!this.showDamageNumbers) return;
            // A busy screen shows a representative spread of hits, prioritising crits.
            const max=this.reducedEffects?52:108;
            if(!labelOverride && this.dmgNumPool.active.length>=(isCrit?max:max*.74))return;
            const d = this.dmgNumPool.acquire();
            d.x = x + (Math.random() - 0.5) * 18;
            d.y = y - 10 + (Math.random() - 0.5) * 8;
            d.vy = isCrit ? -68 : -46;
            d.text = labelOverride || (amount >= 1000 ? (amount / 1000).toFixed(1) + 'k' : String(Math.round(amount)));
            d.color = isCrit ? '#FFE066' : (color || '#ECEFF7');
            d.crit = !!isCrit;
            d.maxLife = isCrit ? 0.85 : 0.62;
            d.life = d.maxLife;
            d.scale = isCrit ? 1.35 : 1.0;
        }

        spawnSlash(x, y, radius, angle, arcSpan, color, life, width) {
            if (this.slashes.length > 48) this.slashes.shift();
            this.slashes.push({
                x, y, radius, angle,
                arcSpan: arcSpan || Math.PI * 0.75,
                color: color || '#DC3657',
                life: life || 0.22,
                maxLife: life || 0.22,
                width: width || 14
            });
        }

        spawnLightning(x1, y1, x2, y2, color, width, life) {
            if (this.lightnings.length > 75) this.lightnings.shift();
            const segs = this.reducedEffects?3:6;
            const pts = [{ x: x1, y: y1 }];
            const dx = x2 - x1;
            const dy = y2 - y1;
            const dist = Math.hypot(dx, dy) || 1;
            const nx = -dy / dist;
            const ny = dx / dist;
            const jitter = Math.min(28, dist * 0.16);
            for (let i = 1; i < segs; i++) {
                const t = i / segs;
                const off = (Math.random() - 0.5) * 2 * jitter;
                pts.push({
                    x: x1 + dx * t + nx * off,
                    y: y1 + dy * t + ny * off
                });
            }
            pts.push({ x: x2, y: y2 });

            // Thêm nhánh sét phụ để giống tia sét thật
            const branches = [];
            if (this.qualityScale > 0.5 && pts.length > 3) {
                const bStart = pts[2];
                const bAng = Math.atan2(dy, dx) + (Math.random() < 0.5 ? 0.6 : -0.6);
                const bLen = dist * 0.28;
                branches.push([
                    bStart,
                    { x: bStart.x + Math.cos(bAng) * bLen, y: bStart.y + Math.sin(bAng) * bLen }
                ]);
            }

            this.lightnings.push({
                pts,
                branches,
                color: color || '#5FA8FF',
                width: width || 2.6,
                life: life || 0.16,
                maxLife: life || 0.16
            });
        }

        spawnShockwave(x, y, maxRadius, color, duration, lineWidth) {
            if (this.shockwaves.length > 60) this.shockwaves.shift();
            this.shockwaves.push({
                x, y,
                radius: 8,
                maxRadius: maxRadius || 120,
                color: color || '#E8BC66',
                life: duration || 0.35,
                maxLife: duration || 0.35,
                lineWidth: lineWidth || 4
            });
        }

        spawnAfterimage(x, y, color, radius, shape) {
            if (this.afterimages.length > 40) this.afterimages.shift();
            this.afterimages.push({
                x, y,
                color: color || '#B875FF',
                radius: radius || 15,
                shape: shape || 'player',
                life: 0.26,
                maxLife: 0.26
            });
        }

        spawnBeam(x1, y1, x2, y2, width, color, duration) {
            if (this.beams.length > 24) this.beams.shift();
            this.beams.push({
                x1, y1, x2, y2,
                width: width || 24,
                color: color || '#FFD166',
                life: duration || 0.28,
                maxLife: duration || 0.28
            });
        }

        impact(x,y,radius,style,color) {
            if(this.impacts.length>=32) this.impacts.shift();
            const life=style==='ice'?.65:.52;
            this.impacts.push({x,y,radius,style,color,life,maxLife:life});
        }

        spawnSkyStrike(x, y, color, width, height, duration) {
            if (this.skyStrikes.length > 40) this.skyStrikes.shift();
            this.skyStrikes.push({
                x, y,
                color: color || '#FF623D',
                width: width || 26,
                height: height || 420,
                life: duration || 0.35,
                maxLife: duration || 0.35
            });
        }

        update(dt) {
            // Particles
            const parts = this.particlePool.active;
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i];
                p.life -= dt;
                if (p.life <= 0) {
                    this.particlePool.releaseAt(i);
                    continue;
                }
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.vx *= p.drag;
                p.vy *= p.drag;
            }

            // Damage Numbers
            const nums = this.dmgNumPool.active;
            for (let i = nums.length - 1; i >= 0; i--) {
                const d = nums[i];
                d.life -= dt;
                if (d.life <= 0) {
                    this.dmgNumPool.releaseAt(i);
                    continue;
                }
                d.y += d.vy * dt;
                d.vy *= 0.92;
            }

            this._updateList(this.slashes, dt);
            this._updateList(this.lightnings, dt);
            this._updateList(this.afterimages, dt);
            this._updateList(this.beams, dt);
            this._updateList(this.impacts, dt);
            this._updateList(this.skyStrikes, dt);

            for (let i = this.shockwaves.length - 1; i >= 0; i--) {
                const s = this.shockwaves[i];
                s.life -= dt;
                if (s.life <= 0) {
                    this.shockwaves.splice(i, 1);
                    continue;
                }
                const prog = 1 - s.life / s.maxLife;
                s.radius = s.maxRadius * (1 - Math.pow(1 - prog, 2.2));
            }
        }

        _updateList(list, dt) {
            for (let i = list.length - 1; i >= 0; i--) {
                list[i].life -= dt;
                if (list[i].life <= 0) list.splice(i, 1);
            }
        }

        renderWorld(ctx, camX, camY, viewW, viewH) {
            const margin = 120;
            const minX = camX - viewW * 0.5 - margin;
            const maxX = camX + viewW * 0.5 + margin;
            const minY = camY - viewH * 0.5 - margin;
            const maxY = camY + viewH * 0.5 + margin;

            // 1. Afterimages
            for (let i = 0; i < this.afterimages.length; i++) {
                const a = this.afterimages[i];
                const alpha = (a.life / a.maxLife) * 0.55;
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.fillStyle = a.color;
                ctx.beginPath();
                ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            // 2. Shockwaves
            for (let i = 0; i < this.shockwaves.length; i++) {
                const s = this.shockwaves[i];
                if (s.x + s.maxRadius < minX || s.x - s.maxRadius > maxX || s.y + s.maxRadius < minY || s.y - s.maxRadius > maxY) continue;
                const alpha = Math.max(0, s.life / s.maxLife);
                ctx.save();
                ctx.globalAlpha = alpha * 0.85;
                ctx.strokeStyle = s.color;
                ctx.lineWidth = s.lineWidth * alpha + 1;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // 3. Slash Arcs
            for (let i = 0; i < this.slashes.length; i++) {
                const sl = this.slashes[i];
                const alpha = sl.life / sl.maxLife;
                ctx.save();
                ctx.translate(sl.x, sl.y);
                ctx.rotate((1-alpha)*sl.arcSpan*.16);
                const outline=[];
                for(let j=0;j<=18;j++){
                    const a=sl.angle+sl.arcSpan*(j/18-.5), r=sl.radius-(1-j/18)*sl.width*2.4;
                    outline.push(Math.cos(a)*r,Math.sin(a)*r);
                }
                for(let j=18;j>=0;j--){
                    const a=sl.angle+sl.arcSpan*(j/18-.5),r=sl.radius-Math.sin(j*Math.PI/18)*sl.width*2.5-(1-j/18)*sl.width*2.4;
                    outline.push(Math.cos(a)*r,Math.sin(a)*r);
                }
                ctx.globalAlpha=alpha*.47;Eclipse.SpellArt.path(ctx,outline,sl.color);
                ctx.globalAlpha = alpha * 0.9;
                ctx.strokeStyle = sl.color;
                ctx.lineWidth = sl.width * alpha + 2;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.arc(0, 0, sl.radius, sl.angle - sl.arcSpan * 0.5, sl.angle + sl.arcSpan * 0.5);
                ctx.stroke();

                // Viền sáng bên trong lưỡi chém
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = Math.max(1.5, sl.width * 0.25 * alpha);
                ctx.beginPath();
                ctx.arc(0, 0, sl.radius + 2, sl.angle - sl.arcSpan * 0.45, sl.angle + sl.arcSpan * 0.45);
                ctx.stroke();
                ctx.restore();
            }

            // 4. Beams
            for (let i = 0; i < this.beams.length; i++) {
                const b = this.beams[i];
                const alpha = b.life / b.maxLife;
                ctx.save();
                ctx.lineCap = 'round';
                ctx.globalAlpha = alpha * 0.45;
                ctx.strokeStyle = b.color;
                ctx.lineWidth = b.width * (0.6 + 0.4 * alpha);
                ctx.beginPath();
                ctx.moveTo(b.x1, b.y1);
                ctx.lineTo(b.x2, b.y2);
                ctx.stroke();

                ctx.globalAlpha = alpha * 0.95;
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = b.width * 0.32 * alpha;
                ctx.beginPath();
                ctx.moveTo(b.x1, b.y1);
                ctx.lineTo(b.x2, b.y2);
                ctx.stroke();
                ctx.restore();
            }

            for(const hit of this.impacts) Eclipse.SpellArt.impact(ctx,hit,this.reducedEffects,this.dimFlash);
            for(const strike of this.skyStrikes) Eclipse.SpellArt.bolt(ctx,strike);

            // 6. Branched Lightnings
            for (let i = 0; i < this.lightnings.length; i++) {
                const l = this.lightnings[i];
                const alpha = l.life / l.maxLife;
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.strokeStyle = l.color;
                ctx.lineWidth = l.width + 2;
                ctx.beginPath();
                ctx.moveTo(l.pts[0].x, l.pts[0].y);
                for (let j = 1; j < l.pts.length; j++) ctx.lineTo(l.pts[j].x, l.pts[j].y);
                ctx.stroke();

                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = Math.max(1, l.width * 0.45);
                ctx.stroke();

                // Nhánh sét phụ
                ctx.strokeStyle = l.color;
                ctx.lineWidth = 1.4;
                if(!this.reducedEffects) for (let b = 0; b < l.branches.length; b++) {
                    const br = l.branches[b];
                    ctx.beginPath();
                    ctx.moveTo(br[0].x, br[0].y);
                    ctx.lineTo(br[1].x, br[1].y);
                    ctx.stroke();
                }
                ctx.restore();
            }

            // 7. Pooled Particles
            const parts = this.particlePool.active;
            for (let i = 0; i < parts.length; i++) {
                const p = parts[i];
                if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
                const alpha = Math.max(0, p.life / p.maxLife);
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                if (!this.reducedEffects && p.shape === 'shard') {
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(Math.atan2(p.vy, p.vx));
                    ctx.beginPath();
                    ctx.moveTo(p.size * 1.4, 0);
                    ctx.lineTo(-p.size, p.size * 0.55);
                    ctx.lineTo(-p.size, -p.size * 0.55);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                } else {
                    const s = p.size * (0.4 + 0.6 * alpha);
                    ctx.fillRect(p.x - s * 0.5, p.y - s * 0.5, s, s);
                }
            }
            ctx.globalAlpha = 1;
        }

        renderDamageNumbers(ctx) {
            if (!this.showDamageNumbers) return;
            const nums = this.dmgNumPool.active;
            if (nums.length === 0) return;
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let i = 0; i < nums.length; i++) {
                const d = nums[i];
                const alpha = Math.min(1, (d.life / d.maxLife) * 1.4);
                ctx.globalAlpha = alpha;
                const key=d.text+'|'+d.color+'|'+d.crit;
                const cache=this.numberCache||(this.numberCache=new Map());
                let label=cache.get(key);
                if(!label){
                    const font=d.crit?'bold 18px system-ui,sans-serif':'bold 13px system-ui,sans-serif';
                    label=document.createElement('canvas');
                    ctx.font=font;
                    const lw=Math.ceil(ctx.measureText(d.text).width)+10;label.width=lw*2;label.height=60;
                    const l=label.getContext('2d');
                    l.scale(2,2);l.font=font;l.textAlign='center';l.textBaseline='middle';l.lineWidth=3;
                    l.strokeStyle='#0b0d14e6';l.strokeText(d.text,lw*.5,15);
                    l.fillStyle=d.color;l.fillText(d.text,lw*.5,15);
                    if(cache.size>=300)cache.delete(cache.keys().next().value);
                    cache.set(key,label);
                }
                ctx.drawImage(label,d.x-label.width*.25,d.y-15,label.width*.5,30);
            }
            ctx.restore();
        }
    }

    Eclipse.ParticleSystem = ParticleSystem;
})(typeof window !== 'undefined' ? window : global);
