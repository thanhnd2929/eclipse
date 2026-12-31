/**
 * ============================================================================
 * DATA: 14 LOẠI QUÁI VẬT (10 GỐC + 4 HÀNH VI CHIẾN THUẬT MỚI) + 5 BOSS 3-PHASE
 * ============================================================================
 * 4 chủng mới giúp tạo nên trận chiến phối hợp tuyến trước - tuyến sau:
 * - Sniper: Tạo tia ngắm laser đỏ cảnh báo rõ trước khi bắn tốc độ cao (lộ diện khi Shield Bearer tách cánh!)
 * - Charger: Hạ trọng tâm lấy đà với vạch lao báo trước; lao trượt bị khựng 1.1s!
 * - Summoner: Triệu hồi tiểu quái từ tuyến sau (ưu tiên tiêu diệt sớm)
 * - Controller: Duy trì phép tạo vùng làm chậm / nguy hiểm có viền cảnh báo rõ (ngắt được bằng Armor Breaker / Sacred Bell)
 *
 * Lưu ý: Tăng kích thước hiển thị quái ~15% trong Enemy Renderer, giữ Hitbox khớp thân thực tế!
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.ENEMY_TYPES = [
        { id: 'hollow', name: 'Hollow', viName: 'Vong Hồn Rỗng', minTime: 0, weight: 28,
          hp: 36, damage: 9, speed: 84, armour: 2, radius: 14, exp: 7, color: '#8D99AE', behavior: 'chase',
          desc: 'Quái cơ bản áp sát theo cụm đông.' },
        { id: 'stalker', name: 'Stalker', viName: 'Kẻ Rình Rập', minTime: 10, weight: 20,
          hp: 25, damage: 11, speed: 152, armour: 0, radius: 12, exp: 9, color: '#E05A7A', behavior: 'flanker',
          desc: 'Máu thấp nhưng tốc độ cực cao, tản hai cánh bọc sườn người chơi.' },
        { id: 'brute', name: 'Brute', viName: 'Ác Quỷ Thiết Giáp', minTime: 25, weight: 13,
          hp: 125, damage: 19, speed: 60, armour: 26, radius: 22, exp: 18, color: '#C87D55', behavior: 'chase',
          desc: 'To lớn, nhiều HP và Armour chắn tuyến trước.' },
        { id: 'spitter', name: 'Spitter', viName: 'Ác Linh Phun Độc', minTime: 40, weight: 14,
          hp: 46, damage: 12, speed: 80, armour: 4, radius: 15, exp: 12, color: '#70DD78', behavior: 'spitter',
          preferredDist: 255, fireCooldown: 2.5, desc: 'Giữ khoảng cách và bắn đạn axit.' },
        { id: 'exploder', name: 'Exploder', viName: 'Bóng Ma Tự Bạo', minTime: 60, weight: 12,
          hp: 40, damage: 27, speed: 120, armour: 0, radius: 15, exp: 12, color: '#FF623D', behavior: 'exploder',
          explodeRadius: 76, desc: 'Áp sát người chơi, cảnh báo vòng đỏ rồi tự phát nổ.' },
        { id: 'shield_bearer', name: 'Shield Bearer', viName: 'Vệ Sĩ Khiên Đen', minTime: 75, weight: 12,
          hp: 118, damage: 15, speed: 70, armour: 32, radius: 19, exp: 18, color: '#5FA8FF', behavior: 'shield_bearer',
          auraRadius: 125, desc: 'Khiên lớn phía trước giảm 45% sát thương trực diện (điểm yếu sau lưng!), che chắn tuyến sau.' },
        { id: 'sniper', name: 'Eclipse Sniper', viName: 'Xạ Thủ Nhật Thực', minTime: 115, weight: 12,
          hp: 44, damage: 24, speed: 74, armour: 4, radius: 14, exp: 16, color: '#FF4D79', behavior: 'sniper',
          preferredDist: 350, aimDuration: 1.25, fireCooldown: 3.6,
          desc: 'Giương cung tạo đường ngắm đỏ cảnh báo trong 1.25s rồi bắn tia tốc độ cao.' },
        { id: 'charger', name: 'Dread Charger', viName: 'Chiến Ngưu Húc Phá', minTime: 135, weight: 11,
          hp: 96, damage: 23, speed: 86, armour: 16, radius: 19, exp: 18, color: '#FF9F2E', behavior: 'charger',
          chargeCooldown: 4.0, windupDuration: 0.75,
          desc: 'Hạ trọng tâm hiện vạch báo hướng rồi lao vọt đi; lao trượt sẽ bị khựng 1.1 giây!' },
        { id: 'necrotic_priest', name: 'Necrotic Priest', viName: 'Tư Tế Tử Linh', minTime: 150, weight: 8,
          hp: 70, damage: 10, speed: 72, armour: 8, radius: 16, exp: 18, color: '#95E08E', behavior: 'priest',
          healRadius: 155, healCooldown: 3.4, desc: 'Hồi máu cho đồng minh xung quanh từ tuyến sau.' },
        { id: 'phantom', name: 'Phantom', viName: 'U Hồn Ẩn Hiện', minTime: 165, weight: 10,
          hp: 52, damage: 16, speed: 108, armour: 4, radius: 14, exp: 15, color: '#B875FF', behavior: 'phantom',
          blinkCooldown: 4.4, desc: 'Tàng hình ngắn và dịch chuyển tập kích bất ngờ.' },
        { id: 'splitter', name: 'Splitter', viName: 'Ký Sinh Phân Bào', minTime: 185, weight: 9,
          hp: 75, damage: 13, speed: 88, armour: 6, radius: 18, exp: 15, color: '#72EDFF', behavior: 'splitter',
          splitCount: 3, desc: 'Khi chết tách thành 3 quái nhỏ cơ động (không tách dây chuyền).' },
        { id: 'summoner', name: 'Void Summoner', viName: 'Pháp Sư Triệu Hồi', minTime: 220, weight: 8,
          hp: 82, damage: 12, speed: 66, armour: 10, radius: 16, exp: 20, color: '#A18CFF', behavior: 'summoner',
          summonCooldown: 5.5, desc: 'Triệu hồi tiểu quái từ tuyến sau (có thể ngắt phép bằng đòn Phá Thế).' },
        { id: 'controller', name: 'Hex Controller', viName: 'Pháp Sư Khống Chế', minTime: 260, weight: 9,
          hp: 76, damage: 15, speed: 70, armour: 10, radius: 16, exp: 20, color: '#B875FF', behavior: 'controller',
          castCooldown: 4.6, desc: 'Duy trì phép tạo vùng làm chậm & nguy hiểm có cảnh báo trước để khóa hướng chạy.' },
        { id: 'hunter', name: 'Hunter', viName: 'Thợ Săn Bóng Đêm', minTime: 280, weight: 10,
          hp: 72, damage: 21, speed: 124, armour: 10, radius: 16, exp: 20, color: '#E8BC66', behavior: 'hunter',
          lungeCooldown: 3.3, desc: 'Dự đoán hướng chạy của người chơi và lao vọt đón đầu.' }
    ];

    Eclipse.ENEMY_MAP = Object.create(null);
    Eclipse.ENEMY_TYPES.forEach((e) => { Eclipse.ENEMY_MAP[e.id] = e; });

    // ==================== 5 BOSS CHÍNH (BỔ SUNG ROLE PHỐI HỢP MULTI-BOSS) ====================
    Eclipse.BOSSES = [
        {
            id: 'ignaroth', name: 'IGNAROTH', subtitle: 'LORD OF CINDERS', viTitle: 'Chúa Tể Tro Tàn',
            role: 'zone', entranceStyle: 'fissure',
            color: '#FF623D', bgTint: 'rgba(255, 70, 30, 0.08)',
            radius: 38, baseHp: 2400, baseDamage: 24, speed: 80, armour: 22, element: 'fire',
            skills: ['meteor_barrage', 'fire_ring', 'burning_ground'],
            desc: 'Phóng thiên thạch cảnh báo trước, tỏa vòng lửa mở rộng và tạo vùng đất thiêu đốt.'
        },
        {
            id: 'velkara', name: 'VELKARA', subtitle: 'QUEEN OF FROST', viTitle: 'Nữ Hoàng Băng Giá',
            role: 'ranged', entranceStyle: 'pillar',
            color: '#72EDFF', bgTint: 'rgba(70, 210, 255, 0.08)',
            radius: 36, baseHp: 3200, baseDamage: 26, speed: 90, armour: 28, element: 'cold',
            skills: ['ice_walls', 'frost_spikes', 'chill_pulse'],
            desc: 'Dựng tường băng chặn đường, phóng quạt gai băng và phát sóng làm chậm.'
        },
        {
            id: 'nexar', name: 'NEXAR', subtitle: 'THE VOID DEVOURER', viTitle: 'Kẻ Thôn Phệ Hư Không',
            role: 'chaser', entranceStyle: 'portal',
            color: '#B875FF', bgTint: 'rgba(155, 80, 255, 0.09)',
            radius: 38, baseHp: 4100, baseDamage: 30, speed: 96, armour: 24, element: 'void',
            skills: ['void_singularity', 'void_blink', 'rotating_beam'],
            desc: 'Triệu hồi hố đen hút người chơi, dịch chuyển tức thời và bắn tia Void quét xoay.'
        },
        {
            id: 'malgrim', name: 'MALGRIM', subtitle: 'THE UNDYING KING', viTitle: 'Vị Vua Bất Tử',
            role: 'summoner', entranceStyle: 'circle',
            color: '#70DD78', bgTint: 'rgba(80, 210, 110, 0.08)',
            radius: 40, baseHp: 5200, baseDamage: 32, speed: 76, armour: 34, element: 'poison',
            skills: ['summon_legion', 'consume_minions', 'death_waves'],
            desc: 'Triệu hồi quân đoàn tử linh, hấp thụ quái lân cận để hồi máu và phát sóng tử khí.'
        },
        {
            id: 'azrael', name: 'AZRAEL', subtitle: 'ECLIPSE INCARNATE', viTitle: 'Hóa Thân Nhật Thực',
            role: 'hybrid', entranceStyle: 'shadow_gather',
            color: '#E8BC66', bgTint: 'rgba(232, 188, 102, 0.09)',
            radius: 42, baseHp: 6800, baseDamage: 36, speed: 98, armour: 36, element: 'void',
            skills: ['eclipse_multi_element', 'rotating_beam', 'meteor_barrage', 'frost_spikes'],
            desc: 'Hội tụ nhiều nguyên tố, thay đổi hoàn toàn nhịp điệu và đòn đánh theo 3 Phase máu.'
        }
    ];

    Eclipse.BOSS_MAP = Object.create(null);
    Eclipse.BOSSES.forEach((b) => { Eclipse.BOSS_MAP[b.id] = b; });
})(typeof window !== 'undefined' ? window : global);
