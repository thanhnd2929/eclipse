/**
 * ============================================================================
 * DATA: 26 VŨ KHÍ (6 ĐỘC QUYỀN CLASS + 12 GỐC + 8 VŨ KHÍ MỚI W01–W08)
 * ============================================================================
 * Hệ thống Weapon Tags chuẩn hóa giúp tương thích chính xác với 40 Support Skills:
 * projectile, melee, area, fire, cold, lightning, physical, void, poison,
 * bleeding, magic, summon, duration, dot, beam, orbital, chain, explosion,
 * hit, attack, spell, channeling, movement
 *
 * Mọi vũ khí đều có >= 10 Support tương thích (dễ dàng lấp đầy 5 Support Socket).
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.WEAPONS = [
        // ==================== 6 VŨ KHÍ ĐỘC QUYỀN CLASS ====================
        {
            id: 'infernal_greatsword', name: 'Infernal Greatsword', viName: 'Đại Kiếm Địa Ngục',
            exclusiveClass: 'ash_knight', damageType: 'fire', conversionFromPhysical: 0.65,
            color: '#FF623D', icon: 'sword_fire',
            baseDamage: 24, dmgPerLv: 5.5, skillMult: 1.15, cooldown: 1.35, range: 132,
            tags: ['melee', 'fire', 'area', 'orbital', 'hit', 'attack', 'dot'],
            desc: 'Vòng kiếm lửa xoay quanh cơ thể, chém xuyên và thiêu đốt kẻ thù áp sát.',
            milestones: {
                4: 'Lv4: Thêm lưỡi kiếm thứ 2 đối xứng & gây Ignite mạnh hơn.',
                8: 'Lv8: Mỗi vòng xoay phóng ra sóng lửa rộng mở rộng phạm vi.',
                12: 'Lv12 AWAKENING: 4 đại kiếm rực cháy liên tục kích nổ Nova Lửa mỗi 2 giây.'
            }
        },
        {
            id: 'thunder_codex', name: 'Thunder Codex', viName: 'Cổ Thư Thiên Lôi',
            exclusiveClass: 'storm_weaver', damageType: 'lightning',
            color: '#5FA8FF', icon: 'codex_lightning',
            baseDamage: 20, dmgPerLv: 4.8, skillMult: 1.05, cooldown: 1.15, range: 430,
            tags: ['lightning', 'chain', 'magic', 'spell', 'hit', 'area'],
            desc: 'Phóng tia sét tự động nảy giữa nhiều kẻ địch, cộng dồn sát thương theo nội tại.',
            milestones: {
                4: 'Lv4: Phóng đồng thời 2 tia sét khởi đầu & tăng số lần nảy.',
                8: 'Lv8: Mục tiêu cuối cùng bị sét giáng từ trên trời gây AoE Shock.',
                12: 'Lv12 AWAKENING: 3 chuỗi sét cực đại tạo lưới điện giật liên hồi quanh mục tiêu.'
            }
        },
        {
            id: 'eclipse_bow', name: 'Eclipse Bow', viName: 'Cung Nhật Thực',
            exclusiveClass: 'void_ranger', damageType: 'void', conversionFromPhysical: 0.5,
            color: '#B875FF', icon: 'bow_void',
            baseDamage: 22, dmgPerLv: 5.2, skillMult: 1.2, cooldown: 0.85, range: 570,
            tags: ['projectile', 'void', 'physical', 'hit', 'attack', 'chain'],
            desc: 'Bắn mũi tên Hư Không xuyên qua nhiều mục tiêu với tỷ lệ chí mạng tăng theo cự ly.',
            milestones: {
                4: 'Lv4: Bắn loạt 3 mũi tên hình quạt với tốc độ bay cực nhanh.',
                8: 'Lv8: Đòn xuyên thứ 3 trở đi kích nổ vết rách Hư Không nhỏ.',
                12: 'Lv12 AWAKENING: Bắn 5 mũi tên Nhật Thực liên hoàn, mỗi mũi tên để lại vệt nổ kéo dài.'
            }
        },
        {
            id: 'crimson_scythe', name: 'Crimson Scythe', viName: 'Lưỡi Hái Huyết Sát',
            exclusiveClass: 'blood_reaper', damageType: 'physical',
            color: '#DC3657', icon: 'scythe_blood',
            baseDamage: 28, dmgPerLv: 6.2, skillMult: 1.25, cooldown: 1.2, range: 158,
            tags: ['melee', 'physical', 'bleeding', 'area', 'hit', 'attack', 'dot'],
            desc: 'Vung lưỡi hái vòng cung cực rộng gây chảy máu sâu và hút sinh lực.',
            milestones: {
                4: 'Lv4: Chém hai nhát liên tiếp (trước và sau), mở rộng góc quét.',
                8: 'Lv8: Phóng thêm lưỡi liềm máu bay boomerang xuyên kẻ địch.',
                12: 'Lv12 AWAKENING: Chém 360° Huyết Trảm tạo lốc máu rút sinh lực toàn khu vực.'
            }
        },
        {
            id: 'glacier_hammer', name: 'Glacier Hammer', viName: 'Búa Băng Hà',
            exclusiveClass: 'frost_sentinel', damageType: 'cold', conversionFromPhysical: 0.6,
            color: '#72EDFF', icon: 'hammer_ice',
            baseDamage: 27, dmgPerLv: 6.0, skillMult: 1.2, cooldown: 1.55, range: 180,
            tags: ['melee', 'cold', 'physical', 'area', 'explosion', 'hit', 'attack'],
            desc: 'Đập búa tạo sóng chấn động băng tích lũy Freeze Buildup và phá giáp kẻ địch.',
            milestones: {
                4: 'Lv4: Tạo 2 đợt sóng chấn động băng liên tiếp với bán kính lớn hơn.',
                8: 'Lv8: Bắn ra 6 gai băng tỏa tròn theo mỗi cú đập.',
                12: 'Lv12 AWAKENING: Đập Băng Cực Hàn — đóng băng tức thì vòng trong & nổ cột băng liên hoàn.'
            }
        },
        {
            id: 'soul_lantern', name: 'Soul Lantern', viName: 'Lồng Đèn Linh Hồn',
            exclusiveClass: 'necromancer', damageType: 'void',
            color: '#70DD78', icon: 'lantern_soul',
            baseDamage: 16, dmgPerLv: 4.0, skillMult: 1.0, cooldown: 1.8, range: 460,
            tags: ['summon', 'void', 'duration', 'magic', 'spell', 'hit'],
            desc: 'Triệu hồi các linh hồn bóng tối tự động săn đuổi và nguyền rủa kẻ thù.',
            milestones: {
                4: 'Lv4: Tăng số lượng linh hồn duy trì & chúng có đòn càn lướt Curse.',
                8: 'Lv8: Linh hồn bắn đạn linh lực tầm xa và phát nổ khi hết thời gian.',
                12: 'Lv12 AWAKENING: Triệu hồi Tử Linh Vương cùng đàn bóng ma nổ dây chuyền cực mạnh.'
            }
        },

        // ==================== 12 VŨ KHÍ BỔ SUNG GỐC ====================
        {
            id: 'orbital_blades', name: 'Orbital Blades', viName: 'Kiếm Quỹ Đạo',
            exclusiveClass: null, damageType: 'physical',
            color: '#E8BC66', icon: 'orbital_blades',
            baseDamage: 15, dmgPerLv: 3.6, skillMult: 0.9, cooldown: 0.1, range: 118,
            tags: ['melee', 'physical', 'orbital', 'hit', 'attack'],
            desc: 'Các lưỡi kiếm sắc bén quay liên tục quanh nhân vật, chém nát kẻ thù lại gần.',
            milestones: {
                4: 'Lv4: Tăng lên 4 thanh kiếm & tăng tốc độ xoay.',
                8: 'Lv8: Thêm vòng kiếm ngoài quay ngược chiều bảo vệ hai tầng.',
                12: 'Lv12 AWAKENING: Định kỳ phóng tỏa toàn bộ kiếm ra xa rồi thu hồi xuyên quái.'
            }
        },
        {
            id: 'thunder_chain', name: 'Thunder Chain', viName: 'Xích Sét',
            exclusiveClass: null, damageType: 'lightning',
            color: '#5FA8FF', icon: 'thunder_chain',
            baseDamage: 19, dmgPerLv: 4.5, skillMult: 1.0, cooldown: 1.35, range: 410,
            tags: ['lightning', 'chain', 'magic', 'spell', 'hit'],
            desc: 'Phóng dòng điện cao thế nảy qua nhiều mục tiêu và gây trạng thái Shock.',
            milestones: {
                4: 'Lv4: Tăng +3 lần nảy và tăng mạnh tỷ lệ Shock.',
                8: 'Lv8: Mỗi lần nảy tạo tia phóng điện phụ gây sát thương AoE nhỏ.',
                12: 'Lv12 AWAKENING: Phóng 3 chuỗi siêu sét đồng thời, kéo dài phạm vi nảy toàn màn hình.'
            }
        },
        {
            id: 'meteor_call', name: 'Meteor Call', viName: 'Triệu Hồi Thiên Thạch',
            exclusiveClass: null, damageType: 'fire',
            color: '#FF623D', icon: 'meteor_call',
            baseDamage: 42, dmgPerLv: 9.5, skillMult: 1.45, cooldown: 2.5, range: 490,
            tags: ['projectile', 'fire', 'area', 'explosion', 'spell', 'duration', 'dot', 'hit'],
            desc: 'Gọi thiên thạch rực lửa giáng thẳng xuống cụm quái đông nhất, gây nổ lớn.',
            milestones: {
                4: 'Lv4: Gọi 2 thiên thạch mỗi đợt và để lại mặt đất cháy.',
                8: 'Lv8: Thiên thạch vỡ thành 6 mảnh lửa bắn tung tóe xung quanh.',
                12: 'Lv12 AWAKENING: Mưa Sao Băng 4 thiên thạch khổng lồ kèm sóng chấn động thiêu rụi.'
            }
        },
        {
            id: 'frost_nova', name: 'Frost Nova', viName: 'Sóng Băng Cực',
            exclusiveClass: null, damageType: 'cold',
            color: '#72EDFF', icon: 'frost_nova',
            baseDamage: 22, dmgPerLv: 5.0, skillMult: 1.05, cooldown: 2.2, range: 190,
            tags: ['cold', 'area', 'explosion', 'spell', 'hit'],
            desc: 'Giải phóng vòng sóng băng tỏa tròn làm chậm sâu và đóng băng kẻ địch.',
            milestones: {
                4: 'Lv4: Tăng 35% bán kính và đóng băng nhanh hơn gấp rưỡi.',
                8: 'Lv8: Bắn ra 2 vòng sóng băng liên tiếp (sóng thứ 2 gây thêm sát thương lên quái đã lạnh).',
                12: 'Lv12 AWAKENING: Bão Băng Tĩnh Lặng — đóng băng diện cực rộng và kích nổ cột băng.'
            }
        },
        {
            id: 'void_core', name: 'Void Core', viName: 'Lõi Hư Không',
            exclusiveClass: null, damageType: 'void',
            color: '#B875FF', icon: 'void_core',
            baseDamage: 26, dmgPerLv: 5.8, skillMult: 1.15, cooldown: 3.1, range: 450,
            tags: ['void', 'area', 'explosion', 'duration', 'spell', 'hit'],
            desc: 'Tạo hố đen trọng lực hút gom kẻ địch vào tâm rồi phát nổ dữ dội.',
            milestones: {
                4: 'Lv4: Lực hút mạnh hơn, gây sát thương liên tục theo thời gian và Curse.',
                8: 'Lv8: Triệu hồi 2 hố đen song sinh cùng lúc.',
                12: 'Lv12 AWAKENING: Kỳ Dị Hư Không — hố đen phóng tia hủy diệt xung quanh trước khi siêu nổ.'
            }
        },
        {
            id: 'venom_cloud', name: 'Venom Cloud', viName: 'Đám Mây Kịch Độc',
            exclusiveClass: null, damageType: 'poison',
            color: '#70DD78', icon: 'venom_cloud',
            baseDamage: 12, dmgPerLv: 3.0, skillMult: 0.75, cooldown: 2.1, range: 410,
            tags: ['poison', 'area', 'dot', 'duration', 'spell', 'hit'],
            desc: 'Tạo vùng sương độc ăn mòn gây sát thương liên tục và cộng dồn Poison.',
            milestones: {
                4: 'Lv4: Đám mây mở rộng dần theo thời gian & làm chậm kẻ địch bên trong.',
                8: 'Lv8: Phun ra 3 vùng độc liên tiếp tạo chuỗi địa hình độc hại.',
                12: 'Lv12 AWAKENING: Mây Tử Khí phát tán bào tử độc tìm mục tiêu mới mỗi 0.8 giây.'
            }
        },
        {
            id: 'phantom_swords', name: 'Phantom Swords', viName: 'Huyễn Kiếm Truy Kích',
            exclusiveClass: null, damageType: 'void', conversionFromPhysical: 0.4,
            color: '#9F8CFF', icon: 'phantom_swords',
            baseDamage: 18, dmgPerLv: 4.3, skillMult: 1.0, cooldown: 1.15, range: 490,
            tags: ['projectile', 'void', 'magic', 'spell', 'hit'],
            desc: 'Triệu hồi các thanh huyễn kiếm tự định vị và lao xuyên qua kẻ địch.',
            milestones: {
                4: 'Lv4: Triệu hồi 3 thanh kiếm mỗi lượt với khả năng xuyên mục tiêu.',
                8: 'Lv8: Kiếm sau khi đâm xuyên sẽ bẻ hướng tìm mục tiêu tiếp theo.',
                12: 'Lv12 AWAKENING: Kiếm Trận 6 thanh phóng liên thanh tốc độ ánh sáng để lại dư ảnh.'
            }
        },
        {
            id: 'solar_beam', name: 'Solar Beam', viName: 'Quang Tuyến Thái Dương',
            exclusiveClass: null, damageType: 'fire',
            color: '#FFD166', icon: 'solar_beam',
            baseDamage: 34, dmgPerLv: 7.5, skillMult: 1.3, cooldown: 2.35, range: 640,
            tags: ['fire', 'beam', 'area', 'spell', 'channeling', 'dot', 'hit'],
            desc: 'Bắn tia năng lượng mặt trời xuyên thủng hàng trăm quái vật trên một đường thẳng.',
            milestones: {
                4: 'Lv4: Tia rộng hơn 60% và đốt cháy mặt đất dọc theo đường bắn.',
                8: 'Lv8: Bắn 2 tia hình chữ V hoặc chữ X quét diện rộng.',
                12: 'Lv12 AWAKENING: Nhật Thực Quang Trụ — 4 tia năng lượng quét xoay thiêu đốt toàn màn hình.'
            }
        },
        {
            id: 'blood_spear', name: 'Blood Spear', viName: 'Huyết Thương',
            exclusiveClass: null, damageType: 'physical',
            color: '#DC3657', icon: 'blood_spear',
            baseDamage: 24, dmgPerLv: 5.5, skillMult: 1.15, cooldown: 1.05, range: 530,
            tags: ['projectile', 'physical', 'bleeding', 'dot', 'hit', 'attack'],
            desc: 'Phóng thương máu xuyên thủng nhiều kẻ địch và gây cộng dồn Bleeding.',
            milestones: {
                4: 'Lv4: Phóng 2 huyết thương song song với +2 Pierce.',
                8: 'Lv8: Thương máu tách thành 3 gai máu khi đâm trúng mục tiêu đầu tiên.',
                12: 'Lv12 AWAKENING: Huyết Long Thương xuyên vô hạn, hút máu nhẹ và gây vỡ máu trên đường bay.'
            }
        },
        {
            id: 'soul_wisps', name: 'Soul Wisps', viName: 'Hồn Hỏa Ma Trơi',
            exclusiveClass: null, damageType: 'void',
            color: '#76F5C4', icon: 'soul_wisps',
            baseDamage: 17, dmgPerLv: 4.1, skillMult: 0.95, cooldown: 1.6, range: 470,
            tags: ['summon', 'void', 'duration', 'explosion', 'area', 'spell', 'hit'],
            desc: 'Triệu hồi các đốm hồn hỏa tự động lao vào kẻ thù và phát nổ năng lượng tâm linh.',
            milestones: {
                4: 'Lv4: Triệu hồi 3 hồn hỏa mỗi đợt với bán kính nổ lớn hơn.',
                8: 'Lv8: Hồn hỏa quay quanh nhân vật rồi tăng tốc lao vào cụm quái gây Curse.',
                12: 'Lv12 AWAKENING: Bầy 5 Linh Hồn Cổ Đại phát nổ liên hoàn 2 lần trước khi tan biến.'
            }
        },
        {
            id: 'earthquake', name: 'Earthquake', viName: 'Địa Chấn Vỡ Đất',
            exclusiveClass: null, damageType: 'physical',
            color: '#D99B52', icon: 'earthquake',
            baseDamage: 30, dmgPerLv: 6.8, skillMult: 1.25, cooldown: 2.3, range: 225,
            tags: ['melee', 'physical', 'area', 'explosion', 'duration', 'hit'],
            desc: 'Tạo nhiều đợt sóng địa chấn lan rộng từ nhân vật, hất lùi và nghiền nát kẻ địch.',
            milestones: {
                4: 'Lv4: Tạo 2 dư chấn nối tiếp nhau với phạm vi mở rộng.',
                8: 'Lv8: Để lại các vết nứt dung nham dọc theo mặt đất gây sát thương liên tục.',
                12: 'Lv12 AWAKENING: Đại Địa Sụp Đổ — 3 vòng địa chấn cực đại kèm mảnh đá phun trào.'
            }
        },
        {
            id: 'arcane_missiles', name: 'Arcane Missiles', viName: 'Tên Lửa Bí Ẩn',
            exclusiveClass: null, damageType: 'lightning',
            color: '#A18CFF', icon: 'arcane_missiles',
            baseDamage: 14, dmgPerLv: 3.4, skillMult: 0.85, cooldown: 0.95, range: 550,
            tags: ['projectile', 'lightning', 'magic', 'spell', 'hit', 'chain'],
            desc: 'Phóng loạt đạn phép thuật tự truy đuổi mục tiêu nhanh và chính xác.',
            milestones: {
                4: 'Lv4: Tăng số đạn cơ bản lên 4 viên mỗi loạt với góc rẽ gắt hơn.',
                8: 'Lv8: Đạn nổ lan nhỏ khi trúng mục tiêu & tăng tốc độ bắn.',
                12: 'Lv12 AWAKENING: Mưa Đạn Bí Thuật 8 viên liên thanh, mỗi viên nảy thêm 2 mục tiêu.'
            }
        },

        // ==================== 8 VŨ KHÍ MỚI (W01 – W08) ====================
        {
            id: 'death_bell', name: 'Death Bell', viName: 'Chuông Tang',
            exclusiveClass: null, damageType: 'void',
            color: '#C7B8FF', icon: 'death_bell',
            baseDamage: 26, dmgPerLv: 6.0, skillMult: 1.15, cooldown: 2.0, range: 215,
            tags: ['area', 'explosion', 'void', 'magic', 'spell', 'duration', 'hit'],
            desc: 'Tạo sóng âm hình vành khuyên tím bạc lan rộng từ nhân vật; mép sóng gây sát thương mạnh hơn (+45%).',
            milestones: {
                4: 'Lv4: Tạo thêm Echo Wave vang vọng thứ hai sau 0.4s.',
                8: 'Lv8: Sóng âm sau khi đạt cực đại sẽ dội ngược về tâm nhân vật.',
                12: 'Lv12 AWAKENING: Giao điểm giữa hai vòng sóng âm tạo vùng chấn động gây choáng ngắn.'
            }
        },
        {
            id: 'magnetic_spear', name: 'Magnetic Spear', viName: 'Lao Từ Cực',
            exclusiveClass: null, damageType: 'lightning',
            color: '#5FA8FF', icon: 'magnetic_spear',
            baseDamage: 23, dmgPerLv: 5.4, skillMult: 1.1, cooldown: 1.7, range: 430,
            tags: ['projectile', 'lightning', 'area', 'duration', 'chain', 'hit', 'attack'],
            desc: 'Phóng ngọn lao năng lượng ghim xuống mặt đất; hai ngọn lao liên kết nhau bằng hồ quang điện cắt quái.',
            milestones: {
                4: 'Lv4: Tăng số điểm ghim tối đa lên 4 ngọn lao cùng lúc.',
                8: 'Lv8: Từ trường dọc dây điện hút kéo quái thường vào đường hồ quang.',
                12: 'Lv12 AWAKENING: 3 ngọn lao khép thành Tam Giác Điện Trường giật nổ mọi kẻ địch bên trong.'
            }
        },
        {
            id: 'night_thread', name: 'Night Thread', viName: 'Kim Chỉ Đêm',
            exclusiveClass: null, damageType: 'physical',
            color: '#DC3657', icon: 'night_thread',
            baseDamage: 21, dmgPerLv: 4.9, skillMult: 1.05, cooldown: 1.25, range: 490,
            tags: ['projectile', 'physical', 'bleeding', 'duration', 'dot', 'hit', 'movement'],
            desc: 'Phóng kim năng lượng xuyên mục tiêu và khâu liên kết kẻ địch bằng sợi chỉ đỏ thẫm.',
            milestones: {
                4: 'Lv4: Mỗi mũi kim liên kết tối đa 5 mục tiêu liên tiếp.',
                8: 'Lv8: Sợi chỉ siết chặt sau 1.2s kéo sát nhóm quái và gây sát thương cắt mạnh.',
                12: 'Lv12 AWAKENING: Khi bạn Dash, toàn bộ sợi chỉ đồng loạt cắt ngang chém nát đội hình địch.'
            }
        },
        {
            id: 'firefly_hive', name: 'Firefly Hive', viName: 'Tổ Đom Đóm',
            exclusiveClass: null, damageType: 'fire',
            color: '#FFE066', icon: 'firefly_hive',
            baseDamage: 15, dmgPerLv: 3.7, skillMult: 0.9, cooldown: 1.45, range: 460,
            tags: ['summon', 'fire', 'duration', 'magic', 'spell', 'hit'],
            desc: 'Triệu hồi đàn đom đóm năng lượng tự động săn đuổi kẻ địch rồi quay trở về bên bạn.',
            milestones: {
                4: 'Lv4: Tăng mạnh số lượng đom đóm trong đàn (lên 6 con).',
                8: 'Lv8: Đom đóm mang dấu ấn nguyên tố gây nổ Ignite / Shock khi tấn công.',
                12: 'Lv12 AWAKENING: Đàn đom đóm định kỳ hợp thể thành Linh Thú Ánh Sáng càn quét cụm quái.'
            }
        },
        {
            id: 'solar_axe', name: 'Solar Axe', viName: 'Rìu Nhật Luân',
            exclusiveClass: null, damageType: 'fire', conversionFromPhysical: 0.5,
            color: '#FF9F2E', icon: 'solar_axe',
            baseDamage: 25, dmgPerLv: 5.8, skillMult: 1.15, cooldown: 1.5, range: 360,
            tags: ['orbital', 'melee', 'projectile', 'fire', 'explosion', 'hit', 'attack'],
            desc: 'Rìu lửa xoay quanh nhân vật rồi tự động phóng vọt về cụm quái đông nhất.',
            milestones: {
                4: 'Lv4: Tạo thêm vòng quay rìu thứ hai bảo vệ tầm trung.',
                8: 'Lv8: Rìu phóng đi tự động quay boomerang xuyên quái trở về.',
                12: 'Lv12 AWAKENING: Giao điểm giữa hai quỹ đạo rìu kích nổ Vầng Nhật Luân thiêu rụi.'
            }
        },
        {
            id: 'sunset_prism', name: 'Sunset Prism', viName: 'Kính Tàn Dương',
            exclusiveClass: null, damageType: 'fire',
            color: '#FF7E47', icon: 'sunset_prism',
            baseDamage: 28, dmgPerLv: 6.4, skillMult: 1.2, cooldown: 2.15, range: 460,
            tags: ['beam', 'fire', 'area', 'duration', 'dot', 'spell', 'channeling', 'hit'],
            desc: 'Phóng tia quang tuyến quét hình cung rộng trước mặt và để lại vệt nhiệt rực cháy dưới đất.',
            milestones: {
                4: 'Lv4: Tia quang tuyến tự động quét ngược lại lần hai.',
                8: 'Lv8: Tại cuối cung quét, tia tách thành 3 nhánh ánh sáng đốt xuyên.',
                12: 'Lv12 AWAKENING: Toàn bộ vệt nhiệt trên mặt đất nối liền và đồng loạt phát nổ.'
            }
        },
        {
            id: 'earth_drum', name: 'Earth Drum', viName: 'Trống Địa Mạch',
            exclusiveClass: null, damageType: 'physical',
            color: '#D99B52', icon: 'earth_drum',
            baseDamage: 29, dmgPerLv: 6.6, skillMult: 1.2, cooldown: 1.85, range: 340,
            tags: ['area', 'explosion', 'physical', 'melee', 'duration', 'movement', 'hit'],
            desc: 'Mỗi nhịp trống xé một vết nứt địa mạch dọc theo hướng di chuyển gần nhất của bạn.',
            milestones: {
                4: 'Lv4: Vết nứt phân nhánh chữ Y bao phủ gấp đôi diện tích.',
                8: 'Lv8: Kèm thêm đợt địa chấn vòng tròn ngay quanh chân nhân vật.',
                12: 'Lv12 AWAKENING: Mọi giao điểm giữa các vết nứt đồng loạt phun trào gai đá phát nổ.'
            }
        },
        {
            id: 'phase_blade', name: 'Phase Blade', viName: 'Kiếm Lệch Pha',
            exclusiveClass: null, damageType: 'void', conversionFromPhysical: 0.45,
            color: '#9F8CFF', icon: 'phase_blade',
            baseDamage: 26, dmgPerLv: 6.1, skillMult: 1.2, cooldown: 1.1, range: 170,
            tags: ['melee', 'void', 'physical', 'movement', 'hit', 'attack'],
            desc: 'Chém sắc bén về phía trước và lưu một bóng mờ tại vị trí xuất phát.',
            milestones: {
                4: 'Lv4: Bóng mờ tự thực hiện thêm một nhát chém trễ 0.3s.',
                8: 'Lv8: Dash giúp đổi góc chém toàn bộ bóng mờ hướng về kẻ địch gần nhất.',
                12: 'Lv12 AWAKENING: Hai đường kiếm cắt nhau thành chữ X phát nổ sát thương cực đại tại giao điểm.'
            }
        }
    ];

    Eclipse.WEAPON_MAP = Object.create(null);
    Eclipse.WEAPONS.forEach((w) => {
        Eclipse.WEAPON_MAP[w.id] = w;
    });
})(typeof window !== 'undefined' ? window : global);
