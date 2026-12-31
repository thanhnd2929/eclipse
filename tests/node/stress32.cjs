const {E,save,cache,ui,g,canvas,saveImage,start,enemy,step,listeners,elements,assert,root}=require('./game32.cjs');
function reload() {save.data.activeRun=JSON.parse(JSON.stringify(save.getActiveRun()));assert(g.continueSavedRun());g.player.godMode=true;}
function key(code,repeat=false) {listeners.keydown({code,repeat,preventDefault(){}})}
start('starcaller');
key('KeyT');assert(ui.isCharacterSheetOpen());assert(elements['cs-pane-tier'].innerHTML.includes('GIAO ƯỚC'));key('KeyT');assert(!ui.isCharacterSheetOpen());
g.expSystem.level=31;g.expSystem.pendingLevelUps=23;
g._checkRewardQueue();
let n=0,seen=[],all=0;
while (n++<60 && g.state!=='PLAYING'){
 if(g.state==='LEVEL_UP') {g.selectCard(0); all++;}
 else if(g.state==='SUPPORT_PICK') g.selectSupportChoice(0);
 else if(g.state==='ENEMY_PICK') {
  const draft=g.tierSystem.draft.slice();assert.equal(new Set(draft).size,1);
  seen.push(g.tierSystem.nextEdictLevel);
  assert.equal(g.expSystem.level-g.expSystem.pendingLevelUps,g.tierSystem.nextEdictLevel);
  key('Escape');key('KeyT');key('KeyR');key('Digit2',true);assert.equal(g.state,'ENEMY_PICK');
  assert(!ui.isCharacterSheetOpen());reload();assert.deepEqual(g.tierSystem.draft,draft);
  assert.equal(g.state,'ENEMY_PICK');key('Digit2');assert.equal(g.state,'ENEMY_PICK');g.updateEdict(4);assert.notEqual(g.state,'ENEMY_PICK');
 } else throw Error(g.state);
}
assert.deepEqual(seen,[10,20,30]);assert.equal(all,23);assert.equal(g.tierSystem.edictLog.length,3);
console.log('PASS milestones and resume at each draft 8 -> 31', seen, all);
start('chronist'); let m=enemy(210,60); m.hp=m.maxHp*.34;
g.tierSystem.draft=['vitality'];g.tierSystem.resolveRoll([m]);assert(Math.abs(m.hp/m.maxHp-.34)<.00001);
let speeds=[];
for(const t of [0,119,121,295,305,480,660,1020,1080,1350,1450,1800]){
 g.survivalTime=t;g.tierSystem.update(.01,t,g);m.update(1/60,g.player,g);speeds.push(Math.round(m.speed*100)/100);
}
assert(speeds.every((s,i)=> i===0||s>speeds[i-1]));console.log('PASS live monster speed',speeds.join(', '));
start('starcaller'); const sm=g.spawnManager;
function wave(time,level,force=true){
 g.survivalTime=time;g.tierSystem.update(.01,time,g);g.expSystem.level=level;
 if(force)sm.bossTimer=90;
 sm.update(.02,g);
 return g.activeBosses.length;
}
assert.equal(wave(419,25),1);assert.equal(wave(480,33),2);assert.equal(wave(599.99,59),2);assert.equal(sm.queuedBossCount,1);
assert.equal(wave(600,60,false),6);assert.equal(wave(645,60),10);assert.equal(wave(690,100),16);assert.equal(wave(735,120),23);
assert(g.activeBosses.slice(-7).every(b=>b.spawnLevel===120));
g.activeBosses[0].hp*=.47;
const hp0=g.activeBosses[0].hp;g.activeBosses[0].skillStep=1;g.activeBosses[0]._castNextSkill(g.player,g);
const muts=g.mutationSystem.active.map(m=>m.id);
const hazards=g.enemyHazards.length;
g.tierSystem.nextEdictLevel=130;g.saveCurrentRunSnapshot();reload();assert.deepEqual(g.mutationSystem.active.map(x=>x.id),muts);
assert.equal(g.enemyHazards.length,hazards);assert.equal(g.activeBosses.length,23);assert.equal(g.activeBosses[0].hp,hp0);assert.equal(g.activeBosses[0].skillStep,2);
console.log('PASS concurrent boss wave counts 1/2/2/6/10/16/23 and save, HP, skill, traits, hazards');
step(1100,180);ui.toggleCharacterSheet(true,'tier');ui.toggleCharacterSheet(false);
console.log('Bosses active:',g.activeBosses.length,'attacks:',g.activeBosses.map(b=>b.skillStep).join(' '));
assert(g.activeBosses.every(b=>b.skillStep>0));assert(g.activeBosses.every(b=>Number.isFinite(b.hp)&&Number.isFinite(b.x)));
start('starcaller');
m=enemy(120,0);const init=m.hp;
g.arenaEffectSystem.rollArenaEffect(50,100,g,'solar_flare',4);
g.arenaEffectSystem._triggerEffect(g.player,g);
const z=g.weaponSystem.zones;assert(z.length>0);
g.weaponSystem._updateZones(.66,g.player,g);
assert.equal(m.hp,init);g.weaponSystem._updateZones(.05,g.player,g);assert(m.hp<init);console.log('PASS Solar Flare delay, damage at impact only');
let count=0;
for(const w of E.WEAPONS.filter(w=>w.starfall)) {
 let totals=[];
 for(const level of [1,4,8,12])for(const socketed of [false,true]) {
  start(E.CLASSES.find(x=>x.weaponId===w.id)?.id||'ash_knight');g.weaponSystem.reset();g.weaponSystem.addOrUpgrade(w.id,level,true);
  const sup=g.supportSystem;sup.ensureWeaponSockets(w.id);
  if(socketed){
    const ids=E.SUPPORTS.filter(s=>sup.checkCompatibility(w.id,s.id,-1).compatible).slice(0,5).map(s=>s.id);
    ids.forEach((id,i)=>assert(sup.equip(w.id,i,sup.addSupportToInventory(id).uid).ok));assert.equal(sup.getFilledSocketCount(w.id),5);
  }
  for(let k=0;k<16;k++)enemy(120*Math.cos(k*2.4),120*Math.sin(k*2.4));
  step(150);g._renderFrame();const d=g.statsManager.totalDamage;assert(Number.isFinite(d)&&d>0,w.id);totals.push(Math.round(d));count++;
 }console.log(w.id,totals.join(' '));
}console.log('PASS '+count+' weapon trials');
