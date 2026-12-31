
/* Starfall expansion. Gear shares the existing inventory, upgrade and socket systems. */
(function(E){
    'use strict';
    const characters = [
        ['starcaller','STARCALLER','Sứ Giả Sao Rơi','#ff9855','#ffedb3','astral_censer',
            'Hỏa • Thiên thạch • Thiêu đốt','Sao sụp đổ','Mỗi thiên thạch trúng địch tích một tàn tinh. Đủ 3, ngôi sao hút quái rồi phát nổ. Đánh địch đang cháy mạnh hơn 25%.',
            'Vũ khúc sao băng','Gọi 9 thiên thạch bám theo đàn địch, đổi mục tiêu khi địch chết. Hưởng bổ trợ đạn của Lư Hương Tinh Tú.',
            [134,.9,12,15,1.03,.11,218],{areaOfEffect:1.08}],
        ['tide_warden','TIDE WARDEN','Hộ Vệ Thủy Triều','#45dfce','#c5fff7','reef_trident',
            'Băng • Đẩy lùi • Chống chịu','Triều dâng','Tích 3 lần quét trúng, lướt để chặn đạn và đóng băng quanh điểm đáp. Mỗi lần lướt tạo khiên bằng 8% máu tối đa.',
            'Đại hồng thủy','Ba đợt thủy triều đẩy lùi, đóng băng kẻ địch và cuốn trôi đạn thường.',
            [195,1.55,32,16,.96,.08,207],{damageReduction:.04}],
        ['razor_dancer','RAZOR DANCER','Vũ Công Nguyệt Đao','#fc82b9','#ffe2ef','crescent_pair',
            'Sát thủ • Phân thân • Chém liên hoàn','Nguyệt ảnh','Đao nhẹ đặt ấn lên địch trong 6 giây. Lướt để biến mất và chém chí mạng từng kẻ mang ấn, tối đa 5 mục tiêu, rồi chém kết thúc. Đủ 5 ấn hồi 1 giây lướt.',
            'Tàn nguyệt liên sát','Ẩn mình, nhảy chém 8 nhát ưu tiên địch mang ấn. Hai vòng đao nhẹ đặt thêm ấn.',
            [128,.65,9,13,1.16,.17,249],{evasion:.13,critDamageBonus:.75}],
        ['thorn_seer','THORN SEER','Tiên Tri Gai Độc','#a6e469','#ecffb9','briar_seed',
            'Triệu hồi • Totem • Độc','Rừng canh giữ','Khởi đầu 2 trụ, thêm 1 ở cấp 3, 6, 9, 12 theo cấp nhân vật hoặc Trụ Gai cao hơn. Lướt để trồng lại trụ cũ nhất gần điểm đáp và ra lệnh khai hỏa. Hạ địch trúng độc hồi 2 máu mỗi 0,25 giây.',
            'Cổ thụ thức giấc','Triệu hồi Cổ Thụ trong 6 giây. Các trụ trói địch quanh gốc, bắn chùm gai với tốc độ tăng 68%.',
            [151,1.1,14,14,1.0,.1,222],{duration:1.2}],
        ['sun_lancer','SUN LANCER','Thương Sĩ Bình Minh','#ffd367','#fff4bf','daybreak_pike',
            'Xuyên tuyến • Vật lý • Đánh phủ đầu','Hồi thương','Ghim tối đa 5 giáo trên sân trong 8 giây. Lướt hoặc dùng Q để thu giáo xuyên địch. Đánh mục tiêu còn ≥75% máu mạnh hơn 35%.',
            'Bình minh phán xét','Mười hai giáo ánh sáng rơi quanh người, khép vòng bằng một vụ nổ ở tâm.',
            [174,1.15,23,16,1.03,.13,231],{flatPhysicalDamage:4}],
        ['chronist','CHRONIST','Thuật Sĩ Thời Gian','#ac91ff','#efe6ff','paradox_dial',
            'Hư không • Đòn lặp • Khống chế','Đảo dòng','Lướt để lại đồng hồ giữ tối đa 8 đạn. Sau 2,2 giây, nó hoàn trả thành đạn tự tìm địch kèm 3 mảnh thời gian. Mỗi 8 đòn trúng hồi 0,5 giây lướt.',
            'Phút bất động','Chặn đạn, ngưng chuyển động quái thường ở gần, làm chậm boss và phát lại xung chấn.',
            [137,.86,11,14,1.06,.12,227],{cooldownReduction:.09}],
        ['hex_gunner','HEX GUNNER','Xạ Thủ Sáu Nòng','#8fb9d6','#e4f4ff','hex_gatling',
            'Súng • Bắn liên thanh • Đạn nổ','Nòng đỏ','Bắn liên tục làm nòng quay nhanh dần, tối đa +80% tốc độ bắn, và tích nhiệt. Đủ 100 nhiệt, súng bắn đạn nổ cháy trong 3,5 giây. Lướt để thả lựu đạn, nã một loạt shotgun và nạp 20 nhiệt.',
            'Bão đạn lục nòng','Phóng 6 tên lửa vào các cụm quái, rồi xả đạn xoáy ra sáu hướng trong 4 giây. Vẫn di chuyển và lướt được.',
            [158,1.0,20,12,1.05,.11,212],{armorPenetration:.08}],
        ['raven_shinobi','RAVEN SHINOBI','Huyết Nhãn Dạ Nha','#ff3b4e','#ffd3d6','raven_kunai',
            'Nhẫn thuật • Lửa đen • Ảo thuật','Huyết nhãn · Amaterasu','Cứ 5 phi tiêu trúng đích mở một câu ngọc. Đủ 3, mắt đỏ gọi Amaterasu: lửa đen bám mục tiêu khỏe nhất trong 7 giây, thiêu cả quái đứng gần và nhảy sang con khác khi mục tiêu chết. Lướt hóa thành 6 con quạ tự tìm địch và làm choáng quái quanh chỗ vừa đứng.',
            'Nguyệt Độc · Hộ Thần','Ảo thuật làm choáng quái quanh người, châm Amaterasu lên 8 mục tiêu, rồi gọi chiến thần đỏ trong 5 giây: tạo khiên, chặn đạn và vung kiếm diện rộng.',
            [138,.85,12,15,1.08,.15,238],{evasion:.10,critDamageBonus:.65}],
        ['null_hunter','NULL HUNTER','Sát Thủ Vô Chú','#b9c9b4','#7dffb0','cursed_arsenal',
            'Cận chiến • Thể chất • Ám sát','Thân thể trời ban','Miễn nhiễm làm chậm. Mỗi đòn chém trúng tích một sát khí, tối đa 6. Lướt chém mọi kẻ địch trên đường đi, mỗi sát khí tăng thêm 35% sát thương gốc. Đủ 6 sát khí, nhát lướt gây gấp ba lên quái thường dưới 30% máu và hồi 60% thời gian lướt.',
            'Thiên Dữ Bộc Phát','Trong 4,5 giây, đánh nhanh hơn 80% và liên tục ám sát quái xung quanh bằng tàn ảnh. Kết thúc bằng cú phóng giáo xích vào mục tiêu nhiều máu nhất.',
            [172,1.3,16,17,1.1,.16,256],{armorPenetration:.22,evasion:.14,critDamageBonus:.75}],
        ['hon_heno','A HÒN HENO','Đại Gia Nghìn Tỷ','#ffcf3f','#7dffa0','cash_cannon',
            'Tiền • Diện rộng • Cực mạnh','Tiền đẻ ra tiền','Mỗi tờ tiền trúng địch bỏ thêm tiền vào két, tối đa 100 tỷ. Két càng đầy, súng phóng tiền càng đau, tối đa +60%. Lướt để rải sạch két: tiền nổ quanh chỗ đứng, bắn xu ra mọi hướng và tạo khiên. Két đầy thì nổ to nhất, hồi 50% thời gian lướt.',
            'Mưa tiền nghìn tỷ','Tạo khiên 30% máu, làm đầy két rồi cho 14 thỏi vàng rơi trúng địch. Kết thúc bằng một thỏi vàng khổng lồ. Vàng rơi xóa đạn quanh điểm chạm đất.',
            [230,2.0,30,19,1.12,.18,232],{areaOfEffect:1.12,damageReduction:.08,critDamageBonus:.6}]
    ];
    function weapon(id,name,viName,type,color,damage,perLv,cooldown,range,tags,desc,m4,m8,m12) {
        const w={id,name,viName,exclusiveClass:null,damageType:type,color,icon:id,baseDamage:damage,
            dmgPerLv:perLv,cooldown,range,skillMult:1.14,tags:[...new Set([...tags.split(' '),type,'hit'])],
            desc,milestones:{4:'Lv4: '+m4,8:'Lv8: '+m8,12:'Lv12 AWAKENING: '+m12},starfall:true};
        E.WEAPONS.push(w);E.WEAPON_MAP[id]=w;
    }
    weapon('astral_censer','Astral Censer','Lư Hương Tinh Tú','fire','#ff9855',38,7.4,1.52,530,'projectile area explosion magic spell dot',
        'Thiên thạch nhắm vào hướng di chuyển của cụm quái và đốt cháy điểm rơi.',
        'Thêm một sao băng bên sườn.','Thiên thạch vỡ ra 6 mảnh lửa.','Ba ngôi sao rơi nối tiếp, tăng bán kính nổ.');
    weapon('reef_trident','Reef Trident','Đinh Ba San Hô','cold','#45dfce',28,6.1,1.05,250,'area magic spell',
        'Quét sóng nước hình quạt về phía kẻ địch, đẩy lùi và tích băng.',
        'Mở rộng góc sóng.','Sóng rút gây thêm một lần sát thương.','Sóng lan ra mọi hướng.');
    weapon('crescent_pair','Crescent Pair','Song Đao Trăng Khuyết','physical','#fc82b9',17,4.25,1.06,358,'projectile attack',
        'Hai nguyệt đao bay khứ hồi, gây sát thương nhẹ để đánh dấu mục tiêu cho Liên Sát.',
        'Thêm lưỡi đao thứ ba.','Đường về giữ 90% sát thương.','Năm nguyệt đao tỏa rộng, tăng hai lượt xuyên.');
    weapon('briar_seed','Briar Totem','Trụ Gai Độc','poison','#a6e469',21,4.85,.88,470,'totem summon projectile area magic spell dot duration',
        'Triệu hồi hai trụ tự nhắm và bắn hạt gai độc. Hạt nở thành vùng độc lúc trúng địch. Trụ mọc lại khi hết hạn hoặc ở quá xa.',
        'Từ cấp 3 có ít nhất ba trụ.','Từ cấp 6 có ít nhất bốn trụ. Vùng độc rộng và lâu hơn.','Sáu trụ cơ bản. Hạt gai trói quái thường.');
    weapon('daybreak_pike','Daybreak Pike','Giáo Rạng Đông','physical','#ffd367',29,6.0,.83,350,'projectile attack',
        'Phóng một mũi giáo nhanh xuyên thẳng hàng quái.',
        'Tăng 3 lượt xuyên.','Bắn thêm một mũi sau 0,12 giây.','Mỗi ngọn giáo bùng sáng khi trúng địch.');
    weapon('paradox_dial','Paradox Dial','Đồng Hồ Nghịch Lý','void','#ac91ff',26,6.3,1.19,485,'area magic spell',
        'Khắc mặt đồng hồ lên mặt đất, gây xung chấn hai lần tại cùng vị trí.',
        'Tăng bán kính khắc ấn.','Làm chậm ở mỗi lần kích nổ.','Kích nổ lần thứ ba.');
    weapon('hex_gatling','Hex Gatling','Súng Máy Sáu Nòng','physical','#8fb9d6',9,2.1,.21,440,'projectile attack',
        'Súng máy sáu nòng xoay, bắn càng lâu càng nhanh.',
        'Bắn hai luồng đạn song song.','Đạn xuyên thêm 1 mục tiêu. Mỗi phát thứ sáu là đạn xuyên giáp cỡ lớn.','Ba luồng đạn. Nòng Đỏ kéo dài 5 giây.');
    weapon('raven_kunai','Raven Kunai','Phi Tiêu Dạ Nha','fire','#ff3b4e',14,3.6,.92,430,'projectile attack',
        'Phóng ba phi tiêu nung đỏ xuyên qua kẻ địch.',
        'Phóng năm phi tiêu.','Mỗi lần ném thứ ba phun thêm một hỏa cầu lớn.','Phi tiêu tự tìm địch. Amaterasu cháy 10 giây và lan sang 2 mục tiêu.');
    weapon('cursed_arsenal','Cursed Arsenal','Kho Chú Cụ','physical','#b9c9b4',27,6.0,.8,235,'area attack',
        'Luân phiên ba chú cụ: katana chém vòng cung, giáo xích đâm xuyên hàng, côn tam khúc quét quanh người.',
        'Tăng 20% tầm đánh của cả ba chú cụ.','Mỗi đòn đánh thêm một nhát dội bằng 55% sát thương.','Đòn côn tung cả ba chú cụ cùng lúc.');
    weapon('cash_cannon','Cash Cannon','Súng Phóng Tiền','physical','#ffcf3f',19,4.6,.72,450,'projectile attack area',
        'Phóng một xấp năm tờ tiền xuyên qua kẻ địch. Mỗi loạt thứ ba gọi một thỏi vàng rơi trúng mục tiêu.',
        'Phóng bảy tờ tiền.','Thỏi vàng rơi ở mỗi loạt thứ hai và làm choáng quái thường.','Tiền tự tìm địch. Mỗi lần rơi ba thỏi vàng.');
    weapon('sunstrike','Sunstrike','Thiên Quang Phán Quyết','fire','#ffdb76',66,13.5,3.35,610,'magic spell area explosion dot',
        'Cột sáng bám theo đầu địch trong 2 giây rồi nổ. Ưu tiên boss và Elite. Mục tiêu chính chịu gấp đôi sát thương.',
        'Bán kính nổ tăng lên 132.','Khóa 2 mục tiêu cùng lúc.','Ba cột sáng giáng cùng lúc.');
    weapon('cinder_mortar','Cinder Mortar','Pháo Than Hồng','fire','#ff7656',31,7.2,1.53,535,'projectile attack explosion',
        'Đạn pháo vỡ thành quầng lửa khi chạm địch.',
        'Vụ nổ rộng hơn.','Kích hoạt thiêu đốt.','Bắn liên thanh ba quả.');
    weapon('storm_totem','Storm Totem','Trụ Lôi Thạch','lightning','#76caff',24,5,1.86,475,'totem summon duration magic spell area',
        'Đặt tụ điện tại cụm quái. Tụ là totem, đánh ba nhịp sét và nhận bổ trợ triệu hồi.',
        'Thêm một nhịp sét.','Gây trạng thái sốc.','Hai trụ điện cùng hoạt động.');
    weapon('ivory_fan','Ivory Fan','Quạt Ngà','physical','#ffcbb9',14,3.7,1.14,405,'projectile attack bleeding',
        'Bắn quạt xương theo cung rộng, gây chảy máu.',
        'Tăng từ 3 lên 5 mảnh.','Mảnh xương xuyên thêm 2 lần.','Bảy mảnh xương tự tìm mục tiêu.');
    weapon('gravity_lens','Gravity Lens','Thấu Kính Trọng Lực','void','#ce80ff',33,6.4,1.88,490,'area magic spell explosion',
        'Bẻ cong không gian, hút quái về tâm trước khi phát nổ.',
        'Tăng phạm vi hút.','Vụ nổ làm suy yếu giáp kẻ địch.','Dội thêm một lần va chạm sau 0,34 giây.');
    for(const [id,name,title,color,accent,weaponId,playstyle,passiveName,passiveDesc,ultimateName,ultimateDesc,stats,extra] of characters){
        const [maxHp,hpRegen,armour,baseDamage,attackSpeed,critChance,moveSpeed]=stats;
        const def=E.WEAPON_MAP[weaponId];def.exclusiveClass=id;
        const hero={id,name,title,color,accent,weaponId,weaponName:def.name,playstyle,passiveName,passiveDesc,
            ultimateName,ultimateDesc,resourceName:'DPS',resourceColor:color,starfall:true,
            stats:{maxHp,hpRegen,armour,baseDamage,attackSpeed,critChance,moveSpeed,...extra}};
        E.CLASSES.push(hero);E.CLASS_MAP[id]=hero;
    }
})(window.Eclipse);

