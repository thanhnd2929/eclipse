/**
 * ============================================================================
 * DATA: 6 ARENA EFFECTS VỚI 5 CẤP ĐỘ HIẾM (COMMON -> LEGENDARY)
 * ============================================================================
 * Phân biệt rõ:
 * - Map Mechanic: Cơ chế cố định của địa hình suốt lượt chơi.
 * - Arena Effect: Hiệu ứng đấu trường được Roll (chịu ảnh hưởng Luck & Rarity)
 *   và biến đổi rõ rệt cả chỉ số lẫn cơ chế chiến đấu theo độ hiếm!
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.ARENA_EFFECTS = [
        {
            id: 'divine_thunder',
            name: 'DIVINE THUNDER', viName: 'Thiên Lôi Đấu Trường',
            color: '#5FA8FF', icon: 'thunder_chain',
            cooldown: 6.0, duration: 75,
            baseDesc: 'Cứ 6 giây, đấu trường giáng thiên lôi xuống cụm quái mật độ cao nhất.',
            tiers: {
                common:    { dmgPct: 1.00, radiusMult: 1.00, desc: '1 cột sét (100% D), vòng sáng nhỏ tại điểm chạm.' },
                uncommon:  { dmgPct: 1.45, radiusMult: 1.25, desc: '+25% bán kính, 145% D và tạo nhánh điện ở rìa nổ.' },
                rare:      { dmgPct: 2.00, radiusMult: 1.30, desc: '200% D, sét lan Lightning Arc sang thêm 3 mục tiêu gần nhất.' },
                epic:      { dmgPct: 2.85, radiusMult: 1.35, desc: '285% D, giáng 2 cột sét liên kết bằng điện trường làm chậm trong 2s.' },
                legendary: { dmgPct: 4.00, radiusMult: 1.50, desc: '400% D! 3 cột sét khép thành Tam Giác Điện Trường dồn về tâm rồi kích nổ siêu sét!' }
            }
        },
        {
            id: 'solar_flare',
            name: 'SOLAR FLARE', viName: 'Bão Thái Dương Đấu Trường',
            color: '#FF623D', icon: 'meteor_call',
            cooldown: 7.0, duration: 75,
            baseDesc: 'Cứ 7 giây, phun trào cột lửa mặt trời đốt cháy cụm quái đông.',
            tiers: {
                common:    { dmgPct: 1.00, radiusMult: 1.00, desc: '1 cột lửa phun trào (100% D) kèm Ignite cơ bản.' },
                uncommon:  { dmgPct: 1.45, radiusMult: 1.22, desc: '145% D, để lại hồ dung nham cháy trong 3 giây.' },
                rare:      { dmgPct: 2.00, radiusMult: 1.30, desc: '200% D, tạo vòng sóng lửa mở rộng đẩy lùi quái thường.' },
                epic:      { dmgPct: 2.85, radiusMult: 1.40, desc: '285% D, gọi 2 thiên thạch rực lửa liên tiếp vào hai cụm quái.' },
                legendary: { dmgPct: 4.00, radiusMult: 1.60, desc: '400% D! Triệu hồi Vòng Vương Miện Thái Dương 4 cột lửa quét tròn thiêu rụi toàn khu vực!' }
            }
        },
        {
            id: 'glacial_sanctuary',
            name: 'GLACIAL SANCTUARY', viName: 'Thánh Địa Băng Cực',
            color: '#72EDFF', icon: 'frost_nova',
            cooldown: 6.5, duration: 75,
            baseDesc: 'Cứ 6.5 giây, giải phóng sóng băng cực hàn kiểm soát đám đông.',
            tiers: {
                common:    { dmgPct: 0.90, radiusMult: 1.00, desc: 'Sóng băng làm chậm 30% quái quanh bạn (90% D).' },
                uncommon:  { dmgPct: 1.30, radiusMult: 1.25, desc: '130% D, tăng mạnh Freeze Buildup và hồi nhẹ 10 Shield.' },
                rare:      { dmgPct: 1.80, radiusMult: 1.35, desc: '180% D, đóng băng tức thì vòng gần và bắn 6 gai băng.' },
                epic:      { dmgPct: 2.55, radiusMult: 1.45, desc: '255% D, 2 đợt sóng băng liên hoàn khiến quái đóng băng chịu thêm +25% sát thương.' },
                legendary: { dmgPct: 3.60, radiusMult: 1.65, desc: '360% D! Bão Tuyết Vĩnh Cửu đóng băng diện cực rộng, tạo Khiên Băng +35% Max HP & kích nổ vỡ băng!' }
            }
        },
        {
            id: 'sanguine_altar',
            name: 'SANGUINE ALTAR', viName: 'Tế Đàn Huyết Nguyệt',
            color: '#DC3657', icon: 'blood_spear',
            cooldown: 7.5, duration: 75,
            baseDesc: 'Cứ 7.5 giây, hút sinh lực quái xung quanh để hồi máu và cường hóa sát thương.',
            tiers: {
                common:    { dmgPct: 0.85, healPct: 0.04, desc: 'Rút máu quái quanh bạn (85% D) và hồi 4% Max HP.' },
                uncommon:  { dmgPct: 1.20, healPct: 0.06, desc: '120% D, hồi 6% Max HP (dư chuyển thành Shield).' },
                rare:      { dmgPct: 1.65, healPct: 0.08, desc: '165% D, gây Bleeding diện rộng và hồi 8% Max HP.' },
                epic:      { dmgPct: 2.30, healPct: 0.10, desc: '230% D, tạo hào quang Huyết Nộ tăng +15% Attack Speed trong 4s.' },
                legendary: { dmgPct: 3.40, healPct: 0.14, desc: '340% D! Kết ấn Huyết Nguyệt rút máu 24 mục tiêu, hồi 14% HP + Shield & tăng +25% More Damage trong 4s!' }
            }
        },
        {
            id: 'void_rift',
            name: 'VOID RIFT', viName: 'Vết Nứt Hư Không',
            color: '#B875FF', icon: 'void_core',
            cooldown: 7.5, duration: 75,
            baseDesc: 'Cứ 7.5 giây, mở vết nứt trọng lực hút gom và nguyền rủa kẻ địch.',
            tiers: {
                common:    { dmgPct: 0.95, radiusMult: 1.00, desc: 'Mở vết nứt hút nhẹ quái và gây 95% D.' },
                uncommon:  { dmgPct: 1.35, radiusMult: 1.20, desc: '135% D, gắn Curse giảm giáp toàn bộ quái bị hút.' },
                rare:      { dmgPct: 1.90, radiusMult: 1.30, desc: '190% D, vết nứt phát nổ Hư Không khi khép lại.' },
                epic:      { dmgPct: 2.65, radiusMult: 1.40, desc: '265% D, mở 2 vết nứt song sinh hút gom hai cụm quái.' },
                legendary: { dmgPct: 3.80, radiusMult: 1.55, desc: '380% D! Sụp Đổ Đa Chiều: mở 3 hố đen nối liền thành tia cắt Hư Không xóa sạch tuyến quái!' }
            }
        },
        {
            id: 'astral_haste',
            name: 'ASTRAL HASTE', viName: 'Gia Tốc Tinh Tú',
            color: '#E8BC66', icon: 'buff_cdr',
            cooldown: 8.0, duration: 75,
            baseDesc: 'Cường hóa liên tục tốc độ di chuyển, tốc độ đánh và nhịp hồi chiêu.',
            tiers: {
                common:    { speedBonus: 0.08, asBonus: 0.08, cdrBonus: 0.04, desc: '+8% Tốc chạy, +8% Attack Speed, +4% CDR.' },
                uncommon:  { speedBonus: 0.12, asBonus: 0.14, cdrBonus: 0.07, desc: '+12% Tốc chạy, +14% Attack Speed, +7% CDR.' },
                rare:      { speedBonus: 0.16, asBonus: 0.20, cdrBonus: 0.10, desc: '+16% Tốc chạy, +20% Attack Speed, +10% CDR & làm mới 30% Dash CD mỗi 8s.' },
                epic:      { speedBonus: 0.20, asBonus: 0.28, cdrBonus: 0.14, desc: '+20% Tốc chạy, +28% Attack Speed, +14% CDR & sóng đẩy lùi đạn địch mỗi 8s.' },
                legendary: { speedBonus: 0.25, asBonus: 0.38, cdrBonus: 0.18, desc: '+25% Tốc chạy, +38% Attack Speed, +18% CDR! Mỗi 8s kích Quá Tải Tinh Tú nạp +15% Ultimate & bắn mưa sao!' }
            }
        }
    ];

    Eclipse.ARENA_EFFECT_MAP = Object.create(null);
    Eclipse.ARENA_EFFECTS.forEach((a) => { Eclipse.ARENA_EFFECT_MAP[a.id] = a; });
})(typeof window !== 'undefined' ? window : global);
