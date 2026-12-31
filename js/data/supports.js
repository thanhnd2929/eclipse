/**
 * ============================================================================
 * DATA: 41 WEAPON SUPPORT SKILLS (S01 – S41)
 * ============================================================================
 * Mỗi Support Skill có:
 * - id, code, name, viName, group, groupLabel, color, icon
 * - compatibleTags: mảng tag vũ khí tương thích (chỉ cần khớp >= 1 tag; ['universal'] khớp mọi vũ khí)
 * - incompatibleTags: mảng tag cấm (nếu vũ khí có tag này -> không thể gắn)
 * - statPreview: các biến đổi chỉ số dùng cho preview So Sánh Trước/Sau & tính toán chiến đấu
 * - desc & mechanicSummary: mô tả rõ ràng cơ chế thực tế
 */
(function (global) {
    'use strict';
    const Eclipse = (global.Eclipse = global.Eclipse || {});

    Eclipse.SUPPORT_GROUPS = {
        universal: 'Phổ Quát',
        projectile: 'Đạn Đạo',
        beam: 'Quang Tuyến',
        melee: 'Cận Chiến',
        area: 'Diện Rộng',
        elemental: 'Nguyên Tố',
        duration: 'Thời Lượng & Triệu Hồi',
        special: 'Cơ Chế Đặc Biệt'
    };

    Eclipse.SUPPORTS = [
        // ==================== GROUP A — UNIVERSAL SUPPORT ====================
        {
            id: 'fifth_rhythm', code: 'S01', name: 'Fifth Rhythm', viName: 'Nhịp Thứ Năm',
            group: 'universal', color: '#E8BC66', icon: 'sup_rhythm',
            compatibleTags: ['universal'], incompatibleTags: [],
            statPreview: { avgDmgMult: 1.12 },
            desc: 'Mỗi lần kích hoạt thứ 5 của vũ khí gây thêm +60% sát thương với hào quang cường hóa vàng kim.'
        },
        {
            id: 'apex_hunter', code: 'S02', name: 'Apex Hunter', viName: 'Săn Đầu Đàn',
            group: 'universal', color: '#FF623D', icon: 'sup_apex',
            compatibleTags: ['universal'], incompatibleTags: [],
            statPreview: { damageMultNormal: 0.92, damageVsEliteBoss: 1.28 },
            desc: 'Tăng +28% sát thương lên Elite và Boss; giảm 8% sát thương lên quái thường.'
        },
        {
            id: 'fortification', code: 'S03', name: 'Fortification', viName: 'Trận Địa',
            group: 'universal', color: '#9AA3B2', icon: 'sup_fort',
            compatibleTags: ['universal'], incompatibleTags: [],
            statPreview: { maxStationaryMult: 1.24 },
            desc: 'Đứng yên mỗi giây nhận 1 tầng Trận Địa (tối đa 3 tầng, +8% sát thương/tầng). Di chuyển làm mất dần.'
        },
        {
            id: 'kinetic_force', code: 'S04', name: 'Kinetic Force', viName: 'Động Năng',
            group: 'universal', color: '#72EDFF', icon: 'sup_kinetic',
            compatibleTags: ['universal'], incompatibleTags: [],
            statPreview: { cooldownMult: 0.85 },
            desc: 'Di chuyển đủ 6 lần đường kính nhân vật (~180px): đòn đánh tiếp theo hồi nhanh hơn 35%.'
        },
        {
            id: 'blood_pact', code: 'S05', name: 'Blood Pact', viName: 'Giao Ước Đỏ',
            group: 'universal', color: '#DC3657', icon: 'sup_blood',
            compatibleTags: ['universal'], incompatibleTags: [],
            statPreview: { lowHpSpeedMult: 1.22 },
            desc: 'Khi HP dưới 40%, tăng +22% tốc độ kích hoạt vũ khí (biểu tượng vũ khí nhịp đập đỏ).'
        },

        // ==================== GROUP B — PROJECTILE SUPPORT ====================
        {
            id: 'multiple_projectiles', code: 'S06', name: 'Multiple Projectiles', viName: 'Chẻ Chùm',
            group: 'projectile', color: '#B875FF', icon: 'sup_multi',
            compatibleTags: ['projectile'], incompatibleTags: [],
            statPreview: { projectileCountAdd: 2, damageMult: 0.62 },
            desc: 'Bắn thêm +2 Projectile bay theo hình quạt. Mỗi Projectile gây 62% sát thương gốc.'
        },
        {
            id: 'piercing_projectiles', code: 'S07', name: 'Piercing Projectiles', viName: 'Xuyên Tuyến',
            group: 'projectile', color: '#DCE3F0', icon: 'sup_pierce',
            compatibleTags: ['projectile'], incompatibleTags: [],
            statPreview: { pierceAdd: 3 },
            desc: 'Projectile xuyên thêm +3 mục tiêu. Mỗi lần xuyên giảm 12% sát thương còn lại.'
        },
        {
            id: 'returning_projectiles', code: 'S08', name: 'Returning Projectiles', viName: 'Hồi Tiễn',
            group: 'projectile', color: '#E2B8FF', icon: 'sup_return',
            compatibleTags: ['projectile'], incompatibleTags: [],
            statPreview: { returnDmgMult: 0.55 },
            desc: 'Khi hết tầm hoặc hết xuyên, Projectile quay về vị trí hiện tại của bạn gây 55% sát thương. Di chuyển để kéo đường đạn!'
        },
        {
            id: 'chain_projectiles', code: 'S09', name: 'Chain Projectiles', viName: 'Bẻ Góc',
            group: 'projectile', color: '#5FA8FF', icon: 'sup_chain',
            compatibleTags: ['projectile', 'chain'], incompatibleTags: [],
            statPreview: { chainAdd: 5 },
            desc: 'Thêm 5 lần nảy. Đạn tìm mục tiêu mới trong 420 đơn vị và mạnh thêm 8% mỗi lần nảy.'
        },
        {
            id: 'forking_projectiles', code: 'S10', name: 'Forking Projectiles', viName: 'Tách Mảnh',
            group: 'projectile', color: '#FFB347', icon: 'sup_fork',
            compatibleTags: ['projectile'], incompatibleTags: [],
            statPreview: { forkCount: 2, forkDmgMult: 0.30 },
            desc: 'Khi Projectile đánh trúng mục tiêu đầu tiên, tách thành 2 Projectile nhỏ (30% sát thương, không tách tiếp).'
        },
        {
            id: 'spiral_projectiles', code: 'S11', name: 'Spiral Projectiles', viName: 'Đạn Xoắn',
            group: 'projectile', color: '#9F8CFF', icon: 'sup_spiral',
            compatibleTags: ['projectile'], incompatibleTags: [],
            statPreview: { projSpeedMult: 0.85, areaMult: 1.25 },
            desc: 'Projectile bay theo quỹ đạo xoắn mở rộng vùng bao phủ; giảm 15% tốc độ tiến thẳng.'
        },
        {
            id: 'longshot', code: 'S12', name: 'Longshot', viName: 'Tầm Ngắm',
            group: 'projectile', color: '#E8BC66', icon: 'sup_longshot',
            compatibleTags: ['projectile', 'beam'], incompatibleTags: ['melee'],
            statPreview: { maxDistanceDmgMult: 1.32 },
            desc: 'Sát thương tăng theo khoảng cách bay, tối đa +32% khi đạt 70% tầm đánh trở lên.'
        },
        {
            id: 'point_blank', code: 'S13', name: 'Point Blank', viName: 'Nòng Sát Thủ',
            group: 'projectile', color: '#FF623D', icon: 'sup_pointblank',
            compatibleTags: ['projectile'], incompatibleTags: [],
            statPreview: { closeDmgMult: 1.38, rangeMult: 0.80 },
            desc: 'Tăng +38% sát thương trong 25% tầm bay đầu tiên; giảm 20% tầm bay tối đa.'
        },

        // ==================== GROUP C — BEAM SUPPORT ====================
        {
            id: 'focused_beam', code: 'S14', name: 'Focused Beam', viName: 'Kính Hội Tụ',
            group: 'beam', color: '#FFD166', icon: 'sup_focus',
            compatibleTags: ['beam'], incompatibleTags: [],
            statPreview: { areaMult: 0.70, damageMult: 1.45 },
            desc: 'Giảm 30% chiều rộng Beam; duy trì tia trên cùng mục tiêu trong 0.8s tăng +45% sát thương hội tụ.'
        },
        {
            id: 'prism', code: 'S15', name: 'Prism', viName: 'Lăng Kính',
            group: 'beam', color: '#72EDFF', icon: 'sup_prism',
            compatibleTags: ['beam'], incompatibleTags: [],
            statPreview: { prismBeams: 2, prismDmgMult: 0.35 },
            desc: 'Khi Beam chạm mục tiêu đầu tiên, khúc xạ thêm 2 tia nhỏ góc ±32° (35% sát thương, không tách tiếp).'
        },

        // ==================== GROUP D — MELEE SUPPORT ====================
        {
            id: 'multistrike', code: 'S16', name: 'Multistrike', viName: 'Song Trảm',
            group: 'melee', color: '#FF623D', icon: 'sup_multistrike',
            compatibleTags: ['melee'], incompatibleTags: [],
            statPreview: { echoDmgAdd: 0.45 },
            desc: 'Sau 0.22 giây thực hiện thêm một nhát chém ngược gây 45% sát thương.'
        },
        {
            id: 'crescent_slash', code: 'S17', name: 'Crescent Slash', viName: 'Nguyệt Nhận',
            group: 'melee', color: '#DC3657', icon: 'sup_crescent',
            compatibleTags: ['melee'], incompatibleTags: [],
            statPreview: { crescentDmgMult: 0.70 },
            desc: 'Mỗi 3 đòn đánh cận chiến phóng ra một lưỡi liềm năng lượng bay xuyên kẻ địch gây 70% sát thương.'
        },
        {
            id: 'armor_breaker', code: 'S18', name: 'Armor Breaker', viName: 'Phá Thế',
            group: 'melee', color: '#E8BC66', icon: 'sup_breaker',
            compatibleTags: ['melee', 'physical'], incompatibleTags: [],
            statPreview: { armorPenAdd: 0.20, shieldDmgMult: 2.0 },
            desc: 'Gây gấp đôi sát thương lên Khiên, +20% xuyên giáp và làm gián đoạn kỹ năng quái thường.'
        },
        {
            id: 'counter_assault', code: 'S19', name: 'Counter Assault', viName: 'Phản Kích',
            group: 'melee', color: '#72EDFF', icon: 'sup_counter',
            compatibleTags: ['melee'], incompatibleTags: [],
            statPreview: { areaMult: 1.15 },
            desc: 'Sau khi Dash, đòn đánh tiếp theo trong 1.5 giây quét tròn 360° cực mạnh quanh nhân vật.'
        },
        {
            id: 'blade_tip', code: 'S20', name: 'Blade Tip', viName: 'Mũi Kiếm',
            group: 'melee', color: '#FFE066', icon: 'sup_tip',
            compatibleTags: ['melee'], incompatibleTags: [],
            statPreview: { outerEdgeMult: 1.45 },
            desc: 'Phần rìa ngoài cùng (35% ngoài) của đòn cận chiến gây thêm +45% sát thương kèm viền sáng sắc bén.'
        },

        // ==================== GROUP E — AREA SUPPORT ====================
        {
            id: 'aftershock', code: 'S21', name: 'Aftershock', viName: 'Dư Chấn',
            group: 'area', color: '#D99B52', icon: 'sup_aftershock',
            compatibleTags: ['area', 'explosion'], incompatibleTags: [],
            statPreview: { echoDmgAdd: 0.40 },
            desc: 'Sau khi kỹ năng diện rộng phát nổ, tạo thêm một đợt dư chấn sau 0.45 giây gây 40% sát thương.'
        },
        {
            id: 'concentrated_effect', code: 'S22', name: 'Concentrated Effect', viName: 'Tâm Chấn',
            group: 'area', color: '#FF623D', icon: 'sup_conc',
            compatibleTags: ['area', 'explosion'], incompatibleTags: [],
            statPreview: { areaMult: 0.80, innerDmgMult: 1.55 },
            desc: 'Giảm 20% bán kính kỹ năng nhưng tăng mạnh +55% sát thương tại nửa bán kính lõi bên trong.'
        },
        {
            id: 'outer_ring', code: 'S23', name: 'Outer Ring', viName: 'Vành Đai',
            group: 'area', color: '#B875FF', icon: 'sup_outer',
            compatibleTags: ['area', 'explosion'], incompatibleTags: [],
            statPreview: { outerDmgMult: 1.50 },
            desc: 'Vành ngoài của kỹ năng gây thêm +50% sát thương và đẩy nhẹ quái thường ra khỏi tâm.'
        },
        {
            id: 'gravitational_pull', code: 'S24', name: 'Gravitational Pull', viName: 'Hố Hút',
            group: 'area', color: '#9F8CFF', icon: 'sup_gravity',
            compatibleTags: ['area', 'explosion'], incompatibleTags: [],
            statPreview: { pullDuration: 0.35 },
            desc: 'Trước khi phát nổ, tạo lực hút kéo quái thường về tâm trong 0.35s (Boss kháng lực kéo).'
        },
        {
            id: 'living_area', code: 'S25', name: 'Living Area', viName: 'Di Địa',
            group: 'area', color: '#70DD78', icon: 'sup_living',
            compatibleTags: ['area', 'duration'], incompatibleTags: [],
            statPreview: { durationMult: 0.80 },
            desc: 'Vùng kỹ năng trên mặt đất tự động di chuyển chậm đuổi theo cụm quái gần nhất (-20% thời lượng).'
        },

        // ==================== GROUP F — ELEMENTAL & STATUS SUPPORT ====================
        {
            id: 'ignition', code: 'S26', name: 'Ignition', viName: 'Bấc Cháy',
            group: 'elemental', color: '#FF623D', icon: 'sup_ignite',
            compatibleTags: ['hit', 'fire', 'area', 'projectile', 'melee', 'beam'], incompatibleTags: [],
            statPreview: { igniteAddPct: 0.20 },
            desc: 'Mọi đòn đánh gây thêm Thiêu Đốt (20% sát thương đòn đánh trong 2s, cộng dồn tối đa 3 tầng).'
        },
        {
            id: 'frostbite', code: 'S27', name: 'Frostbite', viName: 'Sương Cắt',
            group: 'elemental', color: '#72EDFF', icon: 'sup_frostbite',
            compatibleTags: ['hit', 'cold', 'melee', 'projectile', 'area', 'orbital'], incompatibleTags: [],
            statPreview: { slowPct: 0.30 },
            desc: 'Đánh trúng cùng mục tiêu 3 lần trong 2s: làm chậm 30% trong 1.2s và tích mạnh Freeze Buildup.'
        },
        {
            id: 'electrification', code: 'S28', name: 'Electrification', viName: 'Tích Điện',
            group: 'elemental', color: '#5FA8FF', icon: 'sup_elec',
            compatibleTags: ['hit', 'lightning', 'projectile', 'chain', 'area', 'melee'], incompatibleTags: [],
            statPreview: { arcTargets: 2 },
            desc: 'Đánh trúng cùng mục tiêu 4 lần: phóng Lightning Arc sang 2 kẻ địch gần nhất kèm Shock.'
        },
        {
            id: 'corrosion', code: 'S29', name: 'Corrosion', viName: 'Ăn Mòn',
            group: 'elemental', color: '#70DD78', icon: 'sup_corrode',
            compatibleTags: ['hit', 'poison', 'dot', 'area', 'duration', 'projectile'], incompatibleTags: [],
            statPreview: { armorShredMax: 0.20 },
            desc: 'Mỗi đòn/giây tiếp xúc giảm 4% Armour mục tiêu trong 3s (tối đa 5 tầng = -20% Armour).'
        },
        {
            id: 'elemental_proliferation', code: 'S30', name: 'Elemental Proliferation', viName: 'Lây Lan',
            group: 'elemental', color: '#E8BC66', icon: 'sup_prolif',
            compatibleTags: ['fire', 'cold', 'lightning', 'poison', 'bleeding', 'dot', 'hit'], incompatibleTags: [],
            statPreview: { spreadTargets: 2 },
            desc: 'Khi mục tiêu chết, truyền trạng thái đang có sang 2 kẻ địch gần nhất (50% thời lượng, chỉ lây 1 thế hệ).'
        },

        // ==================== GROUP G — DURATION & SUMMON SUPPORT ====================
        {
            id: 'extended_duration', code: 'S31', name: 'Extended Duration', viName: 'Đồng Hồ Cát',
            group: 'duration', color: '#B875FF', icon: 'sup_duration',
            compatibleTags: ['duration', 'summon', 'dot', 'area'], incompatibleTags: [],
            statPreview: { durationMult: 1.45, cooldownMult: 1.15 },
            desc: 'Tăng +45% thời lượng tồn tại của vùng đất, triệu hồi hoặc hiệu ứng; tăng +15% hồi chiêu.'
        },
        {
            id: 'swift_affliction', code: 'S32', name: 'Swift Affliction', viName: 'Nhịp Gấp',
            group: 'duration', color: '#70DD78', icon: 'sup_swift',
            compatibleTags: ['dot', 'poison', 'fire', 'bleeding', 'duration'], incompatibleTags: [],
            statPreview: { dotSpeedMult: 1.42, durationMult: 0.70 },
            desc: 'Dồn toàn bộ tổng sát thương theo thời gian (DoT) vào 70% thời lượng ban đầu (+42% DPS DoT).'
        },
        {
            id: 'harvest', code: 'S33', name: 'Harvest', viName: 'Thu Hoạch',
            group: 'duration', color: '#DC3657', icon: 'sup_harvest',
            compatibleTags: ['dot', 'poison', 'fire', 'bleeding', 'hit'], incompatibleTags: [],
            statPreview: { harvestInterval: 4.0 },
            desc: 'Mỗi 4 giây, đòn đánh kích nổ tức thì toàn bộ sát thương DoT còn lại trên mục tiêu và tiêu thụ trạng thái.'
        },
        {
            id: 'twin_summon', code: 'S34', name: 'Twin Summon', viName: 'Song Sinh',
            group: 'duration', color: '#76F5C4', icon: 'sup_twin',
            compatibleTags: ['summon'], incompatibleTags: [],
            statPreview: { summonCountAdd: 1, damageMult: 0.78 },
            desc: 'Tăng thêm +1 sinh vật triệu hồi hoạt động cùng lúc; mỗi sinh vật gây 78% sát thương gốc.'
        },
        {
            id: 'guardian', code: 'S35', name: 'Guardian', viName: 'Vệ Chủ',
            group: 'duration', color: '#5CD6FF', icon: 'sup_guardian',
            compatibleTags: ['summon'], incompatibleTags: [],
            statPreview: { blockCd: 5.0 },
            desc: 'Chuyển 1 sinh vật triệu hồi sang hộ vệ quanh bạn, tự động chặn 1 đạn thường của quái mỗi 5 giây.'
        },
        {
            id: 'predator_command', code: 'S36', name: 'Predator Command', viName: 'Lệnh Săn',
            group: 'duration', color: '#FF9F2E', icon: 'sup_predator',
            compatibleTags: ['summon'], incompatibleTags: [],
            statPreview: { summonSpeedMult: 1.18, damageVsEliteBoss: 1.15 },
            desc: 'Sinh vật triệu hồi ưu tiên săn đuổi Elite và Boss, tăng +18% tốc độ di chuyển và +15% sát thương lên chúng.'
        },

        // ==================== GROUP H — SPECIAL MECHANIC SUPPORT ====================
        {
            id: 'expanding_orbit', code: 'S37', name: 'Expanding Orbit', viName: 'Trăng Tròn',
            group: 'special', color: '#E8BC66', icon: 'sup_expand',
            compatibleTags: ['orbital'], incompatibleTags: [],
            statPreview: { areaMult: 1.25 },
            desc: 'Cứ 3 giây mở rộng rồi thu hẹp bán kính quỹ đạo; quái bị quét cả 2 lượt chịu thêm 1 nhát cắt.'
        },
        {
            id: 'reverse_orbit', code: 'S38', name: 'Reverse Orbit', viName: 'Đổi Chiều',
            group: 'special', color: '#72EDFF', icon: 'sup_reverse',
            compatibleTags: ['orbital'], incompatibleTags: [],
            statPreview: { attackSpeedMult: 1.15 },
            desc: 'Đảo chiều quay vũ khí quỹ đạo khi bạn Dash và tăng gấp đôi tốc độ quay trong 1 giây.'
        },
        {
            id: 'phantom_echo', code: 'S39', name: 'Phantom Echo', viName: 'Bản Sao',
            group: 'special', color: '#B875FF', icon: 'sup_echo',
            compatibleTags: ['universal'], incompatibleTags: [],
            statPreview: { avgDmgMult: 1.125 },
            desc: 'Sau mỗi 4 lần kích hoạt vũ khí, lưu lại một bóng mờ tại vị trí cũ bắn lặp lại đòn đánh với 50% sát thương.'
        },
        {
            id: 'explosive_execution', code: 'S40', name: 'Explosive Execution', viName: 'Bộc Phá',
            group: 'special', color: '#FF623D', icon: 'sup_exec',
            compatibleTags: ['universal'], incompatibleTags: [],
            statPreview: { execExplodePct: 0.65 },
            desc: 'Mỗi khi hạ 3 quái bằng vũ khí này, xác quái thứ 3 phát nổ gây 65% sát thương diện rộng (không cộng dây chuyền).'
        }
        ,{
            id:'totem_grove',code:'S41',name:'Totem Grove',viName:'Quần Thể Trụ',
            group:'duration',color:'#92ffe4',icon:'sup_grove',compatibleTags:['totem'],incompatibleTags:[],
            statPreview:{summonCountAdd:2,damageMult:.85},
            desc:'Thêm 2 totem. Mỗi trụ gây ít hơn 15% sát thương. Dùng cùng Song Sinh được, áp dụng cả tụ điện.'
        }
    ];

    Eclipse.SUPPORT_MAP = Object.create(null);
    Eclipse.SUPPORTS.forEach((s) => {
        Eclipse.SUPPORT_MAP[s.id] = s;
    });
})(typeof window !== 'undefined' ? window : global);
