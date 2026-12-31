/* Completion collections. Each hero owns twelve named techniques and twenty-four
 * passives. Combat patterns and progression curves are shared deliberately.
 * Only the hero's own unlocked items are eligible for ordinary level-up rolls. */
(function(E){
    'use strict';
    const heroes={
        ash_knight:['Hỏa Lò','fire','Đốt địch và tích thêm Nộ.','maxRageBonus',2,'+2 Nộ tối đa',
            'Nỏ Than Hồng|Kiếm Tro Tàn|Ấn Hỏa Ngục|Khiên Lò Rèn|Xích Nham|Lốc Kiếm Đỏ|Đinh Dung Nham|Pháo Thành|Búa Tàn Tích|Hào Quang Thép|Hỏa Xa|Đại Đao Phán Quyết'],
        storm_weaver:['Thiên Lôi','lightning','Gây sốc, kích điện lên mục tiêu đã sốc.','chainAmpPerBounce',.025,'+2,5% sát thương mỗi lần nảy',
            'Nỏ Dẫn Sét|Đoản Đao Hồ Quang|Mắt Bão|Lá Chắn Điện Từ|Dây Cao Áp|Luân Điện|Cọc Thu Lôi|Đại Pháo Bão Tố|Chùy Thiên Lôi|Bát Quái Lôi|Thương Xé Mây|Đoạn Lôi Trảm'],
        void_ranger:['Hư Ảnh','void','Nguyền rủa mục tiêu và tăng sát thương theo khoảng cách.','projectileSpeed',.055,'+5,5% tốc độ đạn',
            'Cung Nhật Tận|Dao Không Gian|Dấu Chân Không|Ảnh Vệ|Tơ Vực Sâu|Luân Hồi Tiễn|Cọc Phản Vật Chất|Thần Pháo Hư Vô|Hố Sụt|Miệng Vực|Thấu Không Tiễn|Ảnh Đao Trục Xuất'],
        blood_reaper:['Huyết Khế','physical','Gây chảy máu và hồi máu khi bị thương nặng.','lifeLeech',.002,'+0,2% hút máu',
            'Nỏ Mạch Máu|Lưỡi Hái Đỏ|Ấn Huyết Nguyệt|Hộ Tâm Kính|Mạch Nối|Huyết Luân|Cọc Đồ Tể|Pháo Cốt Tủy|Chùy Ma Cà Rồng|Hồng Hà|Xuyên Tâm Thương|Đoạn Mệnh Liêm'],
        frost_sentinel:['Băng Vệ','cold','Tích băng và tạo khiên khi đánh địch đang lạnh.','armour',2,'+2 giáp',
            'Nỏ Tuyết Lở|Rìu Băng Xanh|Ấn Vĩnh Đông|Khiên Băng Trôi|Xích Băng Sơn|Vòng Băng Tinh|Tháp Tuyết|Pháo Hàn Sương|Chùy Cực Địa|Tâm Bão Tuyết|Trường Thương Băng|Trảm Băng Hà'],
        necromancer:['Vong Hồn','void','Nguyền rủa và thu linh hồn khi đánh trúng.','duration',.035,'+3,5% thời lượng',
            'Nỏ Xương|Lưỡi Hái Mồ Sâu|Ấn Tử Thư|Mặt Nạ Tang|Chuỗi Âm Hồn|Luân Xương|Bia Chiêu Hồn|Pháo Sọ|Búa Quan Tài|Vòng Gọi Hồn|Cốt Lao|Kiếm Vua Ma'],
        starcaller:['Tinh Tú','fire','Thiêu đốt. Cứ 8 lần trúng tích thêm một Tàn Tinh.','areaOfEffect',.022,'+2,2% phạm vi',
            'Cung Chòm Sao|Kiếm Chổi Lửa|Pháp Ấn Thiên Hà|Vành Khuyên Thổ Tinh|Dải Ngân Hà|Đĩa Nhật Thực|Đài Quan Tinh|Pháo Sao Băng|Búa Sao Lùn|Quỹ Đạo Đỏ|Vệt Sao Băng|Cự Kiếm Tinh Vân'],
        tide_warden:['Hải Triều','cold','Làm lạnh và tích thêm một tầng Thủy Triều mỗi 6 lần trúng.','bonusMaxShield',8,'+8 khiên tối đa',
            'Nỏ San Hô|Đao Hải Triều|Ấn Thủy Thần|Mai Thần Quy|Xích Neo|Bánh Lái Bạc|Đài Sóng|Pháo Biển Sâu|Mỏ Neo Cổ|Vòng Xoáy Ngầm|Lao Bạch Kình|Triều Đao'],
        razor_dancer:['Nguyệt Ảnh','physical','Đặt Nguyệt Ấn lên mục tiêu sống sót.','critDamageBonus',.04,'+4% sát thương chí mạng',
            'Nỏ Giấu Tay|Nhẫn Đao|Ấn Hoa Đào|Kiếm Vũ|Tơ Nguyệt|Phi Luân Bạc|Trụ Bóng Đêm|Pháo Hoa Ảnh|Vỡ Gương|Trăng Khuyết|Kiếm Chỉ|Trảm Nguyệt'],
        thorn_seer:['Rừng Gai','poison','Gây độc và thúc trụ gai bắn sớm hơn.','statusMagnitude',.04,'+4% hiệu lực trạng thái',
            'Nỏ Tầm Gửi|Dao Lá Độc|Ấn Nấm Đêm|Tán Rừng|Dây Leo Ăn Thịt|Vòng Lá Sắc|Cây Mẹ|Pháo Hạt Nổ|Rễ Quấn|Bụi Phấn Gai|Lao Nhựa Độc|Liềm Gặt Rừng'],
        sun_lancer:['Bình Minh','physical','Đánh địch trên 75% máu mạnh hơn, cứ 10 lần trúng ghim thêm một giáo.','armorPenetration',.009,'+0,9% xuyên giáp',
            'Nỏ Kim Ô|Đao Mặt Trời|Ấn Nhật Miện|Khiên Nhật Quang|Xích Mặt Trời|Nhật Luân Vàng|Tháp Quang Minh|Pháo Bình Minh|Búa Khai Thiên|Vầng Thái Dương|Lao Xuyên Nhật|Hoàng Hôn Trảm'],
        hex_gunner:['Nòng Đỏ','physical','Nạp nhiệt cho súng sáu nòng. Trong Nòng Đỏ, đòn trúng gây cháy.','attackSpeed',.018,'+1,8% tốc đánh',
            'Súng Đôi Bạc|Lưỡi Lê Gập|Mìn Lục Giác|Giáp Phản Lực|Đạn Dội Tường|Đĩa Cưa Máy|Ụ Súng Tự Động|Phóng Lựu Sáu Ổ|Bom Địa Chấn|Vành Đạn Nổ|Súng Bắn Tỉa|Pháo Điện Từ'],
        raven_shinobi:['Dạ Nha','fire','Thiêu đốt. Cứ 12 lần trúng mở thêm một câu ngọc.','critChance',.008,'+0,8% tỉ lệ chí mạng',
            'Mưa Phi Tiêu|Đoản Đao Đêm|Ấn Hỏa Độn|Áo Choàng Quạ|Xích Ảo Ảnh|Phi Luân Lửa Đen|Bù Nhìn Quạ|Hào Hỏa Cầu|Huyết Nguyệt Giáng|Vòng Lông Vũ|Kiếm Phong Ấn|Trảm Hắc Viêm'],
        null_hunter:['Vô Chú','physical','Gây chảy máu. Cứ 4 lần trúng tích thêm một sát khí.','moveSpeedPct',.009,'+0,9% tốc chạy',
            'Phi Dao Săn|Đại Đao Đồ Long|Bùa Phá Trận|Thân Thép|Xích Vạn Dặm|Côn Tam Khúc|Giá Vũ Khí|Pháo Tay Đoản Nòng|Quyền Nứt Đất|Sát Khí|Giáo Nghịch Thiên|Nhát Cắt Hồn'],
        hon_heno:['Kim Tiền','physical','Mỗi lần trúng bỏ thêm tiền vào két. Két đầy thì đánh mạnh hơn 25%.','luck',.02,'+2% may mắn',
            'Nỏ Bắn Xu|Đao Dát Vàng|Ấn Kho Bạc|Khiên Két Sắt|Dây Chuyền Vàng|Đĩa Xu Bay|Máy ATM|Pháo Thỏi Vàng|Búa Đấu Giá|Vòng Xoáy Tiền Tệ|Lao Kim Cương|Kiếm Nghìn Tỷ'],
        chronist:['Thời Luân','void','Làm chậm và hoàn lại một phần hồi lướt mỗi 6 lần trúng.','cooldownReduction',.008,'+0,8% giảm hồi chiêu',
            'Nỏ Tích Tắc|Đao Lệch Giờ|Ấn Hồi Quy|Tấm Gương Cũ|Dây Cót|Bánh Răng Xưa|Tháp Đồng Hồ|Pháo Nghịch Thời|Con Lắc|Vòng Vô Tận|Kim Giây|Trảm Kỷ Nguyên']
    };
    // name, tags, base, cooldown, range, description, advancements at 4/8/12
    const forms=[
        ['Liên xạ','projectile attack',18,.95,520,'Bắn một loạt ba mũi tên.','Thêm một mũi.','Xuyên thêm 2 địch.','Thêm 2 mũi truy đuổi.'],
        ['Hoành trảm','melee area attack',36,1.18,226,'Chém theo cung 130° hướng về địch.','Mở rộng đến 210°.','Thêm một nhát ngược.','Quét trọn vòng.'],
        ['Pháp ấn','magic spell area explosion',44,1.76,555,'Khắc ấn dưới cụm quái, phát nổ sau 0,45 giây.','Tăng bán kính.','Gây thêm một vụ nổ.','Ba lần kích nổ.'],
        ['Hộ thể','area magic spell',31,1.72,202,'Gây sát thương quanh người và tạo khiên khi trúng.','Tạo gấp đôi khiên.','Đẩy lùi.','Thêm đợt xung kích.'],
        ['Dẫn truyền','chain spell magic',21,1.4,465,'Đòn đánh truyền qua bốn mục tiêu.','Thêm 2 lần truyền.','Thêm 3 lần truyền.','Thêm 5 lần truyền.'],
        ['Hồi hoàn','projectile attack',26,1.26,395,'Hai lưỡi đao quay về, xuyên ba mục tiêu.','Thêm một đao.','Chiều về gây đủ sát thương.','Thêm 2 đao và xuyên 6 mục tiêu.'],
        ['Trụ canh','summon totem duration area spell',24,2.9,480,'Dựng trụ đánh 4 nhịp quanh gốc.','Thêm 1 nhịp.','Tăng bán kính.','Thêm 1 trụ.'],
        ['Pháo kích','projectile attack explosion area',32,1.68,540,'Bắn đạn nổ khi va chạm.','Tăng bán kính nổ.','Bắn liên tiếp 2 lần.','Bắn liên tiếp 3 lần.'],
        ['Chấn địa','area magic spell',37,1.83,498,'Giáng hai nhịp xuống cụm địch, kéo chúng về tâm.','Tăng lực hút.','Thêm một nhịp.','Gấp đôi sát thương nhịp cuối.'],
        ['Vành đai','area magic spell',24,2.25,256,'Phát hai vòng sóng tăng dần bán kính quanh người.','Thêm một vòng.','Bán kính rộng hơn.','Thêm 2 vòng.'],
        ['Xuyên phá','projectile attack',35,1.08,545,'Phóng lao xuyên 4 kẻ địch.','Xuyên thêm 4.','Thêm 1 lao.','Thêm 1 lao xuyên 12 địch.'],
        ['Đường kiếm','area attack',45,1.61,490,'Chém xuyên một đường thẳng về phía mục tiêu.','Tăng độ rộng.','Nhát thứ 2 cắt chéo.','Tung nhát thứ 3.']
    ];
    // Family bonus is specific to each class. The last twelve use runtime conditions.
    const talents=[
        ['Nhịp Đập','attackSpeed',.055,'+5,5% tốc đánh'],['Đường Ngắm','critChance',.022,'+2,2% tỉ lệ chí mạng'],
        ['Phá Giáp','armorPenetration',.02,'+2% xuyên giáp'],['Dư Chấn','areaOfEffect',.052,'+5,2% phạm vi'],
        ['Huyết Mạch','flatMaxHp',12,'+12 máu tối đa'],['Tái Sinh','hpRegen',.68,'+0,68 máu mỗi giây'],
        ['Giáp Lụa','damageReduction',.024,'+2,4% giảm sát thương thô'],['Bộ Pháp','dashCooldownRed',.025,'+2,5% giảm hồi lướt'],
        ['Tiếng Gọi','ultimateChargeRate',.095,'+9,5% tốc độ tích chiêu cuối'],['Hành Quân','moveSpeedPct',.028,'+2,8% tốc chạy'],
        ['Thiên Mệnh','luck',.03,'+3% may mắn'],['Tĩnh Tâm','duration',.07,'+7% thời lượng'],
        ['Khai Chiến','first',.105,'+10,5% sát thương khi địch còn trên 80% máu'],
        ['Tử Huyệt','finish',.14,'+14% sát thương khi địch dưới 30% máu'],
        ['Dũng Khí','close',.082,'+8,2% sát thương trong 155 đơn vị'],
        ['Viễn Chinh','far',.096,'+9,6% sát thương ngoài 310 đơn vị'],
        ['Dấu Chân','dash',.118,'+11,8% sát thương trong 1,2 giây sau lướt'],
        ['Vệ Binh','ward',.07,'+7% sát thương khi còn khiên'],
        ['Tử Chiến','wound',.14,'+14% sát thương khi còn dưới nửa máu'],
        ['Săn Vua','boss',.10,'+10% sát thương lên boss và Elite'],
        ['Tuyệt Kỹ','ultimate',.135,'+13,5% sát thương chiêu cuối'],
        ['Truyền Nhân','native',.105,'+10,5% sát thương của vũ khí khởi đầu'],
        ['Cộng Hưởng','relic',.115,'+11,5% sát thương của vũ khí đã mở trong bộ sưu tập'],
        ['Tận Diệt','afflicted',.084,'+8,4% sát thương lên địch mang trạng thái hoặc Nguyệt Ấn']
    ];
    const sets=Object.create(null);
    for(const hero of E.CLASSES){
        const id=hero.id,[title,element,signature,stat,increment,bonus,names]=heroes[id];
        const list=names.split('|');
        const weapons=forms.map(([form,tags,base,cd,range,how,m4,m8,m12],index)=>{
            const wid='heir_'+id+'_'+index;
            const w={id:wid,icon:wid,legacy:true,form:index,exclusiveClass:id,name:list[index],viName:form+' · '+hero.name,
                desc:how+' '+signature,color:hero.color,damageType:element,tags:[...tags.split(' '),'hit',element],
                baseDamage:base,dmgPerLv:base*.215,skillMult:1.08,cooldown:cd,range,
                milestones:{4:'Lv4 · '+m4,8:'Lv8 · '+m8,12:'Lv12 · '+m12}};
            E.WEAPON_MAP[wid]=w;E.WEAPONS.push(w);return w;
        });
        const buffs=talents.map(([name,key,value,label],i)=>{
            const bid='vow_'+id+'_'+i;
            const b={id:bid,icon:bid,legacy:true,form:i,onlyClass:id,exclusiveClass:id,
                name:name+' '+title,viName:hero.name,category:i>=4&&i<=7?'defensive':'offensive',
                color:hero.color,descPerLv:'Mỗi cấp '+label.toLowerCase()+' và '+bonus.toLowerCase()+'.',
                apply(m,lv){
                    if(i<12)m[key]+=value*lv;
                    else {const conditions=m.vows||(m.vows={});conditions[key]=value*lv;}
                    m[stat]+=increment*lv;
                }};
            E.BUFF_MAP[bid]=b;E.BUFFS.push(b);return b;
        });
        sets[id]={weapons,buffs,signature};
    }
    E.Legacies=sets;
})(window.Eclipse);
