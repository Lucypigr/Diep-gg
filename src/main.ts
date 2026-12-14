import Phaser from 'phaser';
import './style.css';
import {World} from './core/world';
import {createBrain,DIFFICULTY_LABEL,PERSONALITY_LABEL,SENSE_RANGE,type MatchDifficulty} from './core/ai';
import {CONFIG,OBSTACLES,ZONES,zoneAt,clamp} from './core/config';
import {SKILLS,xpNeeded} from './core/progression';
import {Controls} from './ui/controls';
import {Sound} from './ui/sound';
import {ArenaRenderer,ParticlePool} from './render/arena-renderer';
import {QUALITY,AutoQuality,FrameStats,frameElapsed,initialQuality,nextPreference,readPreference,resolution,type QualityPreference} from './render/quality';
import {RenderMetrics} from './render/gl-metrics';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const params=new URLSearchParams(location.search),scenario=params.get('scenario'),seed=Number(params.get('seed')||7291);
const sound=new Sound();
const dense=scenario==='render-stress',demo=scenario==='ai-demo';
let matchDifficulty:MatchDifficulty=params.get('difficulty')==='casual'?'casual':params.get('difficulty')==='challenge'?'challenge':'standard';
function newWorld(){const count=scenario==='training'?0:scenario==='duel'?1:demo?5:CONFIG.aiCount;const w=new World(seed,count,scenario==='training'?3:dense||demo?0:CONFIG.resourceCount,CONFIG.size,count===49,matchDifficulty);if(scenario==='duel'){const a=w.tanks[1];a.x=600;a.y=420;w.player.hp=10;}if(demo){const p=w.player;p.x=2280;p.y=1730;const places=[[2580,1680],[2240,1920],[2500,1850],[2120,1510],[2420,1500]];for(let i=1;i<w.tanks.length;i++){const t=w.tanks[i];[t.x,t.y]=places[i-1];t.brain=createBrain(t,i===1?'legend':'expert',i===1?'survivor':i===2?'opportunist':'tactician');t.think=0;}w.tanks[1].hp=28;w.addRock(0,{x:2050,y:1900});w.reindex();}if(dense){for(let i=0;i<w.tanks.length;i++){const t=w.tanks[i],a=i*Math.PI*2/w.tanks.length;t.x=2400+Math.cos(a)*600;t.y=2400+Math.sin(a)*600;t.aim=a;t.think=10;t.command={mx:0,my:0,aim:a,fire:true};}w.reindex();}return w;}
const mobile=matchMedia('(pointer: coarse)').matches,storageKey='core-quality-v1';
let saved:string|null=null;try{saved=localStorage.getItem(storageKey);}catch{}
let preference:QualityPreference=readPreference(saved),quality=initialQuality(preference,mobile);
let world=newWorld(),mode='title',ctrl:Controls,scene:Arena;
const frameStats=new FrameStats(),windowFrames=new FrameStats(),liveFrames=new FrameStats(),autoQuality=new AutoQuality();
let live={fps:0,average:0,p95:0};
let viewportWidth=window.innerWidth,viewportHeight=window.innerHeight,bufferWidth=viewportWidth,bufferHeight=viewportHeight,autoTime=0,perfTime=0,perfVisible=params.has('diagnostics'),dirty=true;
let renderMetrics:RenderMetrics;
let cameraX=world.player.x,cameraY=world.player.y,acc=0,uiTime=0,rankTime=0,peakBullets=0,renderMs=0,lastFrame=0,simSteps=0;
let rankingCollapsed=matchMedia('(max-height: 540px), (max-width: 600px)').matches;
const notices:{text:string,time:number}[]=[];
const particles=new ParticlePool();
const hud=el('hud'),overlay=el('overlay'),modal=el('modal');
function screen(){const p=world.player;return {x:p.x-cameraX+viewportWidth/2,y:p.y-cameraY+viewportHeight/2};}
function setMode(next:string){dirty=true;lastFrame=0;mode=next;world.paused=next!=='playing';ctrl?.clear();world.clearInput();if(next==='dead'||next==='finished')world.bullets.clear();if(ctrl)ctrl.enabled=next==='playing';hud.hidden=next==='title';overlay.hidden=next==='playing';if(next==='playing')return;
 if(next==='title')modal.innerHTML='<div class="eyebrow">SECTOR 01 // COMBAT PROTOCOL</div><h1>鋼核進化<br><span style="color:#69f2ce;font-size:.64em">CORE EVOLUTION</span></h1><div class="tag">M03 — 擬人化戰鬥 AI · v0.3.0</div><div class="divider"></div><p>駕駛原型戰車進入失落能源區。擊碎晶體、收集能源、強化機體，與49名具有獨立個性與戰術的機兵競逐生存。最後一人勝出，25分鐘後按積分排名。</p><div class="chips"><span>4800 × 4800 戰區</span><span>50 人淘汰競技</span><span>6 種強化模組</span></div><div class="difficulty" role="group" aria-label="戰局難度"><span>戰局難度</span><div class="difficulty-options">'+(['casual','standard','challenge'] as const).map((d,i)=>'<button data-difficulty="'+d+'" aria-pressed="'+(d===matchDifficulty)+'">'+['休閒','標準','挑戰'][i]+'</button>').join('')+'</div></div><div class="foot"><button class="primary" id="start">進入戰場　›</button></div>';
 else if(next==='skills'){renderSkills();}
 else if(next==='pause')modal.innerHTML='<div class="eyebrow">SYSTEM HOLD</div><h2>戰鬥暫停</h2><p>模擬已停止，輸入已清除。</p><div class="foot"><button class="primary" id="resume">繼續戰鬥</button><button id="restart">重新開始</button><button id="title">主選單</button></div>';
 else if(next==='dead'||next==='finished'){const p=world.player,winner=world.tanksById.get(world.result?.winner??-1),won=winner===p;const rank=p.deathRank??world.tanks.filter(t=>t.alive).sort((a,b)=>b.score-a.score||b.kills-a.kills||b.hp/b.stats.maxHp-a.hp/a.stats.maxHp||a.id-b.id).indexOf(p)+1;modal.innerHTML='<div class="eyebrow">'+(won?'MISSION COMPLETE':'SIGNAL LOST')+'</div><h2>'+(next==='dead'?'原型戰車已摧毀':won?'競技場勝利':'戰局結束')+'</h2><p>最終排名 #'+rank+'　｜　Lv.'+p.progress.level+'　｜　競技積分 '+p.score+'　｜　擊殺 '+p.kills+'　｜　生存 '+Math.floor(world.time)+' 秒</p><p>'+(next==='dead'?'擊殺者：'+(world.tanksById.get(p.lastDamageBy??-1)?.name??'未知來源'):'勝者：'+(winner?.name??'無存活者')+' · '+(world.result?.reason==='time'?'時間上限':'最後存活'))+'</p><div class="foot"><button class="primary" id="restart">重新部署</button></div>'; }
 if(next==='title')modal.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach(btn=>btn.onclick=()=>{matchDifficulty=btn.dataset.difficulty as MatchDifficulty;modal.querySelectorAll('[data-difficulty]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));});
 for(const id of ['start','restart']){const b=el<HTMLButtonElement>(id);if(b)b.onclick=restart;}const resume=el<HTMLButtonElement>('resume');if(resume)resume.onclick=()=>setMode('playing');const title=el<HTMLButtonElement>('title');if(title)title.onclick=()=>setMode('title');
}
function restart(){world=newWorld();cameraX=world.player.x;cameraY=world.player.y;acc=0;particles.clear();peakBullets=0;renderMs=0;lastFrame=0;simSteps=0;rankTime=uiTime=autoTime=perfTime=0;frameStats.reset();windowFrames.reset();liveFrames.reset();live={fps:0,average:0,p95:0};autoQuality.reset();renderMetrics?.reset();notices.length=0;scene?.visual.reset();sound.init();if(ctrl){ctrl.auto=false;textValue('auto','自動射擊：關');}setMode('playing');refreshHUD();refreshRanking();}
function renderSkills(){const p=world.player.progress;modal.innerHTML='<div class="eyebrow">UPGRADE TERMINAL</div><h2>機體強化 <span class="tag">剩餘 '+p.points+' 點</span></h2><div class="cards">'+SKILLS.map(s=>'<button data-skill="'+s.id+'" '+(p.skills.has(s.id)||!p.points?'disabled':'')+' class="'+(p.skills.has(s.id)?'owned':'')+'">'+s.name+' · '+(p.skills.has(s.id)?'已啟用':'1 PT')+'<small>'+s.desc+'</small></button>').join('')+'</div><div class="foot"><button class="primary" id="resume">返回戰場</button></div>';modal.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach(b=>b.onclick=()=>{world.purchase(world.player,b.dataset.skill!);renderSkills();refreshHUD();});el('resume').onclick=()=>setMode('playing');}
let radarBase:HTMLCanvasElement|undefined;
function drawRadarBase(){const c=document.createElement('canvas');c.width=c.height=140;const g=c.getContext('2d')!;const r=140/world.size;for(const z of ZONES){const m=z.edge*140;g.fillStyle='#'+z.color.toString(16).padStart(6,'0');g.fillRect(m,m,140-2*m,140-2*m);g.strokeStyle='#69838d';g.strokeRect(m+.5,m+.5,139-2*m,139-2*m);}g.fillStyle='#12232d';for(const o of OBSTACLES){g.beginPath();g.arc(o.x*r,o.y*r,o.r*r,0,Math.PI*2);g.fill();}return c;}
const textCache=new Map<string,string>();
function textValue(id:string,value:string){if(textCache.get(id)!==value){textCache.set(id,value);el(id).textContent=value;}}
function refreshHUD(){const p=world.player,l=p.progress;textValue('level','LV.'+String(l.level).padStart(2,'0'));el('hpFill').style.width=100*p.hp/p.stats.maxHp+'%';textValue('hpText',Math.ceil(p.hp)+' / '+p.stats.maxHp);const need=xpNeeded(l.level);el('xpFill').style.width=(need?l.xp/need*100:100)+'%';textValue('xpText',need?l.xp+' / '+need+' XP':'MAX LEVEL');textValue('kills',String(p.kills));textValue('points',String(l.points));el('skills').classList.toggle('ready',l.points>0);const sec=Math.floor(world.time);textValue('alive',String(world.aliveCount)+' / '+world.tanks.length);textValue('score',String(p.score));textValue('zone',ZONES[zoneAt(p,world.size)].name);textValue('clock',String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'));
 textValue('guide',l.level===1?(world.loot.length?'靠近晶體掉落的能源碎片以取得 XP。':'射擊晶片並靠近拾取能源，累積 30 XP。'):l.points?'技能點已就緒，開啟下方配點終端。':'探索戰區，收集能源並迎戰機兵。');el('guide').hidden=world.time>65&&!l.points;
 const mini=el<HTMLCanvasElement>('minimap').getContext('2d')!,r=140/world.size;radarBase??=drawRadarBase();mini.clearRect(0,0,140,140);mini.drawImage(radarBase,0,0);for(const t of world.tanks)if(t.alive&&(t===p||(t.x-p.x)**2+(t.y-p.y)**2<=CONFIG.radarRange**2)){mini.fillStyle=t===p?'#69f2ce':'#f5aa79';mini.fillRect(t.x*r-2,t.y*r-2,t===p?5:3,t===p?5:3);}mini.strokeStyle='#355f66';mini.strokeRect(clamp(cameraX*r-viewportWidth*r/2,0,140),clamp(cameraY*r-viewportHeight*r/2,0,140),viewportWidth*r,viewportHeight*r);
 el('feed').innerHTML=notices.filter(n=>world.time-n.time<5).slice(-3).map(n=>'<div>'+n.text+'</div>').join('');
}
let lastRankHTML='';
function refreshRanking(){const ranking=world.rankings(),p=world.player,rank=ranking.findIndex(t=>t===p)+1;textValue('rank','#'+rank);const html=ranking.slice(0,10).map((t,i)=>'<li class="'+(t===p?'self ':'')+(!t.alive?'out':'')+'"><span>'+String(i+1).padStart(2,'0')+' '+t.name+(!t.alive?' †':'')+'</span><b>Lv.'+t.progress.level+' · '+t.score+'</b></li>').join('')+(rank>10?'<li class="self"><span>#'+rank+' '+p.name+'</span><b>Lv.'+p.progress.level+' · '+p.score+'</b></li>':'');if(html!==lastRankHTML){lastRankHTML=html;el('ranking').innerHTML=html;}}
function toggleRanking(){el('ranking').hidden=rankingCollapsed;textValue('rankToggle',rankingCollapsed?'展開排名':'收合排名');el('rankToggle').setAttribute('aria-expanded',String(!rankingCollapsed));}
function showQuality(){textValue('quality','FX '+(preference==='auto'?'自動·':'')+QUALITY[quality].label);el('quality').setAttribute('title','切換自動／高／標準／效能畫質');}
function showDiagnostics(){el('perfPanel').hidden=!perfVisible;el('diagnosticsToggle').setAttribute('aria-pressed',String(perfVisible));if(perfVisible)textValue('perfPanel','近1秒 '+live.fps.toFixed(1)+' FPS | '+live.average.toFixed(1)+' ms | P95 '+live.p95.toFixed(1)+' ms\n'+QUALITY[quality].label+' '+bufferWidth+'×'+bufferHeight+' | '+world.aliveCount+' 戰車 / '+world.bullets.count+' 彈\nAI '+world.aiDecisions+' 決策 / '+Math.round(world.aiMs)+'ms | 閃避 '+world.tanks.reduce((n,t)=>n+t.brain.dodgeSuccess,0)+'\n'+world.aiSummary().map(d=>DIFFICULTY_LABEL[d.difficulty]+' '+d.decisionMs.toFixed(0)+'ms / '+d.queries+'彈 / '+d.stuck+'卡').join(' · '));}
class Arena extends Phaser.Scene{
 visual!:ArenaRenderer;
 private debug!:Phaser.GameObjects.Graphics;
 private debugDrawn=false;
 private resizeDirty=true;
 private resizeObserver?:ResizeObserver;
 resizeViewport(force=false){
  if(!force&&!this.resizeDirty)return false;
  this.resizeDirty=false;
  const parent=el('game'),w=parent.clientWidth||window.innerWidth,h=parent.clientHeight||window.innerHeight,r=resolution(w,h,quality);
  if(!force&&w===viewportWidth&&h===viewportHeight&&r.width===bufferWidth&&r.height===bufferHeight)return false;
  viewportWidth=w;viewportHeight=h;bufferWidth=r.width;bufferHeight=r.height;
  this.scale.resize(bufferWidth,bufferHeight);
  this.game.canvas.style.width=w+'px';this.game.canvas.style.height=h+'px';
  this.scale.updateBounds();
  this.cameras.main.setOrigin(0,0).setZoom(bufferWidth/w,bufferHeight/h);
  dirty=true;return true;
 }
 changeQuality(){preference=nextPreference(preference);quality=initialQuality(preference,mobile);try{localStorage.setItem(storageKey,preference);}catch{}autoQuality.reset();autoTime=0;windowFrames.reset();this.resizeViewport(true);showQuality();}
 create(){
  scene=this;this.visual=new ArenaRenderer(this);this.debug=this.add.graphics().setDepth(20);renderMetrics=new RenderMetrics(this.game,()=>mode==='playing');ctrl=new Controls(this.game.canvas,()=>sound.init());
  this.resizeObserver=new ResizeObserver(()=>{this.resizeDirty=true;});this.resizeObserver.observe(el('game'));
  window.addEventListener('resize',()=>{this.resizeDirty=true;});this.resizeViewport(true);
  setMode('title');showQuality();showDiagnostics();toggleRanking();
  el('rankToggle').onclick=()=>{rankingCollapsed=!rankingCollapsed;toggleRanking();};
  el('pause').onclick=()=>setMode('pause');el('skills').onclick=()=>setMode('skills');
  el('auto').onclick=()=>{ctrl.auto=!ctrl.auto;textValue('auto','自動射擊：'+(ctrl.auto?'開':'關'));};
  el('quality').onclick=()=>this.changeQuality();el('diagnosticsToggle').onclick=()=>{perfVisible=!perfVisible;dirty=true;showDiagnostics();};
  window.addEventListener('keydown',e=>{if(e.repeat)return;if(e.code==='Escape'&&['playing','pause','skills'].includes(mode)){e.preventDefault();setMode(mode==='playing'?'pause':'playing');}if(e.code==='Tab'&&['playing','skills'].includes(mode)){e.preventDefault();setMode(mode==='playing'?'skills':'playing');}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')setMode('pause');});
 }
 update(_t:number,_delta:number){
  this.resizeViewport();const w=viewportWidth,h=viewportHeight,p=world.player,now=performance.now(),dt=frameElapsed(now,lastFrame,CONFIG.step);
  if(mode==='playing'){
   const s=screen();world.player.command=dense&&world.time<10?{mx:0,my:0,aim:p.aim,fire:true}:ctrl.command(s.x,s.y,p.aim);
   acc+=dt;let steps=0;
   while(acc>=CONFIG.step&&steps++<15){
    world.step();simSteps++;acc-=CONFIG.step;
    for(const e of world.events){
     if(e.player){sound.play(e.type);if(e.type==='hit'&&QUALITY[quality].shake)this.cameras.main.shake(45,.001);}
     if(e.type==='death'){if(notices.length>=3)notices.shift();notices.push({text:(e.killer??'未知')+' ▸ '+(e.victim??'機兵'),time:world.time});}
     if((e.type==='hit'||e.type==='break'||e.type==='pickup'||e.type==='level'||e.type==='death')&&Math.abs(e.x-cameraX)<w/2+100&&Math.abs(e.y-cameraY)<h/2+100){
      const q=QUALITY[quality],n=e.type==='death'?q.death:q.hit;
      for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2;particles.add(e.x,e.y,Math.cos(a)*90,Math.sin(a)*90,e.type==='death'?.75:.35,e.type==='pickup'||e.type==='level'?0x69f2ce:0xffc17e,q.particles);}
     }
    }
    if(!p.alive){refreshHUD();refreshRanking();setMode('dead');break;}
    if(world.result){refreshHUD();refreshRanking();setMode('finished');break;}
   }
   cameraX+=(p.x-cameraX)*Math.min(1,dt*9);cameraY+=(p.y-cameraY)*Math.min(1,dt*9);
   if(lastFrame){const ms=now-lastFrame;frameStats.add(ms);windowFrames.add(ms);liveFrames.add(ms);autoTime+=ms/1000;perfTime+=ms/1000;}
   lastFrame=now;peakBullets=Math.max(peakBullets,world.bullets.count);
   if(autoTime>=5){if(preference==='auto'){const next=autoQuality.sample(quality,windowFrames.fps,windowFrames.p95());if(next!==quality){quality=next;this.resizeViewport(true);showQuality();}}autoTime=0;windowFrames.reset();}
   uiTime+=dt;if(uiTime>.20){uiTime=0;refreshHUD();}rankTime+=dt;if(rankTime>.65){rankTime=0;refreshRanking();}
   if(perfTime>=1){perfTime=0;live={fps:liveFrames.fps,average:liveFrames.average,p95:liveFrames.p95()};liveFrames.reset();if(perfVisible)showDiagnostics();}
   particles.step(dt,QUALITY[quality].particles);dirty=true;
  }else lastFrame=0;
  if(dirty){const start=performance.now();this.visual.draw(world,cameraX,cameraY,viewportWidth,viewportHeight,quality,particles);
   if(this.debugDrawn){this.debug.clear();this.debugDrawn=false;}if(perfVisible&&mode==='playing'){this.debugDrawn=true;const ox=cameraX-w/2,oy=cameraY-h/2;for(const t of world.nearTanks(cameraX,cameraY,Math.max(w,h)/2)){if(t===p||!t.alive||Math.abs(t.x-cameraX)>w/2||Math.abs(t.y-cameraY)>h/2)continue;const x=t.x-ox,y=t.y-oy,b=t.brain;this.debug.lineStyle(1,0x69f2ce,.14).strokeCircle(x,y,SENSE_RANGE);if(b.aimPoint)this.debug.lineStyle(1,0xffbd65,.65).lineBetween(x,y,b.aimPoint.x-ox,b.aimPoint.y-oy);if(b.escape)this.debug.lineStyle(2,0x69f2ce,.75).lineBetween(x,y,b.escape.x-ox,b.escape.y-oy);}}
   dirty=false;if(mode==='playing')renderMs+=performance.now()-start;}
 }
}
const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',backgroundColor:'#09171e',scale:{mode:Phaser.Scale.NONE,width:window.innerWidth,height:window.innerHeight,resizeInterval:100},render:{antialias:true,antialiasGL:false,powerPreference:'high-performance',roundPixels:false},fps:{target:60},scene:[Arena]});
// Read-only diagnostic snapshot for deterministic browser testing and profiling.
Object.defineProperty(window,'coreDiagnostics',{value:()=>({mode,version:'0.3.0',difficulty:world.difficulty,aiSummary:world.aiSummary(),aiVisible:perfVisible?world.tanks.filter(t=>t!==world.player&&t.alive&&Math.hypot(t.x-world.player.x,t.y-world.player.y)<750).map(t=>({id:t.id,name:t.name,x:t.x,y:t.y,hp:t.hp,action:t.action,difficulty:DIFFICULTY_LABEL[t.brain.difficulty],personality:PERSONALITY_LABEL[t.brain.personality],target:t.targetId,aim:t.brain.aimPoint,escape:t.brain.escape,delay:t.brain.delay})):undefined,renderer:game.renderer.type,player:{x:world.player.x,y:world.player.y,hp:world.player.hp,level:world.player.progress.level,points:world.player.progress.points,skills:[...world.player.progress.skills],aim:world.player.aim},rocks:world.rocks.length,loot:world.loot.length,visibleRocks:world.rocks.filter(r=>Math.hypot(r.x-world.player.x,r.y-world.player.y)<800).map(r=>({x:r.x,y:r.y,hp:r.hp})),pickups:world.loot.map(l=>({x:l.x,y:l.y})),bullets:world.bullets.count,peakBullets,tanks:world.tanks.length,alive:world.tanks.filter(t=>t.alive).length,fps:frameStats.fps,frameMs:frameStats.average,p95FrameMs:frameStats.p95(),maxFrameMs:frameStats.max,aiMs:world.aiMs,simulationMs:world.simMs,renderCpuMs:renderMs,renderSubmissionMs:renderMetrics?.submissionMs??0,renderFrames:renderMetrics?.renderFrames??0,drawCalls:renderMetrics?.hasDrawCalls?renderMetrics.drawCalls:null,simSteps,frames:frameStats.total,quality,qualityPreference:preference,live,buffer:{width:bufferWidth,height:bufferHeight},visual:scene?.visual.metrics(),particles:{active:particles.items.length,allocated:particles.allocated},aliveCount:world.aliveCount,rank:world.rankings().findIndex(t=>t===world.player)+1,score:world.player.score,result:world.result,stats:world.snapshot(),time:world.time,viewport:scene?{width:viewportWidth,height:viewportHeight}:null,screen:scene?screen():null})});
