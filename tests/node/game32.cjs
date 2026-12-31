
const fs=require('fs'),path=require('path'),{createCanvas,Path2D}=require('@napi-rs/canvas'),assert=require('node:assert/strict');
let seed=376123; Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
const root=path.resolve(__dirname,'../..');
const markup=fs.readFileSync(root+'/index.html','utf-8').replace(/\?v=\d+(?=")/g,'');
const elements={}, listeners={};
function el(tag){
  if(tag==='canvas'){const c=createCanvas(1280,720);c.style={};return c;}
  const cls=new Set(),it={style:{setProperty(){}},dataset:{},classList:{add:n=>cls.add(n),contains:n=>cls.has(n),remove:n=>cls.delete(n),toggle:(n,yes)=>yes?cls.add(n):cls.delete(n)},children:[],addEventListener(){},appendChild(c){this.children.push(c);},append(c){this.children.push(c);},setAttribute(){},querySelectorAll(){return []},querySelector(){return el('div')},remove(){},innerHTML:'',textContent:''};return it;
}
global.window=global;global.Path2D=Path2D;
global.addEventListener=(evt,fn)=>{listeners[evt]=fn};
global.document={addEventListener(){},createElement:el,body:el('div'),querySelectorAll(){return []},getElementById(id){return elements[id]??(elements[id]=el('div'))}};
global.innerWidth=1280;global.innerHeight=720;
for(const [,src] of markup.matchAll(/<script src="([^"]+)"/g))if(src!=='js/main.js') require(root+'/'+src);
const E=global.Eclipse;
const save=new E.SaveManager(),audio=new E.AudioManager(),cache=new E.SpriteCache();
save.data.settings.soundEnabled=false;audio.init=()=>{};cache.init();
const ui=new E.UIManager(save,cache), canvas=el('canvas');
const g=new E.GameEngine(canvas,ui,save,audio,cache); E.instance=g;ui.bindEngine(g);
const saveImage=dest=>{if(process.env.SAVE_FRAMES)fs.writeFileSync(dest,canvas.toBuffer('image/png'));};
function start(id){
 g.beginNewRunWithMapRoll(id,true);
 g.player.godMode=true;
 g.mapSystem.rollNewMap('blackthorn_forest');
 g.hitStopTimer=0;g._hudTimer=0;
}
function enemy(x,y,hp=1e6){
 const m=new E.Enemy(E.ENEMY_TYPES[0].id,x,y,0,false,null,false,g.tierSystem.getTierModifiers());
 m.maxHp=m.hp=hp;g.enemies.push(m);g.grid.insert(m);return m;
}
function step(n,renderEvery=0){
 for(let i=0;i<n;i++){
  if(g.state==='ENEMY_PICK')g.updateEdict(4);
  if(g.state==='LEVEL_UP')g.selectCard(0);
  if(g.state==='SUPPORT_PICK')g.selectSupportChoice(0);
  g._updateSimulation(1/60);g.notifications.update(1/60);
  if(renderEvery&&i%renderEvery===0)g._renderFrame();
 }
}
module.exports={E,save,cache,ui,g,canvas,saveImage,start,enemy,step,listeners,elements,assert,root};
if(require.main===module){
 require(root+'/tests/tests.js');
 console.log(elements['test-output'].innerHTML.replace(/(<[^>]*>)/g,' ').slice(0,1650));
 for(const cls of E.CLASSES){
  start(cls.id);
  for(let i=0;i<18;i++)enemy(156*Math.cos(i*2.4),156*Math.sin(i*2.4));
  step(115,45);
  const first=g.statsManager.totalDamage;
  g.player.ultimateCharge=100;assert(g.player.tryCastUltimate(g));step(150,50);
  console.log(cls.id,first,g.statsManager.totalDamage,g.state);
  assert(Number.isFinite(g.statsManager.totalDamage));
  ui.toggleCharacterSheet(true,'tier');ui.toggleCharacterSheet(false);
 }
}

