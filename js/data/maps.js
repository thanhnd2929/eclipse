/**
 * ============================================================================
 * DATA: 12 ĐỊA HÌNH (BIOME / MAP SYSTEM) VỚI 12 CƠ CHẾ TƯƠNG TÁC RIÊNG BIỆT
 * ============================================================================
 * Mỗi địa hình sở hữu:
 * - Bảng màu, texture mặt đất riêng, vật thể trang trí, ambient particles riêng
 * - Cơ chế chiến đấu riêng hoạt động thực tế trong bản đồ cuộn vô tận
 * - Mẹo khai thác chiến thuật hiển thị khi Roll Map & xem lại trong trận
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.MAPS = [
        {
            id: 'blackthorn_forest', code: 'MAP 01',
            name: 'BLACKTHORN FOREST', viName: 'Rừng Gai Đen',
            color: '#DC3657', bgBase: '#0C0B10', tileA: '#121018', tileB: '#0F0D15', accent: '#6B1C2E',
            mechanicName: 'Living Roots — Rễ Cây Trói Buộc',
            mechanicDesc: 'Mỗi 12 giây, rễ cây trồi lên sau 1.2s cảnh báo và trói chặt quái trong 2 giây. Người chơi đứng trong vùng giảm 25% tốc chạy.',
            tip: 'Dụ đàn quái vào vòng rễ đỏ đang cảnh báo rồi lách ra ngoài để dọn sạch chúng!',
            ambientType: 'crimson_leaves'
        },
        {
            id: 'ashen_foundry', code: 'MAP 02',
            name: 'ASHEN FOUNDRY', viName: 'Xưởng Rèn Tàn Lửa',
            color: '#FF623D', bgBase: '#120C0A', tileA: '#1B1310', tileB: '#16100E', accent: '#993218',
            mechanicName: 'Molten Channel — Rãnh Dung Nham',
            mechanicDesc: 'Cứ 10 giây, một rãnh kim loại chuyển sang cam nóng rồi phun lửa trong 2 giây gây sát thương cho cả người chơi và quái.',
            tip: 'Quan sát rãnh chuyển màu cam, né sang bên và ép đàn quái đi dọc theo dòng dung nham!',
            ambientType: 'embers'
        },
        {
            id: 'tidal_harbor', code: 'MAP 03',
            name: 'TIDAL HARBOR', viName: 'Bến Thủy Triều',
            color: '#5FA8FF', bgBase: '#09101A', tileA: '#0E1928', tileB: '#0B1522', accent: '#27598C',
            mechanicName: 'Tidal Current — Dòng Hải Lưu',
            mechanicDesc: 'Cứ 18 giây, dòng thủy triều đẩy mọi vật thể di động theo một hướng báo trước trong 3 giây.',
            tip: 'Chạy xuôi theo mũi tên dòng nước để bứt tốc thoát khỏi vòng vây quái vật!',
            ambientType: 'water_foam'
        },
        {
            id: 'crystal_mine', code: 'MAP 04',
            name: 'CRYSTAL MINE', viName: 'Mỏ Pha Lê',
            color: '#B875FF', bgBase: '#0B0B18', tileA: '#131326', tileB: '#101020', accent: '#5D3FA3',
            mechanicName: 'Crystal Resonance — Cộng Hưởng Pha Lê',
            mechanicDesc: 'Cứ 8 giây, một tinh thể pha lê gần bạn phát sáng 4 giây. Đòn đánh trúng tinh thể sẽ kích nổ mảnh pha lê bắn về cụm quái!',
            tip: 'Nhắm vũ khí hoặc lướt sát tinh thể phát sáng để kích hoạt chuỗi nổ pha lê miễn phí.',
            ambientType: 'crystal_glint'
        },
        {
            id: 'void_well', code: 'MAP 05',
            name: 'VOID WELL', viName: 'Giếng Hư Không',
            color: '#9F6BFF', bgBase: '#090712', tileA: '#110D20', tileB: '#0D0A1A', accent: '#5A2B99',
            mechanicName: 'Gravitational Collapse — Sụp Đổ Trọng Lực',
            mechanicDesc: 'Cứ 15 giây, hai giếng trọng lực xuất hiện hút gom quái và tinh thể EXP trong 3 giây, sau đó nhả EXP ra vành ngoài.',
            tip: 'Tận dụng 3 giây giếng hút gom quái để dồn toàn bộ kỹ năng AoE & Ultimate vào tâm!',
            ambientType: 'void_motes'
        },
        {
            id: 'silent_monastery', code: 'MAP 06',
            name: 'SILENT MONASTERY', viName: 'Tu Viện Chuông Câm',
            color: '#E8BC66', bgBase: '#110F0B', tileA: '#191611', tileB: '#15120E', accent: '#8F6D32',
            mechanicName: 'Sacred Bell — Thánh Chung Thanh Tẩy',
            mechanicDesc: 'Đứng trong vòng tròn chuông 1.5 giây để kích hoạt sóng thanh tẩy: ngắt kỹ năng quái thường và xóa sạch đạn địch quanh đó (CD 18s).',
            tip: 'Chạy vào vòng chuông vàng khi màn hình dày đặc đạn xạ thủ để mở lối thoát an toàn.',
            ambientType: 'candle_sparks'
        },
        {
            id: 'thunder_plains', code: 'MAP 07',
            name: 'THUNDER PLAINS', viName: 'Đồng Sét',
            color: '#72EDFF', bgBase: '#0A0E17', tileA: '#111726', tileB: '#0D1320', accent: '#36689E',
            mechanicName: 'Lightning Strike — Thiên Lôi Khóa Mục Tiêu',
            mechanicDesc: 'Cứ 9 giây, thiên lôi khóa tọa độ hiện tại của bạn và giáng xuống sau 1.4 giây, gây sát thương cực lớn lên cả quái và người chơi.',
            tip: 'Chủ động đứng giữa đám quái lúc vòng khóa sét hiện ra rồi Dash thoát ngay trước khi sét đánh!',
            ambientType: 'rain_sparks'
        },
        {
            id: 'fractured_lake', code: 'MAP 08',
            name: 'FRACTURED LAKE', viName: 'Hồ Băng Nứt',
            color: '#72EDFF', bgBase: '#08121B', tileA: '#0E1F2E', tileB: '#0B1926', accent: '#327B9E',
            mechanicName: 'Frozen Momentum — Quán Tính Băng Giá',
            mechanicDesc: 'Di chuyển trên băng giữ quán tính nhẹ 0.35s. Mỗi lần Dash để lại đường nứt băng 3 giây làm chậm mạnh mọi quái bước qua.',
            tip: 'Liên tục Dash vẽ đường nứt băng chắn trước mặt đàn quái đang truy đuổi!',
            ambientType: 'snowflakes'
        },
        {
            id: 'spore_garden', code: 'MAP 09',
            name: 'SPORE GARDEN', viName: 'Vườn Bào Tử',
            color: '#70DD78', bgBase: '#09120D', tileA: '#101F16', tileB: '#0D1A12', accent: '#2E7840',
            mechanicName: 'Bloom — Hoa Bào Tử Nở Rộ',
            mechanicDesc: 'Hạ 8 quái gần nụ hoa để hoa nở trong 5 giây: tâm hoa hồi HP mỗi giây cho bạn, vành ngoài phun độc liên tục lên quái!',
            tip: 'Kéo đàn quái chết quanh nụ hoa đang đếm cánh để mở vùng hồi phục & độc sát.',
            ambientType: 'spores'
        },
        {
            id: 'mirror_corridor', code: 'MAP 10',
            name: 'MIRROR CORRIDOR', viName: 'Hành Lang Gương',
            color: '#DCE3F0', bgBase: '#0E1018', tileA: '#171B29', tileB: '#131724', accent: '#69789E',
            mechanicName: 'Mirror Gate — Cổng Gương Dịch Chuyển',
            mechanicDesc: 'Đi xuyên qua một cổng gương để dịch chuyển tức thời tới cổng đối diện cùng ký hiệu (CD 12s, bất tử 0.8s tại điểm đến).',
            tip: 'Dùng cặp cổng gương để phá vỡ tức thời mọi thế bao vây khép kín của quái và Boss!',
            ambientType: 'mirror_shards'
        },
        {
            id: 'shifting_dunes', code: 'MAP 11',
            name: 'SHIFTING DUNES', viName: 'Cồn Cát Di Động',
            color: '#D99B52', bgBase: '#14100A', tileA: '#1E1810', tileB: '#19140D', accent: '#8F622D',
            mechanicName: 'Moving Sand Wall — Tường Bão Cát',
            mechanicDesc: 'Mỗi 20 giây, hai dải tường cát dịch chuyển ngang bản đồ trong 5 giây, chặn đứng đạn thường của kẻ địch và tạo khe hở di chuyển.',
            tip: 'Ẩn sau dải tường cát để chặn loạt bắn của Sniper và xạ thủ tuyến sau!',
            ambientType: 'sand_wind'
        },
        {
            id: 'lost_archive', code: 'MAP 12',
            name: 'LOST ARCHIVE', viName: 'Thư Viện Thất Lạc',
            color: '#8B7BFF', bgBase: '#0C0B17', tileA: '#151326', tileB: '#111021', accent: '#4C3D99',
            mechanicName: 'Forbidden Knowledge — Cổ Ngữ Cấm Kỵ',
            mechanicDesc: '3 ký tự cổ ngữ (I → II → III) xuất hiện trong 15 giây. Chạm đúng thứ tự để đánh dấu toàn bộ Elite & Boss (+25% sát thương trong 8 giây)!',
            tip: 'Đi theo thứ tự ký tự phát sáng vàng để nhận bùa phá giáp cực mạnh hạ Boss nhanh chóng.',
            ambientType: 'floating_pages'
        }
    ];

    Eclipse.MAP_MAP = Object.create(null);
    Eclipse.MAPS.forEach((m) => { Eclipse.MAP_MAP[m.id] = m; });
})(typeof window !== 'undefined' ? window : global);
