
/* Spell silhouettes, trails and impacts. Geometry is a pure function of simulation time. */
(function(E){
    'use strict';
    const tau = Math.PI*2;
    const haloImages=new Map();
    const unit = v=>Math.max(0,Math.min(1,v));
    const noise = v=>{ const x=Math.sin(v*43.71+15.12)*4375.52; return x-Math.floor(x); };
    function path(c,pts,fill,stroke,width=1){
        c.beginPath();c.moveTo(pts[0],pts[1]);
        for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
        if(fill){ c.closePath(); c.fillStyle=fill;c.fill(); }
        if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
    }
    function disk(c,x,y,r,col){
        c.beginPath(); c.arc(x,y,Math.max(0,r),0,tau); c.fillStyle=col; c.fill();
    }
    function ring(c,r,col,w=1,a=0,b=tau){
        c.beginPath();c.arc(0,0,Math.max(.1,r),a,b); c.strokeStyle=col;c.lineWidth=w;c.stroke();
    }
    function halo(c,x,y,r,color,alpha=1){
        if(r<1)return;
        let img=haloImages.get(color);
        if(!img){
            img=document.createElement('canvas');img.width=img.height=96;
            const a=img.getContext('2d'),g=a.createRadialGradient(48,48,0,48,48,48);
            g.addColorStop(0,color);g.addColorStop(.4,color+'76');g.addColorStop(1,color+'00');
            a.fillStyle=g;a.fillRect(0,0,96,96);
            if(haloImages.size>64)haloImages.clear();
            haloImages.set(color,img);
        }
        const old=c.globalAlpha;c.globalAlpha*=alpha;c.drawImage(img,x-r,y-r,2*r,2*r);c.globalAlpha=old;
    }
    function blade(c,r,color){
        c.save();c.scale(r/18,r/18);
        path(c,[-9,-62,0,-88,9,-62,7,-14,0,10,-7,-14],color,'#fff3bb',2);
        path(c,[0,-76,6,-61,0,7,-3,-11],'#fff9db');
        path(c,[-27,-80,0,-70,27,-80,17,-65,0,-60,-17,-65],'#ffb138','#fffac1',2);
        path(c,[-3,-76,-4,-97,0,-102,4,-97,3,-76],'#ffed86');
        c.restore();
    }
    function meteor(c,r,time,seed,hostile,low){
        const fire=hostile?'#ff2149':'#ff651d';
        // A tapered plasma wake and secondary fragments trail the leading edge.
        c.save();c.scale(r/24,r/24); c.globalCompositeOperation='lighter';
        let g=c.createLinearGradient(0,-235,0,12);
        g.addColorStop(0,fire+'00');g.addColorStop(.52,fire+'50');g.addColorStop(.91,fire+'cc');g.addColorStop(1,'#fffacb');
        path(c,[-25,0,-22,-62,-2,-242,26,-64,25,0],g);
        halo(c,0,0,67,fire,.7);
        for(let i=0;i<(low?5:14);i++){
            const q=noise(seed+i)*2-1, y=-(40+noise(i+seed+45)*115)*(1+.17*Math.sin(time*26+i));
            const x=q*23;
            path(c,[x-6,4,x*.78-4,-38,x*.45+Math.sin(time*19+i)*6,y,x+4,-27,x+5,3],i%3===0?'#ffe66a8c':fire+'77');
            const f=(time*2.8+noise(i+seed+55))%1;
            path(c,[q*(26+23*f),-f*178,q*(26+23*f)-1,-f*178+10-8*f],null,i%2?'#ffd888':fire,2.4*(1-f));
        }
        c.globalCompositeOperation='source-over';
        c.rotate(time*4+seed); const rock=[];
        for(let i=0;i<10;i++){const a=tau*i/10,l=19+noise(seed+i)*6;rock.push(Math.cos(a)*l,Math.sin(a)*l);}
        path(c,rock,'#481721','#ffdc67',3);
        for(let i=0;i<10;i++){
            const j=i*2,k=(j+2)%20;
            path(c,[rock[j],rock[j+1],rock[k],rock[k+1],-4,4],['#711f1a','#311321','#a83218','#451823','#27131f'][i%5],i%3?'#ff6429':'#ffcb53',1.1);
        }
        path(c,[-12,3,-9,-10,6,-13,15,0,6,11,-6,9],'#37172a','#ff8b3b',1.5);
        c.restore();
    }
    function target(c,z,t,hostile=false,low=false){
        const radius=z.radius*(z.supernovaPrimed?1.85:1);
        const color=hostile?'#ff4266':z.color||'#ffb344';
        c.save();c.translate(z.x,z.y);
        // Gentle warnings while a staggered volley is still high in the sky.
        if (!hostile) c.globalAlpha*=.28+.72*unit((.69-z.timer)/.49);
        if(low&&!hostile){
            ring(c,radius,color+'b8',1.5);ring(c,radius*(1-t),color+'85',1.1);
            c.restore();return;
        }
        halo(c,0,0,radius,color,.12+t*.14);
        c.rotate(t*.8);
        ring(c,radius,color,1.6);
        ring(c,radius*(1-t),color+'b0',1);
        for(let i=0;i<8;i++){
            c.rotate(tau/8);
            ring(c,radius*.92,color,2,.05,.22);
            path(c,[-4,-radius-4,0,-radius+6,4,-radius-4],null,color,2);
        }
        c.restore();
    }
    function fall(c,z,t,h,hostile,low,reduced){
        const sword=z.sky==='sword', spear=z.sky==='spear';
        const seed=z.seed??Math.abs(Math.floor(z.x*.43+z.y*.73));
        const angle=spear?.22:sword?0:(.24+noise(seed)*.32)*(seed%3?1:-1);
        const altitude=(reduced?125:Math.min(h*.73,580))*(1-t*t*.7-t*.3);
        const size=(sword?17:Math.min(34,Math.max(16,z.radius*.24)))*(.57+.5*t);
        c.save(); c.translate(z.x,z.y);
        c.save();c.globalAlpha*=unit((t-.17)*1.7);c.scale(1,.44);disk(c,0,0,size*1.1,'#00000088');c.restore();
        c.rotate(angle); c.translate(0,-altitude);
        c.globalAlpha*=unit(t*6);
        if(z.sky==='gold')E.ClassArt.gold(c,size*(z.radius>200?2.6:1.35),t,low);
        else if(spear){
            c.rotate(Math.PI/2);c.scale(1.16,1.16);
            E.ClassArt.spear(c,'daybreak_pike',t,low,true);
        }
        else if(sword){halo(c,0,-43,65,'#ff8526',.62);blade(c,size,z.color||'#ff5d2b');}
        else meteor(c,size,t,seed,hostile,low);
        c.restore();
    }
    function air(c,e){
        const low=e.particles.reducedEffects, reduced=e.settings.reducedMotion;
        function draw(z,hostile) {
            if(z.waiting)return;
            if(z.sun){E.SkyCombat.shaft(c,z,e);return;}
            if(z.kind!=='meteor' && !z.sky) return;
            if (Math.abs(z.x-e.camX)>e.viewWidth*.5+380 || Math.abs(z.y-e.camY)>e.viewHeight*1.6) return;
            const flight=Math.min(z.maxTimer,z.sky==='sword'?.6:.8);
            if (z.timer>flight) return;
            const t=unit(1-z.timer/flight);
            c.save();if(!hostile)c.globalAlpha=z.arena?e.settings.arenaEffectOpacity??.75:e.settings.playerSkillOpacity??.85;
            fall(c,z,t,e.viewHeight,hostile,low,reduced);
            c.restore();
        }
        for(const z of e.weaponSystem.zones)draw(z,false);
        for(const z of e.enemyHazards)draw(z,true);
    }
    function aura(c,z,time,low){
        const voidWell=z.kind==='black_hole'||z.kind==='enemy_black_hole';
        const toxin=z.kind==='venom';
        const r=z.radius;
        const color=voidWell?'#bb7dff':toxin?'#aceb5e':'#ff813b';
        c.save();c.translate(z.x,z.y);
        if(toxin && z.weaponId==='briar_seed')c.globalAlpha*=.55;
        if(low&&!voidWell){
            disk(c,0,0,r,toxin?'#8ef43f16':'#ff642019');
            ring(c,r,color+'96',1.6);
            c.rotate(.31*time+z.x);
            for(let k=0;k<3;k++){c.rotate(tau/3); ring(c,r*.86,color+'67',3,.09,.45);}
            c.restore();return;
        }
        const g=c.createRadialGradient(0,0,1,0,0,r);
        g.addColorStop(0,voidWell?'#070414f5':color+'16');g.addColorStop(.8,color+'43');g.addColorStop(1,color+'10');
        disk(c,0,0,r,g);ring(c,r,color+'a0',1.4);
        if(voidWell){
            c.rotate(.34);c.scale(1,.62);
            for(let i=0;i<6;i++){
                c.rotate(tau/6);
                const f=(i/6+time*.8)%1;
                ring(c,r*(1-f*.8),i%2?'#906fffbb':'#f7ceffb0',1+4*f,time*3,time*3+1.7);
            }
            halo(c,0,0,r*.52,color,.67);disk(c,0,0,r*.22,'#090316');ring(c,r*.23,'#ead3ff',2);
        }else{
            for(let i=0;i<(low?7:22);i++){
                const a=i*2.4,d=r*Math.sqrt(noise(i+z.x))*.93;
                const f=(time*(toxin?.65:1.7)+noise(i+z.y))%1;
                const x=Math.cos(a)*d,y=Math.sin(a)*d-f*(toxin?14:26);
                c.save();c.translate(x,y);c.globalAlpha*=Math.sin(f*Math.PI);
                if(toxin){ring(c,2+6*f,color,1.6);disk(c,-2,-2,1.4,'#ecffd7');}
                else{
                    const len=10+12*noise(i+z.y);
                    path(c,[-5,0,2,-len*.55,Math.sin(i+time*5)*6,-len,6,-6,2,2],'#ff5622ca');
                    path(c,[-3,0,1,-len*.5,3,0],'#ffe17b');
                }
                c.restore();
            }
        }
        c.restore();
    }
    function impact(c,z,low,dim){
        const t=unit(1-z.life/z.maxLife), r=z.radius;
        const cold=z.style==='ice', blood=z.style==='blood', star=z.style==='star', fire=z.style==='fire';
        const color=z.color;
        c.save();c.translate(z.x,z.y);
        c.globalAlpha*=1-t*t;
        if(!dim&&!low)halo(c,0,0,r*(.35+t*.95),color,(1-t)**2*.88);
        if (fire && !dim) {
            const u=unit(t*2.6);
            c.save();c.globalAlpha*=(1-u);
            const blast=r*(.1+.47*Math.sin(u*Math.PI/2));
            disk(c,0,0,blast,'#ff8923a3');
            disk(c,0,0,blast*.57,'#fff7bd');
            ring(c,blast*1.3,'#ffda80',3);
            c.restore();
        }
        const n=low?7:16;
        const base=c.globalAlpha;
        for(let i=0;i<n;i++){
            const a=i*tau/n+noise(i+z.x)*.18, f=noise(i+z.y);
            const dist=r*(.5+f*.5)*(blood?1-t:1-(1-t)**3);
            c.save(); c.rotate(a);
            if(fire){
                c.globalAlpha=base*unit(1.6-2*t);
                path(c,[0,0,1,dist*.36,7,dist*.47,3,dist*.53,12,dist*.84],null,'#ff8030',1.2+f*1.7);
            }
            c.translate(0,dist);
            if(cold){
                const length=Math.min(95,r*.48)*(.65+.48*f)*unit(t*7);
                path(c,[-8,0,2,-length,9,-7,0,9],'#399cded6','#b0f7ff',1.5);
                path(c,[2,-length,3,0,-5,1],'#ecffff');
            }else if(star||blood){
                path(c,[-3,0,0,-27,3,0,0,10],color);disk(c,0,0,1.8,'#fff7c4');
            }else{
                c.rotate(f*5+7*t);
                path(c,[-4,-3,4,-5,7,2,-3,6],'#39172a',color,2);
                path(c,[-2,3,0,-14,3,4],'#ffe9a1');
            }
            c.restore();
        }
        c.restore();
    }
    function bolt(c,k){
        const f=k.life/k.maxLife;
        c.save();c.translate(k.x,k.y);
        const pts=[0,0],seed=(k.x+k.y)|0;
        for(let i=1;i<=13;i++){
            const x=(noise(seed+i)-.55)*k.width*2.3, y=-k.height*i/13;
            pts.push(x,y);
            if(i%3===0)path(c,[x,y,x+40,y+23,x+29,y+39,x+79,y+65],null,k.color+'ae',1.5*f);
        }
        c.globalAlpha*=f; c.lineJoin='round';
        path(c,pts,null,k.color+'43',k.width*.7*f);
        path(c,pts,null,k.color,k.width*.24*f);
        path(c,pts,null,'#fffffb',2.7*f);
        halo(c,0,0,k.width*1.7,k.color,.85*f);
        c.restore();
    }
    E.SpellArt={target,air,aura,impact,bolt,halo,ring,path,disk};
})(window.Eclipse);

