import {dist2,clamp,OBSTACLES,zoneAt,RESOURCES,randomSeed,type Vec} from './config';
import type {Tank,World} from './world';
import type {Command} from './input';
import {job} from './jobs';
import {SKILLS,SKILL_MAP,spent} from './skills';
import {shieldCapacity,spreadFactor} from './skill-combat';
import {visibleTo} from './combat';
import {rewindReady} from './mutations';
import {advancedReady,type ActiveSkill} from './advanced-skills';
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
export type Observation={at:number,enemies:Seen[],rocks:Rock[],loot:Drop[],bullets:Threat[],lastHit:Vec|null,lastDamageBy:number|null,lastDamageAt:number};
type Action='explore'|'harvest'|'loot'|'fight'|'chase'|'retreat'|'dodge'|'cover'|'unstuck'|'steal';
type Decision={command:Command,action:Action,targetId:number|null,aimPoint?:Vec,escape?:Vec,evade?:{serial:number,until:number}};
export type Brain={difficulty:Difficulty,personality:Personality,home:Vec,observation:Observation|null,pending:Observation|null,due:number,delay:number,seen:Map<number,Seen>,lastHit:Vec|null,actionSince:number,decisionAt:number,aimPoint?:Vec,escape?:Vec,queries:number,decisions:number,decisionMs:number,stuckEvents:number,shots:number,hits:number,dodgeAttempts:number,dodgeSuccess:number,evades:Map<number,{until:number,hit:boolean}>,actions:Record<string,number>,deathTime:number|null};
export function createBrain(p:Vec,difficulty:Difficulty='normal',personality:Personality='tactician'):Brain{
 return {difficulty,personality,home:{x:p.x,y:p.y},observation:null,pending:null,due:0,delay:0,seen:new Map(),lastHit:null,actionSince:-10,decisionAt:-10,queries:0,decisions:0,decisionMs:0,stuckEvents:0,shots:0,hits:0,dodgeAttempts:0,dodgeSuccess:0,evades:new Map(),actions:{},deathTime:null};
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
 const enemies=closest(t,w.nearTanks(t.x,t.y,sense),sense,8,e=>e!==t&&e.alive&&visibleTo(t,e)&&lineClear(t,e)).map(e=>{
  const prior=brain.seen.get(e.id);
  const shot=bullets.some(b=>b.owner===e.id&&dist2(b,e)<125**2);
  const v:Seen={id:e.id,x:e.x,y:e.y,r:e.r,hp:e.hp/e.stats.maxHp,vx:e.vx,vy:e.vy,aim:e.aim,level:e.progress.level,at,shotAt:shot?at:prior?.shotAt??-100,recentFight:!!prior&&(prior.hp>e.hp/e.stats.maxHp||at-prior.shotAt<1.5)};
  brain.seen.set(e.id,v);return v;
 });
 for(const d of w.combat.summonIndex.query(t.x,t.y,sense))if(d.type==='decoy'&&d.hp>0&&d.owner!==t.id&&dist2(d,t)<sense**2&&lineClear(t,d)&&enemies.length<8)enemies.push({id:d.id,x:d.x,y:d.y,r:d.r,hp:d.hp/d.maxHp,vx:0,vy:0,aim:d.aim,level:1,at,shotAt:-100,recentFight:false});
 for(const [id,v] of brain.seen)if(at-v.at>MEMORY_SECONDS)brain.seen.delete(id);
 // Only copied values are passed to tactics; subsequent hidden motion cannot mutate them.
 const rocks=closest(t,w.nearRocks(t.x,t.y,RESOURCE_RANGE),RESOURCE_RANGE,10,r=>r.hp>0&&lineClear(t,r,5)).map(r=>({id:r.id,x:r.x,y:r.y,r:r.r,hp:r.hp,type:r.type}));
 const loot=closest(t,w.nearLoot(t.x,t.y,650),650,8,l=>lineClear(t,l)).map(l=>({id:l.id,x:l.x,y:l.y,xp:l.xp}));
 return {at,enemies,rocks,loot,bullets:bullets.map(b=>({serial:b.serial,x:b.x,y:b.y,vx:b.vx,vy:b.vy,r:b.r,life:b.life})),lastHit:brain.lastHit&&at-t.lastDamageAt<2?{...brain.lastHit}:null,lastDamageBy:t.lastDamageBy,lastDamageAt:t.lastDamageAt};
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
 const enemies=o.enemies.map(e=>({...e,x:e.x+e.vx*Math.min(age,.25)*p.lead,y:e.y+e.vy*Math.min(age,.25)*p.lead}));
 const near=enemies.filter(e=>dist2(t,e)<360**2),threat=enemies[0],loot=o.loot[0],zone=zoneAt(t,w.size);
 const rock=o.rocks.reduce<Rock|undefined>((best,r)=>!best||RESOURCES[r.type].xp/(80+Math.sqrt(dist2(t,r))+r.hp*4)>RESOURCES[best.type].xp/(80+Math.sqrt(dist2(t,best))+best.hp*4)?r:best,undefined);
 const fightTarget=enemies.reduce<Seen|undefined>((best,e)=>{
  const score=(v:Seen)=>(1-v.hp)*weights.weak+.55*(1-Math.sqrt(dist2(t,v))/SENSE_RANGE)+(v.recentFight&&b.personality==='opportunist'?.45:0)+(b.personality==='territorial'&&dist2(v,b.home)<450**2?.35:0);
  return !best||score(e)>score(best)?e:best;
 },undefined);
 const d=fightTarget?Math.sqrt(dist2(t,fightTarget)):Infinity,td=threat?Math.sqrt(dist2(t,threat)):Infinity;
 const options:{action:Action,value:number,target?:Vec&{id?:number}}[]=[{action:'explore',value:.16,target:t.goal}];
 if(rock)options.push({action:'harvest',value:(.83+RESOURCES[rock.type].xp/400)*weights.farm,target:rock});
 if(loot)options.push({action:near.length?'steal':'loot',value:(1.12+Math.min(.38,loot.xp/260)-Math.sqrt(dist2(t,loot))/900)*weights.loot,target:loot});
 if(fightTarget){
  const opportunity=(1-fightTarget.hp)*.65*weights.weak+(fightTarget.recentFight&&b.personality==='opportunist'?.62:0);
  const retaliation=o.lastDamageBy===fightTarget.id&&o.at-o.lastDamageAt<2?.30:0;
  const local=!w.competitive?1.65:.08+zone*.07+(d<125?.20:0)+clamp((w.time-240)/800,0,1)*.34;
  const territorial=b.personality==='territorial'&&dist2(fightTarget,b.home)<420**2?.48:0;
  const initiative=w.time>120&&hp>.72&&near.length<=1&&d<450?(b.personality==='berserker'?.28:b.personality==='tactician'&&fightTarget.shotAt>o.at-.4?.16:0):0;
  const value=(local+opportunity+retaliation+territorial+initiative+(!rock&&!loot?.36:0))*weights.fight*(.6+.4*hp)*(w.competitive&&w.time<60?.75:1)-Math.max(0,near.length-1)*.20;
  options.push({action:d>410?'chase':'fight',value,target:fightTarget});
 }
 if(threat||o.lastHit&&hp<.47){
  const risk=(1-hp)*1.85+(td<190?.65:td<330?.25:0)+Math.max(0,near.length-1)*.38;
  options.push({action:'retreat',value:risk*weights.retreat,target:threat??o.lastHit!});
  if(threat&&p.cover>.1&&hp<.83)options.push({action:'cover',value:risk*weights.retreat*p.cover*weights.cover,target:threat});
 }
 let best=options[0];for(const v of options){const boost=v.action===t.action&&w.time-b.actionSince<.8?.20:0;if(v.value+boost>best.value+(best.action===t.action&&w.time-b.actionSince<.8?.20:0))best=v;}
 let action=best.action,target=best.target,desired=polar(angle(t,target??t.goal)),aim=t.aim,aimPoint:Vec|undefined,fire=false;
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
  const side=t.id%2?1:-1,optimal=(t.job==='prototype'?clamp(t.stats.range*.46,240,365):j.optimal)+(t.progress.skills.has('longRange')?55:0)+(t.progress.skills.has('explosive')?22:0),toward=angle(t,fightTarget);
  desired=polar(d<optimal-65?toward+Math.PI:d>optimal+75?toward:toward+side*Math.PI/2);
  if(p.cover>.5&&w.time-fightTarget.shotAt<.22&&hp>.75&&d>optimal)desired=polar(toward);
 }
 if(action==='retreat'||action==='cover'){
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
 const inCombat=action==='fight'||action==='chase',inDanger=action==='retreat'||action==='dodge'||action==='cover';
 const canUse=t.native.cooldown<=0||j.ability==='dash'&&(t.native.charges>0||w.combat.mutations.boostAvailable(t));
 const ability=canUse&&(j.ability==='deploy'&&(inCombat||action==='harvest')||j.ability==='shield'&&hp<.80&&t.native.shield<shieldCapacity(t)*.6&&!!threat||j.ability==='dash'&&((inCombat&&d<300&&d>65)||inDanger)||j.ability==='gravity'&&!!threat&&d<310&&inCombat||j.ability==='phase'&&(inDanger||inCombat&&hp<.65&&d<240));
 if(ability&&(j.ability==='dash'||j.ability==='phase')&&inDanger)aim=Math.atan2(move.y,move.x);
 let skillAbility:ActiveSkill|'rewind'|undefined;const ready=(id:ActiveSkill)=>advancedReady(t,id,w.time);
 if(inDanger&&rewindReady(t,w.time))skillAbility='rewind';else if(inDanger&&ready('teleport'))skillAbility='teleport';else if((inDanger||inCombat&&d>75&&d<270)&&ready('dashSkill'))skillAbility='dashSkill';
 else if(inCombat&&d<360&&ready('singularity'))skillAbility='singularity';else if(inCombat&&d<320&&ready('gravityTrap'))skillAbility='gravityTrap';else if((inCombat||action==='harvest')&&ready('turret'))skillAbility='turret';else if(inCombat&&ready('command'))skillAbility='command';else if(inCombat&&d<160&&ready('suicideLegion'))skillAbility='suicideLegion';
 if(skillAbility&&inDanger&&(skillAbility==='dashSkill'||skillAbility==='teleport'))aim=Math.atan2(move.y,move.x);
 return {command:{mx:move.x,my:move.y,aim,fire,ability:ability&&!skillAbility,skillAbility},action,targetId:target?.id??null,aimPoint,escape,evade};
}
// Synchronous evaluation for isolated fixtures and player-controller simulations.
// Normal AI uses tickAI below, including the reaction-delay queue.
export function decide(t:Tank,w:World):Command{const o=observe(t,w);t.brain.observation=o;return apply(t,w,tactical(t,w,o));}
export function tickAI(t:Tank,w:World,dt:number):boolean{
 const b=t.brain;
 for(const [id,e] of b.evades)if(w.time>=e.until){if(!e.hit&&t.alive)b.dodgeSuccess++;b.evades.delete(id);}
 t.think-=dt;if(b.pending&&w.time+1e-8>=b.due){
  const o=b.pending;b.pending=null;b.observation=o;t.command=apply(t,w,tactical(t,w,o));b.decisions++;t.think=.035+(1-PROFILES[b.difficulty].lead)*.045;return true;
 }
 if(!b.pending&&t.think<=0){const p=PROFILES[b.difficulty];b.pending=observe(t,w);b.delay=p.min+w.rng()*(p.max-p.min);b.due=w.time+b.delay;}
 return false;
}
const PRIORITY:Record<Personality,string[]>={predator:['velocity','caliber','reload','light','armor','pierce'],farmer:['reload','caliber','light','pierce','armor','velocity'],opportunist:['light','caliber','velocity','reload','armor','pierce'],tactician:['velocity','light','armor','reload','caliber','pierce'],berserker:['caliber','reload','armor','pierce','velocity','light'],survivor:['armor','light','velocity','reload','caliber','pierce'],territorial:['armor','reload','pierce','caliber','velocity','light'],builder:['reload','velocity','caliber','pierce','armor','light']};
const FAMILY_PREF:Record<Personality,string[]>={predator:['precision','mobility','ballistic'],farmer:['mechanical','ballistic','elemental'],opportunist:['anomaly','precision','explosive'],tactician:['anomaly','elemental','precision'],berserker:['mobility','explosive','ballistic'],survivor:['defense','mobility','mechanical'],territorial:['mechanical','defense','explosive'],builder:['elemental','mechanical','anomaly']};
export function nextSkill(t:Tank){
 const p=t.progress;if(!p.points)return;const j=job(t.job),native:Record<string,string>={guardian:'defense',artillery:'explosive',sniper:'precision',assault:'ballistic',striker:'mobility',commander:'mechanical',energy:'elemental',anomaly:'anomaly'};
 const prefer=FAMILY_PREF[t.brain.personality],counts:Record<string,number[]>={};for(const id of p.skills){const s=SKILL_MAP.get(id)!;const a=counts[s.family]??=[0,0,0,0,0];a[0]++;a[s.tier]++;a[4]+=s.cost;}
 const owned=(f:string)=>counts[f]?.[0]??0,points=(f:string)=>counts[f]?.[4]??0,budget=Math.min(p.points,39-spent(p));
 const unlocked=(s:typeof SKILLS[number])=>!p.skills.has(s.id)&&(s.fusion?s.fusion.every(id=>p.skills.has(id)&&points(SKILL_MAP.get(id)!.family)>=6):s.tier===1||(counts[s.family]?.[s.tier-1]??0)>=2);
 // Stable, personality-dependent secondary investment; actual fusion prerequisites steer unlocks.
 const pairs=SKILLS.filter(s=>s.fusion&&s.fusion.every(id=>{const f=SKILL_MAP.get(id)!.family;return prefer.includes(f)||native[j.family]===f;}));const goal=pairs.length?pairs[t.id%pairs.length]:undefined;
 const rank=(s:typeof SKILLS[number])=>{if(s.fusion)return 10;const k=prefer.indexOf(s.family),prior=PRIORITY[t.brain.personality].indexOf(s.id);let value=(s.family===native[j.family]?1.4:0)+(k>=0?2.3-k*.35:0)+Math.min(owned(s.family),6)*.12+s.tier*.25+(s.index===12?1.15:0)+(prior>=0?(6-prior)*.10:0);
 if(goal&&!p.skills.has(goal.id)){const required=goal.fusion!.find(id=>SKILL_MAP.get(id)!.family===s.family);if(required){if(points(s.family)<6)value+=2.5;if(required===s.id)value+=4;else if(!p.skills.has(required)&&s.tier<SKILL_MAP.get(required)!.tier)value+=.65;}}
 if(s.compat==='projectile'&&['beam','pulse'].includes(j.weapon))value-=5;if(s.compat==='explosion'&&!['shell','inferno','missile'].includes(j.weapon)&&!p.skills.has('explosive')&&!p.skills.has('mines'))value-=4;
 if(s.compat==='ability'&&j.ability==='none')value-=3;if(s.id==='scout'&&!j.deploy)value+=.65;if(s.id==='dashSkill')value+=.3;if(s.id==='absorbEnergy')value+=.3;return value+(t.id%7)*.01-(s.index%3)*.015;};
 let best:string|undefined,bestRank=-Infinity,reserveRank=-Infinity;for(const s of SKILLS){if(!unlocked(s))continue;const r=rank(s);if(s.cost<=budget&&r>bestRank){best=s.id;bestRank=r;}if(s.cost===2)reserveRank=Math.max(reserveRank,r);}if(p.points===1&&p.level<40&&reserveRank>bestRank+.8)return;return best;
}
