
/* Hand-pixelled 20x20 character silhouettes, and linework for their equipment. */
(function(E) {
    'use strict';
    const grids={
        starcaller:[
        '...........gg.......','..........gwwg......','.........mmgg.......','...g....mchmmm......','..gwg..mchccmmm.....','...g..mccccmmmmm....',
        '...igggghhhggggg....','..mmhhhhccccccmmm...','...i..mkkhhkkm......','...i..mkakkakm......','...i..mmkkkkmm......',
        '...h.mmccggccmm.....','..ghhmcmmwhmmhmm....','...i.mccmggmccmm....','...imcchmkkmhccmm...','...imhcmghhgmchmm...',
        '...imccmckkccmccmm..','...ighgggmmgggghgg..','......kkk..kkk......','....................'],
        tide_warden:[
        '..a..............a..','..ah....chc.....ha..','..hhc..chahc..chh...','..chmhcchahcchmhc...','...ccchhggghhccc....',
        '....mhhccccchhm.....','.....mckkckkcm......','...chmkahkhakmhc....','..ahhcmmmmmcmchha...','..ccmchhggghhcmcc...',
        '..gmmmcchahccghhgg..','..chmmmcchccghccchg.','..chmmmhggghgchahcg.','..mimmmchhhcgchahcg.','...immccmmmccgchcg..',
        '...imhmccmccmhgcg...','....mhmccmccmhmg....','.....mgmmkmmgm......','....mhggm.mgghm.....','....kkkkk.kkkkk.....'],
        razor_dancer:[
        '..........hc........','.........hccmm......','.......gmhhccmm.....','......chcgccm.mmc...','.....mhhccmm...chc..',
        '.....mhcccchm....h..','....mcmhhccmmm......','....mmkkhhkakm......','hc...mmahkkkm....ca.','.cccccchhhccm...ah..',
        '..mmcccggchhccmah...','..a..mcmkmhmgci.....','...ahhcggggmm.......','....aacmccmmmcc.....','....i.mhmkhm..chhc..',
        '...i.mcmk.khm..mchh.','....mhmk..kcm....cc.','....ggm....mgm......','...hcck....kchh.....','...kkk......kkk.....'],
        thorn_seer:[
        '.....a........g.....','...acch..g...ghc....','....mccgchcgcmh....a','..acmmhhggghhmmc..ha','...mchccccccchmm.cha',
        '...ccmhcmhcmhmc..cm.','..cmccmhcccmmhc..gc.','...mcmkkkkkmmcm..i..','..mmckkakkakmcm..i..','....mmkkkkkmcm...i..',
        '....mhccgggchmm..i..','...mchcmhwhmhmhggi..','..ahccgmcgcmgchhmi..','...mcmcmhhcmcm...i..','..chccmmgmgmmhc..i..',
        '..mmchmccmccmhcm.i..','..chcmcchmhccmchci..','.mccgghcmkmchggcci..','....mkkk...kkkm..i..','....................'],
        sun_lancer:[
        '........a......c....','...a...hah....chc...','...ah..hah...chhcc..','...ahhchahc..cmhm...','...chhcghghc...i....',
        '....ccghhhgg...i....','.....ghccchhg..i....','....gckkkhkkc..i....','....gckwkhkwc..i....','...mchccghgccg.i....',
        '..ahghgggcgghhgi....','..chmchhhghhcmii....','..mmgmccghgccghi....','..chmmhgggggm..i....','..mcmccmchmccm.i....',
        '.mmchcmchhhmchmi....','.mchccgchhhcggmi....','mccc.mmmmkmmmm.i....','....cgggk.kgggcg....','....kkkkk.kkkkk.....'],
        hex_gunner:[
        '....................','......mmmmmmm.......','.....mhhhhhhhm......','....mhaahhhhhcm.....','....mhhhhhhhccm.....','...mmmmmmmmmmmmm....','...kkggkkkkggkkk....','...kgwwgkkgwwgkk....','....kggkkkkggkk.....','....mkkccccckkm.....','..mm.mkcmmmckm.mm...','.mhcmmcccccccmmhcm..','.mcccmghcccccmcccm..','.mccmmcghccccmmccm..','..mmkmccghcccmkmm...','..kk.mcccghccm.kk...','.....mggggggwm......','.....mccm.mccm......','.....mccm.mccm......','....kkkkk.kkkkk.....'],
        raven_shinobi:[
        '....................','......kddddd........','.....ddssssdd.......','....ddsssssssd......','....dsssdsdssd......','....dswwwwwwsd......','....dsnnnnnnsd......','....dshknnkhsd......','....dsnnnnnnsd......','.....dsnnnnsd.......','...ddssnnnnssdd.....','..dssssssssssssd....','..dsshhsssssssssd...','..dshwhhssssssssd...','..dssssssssshhssd...','..dsssssssshhwhsd...','..dsshhsssssssssd...','..dshhwhsssssssd....','..dddddddddddddd....','.....kkk..kkk.......'],
        null_hunter:[
        '......d..d..d.......','.....dsddsddsd......','....dssssssssdd.....','...dsssdssdsssd.....','...dssnssnnssnsd....','...dsnknnnnknsd.....','....dnannnnannd.....','.....nnnnnnnn.......','.....nnnnnnon.......','......nnnnnn..qq....','...ndddnnndddqqqq...','..nndssssssssqkqq...','..nn.dsddsddqqq.....','..nn.dsssssqqd......','..nn.dsddsqqsd......','..kk.wwwggwww.nn....','.....wjwwwwjw.......','.....wjw..wjw.......','.....wwj..jww.......','.....ddd..ddd.......'],
        hon_heno:[
        '....................','......kkkkkkkk......','......kssssssk......','......kssssssk......','......kggggggk......','....kkkkkkkkkkkk....','.....nnnnnnnnnn.....','.....kkkknnkkkk.....','.....kwkkkkkwkk.....','.....nnnnnnnnnn.....','......nnkkkknn......','...sssnnnnnnnnsss...','..ssdsgwwwwwwgsdss..','.sssssgwgwwgwgsssss.','.ssdsssgwggwgsssdss.','.nnssdssghhgssdssaa.','.nnsssssshhssssaaaa.','.hh.ssddssssddssaa..','....ssss....ssss....','...kkkkk....kkkkk...'],
        chronist:[
        '.......gggggg.......','.....gg......gg.....','....g..mchccm..g....','...g..chahcccm..g...','..g..mhccgccccm..g..',
        '..g..mcghhhgcmc..g..','..g..mghkkkhgmm..g..','...g.mckahakcm..g...','....gmmkkgkkmm.g....','..a..chcmmmchcg..a..',
        '.ahh..ggchcgg...hhh.','..a..hcmgwgmch...a..','...ahhmcgagcmmha....','....mmcmgmgmcmm.....','.....mccghgcmm......',
        '....mhccmgmcchm.....','...mchmmgggmmhcm....','....gggmmhmmggg.....','.......mmamm........','.........c..........']
    };
    const glyphs={
        sunstrike:'M20 3V26 M13 6L18 24 M27 6L22 24 M20 18L23 25L30 28L23 30L20 37L17 30L10 28L17 25Z M7 20L3 28L8 34 M33 20L37 28L32 34',
        astral_censer:'M8 20L20 6L32 20L27 30L20 34L13 30ZM8 20H32M20 6V12M20 15L17 21L20 25L23 21Z',
        reef_trident:'M9 32L30 8M14 12L12 20L20 27L28 25M25 8L31 7L30 13M11 28L14 31',
        crescent_pair:'M19 5Q5 22 25 25Q6 33 6 17Q6 8 19 5ZM21 35Q36 18 16 15Q34 7 34 23Q34 32 21 35Z',
        briar_seed:'M7 33H33L29 28H11ZM12 28L10 13L15 9L20 13L25 9L30 13L28 28M12 17L20 21L28 17M20 21V27M9 14L5 10V5M31 14L35 10V5M20 12V4',
        blood_spear:'M5 35L26 14M9 27L14 32M17 23L18 15L22 18L25 11L36 4L30 16L23 19L27 22L18 23M13 27L18 33',
        magnetic_spear:'M5 35L27 13M23 13L35 5L27 17L23 13M15 19L15 13L27 5M21 25L27 25L35 13M9 26L14 31',
        daybreak_pike:'M6 34L25 15M18 16L24 22M23 17L25 10L36 4L30 15L23 17ZM10 27L13 30M21 20Q11 19 8 12',
        paradox_dial:'M20 4L34 13V27L20 36L6 27V13ZM20 9V20L27 24M8 20H12M28 20H32M20 29V33',
        hex_gatling:'M4 24H14V14H4ZM14 15H34M14 19H36M14 23H34M20 13V25M29 13V25M7 24L5 33H10L12 24M7 14V10H13V14',
        raven_kunai:'M35 5L28 21L19 12ZM22 18L12 28M12 28A4 4 0 1 1 11 29M6 12Q11 7 16 12Q11 17 6 12M11 11V13',
        cursed_arsenal:'M6 34L31 9L34 6L33 12L10 34M6 28L13 35M34 34L24 24M16 16L9 9M9 9L5 5L13 6ZM30 34L34 30',
        cash_cannon:'M4 12H30V28H4ZM8 16H26V24H8ZM17 17V23M14 20A3 3 0 1 0 20 20A3 3 0 1 0 14 20M10 32H36V16M33 6V10M31 8H35',
        cinder_mortar:'M6 25L15 34L30 19L21 10ZM19 8L33 22M7 33L10 30M26 7L29 4M33 14L36 11',
        storm_totem:'M8 33H32L26 28H14ZM20 5L9 17L20 28L31 17ZM22 10L16 18H23L19 24',
        ivory_fan:'M7 14L14 8L23 6L32 10L35 18L20 32ZM14 8L20 32L23 6M32 10L20 32L14 30',
        gravity_lens:'M8 20A12 12 0 1 0 32 20A12 12 0 1 0 8 20M4 28Q9 22 27 15L36 12M16 20A4 4 0 1 0 24 20A4 4 0 1 0 16 20'
    };
    function install(cache){
        for(const [id,grid] of Object.entries(grids)){
            const {color,accent}=E.CLASS_MAP[id];
            cache.sprites['class_'+id]=cache._fromGrid(grid,{
                a:accent,h:color,c:mix(color,.70),m:mix(color,.38),i:'#cca370',g:'#f7cb76',k:'#120f24',w:'#fffaee',s:'#242438',d:'#50526e',n:'#efc6a4',q:'#9a7fb8',j:'#c4bfae',o:'#a8584a'
            },4);
        }
        for(const [id,d] of Object.entries(glyphs)){
            const canvas=document.createElement('canvas');canvas.width=canvas.height=80;
            const ctx=canvas.getContext('2d'),color=E.WEAPON_MAP[id].color;
            ctx.scale(2,2);ctx.fillStyle='#111220';ctx.fillRect(0,0,40,40);
            ctx.strokeStyle=color+'66';ctx.strokeRect(2,2,36,36);
            ctx.lineCap='round';ctx.lineJoin='round';const art=new Path2D(d);
            ctx.lineWidth=4;ctx.strokeStyle=color+'40';ctx.stroke(art);
            ctx.lineWidth=1.65;ctx.strokeStyle=color;ctx.stroke(art);
            cache.sprites['icon_'+id]=canvas;
        }
    }
    function mix(hex,n){
        return '#'+hex.slice(1).match(/../g).map((v,i)=>Math.round(parseInt(v,16)*n+[4,2,22][i]).toString(16).padStart(2,'0')).join('');
    }
    E.HeroArt={install};
})(window.Eclipse);

