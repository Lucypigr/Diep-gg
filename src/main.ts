import Phaser from 'phaser';
import './style.css';
import {World} from './core/world';
import {MUTATIONS,MUTATION_MAP,nextMilestone,mutationStats,rewindReady,mutated,chaosElement,unstableActive} from './core/mutations';
import {mutationSummary} from './core/mutation-combat';
import {renderMutations} from './ui/mutation-menu';
import {createBrain,DIFFICULTY_LABEL,PERSONALITY_LABEL,SENSE_RANGE,type MatchDifficulty} from './core/ai';
import {CONFIG,OBSTACLES,ZONES,zoneAt,clamp} from './core/config';
import {SKILLS,xpNeeded} from './core/progression';
import {JOBS,job,classStats,evolutionChoices,maxCharges,type Job} from './core/jobs';
import {BUILDS,M06_BUILDS,spent} from './core/skills';
import {ACTIVE_SKILLS,ACTIVE_NAMES,advancedReady,type ActiveSkill} from './core/advanced-skills';
import {shieldCapacity} from './core/skill-combat';
import {renderSkillTree} from './ui/skill-tree';
import {visibleTo} from './core/combat';
import {jobPreview} from './render/atlas';
import {Controls} from './ui/controls';
import {Sound} from './ui/sound';
import {ArenaRenderer,ParticlePool} from './render/arena-renderer';
import {QUALITY,AutoQuality,FrameStats,frameElapsed,initialQuality,nextPreference,readPreference,resolution,type QualityPreference} from './render/quality';
import {RenderMetrics} from './render/gl-metrics';
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const params=new URLSearchParams(location.search),scenario=params.get('scenario'),seed=Number(params.get('seed')||7291);
const sound=new Sound();
let selectedAbility:'native'|ActiveSkill|'rewind'='native';
const options=(t:World['player'])=>[...(job(t.job).ability==='none'?[]:['native' as const]),...ACTIVE_SKILLS.filter(id=>t.progress.skills.has(id)),...(mutated(t,'rewind')?['rewind' as const]:[])];
const dense=scenario==='render-stress',demo=scenario==='ai-demo',mutationLab=scenario==='mutation-lab',mutationStress=scenario==='mutation-stress',mutationTest=scenario==='mutation-test',skillLab=scenario==='skill-lab'||mutationLab,lab=scenario==='job-lab'||skillLab,skillStress=scenario==='skill-stress'||mutationStress,professionStress=scenario==='profession-stress'||skillStress,evolutionTest=scenario==='evolution-test';
let matchDifficulty:MatchDifficulty=params.get('difficulty')==='casual'?'casual':params.get('difficulty')==='challenge'?'challenge':'standard';
function labBudget(t:World['player']){t.progress.level=40;t.progress.earned=39;t.progress.points=39;}
function newWorld(){const count=lab?2:evolutionTest||mutationTest?0:scenario==='training'?0:scenario==='duel'?1:demo?5:CONFIG.aiCount;const w=new World(seed,count,lab||evolutionTest||mutationTest?0:scenario==='training'?3:dense||demo||professionStress?0:CONFIG.resourceCount,CONFIG.size,count===49,matchDifficulty,lab||professionStress);if(scenario==='duel'){const a=w.tanks[1];a.x=600;a.y=420;w.player.hp=10;}if(demo){const p=w.player;p.x=2280;p.y=1730;const places=[[2580,1680],[2240,1920],[2500,1850],[2120,1510],[2420,1500]];for(let i=1;i<w.tanks.length;i++){const t=w.tanks[i];[t.x,t.y]=places[i-1];t.brain=createBrain(t,i===1?'legend':'expert',i===1?'survivor':i===2?'opportunist':'tactician');t.think=0;}w.tanks[1].hp=28;w.addRock(0,{x:2050,y:1900});w.reindex();}if(dense){for(let i=0;i<w.tanks.length;i++){const t=w.tanks[i],a=i*Math.PI*2/w.tanks.length;t.x=2400+Math.cos(a)*600;t.y=2400+Math.sin(a)*600;t.aim=a;t.think=10;t.command={mx:0,my:0,aim:a,fire:true};}w.reindex();}if(lab){const p=w.player;p.x=2200;p.y=1800;for(let i=1;i<w.tanks.length;i++){const t=w.tanks[i];t.x=2480+i*105;t.y=1800+(i-1)*120;t.think=100;t.command={mx:0,my:i===2?.45:0,aim:Math.PI,fire:false};}w.addRock(2,{x:2480,y:1680});w.addRock(2,{x:2530,y:1900});w.addRock(1,{x:2670,y:1740});w.reindex();}
if(evolutionTest||mutationTest){const p=w.player;w.loot.push({id:w.nextId++,x:p.x,y:p.y,xp:Array.from({length:mutationTest?39:21},(_,i)=>xpNeeded(i+1)).reduce((a,b)=>a+b,0),type:2,life:30});w.reindex();}
if(professionStress){for(let i=0;i<w.tanks.length;i++){const t=w.tanks[i];const presets=[...M06_BUILDS,...BUILDS],build=presets[i%presets.length];const focus=MUTATIONS[i%MUTATIONS.length].id;const special:Record<string,string>={spiral:'storm',perfectCharge:'rail',martyr:'swarm',fragmentStorm:'artillery',epicenter:'artillery',shieldBurst:'fortress',secondBoost:'crusher',swarmSplit:'swarm',elite:'swarm',eternalFire:'inferno'};w.selectLabJob(t,mutationStress&&special[focus]?special[focus]:skillStress?build.job:JOBS[i%JOBS.length].id);if(skillStress){labBudget(t);for(const id of build.skills)w.purchase(t,id);}if(mutationStress){const m=MUTATION_MAP.get(focus)!;w.grantLabMutation(t,m.id);for(let j=1;j<32&&t.mutation.owned.size<4;j++){const q=MUTATIONS[(i+j*7)%32];if(q.compatible(t))w.grantLabMutation(t,q.id);}}const a=i*Math.PI*2/w.tanks.length;t.x=2400+Math.cos(a)*780;t.y=2400+Math.sin(a)*780;t.aim=mutationStress?a+Math.PI:a;t.think=9;t.command={mx:mutationStress?Math.cos(t.aim)*.6:0,my:mutationStress?Math.sin(t.aim)*.6:0,aim:t.aim,fire:true,ability:true};}w.reindex();}
return w;}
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
function setMode(next:string){if(next==='playing'&&!lab&&!professionStress){const step=nextMilestone(world.player);if(step)next=step.kind;}dirty=true;lastFrame=0;acc=0;mode=next;modal.classList.toggle('job-modal',next==='evolve'||next==='lab');modal.classList.toggle('skill-modal',next==='skills');modal.classList.toggle('mutation-modal',next==='mutation'||next==='mutationList');world.paused=next!=='playing';ctrl?.clear();world.clearInput();if(next==='dead'||next==='finished')world.bullets.clear();if(ctrl)ctrl.enabled=next==='playing'&&world.player.alive;hud.hidden=next==='title';overlay.hidden=next==='playing';if(next==='playing')return;
 if(next==='title')modal.innerHTML='<div class="eyebrow">SECTOR 01 // COMBAT PROTOCOL</div><h1>鋼核進化<br><span style="color:#69f2ce;font-size:.64em">CORE EVOLUTION</span></h1><div class="tag">M07 — 肉鴿變異 · v0.7.0</div><div class="divider"></div><p>駕駛原型戰車進入失落能源區。擊碎晶體、收集能源、強化機體，與49名具有獨立個性與戰術的機兵競逐生存。最後一人勝出，25分鐘後按積分排名。</p><div class="chips"><span>4800 × 4800 戰區</span><span>50 人淘汰競技</span><span>25 種戰車形態</span><span>112 種技能與融合</span><span>32 種變異</span></div><div class="difficulty" role="group" aria-label="戰局難度"><span>戰局難度</span><div class="difficulty-options">'+(['casual','standard','challenge'] as const).map((d,i)=>'<button data-difficulty="'+d+'" aria-pressed="'+(d===matchDifficulty)+'">'+['休閒','標準','挑戰'][i]+'</button>').join('')+'</div></div><div class="foot"><button class="primary" id="start">進入戰場　›</button><a class="lab-link" href="?scenario=job-lab">職業測試場</a><a class="lab-link" href="?scenario=skill-lab">技能測試場</a><a class="lab-link" href="?scenario=mutation-lab">變異測試場</a></div>';
 else if(next==='skills'){renderSkills();}
 else if(next==='mutation'||next==='mutationList'){showMutationMenu(next==='mutation');}
 else if(next==='evolve'||next==='lab'){renderJobs(next==='lab');}
 else if(next==='pause')modal.innerHTML='<div class="eyebrow">SYSTEM HOLD</div><h2>戰鬥暫停</h2><p>模擬已停止，輸入已清除。</p><div class="foot"><button class="primary" id="resume">繼續戰鬥</button><button id="restart">重新開始</button><button id="title">主選單</button></div>';
 else if(next==='dead'||next==='finished'){const p=world.player,winner=world.tanksById.get(world.result?.winner??-1),won=winner===p;const rank=p.deathRank??world.tanks.filter(t=>t.alive).sort((a,b)=>b.score-a.score||b.kills-a.kills||b.hp/b.stats.maxHp-a.hp/a.stats.maxHp||a.id-b.id).indexOf(p)+1;modal.innerHTML='<div class="eyebrow">'+(won?'MISSION COMPLETE':'SIGNAL LOST')+'</div><h2>'+(next==='dead'?(p.job==='prototype'?'原型戰車':job(p.job).name)+'已摧毀':won?'競技場勝利':'戰局結束')+'</h2><p>最終排名 #'+rank+'　｜　Lv.'+p.progress.level+'　｜　競技積分 '+p.score+'　｜　擊殺 '+p.kills+'　｜　生存 '+Math.floor(world.time)+' 秒</p><p>'+(next==='dead'?'擊殺者：'+(world.tanksById.get(p.lastDamageBy??-1)?.name??'未知來源'):'勝者：'+(winner?.name??'無存活者')+' · '+(world.result?.reason==='time'?'時間上限':'最後存活'))+'</p><div class="foot"><button class="primary" id="restart">重新部署</button></div>'; }
 if(next==='title')modal.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach(btn=>btn.onclick=()=>{matchDifficulty=btn.dataset.difficulty as MatchDifficulty;modal.querySelectorAll('[data-difficulty]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));});
 for(const id of ['start','restart']){const b=el<HTMLButtonElement>(id);if(b)b.onclick=restart;}const resume=el<HTMLButtonElement>('resume');if(resume)resume.onclick=()=>setMode('playing');const title=el<HTMLButtonElement>('title');if(title)title.onclick=()=>setMode('title');
}
function restart(){world=newWorld();cameraX=world.player.x;cameraY=world.player.y;acc=0;particles.clear();peakBullets=0;renderMs=0;lastFrame=0;simSteps=0;rankTime=uiTime=autoTime=perfTime=0;frameStats.reset();windowFrames.reset();liveFrames.reset();live={fps:0,average:0,p95:0};autoQuality.reset();renderMetrics?.reset();notices.length=0;scene?.visual.reset();sound.init();if(ctrl){ctrl.auto=false;textValue('auto','自動射擊：關');}setMode(lab?'lab':'playing');refreshHUD();refreshRanking();}
function renderJobs(isLab:boolean){
 const p=world.player,choices=isLab?JOBS:evolutionChoices(p.job,p.progress.level);let chosen:Job|undefined;
 modal.classList.add('job-modal');
 modal.innerHTML='<div class="eyebrow">'+(isLab?'ISOLATED CLASS RANGE':'EVOLUTION TERMINAL')+'</div><h2>'+(isLab?'職業測試場 · 25 種機體':(job(p.job).stage===0?'Lv.8 基礎職業進化':'Lv.22 進階職業進化'))+'</h2><p>'+ (isLab?'測試不計入正式戰局，切換將重置測試目標。':'進化免費，保留經驗、技能與未使用的 '+p.progress.points+' 點技能點。')+'</p><div class="job-grid">'+choices.map(j=>'<button class="job-card" data-job="'+j.id+'" aria-pressed="false"><img src="'+jobPreview(j)+'" alt=""><b>'+j.name+'</b><small>'+j.desc+'</small></button>').join('')+'</div><div id="jobDetails" aria-live="polite">選擇機體以查看能力及數值比較。</div><div class="foot job-foot"><button class="primary" id="confirmJob" disabled>確認'+(isLab?'切換':'進化')+'</button>'+(isLab?'<button id="leaveLab">返回測試</button><a class="lab-link" href="./">正式戰場</a>':'')+'</div>';
 const confirm=el<HTMLButtonElement>('confirmJob');const show=(j:Job)=>{chosen=j;const a=p.stats,b=mutationStats(p,classStats(p.progress,j.id));el('jobDetails').innerHTML='<b>'+j.name+'</b> ｜ '+j.desc+'<small>弱點：'+j.weak+'</small><div class="job-compare">'+([['生命',a.maxHp,b.maxHp],['移速',a.speed,b.speed],['單發',a.damage,b.damage],['裝填秒',a.interval,b.interval],['射程',a.range,b.range]] as [string,number,number][]).map(([label,x,y])=>'<span>'+label+' <b>'+Number(x.toFixed(2))+' → '+Number(y.toFixed(2))+'</b></span>').join('')+'</div>';confirm.disabled=false;modal.querySelectorAll('[data-job]').forEach(b=>b.setAttribute('aria-pressed',String((b as HTMLElement).dataset.job===j.id)));};
 modal.querySelectorAll<HTMLButtonElement>('[data-job]').forEach(b=>b.onclick=()=>show(job(b.dataset.job!)));
 confirm.onclick=()=>{if(!chosen)return;if(isLab){world=newWorld();world.selectLabJob(world.player,chosen.id);if(skillLab)labBudget(world.player);cameraX=world.player.x;cameraY=world.player.y;particles.clear();notices.length=0;peakBullets=0;rankTime=uiTime=0;scene.visual.reset();}else if(!world.evolve(p,chosen.id))return;setMode('playing');refreshHUD();refreshRanking();};
 if(isLab)el('leaveLab').onclick=()=>setMode('playing');
}
// Isolated reproducible geometry for real ability and fusion firing, never used by competitive play.
function positionBuild(id:string){const p=world.player,e=world.tanks[1],q=world.tanks[2];if(!e||!q)return;
 if(id==='infinite'){const o=OBSTACLES[0];p.x=o.x-o.r-85;p.y=o.y;e.x=o.x+o.r+70;e.y=o.y;q.x=e.x+30;q.y=e.y+80;}
 else if(id==='nuclear'){e.x=p.x+130;e.y=p.y;q.x=e.x+35;q.y=e.y+70;}
 else if(id==='swarm'){e.x=p.x+55;e.y=p.y;q.x=p.x-70;q.y=p.y+30;}
 else if(id==='blackhole'){e.x=p.x+180;e.y=p.y;q.x=p.x+185;q.y=p.y+75;}
 else if(id==='assassin'){e.x=p.x+235;e.y=p.y;q.x=e.x+40;q.y=e.y+60;}
 else if(id==='counterFort'){e.x=p.x+230;e.y=p.y;e.command={mx:0,my:0,aim:Math.PI,fire:true};q.x=p.x+275;q.y=p.y+65;}
 if(M06_BUILDS.some(b=>b.id===id)){for(const t of [e,q]){t.command.my=0;t.think=100;t.hp=t.stats.maxHp;}p.aim=0;world.reindex();}
}
const MUTATION_BUILDS:Record<string,string[]>={infinite:['doubleCore','spiral','shadow'],swarm:['swarmSplit','satellite','thunderEngine'],nuclear:['secondBoost','torrent','miniNuke'],assassin:['glass','revenge','storedBurst'],counterFort:['parasite','shieldBurst','bastion'],blackhole:['blackAmmo','chaos','frostPulse']};
function showMutationMenu(choosing:boolean){const p=world.player;renderMutations(modal,p,choosing?world.mutationOffer(p):null,id=>{if(!world.chooseMutation(p,id))return false;notices.push({text:'變異取得：'+MUTATION_MAP.get(id)!.name,time:world.time});world.combat.effect('shield',p,p,48,p.id,.5);setMode('playing');refreshHUD();return true;},()=>setMode('playing'),mutationLab&&!choosing?{grant:id=>{labBudget(p);world.grantLabMutation(p,id);setMode('playing');refreshHUD();},build:id=>{const b=M06_BUILDS.find(b=>b.id===id);if(!b)return;world=newWorld();world.selectLabJob(world.player,b.job);labBudget(world.player);for(const skill of b.skills)world.purchase(world.player,skill);for(const m of MUTATION_BUILDS[id])world.grantLabMutation(world.player,m);positionBuild(id);if(id==='swarm'){const e=world.tanks[1],d=world.combat.summons.find(s=>s.owner===world.player.id&&s.source==='satellite');if(d){d.x=world.player.x+115;d.y=world.player.y;d.hp=6;e.x=d.x+75;e.y=d.y;e.aim=Math.PI;e.command={mx:0,my:0,aim:Math.PI,fire:true};world.reindex();}}selectedAbility='native';cameraX=world.player.x;cameraY=world.player.y;particles.clear();notices.length=0;scene.visual.reset();setMode('playing');refreshHUD();refreshRanking();}}:undefined);}
function renderSkills(){renderSkillTree(modal,world.player,id=>{const ok=world.purchase(world.player,id);refreshHUD();return ok;},()=>setMode('playing'),skillLab?id=>{const build=[...M06_BUILDS,...BUILDS].find(b=>b.id===id);if(!build)return;world=newWorld();world.selectLabJob(world.player,build.job);labBudget(world.player);for(const skill of build.skills)world.purchase(world.player,skill);positionBuild(build.id);selectedAbility='native';cameraX=world.player.x;cameraY=world.player.y;particles.clear();notices.length=0;peakBullets=0;rankTime=uiTime=0;scene.visual.reset();setMode('playing');refreshHUD();refreshRanking();}:undefined);}
let radarBase:HTMLCanvasElement|undefined;
function drawRadarBase(){const c=document.createElement('canvas');c.width=c.height=140;const g=c.getContext('2d')!;const r=140/world.size;for(const z of ZONES){const m=z.edge*140;g.fillStyle='#'+z.color.toString(16).padStart(6,'0');g.fillRect(m,m,140-2*m,140-2*m);g.strokeStyle='#69838d';g.strokeRect(m+.5,m+.5,139-2*m,139-2*m);}g.fillStyle='#12232d';for(const o of OBSTACLES){g.beginPath();g.arc(o.x*r,o.y*r,o.r*r,0,Math.PI*2);g.fill();}return c;}
const textCache=new Map<string,string>();
function textValue(id:string,value:string){if(textCache.get(id)!==value){textCache.set(id,value);el(id).textContent=value;}}
function refreshHUD(){const p=world.player,l=p.progress,j=job(p.job),n=p.native;textValue('jobName',j.name);const ability=el<HTMLButtonElement>('ability'),available=options(p);if(!available.includes(selectedAbility))selectedAbility=available[0]??'native';el('abilityDock').hidden=!available.length;ability.hidden=!available.length;el('cycleAbility').hidden=available.length<2;el('jobLab').hidden=!lab;const labels={none:'',shield:'充能護盾',dash:'衝刺',deploy:'部署',gravity:'引力場',phase:'相位傳送'};if(available.length){const id=selectedAbility,ready=id==='native'?(j.ability==='dash'?(n.charges>0||world.combat.mutations.boostAvailable(p))&&n.dash<=0:n.cooldown<=0):id==='rewind'?rewindReady(p,world.time):advancedReady(p,id,world.time);const label=id==='native'?labels[j.ability]:id==='rewind'?'時空回溯':ACTIVE_NAMES[id],cd=id==='native'?n.cooldown:Math.max(0,((id==='rewind'?p.mutation.next.rewind:p.advanced.cd[id])??0)-world.time);textValue('ability',label+' · '+(id==='native'&&j.ability==='dash'?n.charges+'/'+maxCharges(j.id)+(world.combat.mutations.boostAvailable(p)?' +1':''):ready?'就緒':id==='rewind'&&cd<=0?'記錄位置中':cd.toFixed(1)+'s'));ability.disabled=!ready||!p.alive;ability.dataset.active=id;el('cycleAbility').textContent='切換 '+(available.indexOf(id)+1)+'/'+available.length;const status=available.map(x=>x==='native'?labels[j.ability]+': '+Math.max(0,n.cooldown).toFixed(1)+'s':(x==='rewind'?'時空回溯':ACTIVE_NAMES[x])+': '+Math.max(0,((x==='rewind'?p.mutation.next.rewind:p.advanced.cd[x])??0)-world.time).toFixed(1)+'s').join(' / ');el('cycleAbility').title=status;el('abilityStatus').textContent=status;}textValue('mutations','變異 '+p.mutation.owned.size+'/8');const ms=p.mutation;const statusList:string[]=[];if(mutated(p,'overdrive'))statusList.push(ms.heatUntil>world.time?'散熱 '+(ms.heatUntil-world.time).toFixed(1)+'s':'熱量 '+Math.round(ms.heat*100)+'%');if(mutated(p,'chaos'))statusList.push('元素 '+['火','冰','電','酸'][chaosElement(world.time)]);if(mutated(p,'unstable'))statusList.push(unstableActive(p,world.time)?'核心過載 · 減速':'核心穩定');if(ms.tempShield>0)statusList.push('臨時盾 '+Math.ceil(ms.tempShield));if(mutated(p,'thunderEngine'))statusList.push('電荷 '+Math.round(ms.charge*100)+'%');if(mutated(p,'secondBoost'))statusList.push('推進儲備 '+(world.combat.mutations.boostAvailable(p)?'1/1':Math.max(0,ms.boostReady-world.time).toFixed(1)+'s'));textValue('mutationState',statusList.join(' · '));textValue('shieldText',shieldCapacity(p)?'護盾 '+Math.ceil(n.shield)+' / '+shieldCapacity(p):n.charge>0?'蓄力 '+Math.round(100*n.charge/j.charge)+'%':'');textValue('level','LV.'+String(l.level).padStart(2,'0'));el('hpFill').style.width=100*p.hp/p.stats.maxHp+'%';textValue('hpText',Math.round(p.hp*10)/10+' / '+Math.round(p.stats.maxHp*10)/10);const need=xpNeeded(l.level);el('xpFill').style.width=(need?l.xp/need*100:100)+'%';textValue('xpText',need?l.xp+' / '+need+' XP':'MAX LEVEL');textValue('kills',String(p.kills));textValue('points',String(l.points));el('skills').classList.toggle('ready',l.points>0);const sec=Math.floor(world.time);textValue('alive',String(world.aliveCount)+' / '+world.tanks.length);textValue('score',String(p.score));textValue('zone',ZONES[zoneAt(p,world.size)].name);textValue('clock',String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'));
 textValue('guide',skillStress?(p.alive?'混合技能壓力測試・50人真實戰鬥':'測試機已淘汰・其餘參賽者持續交戰（僅隔離診斷）'):skillLab?'測試：'+p.skill.shots+' 次射擊 · '+p.skill.critHits+' 暴擊 · '+Math.round(p.skill.totalDamage)+' 傷害 · '+spent(l)+' 點已用':l.level===1?(world.loot.length?'靠近晶體掉落的能源碎片以取得 XP。':'射擊晶片並靠近拾取能源，累積 30 XP。'):l.points&&l.skills.size===SKILLS.length?'所有現有技能已啟用，剩餘技能點保留供後續技能樹。':l.points?'技能點已就緒，開啟下方配點終端。':'探索戰區，收集能源並迎戰機兵。');el('guide').hidden=!skillStress&&world.time>65&&!l.points;el<HTMLButtonElement>('skills').disabled=skillStress&&!p.alive;
 const mini=el<HTMLCanvasElement>('minimap').getContext('2d')!,r=140/world.size;radarBase??=drawRadarBase();mini.clearRect(0,0,140,140);mini.drawImage(radarBase,0,0);for(const t of world.tanks)if(t.alive&&(t===p||visibleTo(p,t)&&(t.x-p.x)**2+(t.y-p.y)**2<=CONFIG.radarRange**2)){mini.fillStyle=t===p?'#69f2ce':'#f5aa79';mini.fillRect(t.x*r-2,t.y*r-2,t===p?5:3,t===p?5:3);}mini.strokeStyle='#355f66';mini.strokeRect(clamp(cameraX*r-viewportWidth*r/2,0,140),clamp(cameraY*r-viewportHeight*r/2,0,140),viewportWidth*r,viewportHeight*r);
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
  el('ability').onclick=()=>ctrl.requestAbility();const cycle=()=>{if(mode!=='playing')return;const a=options(world.player);if(a.length){selectedAbility=a[(a.indexOf(selectedAbility)+1)%a.length];ctrl.clear();refreshHUD();}};el('cycleAbility').onclick=cycle;window.addEventListener('keydown',e=>{if(e.code==='KeyQ'&&!e.repeat)cycle();});el('jobLab').onclick=()=>setMode('lab');
  el('mutations').onclick=()=>setMode('mutationList');el('pause').onclick=()=>setMode('pause');el('skills').onclick=()=>setMode('skills');
  el('auto').onclick=()=>{ctrl.auto=!ctrl.auto;textValue('auto','自動射擊：'+(ctrl.auto?'開':'關'));};
  el('quality').onclick=()=>this.changeQuality();el('diagnosticsToggle').onclick=()=>{perfVisible=!perfVisible;dirty=true;showDiagnostics();};
  window.addEventListener('keydown',e=>{if(e.repeat)return;if(e.code==='Escape'&&['playing','pause','skills','mutationList'].includes(mode)){e.preventDefault();setMode(mode==='playing'?'pause':'playing');}if(e.code==='Tab'&&['playing','skills'].includes(mode)){e.preventDefault();setMode(mode==='playing'?'skills':'playing');}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')setMode('pause');});
 }
 update(_t:number,_delta:number){
  this.resizeViewport();const w=viewportWidth,h=viewportHeight,p=world.player,now=performance.now(),dt=frameElapsed(now,lastFrame,CONFIG.step);
  if(mode==='playing'){
   const s=screen();world.player.command=(dense||professionStress)&&world.time<9?{mx:mutationStress?Math.cos(p.aim)*.6:0,my:mutationStress?Math.sin(p.aim)*.6:0,aim:p.aim,fire:true,ability:professionStress}:ctrl.command(s.x,s.y,p.aim);
   acc+=dt;let steps=0;
   while(acc>=CONFIG.step&&steps++<15){
    if(ctrl.takeAbility()){if(selectedAbility==='native')p.command.ability=true;else p.command.skillAbility=selectedAbility;}if(professionStress&&world.time<9)for(const t of world.tanks)if(t.alive){t.command.ability=true;if(skillStress){const a=ACTIVE_SKILLS.filter(id=>advancedReady(t,id,world.time));t.command.skillAbility=a[0];}}world.step();simSteps++;acc-=CONFIG.step;
    for(const e of world.events){
     if(e.player){sound.play(e.type);if(e.type==='hit'&&QUALITY[quality].shake)this.cameras.main.shake(45,.001);}
     if(e.type==='death'){if(notices.length>=3)notices.shift();notices.push({text:(e.killer??'未知')+' ▸ '+(e.victim??'機兵'),time:world.time});}
     if((e.type==='hit'||e.type==='break'||e.type==='pickup'||e.type==='level'||e.type==='death')&&Math.abs(e.x-cameraX)<w/2+100&&Math.abs(e.y-cameraY)<h/2+100){
      const q=QUALITY[quality],n=e.type==='death'?q.death:q.hit;
      for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2;particles.add(e.x,e.y,Math.cos(a)*90,Math.sin(a)*90,e.type==='death'?.75:.35,e.type==='pickup'||e.type==='level'?0x69f2ce:0xffc17e,q.particles);}
     }
    }
    if(!p.alive&&!skillStress){refreshHUD();refreshRanking();setMode('dead');break;}
    // Keep measuring the isolated mixed-load run after a real elimination. No resurrection, invulnerability, or normal-match change.
    if(!p.alive&&skillStress&&ctrl.enabled){ctrl.clear();world.clearInput();ctrl.enabled=false;}
    if(world.result){refreshHUD();refreshRanking();setMode('finished');break;}
    if(!lab&&!professionStress&&nextMilestone(p)){refreshHUD();setMode(nextMilestone(p)!.kind);break;}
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
   if(this.debugDrawn){this.debug.clear();this.debugDrawn=false;}if(perfVisible&&mode==='playing'){this.debugDrawn=true;const ox=cameraX-w/2,oy=cameraY-h/2;for(const t of world.nearTanks(cameraX,cameraY,Math.max(w,h)/2)){if(t===p||!t.alive||!visibleTo(p,t)||Math.abs(t.x-cameraX)>w/2||Math.abs(t.y-cameraY)>h/2)continue;const x=t.x-ox,y=t.y-oy,b=t.brain;this.debug.lineStyle(1,0x69f2ce,.14).strokeCircle(x,y,SENSE_RANGE);if(b.aimPoint)this.debug.lineStyle(1,0xffbd65,.65).lineBetween(x,y,b.aimPoint.x-ox,b.aimPoint.y-oy);if(b.escape)this.debug.lineStyle(2,0x69f2ce,.75).lineBetween(x,y,b.escape.x-ox,b.escape.y-oy);}}
   dirty=false;if(mode==='playing')renderMs+=performance.now()-start;}
 }
}
const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',backgroundColor:'#09171e',scale:{mode:Phaser.Scale.NONE,width:window.innerWidth,height:window.innerHeight,resizeInterval:100},render:{antialias:true,antialiasGL:false,powerPreference:'high-performance',roundPixels:false},fps:{target:60},scene:[Arena]});
// Read-only diagnostic snapshot for deterministic browser testing and profiling.
Object.defineProperty(window,'coreDiagnostics',{value:()=>({mode,version:'0.7.0',difficulty:world.difficulty,aiSummary:world.aiSummary(),aiVisible:perfVisible?world.tanks.filter(t=>t!==world.player&&t.alive&&visibleTo(world.player,t)&&Math.hypot(t.x-world.player.x,t.y-world.player.y)<750).map(t=>({id:t.id,name:t.name,x:t.x,y:t.y,hp:t.hp,action:t.action,difficulty:DIFFICULTY_LABEL[t.brain.difficulty],personality:PERSONALITY_LABEL[t.brain.personality],target:t.targetId,aim:t.brain.aimPoint,escape:t.brain.escape,delay:t.brain.delay})):undefined,renderer:game.renderer.type,player:{alive:world.player.alive,job:world.player.job,native:{...world.player.native},x:world.player.x,y:world.player.y,hp:world.player.hp,level:world.player.progress.level,points:world.player.progress.points,skills:[...world.player.progress.skills],spent:spent(world.player.progress),activeSkills:options(world.player),mutations:[...world.player.mutation.owned],mutationOffer:world.player.mutation.offer?{level:world.player.mutation.offer.level,ids:[...world.player.mutation.offer.ids]}:null,mutationCounts:{...world.player.mutation.counts},mutationStatus:{heat:world.player.mutation.heat,shadowUntil:world.player.mutation.shadowUntil,rewindAt:world.player.mutation.next.rewind},advanced:{...world.player.advanced.stats},skillCooldowns:{...world.player.advanced.cd},skillStats:{shots:world.player.skill.shots,hits:world.player.skill.hitCount,crits:world.player.skill.critHits,damage:world.player.skill.totalDamage,shield:shieldCapacity(world.player)},aim:world.player.aim},rocks:world.rocks.length,loot:world.loot.length,visibleRocks:world.rocks.filter(r=>Math.hypot(r.x-world.player.x,r.y-world.player.y)<800).map(r=>({x:r.x,y:r.y,hp:r.hp})),pickups:world.loot.map(l=>({x:l.x,y:l.y})),bullets:world.bullets.count,peakBullets,tanks:world.tanks.length,alive:world.tanks.filter(t=>t.alive).length,fps:frameStats.fps,frameMs:frameStats.average,p95FrameMs:frameStats.p95(),maxFrameMs:frameStats.max,aiMs:world.aiMs,simulationMs:world.simMs,renderCpuMs:renderMs,renderSubmissionMs:renderMetrics?.submissionMs??0,renderFrames:renderMetrics?.renderFrames??0,drawCalls:renderMetrics?.hasDrawCalls?renderMetrics.drawCalls:null,simSteps,frames:frameStats.total,quality,qualityPreference:preference,live,buffer:{width:bufferWidth,height:bufferHeight},visual:scene?.visual.metrics(),particles:{active:particles.items.length,allocated:particles.allocated},aliveCount:world.aliveCount,rank:world.rankings().findIndex(t=>t===world.player)+1,score:world.player.score,result:world.result,mutationSummary:perfVisible?mutationSummary(world):undefined,combat:{summons:world.combat.summons.length,fields:world.combat.fields.length,effects:world.combat.effects.length,peakSummons:world.combat.peakSummons,peakFields:world.combat.peakFields,peakEffects:world.combat.peakEffects},stats:world.snapshot(),time:world.time,viewport:scene?{width:viewportWidth,height:viewportHeight}:null,screen:scene?screen():null})});
