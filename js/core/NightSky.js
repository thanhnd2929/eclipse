/* The skyline is cached. Only shooting stars, embers and the corona animate. */
(function(E) {
    'use strict';
    const {disk,halo,path,ring}=E.SpellArt, tau=2*Math.PI;
    const hash=x=>{const n=Math.sin(x*37.673+270.325)*48397.784;return n-Math.floor(n)};
    function noise(x){
        const q=Math.floor(x);
        return hash(q)+(hash(q+1)-hash(q))*(x-q);
    }
    let layer=null;
    function paint(w,h){
        layer=document.createElement('canvas');
        layer.width=w;layer.height=h;
        const c=layer.getContext('2d');
        const sky=c.createLinearGradient(0,0,0,h);
        ['#090e22','#251e4b','#62336c','#d05667','#ff9967','#492a52','#090c1c'].forEach((v,i)=>sky.addColorStop([0,.25,.45,.58,.68,.83,1][i],v));
        c.fillStyle=sky;c.fillRect(0,0,w,h);
        for(let i=0;i<900;i++){
            const x=hash(2*i+8)*w,y=hash(i*7-11)*h*.64;
            c.globalAlpha=(.3+hash(3*i)*.68)*(1-y/h);
            c.fillStyle='#fff2d7';
            c.fillRect(x,y,1,1);
            if(i%47===1){c.fillRect(x-2,y,5,1);c.fillRect(x,y-2,1,5);halo(c,x,y,8,'#dfacff',.7);}
        }
        c.globalAlpha=1;
        const r=Math.min(h*.124,w*.102),x=w*.778,y=h*.298;
        halo(c,x,y,r*3.9,'#fe6337',.76);
        halo(c,x,y,r*1.6,'#ffab5e',.95);
        c.save();c.translate(x,y);
        for(let i=0;i<920;i++){
            c.rotate(tau/920);
            const size=r*(1.006+.15*hash(i)+.17*noise(i/31)*hash(354-i));
            path(c,[-1.8,r-1,0,size,2,r-1],i%6?'#ffd38027':'#fff0ab59');
        }
        ring(c,r,'#ffad47',8);
        disk(c,0,0,r+2,'#fff9c1');
        disk(c,-1,-1,r,'#120e23');
        ring(c,r-1,'#702a34',1.5);
        halo(c,r*.65,r*.75,r*.62,'#ff7121',.82);
        halo(c,r*.64,r*.76,r*.25,'#fff8b3',1);
        path(c,[r*.65-57,r*.76,r*.65,r*.76-1.5,r*.65+62,r*.76,r*.65,r*.76+1.5],'#ffebbdcd');
        c.restore();
        // Long cloud banks break up the horizon.
        for(let i=0;i<78;i++){
            const ax=hash(14+i*6)*w, ay=h*(.39+hash(83-i*3)*.29);
            const width=52+hash(326-i)*182;
            for(let j=-width;j<width;j+=3){
                const env=(1-Math.abs(j)/width);
                const v=Math.round(env*(2+noise(j/27+78*i)*9+noise(j/9+21*i)*4));
                c.fillStyle=i%4===0?'#ffa56a31':'#2815422f';
                c.fillRect(ax+j,ay-v,3,v);
                c.fillStyle='#ffae8009';c.fillRect(ax+j,ay,3,1);
            }
        }
        function castle(x,y,scale){
            c.save();c.translate(x,y);c.scale(scale,scale);
            const ink='#17152e',lit='#52314e';
            function tower(ox,oy,rad,sp){
                c.save();c.translate(ox,oy);
                c.fillStyle=ink;c.fillRect(-rad,0,rad*2,118);
                c.fillStyle=lit;c.fillRect(rad*.68,1,rad*.32,98);
                path(c,[-rad-3,1,-rad*.5,-sp*.36,0,-sp,rad*.6,-sp*.33,rad+3,1],ink);
                path(c,[0,-sp,rad*.6,-sp*.33,rad+3,1,rad*.66,1],lit);
                c.fillStyle=ink;c.fillRect(-.5,-sp-11,1,14);
                if(rad>8)path(c,[0,-sp-10,-10,-sp-12,-21,-sp-8,-13,-sp-8,-8,-sp-5,0,-sp-6],'#59203e');
                c.fillRect(-rad-1,4,rad*2+2,3);
                for(let k=0;k<9;k++){
                    c.fillStyle=k%4?'#f5915b':'#ffedab';
                    if(hash(k+ox)>.35)c.fillRect((k%3-1)*rad*.5,Math.floor(k/3)*10+11,1.5,4.6);
                }
                c.restore();
            }
            tower(-50,-31,7,26);tower(-31,-52,9,38);tower(30,-38,10,42);tower(0,-79,14,62);
            tower(-12,-35,8,34);tower(15,-29,7,30);tower(50,-21,6,21);
            c.fillStyle=ink;c.fillRect(-64,-8,122,57);
            for(let k=-61;k<61;k+=6)c.fillRect(k,-11,3,4);
            c.restore();
        }
        const stages=['#944260','#5f3158','#3b2249','#231939','#14152c','#090f21','#060916'];
        for(let k=0;k<stages.length;k++){
            const line=x=>h*(.565+.064*k+.17*(1-2*Math.abs(.5-x/w)) -
                .158*noise(x/167+k*67)-.094*noise(x/53+k*363)-.031*noise(x/11+123*k)-.012*noise(x/3-k*7));
            if(k===4)castle(w*.18,line(w*.18)-6,Math.min(h/431,w/682));
            for(let i=0;i<w;i++){
                const v=Math.round(line(i));
                c.fillStyle=stages[k];c.fillRect(i,v,1,h-v);
                if(k>=3 && hash(i*44+k)<.105){
                    const a=4+Math.floor(hash(i+k*5)*Math.pow(k,2)*1.5);
                    c.fillRect(i,v-a,1,a+5);
                    for(let j=1;j<5;j++){
                        const b=a*j*.038;
                        path(c,[i,v-a+j*a*.17-6,i-b,v-a+j*a*.21,i+b+1,v-a+j*a*.21],stages[k]);
                    }
                }
            }
        }
        return layer;
    }
    E.NightSky = function(c,w,h,t){
        const bh=480,bw=Math.ceil(w*bh/h);
        if(!layer || bw!==layer.width)paint(bw,bh);
        c.save();c.imageSmoothingEnabled=false;c.drawImage(layer,0,0,w,h);
        for(let i=0;i<6;i++){
            const f=(t*(.13+.038*hash(31+i))+i*.24)%1;
            const x=w*((.26+i*.293)%1+.2-f*.315),y=h*(f*.72-.085);
            c.save();c.translate(x,y);c.rotate(Math.atan2(-h*.72,w*.315));
            c.globalAlpha=.89*Math.sin(f*Math.PI)**2;
            const len=Math.min(245,w*.18);
            const light=c.createLinearGradient(0,0,len,0);
            light.addColorStop(0,'#ffffe7');light.addColorStop(.28,'#ffae70a0');light.addColorStop(1,'#ff9f7000');
            path(c,[0,2,len,0,0,-2],light);
            halo(c,0,0,18,'#ff9b43',.94);disk(c,0,0,2.1,'#fffcd5');
            c.restore();
        }
        for(let i=0;i<95;i++){
            const f=(hash(i*17)+t*(.056+.034*hash(i+7)))%1;
            const x=w*hash(i*19)+Math.sin(t+i*7)*17, y=h*(1.02-.49*f);
            c.fillStyle='#ffc685';c.globalAlpha=.7*(1-f);c.fillRect(x,y,2,2);
        }
        c.restore();
    };
})(window.Eclipse);
