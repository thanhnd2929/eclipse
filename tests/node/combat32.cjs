const {E,g,ui,save,cache,start,enemy,elements,assert,step,saveImage}=require('./game32.cjs');
function arena(id){
 start(id);
 g.enemies.length=0;g.grid.clear();
 g.spawnManager.update=()=>{};g.mapSystem.setMap('silent_monastery',326);
 g.autoUltDelay=0;g.settings.autoUltimate=false;g._hudTimer=0;g.screenShakeEnabled=false;g.particles.showDamageNumbers=true;
}
const w=g.weaponSystem;
const fire=id=>w._fireWeapon(w.map[id],E.WEAPON_MAP[id],g.supportSystem.computeWeaponSupportProfile(id),g.player,g,false);
const equip=(id,...ids)=>{const s=g.supportSystem;ids.forEach((x,i)=>assert(s.equip(id,i,s.addSupportToInventory(x).uid).ok));};
arena('starcaller');
g.player.ultimateCharge=100;assert(!g.player.tryCastUltimate(g));assert.equal(g.player.ultimateCharge,100);
let stars=0;const starcount=g.mastery.meteor.bind(g.mastery);g.mastery.meteor=(...args)=>{stars++;starcount(...args)};let one=enemy(-255,18),two=enemy(315,52);one.untargetable=true;
equip('astral_censer','chain_projectiles','multiple_projectiles','returning_projectiles','forking_projectiles','piercing_projectiles');
assert(g.player.tryCastUltimate(g));assert.equal(w.zones.length,11);
assert(w.zones.every(z=>z.tracking && z.lock===two && z.projectile));
two.dead=true;w._updateZones(.6,g.player,g);
assert.equal(g.statsManager.totalDamage,0);assert(w.zones.every(z=>z.waiting));
one.untargetable=false;
for(let i=0;i<130;i++){
  one.x+=1.7;g.grid.clear();g.grid.insert(one);g.survivalTime+=.01667;
  w._updateZones(1/60,g.player,g);
  for(const z of w.zones.filter(z=>z.kind==='meteor'))assert(z.lock===one && z.x===one.x && z.y===one.y);
  if(i===27){g._renderFrame();saveImage('meteor32.png');}
}
assert.equal(stars,11);assert.equal(w.zones.filter(z=>z.kind==='meteor').length,0);
assert(w.projectilePool.active.some(q=>q.chainLeft===5 && q.pierce===3 && q.canReturn));
console.log('OK 9+2 meteor ult, waits while no valid enemy, reacquires, follows running target, fragments with sockets');
arena('ash_knight');w.reset();w.addOrUpgrade('sunstrike',12);
let a=enemy(145,0),b=enemy(290,14),c=enemy(-140,5),d=enemy(311,38);
assert(fire('sunstrike'));const sun=w.zones[0];assert.equal(w.zones.length,3);
const killed=sun.lock;killed.dead=true;
for(let i=1;i<120;i++){
 g.survivalTime=i/60;w._updateZones(1/60,g.player,g);
 assert.equal(g.statsManager.totalDamage,0);
 assert(sun.lock!==killed);assert.equal(new Set(w.zones.filter(z=>z.sun).map(z=>z.lock)).size,3);
 if(i===91){g._renderFrame();saveImage('sun32.png');}
}
w._updateZones(1/60,g.player,g);assert(g.statsManager.totalDamage>0);
console.log('OK sunstrike tracks moving, reassigns, zero damage through frame 119, impact at frame 120');
arena('razor_dancer');const p=g.player,m=g.mastery;
const q=enemy(195,53);
g.statusSystem.applyStatus(q,'ignite',{dps:5});assert(!q.lunarUntil);
g.buffSystem.addOrUpgrade('elemental_brand',2);p.recalculateStats();
g.statusSystem.applyStatus(q,'freeze',{buildup:20});assert(q.lunarUntil===6.5);
const list=[q,enemy(85,10),enemy(-164,-52),enemy(-68,158),enemy(128,-150)];
for(const [i,v]of list.entries()){
 g.statusSystem.applyStatus(v,['ignite','shock','freeze'][i%3],{dps:3,buildup:101});
 assert(v.lunarUntil>g.survivalTime);
}
assert.equal(m.countMarks(g),5);
g._renderFrame();saveImage('mark32.png');
const logs=[],old=g.dealPlayerHit.bind(g);
g.dealPlayerHit=(e,o)=>{const result=old(e,o);if(o.forceCrit)logs.push([e.id,result.isCrit]);return result;};
w.slots[0].cooldownTimer=9;
assert(p.tryDash(0,1,g));const dest={...m.chains[0].finish};assert.equal(m.chains[0].total,6);
p.godMode=false;step(1);assert(m.chains.length);assert(!p.takeDamage(99,true,'tester',null,g));
assert(p.x!==0);step(24);g._renderFrame();saveImage('cut32.png');step(26);
assert(!m.chains.length);assert.equal(p.x,dest.x);assert.equal(p.y,dest.y);
assert.equal(new Set(logs.map(x=>x[0])).size,5);assert(logs.every(x=>x[1]));
g.dealPlayerHit=old;
console.log('OK 5 different guaranteed critical hits and safe return from real jumps, cold/shock/ignite marks require passive');
arena('thorn_seer');g.expSystem.level=12;g.tierSystem.nextEdictLevel=20;
for(let k=0;k<20;k++)enemy(Math.cos(2.4*k)*346,Math.sin(2.4*k)*248);
step(1);assert.equal(g.mastery.totems.length,6);
equip('briar_seed','totem_grove','twin_summon');
w.addOrUpgrade('storm_totem',12);equip('storm_totem','totem_grove','twin_summon');
w.map.storm_totem.cooldownTimer=9;
assert(fire('storm_totem'));step(19);assert.equal(g.mastery.totems.length,9);assert.equal(w.zones.filter(z=>z.totem).length,5);
g._renderFrame();saveImage('totem32.png');assert(g.statsManager.damageByWeapon.storm_totem>0);
console.log('OK 6/9 totems and 5 capacitor towers');
arena('ash_knight');w.reset();w.addOrUpgrade('ivory_fan',1);equip('ivory_fan','chain_projectiles');
let xs=[];for(let i=0;i<6;i++)xs.push(enemy(i*110+70,0));
const shot=w._spawnProjectile(0,0,0,620,E.WEAPON_MAP.ivory_fan,10,g.supportSystem.computeWeaponSupportProfile('ivory_fan'),g.player.stats,g.player);
for(let i=0;i<81;i++)w._updateProjectiles(1/60,g.player,g);
assert.equal(shot.hitIds.size,6);assert.equal(shot.bounces,5);assert(shot.weaponDamage>14);
assert(xs.every(x=>x.hitsTakenCount===1));
console.log('OK chain strikes six unique targets, damage scales upwards');

