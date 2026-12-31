
/* Six class kits and ten weapons. All damage flows through the core combat pipeline. */
(function(E){
    'use strict';
    const tau=Math.PI*2, {path,ring,halo,disk}=E.SpellArt;
    function glyph(c,z,t){
        c.translate(z.x,z.y);
        halo(c,0,0,z.radius,z.color,.34);ring(c,z.radius,z.color,2);
        ring(c,z.radius*.78,z.color+'90');
        c.rotate(-Math.PI*.5);
        for(let i=0;i<12;i++){
            c.rotate(tau/12);
            path(c,[z.radius*.82,0,z.radius*.98,0],null,z.color,i%3?1:4);
        }
        c.rotate(tau*t);path(c,[0,0,z.radius*.74,0],null,'#fff6df',2);
    }
    function totem(c,z,t) {
        c.translate(z.x,z.y);
        ring(c,z.radius*(1-t*.22),z.color+'99',1.6);
        c.translate(0,-25+Math.cos(t*tau)*5);
        halo(c,0,0,36,z.color,.62);
        path(c,[-12,0,0,-26,12,0,0,20],'#121831',z.color,2);
        path(c,[3,-14,-7,1,0,1,-3,12,7,-3,1,-3],'#fff5bd');
    }
    function area(engine,def,prof,dmg,x,y,r,status,visit) {
        const w=engine.weaponSystem, p=engine.player;
        for(const e of engine.grid.queryRadius(x,y,r,[])){
            if(e.dead)continue;
            const dx=e.x-x,dy=e.y-y,dist=Math.hypot(dx,dy);
            const amount=visit ? visit(e,dx,dy,dist||1) : 1;
            if(!amount)continue;
            const mult=w._getAreaPositionMult(dist,r,prof,e,x,y);
            w._dealWeaponHit(e,{weaponId:def.id,weaponDamage:dmg*amount*mult,skillMultiplier:def.skillMult,
                damageType:def.damageType,status,hitFromX:x,hitFromY:y},prof,p,engine);
        }
    }
    function fire(w,slot,def,prof,player,engine,isEcho,ox,oy,dmg,origin) {
        const lv=slot.level, id=def.id, stats=player.stats, fx=engine.particles;
        const target=origin?.aim || engine.grid.findNearest(ox,oy,def.range*prof.rangeMult);
        if(!target)return false;
        const theta=Math.atan2(target.y-oy,target.x-ox);
        const scale=stats.areaOfEffect*prof.areaMult,color=def.color;
        const extra=stats.projectileCount+prof.projCountAdd;
        const repeat=(time,fn)=>w.echoQueues.push({timer:time,fn});
        const volley=(count,spread,speed,shape,modify)=>{
            count+=extra;
            for(let i=0;i<count;i++){
                const a=theta+(i-(count-1)/2)*spread;
                const shot=w._spawnProjectile(ox,oy,a,speed*stats.projectileSpeed*prof.projSpeedMult,def,dmg,prof,stats,player);
                shot.shape=shape; shot.trailColor=color;shot.isEcho=isEcho;modify(shot,i,count);
                shot.maxPierce=shot.pierce;
            }
        };
        const burst=(x,y,r,mult,status,visit)=>{
            area(engine,def,prof,dmg*mult,x,y,r,status,visit);
            if(!isEcho && prof.has('aftershock')) w._scheduleDelayedBlast(x,y,r,.45,id,dmg*mult*.4,def.damageType,color,0,prof,true);
        };
        const pull=(x,y,r,seconds)=>{
            if(!prof.has('gravitational_pull'))return;
            w.zones.push({kind:'black_hole',x,y,radius:r*1.15,life:seconds,maxLife:seconds,tickTimer:.05,
                pullForce:150,weaponId:id,weaponDamage:dmg*.12,color:'#b175ee',prof});
        };
        engine.audio.playAttack(id==='hex_gatling'?'gun':id==='cash_cannon'?'shadow':id==='daybreak_pike'?'spear':id==='crescent_pair'||id==='raven_kunai'||id==='cursed_arsenal'?'shadow':def.damageType);
        switch(id){
            case 'astral_censer':return E.SkyCombat.rain(engine,w,id,lv,prof,dmg,ox,oy);
            case 'sunstrike':return E.SkyCombat.sun(w,engine,slot,def,prof,dmg,ox,oy);
            case 'reef_trident':{
                const r=def.range*scale,angle=lv>=12?tau:lv>=4?Math.PI:2.1;
                let touched=false;
                function wave(back){
                    fx.spawnSlash(ox,oy,r*.84,theta,angle,color,.37,17);
                    for(let n=0;n<12;n++){
                        const a=theta+angle*(n/11-.5);
                        fx.spawnBurst(ox+Math.cos(a)*r*.8,oy+Math.sin(a)*r*.8,color,3,36,110,2,4,.18,.45,'shard');
                    }
                    burst(ox,oy,r,back?.55:1,{type:'freeze',buildup:48,freezeDuration:1.5},(e,dx,dy,d)=>{
                        if(Math.cos(Math.atan2(dy,dx)-theta)<Math.cos(angle/2))return 0;
                        touched=true;
                        if(!e.isBoss){ const k=back?-20:42; e.x+=dx/d*k;e.y+=dy/d*k; }return 1;
                    });
                }
                wave(false);
                if(touched && !isEcho && player.classId==='tide_warden')engine.mastery.charges=Math.min(3,engine.mastery.charges+1);
                if(lv>=8)repeat(.33,()=>wave(true));break;
            }
            case 'crescent_pair':
                volley(lv>=12?5:lv>=4?3:2,.105,563,'crescent',(p,i,n)=>{
                    p.curve=(i-(n-1)*.5)*Math.min(62,126/n);
                    p.acrossX=-Math.sin(theta);p.acrossY=Math.cos(theta);
                    p.skillMult*=.38;p.radius=14;p.pierce+=lv>=12?4:2;p.canReturn=true;p.returnDmgMult=lv>=8?.90:.6;
                    if(prof.has('returning_projectiles'))p.returnDmgMult+=.24;
                });break;
            case 'briar_seed':{
                if(!origin)return false;
                const count=origin.elder?4:engine.mastery.garden>0?3:1;
                volley(count,.22,445,'seed',(p,i,n)=>{
                    p.radius=7;p.homing=true;p.turnRate=5.7;
                    p.sideSeed=i!==Math.floor(n/2);
                    p.weaponDamage*=origin.elder?1.08:p.sideSeed?.57:1;
                    p.status={type:'poison',dps:p.weaponDamage*.31,duration:2.85};
                });
                engine.particles.spawnBurst(ox,oy,color,4,36,87,2,3,.12,.21,'shard');
                break;
            }
            case 'daybreak_pike':{
                const lance=()=>volley(1,.14,720,'spear',p=>{p.radius=10;p.pierce+=lv>=4?6:3;if(lv>=12)p.explodeRadius=68*scale;});
                lance();if(lv>=8)repeat(.12,lance);break;
            }
            case 'paradox_dial':{
                const r=(lv>=4?138:106)*scale;
                for(let i=0;i<(lv>=12?3:2);i++){
                    const x=target.x,y=target.y;
                    if(!i)pull(x,y,r,.32);
                    w.cast({x,y,radius:r,color,render:glyph},.24+i*.37,()=>{
                        fx.spawnShockwave(x,y,r,color,.36,6);
                        burst(x,y,r,i?.82:1,lv>=8?{type:'freeze',buildup:44,freezeDuration:.85}:null);
                    });
                }break;
            }
            case 'hex_gatling':{
                const m=engine.mastery,hot=m.overdrive>0;
                if(!isEcho)m.gunShot(theta,lv);
                const slug=lv>=8&&!isEcho&&m.shots%6===0;
                volley(lv>=12?3:lv>=4?2:1,.05,820,'bullet',p=>{
                    // Tản nhẹ như súng máy thật. Va chạm tính từ thân người để trúng cả quái áp sát
                    const speed=Math.hypot(p.vx,p.vy),a=Math.atan2(p.vy,p.vx)+(Math.random()-.5)*.07;
                    p.vx=Math.cos(a)*speed;p.vy=Math.sin(a)*speed;
                    p.radius=slug?9:5;p.pierce+=(lv>=8?1:0)+(slug?4:0);
                    if(slug)p.weaponDamage*=2.2;
                    // Tốc độ bắn cao: chỉ đạn Nòng Đỏ mới nổ lan
                    p.splashed=true;
                    if(hot){
                        p.color='#ff7a3c';p.explodeRadius=44*scale;
                        p.status={type:'ignite',dps:dmg*.35,duration:2.5};
                    }
                    p.trailColor=null;
                });break;
            }
            case 'raven_kunai':{
                volley(lv>=4?5:3,.13,640,'kunai',p=>{
                    p.radius=7;p.pierce+=1;p.trailColor=null;
                    if(lv>=12){p.homing=true;p.turnRate=5;}
                });
                if(!isEcho&&lv>=8&&++engine.mastery.seedIndex%3===0){
                    const ball=w._spawnProjectile(ox,oy,theta,400*stats.projectileSpeed,def,dmg*2.4,prof,stats,player);
                    ball.shape='katon';ball.radius=15;ball.explodeRadius=112*scale;ball.trailColor='#ff7a2e';
                    ball.pierce=ball.maxPierce=0;
                    ball.status={type:'ignite',dps:dmg*.6,duration:3};
                }
                break;
            }
            case 'cash_cannon':{
                const m=engine.mastery;
                dmg*=m.cashBoost();
                volley(lv>=4?7:5,.13,600,'cash',(q,i)=>{
                    q.radius=9;q.pierce+=2;q.skillMult*=.62;q.homing=lv>=12;q.turnRate=5;
                    q.curve=(i%2?1:-1)*14;q.acrossX=-Math.sin(theta);q.acrossY=Math.cos(theta);
                });
                if(isEcho||++m.volleys%(lv>=8?2:3))break;
                const n=lv>=12?3:1,r=96*scale;
                for(let i=0;i<n;i++){
                    const a=i*tau/n+theta,x=target.x+(n>1?Math.cos(a)*58:0),y=target.y+(n>1?Math.sin(a)*58:0);
                    if(!i)pull(x,y,r,.3);
                    m.goldBar(engine,x,y,r,.42+i*.12,e=>{
                        if(lv>=8&&!e.isBoss)e.stumbleTimer=Math.max(e.stumbleTimer||0,.7);
                        w._dealWeaponHit(e,{weaponId:id,weaponDamage:dmg*1.7,skillMultiplier:def.skillMult,damageType:def.damageType,hitFromX:x,hitFromY:y},prof,player,engine);
                    });
                }
                break;
            }
            case 'cursed_arsenal':{
                const m=engine.mastery,reach=scale*(lv>=4?1.2:1);
                if(!isEcho)m.seedIndex=(m.seedIndex+1)%3;
                const step=m.seedIndex; // 1 katana, 2 giáo xích, 0 côn tam khúc
                const katana=mult=>{
                    const r=190*reach;let n=0;
                    fx.spawnSlash(ox,oy,r*.86,theta,3.5,'#dfeee0',.26,15);
                    burst(ox,oy,r,mult,null,(e,dx,dy)=>Math.cos(Math.atan2(dy,dx)-theta)<-.18?0:(n++,1));
                    return n;
                };
                const chain=mult=>{
                    const len=300*reach,x2=ox+Math.cos(theta)*len,y2=oy+Math.sin(theta)*len;let n=0;
                    m.effect('chainspear',.3,ox,oy,{angle:theta,r:len});
                    area(engine,def,prof,dmg*1.45*mult,(ox+x2)/2,(oy+y2)/2,len/2+30*scale,{type:'curse',shred:.24,duration:3},e=>
                        w._pointToSegmentDist(e.x,e.y,ox,oy,x2,y2)<=26*scale+e.radius?(n++,1):0);
                    return n;
                };
                const staff=mult=>{
                    const r=165*reach;let n=0;
                    m.effect('staff',.36,ox,oy,{angle:theta,r});
                    fx.spawnShockwave(ox,oy,r,'#e0584f',.26,4);
                    burst(ox,oy,r,1.05*mult,null,(e,dx,dy,d)=>{
                        n++;
                        if(!e.isBoss){e.x+=dx/d*34;e.y+=dy/d*34;e.stumbleTimer=Math.max(e.stumbleTimer||0,.35);}
                        return 1;
                    });
                    return n;
                };
                const strike=mult=>{
                    if(step===1)return katana(mult);
                    if(step===2)return chain(mult);
                    return staff(mult)+(lv>=12?katana(mult)+chain(mult):0);
                };
                if(strike(1)&&!isEcho)m.charges=Math.min(6,m.charges+1);
                if(lv>=8&&!isEcho)repeat(.16,()=>strike(.55));
                break;
            }
            case 'cinder_mortar':{
                const shell=()=>volley(1,.19,468,'bolt',p=>{
                    p.radius=11;p.explodeRadius=(lv>=4?124:87)*scale;
                    if(lv>=8)p.status={type:'ignite',dps:dmg*.55,duration:3};
                });
                shell();if(lv>=12){ repeat(.12,shell);repeat(.24,shell); }break;
            }
            case 'storm_totem':{
                const sites=E.SkyCombat.acquire(engine,ox,oy,def.range,prof.has('predator_command'));
                const n=(lv>=12?2:1)+prof.summonAdd, r=137*scale;
                const fast=(prof.has('predator_command')?1.18:1)*(engine.mastery.garden>0?1.68:1);
                const beats=Math.max(1,Math.round((lv>=4?4:3)*stats.duration*prof.durationMult));
                for(let i=0;i<n;i++){
                    const site=sites[Math.floor(i*sites.length/n)]||target,a=tau*i/n;
                    const x=site.x+(n>1?42*Math.cos(a):0),y=site.y+(n>1?42*Math.sin(a):0);
                    const gap=.31/fast, life=.2+gap*(beats-1);
                    pull(x,y,r,.27);
                    w.zones.push({kind:'relay',totem:true,x,y,radius:r,color,timer:life,maxTimer:life,
                        weaponId:id,gap,tickTimer:.2,beats,render:totem,fire(){
                            fx.spawnSkyStrike(x,y,color,20,252,.22);
                            fx.spawnShockwave(x,y,r,color,.24,3);
                            burst(x,y,r,.61,lv>=8?{type:'shock',amp:.22,duration:2.4}:null);
                        }});
                }break;
            }
            case 'ivory_fan':
                volley(lv>=12?7:lv>=4?5:3,.23,484,'shard',p=>{
                    p.status={type:'bleeding',dps:dmg*.3,duration:3};p.homing=lv>=12;p.turnRate=4;
                    if(lv>=8)p.pierce+=2;
                });break;
            case 'gravity_lens':{
                const x=target.x,y=target.y,r=(lv>=4?172:127)*scale;
                w.zones.push({kind:'black_hole',x,y,radius:r,life:.72,maxLife:.72,tickTimer:.06,
                    pullForce:prof.has('gravitational_pull')?326:208,weaponId:id,weaponDamage:dmg*.24,color,prof});
                const collapse=()=>{
                    fx.impact(x,y,r,'blood',color);fx.spawnShockwave(x,y,r,color,.32,6);
                    burst(x,y,r,1.35,lv>=8?{type:'curse',shred:.24,duration:3}:null);
                };
                repeat(.72,collapse);if(lv>=12)repeat(1.06,collapse);break;
            }
            default:return false;
        }
        return true;
    }

    function ultimate(p,engine,dmg){
        const w=engine.weaponSystem,fx=engine.particles,s=p.stats,scale=s.areaOfEffect*E.GAME_CONFIG.SKILL_POWER.ultimateArea;
        const x=p.x,y=p.y,color=p.classData.color;
        const hit=(cx,cy,r,type,mult,visit)=>{
            fx.spawnShockwave(cx,cy,r,color,.38,6);
            for(const e of engine.grid.queryRadius(cx,cy,r,[])){
                if(e.dead)continue;
                const boost=visit?visit(e):1;
                engine.dealPlayerHit(e,{weaponId:'ultimate',weaponDamage:dmg*mult*(boost||1),skillMultiplier:1.25,damageType:type});
            }
        };
        const later=(dt,fn)=>w.echoQueues.push({timer:dt,fn});
        const clear=(cx,cy,r)=>{engine.enemyProjectiles=engine.enemyProjectiles.filter(ep=>Math.hypot(ep.x-cx,ep.y-cy)>r);};
        switch(p.classId){
            case 'starcaller':{
                const id='astral_censer',prof=engine.supportSystem.computeWeaponSupportProfile(id);
                return E.SkyCombat.rain(engine,w,id,w.getLevel(id),prof,dmg*.94*prof.dmgMult,x,y,true);
            }
            case 'tide_warden':
                for(let i=0;i<3;i++)later(.01+.45*i,()=>{
                    const r=(214+65*i)*scale;
                    fx.impact(p.x,p.y,r,'ice',color);clear(p.x,p.y,r);
                    hit(p.x,p.y,r,'cold',1.13,e=>{
                        const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1;
                        if(!e.isBoss){e.x+=64*dx/d;e.y+=64*dy/d;}
                        engine.statusSystem.applyStatus(e,'freeze',{buildup:115,freezeDuration:1.8});
                    });
                });break;
            case 'razor_dancer':
                engine.mastery.strikeChain(engine,8,dmg*.72);
                for(let k=0;k<2;k++)later(.08+.54*k,()=>{
                    for(let i=0;i<12;i++){
                        const knife=w._spawnProjectile(p.x,p.y,tau*(i+.5*k)/12,545,
                            {id:'ultimate',damageType:'physical',color,range:380},dmg*.23,null,s,p);
                        knife.shape='crescent';knife.radius=19;knife.pierce=8;knife.maxPierce=8;
                        knife.canReturn=true;knife.returnDmgMult=.82;knife.trailColor=color;
                    }
                });break;
            case 'hex_gunner':{
                engine.mastery.barrage={left:4,tick:0,angle:engine.mastery.aim,damage:dmg*.3};
                for(let i=0;i<6;i++){
                    const a=i*tau/6,ax=x+Math.cos(a)*170*scale,ay=y+Math.sin(a)*170*scale;
                    const e=engine.grid.findNearest(ax,ay,190*scale);
                    const cx=e?e.x:ax,cy=e?e.y:ay,r=112*scale;
                    w.cast({x:cx,y:cy,radius:r,color:'#ff8a4a',render:E.ClassArt.rocket},.5+i*.09,()=>{
                        engine.audio.playExplosion();
                        fx.impact(cx,cy,r,'fire','#ff8a4a');hit(cx,cy,r,'fire',1.25);
                    });
                }break;
            }
            case 'raven_shinobi':{
                const r=400*scale;clear(x,y,r);
                hit(x,y,r,'void',1.1,e=>{
                    if(e.isBoss)engine.statusSystem.applyStatus(e,'freeze',{buildup:200,freezeDuration:1.5});
                    else e.stumbleTimer=Math.max(e.stumbleTimer||0,2.4);
                });
                engine.mastery.effect('eye',1.1,x,y-190,{r:105});
                engine.mastery.amaterasu(engine,8,dmg*.26,'ultimate',r);
                engine.mastery.spirit={left:5,tick:.35,angle:0,swing:0,damage:dmg*.85,r:235*scale};
                p.addShield(s.maxHp*.25);
                break;
            }
            case 'hon_heno':{
                const m=engine.mastery,range=430*scale;
                m.cash=100;p.addShield(s.maxHp*.3);
                m.effect('cash',1,x,y,{r:260*scale,n:1});
                const drop=(cx,cy,r,mult)=>m.goldBar(engine,cx,cy,r,.5,e=>
                    engine.dealPlayerHit(e,{weaponId:'ultimate',weaponDamage:dmg*mult,skillMultiplier:1.25,damageType:'physical'}));
                for(let i=0;i<15;i++)later(.05+i*.2,()=>{
                    // Mỗi thỏi chọn địch lúc rơi; không có địch thì rơi quanh người
                    const last=i===14,list=engine.grid.queryRadius(p.x,p.y,range,[]).filter(e=>!e.dead&&!e.untargetable);
                    const t=last?list.sort((a,b)=>b.hp-a.hp)[0]:list[Math.floor(Math.random()*list.length)];
                    const a=i*2.4,cx=t?t.x:p.x+Math.cos(a)*190*scale,cy=t?t.y:p.y+Math.sin(a)*190*scale,r=(last?250:112)*scale;
                    drop(cx,cy,r,last?3.4:1.05);later(.5,()=>clear(cx,cy,r));
                });
                break;
            }
            case 'null_hunter':
                engine.mastery.frenzy={left:4.5,tick:0,flip:1,damage:dmg*.5,scale};
                engine.mastery.effect('aura',.5,x,y,{r:150*scale});
                hit(x,y,150*scale,'physical',.9);
                break;
            case 'thorn_seer':
                engine.mastery.summonAncient(engine,dmg);
                break;
            case 'sun_lancer':
                engine.mastery.recall(engine);
                for(let i=0;i<12;i++){
                    const a=i*tau/12,cx=x+Math.cos(a)*186*scale,cy=y+Math.sin(a)*186*scale;
                    w.cast({x:cx,y:cy,sky:'spear',color,radius:102*scale},.35+i*.048,()=>{
                        hit(cx,cy,102*scale,'physical',1.14);
                        fx.impact(cx,cy,94,'star',color);
                    });
                }
                later(.94,()=>{hit(x,y,290*scale,'physical',1.44);fx.impact(x,y,280*scale,'star',color);});break;
            case 'chronist':{
                const r=365*scale;clear(x,y,r);
                hit(x,y,r,'void',1.42,e=>engine.statusSystem.applyStatus(e,'freeze',{buildup:360,freezeDuration:3}));
                w.cast({x,y,radius:r,color,render:glyph},1.15,()=>{hit(x,y,r,'void',1.8);clear(x,y,r);});
                break;
            }
        }
        return true;
    }
    E.StarfallCombat={fire,ultimate,totem};
})(window.Eclipse);

