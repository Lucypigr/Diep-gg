import {rank} from './attributes';
import {dist2,clamp,OBSTACLES,zoneAt,ALL_RESOURCES,randomSeed,type Vec} from './config';
import type {Tank,World} from './world';
import type {Command} from './input';
import {job} from './jobs';
import {buildState,initBuild,plannedSkill,periodicAdapt,strategyOf,PLAN_PROFILES,type BuildState} from './ai-build';
import {intelState,updateIntel,counterPlan,hazardEscape,recordCounter,type Intel,type Cue,type Hazard,type VisibleSummon} from './ai-perception';
import {shieldCapacity,spreadFactor} from './skill-combat';
import {visibleTo} from './combat';
import {rewindReady} from './mutations';
import {advancedReady,type ActiveSkill} from './advanced-skills';
import {eventIntent,type PublicEvent} from './battlefield';
import type {Bullet} from './spatial';

export const DIFFICULTIES=['novice','normal','skilled','expert','legend'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export const PERSONALITIES=['predator','farmer','opportunist','tactician','berserker','survivor','territorial','builder'] as const;
export type Personality=typeof PERSONALITIES[number];
export type MatchDifficulty='casual'|'standard'|'challenge';
export const DIFFICULTY_LABEL:Record<Difficulty,string>={novice:'新手',normal:'一般',skilled:'熟練',expert:'高手',legend:'傳奇'};
export const PERSONALITY_LABEL:Record<Personality,string>={predator:'掠食者',farmer:'農夫',opportunist:'機會主義者',tactician:'戰術家',berserker:'狂戰士',survivor:'生存主義者',territorial:'區域霸主',builder:'建構大師'};
export const PROFILES={
 novice:{min:.450,max:.750,lead:0,error:.16,dodge:.20,cover:0,candidates:3},
 normal:{min:.300,max:.450,lead:.55,error:.10,dodge:.42,cover:.12,candidates:4},
 skilled:{min:.200,max:.300,lead:.85,error:.065,dodge:.82,cover:.35,candidates:6},
 expert:{min:.130,max:.220,lead:.95,error:.035,dodge:.94,cover:.80,candidates:8},
 legend:{min:.080,max:.160,lead:1,error:.018,dodge:.98,cover:1,candidates:9}
} as const;
const COUNTS={casual:[23,18,7,1,0],standard:[10,16,14,7,2],challenge:[3,8,17,15,6]};
export function roster(n:number,mode:MatchDifficulty,seed:number){
 const rng=randomSeed(seed^0x73be51),levels=DIFFICULTIES.flatMap((d,i)=>Array.from({length:COUNTS[mode][i]},()=>d));
 const shuffle=<T>(a:T[])=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 shuffle(levels);const personalities=shuffle(Array.from({length:n},(_,i)=>PERSONALITIES[i%PERSONALITIES.length]));
 return Array.from({length:n},(_,i)=>({difficulty:levels[i%levels.length],personality:personalities[i]}));
}
type Weights={fight:number,farm:number,retreat:number,loot:number,weak:number,cover:number,territory:number};
const DEFAULT:Weights={fight:1,farm:1,retreat:1,loot:1,weak:1,cover:1,territory:0};
export const PERSONALITY_WEIGHTS:Record<Personality,Weights>={
 predator:{...DEFAULT,fight:1.10,weak:1.5,loot:.9},
 farmer:{...DEFAULT,fight:.54,farm:1.4,retreat:1.3,loot:1.25},
 opportunist:{...DEFAULT,fight:.85,weak:1.8,loot:1.45},
 tactician:{...DEFAULT,fight:1.05,cover:1.55,retreat:1.15},
 berserker:{...DEFAULT,fight:1.45,retreat:.67,farm:.78},
 survivor:{...DEFAULT,fight:.64,retreat:1.55,cover:1.3},
 territorial:{...DEFAULT,fight:1.20,territory:1,farm:1.05},
 builder:{...DEFAULT,fight:.80,farm:1.3,loot:1.3,weak:.9}
};
export const SENSE_RANGE=570,RESOURCE_RANGE=850,BULLET_RANGE=520,MEMORY_SECONDS=2.4;
type Seen={id:number,x:number,y:number,vx:number,vy:number,r:number,hp:number,at:number,aim:number,level:number,recentFight:boolean,shotAt:number};
type Rock={id:number,x:number,y:number,r:number,hp:number,type:number};
type Drop={id:number,x:number,y:number,xp:number};
type Threat={serial:number,x:number,y:number,vx:number,vy:number,r:number,life:number};
export type Observation={at:number,enemies:Seen[],rocks:Rock[],loot:Drop[],bullets:Threat[],lastHit:Vec|null,lastDamageBy:number|null,lastDamageAt:number,cues?:Cue[],hazards?:Hazard[],summons?:VisibleSummon[],publicEvent?:PublicEvent|null};
type Action='explore'|'harvest'|'loot'|'fight'|'chase'|'retreat'|'dodge'|'cover'|'unstuck'|'steal'|'eventSeek'|'eventAvoid';
type Decision={command:Command,action:Action,targetId:number|null,aimPoint?:Vec,escape?:Vec,evade?:{serial:number,until:number}};
export type Brain={build:BuildState,intel:Intel,difficulty:Difficulty,personality:Personality,home:Vec,observation:Observation|null,pending:Observation|null,due:number,delay:number,seen:Map<number,Seen>,lastHit:Vec|null,actionSince:number,decisionAt:number,aimPoint?:Vec,escape?:Vec,queries:number,decisions:number,decisionMs:number,tacticalMs:number,stuckEvents:number,shots:number,hits:number,dodgeAttempts:number,dodgeSuccess:number,evades:Map<number,{until:number,hit:boolean}>,actions:Record<string,number>,deathTime:number|null};
export function createBrain(p:Vec,difficulty:Difficulty='normal',personality:Personality='tactician'):Brain{
 return {build:buildState(),intel:intelState(),difficulty,personality,home:{x:p.x,y:p.y},observation:null,pending:null,due:0,delay:0,seen:new Map(),lastHit:null,actionSince:-10,decisionAt:-10,queries:0,decisions:0,decisionMs:0,tacticalMs:0,stuckEvents:0,shots:0,hits:0,dodgeAttempts:0,dodgeSuccess:0,evades:new Map(),actions:{},deathTime:null};
}
const angle=(a:Vec,b:Vec)=>Math.atan2(b.y-a.y,b.x-a.x);
const polar=(a:number)=>({x:Math.cos(a),y:Math.sin(a)});
const norm=(x:number,y:number)=>{const d=Math.max(1,Math.hypot(x,y));return {x:x/d,y:y/d};};
export function lineClear(a:Vec,b:Vec,padding=0){
 const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy||1;
 return !OBSTACLES.some(o=>{const u=clamp(((o.x-a.x)*dx+(o.y-a.y)*dy)/len,0,1);return (o.x-a.x-dx*u)**2+(o.y-a.y-dy*u)**2<(o.r+padding)**2;});
}
function closest<T extends Vec>(p:Vec,arr:T[],max:number,count:number,ok:(o:T)=>boolean=()=>true):T[]{
 const chosen:T[]=[];for(const o of arr){const d=dist2(p,o);if(d>max*max||!ok(o))continue;let i=chosen.length;while(i>0&&dist2(p,chosen[i-1])>d)i--;if(i<count){chosen.splice(i,0,o);if(chosen.length>count)chosen.pop();}}return chosen;
}
export function observe(t:Tank,w:World):Observation{
 const brain=t.brain,at=w.time;
 const bullets=closest(t,w.nearBullets(t.x,t.y,BULLET_RANGE),BULLET_RANGE,18,b=>b.active&&b.owner!==t.id&&lineClear(t,b));
 brain.queries+=bullets.length;
 const sense=t.job==='prototype'?SENSE_RANGE:Math.min(820,Math.max(SENSE_RANGE,job(t.job).optimal+240));
 const cues:Cue[]=[],summons:VisibleSummon[]=[],hazards:Hazard[]=[];
 const visibleSummons=closest(t,w.combat.summonIndex.query(t.x,t.y,sense),sense,12,d=>d.hp>0&&d.owner!==t.id&&lineClear(t,d));
 for(const d of visibleSummons)if(d.type!=='decoy')summons.push({id:d.id,owner:d.owner,x:d.x,y:d.y,r:d.r,hp:d.hp/d.maxHp});
 const enemies=closest(t,w.nearTanks(t.x,t.y,sense),sense,8,e=>e!==t&&e.alive&&visibleTo(t,e)&&lineClear(t,e)).map(e=>{
  const prior=brain.seen.get(e.id);
  const shot=bullets.some(b=>b.owner===e.id&&dist2(b,e)<125**2);
  const v:Seen={id:e.id,x:e.x,y:e.y,r:e.r,hp:e.hp/e.stats.maxHp,vx:e.vx,vy:e.vy,aim:e.aim,level:e.progress.level,at,shotAt:shot?at:prior?.shotAt??-100,recentFight:!!prior&&(prior.hp>e.hp/e.stats.maxHp||at-prior.shotAt<1.5)};
  // The following cues correspond to rendered traces/rings, not enemy skill or cooldown fields.
  const nearby=bullets.filter(b=>b.owner===e.id&&dist2(b,e)<210**2);
  const shield=e.native.shield>0||e.mutation.tempShield>0,charging=e.native.charge>0;
  const speed=Math.hypot(e.vx,e.vy),dash=e.native.dash>0||e.advanced.dash>0;
  const jump=!!prior&&at-prior.at<1.5&&dist2(e,prior)>(Math.max(180,(at-prior.at)*480))**2;
  const count=summons.filter(d=>d.owner===e.id).length;
  cues.push({id:e.id,shield,shot,values:{barrage:Math.min(2,nearby.length/2),blast:nearby.some(b=>b.r>=8||b.special==='nuke')?1.3:0,sniper:charging||nearby.some(b=>Math.hypot(b.vx,b.vy)>1050)?1.5:0,shield:shield?1.7:0,charge:dash?2:0,summon:Math.min(2,count),mobile:jump?2:speed>310?.85:0}});
  brain.seen.set(e.id,v);return v;
 });
 for(const d of visibleSummons)if(d.type==='decoy'&&d.hp>0&&d.owner!==t.id&&dist2(d,t)<sense**2&&lineClear(t,d)&&enemies.length<8)enemies.push({id:d.id,x:d.x,y:d.y,r:d.r,hp:d.hp/d.maxHp,vx:0,vy:0,aim:d.aim,level:1,at,shotAt:-100,recentFight:false});
 for(const [id,v] of brain.seen)if(at-v.at>MEMORY_SECONDS)brain.seen.delete(id);while(brain.seen.size>16){let id=0,min=Infinity;for(const [k,v] of brain.seen)if(v.at<min){id=k;min=v.at;}brain.seen.delete(id);}
 // Indexed local visible hazard/effect cues. Only associate an observed effect with an
 // already visible source near its origin; do not resolve a hidden owner's position.
 for(const f of closest(t,w.combat.fieldIndex.query(t.x,t.y,sense),sense,12,f=>f.life>0&&f.owner!==t.id&&lineClear(t,f))){
  const kind=['gravity','trap','blackhole','bombGravity'].includes(f.type)?'gravity':['fire','acid','plasma','trail','rift'].includes(f.type)?'element':'blast';
  hazards.push({x:f.x,y:f.y,r:f.r,life:f.life,kind});const e=enemies.find(e=>e.id===f.owner&&dist2(e,f)<270**2),c=cues.find(v=>v.id===e?.id);if(c)c.values[kind]=Math.max(c.values[kind]??0,1.6);
 }
 for(const e of closest(t,w.combat.effectIndex.query(t.x,t.y,sense),sense,8,e=>e.life>0&&e.owner!==t.id&&lineClear(t,e))){
  const seen=enemies.find(v=>v.id===e.owner&&dist2(e,v)<250**2),c=cues.find(v=>v.id===seen?.id);if(!c)continue;
  const f=e.type==='blast'?'blast':e.type==='arc'||e.type==='flame'||e.type==='frost'||e.type==='acid'?'element':e.type==='dash'?'charge':e.type==='phase'?'mobile':null;if(f)c.values[f]=Math.max(c.values[f]??0,1.5);
 }
 // Only copied values are passed to tactics; subsequent hidden motion cannot mutate them.
 const rocks=closest(t,w.nearRocks(t.x,t.y,RESOURCE_RANGE),RESOURCE_RANGE,10,r=>r.hp>0&&lineClear(t,r,5)).map(r=>({id:r.id,x:r.x,y:r.y,r:r.r,hp:r.hp,type:r.type}));
 const loot=closest(t,w.nearLoot(t.x,t.y,650),650,8,l=>lineClear(t,l)).map(l=>({id:l.id,x:l.x,y:l.y,xp:l.xp}));
 if(w.battlefield.specials.size)hazards.push(...w.battlefield.warnings(t,sense));
 return {publicEvent:w.battlefield.info,at,enemies,rocks,loot,bullets:bullets.map(b=>({serial:b.serial,x:b.x,y:b.y,vx:b.vx,vy:b.vy,r:b.r,life:b.life})),lastHit:brain.lastHit&&at-t.lastDamageAt<2?{...brain.lastHit}:null,lastDamageBy:t.lastDamageBy,lastDamageAt:t.lastDamageAt,cues,hazards,summons};
}
export function intercept(origin:Vec,target:Vec,velocity:Vec,speed:number,range:number):Vec|null{
 const x=target.x-origin.x,y=target.y-origin.y,a=velocity.x**2+velocity.y**2-speed**2,b=2*(x*velocity.x+y*velocity.y),c=x*x+y*y;
 let time=Infinity;
 if(c<1e-8)return {...target};
 if(Math.abs(a)<1e-8){if(Math.abs(b)>1e-8&&-c/b>=0)time=-c/b;}
 else{const d=b*b-4*a*c;if(d>=0){const root=Math.sqrt(d);for(const r of [(-b-root)/(2*a),(-b+root)/(2*a)])if(r>=0&&r<time)time=r;}}
 if(!Number.isFinite(time)||time*speed>range)return null;
 return {x:target.x+velocity.x*time,y:target.y+velocity.y*time};
}
export function collisionRisk(t:Vec,vel:Vec,r:number,b:Threat,horizon=.6){
 const x=b.x-t.x,y=b.y-t.y,vx=b.vx-vel.x,vy=b.vy-vel.y,den=vx*vx+vy*vy;
 if(x*vx+y*vy>=0&&x*x+y*y>(r+b.r+4)**2)return 0;
 const u=clamp(-(x*vx+y*vy)/(den||1),0,Math.min(horizon,b.life));
 const d=Math.hypot(x+vx*u,y+vy*u),radius=r+b.r+6;
 if(d>=radius||b.life<=0)return 0;
 if(!lineClear(b,{x:b.x+b.vx*u,y:b.y+b.vy*u},b.r))return 0;
 return (1-d/radius)*(.9+.6*(1-u/horizon));
}
function steer(t:Tank,w:World,desired:Vec,rocks:Rock[]){
 let x=desired.x,y=desired.y;
 for(const o of [...OBSTACLES,...rocks.slice(0,4)]){const dx=t.x-o.x,dy=t.y-o.y,d=Math.hypot(dx,dy);if(d<o.r+t.r+95&&d>0&&x*dx+y*dy<0){const side=(x*(-dy)+y*dx)>=0?1:-1;x+=(-dy*side+dx*.8)/d*1.4;y+=(dx*side+dy*.8)/d*1.4;}}
 if(t.x<100&&x<0)x+=1.4;if(t.x>w.size-100&&x>0)x-=1.4;
 if(t.y<100&&y<0)y+=1.4;if(t.y>w.size-100&&y>0)y-=1.4;
 return norm(x,y);
}
function apply(t:Tank,w:World,d:Decision){
 const b=t.brain;if(t.action!==d.action)b.actionSince=w.time;t.action=d.action;t.targetId=d.targetId;b.aimPoint=d.aimPoint;b.escape=d.escape;b.decisionAt=w.time;b.actions[d.action]=(b.actions[d.action]??0)+1;
 if(d.evade&&!b.evades.has(d.evade.serial)){b.evades.set(d.evade.serial,{until:d.evade.until,hit:false});b.dodgeAttempts++;}
 return d.command;
}
function tactical(t:Tank,w:World,o:Observation):Decision{
 const j=job(t.job),b=t.brain,p=PROFILES[b.difficulty],weights=PERSONALITY_WEIGHTS[b.personality],hp=t.hp/t.stats.maxHp,age=w.time-o.at;
 initBuild(t,w.seed);updateIntel(t,o.cues??[],o.at);const style=strategyOf(t).style;
 const preferred=(t.job==='prototype'?clamp(t.stats.range*.46,240,365):j.optimal)+(t.progress.skills.has('longRange')?55:0)+(t.progress.skills.has('explosive')?22:0);
 const ownOptimal=preferred+(j.family==='sniper'||style==='sniper'||style==='ambush'?55:style==='charge'&&(j.ram>0||(t.progress.skills.has('impact')||rank(t.progress,'impact')>0))?-60:style==='summon'?20:style==='control'?-35:0);
 const enemies=o.enemies.map(e=>({...e,x:e.x+e.vx*Math.min(age,.25)*p.lead,y:e.y+e.vy*Math.min(age,.25)*p.lead}));
 const near=enemies.filter(e=>dist2(t,e)<360**2),threat=enemies[0],loot=o.loot[0],zone=zoneAt(t,w.size);
 const rock=o.rocks.reduce<Rock|undefined>((best,r)=>!best||ALL_RESOURCES[r.type].xp/(80+Math.sqrt(dist2(t,r))+r.hp*4)>ALL_RESOURCES[best.type].xp/(80+Math.sqrt(dist2(t,best))+best.hp*4)?r:best,undefined);
 const fightTarget=enemies.reduce<Seen|undefined>((best,e)=>{
  const score=(v:Seen)=>(o.publicEvent?.kind==='bounty'&&o.publicEvent.phase==='active'&&o.publicEvent.targetId===v.id&&hp>.7&&b.personality==='predator'?.32:0)+(1-v.hp)*weights.weak+.55*(1-Math.sqrt(dist2(t,v))/SENSE_RANGE)+(v.recentFight&&b.personality==='opportunist'?.45:0)+(b.personality==='territorial'&&dist2(v,b.home)<450**2?.35:0);
  return !best||score(e)>score(best)?e:best;
 },undefined);
 const d=fightTarget?Math.sqrt(dist2(t,fightTarget)):Infinity,td=threat?Math.sqrt(dist2(t,threat)):Infinity;
 const counter=counterPlan(t,fightTarget,w.time,d,ownOptimal,t.stats.range);
 if(w.time-b.build.lastAdapt>=15&&b.difficulty!=='novice')periodicAdapt(t,w.time,counter.feature??'combat');
 const ownRisk=1+Math.min(.22,b.build.feedback.nearHurt/200)+Number(t.mutation.owned.has('glass'))*.18;
 const options:{action:Action,value:number,target?:Vec&{id?:number}}[]=[{action:'explore',value:.16,target:t.goal}];
 if(rock)options.push({action:'harvest',value:(.83+Math.min(.85,ALL_RESOURCES[rock.type].xp/400))*weights.farm*(rock.type===6&&hp<.65?.38:rock.type===5&&hp<.48?.55:1),target:rock});
 const event=eventIntent(t,o.publicEvent??null,near.length,w.time,w.size,style);if(event)options.push(event);
 if(loot)options.push({action:near.length?'steal':'loot',value:(1.12+Math.min(.38,loot.xp/260)-Math.sqrt(dist2(t,loot))/900)*weights.loot,target:loot});
 if(fightTarget){
  const opportunity=(1-fightTarget.hp)*.65*weights.weak+(fightTarget.recentFight&&b.personality==='opportunist'?.62:0);
  const retaliation=o.lastDamageBy===fightTarget.id&&o.at-o.lastDamageAt<2?.30:0;
  const local=!w.competitive?1.65:.08+zone*.07+(d<125?.20:0)+clamp((w.time-240)/800,0,1)*.34;
  const territorial=b.personality==='territorial'&&dist2(fightTarget,b.home)<420**2?.48:0;
  const initiative=w.time>120&&hp>.72&&near.length<=1&&d<450?(b.personality==='berserker'?.28:b.personality==='tactician'&&fightTarget.shotAt>o.at-.4?.16:0):0;
  const value=(local+opportunity+retaliation+territorial+initiative+(!rock&&!loot?.36:0))*weights.fight*(.6+.4*hp)*(w.competitive&&w.time<60?.75:1)-Math.max(0,near.length-1)*.20;
  options.push({action:d>410?'chase':'fight',value:value*counter.fight,target:fightTarget});
 }
 if(threat||o.lastHit&&hp<.47){
  const risk=(1-hp)*1.85+(td<190?.65:td<330?.25:0)+Math.max(0,near.length-1)*.38;
  options.push({action:'retreat',value:risk*weights.retreat*counter.retreat*ownRisk,target:threat??o.lastHit!});
  if(threat&&p.cover>.1&&hp<.83)options.push({action:'cover',value:risk*weights.retreat*p.cover*weights.cover*(counter.cover?1.35:1),target:threat});
 }
 let best=options[0];for(const v of options){const boost=v.action===t.action&&w.time-b.actionSince<.8?.20:0;if(v.value+boost>best.value+(best.action===t.action&&w.time-b.actionSince<.8?.20:0))best=v;}
 recordCounter(t,'unknown',0,null);
 let action=best.action,target=best.target,desired=polar(angle(t,target??t.goal)),aim=t.aim,aimPoint:Vec|undefined,fire=false;
 if((action==='eventSeek'||action==='eventAvoid')&&target&&o.publicEvent){
  w.battlefield.intention(o.publicEvent.id,t,action==='eventAvoid');
  if(action==='eventAvoid'){desired=polar(angle(target,t));if(threat){aim=angle(t,threat);fire=td<160&&lineClear(t,threat);}}
  else if(o.publicEvent.kind==='core'&&rock?.type===6){aim=angle(t,rock);aimPoint=rock;fire=dist2(t,rock)<t.stats.range**2;if(dist2(t,rock)<Math.max(230,t.stats.range*.52)**2)desired=polar(angle(rock,t));}
  else if(o.publicEvent.kind==='bounty'&&fightTarget&&fightTarget.id===o.publicEvent.targetId){target=fightTarget;desired=polar(angle(t,fightTarget));action='chase';}
 }
 if(action==='explore'){
  const remembered=[...b.seen.values()].filter(e=>w.time-e.at<=MEMORY_SECONDS&&!o.enemies.some(v=>v.id===e.id)).sort((a,c)=>c.at-a.at)[0];
  if(remembered&&hp>.7&&!rock&&!loot&&weights.fight>1.01){target=remembered;action='chase';desired=polar(angle(t,remembered));}
  else{if(dist2(t,t.goal)<100**2||w.rng()<.025)t.goal=b.personality==='territorial'?{x:clamp(b.home.x+(w.rng()-.5)*850,100,w.size-100),y:clamp(b.home.y+(w.rng()-.5)*850,100,w.size-100)}:w.position();target=t.goal;desired=polar(angle(t,t.goal));}
 }
 if(action==='harvest'&&rock){aim=angle(t,rock);aimPoint=rock;fire=dist2(t,rock)<t.stats.range**2;if(dist2(t,rock)<(j.ram?85:185)**2)desired={x:0,y:0};}
 if((action==='fight'||action==='chase')&&fightTarget&&target?.id===fightTarget.id){
  const v={x:fightTarget.vx*p.lead,y:fightTarget.vy*p.lead},point=intercept(t,fightTarget,v,j.weapon==='beam'||j.weapon==='pulse'?5000:t.stats.bulletSpeed,t.stats.range);
  aimPoint=point??fightTarget;aim=angle(t,aimPoint);if(Math.hypot(fightTarget.vx,fightTarget.vy)>5)aim+=(w.rng()-.5)*p.error*2*spreadFactor(t,w.time);
  fire=!!point&&lineClear(t,aimPoint,t.stats.bulletRadius);
  const side=(t.id%2?1:-1)*(counter.side&&Math.floor(w.time/1.7)%2?-1:1),optimal=counter.distance,toward=angle(t,fightTarget);
  desired=polar(d<optimal-65?toward+Math.PI:d>optimal+75?toward:toward+side*Math.PI/2);
  if(p.cover>.5&&w.time-fightTarget.shotAt<.22&&hp>.75&&d>optimal&&!counter.side)desired=polar(toward);
  // Rammers need room to accelerate again; remaining in contact between
  // legal dash windows is usually ineffective. Re-enter only after separation.
  if((j.ram>0||(t.progress.skills.has('impact')||rank(t.progress,'impact')>0)&&style==='charge')&&d<135&&t.native.dash<=0&&t.advanced.dash<=0){
   const recently=b.build.lastAbilityAt+1.4>w.time&&['native:dash','dashSkill'].includes(b.build.lastAbility);
   if(recently||t.native.charges<=0&&(t.advanced.cd.dashSkill??0)>w.time||Math.hypot(t.vx,t.vy)<180)desired=polar(toward+Math.PI);
  }
  if(counter.side>.65&&d>optimal+75&&counter.feature==='sniper')desired=polar(toward+side*.50);
  // A visible shield alone is not a reason to stop attacking: only briefly wait
  // if recent own impacts were mostly absorbed, and the shooter can afford a pause.
  if(counter.holdFire&&d>ownOptimal*.85&&hp>.65&&b.build.feedback.shielded>12&&b.build.feedback.shielded>b.build.feedback.damage*1.6&&Math.floor(w.time*2)%5===0)fire=false;
  if(style==='defense'&&t.mutation.owned.has('bastion')&&hp>.65&&d>optimal-60&&d<optimal+60&&!counter.side)desired={x:0,y:0};
  if(counter.feature==='summon'&&p.cover>.3){const summon=(o.summons??[]).filter(s=>s.owner===fightTarget.id&&dist2(t,s)<Math.min(300,t.stats.range)**2).sort((a,c)=>dist2(t,a)-dist2(t,c))[0];if(summon&&d>Math.sqrt(dist2(t,summon))+75&&lineClear(t,summon)){target=summon;aimPoint=summon;aim=angle(t,summon);fire=true;}}
  if(counter.feature)recordCounter(t,counter.feature,counter.confidence,fightTarget.id);else recordCounter(t,'unknown',counter.confidence,fightTarget.id);
 }
 if(action==='retreat'||action==='cover'){
  if(counter.feature)recordCounter(t,counter.feature,counter.confidence,fightTarget?.id??null);
  const from=target??threat??o.lastHit??t.goal;desired=polar(angle(from,t));let cover:Vec|undefined;
  if(action==='cover'&&threat){let score=Infinity;for(const wall of OBSTACLES){if(dist2(t,wall)>540**2)continue;const a=angle(fightTarget??threat,wall),v=polar(a),q={x:wall.x+v.x*(wall.r+t.r+35),y:wall.y+v.y*(wall.r+t.r+35)};const cost=dist2(t,q);if(q.x<t.r||q.y<t.r||q.x>w.size-t.r||q.y>w.size-t.r||cost>=score)continue;score=cost;cover=q;}if(cover){desired=polar(angle(t,cover));if(dist2(t,cover)<35**2)desired={x:0,y:0};}else action='retreat';}
  if(fightTarget){aimPoint=fightTarget;aim=angle(t,fightTarget);fire=d<150&&o.at-o.lastDamageAt<2&&lineClear(t,fightTarget,t.stats.bulletRadius);}
 }
 if((action==='loot'||action==='steal')&&target)aim=angle(t,target);
 // Detect lack of progress only while commanded to move.
 if(w.time>1&&Math.hypot(t.command.mx,t.command.my)>.35&&dist2(t,t.lastDecisionPosition)<Math.max(5,(w.time-b.decisionAt)*t.stats.speed*.18)**2)t.stuck++;else t.stuck=0;
 if(t.stuck>=4){desired=polar(angle(t,b.home)+Math.PI*.55*(t.id%2?1:-1));t.goal=w.position();action='unstuck';t.stuck=0;b.stuckEvents++;}
 t.lastDecisionPosition={x:t.x,y:t.y};
 let move=Math.hypot(desired.x,desired.y)>.01?steer(t,w,desired,o.rocks):desired,escape:Vec|undefined,evade:Decision['evade'];
 const avoid=hazardEscape(t,move,o.hazards??[],w.time,age);if(avoid&&PLAN_PROFILES[b.difficulty].control>.4){move=steer(t,w,avoid,o.rocks);action='dodge';escape={x:t.x+move.x*120,y:t.y+move.y*120};recordCounter(t,'hazard',1,fightTarget?.id??null);}
 const threats=o.bullets.map(v=>({...v,x:v.x+v.vx*age,y:v.y+v.vy*age,life:v.life-age})).filter(v=>v.life>0);
 let max=0,critical:Threat|undefined;
 for(const v of threats){const q=collisionRisk(t,{x:t.vx,y:t.vy},t.r,v);if(q>max){max=q;critical=v;}}
 if(critical&&max>.10&&w.rng()<p.dodge){
  const risk=(v:Vec)=>{const velocity={x:(t.vx+v.x*t.stats.speed)*.5,y:(t.vy+v.y*t.stats.speed)*.5};let s=0;for(const q of threats)s+=collisionRisk(t,velocity,t.r,q);const dest={x:t.x+velocity.x*.45,y:t.y+velocity.y*.45};if(dest.x<t.r||dest.x>w.size-t.r||dest.y<t.r||dest.y>w.size-t.r||!lineClear(t,dest,t.r))s+=5;return s;};
  let value=risk(move),choice=move;const base=angle(t,critical),bulletAngle=Math.atan2(critical.vy,critical.vx);
  const candidates=[bulletAngle+Math.PI/2,bulletAngle-Math.PI/2,bulletAngle+Math.PI,base+Math.PI/4,base-Math.PI/4,0,Math.PI/2,Math.PI,Math.PI*1.5];
  for(const a of candidates.slice(0,p.candidates)){const v=steer(t,w,polar(a),o.rocks),cost=risk(v)+.04*(1-v.x*desired.x-v.y*desired.y);if(cost<value-.015){value=cost;choice=v;}}
  if(choice!==move){move=choice;action='dodge';escape={x:t.x+move.x*120,y:t.y+move.y*120};evade={serial:critical.serial,until:w.time+Math.min(.65,critical.life)};}
 }
 if(!escape&&(action==='cover'||action==='retreat'||action==='unstuck'))escape={x:t.x+move.x*120,y:t.y+move.y*120};
 const inCombat=action==='fight'||action==='chase',inDanger=action==='retreat'||action==='dodge'||action==='cover'||action==='eventAvoid';
 const canUse=j.ability==='dash'?t.native.dash<=0&&t.advanced.dash<=0&&(t.native.charges>0||w.combat.mutations.boostAvailable(t)):t.native.cooldown<=0;
 const safeDash=(a:number,dis:number)=>{const q={x:t.x+Math.cos(a)*dis,y:t.y+Math.sin(a)*dis};return q.x>t.r&&q.y>t.r&&q.x<w.size-t.r&&q.y<w.size-t.r&&lineClear(t,q,t.r);};
 const aggressive=hp>.50&&near.length<3&&(!counter.shield||style==='charge'||j.ram>0||t.progress.skills.has('kineticNuke'))&&safeDash(aim,Math.min(170,d));
 const closeStyle=j.family==='striker'||style==='charge'&&((t.progress.skills.has('impact')||rank(t.progress,'impact')>0)||j.ram>0);
 const approach=closeStyle?d<330&&d>65&&aggressive:(style==='ambush'||j.family==='assault')&&j.family!=='sniper'&&d<240&&d>100&&aggressive;
 const threatenedClose=j.family==='sniper'&&d<245&&!!fightTarget;
 if(threatenedClose&&fightTarget){const away=polar(angle(fightTarget,t)),v=steer(t,w,away,o.rocks);if(action!=='dodge')move=v;}
 const retreatAngle=Math.atan2(move.y,move.x);
 const dashEscape=(inDanger||threatenedClose)&&safeDash(retreatAngle,110);
 const ability=canUse&&(j.ability==='deploy'&&(inCombat||action==='harvest')||j.ability==='shield'&&hp<.80&&t.native.shield<shieldCapacity(t)*.6&&!!threat||j.ability==='dash'&&((inCombat&&approach)||dashEscape)||j.ability==='gravity'&&!!threat&&d<310&&inCombat||j.ability==='phase'&&(inDanger||inCombat&&style==='mobile'&&hp>.65&&d>ownOptimal+65&&d<450&&aggressive));
 if(ability&&(j.ability==='dash'||j.ability==='phase')&&(inDanger||threatenedClose)){aim=retreatAngle;fire=false;}else if(ability&&j.ability==='dash'&&inCombat&&fightTarget){aim=angle(t,fightTarget);}
 let skillAbility:ActiveSkill|'rewind'|undefined;const ready=(id:ActiveSkill)=>advancedReady(t,id,w.time);
 const prior=t.mutation.history.find(h=>w.time-h.time>=2.8);
 const safeRewind=prior&&threat&&dist2(prior,threat)>dist2(t,threat)+100**2&&!(o.hazards??[]).some(f=>dist2(f,prior)<(f.r+t.r)**2);
 const controlActive=fightTarget&&w.combat.fieldIndex.query(fightTarget.x,fightTarget.y,180).some(f=>f.owner===t.id&&f.life>.5&&['blackhole','trap','gravity','bombGravity'].includes(f.type)&&dist2(f,fightTarget)<f.r**2);
 if(inDanger&&rewindReady(t,w.time)&&hp<.55&&safeRewind)skillAbility='rewind';else if((inDanger||threatenedClose)&&ready('teleport'))skillAbility='teleport';else if((dashEscape||inCombat&&approach)&&ready('dashSkill')&&t.native.dash<=0&&t.advanced.dash<=0)skillAbility='dashSkill';
 else if(inCombat&&!controlActive&&d<300&&ready('singularity')&&!!fightTarget&&lineClear(t,fightTarget))skillAbility='singularity';else if(inCombat&&!controlActive&&d<270&&ready('gravityTrap')&&!!fightTarget&&lineClear(t,fightTarget))skillAbility='gravityTrap';else if((inCombat||action==='harvest')&&ready('turret'))skillAbility='turret';else if(inCombat&&d<500&&ready('command')&&w.combat.summonIndex.query(t.x,t.y,400).some(s=>s.owner===t.id&&s.hp>0&&s.type!=='decoy'))skillAbility='command';else if(inCombat&&d<160&&ready('suicideLegion')&&w.combat.summonIndex.query(t.x,t.y,200).some(s=>s.owner===t.id&&s.hp>0&&s.type!=='decoy'&&fightTarget&&dist2(s,fightTarget)<85**2))skillAbility='suicideLegion';
 if(inCombat&&d>ownOptimal+110&&hp>.78&&style==='ambush'&&(t.progress.skills.has('firstShot')||t.mutation.owned.has('storedBurst'))&&w.time-t.native.lastFire<1.6&&t.native.charge<=0&&near.length===0)fire=false;
 if(inCombat&&style==='mobile'&&!skillAbility&&ready('teleport')&&d>ownOptimal+65&&d<450&&aggressive)skillAbility='teleport';
 if(skillAbility&&(inDanger||threatenedClose)&&(skillAbility==='dashSkill'||skillAbility==='teleport')){aim=retreatAngle;fire=false;}else if(skillAbility==='dashSkill'&&inCombat&&fightTarget)aim=angle(t,fightTarget);if(t.native.dash>0&&j.ability==='dash')aim=t.aim;
 return {command:{mx:move.x,my:move.y,aim,fire,ability:ability&&!skillAbility,skillAbility},action,targetId:target?.id??null,aimPoint,escape,evade};
}
// Synchronous evaluation for isolated fixtures and player-controller simulations.
// Normal AI uses tickAI below, including the reaction-delay queue.
export function decide(t:Tank,w:World):Command{const o=observe(t,w);t.brain.observation=o;return apply(t,w,tactical(t,w,o));}
export function tickAI(t:Tank,w:World,dt:number):boolean{
 const b=t.brain;
 for(const [id,e] of b.evades)if(w.time>=e.until){if(!e.hit&&t.alive)b.dodgeSuccess++;b.evades.delete(id);}
 t.think-=dt;if(b.pending&&w.time+1e-8>=b.due){
  const o=b.pending;b.pending=null;b.observation=o;const start=performance.now();t.command=apply(t,w,tactical(t,w,o));b.tacticalMs+=performance.now()-start;b.decisions++;t.think=.035+(1-PROFILES[b.difficulty].lead)*.045;return true;
 }
 if(!b.pending&&t.think<=0){const p=PROFILES[b.difficulty];b.pending=observe(t,w);b.delay=p.min+w.rng()*(p.max-p.min);b.due=w.time+b.delay;}
 return false;
}
export function nextSkill(t:Tank){return plannedSkill(t);}
