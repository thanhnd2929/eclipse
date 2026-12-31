/* Sky projectiles carry a live target and a fixed fall direction. Their position is
   updated before collision, so the hit, marker and art use the same coordinates. */
(function(E){
    'use strict';
    const valid=e=>e&&!e.dead&&!e._dying&&!e.untargetable&&e.hp>0;
    const dist2=(x,y,e)=>(e.x-x)**2+(e.y-y)**2;
    function enemies(g,x,y,range){
        return g.grid.queryRadius(x,y,range,[]).filter(valid);
    }
    function acquire(g,x,y,range,preferBoss=false){
        const list=enemies(g,x,y,range);
        if(!list.length)return [];
        let best=null,bestScore=-Infinity;
        // Bounded neighbourhood samples. Cluster scoring only happens on cast.
        const jump=Math.max(1,Math.ceil(list.length/18)),scratch=[];
        for(let i=0;i<list.length;i+=jump){
            const e=list[i],score=g.grid.queryRadius(e.x,e.y,100,scratch,26).length*
                5-Math.sqrt(dist2(x,y,e))*.025+(e.isBoss?18:e.isElite?4:0);
            if(score>bestScore){best=e;bestScore=score;}
        }
        if(!best)return [];
        return list.sort((a,b)=>((preferBoss?(b.isBoss?2:b.isElite?1:0)-(a.isBoss?2:a.isElite?1:0):0)
            || dist2(best.x,best.y,a)-dist2(best.x,best.y,b)));
    }

    function track(z,g,dt){
        if(!z.tracking)return true;
        if(!valid(z.lock)){
            // Reassign separate beams to separate live enemies whenever possible.
            let reserved;
            if(z.sun){
                reserved=new Set();
                for(const other of g.weaponSystem.zones){
                    if(other.sun && other!==z && valid(other.lock))reserved.add(other.lock.id);
                }
            }
            z.lock=g.grid.findNearest(z.x,z.y,320,reserved)||
                g.grid.findNearest(g.player.x,g.player.y,z.range||650,reserved);
            if(!z.lock && reserved?.size){
                z.lock=g.grid.findNearest(z.x,z.y,320)||g.grid.findNearest(g.player.x,g.player.y,z.range||650);
            }
        }
        if(!valid(z.lock)){
            if(!z.salvo)return false;
            // Hold the remaining ultimate shots briefly for the next wave.
            z.waiting=true;z.waited=(z.waited||0)+dt;
            return z.waited<3;
        }
        z.waiting=false;
        z.x=z.lock.x;z.y=z.lock.y;
        return true;
    }

    function rain(g,w,id,slotLv,prof,dmg,ox,oy,ultimate=false){
        const s=g.player.stats,base=E.WEAPON_MAP[id],astral=id==='astral_censer';
        const range=ultimate?620:base.range*1.15*prof.rangeMult;
        const list=acquire(g,ox,oy,range);
        if(!list.length)return false;
        const level=slotLv,plus=s.projectileCount+prof.projCountAdd;
        const n=(ultimate?9:level>=12?(astral?3:4):level>=4?2:1)+plus;
        const speed=Math.max(.5,s.projectileSpeed*prof.projSpeedMult);
        const radius=(ultimate?131*E.GAME_CONFIG.SKILL_POWER.ultimateArea:astral?(level>=12?141:109):(level>=12?128:96))*s.areaOfEffect*prof.areaMult;
        const pull=prof.has('gravitational_pull')||(!astral&&g.synergySystem.isActive('black_sun'));
        for(let i=0;i<n;i++){
            const target=list[i%list.length];
            const distance=Math.sqrt(dist2(ox,oy,target));
            const travel=prof.has('point_blank')&&distance<=range*.25?1.38:
                prof.has('longshot')?1+Math.min(.32,distance/range*.32):1;
            const delay=(ultimate?.58+i*.13:.71+i*.12)/speed;
            const damage=dmg*travel;
            const x=target.x,y=target.y;
            if(pull && i<list.length)w.zones.push({kind:'black_hole',x,y,radius:radius*1.27,life:.5,maxLife:.5,
                tickTimer:.08,pullForce:astral?162:310,weaponId:id,weaponDamage:damage*.14,prof});
            w.zones.push({kind:'meteor',projectile:true,tracking:true,lock:target,range,salvo:ultimate,
                x,y,ox,oy,seed:31*i+Math.floor(g.survivalTime*51),radius,timer:delay,maxTimer:delay,
                weaponId:ultimate?'ultimate':id,sourceWeapon:id,weaponDamage:damage,skillMult:ultimate?1.25:base.skillMult,
                leaveFire:astral||level>=4,shrapnel:!ultimate&&level>=8,aftershock:prof.has('aftershock'),prof,
                awakened:level>=12});
        }
        return true;
    }

    // Pierce, fork and chain turn into travelling fragments on landing. These never call rain again.
    function fragments(w,g,z,r){
        const p=g.player,stats=p.stats,prof=z.prof;
        if(!prof||!z.sourceWeapon)return;
        const def=E.WEAPON_MAP[z.sourceWeapon];
        const chain=prof.chainAdd+stats.chainCount;
        const split=prof.has('forking_projectiles'),back=prof.has('returning_projectiles');
        const pierce=stats.pierce+prof.pierceAdd;
        const count=(z.shrapnel?6:0)+(split?2:0)+(chain||pierce||back?1:0);
        if(!count)return;
        const visited=new Set([z.lock?.id]);
        for(let k=0;k<count;k++){
            const seek=k===0||split&&k<=2;
            const nxt=seek?g.grid.findNearest(z.x,z.y,420,visited):null;
            if(nxt)visited.add(nxt.id);
            const angle=nxt?Math.atan2(nxt.y-z.y,nxt.x-z.x):Math.PI*2*k/count;
            const shot=w._spawnProjectile(z.x,z.y,angle,550*stats.projectileSpeed,def,
                z.weaponDamage*(k===0&&chain?.72:split&&k<3?.46:.26),null,stats,p);
            shot.shape='shard';shot.maxRange=seek?440:r*1.5;shot.life=shot.maxLife=seek?.92:.52;
            shot.pierce=shot.maxPierce=pierce;shot.canReturn=back;
            shot.chainLeft=k===0?chain:0;shot.isForkChild=true;shot.trailColor='#ff8746';
            if(k===0 && chain){shot.hitIds.add(z.lock.id);shot.bounceTarget=nxt;}
            shot.status={type:'ignite',dps:z.weaponDamage*.1,duration:2};
        }
    }
    function sun(w,g,slot,def,prof,dmg,ox,oy){
        const list=acquire(g,ox,oy,def.range*prof.rangeMult,true);
        if(!list.length)return false;
        const lv=slot.level,r=(lv>=4?132:100)*g.player.stats.areaOfEffect*prof.areaMult;
        for(let i=0;i<Math.min(lv>=12?3:lv>=8?2:1,list.length);i++){
            const lock=list[i];
            w.cast({x:lock.x,y:lock.y,sun:true,lock,tracking:true,range:def.range*prof.rangeMult,weaponId:def.id,
                color:def.color,radius:r,render:circle,birth:g.survivalTime},2,z=>{
                if(!valid(z.lock))return;
                const x=z.x,y=z.y;
                g.particles.impact(x,y,r,'star','#ffe390');
                g.particles.spawnSkyStrike(x,y,'#fff4bc',38,630,.36);
                g.particles.spawnShockwave(x,y,r,'#ffcc5c',.38,6);
                g.audio.playExplosion();g.addScreenShake(3,.13);
                const hits=g.grid.queryRadius(x,y,r,[]);
                if(!hits.includes(z.lock))hits.push(z.lock);
                for(const e of hits){
                    if(!valid(e))continue;
                    const mult=w._getAreaPositionMult(Math.sqrt(dist2(x,y,e)),r,prof,e,x,y);
                    w._dealWeaponHit(e,{weaponId:def.id,weaponDamage:dmg*mult*(e===z.lock?2:1),
                        skillMultiplier:def.skillMult,damageType:'fire',status:{type:'ignite',dps:dmg*.44,duration:3}},prof,g.player,g);
                }
                if(prof.has('aftershock'))w._scheduleDelayedBlast(x,y,r,.45,def.id,dmg*.4,'fire',def.color,0,prof,true);
            });
        }
        return true;
    }
    const tau=Math.PI*2,{path,ring,halo,disk}=E.SpellArt;
    function circle(c,z,t){
        c.translate(z.x,z.y);
        const r=z.radius;
        halo(c,0,0,r,'#ffb82f',.12+.3*t);
        ring(c,r,'#ffdc7b99',1.5);
        ring(c,r*.93,'#fff8c8',3,-Math.PI*.5,tau*t-Math.PI*.5);
        c.rotate(t*1.5);
        for(let i=0;i<8;i++){
            c.rotate(tau/8);
            path(c,[r-17,0,r,-4,r+6,0,r,4],'#ffe899');
        }
    }
    function shaft(c,z,g){
        const t=Math.min(1,1-z.timer/2), y=-(z.lock?.radius||13)-9;
        const d=6+12*t*t;
        c.save();c.translate(z.x,z.y+y);
        c.globalAlpha*=g.settings.playerSkillOpacity??.85;
        const h=g.viewHeight*1.1;
        path(c,[-d*3,-h,d*3,-h,d,0,-d,0],'#ffbd3429');
        path(c,[-d,-h,d,-h,2,0,-2,0],'#ffd25e88');
        path(c,[0,-h,0,0],null,'#fff8d0',1.4+3*t);
        halo(c,0,0,36+t*19,'#ffb021',.65);
        const s=7+5*t;
        path(c,[0,-s*2,s*.32,-3,s,0,s*.32,3,0,s*2,-s*.32,3,-s,0,-s*.32,-3],'#fffce3');
        c.translate(0,-25);ring(c,17-t*8,'#ffecab',1.6);
        c.restore();
    }
    E.SkyCombat={rain,sun,circle,shaft,track,fragments,acquire};
})(window.Eclipse);
