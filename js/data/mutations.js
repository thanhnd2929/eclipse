/**
 * ============================================================================
 * DATA: 18 ENEMY MUTATIONS — HỆ THỐNG TIẾN HÓA QUÁI VẬT MỖI 90 GIÂY
 * ============================================================================
 * Quy tắc cân bằng:
 * - Tối đa 6 Mutation toàn cục hoạt động cùng lúc.
 * - Khi đủ 6, Mutation cũ nhất được thay thế; hoàn tất 1 chu kỳ -> tăng Mutation Tier.
 * - Quái thường chỉ nhận tối đa 2 thuộc tính, Elite tối đa 4.
 * - Không miễn nhiễm 100%, không tự sinh quái vô hạn, không sát thương phản không thể né.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.MUTATIONS = [
        {
            id: 'frenzy',
            name: 'Frenzy',
            viName: 'Điên Cuồng',
            color: '#FF623D',
            desc: 'Quái tăng +35% tốc chạy khi HP dưới 40%.',
            counterTip: 'Kết liễu nhanh hoặc làm chậm bằng Băng.'
        },
        {
            id: 'vampiric',
            name: 'Vampiric',
            viName: 'Hút Huyết',
            color: '#DC3657',
            desc: 'Quái hồi 15% HP tối đa khi đánh trúng người chơi.',
            counterTip: 'Giữ khoảng cách và tận dụng Dash né đòn.'
        },
        {
            id: 'last_revenge',
            name: 'Last Revenge',
            viName: 'Báo Thù Sau Chết',
            color: '#FF9F2E',
            desc: 'Một số quái để lại vòng nổ hẹn giờ 0.8s khi chết.',
            counterTip: 'Rời khỏi vòng cảnh báo đỏ ngay khi quái nổ.'
        },
        {
            id: 'temporal_shift',
            name: 'Temporal Shift',
            viName: 'Dịch Chuyển Thời Không',
            color: '#5FA8FF',
            desc: 'Một số quái có khả năng lướt nhanh ngắn mỗi 4 giây.',
            counterTip: 'Quan sát vệt sáng trước khi quái lao tới.'
        },
        {
            id: 'shield_network',
            name: 'Shield Network',
            viName: 'Mạng Lưới Khiên',
            color: '#72EDFF',
            desc: 'Quái đứng gần nhau nhận lớp Shield năng lượng.',
            counterTip: 'Dùng vũ khí AoE phá vỡ đồng loạt mạng khiên.'
        },
        {
            id: 'death_split',
            name: 'Death Split',
            viName: 'Phân Tách Tử Vong',
            color: '#70DD78',
            desc: 'Quái gốc có 18% cơ hội tách thành 2 quái nhỏ yếu hơn (không tách dây chuyền).',
            counterTip: 'Giữ vũ khí dọn đàn như Chain/Nova sẵn sàng.'
        },
        {
            id: 'reflective_shell',
            name: 'Reflective Shell',
            viName: 'Vỏ Phản Kích',
            color: '#E8BC66',
            desc: 'Sau khi chịu 6 hit, quái bắn 1 tia đạn phản kích có cảnh báo (có thể né).',
            counterTip: 'Di chuyển ngang để né đạn phản kích có tia báo trước.'
        },
        {
            id: 'burning_ground',
            name: 'Burning Ground',
            viName: 'Mặt Đất Cháy',
            color: '#FF623D',
            desc: 'Quái chết có 22% cơ hội để lại vùng lửa kéo dài 3 giây.',
            counterTip: 'Liên tục di chuyển vòng tròn, tránh đứng yên.'
        },
        {
            id: 'berserk',
            name: 'Berserk',
            viName: 'Cuồng Bạo',
            color: '#DC3657',
            desc: 'Quái càng thấp HP càng gây thêm tối đa +45% sát thương.',
            counterTip: 'Không để quái sắp chết chạm vào người.'
        },
        {
            id: 'resurrection',
            name: 'Resurrection',
            viName: 'Hồi Sinh Bóng Đêm',
            color: '#B875FF',
            desc: 'Một số quái (15%) hồi sinh 1 lần duy nhất với 40% HP.',
            counterTip: 'Không vội đứng chồng lên xác quái phát sáng tím.'
        },
        {
            id: 'pack_hunter',
            name: 'Pack Hunter',
            viName: 'Bầy Đàn Săn Mồi',
            color: '#E8BC66',
            desc: 'Quái tăng tốc và sát thương nhẹ khi di chuyển theo cụm đông.',
            counterTip: 'Tỉa bớt mật độ bầy đàn trước khi chúng áp sát.'
        },
        {
            id: 'hunter_instinct',
            name: 'Hunter Instinct',
            viName: 'Bản Năng Bao Vây',
            color: '#FF9F2E',
            desc: 'Quái chủ động tản hai cánh để chặn hướng chạy của bạn.',
            counterTip: 'Đổi hướng đột ngột hoặc Dash xuyên khe hở.'
        },
        {
            id: 'magic_barrier',
            name: 'Magic Barrier',
            viName: 'Kết Giới Kháng Phép',
            color: '#5FA8FF',
            desc: 'Elite tạo lớp kết giới giảm 35% một loại sát thương ngẫu nhiên (không miễn nhiễm).',
            counterTip: 'Kết hợp đa dạng loại sát thương hoặc hiệu ứng Curse.'
        },
        {
            id: 'corrupted_blood',
            name: 'Corrupted Blood',
            viName: 'Huyết Độc',
            color: '#DC3657',
            desc: 'Đòn đánh của quái có thể gây Bleeding lên người chơi.',
            counterTip: 'Tăng Armour, Evasion và khả năng hồi phục.'
        },
        {
            id: 'unstable_core',
            name: 'Unstable Core',
            viName: 'Lõi Bất Ổn',
            color: '#B875FF',
            desc: 'Elite định kỳ phóng sóng năng lượng có vòng cảnh báo.',
            counterTip: 'Giữ cự ly hoặc Dash qua sóng bằng 0.2s bất tử.'
        },
        {
            id: 'soul_eater',
            name: 'Soul Eater',
            viName: 'Kẻ Nuốt Linh Hồn',
            color: '#70DD78',
            desc: 'Elite hấp thụ sức mạnh từ quái chết xung quanh (tối đa +40% sát thương).',
            counterTip: 'Ưu tiên hạ gục Elite sớm trước khi nó mạnh lên.'
        },
        {
            id: 'adaptive_resistance',
            name: 'Adaptive Resistance',
            viName: 'Kháng Thích Nghi',
            color: '#72EDFF',
            desc: 'Quái thích nghi dần với loại sát thương bạn dùng nhiều nhất (tối đa 45% và tự giảm dần).',
            counterTip: 'Phối hợp nhiều nguyên tố hoặc dùng Curse giảm kháng.'
        },
        {
            id: 'eclipse_mutation',
            name: 'Eclipse',
            viName: 'Nhật Thực Bao Vây',
            color: '#E8BC66',
            desc: 'Định kỳ triệu hồi vòng đội hình quái bao vây quanh màn hình.',
            counterTip: 'Tích Ultimate hoặc tập trung đục thủng một hướng vòng vây.'
        }
    ];

    Eclipse.MUTATION_MAP = Object.create(null);
    Eclipse.MUTATIONS.forEach((m) => {
        Eclipse.MUTATION_MAP[m.id] = m;
    });
})(typeof window !== 'undefined' ? window : global);
