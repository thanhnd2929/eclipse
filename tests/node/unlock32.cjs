const {g,ui,save,E,start,assert,cache,enemy,elements}=require('./game32.cjs');
let n=0,b=0,renders=0;
global.localStorage={s:'',getItem(){return this.s},setItem(k,s){this.s=s}};
function kill(){g.player.godMode=false;g.player.invulnTimer=0;g.player.stats.evasion=0;g.player.takeDamage(999999,false,'unit',null,g);}
start('thorn_seer');g.survivalTime=899.999;kill();assert(!save.data.hall.thorn_seer);
start('ash_knight');g.survivalTime=900;g.debugUsed=true;kill();assert(!save.data.hall.ash_knight);
for(const hero of E.CLASSES){
 const id=hero.id;
 start(id);g.survivalTime=900;g.saveCurrentRunSnapshot();assert(!save.data.hall[id]);
 g.buffSystem.addOrUpgrade('second_heart',1);g.player.recalculateStats();kill();assert(!g.player.dead);assert(!save.data.hall[id]);kill();
 assert(g.player.dead);assert.equal(g.state,'GAME_OVER');assert(save.data.hall[id]);
 const set=E.Legacies[id];
 E.Hall.open(ui,id);assert(elements['hall-detail'].innerHTML.includes('12'));assert(elements['hall-stack'].children.length>=12);
 const first=elements['hall-stack'].children.at(-12).children.at(-1);
 first.onclick();assert(save.data.hall[id].unlocked.includes(set.weapons[0].id));
 for(const d of [...set.weapons,...set.buffs]){
    if(d!==set.weapons[0])assert(save.unlock(id,d.id));
    assert(!save.unlock(id,d.id));
    assert(cache.getDataUrl('icon_'+d.icon).startsWith('data:image/png'));
 }
 save.pin(id,set.buffs[0].id);
 assert.equal(save.data.hall[id].unlocked.length,36);assert.equal(new E.SaveManager().data.hall[id].pin,set.buffs[0].id);
 start(id);
 const w=g.weaponSystem,p=g.player,bs=g.buffSystem;
 const pool=g.cardRollSystem.buildCandidatePool(p,w,bs);
 const inherited=pool.filter(c=>c.def.legacy);
 assert.equal(inherited.length,36);assert(inherited.every(c=>c.def.exclusiveClass===id));
 assert.equal(g.cardRollSystem.rollChoices({player:p,level:2,weaponSystem:w,buffSystem:bs})[0].id,set.buffs[0].id);
 for(const d of set.buffs){
  bs.reset();p.recalculateStats();
  const old=JSON.stringify(p.stats);bs.addOrUpgrade(d.id,1);p.recalculateStats();assert.notEqual(JSON.stringify(p.stats),old,d.id);
  const at1=JSON.stringify(p.stats);bs.addOrUpgrade(d.id,12);p.recalculateStats();
  assert.notEqual(at1,JSON.stringify(p.stats),d.id);for(const [key,val]of Object.entries(p.stats))if(typeof val==='number')assert(Number.isFinite(val),key);
  b++;
 }
 bs.reset();p.recalculateStats();g.enemies.length=0;g.grid.clear();
 for(let i=0;i<15;i++){enemy(90*Math.cos(i*2.4),90*Math.sin(i*2.4),1e8)}
 for(const d of set.weapons)for(const lv of [1,4,8,12]){
   g.statsManager.reset();w.reset();w.addOrUpgrade(d.id,lv);
   g.supportSystem.reset();
   if(lv===12){
    const sup=g.supportSystem,ss=E.SUPPORTS.filter(s=>sup.checkCompatibility(d.id,s.id).compatible).reverse().slice(0,5);
    ss.forEach((s,i)=>assert(sup.equip(d.id,i,sup.addSupportToInventory(s.id).uid).ok));
   }
   p.x=0;p.y=0;
   for(let i=0;i<g.enemies.length;i++){let e=g.enemies[i];e.x=70*Math.cos(i*2.4);e.y=70*Math.sin(i*2.4);}
   g.grid.clear();g.enemies.forEach(e=>g.grid.insert(e));
   const slot=w.getAll()[0];slot.cooldownTimer=0;
   for(let i=0;i<33;i++){
      const dt=1/30;g.survivalTime+=dt;g.mastery.update(dt,g);w.update(dt,p,g);g.particles.update(dt);
      if(lv===12&&i===10 && (id==='chronist'||id==='razor_dancer')){g._renderFrame();renders++;}
   }
   const dmg=g.statsManager.damageByWeapon[d.id];assert(dmg>0&&Number.isFinite(dmg),d.id+':'+lv+' dmg '+dmg);n++;
 }
 console.log('PASS',id,n,b);
}
assert.equal(new E.SaveManager().data.hall.ash_knight.unlocked.length,36);
console.log(n,'combat tests;',b,'passives; boundary 899.999/900, debug, revives, saves, pin, ownership, icons',renders,'renders');

