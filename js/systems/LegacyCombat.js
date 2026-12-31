/* Inherited weapons use regular hit, status, socket and DPS systems. */
(function(E){
    'use strict';
    const tau=2*Math.PI;
    function bonus(p,e,o,g,legacy){
        const a=p.stats.vows;if(!a)return 1;
        const d=(e.x-p.x)**2+(e.y-p.y)**2,st=e.statuses;
        let b=0;
        if(a.first && e.hp>e.maxHp*.8)b+=a.first;
        if(a.finish && e.hp<e.maxHp*.3)b+=a.finish;
        if(a.close && d<155**2)b+=a.close;
        if(a.far && d>310**2)b+=a.far;
        if(a.dash && p.dashPostBoostTimer>0)b+=a.dash;
        if(a.ward && p.shield>0)b+=a.ward;
        if(a.wound && p.hp<p.stats.maxHp*.5)b+=a.wound;
        if(a.boss && (e.isBoss||e.isElite))b+=a.boss;
        if(a.ultimate && o.weaponId==='ultimate')b+=a.ultimate;
        if(a.native && o.weaponId===p.classData.weaponId)b+=a.native;
        if(a.relic && legacy)b+=a.relic;
        if(a.afflicted && (e.lunarUntil>g.survivalTime||st && (st.ignite.time>0||st.shock.time>0||st.freeze.slowTime>0||
            st.curse.time>0||st.bleeding.stacks.length||st.poison.stacks.length)))b+=a.afflicted;
        return 1+b;
    }
    function signature(g,p,e,o){
        const count=p.heirHits=(p.heirHits||0)+1;
        const w=o.weaponDamage;
        const fire={type:'ignite',duration:2.4,dps:w*.22};
        const chill={type:'freeze',buildup:32,freezeDuration:1.1};
        const curse={type:'curse',duration:2.6,shred:.16};
        switch(p.classId){
            case 'ash_knight':o.status=fire;p.addRage(1);break;
            case 'storm_weaver':
                if(e.statuses?.shock.time>0)o.weaponDamage*=1.3;
                o.status={type:'shock',duration:3,amp:.22};break;
            case 'void_ranger':
                o.weaponDamage*=1+Math.min(.46,Math.hypot(p.x-e.x,p.y-e.y)/950);o.status=curse;break;
            case 'blood_reaper':o.status={type:'bleeding',duration:2,dps:w*.19};
                if(p.hp<p.stats.maxHp*.5)p.heal(.9);break;
            case 'frost_sentinel':
                if(e.statuses?.freeze.slowTime>0)p.addShield(.68);o.status=chill;break;
            case 'necromancer':o.status=curse;if(count%5===0)p.addSoul(1);break;
            case 'starcaller':
                o.status=fire;if(count%8===0)g.mastery.meteor(g,e,92);break;
            case 'tide_warden':o.status=chill;
                if(count%6===0)g.mastery.charges=Math.min(3,g.mastery.charges+1);break;
            case 'razor_dancer':g.mastery.mark(g,e);break;
            case 'thorn_seer':o.status={type:'poison',dps:w*.19,duration:2.8};
                if(count%5===0)for(const t of g.mastery.totems)t.timer-=.04;break;
            case 'sun_lancer':
                if(count%10===0)g.mastery.pin(g,{weaponId:'daybreak_pike',x:e.x,y:e.y,vx:e.x-p.x,vy:e.y-p.y,weaponDamage:w});
                break;
            case 'hex_gunner':{
                const m=g.mastery;
                if(m.overdrive>0)o.status=fire;
                else m.heat=Math.min(100,m.heat+1.5);
                break;
            }
            case 'raven_shinobi':o.status=fire;
                if(count%12===0)g.mastery.charges=Math.min(3,g.mastery.charges+1);break;
            case 'null_hunter':o.status={type:'bleeding',duration:2,dps:w*.18};
                if(count%4===0)g.mastery.charges=Math.min(6,g.mastery.charges+1);break;
            case 'hon_heno':
                if(g.mastery.cash>=100)o.weaponDamage*=1.25;
                g.mastery.earn(1.2);break;
            case 'chronist':o.status=chill;if(count%6===0)p.dashCooldownTimer=Math.max(0,p.dashCooldownTimer-.2);break;
        }
    }
    function fire(w,slot,d,prof,p,g,isEcho,x,y,dmg){
        const lv=slot.level,L=lv>=4,M=lv>=8,H=lv>=12,s=p.stats,color=d.color,fx=g.particles;
        const scale=s.areaOfEffect*prof.areaMult, form=d.form;
        const range=d.range*prof.rangeMult*([1,3,9].includes(form)?scale:1);
        const target=prof.has('predator_command')?w._findEliteOrBossFirst(x,y,range,g):g.grid.findNearest(x,y,range);
        if(!target)return false;
        const theta=Math.atan2(target.y-y,target.x-x);
        const hit=(e,k,ox=x,oy=y)=>!e.dead&&!e.untargetable&&w._dealWeaponHit(e,{
            weaponId:d.id,damageType:d.damageType,weaponDamage:dmg*k,skillMultiplier:d.skillMult,
            hitFromX:ox,hitFromY:oy,isEcho
        },prof,p,g);
        const later=(timer,fn)=>timer?w.echoQueues.push({timer,fn}):fn();
        const burst=(cx,cy,r,k,drag=0)=>{
            fx.spawnShockwave(cx,cy,r,color,.32,4);
            let n=0;
            for(const e of g.grid.queryRadius(cx,cy,r,[])){
                const dx=e.x-cx,dy=e.y-cy,dist=Math.hypot(dx,dy)||1;
                if(drag&&!e.isBoss){const f=Math.min(.7,drag/dist);e.x-=f*dx;e.y-=f*dy;}
                const mult=w._getAreaPositionMult(dist,r,prof,e,cx,cy);
                if(hit(e,k*mult,cx,cy))n++;
            }
            if(!isEcho&&prof.has('aftershock'))w._scheduleDelayedBlast(cx,cy,r,.45,d.id,dmg*k*.4,d.damageType,color,0,prof,true);
            return n;
        };
        const volley=(n,v,shape,adjust)=>{
            n+=s.projectileCount+prof.projCountAdd;
            for(let k=0;k<n;k++){
                const a=theta+(k-(n-1)*.5)*.132;
                const shot=w._spawnProjectile(x,y,a,v*s.projectileSpeed*prof.projSpeedMult,d,dmg,prof,s,p);
                shot.shape=shape;shot.trailColor=color;shot.isEcho=isEcho;
                adjust(shot);shot.maxPierce=shot.pierce;
            }
        };
        g.audio.playAttack(d.damageType);
        switch(form){
            case 0:volley(H?6:L?4:3,607,'arrow',q=>{q.homing=H;q.turnRate=6;q.pierce+=M?2:0;});break;
            case 1:{
                const arc=H?tau:L?3.665:2.269;
                const slash=(a,k)=>{
                    fx.spawnSlash(x,y,range,a,arc,color,.31,13);
                    for(const e of g.grid.queryRadius(x,y,range,[])){
                        const dx=e.x-x,dy=e.y-y;
                        if(Math.cos(Math.atan2(dy,dx)-a)>=Math.cos(arc/2))hit(e,k*(prof.has('blade_tip')&&dx*dx+dy*dy>range*range*.45?1.4:1));
                    }
                };
                slash(theta,1);if(M||prof.has('multistrike'))later(.21,()=>slash(theta+Math.PI,.84));
                break;
            }
            case 2:case 8:{
                const at=g.grid.findDensestCluster(x,y,range,117)?.target||target;
                const r=(form===2?(L?152:115):160)*scale;
                const cx=at.x,cy=at.y,n=form===2?(H?3:M?2:1):(M?3:2);
                for(let j=0;j<n;j++){
                    w.cast({x:cx,y:cy,radius:r,color,hidden:j>0},(form===2?.45:.2)+.28*j,()=>{
                        fx.impact(cx,cy,r,'star',color);
                        burst(cx,cy,r,form===8&&H&&j===n-1?2:1,form===8?(L?76:42):0);
                    });
                }
                break;
            }
            case 3:
                if(burst(x,y,range,1,M?-44:0))p.addShield(L?12:6);
                if(H)later(.38,()=>burst(p.x,p.y,range,.9,-40));
                break;
            case 4:{
                const visited=new Set(),n=(H?14:M?9:L?6:4)+s.chainCount+prof.chainAdd;
                let from={x,y},to=target;
                for(let j=0;j<n&&to;j++){
                    visited.add(to.id);
                    fx.spawnLightning(from.x,from.y,to.x,to.y,color,3,.21);
                    hit(to,1+Math.min(1.6,j*(.08+s.chainAmpPerBounce)),from.x,from.y);
                    from=to;to=g.grid.findNearest(from.x,from.y,420,visited);
                }
                break;
            }
            case 5:volley(H?5:L?3:2,485,'crescent',q=>{
                q.pierce+=H?6:3;q.radius=15;q.canReturn=true;q.returnDmgMult=M?1:.62;
            });break;
            case 6:{
                const spots=E.SkyCombat.acquire(g,x,y,range,true),n=(H?2:1)+prof.summonAdd;
                if(!spots.length)return false;
                for(let j=0;j<n;j++){
                    const e=spots[Math.floor(j*spots.length/n)],a=tau*j/n;
                    const cx=e.x+Math.cos(a)*35,cy=e.y+Math.sin(a)*35;
                    const beats=Math.max(2,Math.round((L?5:4)*prof.durationMult*s.duration));
                    const gap=.4/(prof.has('predator_command')?1.18:1)/(g.mastery.garden>0?1.68:1);
                    const life=.18+(beats-1)*gap,r=(M?159:115)*scale;
                    w.zones.push({kind:'relay',weaponId:d.id,totem:true,timer:life,maxTimer:life,x:cx,y:cy,color,
                        radius:r,gap,beats,tickTimer:.18,render:E.StarfallCombat.totem,
                        fire:()=>burst(cx,cy,r,.84)});
                }
                break;
            }
            case 7:
                for(let j=0;j<(H?3:M?2:1);j++)later(.126*j,()=>volley(1,495,'bolt',q=>{
                    q.radius=10;q.explodeRadius=(L?132:91)*scale;
                }));break;
            case 9:{
                const n=H?5:L?3:2;
                for(let i=0;i<n;i++)later(i*.24,()=>burst(p.x,p.y,(.48+.52*(i+1)/n)*range*(M?1.28:1),.85));
                break;
            }
            case 10:volley(H?3:M?2:1,722,'spear',q=>{q.pierce+=H?12:L?8:4;q.radius=12;});break;
            case 11:
                for(let j=0;j<(H?3:M?2:1);j++){
                    const a=theta+[0,-.38,.38][j],ex=x+range*Math.cos(a),ey=y+range*Math.sin(a),r=(L?50:32)*scale;
                    later(.105*j,()=>{
                        fx.spawnBeam(x,y,ex,ey,r*.65,color,.235);
                        for(const e of g.grid.queryRadius(x,y,range+r,[])){
                            if(w._pointToSegmentDist(e.x,e.y,x,y,ex,ey)<=r+e.radius)hit(e,1);
                        }
                    });
                }break;
        }
        return true;
    }
    E.LegacyCombat={bonus,signature,fire};
})(window.Eclipse);
