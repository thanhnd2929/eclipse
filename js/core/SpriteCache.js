/**
 * ============================================================================
 * SpriteCache — Tạo & Cache Sprite Dark Fantasy Pixel Art Bằng Canvas Offscreen
 * ============================================================================
 * - 100% nguyên bản, không phụ thuộc ảnh tải từ Internet.
 * - Mỗi Class, Quái, Boss và Icon kỹ năng có silhouette riêng biệt, dễ nhận diện
 *   ngay cả khi hàng trăm quái đang di chuyển trên màn hình.
 * - Cache sẵn dạng Canvas & DataURL để vừa vẽ 60 FPS trên Game Canvas, vừa hiển
 *   thị sắc nét trong màn hình chọn nhân vật, HUD, Card và Encyclopedia.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    class SpriteCache {
        constructor() {
            this.sprites = Object.create(null);
            this.dataUrls = Object.create(null);
            this.floorTile = null;
        }

        init() {
            if (typeof document === 'undefined') return;
            this.biomeTiles = Object.create(null);
            this._buildFloorTile();
            this._buildBiomeTiles();
            this._buildClassSprites();
            this._buildEnemySprites();
            this._buildNewEnemySprites();
            this._buildBossSprites();
            this._buildIcons();
            this._buildV2Icons();
            Eclipse.HeroArt.install(this);
        }

        // One image per skin/radius/outline instead of 3 paths and a rescale per enemy.
        enemyStamp(e,outline){
            const r=e.radius, key=e.typeId+':'+r+':'+Number(outline);
            if(this.sprites[key])return this.sprites[key];
            const c=document.createElement('canvas'), n=Math.ceil(r*1.4+3);
            c.width=c.height=4*n; // Gấp đôi độ phân giải để nét trên màn hình Retina
            const a=c.getContext('2d');a.scale(2,2);a.translate(n,n);a.imageSmoothingEnabled=false;
            a.fillStyle='#0000006b';a.beginPath();a.ellipse(0,.82*r,.92*r,.42*r,0,0,Math.PI*2);a.fill();
            if(outline){a.strokeStyle='#05070cd9';a.lineWidth=2;a.beginPath();a.arc(0,0,r+2,0,Math.PI*2);a.stroke();}
            const body=this.get('enemy_'+e.typeId);
            if(body)a.drawImage(body,-r*1.36,-r*1.36,2.72*r,2.72*r);
            else {a.fillStyle=e.color;a.beginPath();a.arc(0,0,r,0,Math.PI*2);a.fill();}
            return this.sprites[key]=c;
        }

        getBiomeTile(mapId) {
            return (this.biomeTiles && this.biomeTiles[mapId]) || this.floorTile;
        }

        /** Tạo 12 Ground Texture riêng biệt cho 12 Địa Hình (không chỉ đổi màu nền!) */
        _buildBiomeTiles() {
            if (!Eclipse.MAPS) return;
            Eclipse.MAPS.forEach((m) => {
                const size = 256;
                const c = document.createElement('canvas');
                c.width = size; c.height = size;
                const ctx = c.getContext('2d');
                ctx.fillStyle = m.bgBase || '#0B0D14';
                ctx.fillRect(0, 0, size, size);

                // Nền đá / địa hình đặc trưng từng Biome
                const tile = 64;
                for (let gy = 0; gy < 4; gy++) {
                    for (let gx = 0; gx < 4; gx++) {
                        const x = gx * tile, y = gy * tile;
                        ctx.fillStyle = ((gx + gy) % 2 === 0) ? m.tileA : m.tileB;
                        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
                        ctx.strokeStyle = 'rgba(255,255,255,0.035)';
                        ctx.strokeRect(x + 2.5, y + 2.5, tile - 5, tile - 5);
                    }
                }

                // Hoa văn bề mặt đặc thù từng Biome
                ctx.save();
                ctx.strokeStyle = m.accent;
                ctx.fillStyle = m.accent;
                ctx.globalAlpha = 0.22;
                if (m.id === 'blackthorn_forest') {
                    // Rễ cây đen ngoằn ngoèo + lá đỏ rụng
                    ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(0, 64); ctx.quadraticCurveTo(96, 90, 180, 40); ctx.lineTo(256, 64); ctx.stroke();
                    ctx.fillStyle = '#DC3657';
                    for (let i = 0; i < 12; i++) ctx.fillRect((i * 53) % 240, (i * 89) % 240, 4, 2);
                } else if (m.id === 'ashen_foundry') {
                    // Rãnh kim loại & vết than nóng
                    ctx.lineWidth = 2;
                    ctx.strokeRect(16, 16, 224, 224);
                    ctx.fillStyle = '#FF623D';
                    for (let i = 0; i < 14; i++) ctx.fillRect((i * 67) % 240, (i * 41) % 240, 3, 3);
                } else if (m.id === 'tidal_harbor') {
                    // Sóng nước & ván gỗ bến cảng
                    ctx.lineWidth = 2;
                    for (let y = 32; y < 256; y += 64) {
                        ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(64, y - 10, 128, y); ctx.quadraticCurveTo(192, y + 10, 256, y); ctx.stroke();
                    }
                } else if (m.id === 'crystal_mine') {
                    // Tinh thể lục giác phản chiếu tím xanh
                    for (let i = 0; i < 6; i++) {
                        const cx = (i * 79 + 30) % 220, cy = (i * 97 + 20) % 220;
                        ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx - 8, cy); ctx.closePath(); ctx.fill();
                    }
                } else if (m.id === 'fractured_lake') {
                    // Đường rạn mặt băng sắc nét
                    ctx.strokeStyle = '#72EDFF'; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.moveTo(20, 20); ctx.lineTo(110, 95); ctx.lineTo(220, 70); ctx.moveTo(110, 95); ctx.lineTo(145, 220); ctx.stroke();
                } else if (m.id === 'silent_monastery' || m.id === 'lost_archive') {
                    // Vòng tròn khắc ký tự cổ đại
                    ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.arc(128, 128, 52, 0, Math.PI * 2); ctx.stroke();
                    ctx.strokeRect(92, 92, 72, 72);
                } else if (m.id === 'mirror_corridor') {
                    // Gạch thủy tinh chéo ánh bạc
                    ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(256, 256); ctx.moveTo(256, 0); ctx.lineTo(0, 256); ctx.stroke();
                } else if (m.id === 'shifting_dunes') {
                    // Gợn sóng cồn cát
                    ctx.lineWidth = 2;
                    for (let y = 24; y < 256; y += 48) {
                        ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(80, y + 14, 176, y - 14, 256, y); ctx.stroke();
                    }
                } else {
                    // Vết nứt năng lượng / bào tử / giông sét
                    ctx.beginPath(); ctx.arc(128, 128, 36, 0, Math.PI * 2); ctx.stroke();
                    for (let i = 0; i < 16; i++) ctx.fillRect((i * 71) % 244, (i * 113) % 244, 3, 3);
                }
                ctx.restore();
                this.biomeTiles[m.id] = c;
            });
        }

        _buildNewEnemySprites() {
            // Sniper — dáng gầy giương nỏ đỏ phát sáng
            this.sprites['enemy_sniper'] = this._fromGrid([
                '....rrrr....',
                '...rRRRRr...',
                '..rRWWWWWr..',
                '...rRRRRr...',
                '..kkRRRRkk..',
                '.k..RRRR..k.',
                '....r..r....',
                '...r....r...'
            ], { r: '#7A1631', R: '#FF4D79', W: '#FFE066', k: '#1D1824' }, 3);

            // Charger — chiến ngưu đầu sừng to hạ trọng tâm
            this.sprites['enemy_charger'] = this._fromGrid([
                'Y..........Y',
                'YY..oooo..YY',
                '.YooooooooY.',
                '.ooOYYYYOoo.',
                '.oooooooooo.',
                '..ooo..ooo..',
                '.ooo....ooo.'
            ], { o: '#A8481B', O: '#FF9F2E', Y: '#FFE066' }, 4);

            // Summoner — áo choàng pháp sư tím và vòng trượng
            this.sprites['enemy_summoner'] = this._fromGrid([
                '.....vv.....',
                '....vVVv....',
                '...vVWWVv...',
                '..vvVVVVvv..',
                '.v..VVVV..v.',
                '....VVVV....',
                '...vV..Vv...'
            ], { v: '#3E2273', V: '#A18CFF', W: '#72EDFF' }, 3);

            // Controller — hình khối huyền thuật có mắt trung tâm
            this.sprites['enemy_controller'] = this._fromGrid([
                '....pppp....',
                '..ppPPPPpp..',
                '.pPPWWWWPPp.',
                '.pPPWkkWPPp.',
                '.pPPWWWWPPp.',
                '..ppPPPPpp..',
                '....pppp....'
            ], { p: '#4C1D80', P: '#B875FF', W: '#FFFFFF', k: '#12081F' }, 3);
        }

        _buildV2Icons() {
            const makeSymIcon = (bg, col, sym) => {
                const c = document.createElement('canvas');
                c.width = 40; c.height = 40;
                const ctx = c.getContext('2d');
                ctx.fillStyle = bg; ctx.fillRect(0, 0, 40, 40);
                ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(3, 3, 34, 34);
                ctx.fillStyle = col; ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText(sym, 20, 21);
                return c;
            };

            // 8 Vũ khí mới
            const newW = {
                death_bell: ['#1E1930', '#C7B8FF', '🔔'],
                magnetic_spear: ['#122036', '#5FA8FF', '⚡'],
                night_thread: ['#2B121B', '#DC3657', '✛'],
                firefly_hive: ['#2B2412', '#FFE066', '✦'],
                solar_axe: ['#2E1C10', '#FF9F2E', '🪓'],
                sunset_prism: ['#2E1A12', '#FF7E47', '△'],
                earth_drum: ['#261C12', '#D99B52', '◉'],
                phase_blade: ['#1D1733', '#9F8CFF', '✕']
            };
            for (const k in newW) this.sprites['icon_' + k] = makeSymIcon(newW[k][0], newW[k][1], newW[k][2]);

            // 12 Passive mới
            const newB = {
                buff_parallax: ['#E2B8FF', '↩'], buff_tuning: ['#C7B8FF', '♫'], buff_ground: ['#5FA8FF', '⏚'],
                buff_suture: ['#DC3657', '✂'], buff_guiding: ['#76F5C4', '♥'], buff_inertia: ['#FF9F2E', '⟳'],
                buff_lens: ['#FF7E47', '◎'], buff_stratum: ['#D99B52', '≡'], buff_phasestep: ['#9F8CFF', '»'],
                buff_coldblood: ['#72EDFF', '❄'], buff_raven: ['#8B7BFF', '❖'], buff_scale: ['#5CD6FF', '⛨']
            };
            for (const k in newB) this.sprites['icon_' + k] = makeSymIcon('#161B2A', newB[k][0], newB[k][1]);

            // 40 Support Skill Icons (dạng ngọc ma thuật Dark Fantasy tròn phát sáng!)
            if (Eclipse.SUPPORTS) {
                Eclipse.SUPPORTS.forEach((s) => {
                    const c = document.createElement('canvas');
                    c.width = 40; c.height = 40;
                    const ctx = c.getContext('2d');
                    ctx.fillStyle = '#0E121E'; ctx.fillRect(0, 0, 40, 40);
                    ctx.fillStyle = s.color; ctx.globalAlpha = 0.22;
                    ctx.beginPath(); ctx.arc(20, 20, 16, 0, Math.PI * 2); ctx.fill();
                    ctx.globalAlpha = 1;
                    ctx.strokeStyle = s.color; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(20, 20, 14, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText(s.code, 20, 21);
                    this.sprites['icon_' + s.icon] = c;
                });
            }
        }

        get(key) {
            return this.sprites[key] || null;
        }

        getDataUrl(key) {
            if (this.dataUrls[key]) return this.dataUrls[key];
            if(!this.sprites[key] && (key.startsWith("icon_heir_")||key.startsWith("icon_vow_")))Eclipse.Hall?.icon(this,key);
            const c = this.sprites[key];
            if (!c) return '';
            this.dataUrls[key] = c.toDataURL();
            return this.dataUrls[key];
        }

        /**
         * Vẽ ma trận pixel art (mảng chuỗi ký tự) lên Canvas offscreen.
         */
        _fromGrid(grid, palette, scale) {
            const h = grid.length;
            const w = grid[0].length;
            const sc = scale || 3;
            const canvas = document.createElement('canvas');
            canvas.width = w * sc;
            canvas.height = h * sc;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            for (let y = 0; y < h; y++) {
                const row = grid[y];
                for (let x = 0; x < w; x++) {
                    const ch = row[x];
                    const col = palette[ch];
                    if (col) {
                        ctx.fillStyle = col;
                        ctx.fillRect(x * sc, y * sc, sc, sc);
                    }
                }
            }
            return canvas;
        }

        /**
         * Tạo gạch nền Dark Fantasy pixel có hoa văn đá cổ đại & vết nứt tinh tế.
         */
        _buildFloorTile() {
            const size = 256;
            const c = document.createElement('canvas');
            c.width = size;
            c.height = size;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#0B0D14';
            ctx.fillRect(0, 0, size, size);

            // Lưới đá lát cổ đại 64x64
            const tile = 64;
            for (let gy = 0; gy < 4; gy++) {
                for (let gx = 0; gx < 4; gx++) {
                    const x = gx * tile;
                    const y = gy * tile;
                    const shade = ((gx * 7 + gy * 13) % 3);
                    ctx.fillStyle = shade === 0 ? '#0E111B' : (shade === 1 ? '#0C0F18' : '#101420');
                    ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

                    // Viền đá tối tạo chiều sâu
                    ctx.strokeStyle = 'rgba(28, 35, 54, 0.55)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(x + 2.5, y + 2.5, tile - 5, tile - 5);
                }
            }

            // Hạt bụi pixel nhẹ & rêu/đá vỡ
            for (let i = 0; i < 110; i++) {
                const px = ((i * 73) % (size - 4));
                const py = ((i * 137) % (size - 4));
                ctx.fillStyle = i % 5 === 0 ? 'rgba(232, 188, 102, 0.06)' : 'rgba(130, 150, 195, 0.05)';
                ctx.fillRect(px, py, 2, 2);
            }

            // Đường khắc rune cổ đại rất mờ ở giao điểm
            ctx.strokeStyle = 'rgba(184, 117, 255, 0.055)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(128, 128, 42, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(128, 80); ctx.lineTo(128, 176);
            ctx.moveTo(80, 128); ctx.lineTo(176, 128);
            ctx.stroke();

            this.floorTile = c;
        }

        _buildClassSprites() {
            // 01. ASH KNIGHT — Kỵ sĩ giáp đen mũ sừng rực lửa
            this.sprites['class_ash_knight'] = this._fromGrid([
                '....o......o....',
                '...oo.kkkk.oo...',
                '...kkkkkkkkkk...',
                '..kkFFFFFFFFkk..',
                '..kkFYYFFYYFkk..',
                '...kkkkkkkkkk...',
                '..rrkGGGGGGkrr..',
                '.rrrkGFFFFGkrrr.',
                '.rr.kGGGGGGk.rr.',
                '.r..kGGooGGk..r.',
                '....kGGGGGGk....',
                '....kk....kk....',
                '...kkk....kkk...',
                '...kk......kk...',
                '................',
                '................'
            ], {
                k: '#1C202E', G: '#4A5268', F: '#FF623D', Y: '#FFE066', o: '#FF9F2E', r: '#8C2323'
            }, 3);

            // 02. STORM WEAVER — Pháp sư áo choàng bão tố & mũ trùm lôi điện
            this.sprites['class_storm_weaver'] = this._fromGrid([
                '......BBBB......',
                '.....BBBBBB.....',
                '....BBkkkkBB....',
                '...BBkWWWWkBB...',
                '...BBkBkkBkBB...',
                '....BBBBBBBB....',
                '..ccBBBBBBBBcc..',
                '.c..BBYYYYBB..c.',
                '....BBBBBBBB....',
                '...BBBccccBBB...',
                '...BBBBBBBBBB...',
                '..BBBB....BBBB..',
                '..BBB......BBB..',
                '....c......c....',
                '................',
                '................'
            ], {
                B: '#2A4E8C', c: '#5FA8FF', W: '#D4F1FF', Y: '#E8BC66', k: '#0F1526'
            }, 3);

            // 03. VOID RANGER — Cung thủ mũ trùm Hư Không & ánh mắt tím
            this.sprites['class_void_ranger'] = this._fromGrid([
                '.....VVVVVV.....',
                '....VVVVVVVV....',
                '...VVkkkkkkVV...',
                '...VkPPkkPPkV...',
                '....VkkkkkkV....',
                '...pVVVVVVVVp...',
                '..ppVVGGGGVVpp..',
                '.pp.VVVVVVVV.pp.',
                '....VVPPPPVV....',
                '...VVVVVVVVVV...',
                '...VVV....VVV...',
                '...VV......VV...',
                '..VV........VV..',
                '................',
                '................',
                '................'
            ], {
                V: '#38225C', P: '#B875FF', p: '#6C3EB8', G: '#E8BC66', k: '#110D1C'
            }, 3);

            // 04. BLOOD REAPER — Tử thần áo choàng huyết sắc & mặt nạ xương
            this.sprites['class_blood_reaper'] = this._fromGrid([
                '.....RRRRRR.....',
                '....RRRRRRRR....',
                '...RRWWWWWWWR...',
                '...RWkRWWkRWR...',
                '...RRWWWWWWWR...',
                '..rrrRRRRRRrrr..',
                '.rrrrRkkkkRrrrr.',
                '.rr..RRRRRR..rr.',
                '....RRRrrRRR....',
                '...RRRRRRRRRR...',
                '..RRRR.RR.RRRR..',
                '..RRR..RR..RRR..',
                '..RR........RR..',
                '................',
                '................',
                '................'
            ], {
                R: '#6B1328', r: '#DC3657', W: '#E6DCE3', k: '#170B10'
            }, 3);

            // 05. FROST SENTINEL — Vệ binh giáp nặng tinh thể băng
            this.sprites['class_frost_sentinel'] = this._fromGrid([
                '....c......c....',
                '...ccIIIIIIcc...',
                '..ccIIIIIIIIcc..',
                '..IIkWWIIWWkII..',
                '..IIIIIIIIIIII..',
                '.ccIIIIIIIIIIcc.',
                '.cIIddIIIIIddIc.',
                '.cIIIddIIddIIIc.',
                '..IIIIIIIIIIII..',
                '..IIIccccccIII..',
                '...III....III...',
                '...III....III...',
                '..IIII....IIII..',
                '................',
                '................',
                '................'
            ], {
                I: '#346F91', c: '#72EDFF', W: '#FFFFFF', d: '#1B3850', k: '#0E1C2B'
            }, 3);

            // 06. NECROMANCER — Pháp sư vương miện sừng & ánh sáng linh hồn lục
            this.sprites['class_necromancer'] = this._fromGrid([
                '...G..G..G..G...',
                '...GGGGGGGGGG...',
                '....kkkkkkkk....',
                '...kkSSkkSSkk...',
                '...kkkkkkkkkk...',
                '..ppkkkkkkkkpp..',
                '.pp.kkSSSSkk.pp.',
                '....kkkkkkkk....',
                '...kkppSSppkk...',
                '...kkkkkkkkkk...',
                '..kkkk.kk.kkkk..',
                '..kkk......kkk..',
                '....S......S....',
                '................',
                '................',
                '................'
            ], {
                k: '#1C1D2B', S: '#70DD78', p: '#6F42C1', G: '#C5D1B8'
            }, 3);
        }

        _buildEnemySprites() {
            // 01. Hollow
            this.sprites['enemy_hollow'] = this._fromGrid([
                '....mmmm....',
                '...mmmmmm...',
                '..mmkmmkmm..',
                '..mmmmmmmm..',
                '...mmkkmm...',
                '..mmmmmmmm..',
                '..m.mmmm.m..',
                '....m..m....',
                '...m....m...'
            ], { m: '#8D99AE', k: '#11141F' }, 3);

            // 02. Stalker (nhọn, gầy, mắt đỏ)
            this.sprites['enemy_stalker'] = this._fromGrid([
                '..r......r..',
                '...rr..rr...',
                '..rrrrrrrr..',
                '.rrYrrrrYrr.',
                '..rrrrrrrr..',
                '.r..rrrr..r.',
                'r...r..r...r',
                '...r....r...'
            ], { r: '#C93A5C', Y: '#FFE066' }, 3);

            // 03. Brute (đồ sộ, vai giáp lớn)
            this.sprites['enemy_brute'] = this._fromGrid([
                '....bbbb....',
                '..bbbbbbbb..',
                '.bbGGGGGGbb.',
                'bbbGYYYYGbbb',
                'bbbbbbbbbbbb',
                'bbGGbbbbGGbb',
                'bbbbbbbbbbbb',
                '.bbbb..bbbb.',
                '.bbb....bbb.',
                '.bb......bb.'
            ], { b: '#7C4D3A', G: '#C87D55', Y: '#FF623D' }, 4);

            // 04. Spitter (đầu độc lục phát sáng)
            this.sprites['enemy_spitter'] = this._fromGrid([
                '...gggggg...',
                '..gGGGGGGg..',
                '.gGkGGGGkGg.',
                '.gGGGGGGGGg.',
                '..gGGkkGGg..',
                '...gggggg...',
                '..g..gg..g..',
                '.g........g.'
            ], { g: '#2B6E38', G: '#70DD78', k: '#0F1F14' }, 3);

            // 05. Exploder (lõi lửa bùng cháy)
            this.sprites['enemy_exploder'] = this._fromGrid([
                '....f..f....',
                '..ffFFFFff..',
                '.fFFYYYYFFf.',
                '.fFYWWWWYFf.',
                '.fFFYYYYFFf.',
                '..ffFFFFff..',
                '...f....f...'
            ], { f: '#A8261B', F: '#FF623D', Y: '#FFB347', W: '#FFF8D6' }, 3);

            // 06. Necrotic Priest (mũ chóp dài & trượng hồi máu)
            this.sprites['enemy_necrotic_priest'] = this._fromGrid([
                '.....pp.....',
                '....pppp....',
                '...ppGGpp...',
                '...pGkkGp...',
                '..pppppppp..',
                '.pp.pGGp.pp.',
                '....pppp....',
                '...pp..pp...'
            ], { p: '#294F35', G: '#95E08E', k: '#0F1812' }, 3);

            // 07. Phantom (u hồn tím mờ ảo)
            this.sprites['enemy_phantom'] = this._fromGrid([
                '....vvvv....',
                '...vVVVVv...',
                '..vVWvvWVv..',
                '..vVVVVVVv..',
                '..vVVVVVVv..',
                '..vV.vV.vV..',
                '..v..v...v..'
            ], { v: '#5D329E', V: '#B875FF', W: '#FFFFFF' }, 3);

            // 08. Shield Bearer (khiên xanh dương lớn phía trước)
            this.sprites['enemy_shield_bearer'] = this._fromGrid([
                '...bbbbbb...',
                '..bBBBBBBb..',
                '.bbBWWWWBbb.',
                '.bBBBBBBBBb.',
                '.bBbbbbbbBb.',
                '.bbBBBBBBbb.',
                '..bBBBBBBb..',
                '...bb..bb...'
            ], { b: '#254473', B: '#5FA8FF', W: '#D9F0FF' }, 3);

            // 09. Splitter (lõi băng phân bào 3 nhân)
            this.sprites['enemy_splitter'] = this._fromGrid([
                '..cc....cc..',
                '.cCCc..cCCc.',
                '..cCCCCCCc..',
                '.cCCWWWWCCc.',
                '..cCCCCCCc..',
                '...cCCCCc...',
                '....c..c....'
            ], { c: '#2D7E96', C: '#72EDFF', W: '#FFFFFF' }, 3);

            // 10. Hunter (cánh nhọn màu vàng kim săn mồi)
            this.sprites['enemy_hunter'] = this._fromGrid([
                'g..........g',
                'gg..gggg..gg',
                '.gggGGGGggg.',
                '..gGrrrrGg..',
                '...gggggg...',
                '..gg.gg.gg..',
                '.g........g.'
            ], { g: '#946E2B', G: '#E8BC66', r: '#FF3B5C' }, 3);
        }

        _buildBossSprites() {
            const makeBoss = (primary, glow, dark) => this._fromGrid([
                '..g..........g..',
                '.gg..pppppp..gg.',
                '.ggppDDDDDDppgg.',
                '..ppDggDDggDpp..',
                '.pppDDDDDDDDppp.',
                'ppppDggggggDpppp',
                'ppp.pppppppp.ppp',
                'pp..ppGGGGpp..pp',
                '....pppppppp....',
                '...pppDDDDppp...',
                '..ppp..pp..ppp..',
                '..pp........pp..'
            ], { p: primary, g: glow, G: '#FFFFFF', D: dark }, 5);

            this.sprites['boss_ignaroth'] = makeBoss('#B5321D', '#FF9F2E', '#2B0E0A');
            this.sprites['boss_velkara'] = makeBoss('#297699', '#72EDFF', '#0C1E2E');
            this.sprites['boss_nexar'] = makeBoss('#5A2899', '#D1A6FF', '#140924');
            this.sprites['boss_malgrim'] = makeBoss('#256B3D', '#70DD78', '#0C1F12');
            this.sprites['boss_azrael'] = makeBoss('#9C7526', '#FFE066', '#1F160A');
        }

        /**
         * Vẽ icon 32x32 sắc nét cho 18 Vũ Khí & 24 Buff.
         */
        _buildIcons() {
            const makeIcon = (bg, drawFn) => {
                const c = document.createElement('canvas');
                c.width = 40;
                c.height = 40;
                const ctx = c.getContext('2d');
                ctx.fillStyle = bg || '#191E2E';
                ctx.fillRect(0, 0, 40, 40);
                drawFn(ctx);
                return c;
            };

            const icons = {
                sword_fire: ['#2B1514', (ctx) => {
                    ctx.strokeStyle = '#FF623D'; ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.moveTo(8, 32); ctx.lineTo(32, 8); ctx.stroke();
                    ctx.strokeStyle = '#FFE066'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.moveTo(12, 28); ctx.lineTo(30, 10); ctx.stroke();
                    ctx.strokeStyle = '#E8BC66'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(10, 22); ctx.lineTo(18, 30); ctx.stroke();
                }],
                codex_lightning: ['#141D30', (ctx) => {
                    ctx.fillStyle = '#2B4C8C'; ctx.fillRect(9, 7, 22, 26);
                    ctx.strokeStyle = '#5FA8FF'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.moveTo(22, 11); ctx.lineTo(15, 21); ctx.lineTo(21, 21); ctx.lineTo(17, 30); ctx.stroke();
                }],
                bow_void: ['#211533', (ctx) => {
                    ctx.strokeStyle = '#B875FF'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.arc(16, 20, 12, -1.2, 1.2); ctx.stroke();
                    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.moveTo(10, 20); ctx.lineTo(33, 20); ctx.stroke();
                }],
                scythe_blood: ['#2B121B', (ctx) => {
                    ctx.strokeStyle = '#9AA3B2'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(12, 33); ctx.lineTo(26, 9); ctx.stroke();
                    ctx.strokeStyle = '#DC3657'; ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.arc(22, 16, 11, -2.4, -0.3); ctx.stroke();
                }],
                hammer_ice: ['#112530', (ctx) => {
                    ctx.strokeStyle = '#8E99B3'; ctx.lineWidth = 3.5;
                    ctx.beginPath(); ctx.moveTo(20, 34); ctx.lineTo(20, 14); ctx.stroke();
                    ctx.fillStyle = '#72EDFF'; ctx.fillRect(9, 8, 22, 11);
                }],
                lantern_soul: ['#14261E', (ctx) => {
                    ctx.strokeStyle = '#E8BC66'; ctx.lineWidth = 2;
                    ctx.strokeRect(13, 12, 14, 18);
                    ctx.fillStyle = '#70DD78';
                    ctx.beginPath(); ctx.arc(20, 21, 5, 0, Math.PI * 2); ctx.fill();
                }],
                orbital_blades: ['#262014', (ctx) => {
                    ctx.strokeStyle = '#E8BC66'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(20, 20, 12, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = '#FFE08A';
                    ctx.fillRect(18, 4, 4, 9); ctx.fillRect(18, 27, 4, 9);
                }],
                thunder_chain: ['#131F33', (ctx) => {
                    ctx.strokeStyle = '#5FA8FF'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(8, 12); ctx.lineTo(18, 18); ctx.lineTo(14, 24); ctx.lineTo(31, 30); ctx.stroke();
                }],
                meteor_call: ['#2E1612', (ctx) => {
                    ctx.fillStyle = '#FF623D'; ctx.beginPath(); ctx.arc(24, 24, 9, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(7, 7); ctx.lineTo(20, 20); ctx.stroke();
                }],
                frost_nova: ['#112530', (ctx) => {
                    ctx.strokeStyle = '#72EDFF'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.arc(20, 20, 12, 0, Math.PI * 2); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(20, 6); ctx.lineTo(20, 34); ctx.moveTo(6, 20); ctx.lineTo(34, 20); ctx.stroke();
                }],
                void_core: ['#1E1233', (ctx) => {
                    ctx.strokeStyle = '#B875FF'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.arc(20, 20, 12, 0, Math.PI * 2); ctx.stroke();
                    ctx.fillStyle = '#07050E'; ctx.beginPath(); ctx.arc(20, 20, 7, 0, Math.PI * 2); ctx.fill();
                }],
                venom_cloud: ['#142818', (ctx) => {
                    ctx.fillStyle = '#70DD78';
                    ctx.beginPath(); ctx.arc(15, 22, 7, 0, Math.PI * 2); ctx.arc(24, 21, 8, 0, Math.PI * 2); ctx.arc(20, 15, 6, 0, Math.PI * 2); ctx.fill();
                }],
                phantom_swords: ['#1D1733', (ctx) => {
                    ctx.strokeStyle = '#9F8CFF'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.moveTo(8, 28); ctx.lineTo(24, 10); ctx.moveTo(16, 30); ctx.lineTo(32, 12); ctx.stroke();
                }],
                solar_beam: ['#2E2511', (ctx) => {
                    ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 7;
                    ctx.beginPath(); ctx.moveTo(6, 34); ctx.lineTo(34, 6); ctx.stroke();
                    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.moveTo(6, 34); ctx.lineTo(34, 6); ctx.stroke();
                }],
                blood_spear: ['#2B1218', (ctx) => {
                    ctx.strokeStyle = '#DC3657'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(7, 33); ctx.lineTo(31, 9); ctx.stroke();
                    ctx.fillStyle = '#FF7591'; ctx.beginPath(); ctx.moveTo(33, 7); ctx.lineTo(23, 11); ctx.lineTo(29, 17); ctx.closePath(); ctx.fill();
                }],
                soul_wisps: ['#132924', (ctx) => {
                    ctx.fillStyle = '#76F5C4';
                    ctx.beginPath(); ctx.arc(14, 16, 5, 0, Math.PI * 2); ctx.arc(26, 23, 5, 0, Math.PI * 2); ctx.fill();
                }],
                earthquake: ['#291E12', (ctx) => {
                    ctx.strokeStyle = '#D99B52'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(6, 22); ctx.lineTo(14, 14); ctx.lineTo(21, 27); ctx.lineTo(28, 12); ctx.lineTo(34, 22); ctx.stroke();
                }],
                arcane_missiles: ['#1B1833', (ctx) => {
                    ctx.fillStyle = '#A18CFF';
                    ctx.beginPath(); ctx.arc(12, 26, 4, 0, Math.PI * 2); ctx.arc(20, 19, 4, 0, Math.PI * 2); ctx.arc(28, 12, 4, 0, Math.PI * 2); ctx.fill();
                }]
            };

            for (const k in icons) {
                this.sprites['icon_' + k] = makeIcon(icons[k][0], icons[k][1]);
            }

            // Buff Icons (sử dụng hình biểu tượng rõ ràng theo nhóm màu)
            const buffSymbols = {
                buff_dmg: ['#FF623D', '⚔'],
                buff_as: ['#FFB347', '⚡'],
                buff_crit: ['#E8BC66', '◎'],
                buff_critdmg: ['#DC3657', '✦'],
                buff_aoe: ['#F2994A', '◉'],
                buff_hp: ['#E0435B', '♥'],
                buff_armour: ['#9AA3B2', '⛨'],
                buff_regen: ['#70DD78', '✚'],
                buff_leech: ['#DC3657', '🩸'],
                buff_speed: ['#72EDFF', '»'],
                buff_luck: ['#E8BC66', '★'],
                buff_exp: ['#8B7BFF', '◈'],
                buff_cdr: ['#5FA8FF', '⧗'],
                buff_dur: ['#B875FF', '∞'],
                buff_proj: ['#B875FF', '❖'],
                buff_pierce: ['#DCE3F0', '➹'],
                buff_chain: ['#5FA8FF', '☍'],
                buff_elem: ['#72EDFF', '❂'],
                buff_rage: ['#FF623D', '🔥'],
                buff_revive: ['#FF7591', '❤'],
                buff_ult: ['#E8BC66', '☀'],
                buff_thorns: ['#70DD78', '✶'],
                buff_evasion: ['#B875FF', '◐'],
                buff_dot: ['#70DD78', '☣']
            };

            for (const k in buffSymbols) {
                const [col, sym] = buffSymbols[k];
                this.sprites['icon_' + k] = makeIcon('#161B2A', (ctx) => {
                    ctx.strokeStyle = col;
                    ctx.lineWidth = 2;
                    ctx.strokeRect(3, 3, 34, 34);
                    ctx.fillStyle = col;
                    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(sym, 20, 21);
                });
            }
        }
    }

    Eclipse.SpriteCache = SpriteCache;
})(typeof window !== 'undefined' ? window : global);
