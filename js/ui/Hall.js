/* The collection is separate from the last 20 results. Only completed heroes
   can add their items to the level-up pool. No currencies or repeat clears. */
(function(E){
    'use strict';
    const el=id=>document.getElementById(id);
    const time=v=>Math.floor(v/60).toString().padStart(2,'0')+':'+Math.floor(v%60).toString().padStart(2,'0');
    const shapes=[
        'M9 9L31 31M18 7L34 6L33 22M9 31L34 6M10 13L8 21L15 28L25 31',
        'M8 31L30 9L35 5L33 14L12 33M7 22L18 33M6 34L11 29',
        'M20 4L34 28H6ZM20 36L34 12H6ZM17 20L20 17L23 20L20 23Z',
        'M20 5L34 10L32 24L20 35L8 24L6 10ZM20 11V29M12 17H28',
        'M29 5L11 23L21 21L12 35L31 16L21 17Z',
        'M9 28Q-1 7 24 5L17 12Q5 17 9 28ZM30 12Q42 31 15 35L22 29Q35 21 30 12ZM16 20L20 15L24 20L20 25Z',
        'M11 33H29M14 28H26M20 27V15M7 11L12 21L20 16L28 21L33 11L20 6Z',
        'M26 6L34 14L28 20L20 12ZM23 16L9 30L12 33L27 19M8 9L15 11M29 26L31 33',
        'M6 14L16 6L27 16L18 25ZM22 21L34 33M5 31L10 26M13 31L12 36',
        'M6 21A14 14 0 1 0 34 21A14 14 0 1 0 6 21M12 21L20 13L28 21L20 29Z',
        'M7 34L26 14M15 21L23 27M19 15L34 5L29 21L26 14Z',
        'M5 28L33 6L15 25L35 12L13 34L21 21Z'
    ];
    function icon(cache,key){
        const id=key.slice(5),d=E.WEAPON_MAP[id]||E.BUFF_MAP[id];
        if(!d?.legacy)return;
        const w=!!E.WEAPON_MAP[id];
        const image=document.createElement('canvas');image.width=image.height=84;
        const c=image.getContext('2d');c.scale(2.1,2.1);
        const glow=c.createRadialGradient(20,22,1,20,20,28);
        glow.addColorStop(0,d.color+'4b');glow.addColorStop(1,'#090c19');
        c.fillStyle='#0b0d19';c.fillRect(0,0,40,40);c.fillStyle=glow;c.fillRect(0,0,40,40);
        c.strokeStyle=d.color+'77';c.lineWidth=1;
        if(w)c.strokeRect(1,1,38,38);
        else{
            c.beginPath();c.arc(20,20,18,0,Math.PI*2);c.stroke();
            if(d.form>=12){c.strokeStyle='#fce09c';c.translate(20,20);c.rotate(.785);c.strokeRect(-11,-11,22,22);c.rotate(-.785);c.translate(-20,-20);}
            c.translate(6,6);c.scale(.7,.7);
        }
        c.strokeStyle=d.color;c.lineCap='round';c.lineJoin='round';
        const symbol=new Path2D(shapes[d.form%12]);
        c.lineWidth=w?2:2.6;c.stroke(symbol);
        c.strokeStyle='#fffbe4';c.lineWidth=.61;c.stroke(symbol);
        cache.sprites[key]=image;
    }
    function open(ui,heroId,tab='weapons',keep=false){
        if(!keep){
            ui._hideAllScreens();ui.engine.state='HALL';ui.engine.player=null;
            el('screen-hall').classList.remove('hidden');
        }
        const save=ui.save,hall=save.data.hall;
        const selected=E.CLASS_MAP[heroId]||E.CLASSES.find(c=>hall[c.id])||E.CLASS_MAP[ui.selectedClassId]||E.CLASSES[0];
        const id=selected.id,h=hall[id],set=E.Legacies[id],group=set[tab],roster=el('hall-roster'),detail=el('hall-detail');
        const prior=keep?el('hall-stack')?.scrollTop||0:0;
        roster.innerHTML='';
        const order=[...E.CLASSES].sort((a,b)=>Number(!!hall[b.id])-Number(!!hall[a.id]));
        const count=order.filter(c=>hall[c.id]).length;
        const head=document.createElement('div');head.className='collection-caption';
        head.textContent='ĐÃ HOÀN THÀNH   '+count+' / '+E.CLASSES.length;roster.appendChild(head);
        let lockedHeader=false;
        for(const c of order){
            const row=hall[c.id];
            if(!row&&!lockedHeader){
                const hint=document.createElement('div');hint.className='collection-caption';hint.textContent='CHƯA ĐẠT 15 PHÚT';
                roster.appendChild(hint);lockedHeader=true;
            }
            const node=document.createElement('button');
            node.type='button';node.className='hall-hero';node.style.setProperty('--tone',c.color);
            node.setAttribute('aria-pressed',String(id===c.id));node.dataset.hero=c.id;
            node.innerHTML='<img alt="" src="'+ui.sprites.getDataUrl('class_'+c.id)+'"><span>'+c.name+
                '<small>'+(row?time(row.best)+'  ·  '+row.unlocked.length+'/36 đã mở':'Kỷ lục  '+time(save.data.classRecords[c.id]?.bestTime||0))+'</small></span>';
            node.onclick=()=>open(ui,c.id,'weapons',true);
            roster.appendChild(node);
        }
        detail.style.setProperty('--tone',selected.color);
        const owned=group.filter(d=>h?.unlocked?.includes(d.id)).length;
        const playerSrc=ui.sprites.getDataUrl('class_'+id);
        const pinned=h?.pin&&(E.WEAPON_MAP[h.pin]||E.BUFF_MAP[h.pin]);
        const status=h?'Kỷ lục '+time(h.best)+(h.level?'   ·   Cấp '+h.level:'')+'   ·   '+h.bosses+' boss   ·   '+h.clears+' lần hoàn thành':
            'Xem trước   ·   Kỷ lục '+time(save.data.classRecords[id]?.bestTime||0)+' / 15:00';
        detail.innerHTML='<div class="hall-lead"><img src="'+playerSrc+'" alt=""><div><h3>'+selected.title+'</h3><span>'+status+'</span></div>'+
            '<button class="btn-fantasy btn-primary" id="hall-play">Chơi class này</button></div>'+
            '<p class="hall-how">'+(h?'Mở miễn phí để thêm vào lượt nâng cấp của riêng class này. Ghim một món để gặp ở lần lên cấp đầu.':
            'Sống sót đủ 15 phút rồi tử trận để mở bộ sưu tập. Lượt dùng Debug không tính.')+'</p>'+
            '<div class="hall-tabs"><button id="hall-weapons" aria-pressed="'+(tab==='weapons')+'">Vũ khí · 12</button>'+
            '<button id="hall-buffs" aria-pressed="'+(tab==='buffs')+'">Nội tại · 24</button>'+
            '<span>'+owned+' / '+group.length+' đã mở</span></div>'+
            '<div class="hall-focus">'+(pinned?'✦ Đang ghim · '+pinned.name:tab==='weapons'?set.signature:'Mỗi nội tại có 12 cấp. Tối đa 12 nội tại mỗi trận.')+'</div>'+
            '<div id="hall-stack"></div><div id="hall-message" role="status"></div>';
        el('hall-play').onclick=()=>{
            ui.selectedClassId=id;
            ui.engine.beginNewRunWithMapRoll(id,false);
        };
        el('hall-weapons').onclick=()=>open(ui,id,'weapons',true);
        el('hall-buffs').onclick=()=>open(ui,id,'buffs',true);
        const stack=el('hall-stack');
        stack.innerHTML='';
        for(const d of group){
            const unlocked=h?.unlocked.includes(d.id),pin=h?.pin===d.id;
            const entry=document.createElement('article');entry.className='heir-item'+(pin?' pinned':unlocked?' owned':'');
            const desc=d.desc||d.descPerLv;
            const main=document.createElement('div');main.className='heir-copy';
            main.innerHTML='<img src="'+ui.sprites.getDataUrl('icon_'+d.icon)+'" alt=""><div><h4>'+d.name+'</h4><p>'+desc+'</p></div>';
            entry.appendChild(main);
            if(d.milestones){
                const extra=document.createElement('details');
                extra.innerHTML='<summary>'+d.baseDamage+' sát thương   ·   '+d.cooldown+' giây   ·   Tiến hóa</summary>'+
                    '<div>'+[4,8,12].map(k=>d.milestones[k]).join('<br>')+'</div>';
                entry.appendChild(extra);
            }
            const action=document.createElement('button');action.className='heir-action';
            action.textContent=!h?'Cần hoàn thành 15 phút':pin?'✦ Đã ghim · Bỏ ghim':unlocked?'Đã mở · Ghim':'Mở khóa';
            action.disabled=!h;action.dataset.item=d.id;
            action.setAttribute('aria-label',d.name+' · '+action.textContent);
            action.onclick=()=>{
                if(!h)return;
                if(unlocked)save.pin(id,d.id);else save.unlock(id,d.id);
                open(ui,id,tab,true);
                el('hall-message').textContent=save.storageWarning?'Không ghi được bộ nhớ trình duyệt. Tiến độ tạm thời chỉ có ở cửa sổ này.':
                    (unlocked?(pin?'Đã bỏ ghim ':'Đã ghim '):'Đã mở khóa ')+d.name;
            };
            entry.appendChild(action);stack.appendChild(entry);
        }
        stack.scrollTop=keep&&ui._lastHallId===id&&ui._lastHallTab===tab?prior:0;
        ui._lastHallId=id;ui._lastHallTab=tab;
    }
    E.Hall={open,icon};
})(window.Eclipse);
