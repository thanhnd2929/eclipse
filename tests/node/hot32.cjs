const {E,g,canvas,start,enemy}=require('./game32.cjs');
const {performance:clock}=require('node:perf_hooks');
start('starcaller');g.mapSystem.setMap('blackthorn_forest',2222);
g._hudTimer=g._autoSaveTimer=-1e5;
g.supportSystem.updateSchedule=()=>{};g.spawnManager.update=()=>{};g.tierSystem.update=()=>{};
g.enemies=[];g.grid.clear();g.tierSystem.setTime(610);
for(let i=0;i<540;i++){
 let a=i*2.39996,r=Math.sqrt((i+.5)/540);
 const m=enemy(Math.cos(a)*r*612,Math.sin(a)*r*370,1e10);m.baseRunSpeed=16
}
for(const id of [g.player.classData.weaponId,'arcane_missiles','ivory_fan','meteor_call','storm_totem']) g.weaponSystem.addOrUpgrade(id,12);
g.player.stats.projectileCount=3;
const sim=[],rend=[],slices={},w=g.weaponSystem;
for(const [obj,items]of [[g,['_renderEnemies','_renderInfiniteFloor','_renderEnemyTelegraphs']],[w,['renderProjectiles','renderZones','_updateZones','_updateProjectiles']],[g.particles,['renderWorld','renderDamageNumbers']],[g.mapSystem,['renderFloorPropsAndMechanics']],[E.SpellArt,['air']],[g.statsManager,['update']]]){
for(const m of items){
 const orig=obj[m];let samples=slices[m]=[];
 obj[m]=function(...args){let t=clock.now();const v=orig.apply(this,args);samples.push(clock.now()-t);return v;}
}}
let max=0;
const stride=+process.argv[2]||6;
for(let i=0;i<501;i++){
 g.keys={};g.keys[['KeyA','KeyW','KeyD','KeyS'][Math.floor(i/66)%4]]=true;
 if(i%168===48){g.player.ultimateCharge=100;g.player.tryCastUltimate(g)}
 const t=clock.now();g._updateSimulation(1/60);const t1=clock.now();
 sim.push(t1-t);if(i%stride===0){g._renderFrame();const t2=clock.now();g.ctx.getImageData(1,1,1,1);rend.push(clock.now()-t1)}
 max=Math.max(max,w.zones.length);
}
const stats=a=>{a.sort((x,y)=>x-y);return ['mean','median','p95','p99'].map((k,i)=>+(i?a[Math.floor(a.length*[0,.5,.95,.99][i])]:a.reduce((a,b)=>a+b,0)/a.length).toFixed(2))};
console.log('3.2',g.state,g.enemies.length,w.slots.length,'max zones',max,stats(sim),stats(rend),g.statsManager.totalDamage|0);
for(let [k,s]of Object.entries(slices))if(s.length)console.log(k,stats(s));
