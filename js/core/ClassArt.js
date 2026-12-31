/* Original Canvas art. Weapon tips are the collision anchors. The shaft,
 * tassels, ground shadows, afterimages and runes are visual only. */
(function(E){
    'use strict';
    const {disk,path,halo,ring}=E.SpellArt, tau=Math.PI*2;
    const ease=t=>1-(1-t)**3;
    function star(c,x,y,r,ink) {
        path(c,[x-r,y,x-r*.17,y-r*.21,x,y-r*1.42,x+r*.19,y-r*.17,x+r,y,x+r*.18,y+r*.19,x,y+r*1.42,x-r*.15,y+r*.22],ink);
    }
    function spear(c,id,t,low,flying){
        const blood=id==='blood_spear', magnetic=id==='magnetic_spear';
        const edge=blood?'#ff5073':magnetic?'#70edff':'#ffe396';
        const deep=blood?'#9d103b':magnetic?'#2475df':'#dd7b19';
        const glow=blood?'#ff2354':magnetic?'#42bcff':'#ffb834';
        c.save();
        c.lineJoin='round';
        if(flying&&!low){
            const g=c.createLinearGradient(-166,0,-14,0);
            g.addColorStop(0,glow+'00');g.addColorStop(.8,glow+'65');g.addColorStop(1,edge+'b0');
            path(c,[-167,0,-58,-4,-22,-5,1,0,-22,4,-62,5],g);
            halo(c,-18,0,25,glow,.6);
            const bend=Math.sin(t*31)*4;
            for(let k of [-1,1]){
                path(c,[-19,k*4,-45,k*7,-83,k*6+bend,-123,k*7],null,edge+'80',1);
                if(magnetic)path(c,[-19,k*3,-40,k*10,-46,k*6,-56,k*13,-73,k*6,-90,k*10],null,'#87ecff',1.7);
            }
        }
        // Narrow metal shaft, wrapped grip and counterweight.
        path(c,[-94,-2.5,-18,-2.5,-18,2.5,-94,2.5],'#311e2c','#100d1b',1.6);
        c.fillStyle=deep;c.fillRect(-94,-2,75,3);
        c.fillStyle=edge;c.fillRect(-94,-2,75,1.25);
        c.fillStyle='#241f39';c.fillRect(-70,-2,23,4);
        for(let i=0;i<6;i++)path(c,[-70+i*4,1.6,-67+i*4,-1.6],null,edge,1.3);
        path(c,[-103,0,-91,-3.5,-85,0,-91,3.5],deep,edge,1.25);
        if(flying&&!low) {
            for(const d of [-1,1]){
                const f=Math.sin(t*23+d)*3;
                path(c,[-28,0,-39,d*8,-53,d*9+f,-70,d*13-f,-57,d*5+f,-40,d*4],blood?'#ff2457':magnetic?'#2594ff':'#ff8040');
            }
        }
        // Each spear has its own socket and silhouette.
        if(magnetic) {
            for(const s of [-1,1])path(c,[-31,s*2,-25,s*9,-13,s*10,-5,s*6,-20,s*6,-24,s*2],deep,edge,1.25);
            path(c,[-27,0,-15,-4.5,4,0,-15,4.5],edge,'#1472bb',1.3);
            path(c,[-24,0,-16,-2,1,0,-16,2],'#ffffff');
        }else{
            if(blood){
                for(const s of [-1,1])path(c,[-21,s*1,-30,s*10,-18,s*7,-10,s*3],deep,edge,1.15);
            }else{
                path(c,[-34,-10,-26,-6,-23,-1,-23,1,-26,6,-34,10,-29,0],deep,edge,1.4);
            }
            path(c,[-29,0,-20,-6,5,0,-20,6],edge,'#522234',1.5);
            path(c,[-28,0,-20,-5,4,0],'#fff9dc');
            path(c,[-25,0,-20,4.6,3,0],deep);
            path(c,[-22,0,-18,-2,-6,0,-18,2],blood?'#c9033e':'#ffb334');
        }
        for(const x of [-86,-74,-46,-34,-30]){c.fillStyle=edge;c.fillRect(x,-3,2,6);}
        disk(c,-26,0,3.4,deep);disk(c,-26,0,1.7,'#fff9e3');
        if(flying&&!low)star(c,-4,0,2.5+1.3*Math.sin(t*38),'#fffaff');
        c.restore();
    }
    function pin(c,z,id,time,low){
        const col=id==='magnetic_spear'?'#5ad4ff':'#ffcf70';
        c.save();c.translate(z.x,z.y);
        c.globalAlpha*=Math.min(1,z.life*2);
        c.save();c.scale(1,.42);disk(c,0,0,18,'#080a16aa');ring(c,17,col,1.6);
        ring(c,23,col,2,time*3,time*3+2.1);c.restore();
        if(!low)halo(c,0,0,23,col,.35);
        c.rotate(Math.PI/2+(id==='magnetic_spear'?-.18:.28*Math.cos(z.angle)));
        c.scale(.62,.78);spear(c,id,time,true,false);c.restore();
    }
    /** Tờ tiền; turn là độ nghiêng khi bay (−1..1) */
    function note(c,k,turn=1){
        c.save();c.scale(k,k*(.35+.65*Math.abs(turn)));
        path(c,[-14,-7.5,14,-7.5,14,7.5,-14,7.5],'#4fc878','#0f3a22',1.4);
        path(c,[-11,-5,11,-5,11,5,-11,5],null,'#c9ffd6',1);path(c,[-11,5,-11,-5],null,'#c9ffd6',1);
        disk(c,0,0,3.6,'#eafff0');path(c,[1.6,-2,-1.4,-1,1.4,1,-1.6,2],null,'#1d7a43',1.2);
        c.restore();
    }
    function coin(c,x,y,r,turn=1){
        c.save();c.translate(x,y);c.scale(.25+.75*Math.abs(turn),1);
        disk(c,0,0,r,'#9a6410');disk(c,0,0,r*.86,'#ffcf3f');ring(c,r*.58,'#fff0a8',1.2);
        path(c,[0,-r*.42,0,r*.42],null,'#a86f12',1.8);c.restore();
    }
    /** Thỏi vàng ba mặt, tâm ở giữa */
    function gold(c,s,t,low){
        if(!low){halo(c,0,0,s*2.4,'#ffcf3f',.6);path(c,[-s*.9,0,0,-s*5,s*.9,0],'#ffe68a55');}
        c.rotate(Math.sin(t*5)*.25);
        path(c,[-s*1.25,s*.6,-s*.85,-s*.35,s*.85,-s*.35,s*1.25,s*.6],'#f0ab1f','#6b430a',2);
        path(c,[-s*.85,-s*.35,-s*.6,-s*.72,s*.6,-s*.72,s*.85,-s*.35],'#ffe88f','#6b430a',1.6);
        path(c,[-s*.7,s*.36,-s*.52,-s*.1,s*.52,-s*.1,s*.7,s*.36],'#ffcf3f','#b87c14',1.3);
    }
    function projectile(c,p,low){
        const t=p.maxLife-p.life;
        if(p.shape==='spear'){
            spear(c,p.weaponId,t,low,true);return;
        }
        if(p.shape==='bullet'){
            if(p.distTraveled<44)return; // Còn nằm trong nòng súng
            const r=p.radius,hot=p.explodeRadius>0;
            if(!low)path(c,[-r*7,0,-2,-r*.5,r,0,-2,r*.5],hot?'#ff6a2c88':'#ffd27a77');
            path(c,[-r*1.5,-r*.38,r*.5,-r*.38,r*1.3,0,r*.5,r*.38,-r*1.5,r*.38],hot?'#ff9a4c':'#e9b75c','#fff3cf',.8);
            return;
        }
        if(p.shape==='cash'){
            c.rotate(Math.sin(t*13)*.35);note(c,1,Math.cos(t*17));return;
        }
        if(p.shape==='coin'){
            if(!low)path(c,[-34,0,-4,-6,-4,6],'#ffcf3f66');
            coin(c,0,0,8,Math.cos(t*16));return;
        }
        if(p.shape==='kunai'){
            const spin=p.homing?0:Math.sin(t*20)*.08;c.rotate(spin);
            if(!low)path(c,[-40,0,-6,-3,-6,3],'#ff3b4e77');
            path(c,[-14,-1.3,-3,-1.3,-3,1.3,-14,1.3],'#6b2230');
            path(c,[-4,0,1,-4.2,14,0,1,4.2],'#2c2f42','#ff8a94',1.2);
            path(c,[1,-3,13,0,1,0],'#cfd6e6');
            c.save();c.translate(-16,0);ring(c,2.6,'#cfd6e6',1.4);c.restore();
            return;
        }
        if(p.shape==='crow'){
            const flap=Math.sin(t*26)*7;
            for(const s of [-1,1])path(c,[4,0,-3,s*(9+flap),-11,s*(15+flap),-8,s*7,-13,s*6,-6,0],'#0d0a14','#8f2437',1.1);
            path(c,[-13,-2.5,-6,-3,5,-2.5,10,0,5,2.5,-6,3,-13,2.5],'#15101d','#8f2437',1);
            path(c,[9,-1.2,14,0,9,1.2],'#d8a24a');disk(c,6,-1,1.1,'#ff3b4e');
            return;
        }
        if(p.shape==='katon'){
            if(!low){halo(c,0,0,34,'#ff7a2e',.8);path(c,[-52,0,-10,-13,-10,13],'#ff5a1f88');}
            disk(c,0,0,15,'#ff6a22');disk(c,2,0,10,'#ffb347');disk(c,4,0,5,'#fff3c4');
            return;
        }
        if(p.shape==='seed'){
            if(!low)halo(c,0,0,13,'#97ef46',.62);
            path(c,[-31,0,-8,-5,4,-3,9,0,4,4,-7,5],'#57972ebf');
            path(c,[-12,0,-2,-5,9,0,0,5],'#b3f85e','#31662f',1.5);
            path(c,[-8,0,3,-2,8,0,1,2],'#fff9c2');
            return;
        }
        if(p.shape==='clock'){
            path(c,[-35,0,-6,-4,8,0,-6,4],'#ba9fff90');
            path(c,[-9,0,0,-5,10,0,0,5],'#7b42c1','#ffdafe',1.7);
            star(c,0,0,4,'#ffffff');return;
        }
        // Curved twin blades with a bright cutting edge and a fading return trail.
        const col=p.returning?'#e1a6ff':'#ff4c9b';
        const r=p.radius;
        if(!low){
            const grad=c.createLinearGradient(-65,0,5,0);
            grad.addColorStop(0,col+'00');grad.addColorStop(1,col+'a6');
            path(c,[-74,0,-20,-r*.53,5,-r*.75,5,r*.75,-24,r*.4],grad);
            halo(c,0,0,22,col,.42);
        }
        c.rotate(.47*Math.cos(14*t));
        c.beginPath();c.moveTo(-r*.9,-r*1.25);
        c.quadraticCurveTo(1.55*r,0,-r*.9,r*1.25);
        c.quadraticCurveTo(.43*r,0,-r*.9,-r*1.25);
        c.fillStyle=col;c.fill();c.lineWidth=1.7;c.strokeStyle='#fff1fa';c.stroke();
        star(c,r*.22,0,r*.34,'#fffcec');
    }
    function totem(c,t,active,time,low){
        const elder=t.elder,ink=elder?'#ffdf72':active?'#d8ff79':'#aaf965',fire=t.flash/.21;
        const h=low?1:ease(Math.min(1,t.age/.22));
        c.save();c.translate(t.x,t.y);
        const size=elder?1.45:1;c.scale(size,size);
        c.save();c.scale(1,.43);
        disk(c,0,0,27,'#071c18ca');ring(c,25,'#85c06388',1.4);
        ring(c,25,ink,2,-Math.PI/2,tau*Math.max(0,t.life/t.total)-Math.PI/2);
        if(active){c.rotate(time*2);for(let i=0;i<4;i++){c.rotate(Math.PI/2);ring(c,31,ink,2,.26,.95);}}
        c.restore();
        c.scale(1,h);
        if(!low)halo(c,0,-23,35,ink,.25+.28*fire);
        // Roots, carved basalt plinth, leaf-crowned wooden mask.
        for(const s of [-1,1]){
            c.save();c.scale(s,1);
            path(c,[3,-12,17,-6,27,1,17,-1,14,5,4,0],'#60462c','#150f18',1.6);
            path(c,[6,-9,17,-4,23,-1],null,'#dda865',1.6);
            path(c,[8,-7,17,-15,24,-15,21,-10,16,-8],'#729a3d','#b8ee6d',1.2);
            c.restore();
        }
        path(c,[-13,-1,-15,-8,-10,-12,-11,-29,10,-29,10,-13,15,-8,12,0],'#382939','#140f1d',2);
        path(c,[-10,-11,0,-6,10,-11,7,-5,0,-2,-8,-6],'#c99251');
        path(c,[-7,-26,-6,-12,0,-9,6,-12,7,-26],'#295544');
        path(c,[0,-22,3,-17,0,-11,-3,-17],ink);
        c.translate(0,-30+(low?0:Math.sin(time*4+t.x)*1.6)+fire*3);
        for(const side of [-1,1]){
            c.save();c.scale(side,1);
            const grow=low?0:Math.cos(time*4+side)*2;
            path(c,[6,-5,15,-10,17,-24+grow,22,-14,18,-5,10,2],'#563524','#d99949',1.75);
            path(c,[8,-5,12,-18+grow,18,-23+grow,16,-14,12,-7],'#87ce55',ink,1);
            path(c,[8,0,19,-6,24,-3,16,3,11,4],'#4e973f','#abd669',1.4);
            c.restore();
        }
        path(c,[-15,-9,0,-16,15,-9,12,8,0,16,-12,8],'#644229','#130e19',2.2);
        path(c,[-13,-8,0,-12,13,-8,11,2,0,11,-11,2],'#15252a','#d09e4a',1.7);
        path(c,[-12,-6,0,-3,12,-6,8,0,0,4,-8,0],ink);
        path(c,[0,-5,3,-1,0,4,-3,-1],'#1c3217');
        path(c,[-6,7,0,10,6,7,0,14],'#d1a364');
        if(elder)path(c,[-11,-20,-5,-16,0,-26,5,-16,11,-20,8,-12,0,-9,-8,-12],'#cf822a',ink,1.4);
        if(fire>0)halo(c,0,-2,21,ink,fire*.95);
        c.rotate(t.aim);star(c,19,0,2+fire*5,ink);c.restore();
    }
    function effect(c,z,g,low){
        const t=1-z.life/z.maxLife,f=1-t, a=z.angle||0;
        c.save();c.translate(z.x,z.y);
        c.globalAlpha*=Math.min(1,f*2.1);
        if(z.style==='chainspear'){
            c.rotate(a);
            const d=z.r*(t<.45?ease(t/.45):1-.35*(t-.45)/.55);
            for(let x=14;x<d-26;x+=11){
                const y=Math.sin(x*.05+t*9)*5*(1-t);
                c.save();c.translate(x,y);c.scale(1,x%22<11?.55:.9);ring(c,4.2,'#aebbb4',1.8);c.restore();
            }
            c.translate(d-20,0);
            if(!low)halo(c,0,0,26,'#7dffb0',.55);
            path(c,[-16,-3,2,-3,2,3,-16,3],'#6b3f2a','#141a17',1.2);
            path(c,[0,-5,9,-10,7,-3,30,0,7,3,9,10,0,5],'#dbe7de','#1b2620',1.5);
            path(c,[4,0,26,0],null,'#7dffb0',1.6);
        }else if(z.style==='staff'){
            const spin=a+tau*1.25*ease(t),l=z.r/3.1;
            c.globalAlpha*=.95;
            for(const d of [0,Math.PI]){
                c.save();c.rotate(spin+d);c.translate(8,0);
                for(let i=0;i<3;i++){
                    path(c,[0,-4,l-9,-4,l-9,4,0,4],'#b8342f','#2a0c0c',1.4);
                    path(c,[2,-2.4,l-11,-2.4],null,'#ff9a84',1.3);
                    path(c,[0,-4.5,5,-4.5,5,4.5,0,4.5],'#e2c06a');path(c,[l-14,-4.5,l-9,-4.5,l-9,4.5,l-14,4.5],'#e2c06a');
                    // Khớp xích: đốt sau xoay quanh đầu mút của đốt trước
                    c.translate(l-9,0);
                    if(i<2){path(c,[0,0,9,0],null,'#c9d3cc',2.4);c.translate(9,0);c.rotate(-.24*f);}
                }
                c.restore();
            }
            if(!low)ring(c,z.r*.95,'#ff8a74',5*f,spin-1.5,spin);
        }else if(z.style==='rush'){
            c.rotate(a);const full=z.n>=6,col=full?'#7dffb0':'#dcebdd';
            path(c,[-12,0,z.r*.55,-13*f-1,z.r,0,z.r*.55,13*f+1],col+'66');
            path(c,[0,0,z.r,0],null,col,(full?6:3.5)*f+.5);path(c,[0,0,z.r,0],null,'#ffffff',1.6*f+.3);
            for(let i=0;i<=z.n;i++){
                const x=z.r*(i+1)/(z.n+2),k=i%2?1:-1;
                path(c,[x-20,k*22*ease(t)+6*k,x+20,-k*22*ease(t)-6*k],null,col,2*f+.3);
            }
        }else if(z.style==='assassin'){
            const ghost=g.sprites.get('class_null_hunter'),r=z.r;
            if(ghost&&!low){
                c.save();c.globalAlpha*=.75;c.translate(-Math.cos(a)*34*f,-Math.sin(a)*34*f);
                c.scale(Math.cos(a)<0?-1:1,1);c.drawImage(ghost,-23,-25,46,46);c.restore();
            }
            c.rotate(a+z.flip*.8);
            path(c,[-r*1.05,0,0,-6*f-1,r*1.05,0,0,6*f+1],'#f4fff6');
            path(c,[-r*1.05,0,r*1.05,0],null,'#7dffb0',2.5*f);
        }else if(z.style==='cash'){
            const n=low?9:26;ring(c,z.r*ease(t),'#ffcf3f',5*f);
            for(let i=0;i<n;i++){
                const d=z.r*ease(Math.min(1,t*1.5))*(.25+.75*((i*37)%23)/23);
                c.save();c.rotate(i*2.4);c.translate(d,0);c.rotate(i+t*5);
                if(i%3)note(c,.8,Math.cos(t*15+i));else coin(c,0,0,6.5,Math.cos(t*13+i));c.restore();
            }
        }else if(z.style==='aura'){
            for(let i=0;i<3;i++)ring(c,z.r*ease(Math.min(1,t*(1+i*.35))),i%2?'#7dffb0':'#e8f5ea',5*f);
        }else if(z.style==='eye'){
            const r=z.r*(.7+.3*ease(Math.min(1,t*3))),open=Math.min(1,t*5);
            c.scale(1,open);
            if(!low)halo(c,0,0,r*1.3,'#ff2238',.5);
            c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(0,-r*.95,r,0);c.quadraticCurveTo(0,r*.95,-r,0);
            c.fillStyle='#1a0a10dd';c.fill();c.lineWidth=Math.max(1.5,r*.035);c.strokeStyle='#ff5a68';c.stroke();
            disk(c,0,0,r*.42,'#d0142c');ring(c,r*.42,'#2a0208',r*.05);disk(c,0,0,r*.1,'#120106');
            c.rotate(t*5);for(let i=0;i<3;i++){c.rotate(tau/3);tomoe(c,r*.26,0,r*.085,'#120106');}
        }else if(z.style==='feathers'){
            for(let i=0;i<14;i++){
                c.save();c.rotate(i*2.4);c.translate(18+(40+i*5)*ease(t),0);c.rotate(t*6+i);
                path(c,[-7,0,0,-2.6,8,0,0,2.6],'#110c18','#9c2a3e',1);c.restore();
            }
        }else if(z.style==='cut'){
            const dx=z.x0-z.x,dy=z.y0-z.y,l=Math.hypot(dx,dy);
            const col=z.ult?'#d08aff':'#ff4d96',r=z.last?89:64;
            if(l>18&&low){path(c,[dx,dy,0,0],null,'#ff91c4',2.4*f);}
            if(l>18&&!low){
                const ox=-dy/l*z.flip,oy=dx/l*z.flip;
                // A ribbon connects the previous silhouette and the next cut.
                for(const [w,k] of [[13,col+'33'],[5,col+'93'],[1.6,'#ffebff']]){
                    c.beginPath();c.moveTo(dx,dy);
                    c.quadraticCurveTo(dx*.5+ox*43,dy*.5+oy*43,0,0);
                    c.strokeStyle=k;c.lineWidth=w*f;c.stroke();
                }
            }
            const ghost=g.sprites.get('class_razor_dancer');
            if(ghost&&(!low||t<.39)){
                const len=17+ease(t)*57;
                c.save();c.globalAlpha*=f*.86;c.translate(Math.cos(a)*len,Math.sin(a)*len);
                c.globalCompositeOperation='lighter';
                c.transform(Math.cos(a)<0?-1:1,0,-.25,1,0,0);
                c.drawImage(ghost,-25,-27,50,50);c.restore();
            }
            c.rotate(a+z.flip*.36);
            c.scale(1,z.flip);
            const blend=c.createLinearGradient(-r,0,r,0);
            blend.addColorStop(0,col+'00');blend.addColorStop(.54,col);blend.addColorStop(1,'#ff85bf33');
            c.beginPath();c.moveTo(-r,-32);c.quadraticCurveTo(0,24*f,r,-23);
            c.quadraticCurveTo(0,52*f,-r,-32);c.fillStyle=blend;c.fill();
            c.beginPath();c.moveTo(-r,-32);c.quadraticCurveTo(0,48*f,r,-23);
            c.strokeStyle='#fff2fc';c.lineWidth=2.8*f;c.stroke();
            path(c,[-r*.76,23,r*.82,-26],null,col,6*f);
            path(c,[-r*.75,23,r*.82,-26],null,'#fff7ec',2*f);
            star(c,0,0,17*f,'#fff6ce');
            if(z.last||!low){
                for(let i=0;i<8;i++){c.rotate(tau/8);star(c,r*ease(t),i%2?8:-6,3.3*f,i%2?col:'#ffe1e9');}
            }
        }else if(z.style==='dash'){
            c.rotate(a);const d=130*ease(t);
            path(c,[0,0,d,-11,d,11],'#f538914e');
            for(let i of [-4,4])path(c,[0,i,d,i*1.4],null,'#ffbfed',2*f);
        }else if(z.style==='pierce'||z.style==='recall'){
            c.rotate(a);const col=z.color||'#ffca61';
            path(c,[-31,0,54,0],null,col,4*f);
            for(let i of [-1,1])path(c,[8,0,-17,i*17*ease(t)],null,'#ffead2',2*f);
            star(c,3,0,9*f,'#fff7df');
        }else if(z.style==='root'){
            const d=z.r*ease(t);
            c.globalAlpha*=.56*f;
            for(let i=0;i<7;i++){
                c.rotate(tau/7);const v=i%2?15:-14;
                path(c,[0,-3,d*.57,v-4,d*.74,v*1.5,d,0,d*.59,v+4,0,4],'#466d3390','#9fdf73',1.4);
                path(c,[d*.64,v,d*.58,v*2.4,d*.73,v*.95],'#bdf47d');
            }
        }else if(z.style==='surge'||z.style==='ripple'){
            const d=(z.r||49)*ease(t);
            for(let k=0;k<5;k++){c.rotate(tau/5);ring(c,d,'#6cf6df',6*f,.02,1.15);ring(c,d*.87,'#dcfcff',2*f,.19,1.23);}
        }
        c.restore();
    }
    function tomoe(c,x,y,r,ink){
        disk(c,x,y,r,ink);
        c.beginPath();c.moveTo(x+r,y);c.quadraticCurveTo(x+r*1.3,y+r*1.9,x-r*.7,y+r*2.2);
        c.quadraticCurveTo(x+r*.3,y+r*1.3,x-r*.4,y+r*.6);c.fillStyle=ink;c.fill();
    }
    function blackFlame(c,f,r,time,low){
        c.save();c.translate(f.x,f.y);
        c.globalAlpha*=Math.min(1,f.life*2);
        c.save();c.scale(1,.5);disk(c,0,8,r,'#05020a88');ring(c,r,'#b3203c88',1.5);c.restore();
        if(!low)halo(c,0,-8,r*.95,'#c4163a',.4);
        // Lớp ngoài viền đỏ, lõi đen tuyền, để lửa đen vẫn nổi trên nền tối
        const n=low?5:9;
        for(let i=0;i<n;i++){
            const k=(i/(n-1)-.5)*2,x=k*r*.62;
            const h=r*(1.15-.55*Math.abs(k))*(.8+.25*Math.sin(time*9+i*2.1+f.x*.01)),w=r*.2;
            const sway=Math.sin(time*6+i*1.7)*r*.11;
            c.beginPath();c.moveTo(x-w,8);c.quadraticCurveTo(x-w*1.2,-h*.4,x+sway,-h);
            c.quadraticCurveTo(x+w*1.3,-h*.35,x+w,8);c.closePath();
            c.fillStyle='#08040df0';c.fill();c.lineWidth=1.5;c.strokeStyle=i%2?'#e0294b':'#7d2a8c';c.stroke();
        }
        c.restore();
    }
    function guardian(c,s,p,time,low){
        const fade=Math.min(1,s.left*2,(5-s.left)*4+.15),lean=s.swing>0?Math.sin(s.swing/.3*Math.PI)*.3:0;
        const flip=Math.cos(s.angle)<0?-1:1;
        c.save();c.translate(p.x,p.y+16);c.globalAlpha*=fade*.8;
        if(!low)halo(c,0,-45,120,'#ff2a3e',.4);
        c.scale(flip,1);c.rotate(lean*.5);
        // Thân và vai giáp bán trong suốt
        path(c,[-46,8,-60,-38,-44,-78,-18,-88,18,-88,44,-78,60,-38,46,8],'#d61d3438','#ff5264',2.5);
        for(let i=0;i<4;i++)for(const d of [-1,1]){
            c.beginPath();c.moveTo(0,-68+i*17);c.quadraticCurveTo(d*44,-72+i*17,d*(43-i*3),-48+i*17);
            c.lineWidth=4;c.strokeStyle='#ff6c78aa';c.stroke();
        }
        path(c,[0,-86,0,-4],null,'#ff8f96',4);
        for(const d of [-1,1])path(c,[d*40,-80,d*74,-72,d*70,-44,d*46,-52],'#a8122a88','#ff5264',2);
        // Mặt nạ chiến thần
        path(c,[-20,-88,-24,-116,-10,-132,10,-132,24,-116,20,-88,0,-78],'#8c0f2499','#ff6c78',2.4);
        for(const d of [-1,1]){path(c,[d*14,-128,d*30,-152,d*24,-118],'#ff4457aa');path(c,[d*4,-110,d*17,-116,d*15,-106],'#fff0c4');}
        path(c,[-11,-95,-5,-91,0,-95,5,-91,11,-95],null,'#ffd0d4',2);
        // Kiếm lửa
        c.translate(62,-52);c.rotate(-.9+lean*5);
        path(c,[-14,-3,8,-3,8,3,-14,3],'#4a0a16','#ff6c78',1.5);
        path(c,[8,-6,72,-9,112,0,72,7,8,6],'#ff3b4ecc','#ffd9b0',2);
        path(c,[14,-2,96,-1,70,2,14,2],'#fff0d0bb');
        c.restore();
    }
    function reticle(c,z,t){
        ring(c,z.radius,z.color,1.8);ring(c,z.radius*(1-t),z.color+'99',1.4);
        c.save();c.rotate(t*1.6);
        for(let i=0;i<4;i++){c.rotate(tau/4);path(c,[z.radius*.72,0,z.radius*1.05,0],null,'#fff0d6',2);}
        c.restore();
    }
    function rocket(c,z,t){
        c.translate(z.x,z.y);reticle(c,z,t);
        c.translate(120*(1-t),-430*(1-t));c.rotate(Math.atan2(430,-120));
        halo(c,-16,0,20,'#ff8a3a',.8);
        path(c,[-48,0,-14,-5,-14,5],'#ff9a45cc');
        path(c,[-15,-9,-6,-4,-6,4,-15,9],'#8c3b2c');
        path(c,[-14,-4.5,8,-4.5,17,0,8,4.5,-14,4.5],'#c8d6e2','#1b2433',1.4);
        path(c,[8,-4.5,17,0,8,4.5],'#e4553a');
    }
    function grenade(c,z,t){
        c.translate(z.x,z.y);reticle(c,z,t);
        c.translate(0,-26*Math.sin(Math.PI*Math.min(1,t*1.6)));c.rotate(t*7);
        disk(c,0,0,7,'#4d6350');ring(c,7,'#1a231c',1.5);
        path(c,[-3,-7,-3,-11,4,-11,4,-7],'#c9d3c4');
        disk(c,0,0,2.4,t*14%2<1?'#ff4b36':'#ffd9a0');
    }
    function gatling(c,m,p,low){
        c.save();c.translate(p.x,p.y+5);c.rotate(m.aim);
        if(Math.cos(m.aim)<0)c.scale(1,-1);
        const heat=m.overdrive>0||m.barrage?1:m.heat/100,kick=m.flash>0?-2:0;
        c.translate(9+kick,0);c.scale(1.12,1.12);
        path(c,[8,-7,22,-7,22,7,8,7],'#3a4656','#121824',1.5);
        path(c,[11,-7,14,-12,20,-12,20,-7],'#59697c','#121824',1.2);
        // Sáu nòng xếp vòng tròn; nòng ở mặt trước được vẽ sau cùng
        const barrels=Array.from({length:6},(_,i)=>m.barrel+i*tau/6).sort((a,b)=>Math.cos(a)-Math.cos(b));
        for(const a of barrels){
            const y=Math.sin(a)*5,near=(Math.cos(a)+1)/2;
            c.fillStyle='#141b27';c.fillRect(21,y-1.9,27,3.8);
            c.fillStyle=near>.5?'#b9cad9':'#6f8296';c.fillRect(21,y-1.2,27,2.4);
            if(heat>.05){c.fillStyle='rgba(255,84,32,'+(heat*.85).toFixed(2)+')';c.fillRect(33,y-1.2,15,2.4);}
        }
        for(const x of [25,42])path(c,[x,-7,x+3,-7,x+3,7,x,7],'#8a6a3a','#1b1720',1);
        if(m.flash>0){
            if(!low)halo(c,54,0,20,'#ffb648',.85);
            path(c,[48,-5,57,-3,72,0,57,3,48,5],'#ffd56e');path(c,[48,-2,62,0,48,2],'#fffbe8');
        }
        c.restore();
    }
    function render(c,g,alpha){
        const m=g.mastery,p=g.player;
        if(!m||(!p.classData.starfall && !m.effects.length))return;
        const low=g.particles.reducedEffects||g.settings.reducedMotion,time=g.survivalTime;
        c.save();c.globalAlpha=alpha;
        if(m.id==='raven_shinobi'){
            for(const f of m.flames)blackFlame(c,f,62*p.stats.areaOfEffect*.62,time,low);
            if(m.spirit)guardian(c,m.spirit,p,time,low);
        }
        if(m.id==='hon_heno'&&!p.dead&&m.cash>=10){
            // Xu xoay quanh người cho biết két đầy tới đâu
            const n=Math.floor(m.cash/12.5);
            for(let i=0;i<n;i++){const a=(low?0:time*2.2)+i*tau/n;coin(c,p.x+Math.cos(a)*36,p.y+Math.sin(a)*36,m.cash>=100?7:5,low?1:Math.cos(time*6+i));}
        }
        if(m.id==='hex_gunner'&&!p.dead)gatling(c,m,p,low);
        for(const pinData of m.pins)pin(c,pinData,'daybreak_pike',time,low);
        for(const z of m.effects)if(z.style==='root')effect(c,z,g,low);
        for(const t of m.totems)totem(c,t,m.garden>0,time,low);
        for(const n of m.novas){
            c.save();c.translate(n.x,n.y);
            const f=n.life/.67;c.rotate(time*3);
            halo(c,0,0,68,'#ff8a33',.8);
            for(let i=0;i<6;i++){
                c.rotate(tau/6);ring(c,n.r*f,'#ffba6a',3,.04,.75);
                path(c,[n.r*f,0,n.r*f*.46,26,0,0],null,'#ffdf7450',4);
            }
            star(c,0,0,20+14*(1-f),'#fffdd8');c.restore();
        }
        for(const k of m.clocks){
            c.save();c.translate(k.x,k.y);
            const r=k.r,f=k.life/2.2;
            disk(c,0,0,r,'#886af61c');ring(c,r,'#ac91ff',2);ring(c,r-6,'#ffe9ff',2,-tau*.25,tau*(f-.25));
            for(let i=0;i<12;i++){
                c.rotate(tau/12);path(c,[r*.82,0,r*.91,0],null,'#c6aaff',i%3?2:4);
            }
            c.rotate(-tau*f);path(c,[0,-r*.73,0,0,r*.45,0],null,'#ece0ff',2);
            disk(c,0,0,5,'#ffd677');
            for(let i=0;i<k.count;i++){
                c.rotate(tau/8);halo(c,r*.64,0,13,'#9261ff',.9);star(c,r*.64,0,7,'#f7dfff');
            }
            c.restore();
        }
        for(const z of m.effects)if(z.style!=='root')effect(c,z,g,low);
        if(m.charges>0){
            const col=p.classData.color;
            c.save();c.translate(p.x,p.y);c.rotate(low?0:time*2);
            for(let i=0;i<m.charges;i++){
                c.rotate(tau/(m.id==='razor_dancer'?5:m.id==='null_hunter'?6:3));
                if(!low)halo(c,36,0,12,col,.78);
                if(m.id==='starcaller')star(c,36,0,5.5,'#ffe893');
                else if(m.id==='null_hunter')path(c,[30,-2,38,-3,46,0,38,3,30,2],'#e4efe5','#4fae7b',1);
                else if(m.id==='raven_shinobi')tomoe(c,34,0,5.5,'#ff3b4e');
                else if(m.id==='razor_dancer')path(c,[34,-7,40,-1,36,7,32,1],col,'#ffdee9',1);
                else {ring(c,34,col,3,-.28,.27);disk(c,34,0,3,'#d5fff8');}
            }
            c.restore();
        }
        if(m.defenseTimer>0){
            c.save();c.translate(p.x,p.y);c.globalAlpha*=Math.min(1,m.defenseTimer*4);
            ring(c,178,'#98ffdd',2);c.rotate(time*2);
            for(let i=0;i<8;i++){c.rotate(tau/8);ring(c,175,'#71deff',6,.08,.52);}
            c.restore();
        }
        c.restore();
    }
    E.ClassArt={spear,projectile,render,pin,rocket,grenade,gold};
})(window.Eclipse);
