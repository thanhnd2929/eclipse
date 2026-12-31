/* Persistent class mechanics. Combat time is the sole clock, including chained
 * attacks and all summons. No real-time callbacks survive a pause or a new run. */
(function(E) {
    'use strict';
    const tau=Math.PI*2;
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const copy=x=>JSON.parse(JSON.stringify(x));
    class ClassMechanics {
        constructor(player,s) {
            this.id=player.classId;
            this.charges=0;
            this.totems=[];
            this.garden=0;
            this.seedIndex=0;
            this.pins=[];
            this.clocks=[];
            this.novas=[];
            this.chains=[];
            this.effects=[];
            // Null Hunter
            this.frenzy=null;this.rush=null;
            // Hòn Heno: tiền trong két (tỷ) và số loạt đã bắn
            this.cash=0;this.volleys=0;
            // Raven Shinobi
            this.gaze=0;this.flames=[];this.spirit=null;
            // Hex Gunner
            this.heat=0;this.overdrive=0;this.idle=0;this.shots=0;this.aim=0;
            this.barrage=null;this.barrel=0;this.flash=0;
            this.afterDash=false;
            this.defenseTimer=0;
            if(s && s.id===this.id){
                for(const k of ClassMechanics.persisted)if(s[k]!==undefined)this[k]=copy(s[k]);
            }
        }

        static get persisted(){return ['afterDash','charges','totems','garden','seedIndex','pins','clocks','novas','chains','defenseTimer','heat','overdrive','idle','shots','aim','barrage','gaze','flames','spirit','frenzy','rush','cash','volleys'];}
        exportState(){
            const state={id:this.id};
            for(const k of ClassMechanics.persisted)state[k]=copy(this[k]);
            return state;
        }
        effect(style,life,x,y,fields={}){
            this.effects.push({style,x,y,life,maxLife:life,...fields});
            if(this.effects.length>64)this.effects.shift();
        }
        meter(g){
            const n=this.id==='razor_dancer'?this.countMarks(g):this.charges;
            switch(this.id){
                case 'starcaller': return [n,3,`TÀN TINH  ${n}/3 · SAO SỤP ĐỔ`];
                case 'tide_warden':
                    if(this.defenseTimer>0)return [this.defenseTimer,.72,'PHẢN SÓNG · CHẶN ĐẠN'];
                    return [n,3,n>=3?'TRIỀU ĐẦY · SPACE PHẢN SÓNG':`THỦY TRIỀU  ${n}/3`];
                case 'razor_dancer':{
                    const cut=this.chains[this.chains.length-1];
                    if(cut)return [cut.total-cut.left,cut.total,'LIÊN SÁT · '+(cut.total-cut.left)+'/'+cut.total];
                    return [n,5,n>=5?'TRĂNG TRÒN · SPACE LIÊN SÁT':`NGUYỆT ẤN  ${n}/5 · SPACE CHÉM`];
                }
                case 'thorn_seer':{
                    const other=g.weaponSystem.zones.filter(z=>z.totem).length;
                    const count=this.totems.length+other;
                    const cap=this.totemLimit(g)+other;
                    return this.garden>0?[this.garden,6,`CỔ THỤ · ${count} TRỤ · ${this.garden.toFixed(1)}s`]:
                        [count,cap,`TOTEM  ${count}/${cap} · SPACE DỜI TRỤ`];
                }
                case 'sun_lancer':return [this.pins.length,5,`GIÁO GHIM  ${this.pins.length}/5 · SPACE THU`];
                case 'chronist':{
                    const t=this.clocks[this.clocks.length-1];
                    return t?[t.count,8,`GIỮ ${t.count}/8 ĐẠN · ${t.life.toFixed(1)}s`]:
                        [g.player.rhythmHits,8,`NGHỊCH NHỊP  ${g.player.rhythmHits}/8 · SPACE`];
                }
                case 'null_hunter':
                    if(this.frenzy)return [this.frenzy.left,4.5,`BỘC PHÁT · ${this.frenzy.left.toFixed(1)}s`];
                    return [n,6,n>=6?'SÁT KHÍ ĐẦY · SPACE':`SÁT KHÍ  ${n}/6`];
                case 'hon_heno':return [this.cash,100,this.cash>=100?'KÉT ĐẦY · SPACE RẢI TIỀN':`KÉT TIỀN  ${Math.floor(this.cash)}/100 TỶ`];
                case 'raven_shinobi':
                    if(this.spirit)return [this.spirit.left,5,`HỘ THẦN · ${this.spirit.left.toFixed(1)}s`];
                    return [n*5+this.gaze,15,`CÂU NGỌC  ${n}/3`];
                case 'hex_gunner':{
                    if(this.barrage)return [this.barrage.left,4,`BÃO ĐẠN · ${this.barrage.left.toFixed(1)}s`];
                    if(this.overdrive>0)return [this.overdrive,this.overdriveTime(g),`NÒNG ĐỎ · ${this.overdrive.toFixed(1)}s`];
                    return [this.heat,100,`NHIỆT  ${Math.floor(this.heat)}/100`];
                }
                default:return [0,1,''];
            }
        }

        // ---- Hòn Heno: đánh bằng tiền ----
        earn(amount){if(this.id==='hon_heno')this.cash=Math.min(100,this.cash+amount);}
        cashBoost(){return this.id==='hon_heno'?1+.6*this.cash/100:1;}
        /** Một thỏi vàng rơi xuống (x,y); hit(e) gây sát thương cho từng địch trong vùng */
        goldBar(g,x,y,r,delay,hit){
            g.weaponSystem.cast({x,y,sky:'gold',color:'#ffcf3f',radius:r},delay,()=>{
                g.particles.impact(x,y,r,'star','#ffcf3f');
                g.particles.spawnBurst(x,y,'#7dffa0',8,60,190,3,5,.25,.5,'shard');
                g.audio.playExplosion();
                for(const e of g.grid.queryRadius(x,y,r,[]))if(!e.dead)hit(e);
            });
        }
        scatterCash(g){
            const p=g.player,n=this.cash/100,w=g.weaponSystem,def=E.WEAPON_MAP.cash_cannon;
            const dmg=this.base(g,'cash_cannon'),r=(115+125*n)*p.stats.areaOfEffect,full=n>=1;
            this.cash=0;
            if(full)p.dashCooldownTimer*=.5;
            p.addShield(p.stats.maxHp*(.06+.14*n));
            this.effect('cash',.75,p.x,p.y,{r,n});
            g.particles.spawnShockwave(p.x,p.y,r,'#ffcf3f',.35,full?8:4);
            g.audio.playAttack('spear');
            for(const e of g.grid.queryRadius(p.x,p.y,r,[])){
                g.dealPlayerHit(e,{weaponId:'cash_cannon',weaponDamage:dmg*(1.2+3.2*n),skillMultiplier:1,damageType:'physical',hitFromX:p.x,hitFromY:p.y});
                if(!e.isBoss)e.stumbleTimer=Math.max(e.stumbleTimer||0,.4+.8*n);
            }
            const coins=6+Math.round(10*n);
            for(let i=0;i<coins;i++){
                const shot=w._spawnProjectile(p.x,p.y,i*tau/coins,520,def,dmg*.7,null,p.stats,p);
                shot.shape='coin';shot.radius=9;shot.pierce+=3;shot.maxPierce=shot.pierce;
            }
        }

        // ---- Null Hunter: sát thủ thể chất ----
        nullDash(g){
            const p=g.player;
            this.rush={x:p.x,y:p.y,n:this.charges};
            this.afterDash=true;
            if(this.charges>=6)p.dashCooldownTimer*=.4;
            this.charges=0;
        }
        nullRushEnd(g){
            const p=g.player,q=this.rush;
            this.rush=null;
            if(!q)return;
            const width=58*p.stats.areaOfEffect,len=dist(p,q),angle=Math.atan2(p.y-q.y,p.x-q.x);
            const dmg=this.base(g,'cursed_arsenal')*(1.6+.35*q.n);
            this.effect('rush',.34,q.x,q.y,{angle,r:len+46,n:q.n});
            g.audio.playAttack('spear');
            for(const e of g.grid.queryRadius((p.x+q.x)/2,(p.y+q.y)/2,len/2+width,[])){
                if(g.weaponSystem._pointToSegmentDist(e.x,e.y,q.x,q.y,p.x,p.y)>width+e.radius)continue;
                const execute=q.n>=6&&!e.isBoss&&!e.isElite&&e.hp<e.maxHp*.3;
                g.dealPlayerHit(e,{weaponId:'cursed_arsenal',weaponDamage:dmg*(execute?3:1),skillMultiplier:1,damageType:'physical',
                    hitFromX:q.x,hitFromY:q.y});
            }
        }
        stepNull(dt,g){
            const p=g.player,f=this.frenzy;
            p.slowTimer=0;p.slowFactor=0;
            if(!f)return;
            f.left-=dt;f.tick-=dt;
            const strike=(e,r,mult)=>{
                for(const o of g.grid.queryRadius(e.x,e.y,r,[]))
                    g.dealPlayerHit(o,{weaponId:'ultimate',weaponDamage:f.damage*mult,skillMultiplier:1.25,damageType:'physical'});
            };
            const near=()=>g.grid.queryRadius(p.x,p.y,430,[]).filter(e=>!e.dead&&!e.untargetable);
            if(f.left<=0){
                this.frenzy=null;
                const t=near().sort((a,b)=>b.hp-a.hp)[0];
                if(!t)return;
                const angle=Math.atan2(t.y-p.y,t.x-p.x);
                this.effect('chainspear',.5,p.x,p.y,{angle,r:dist(p,t)+20});
                g.particles.impact(t.x,t.y,150*f.scale,'star','#7dffb0');
                g.audio.playExplosion();
                strike(t,150*f.scale,3.6);
                return;
            }
            if(f.tick>0)return;
            f.tick+=.15;if(f.tick<0)f.tick=.15;
            const list=near();
            if(!list.length)return;
            const e=list[Math.floor(Math.random()*list.length)];
            f.flip*=-1;
            this.effect('assassin',.28,e.x,e.y,{angle:Math.atan2(e.y-p.y,e.x-p.x),flip:f.flip,r:72*f.scale});
            g.audio.playAttack('shadow');
            strike(e,72*f.scale,1);
        }

        // ---- Raven Shinobi: lửa đen, quạ và hộ thần ----
        flameTime(g){return (g.weaponSystem.getLevel('raven_kunai')||1)>=12?10:7;}
        /** Châm lửa đen lên những mục tiêu nhiều máu nhất chưa cháy; trả về số mục tiêu */
        amaterasu(g,count,damage,weaponId,range=480){
            const p=g.player,burning=new Set(this.flames.map(f=>f.id));
            const list=g.grid.queryRadius(p.x,p.y,range,[])
                .filter(e=>!e.dead&&!e.untargetable&&!burning.has(e.id))
                .sort((a,b)=>b.hp-a.hp).slice(0,count);
            for(const e of list){
                this.ignite(e,damage,weaponId,this.flameTime(g));
                this.effect('eye',.6,e.x,e.y-e.radius-16,{r:30});
            }
            if(list.length)g.audio.playAttack('fire');
            return list.length;
        }
        ignite(e,damage,weaponId,life){
            // Lưu id thay vì tham chiếu để lượt lưu không kéo theo cả con quái
            this.flames.push({id:e.id,x:e.x,y:e.y,life,maxLife:life,tick:0,damage,weaponId});
            if(this.flames.length>16)this.flames.shift();
        }
        ravenDash(g){
            const p=g.player,w=g.weaponSystem,def=E.WEAPON_MAP.raven_kunai,dmg=this.base(g,'raven_kunai');
            for(const e of g.grid.queryRadius(p.x,p.y,130*p.stats.areaOfEffect,[]))
                if(!e.isBoss)e.stumbleTimer=Math.max(e.stumbleTimer||0,1);
            for(let i=0;i<6;i++){
                const crow=w._spawnProjectile(p.x,p.y,i*tau/6,330,def,dmg*1.1,null,p.stats,p);
                crow.shape='crow';crow.radius=9;crow.homing=true;crow.turnRate=8;
                crow.pierce=crow.maxPierce=1;crow.life=crow.maxLife=1.9;
            }
            this.effect('feathers',.6,p.x,p.y);
            g.audio.playAttack('shadow');
        }
        stepRaven(dt,g){
            const p=g.player;
            if(this.charges>=3&&this.amaterasu(g,1,this.base(g,'raven_kunai')*.6,'raven_kunai'))this.charges=0;
            const r=62*p.stats.areaOfEffect,spread=(g.weaponSystem.getLevel('raven_kunai')||1)>=12?2:1;
            for(let i=this.flames.length-1;i>=0;i--){
                const f=this.flames[i];
                f.life-=dt;f.tick-=dt;
                if(f.life<=0){this.flames.splice(i,1);continue;}
                const host=f.id!=null&&g.enemies.find(e=>e.id===f.id&&!e.dead);
                if(host){f.x=host.x;f.y=host.y;}
                else{
                    // Vật chủ đã chết: nhảy sang quái gần nhất chưa cháy, không có thì cháy tại chỗ
                    f.id=null;
                    const burning=new Set(this.flames.map(o=>o.id));
                    const next=g.grid.queryRadius(f.x,f.y,230,[]).filter(e=>!e.dead&&!e.untargetable&&!burning.has(e.id))
                        .sort((a,b)=>dist(a,f)-dist(b,f)).slice(0,spread);
                    if(next[0])f.id=next[0].id;
                    if(next[1]&&f.life>1&&this.flames.length<16)
                        this.flames.push({...f,id:next[1].id,x:next[1].x,y:next[1].y});
                }
                if(f.tick>0)continue;
                f.tick+=.3;if(f.tick<0)f.tick=.3;
                for(const e of g.grid.queryRadius(f.x,f.y,r,[]))
                    g.dealPlayerHit(e,{weaponId:f.weaponId,weaponDamage:f.damage*(e.id===f.id?1:.55),skillMultiplier:1,damageType:'fire'});
            }
            const s=this.spirit;
            if(!s)return;
            s.left-=dt;s.tick-=dt;s.swing=Math.max(0,s.swing-dt);
            g.enemyProjectiles=g.enemyProjectiles.filter(ep=>dist(ep,p)>95);
            if(s.tick<=0){
                const t=g.grid.findNearest(p.x,p.y,s.r+80);
                if(t){
                    s.tick=.62;s.swing=.3;s.angle=Math.atan2(t.y-p.y,t.x-p.x);
                    g.particles.spawnSlash(p.x,p.y,s.r*.85,s.angle,Math.PI*1.2,'#ff3b4e',.32,20);
                    g.audio.playAttack('spear');
                    for(const e of g.grid.queryRadius(p.x,p.y,s.r,[])){
                        const a=Math.atan2(e.y-p.y,e.x-p.x)-s.angle;
                        if(Math.cos(a)<-.31)continue;
                        g.dealPlayerHit(e,{weaponId:'ultimate',weaponDamage:s.damage,skillMultiplier:1.25,damageType:'fire'});
                    }
                }else s.tick=.1;
            }
            if(s.left<=0)this.spirit=null;
        }

        // ---- Hex Gunner: súng sáu nòng ----
        overdriveTime(g){return (g.weaponSystem.getLevel('hex_gatling')||1)>=12?5:3.5;}
        spinRate(){return 1+.8*(this.overdrive>0?1:this.heat/100);}
        gunShot(angle){
            this.aim=angle;this.shots++;this.idle=0;this.flash=.05;
            if(this.overdrive<=0)this.heat=Math.min(100,this.heat+3);
        }
        gunDash(g){
            const p=g.player,w=g.weaponSystem,def=E.WEAPON_MAP.hex_gatling;
            const dmg=this.base(g,'hex_gatling'),x=p.x,y=p.y,r=105*p.stats.areaOfEffect;
            w.cast({x,y,radius:r,color:'#ffb45c',render:E.ClassArt.grenade},.55,()=>{
                g.audio.playExplosion();g.particles.impact(x,y,r,'fire','#ffb45c');
                for(const e of g.grid.queryRadius(x,y,r,[]))
                    g.dealPlayerHit(e,{weaponId:'hex_gatling',weaponDamage:dmg*3.2,skillMultiplier:1,damageType:'fire'});
            });
            const t=g.grid.findNearest(x,y,440);
            if(t)this.aim=Math.atan2(t.y-y,t.x-x);
            for(let i=0;i<8;i++){
                const shot=w._spawnProjectile(x,y,this.aim+(i-3.5)*.1,760,def,dmg*1.3,null,p.stats,p);
                shot.shape='bullet';shot.radius=6;shot.pierce+=2;shot.maxPierce=shot.pierce;shot.splashed=true;
            }
            this.flash=.09;
            if(this.overdrive<=0)this.heat=Math.min(100,this.heat+20);
            g.audio.playSpearHit();
        }
        stepGun(dt,g){
            const p=g.player;
            this.flash=Math.max(0,this.flash-dt);
            this.idle+=dt;
            this.barrel+=dt*(this.barrage?34:this.idle<.5?12+this.heat*.2:3);
            if(this.overdrive>0){
                this.overdrive=Math.max(0,this.overdrive-dt);
                if(!this.overdrive)this.heat=0;
            }else if(this.heat>=100){
                this.overdrive=this.overdriveTime(g);
                g.particles.spawnShockwave(p.x,p.y,70,'#ff7a3c',.3,4);
            }else if(this.idle>.8)this.heat=Math.max(0,this.heat-22*dt);
            const b=this.barrage;
            if(!b)return;
            b.left-=dt;b.tick-=dt;
            while(b.tick<=0){
                b.tick+=.08;b.angle+=.115;
                for(let i=0;i<6;i++){
                    const a=b.angle+i*tau/6;
                    const shot=g.weaponSystem._spawnProjectile(p.x+Math.cos(a)*22,p.y+Math.sin(a)*22,a,700,
                        {id:'ultimate',damageType:'physical',color:'#ffc46b',range:470},b.damage,null,p.stats,p);
                    shot.shape='bullet';shot.radius=7;shot.pierce+=3;shot.maxPierce=shot.pierce;shot.splashed=true;
                }
                this.aim=b.angle;this.flash=.05;
                g.audio.playAttack('gun');
            }
            if(b.left<=0)this.barrage=null;
        }

        dash(g){
            const p=g.player;
            if(this.id==='hex_gunner'){this.gunDash(g);return;}
            if(this.id==='raven_shinobi'){this.ravenDash(g);return;}
            if(this.id==='hon_heno'){this.scatterCash(g);return;}
            if(this.id==='null_hunter'){this.nullDash(g);return;}
            if(this.id==='razor_dancer'){
                const n=this.countMarks(g);
                if(n){
                    this.strikeChain(g,1+n,0);
                    if(n===5) p.dashCooldownTimer=Math.max(.35,p.dashCooldownTimer-1);
                }
                this.effect('dash',.36,p.x,p.y,{angle:Math.atan2(p.dashDirY,p.dashDirX)});
            }else if(this.id==='tide_warden'){
                p.addShield(p.stats.maxHp*.08);
                this.effect('ripple',.42,p.x,p.y);
                if(this.charges>=3){
                    this.charges=0;this.afterDash=true;
                    this.defenseTimer=.72;
                }
            }else if(this.id==='thorn_seer'){
                this.afterDash=true;
            }else if(this.id==='sun_lancer'){
                this.afterDash=true;
            }else if(this.id==='chronist'){
                this.clocks.push({x:p.x,y:p.y,r:146,life:2.2,count:0});
                g.particles.spawnShockwave(p.x,p.y,145,'#bd9eff',.28,3);
                for(const e of g.grid.queryRadius(p.x,p.y,146,[])){
                    g.statusSystem.applyStatus(e,'freeze',{buildup:85,freezeDuration:.9});
                }
            }
        }
        moveEnd(g){
            const p=g.player;
            if(this.id==='null_hunter'){this.nullRushEnd(g);return;}
            if(this.id==='thorn_seer' && this.totems.length){
                const old=this.totems.filter(t=>!t.elder).sort((a,b)=>b.age-a.age)[0];
                if(!old)return;
                this.plant(g,old,p.x-p.dashDirX*46,p.y-p.dashDirY*46);
                for(const tower of this.totems)tower.timer=Math.min(tower.timer,.14);
            }else if(this.id==='sun_lancer') this.recall(g);
            else if(this.id==='tide_warden'){
                const r=218*p.stats.areaOfEffect;
                const dmg=this.base(g,'reef_trident');
                this.effect('surge',.58,p.x,p.y,{r});
                g.particles.impact(p.x,p.y,r,'ice','#68f4e3');
                for(const e of g.grid.queryRadius(p.x,p.y,r,[])){
                    const a=Math.atan2(e.y-p.y,e.x-p.x);
                    if(!e.isBoss){e.x+=Math.cos(a)*48;e.y+=Math.sin(a)*48;}
                    g.dealPlayerHit(e,{weaponId:'reef_trident',weaponDamage:dmg*1.55,skillMultiplier:1,damageType:'cold',
                        status:{type:'freeze',buildup:130,freezeDuration:1.65}});
                }
            }
        }
        base(g,id){
            return g.weaponSystem.getWeaponDamage(E.WEAPON_MAP[id],g.weaponSystem.getLevel(id)||1);
        }

        // Each mark belongs to a living target. Multiple knives refresh one mark.
        mark(g,e,elemental=false){
            if(this.id!=='razor_dancer'||!e||e.dead||e.untargetable)return;
            const lv=g.buffSystem?.getLevel('elemental_brand')||0;
            if(elemental && !lv)return;
            e.lunarUntil=(g.survivalTime||0)+6+(lv*.25);
            e.lunarElement=elemental;
        }
        countMarks(g){
            const at=this.chains[0]?.home||g.player, t=g.survivalTime||0;
            let count=0;
            for(const e of g.enemies){
                if(e.lunarUntil>t&&!e.dead&&!e._dying&&!e.untargetable && (e.x-at.x)**2+(e.y-at.y)**2<=460**2 && ++count===5)break;
            }
            return this.charges=count;
        }
        strikeChain(g,count,ultimateDmg){
            if(this.chains.length)return;
            const p=g.player, home={x:p.x,y:p.y};
            const advance=ultimateDmg?0:Math.min(165,p.stats?.dashDistance||100);
            const finish={x:p.x+(p.dashDirX||0)*advance,y:p.y+(p.dashDirY||0)*advance};
            this.chains.push({home,finish,x:p.x,y:p.y,left:count,total:count,timer:0,
                damage:ultimateDmg || this.base(g,'crescent_pair')*2.18,ult:!!ultimateDmg,used:[]});
            p.dashTimer=0;p.invulnTimer=Math.max(p.invulnTimer||0,.18);
            this.charges=0;
        }
        stepChain(g,q){
            const p=g.player,home=q.home||p, index=q.total-q.left;
            let target=null,best=Infinity;
            for(const e of g.grid.queryRadius(home.x,home.y,460,[])){
                if(e.dead||e.untargetable)continue;
                const score=(e.lunarUntil>g.survivalTime?0:1e7)+(q.used.includes(e.id)?2e6:0)
                    +(q.x-e.x)**2+(q.y-e.y)**2;
                if(score<best){best=score;target=e;}
            }
            if(!target){q.left=0;return;}
            q.used.push(target.id);q.left--;
            const a=dist(q,target)<22?index*2.4:Math.atan2(target.y-q.y,target.x-q.x);
            const x=target.x,y=target.y;
            const last=!q.left,r=last?88:47;
            this.effect('cut',last?.46:.32,x,y,{x0:q.x,y0:q.y,angle:a,flip:index%2?1:-1,last,ult:q.ult});
            q.x=p.x=x+Math.cos(a)*28;q.y=p.y=y+Math.sin(a)*28;
            p.invulnTimer=.2;
            if(index%2===0)g.audio.playAttack('shadow');
            if(last)g.particles.spawnShockwave(x,y,r,'#ff8fcf',.32,3);
            const near=g.grid.queryRadius(x,y,r,[]);
            if(!near.includes(target))near.push(target);
            for(const e of near){
                if(e.dead||e.untargetable)continue;
                // Don't erase marks on adjacent enemies before their turn.
                const primary=e===target, branded=e.lunarUntil>g.survivalTime;
                if(!primary&&branded)continue;
                if(branded)e.lunarUntil=0;
                g.dealPlayerHit(e,{weaponId:q.ult?'ultimate':'crescent_pair',forceCrit:branded?true:undefined,
                    weaponDamage:q.damage*(last?1.4:1)*(primary?1:.38)*(branded?1.3+.04*g.buffSystem.getLevel('elemental_brand'):1),
                    skillMultiplier:1.18,damageType:'physical',hitFromX:q.x,hitFromY:q.y});
            }
            q.timer+=q.ult?.1:.123;
        }
        finishChain(g,q){
            const p=g.player,to=q.finish||q.home||p;
            p.x=to.x;p.y=to.y;p.invulnTimer=.28;
            this.effect('dash',.29,p.x,p.y,{angle:Math.atan2(p.y-q.y,p.x-q.x)});
            g.particles.spawnBurst(p.x,p.y,'#ff9ac9',9,35,122,2,4,.12,.3,'shard');
        }

        // Each meteor earns one charge at most, not one per target.
        meteor(g,z,r){
            if(this.id!=='starcaller' || ++this.charges<3)return;
            this.charges=0;
            this.novas.push({x:z.x,y:z.y,r:Math.min(270,r*1.55),life:.67,dmg:this.base(g,'astral_censer')*1.42});
        }
        stepNova(g,n,dt){
            const targets=g.grid.queryRadius(n.x,n.y,n.r,[]);
            n.life-=dt;
            for(const e of targets){
                const d=dist(e,n);
                if(!e.isBoss && d>8){
                    const f=Math.min(.6,dt*226/d);
                    e.x+=(n.x-e.x)*f;e.y+=(n.y-e.y)*f;
                }
                if(n.life<=0)g.dealPlayerHit(e,{weaponId:'astral_censer',damageType:'fire',
                    weaponDamage:n.dmg,skillMultiplier:1.32,status:{type:'ignite',dps:n.dmg*.2,duration:3}});
            }
            if(n.life<=0){
                g.particles.impact(n.x,n.y,n.r,'star','#ffd477');
                g.particles.spawnShockwave(n.x,n.y,n.r,'#ffad53',.39,5);
                g.audio.playExplosion();
            }
        }

        // An anchored totem has its own lifetime, target, reload and attack animation.
        basicTotems(g,lv){
            return 2+Math.min(4,Math.floor(Math.max(lv,g.expSystem?.level||1)/3));
        }
        totemLimit(g){
            const lv=g.weaponSystem.getLevel('briar_seed');
            return this.basicTotems(g,lv)+g.supportSystem.computeWeaponSupportProfile('briar_seed').summonAdd+(this.garden>0?1:0);
        }
        plant(g,t,x,y){
            const p=g.player,prof=g.supportSystem.computeWeaponSupportProfile('briar_seed');
            if(t.age>0)g.particles.spawnBurst(t.x,t.y,'#95da68',6,26,105,2,4,.12,.32,'shard');
            const i=this.seedIndex++;
            // Pick the widest gap so six to nine towers remain legible as the hero moves.
            let a=.4+i*2.4,space=-1;
            if(x==null && !t.elder){
                for(let k=0;k<18;k++){
                    let angle=k*tau/18+.28,nearest=Infinity;
                    const cx=p.x+Math.cos(angle)*145,cy=p.y+Math.sin(angle)*121;
                    for(const other of this.totems)if(t!==other){
                        nearest=Math.min(nearest,(cx-other.x)**2+(cy-other.y)**2);
                    }
                    if(nearest>space){a=angle;space=nearest;}
                }
            }
            t.x=x??(p.x+Math.cos(a)*145);t.y=y??(p.y+Math.sin(a)*121);
            t.age=0;t.flash=0;t.aim=a;t.timer=.19+.08*(i%3);t.idle=0;
            t.life=(t.elder?6:11*p.stats.duration*prof.durationMult);
            t.total=t.life;
            g.particles.spawnShockwave(t.x,t.y,t.elder?65:37,'#a6e469',.28,3);
        }
        grow(g,lv,prof){
            const n=this.basicTotems(g,lv)+prof.summonAdd;
            let count=0;for(const t of this.totems)if(!t.elder)count++;
            while(count>n){
                const i=this.totems.findIndex(t=>!t.elder);
                this.totems.splice(i,1);count--;
            }
            while(count<n){
                const t={elder:false};
                this.plant(g,t);this.totems.push(t);count++;
            }
        }
        summonAncient(g,dmg){
            const w=g.weaponSystem,lv=w.getLevel('briar_seed');
            this.garden=6;
            this.grow(g,lv,g.supportSystem.computeWeaponSupportProfile('briar_seed'));
            this.totems=this.totems.filter(t=>!t.elder);
            const t={elder:true};
            this.plant(g,t,g.player.x,g.player.y-65);
            this.totems.push(t);
            for(const tower of this.totems){
                tower.timer=.12;
                this.effect('root',.53,tower.x,tower.y,{r:tower.elder?245:152});
                for(const e of g.grid.queryRadius(tower.x,tower.y,tower.elder?245:152,[])){
                    if(!e.isBoss&&!e.isElite)e.stumbleTimer=Math.max(e.stumbleTimer,1.6);
                    g.dealPlayerHit(e,{weaponId:'ultimate',damageType:'poison',weaponDamage:dmg*(tower.elder?1.12:.39),
                        skillMultiplier:1.25,status:{type:'poison',dps:dmg*.16,duration:3.5}});
                }
            }
        }
        tend(g,dt,slot,def,prof){
            const p=g.player,w=g.weaponSystem;
            this.grow(g,slot.level,prof);
            const range=def.range*prof.rangeMult;
            const delay=w.getEffectiveCooldown(def,slot.level,p.stats,prof,p)/
                (this.garden>0?1.68:1)/(prof.has('predator_command')?1.18:1);
            for(const t of this.totems){
                t.flash=Math.max(0,t.flash-dt);t.age+=dt;t.life-=dt;t.timer-=dt;
                if(!t.elder && (dist(p,t)>365 || t.life<=0 || (t.idle>1.2 && dist(p,t)>216)))this.plant(g,t);
                if(t.elder && dist(p,t)>360){ t.x=p.x;t.y=p.y-65;t.age=0; }
                if(t.timer>0)continue;
                const target=this.aimAt(g,t,range,prof);
                if(!target){t.idle+=.125;t.timer=.125;continue;}
                t.timer=delay*(t.elder?.83:1);
                t.idle=0;t.flash=.21;
                t.aim=Math.atan2(target.y-(t.y-18),target.x-t.x);
                // Reuse the normal support, echo and damage pipeline at the tower's muzzle.
                w._fireWeapon(slot,def,prof,p,g,false,{x:t.x,y:t.y-(t.elder?34:19),elder:t.elder,aim:target});
                if(prof.has('kinetic_force'))p.kineticReady=false;
                if(p.perfectDashCdrReady>0)p.perfectDashCdrReady=0;
            }
            slot.cooldownTimer=Math.max(0,Math.min(...this.totems.map(t=>t.timer)));
        }
        aimAt(g,t,r,prof){
            if(prof.has('predator_command')){
                let best=null;
                for(const e of g.grid.queryRadius(t.x,t.y,r,[])){
                    if((e.isBoss||e.isElite)&&!e.untargetable && (!best||dist(e,t)<dist(best,t)))best=e;
                }
                if(best)return best;
            }
            return g.grid.findNearest(t.x,t.y,r);
        }
        bloom(g,shot,e,prof){
            // A single bloom per seed even on pierce, return and chain.
            if(shot.bloomed || shot.isForkChild || shot.sideSeed)return;
            shot.bloomed=true;
            const w=g.weaponSystem,p=g.player,lv=w.getLevel('briar_seed');
            const r=(lv>=8?94:67)*prof.areaMult*p.stats.areaOfEffect;
            const life=(lv>=8?1.85:1.24)*p.stats.duration*prof.durationMult;
            const id='briar_seed',x=e.x,y=e.y;
            g.particles.spawnBurst(x,y,'#b6ff7a',6,50,140,2,4,.14,.32,'shard');
            w.zones.push({kind:'venom',x,y,radius:r,life,maxLife:life,tickTimer:.12,weaponId:id,
                weaponDamage:shot.weaponDamage*.36,prof,living:prof.has('living_area')});
            if(lv>=12 && !e.isBoss && !e.isElite)e.stumbleTimer=Math.max(e.stumbleTimer,.7);
            if(prof.has('aftershock'))w._scheduleDelayedBlast(x,y,r,.45,id,shot.weaponDamage*.4,'poison',shot.color,0,prof,true);
            if(prof.has('gravitational_pull'))w.zones.push({kind:'black_hole',x,y,radius:r*1.15,life:.42,maxLife:.42,
                tickTimer:.05,pullForce:155,weaponId:id,weaponDamage:shot.weaponDamage*.1,color:'#b175ee',prof});
        }

        // Daybreak leaves a sun spear where it stopped. Retrieving it uses the
        // same moving-player return path and hit tracking as other projectiles.
        pin(g,p){
            if(this.id!=='sun_lancer'||p.weaponId!=='daybreak_pike'||p.returning||p.isForkChild||p.pinned)return;
            p.pinned=true;
            if(this.pins.length>=5)this.pins.shift();
            this.pins.push({x:p.x,y:p.y,life:8,dmg:p.weaponDamage,angle:Math.atan2(p.vy,p.vx)});
            g.particles.spawnShockwave(p.x,p.y,24,'#ffd078',.22,2);
        }
        recall(g){
            const p=g.player,w=g.weaponSystem;
            for(const pin of this.pins){
                const angle=Math.atan2(p.y-pin.y,p.x-pin.x);
                const shot=w._spawnProjectile(pin.x,pin.y,angle,780,E.WEAPON_MAP.daybreak_pike,
                    pin.dmg*1.24,null,p.stats,p);
                shot.shape='spear';shot.radius=12;shot.returning=true;shot.returnDmgMult=1;
                shot.pierce=shot.maxPierce=24;shot.life=shot.maxLife=1.6;
                shot.trailColor='#ffda6e';shot.pinned=true;
                this.effect('recall',.26,pin.x,pin.y,{angle});
            }
            if(this.pins.length)g.audio.playAttack('spear');
            this.pins.length=0;
        }
        projectileHit(g,p,e,prof){
            if(p.shape==='spear'){
                this.effect('pierce',.215,p.x,p.y,{angle:Math.atan2(p.vy,p.vx),color:p.color});
                g.audio.playSpearHit();
            }
            if(p.weaponId==='crescent_pair'||(p.weaponId==='ultimate'&&p.shape==='crescent'))this.mark(g,e);
            if(this.id==='raven_shinobi' && p.shape==='kunai' && this.charges<3 && ++this.gaze>=5){
                this.gaze=0;this.charges++;
            }
            if(p.shape==='cash')this.earn(3.5); // Xu rải ra khi lướt không sinh thêm tiền
            if(p.weaponId==='briar_seed')this.bloom(g,p,e,prof);
        }
        absorb(ep){
            if(this.defenseTimer>0 && this.id==='tide_warden' && this.shieldOrigin &&
                dist(this.shieldOrigin,ep)<178){
                this.effect('ripple',.23,ep.x,ep.y);return true;
            }
            for(const t of this.clocks)if(t.count<8 && dist(t,ep)<t.r){t.count++;return true;}
            return false;
        }
        rewind(g,t){
            const p=g.player,w=g.weaponSystem;
            const n=3+t.count,base=this.base(g,'paradox_dial');
            g.particles.spawnShockwave(t.x,t.y,t.r,'#b191fd',.3,4);
            for(let i=0;i<n;i++){
                const a=i*tau/n;
                const shot=w._spawnProjectile(t.x,t.y,a,415,E.WEAPON_MAP.paradox_dial,
                    base*.65,null,p.stats,p);
                shot.homing=true;shot.turnRate=11;shot.shape='clock';shot.trailColor=shot.color;
                shot.pierce=1;shot.maxLife=shot.life=1.55;
                shot.status={type:'freeze',buildup:35,freezeDuration:.85};
            }
        }
        update(dt,g){
            if(!g.player.classData.starfall && !this.effects.length)return;
            const p=g.player;
            if(this.afterDash && p.dashTimer<=0){
                this.afterDash=false;
                this.moveEnd(g);
            }
            if(this.id==='hex_gunner')this.stepGun(dt,g);
            if(this.id==='raven_shinobi')this.stepRaven(dt,g);
            if(this.id==='null_hunter')this.stepNull(dt,g);
            if(this.defenseTimer>0){this.defenseTimer-=dt;this.shieldOrigin=p;}
            if(this.garden>0){
                this.garden=Math.max(0,this.garden-dt);
                if(!this.garden)this.totems=this.totems.filter(t=>!t.elder);
            }
            for(let i=this.effects.length-1;i>=0;i--)if((this.effects[i].life-=dt)<=0)this.effects.splice(i,1);
            for(let i=this.pins.length-1;i>=0;i--)if((this.pins[i].life-=dt)<=0 || dist(this.pins[i],p)>900)this.pins.splice(i,1);
            for(let i=this.clocks.length-1;i>=0;i--){
                const t=this.clocks[i];t.life-=dt;
                if(t.life<=0){this.rewind(g,t);this.clocks.splice(i,1);}
            }
            for(let i=this.novas.length-1;i>=0;i--){const n=this.novas[i];this.stepNova(g,n,dt);if(n.life<=0)this.novas.splice(i,1);}
            for(let i=this.chains.length-1;i>=0;i--){
                const q=this.chains[i];q.timer-=dt;
                if(q.timer<=0 && q.left>0)this.stepChain(g,q);
                if(q.left<=0 && q.timer<=0){this.finishChain(g,q);this.chains.splice(i,1);}
            }
        }
    }
    E.ClassMechanics=ClassMechanics;
})(window.Eclipse);
