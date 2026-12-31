/**
 * ============================================================================
 * DATA: 28 SYNERGIES (18 GỐC ĐƯỢC NÂNG CẤP + 10 SYNERGY MỚI SY01–SY10)
 * ============================================================================
 * Hỗ trợ 2 Giai Đoạn (Stage 1 Activated + Stage 2 Awakened):
 * - STAGE 1 (ACTIVATED): Sở hữu đúng Weapon + Passive (hoặc Weapon + Weapon / Buff + Buff).
 * - STAGE 2 (AWAKENED): Gắn thêm đúng Support Skill (`awakeningSupport`) lên vũ khí chủ (`primaryWeapon`)!
 * Khi tháo Support, Synergy quay về Stage 1 Activated mà không mất cấp độ hay reset cooldown.
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.SYNERGIES = [
        // ==================== 10 SYNERGY MỚI (SY01 – SY10) ====================
        {
            id: 'eclipse_return', code: 'SY01', name: 'ECLIPSE RETURN', viName: 'Nhật Thực Hồi Cung',
            color: '#C9A4FF', primaryWeapon: 'eclipse_bow', awakeningSupport: 'returning_projectiles',
            finisherCooldown: 4.5,
            requires: [
                { type: 'weapon', id: 'eclipse_bow', level: 1 },
                { type: 'buff', id: 'parallax_eye', level: 1 }
            ],
            desc: 'Activated: Mỗi loạt tên thứ 3 để lại vầng trăng ở cuối đường bay và bắn 1 mũi tên quay về.',
            awakenedDesc: 'Awakened (Returning Projectiles): 3 mũi tên quay về trúng địch khép thành Đĩa Nhật Thực Đen viền bạc, cắt ngang tuyến sau dọc theo hướng di chuyển của bạn!'
        },
        {
            id: 'requiem', code: 'SY02', name: 'REQUIEM', viName: 'Lễ Cầu Hồn',
            color: '#C7B8FF', primaryWeapon: 'death_bell', awakeningSupport: 'aftershock',
            finisherCooldown: 5.0,
            requires: [
                { type: 'weapon', id: 'death_bell', level: 1 },
                { type: 'buff', id: 'tuning_fork', level: 1 }
            ],
            desc: 'Activated: Một vòng sóng âm thứ hai lan tỏa ra từ kẻ địch đầu tiên bị đánh trúng.',
            awakenedDesc: 'Awakened (Aftershock): Giao điểm giữa hai vòng sóng tạo cột sáng ngân vang, ngắt kỹ năng quái đánh xa trong vùng.'
        },
        {
            id: 'faraday_cage', code: 'SY03', name: 'FARADAY CAGE', viName: 'Lồng Faraday',
            color: '#5FA8FF', primaryWeapon: 'magnetic_spear', awakeningSupport: 'electrification',
            finisherCooldown: 5.5,
            requires: [
                { type: 'weapon', id: 'magnetic_spear', level: 1 },
                { type: 'buff', id: 'grounding_wire', level: 1 }
            ],
            desc: 'Activated: Dòng điện cao thế chạy liên tục dọc đoạn nối giữa hai ngọn lao từ cực.',
            awakenedDesc: 'Awakened (Electrification): Ba điểm tích điện tạo Lồng Tam Giác khép dần từ viền vào tâm, giật nổ toàn bộ quái bên trong.'
        },
        {
            id: 'thread_of_death', code: 'SY04', name: 'THREAD OF DEATH', viName: 'Đường Chỉ Tử Thần',
            color: '#DC3657', primaryWeapon: 'night_thread', awakeningSupport: 'piercing_projectiles',
            finisherCooldown: 4.5,
            requires: [
                { type: 'weapon', id: 'night_thread', level: 1 },
                { type: 'buff', id: 'suture', level: 1 }
            ],
            desc: 'Activated: Kẻ địch di chuyển xa nhau làm sợi chỉ căng đứt, gây sát thương cắt mạnh.',
            awakenedDesc: 'Awakened (Piercing Projectiles): Các sợi chỉ đồng loạt cắt theo thứ tự xuyên mục tiêu, chém xuyên mọi quái đứng giữa đường chỉ.'
        },
        {
            id: 'fallen_constellation', code: 'SY05', name: 'FALLEN CONSTELLATION', viName: 'Bầy Sao Lạc',
            color: '#FFE066', primaryWeapon: 'firefly_hive', awakeningSupport: 'twin_summon',
            finisherCooldown: 6.0,
            requires: [
                { type: 'weapon', id: 'firefly_hive', level: 1 },
                { type: 'buff', id: 'guiding_heart', level: 1 }
            ],
            desc: 'Activated: Mỗi đom đóm trở về mang theo một đốm sao xoay quanh nhân vật.',
            awakenedDesc: 'Awakened (Twin Summon): Tích đủ 6 đốm sao hợp thành Đôi Cánh Ánh Sáng mở rộng rồi lao sập xuống cụm quái đông nhất!'
        },
        {
            id: 'dual_solar_orbit', code: 'SY06', name: 'DUAL SOLAR ORBIT', viName: 'Nhật Luân Kép',
            color: '#FF9F2E', primaryWeapon: 'solar_axe', awakeningSupport: 'reverse_orbit',
            finisherCooldown: 5.0,
            requires: [
                { type: 'weapon', id: 'solar_axe', level: 1 },
                { type: 'buff', id: 'inertia', level: 1 }
            ],
            desc: 'Activated: Sau khi Dash, lưu lại một vòng rìu lửa xoay tại vị trí cũ trong 3 giây.',
            awakenedDesc: 'Awakened (Reverse Orbit): Hai vòng rìu quay ngược chiều nhau, nối liền bằng đường cắt năng lượng mặt trời thiêu rụi mọi thứ ở giữa!'
        },
        {
            id: 'shattered_dawn', code: 'SY07', name: 'SHATTERED DAWN', viName: 'Bình Minh Vỡ',
            color: '#FF7E47', primaryWeapon: 'sunset_prism', awakeningSupport: 'prism',
            finisherCooldown: 6.0,
            requires: [
                { type: 'weapon', id: 'sunset_prism', level: 1 },
                { type: 'buff', id: 'ash_lens', level: 1 }
            ],
            desc: 'Activated: Tia sáng quét qua vệt nhiệt kích nổ đợt sát thương nhiệt tại giao điểm.',
            awakenedDesc: 'Awakened (Prism): Ba tia ánh sáng gập thành Lăng Kính hội tụ rồi phóng chùm sáng cường độ cực đại xuyên chiến trường!'
        },
        {
            id: 'earth_dragon', code: 'SY08', name: 'EARTH DRAGON AWAKENING', viName: 'Địa Long Thức Giấc',
            color: '#D99B52', primaryWeapon: 'earth_drum', awakeningSupport: 'gravitational_pull',
            finisherCooldown: 6.5,
            requires: [
                { type: 'weapon', id: 'earth_drum', level: 1 },
                { type: 'buff', id: 'stratum', level: 1 }
            ],
            desc: 'Activated: Các giao điểm giữa những vết nứt địa mạch trồi lên gai đá xuyên thủng quái.',
            awakenedDesc: 'Awakened (Gravitational Pull): Hút gom quái về giao điểm rồi triệu hồi Dải Gai Đá Địa Long khổng lồ phun trào theo từng nhịp trống!'
        },
        {
            id: 'twin_phantoms', code: 'SY09', name: 'TWIN PHANTOMS', viName: 'Song Ảnh',
            color: '#9F8CFF', primaryWeapon: 'phase_blade', awakeningSupport: 'multistrike',
            finisherCooldown: 4.5,
            requires: [
                { type: 'weapon', id: 'phase_blade', level: 1 },
                { type: 'buff', id: 'phase_step', level: 1 }
            ],
            desc: 'Activated: Khi Dash xuyên qua đường chém, triệu hồi thêm bóng mờ thực hiện đòn chém chéo.',
            awakenedDesc: 'Awakened (Multistrike): Hai bóng mờ đổi chỗ và đồng loạt trảm dấu X năng lượng phát nổ tan thành tro!'
        },
        {
            id: 'frozen_judgment', code: 'SY10', name: 'FROZEN JUDGMENT', viName: 'Phán Quyết Băng',
            color: '#72EDFF', primaryWeapon: 'glacier_hammer', awakeningSupport: 'frostbite',
            finisherCooldown: 5.5,
            requires: [
                { type: 'weapon', id: 'glacier_hammer', level: 1 },
                { type: 'buff', id: 'cold_blood', level: 1 }
            ],
            desc: 'Activated: 3 cú đập lên cùng một mục tiêu tạo vết rạn băng sâu dưới chân.',
            awakenedDesc: 'Awakened (Frostbite): Vết rạn phát nổ thành vùng quạt băng bắn hàng loạt mảnh băng xuyên quái; Boss chịu sát thương vỡ băng xuyên giáp.'
        },

        // ==================== 18 SYNERGY GỐC (NÂNG CẤP + AWAKENING) ====================
        {
            id: 'solar_storm', name: 'SOLAR STORM', viName: 'Bão Thái Dương',
            color: '#FF623D', primaryWeapon: 'infernal_greatsword', awakeningSupport: 'expanding_orbit',
            finisherCooldown: 5.0,
            requires: [{ type: 'weapon', id: 'infernal_greatsword', level: 6 }, { type: 'buff', id: 'giants_reach', level: 4 }],
            desc: 'Vòng kiếm lửa tạo lốc xoáy thiêu đốt hút nhẹ quái gần và đốt cháy liên tục diện rộng.',
            awakenedDesc: 'Awakened (Expanding Orbit): Lốc lửa mở rộng định kỳ phóng 8 đợt sóng nhiệt cắt ngang chiến trường.'
        },
        {
            id: 'black_sun', name: 'BLACK SUN', viName: 'Mặt Trời Đen',
            color: '#B875FF', primaryWeapon: 'meteor_call', awakeningSupport: 'gravitational_pull',
            finisherCooldown: 6.0,
            requires: [{ type: 'weapon', id: 'meteor_call', level: 6 }, { type: 'weapon', id: 'void_core', level: 6 }],
            desc: 'Trước khi thiên thạch rơi xuống, một hố đen mini xuất hiện hút gom quái vào tâm vụ nổ.',
            awakenedDesc: 'Awakened (Gravitational Pull): Vụ nổ tạo sóng hấp dẫn kép kéo toàn bộ quái lân cận rồi kích nổ Hư Không lần hai.'
        },
        {
            id: 'thunder_god', name: 'THUNDER GOD', viName: 'Lôi Thần Giáng Thế',
            color: '#5FA8FF', primaryWeapon: 'thunder_chain', awakeningSupport: 'chain_projectiles',
            finisherCooldown: 5.0,
            requires: [{ type: 'weapon', id: 'thunder_chain', level: 6 }, { type: 'buff', id: 'chain_reaction', level: 4 }],
            desc: 'Sét từ Thunder Chain phân nhánh ra 2 hướng tại mỗi mục tiêu đánh trúng.',
            awakenedDesc: 'Awakened (Chain Projectiles): Điểm cuối cùng của chuỗi sét giáng thiên lôi AoE gây Shock cực mạnh.'
        },
        {
            id: 'frozen_apocalypse', name: 'FROZEN APOCALYPSE', viName: 'Tận Thế Băng Giá',
            color: '#72EDFF', primaryWeapon: 'frost_nova', awakeningSupport: 'aftershock',
            finisherCooldown: 5.0,
            requires: [{ type: 'weapon', id: 'frost_nova', level: 6 }, { type: 'buff', id: 'catalyst', level: 4 }],
            desc: 'Quái bị đóng băng khi chết sẽ kích hoạt thêm một vòng sóng băng nổ lan.',
            awakenedDesc: 'Awakened (Aftershock): Vòng sóng băng nổ lan tạo thêm đợt dư chấn pha lê băng thứ hai.'
        },
        {
            id: 'blood_moon', name: 'BLOOD MOON', viName: 'Huyết Nguyệt',
            color: '#DC3657', primaryWeapon: 'blood_spear', awakeningSupport: 'piercing_projectiles',
            finisherCooldown: 4.5,
            requires: [{ type: 'weapon', id: 'blood_spear', level: 6 }, { type: 'buff', id: 'vampirism', level: 4 }],
            desc: 'Quái đang chảy máu khi chết sẽ phát nổ huyết cầu gây sát thương diện rộng và hồi HP.',
            awakenedDesc: 'Awakened (Piercing Projectiles): Huyết cầu bắn ra 4 gai máu xuyên mục tiêu gây chảy máu tiếp.'
        },
        {
            id: 'death_blossom', name: 'DEATH BLOSSOM', viName: 'Hoa Tử Thần',
            color: '#70DD78', primaryWeapon: 'venom_cloud', awakeningSupport: 'elemental_proliferation',
            finisherCooldown: 4.5,
            requires: [{ type: 'weapon', id: 'venom_cloud', level: 6 }, { type: 'buff', id: 'catalyst', level: 4 }],
            desc: 'Quái chết khi đang nhiễm Poison sẽ lan toàn bộ tầng độc sang 4 kẻ địch lân cận.',
            awakenedDesc: 'Awakened (Elemental Proliferation): Độc lan kích nổ đám mây bào tử ăn mòn giảm mạnh giáp kẻ địch.'
        },
        {
            id: 'blade_domain', name: 'BLADE DOMAIN', viName: 'Lãnh Địa Kiếm Khí',
            color: '#E8BC66', primaryWeapon: 'orbital_blades', awakeningSupport: 'reverse_orbit',
            finisherCooldown: 5.0,
            requires: [{ type: 'weapon', id: 'orbital_blades', level: 6 }, { type: 'buff', id: 'rapid_strike', level: 4 }],
            desc: 'Hình thành vùng kiếm xoáy tốc độ siêu thanh xung quanh nhân vật gây sát thương liên hồi.',
            awakenedDesc: 'Awakened (Reverse Orbit): Mỗi khi đảo chiều phóng ra 6 lưỡi kiếm khí cắt xuyên vòng ngoài.'
        },
        {
            id: 'gate_of_babylon', name: 'GATE OF BABYLON', viName: 'Cổng Vương Đế',
            color: '#E8BC66', primaryWeapon: 'phantom_swords', awakeningSupport: 'multiple_projectiles',
            finisherCooldown: 5.0,
            requires: [{ type: 'weapon', id: 'phantom_swords', level: 6 }, { type: 'buff', id: 'multiplicity', level: 4 }],
            desc: 'Định kỳ mở 3 cổng năng lượng vàng kim xung quanh, phóng mưa kiếm liên tục về phía quái.',
            awakenedDesc: 'Awakened (Multiple Projectiles): Mở 5 cổng Vương Đế phóng mưa kiếm chí mạng xuyên toàn chiến trường.'
        },
        {
            id: 'divine_punishment', name: 'DIVINE PUNISHMENT', viName: 'Thần Phạt',
            color: '#FFD166', primaryWeapon: 'solar_beam', awakeningSupport: 'focused_beam',
            finisherCooldown: 4.5,
            requires: [{ type: 'weapon', id: 'solar_beam', level: 6 }, { type: 'buff', id: 'executioner', level: 4 }],
            desc: 'Mỗi đòn Critical Hit có 28% cơ hội giáng một cột quang tuyến từ bầu trời xuống mục tiêu.',
            awakenedDesc: 'Awakened (Focused Beam): Cột quang tuyến để lại ấn ký Thần Phạt phát nổ sát thương thánh quang diện rộng.'
        },
        {
            id: 'army_of_darkness', name: 'ARMY OF DARKNESS', viName: 'Quân Đoàn Bóng Tối',
            color: '#76F5C4', primaryWeapon: 'soul_wisps', awakeningSupport: 'twin_summon',
            finisherCooldown: 5.0,
            requires: [{ type: 'weapon', id: 'soul_wisps', level: 6 }, { type: 'buff', id: 'duration', level: 4 }],
            desc: 'Mỗi hồn hỏa khi phát nổ sẽ phân tách thành 2 tiểu linh hồn truy kích tiếp kẻ địch.',
            awakenedDesc: 'Awakened (Twin Summon): Tiểu linh hồn phát nổ gây Curse diện rộng và hồi một phần Ultimate.'
        },
        {
            id: 'world_breaker', name: 'WORLD BREAKER', viName: 'Phá Toái Đại Địa',
            color: '#D99B52', primaryWeapon: 'earthquake', awakeningSupport: 'aftershock',
            finisherCooldown: 5.5,
            requires: [{ type: 'weapon', id: 'earthquake', level: 6 }, { type: 'buff', id: 'giants_reach', level: 4 }],
            desc: 'Các vết nứt sau Earthquake tiếp tục phát nổ dữ dội thêm 2 lần sau mỗi 0.7 giây.',
            awakenedDesc: 'Awakened (Aftershock): Dư chấn cuối cùng tạo vòng nứt lớn giảm mạnh giáp toàn bộ quái xung quanh.'
        },
        {
            id: 'magic_overload', name: 'MAGIC OVERLOAD', viName: 'Quá Tải Ma Pháp',
            color: '#A18CFF', primaryWeapon: 'arcane_missiles', awakeningSupport: 'forking_projectiles',
            finisherCooldown: 4.5,
            requires: [{ type: 'weapon', id: 'arcane_missiles', level: 6 }, { type: 'buff', id: 'time_weaver', level: 4 }],
            desc: 'Mỗi 4 giây tự động phóng loạt 10 tên lửa phép thuật tăng cường không tốn cooldown.',
            awakenedDesc: 'Awakened (Forking Projectiles): Loạt tên lửa Quá Tải tự tách mảnh thành cơn mưa phép truy đuổi.'
        },
        {
            id: 'immortal_rage', name: 'IMMORTAL RAGE', viName: 'Cuồng Nộ Bất Tử',
            color: '#FF623D', primaryWeapon: null, awakeningSupport: 'blood_pact',
            finisherCooldown: 5.0,
            requires: [{ type: 'buff', id: 'bloodlust', level: 6 }, { type: 'buff', id: 'vampirism', level: 6 }],
            desc: 'Khi HP dưới 50% và đang có Rage: tăng mạnh tốc độ hồi máu, trần hút máu và +20% More Damage.',
            awakenedDesc: 'Awakened (Blood Pact trên bất kỳ vũ khí): Khi thấp máu phát sóng xung kích Cuồng Nộ đẩy lùi quái gần.'
        },
        {
            id: 'fortune_hunter', name: 'FORTUNE HUNTER', viName: 'Thợ Săn Vận Mệnh',
            color: '#E8BC66', primaryWeapon: null, awakeningSupport: 'apex_hunter',
            finisherCooldown: 5.0,
            requires: [{ type: 'buff', id: 'fortune', level: 6 }, { type: 'buff', id: 'scholar', level: 6 }],
            desc: 'Khi tiêu diệt Elite có 60% cơ hội nhận gấp đôi EXP và nạp thêm +15% Ultimate.',
            awakenedDesc: 'Awakened (Apex Hunter trên bất kỳ vũ khí): Elite bị hạ có cơ hội tạo vụ nổ vàng kim quét quái xung quanh.'
        },
        {
            id: 'execution_protocol', name: 'EXECUTION PROTOCOL', viName: 'Giao Thức Hành Quyết',
            color: '#DC3657', primaryWeapon: null, awakeningSupport: 'explosive_execution',
            finisherCooldown: 4.0,
            requires: [{ type: 'buff', id: 'assassins_eye', level: 6 }, { type: 'buff', id: 'executioner', level: 6 }],
            desc: 'Đòn Critical Hit kết liễu ngay lập tức mọi quái thường dưới 10% HP (và gây nổ sát thương thêm).',
            awakenedDesc: 'Awakened (Explosive Execution): Ngưỡng kết liễu tăng lên 15% HP và gây nổ diện rộng xung quanh xác.'
        },
        {
            id: 'absolute_zero_syn', name: 'ABSOLUTE ZERO', viName: 'Độ Không Tuyệt Đối',
            color: '#72EDFF', primaryWeapon: 'frost_nova', awakeningSupport: 'electrification',
            finisherCooldown: 5.0,
            requires: [{ type: 'weapon', id: 'frost_nova', level: 6 }, { type: 'weapon', id: 'thunder_chain', level: 6 }],
            desc: 'Sét đánh trúng mục tiêu đang bị đóng băng sẽ kích nổ vụ nổ Băng-Điện cực lớn.',
            awakenedDesc: 'Awakened (Electrification): Vụ nổ Băng-Điện phóng thêm 4 tia hồ quang đóng băng lan sang cụm quái lân cận.'
        },
        {
            id: 'supernova', name: 'SUPERNOVA', viName: 'Siêu Tân Tinh',
            color: '#FF9F2E', primaryWeapon: 'solar_beam', awakeningSupport: 'concentrated_effect',
            finisherCooldown: 6.0,
            requires: [{ type: 'weapon', id: 'solar_beam', level: 6 }, { type: 'weapon', id: 'meteor_call', level: 6 }],
            desc: 'Khi Solar Beam quét qua điểm rơi thiên thạch, kích nổ Supernova x2 bán kính & sát thương!',
            awakenedDesc: 'Awakened (Concentrated Effect): Lõi Supernova gây thêm sát thương xuyên kháng cực đại lên Boss & Elite.'
        },
        {
            id: 'shadow_legion', name: 'SHADOW LEGION', viName: 'Quân Đoàn Huyễn Kiếm',
            color: '#B875FF', primaryWeapon: 'soul_wisps', awakeningSupport: 'phantom_echo',
            finisherCooldown: 5.0,
            requires: [{ type: 'weapon', id: 'phantom_swords', level: 6 }, { type: 'weapon', id: 'soul_wisps', level: 6 }],
            desc: 'Mọi linh hồn triệu hồi (Soul Wisps / Soul Lantern) định kỳ phóng ra Huyễn Kiếm tấn công kẻ địch.',
            awakenedDesc: 'Awakened (Phantom Echo): Linh hồn phóng loạt 3 Huyễn Kiếm đồng loạt khi phát nổ.'
        }
    ];

    Eclipse.SYNERGY_MAP = Object.create(null);
    Eclipse.SYNERGIES.forEach((s) => { Eclipse.SYNERGY_MAP[s.id] = s; });
})(typeof window !== 'undefined' ? window : global);
