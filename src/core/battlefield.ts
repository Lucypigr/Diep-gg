import {CONFIG,OBSTACLES,ZONES,ALL_RESOURCES,zoneAt,randomSeed,dist2,clamp,type Vec} from './config';
import {lineClear, type Personality} from './ai';
import {resist} from './skill-combat';
import {job} from './jobs';
import type {World,Tank,Target,Loot} from './world';

export const EVENT_DEFS={
 storm:{name:'能源風暴',icon:'✦',color:0xffda75,r:330,duration:55,description:'限時大量能源'},
 core:{name:'古代核心啟動',icon:'◈',color:0xe8abff,r:260,duration:75,description:'核心爭奪 · 擊毀 +10分'},
 drought:{name:'資源枯竭',icon:'╳',color:0xffa478,r:0,duration:55,description:'該區暫停普通資源重生'},
 gravity:{name:'重力異常',icon:'◎',color:0xb69bff,r:270,duration:45,description:'局部引力改變彈道'},
 supply:{name:'軍械補給',icon:'✚',color:0x6ff6b9,r:100,duration:45,description:'接觸拾取臨時強化'},
 bounty:{name:'霸主懸賞',icon:'⌖',color:0xff997b,r:0,duration:60,description:'淘汰懸賞目標 +15分'},
} as const;
export type EventKind=keyof typeof EVENT_DEFS;
export type BuffKind='damage'|'rate'|'speed'|'shield';
export const BATTLEFIELD={firstWarning:120,intervalMin:120,intervalMax:180,warning:12,specialCap:8,transientCap:24,roamEvery:44,goldLife:38,driftLife:65,clusterLife:85,driftSpeed:66,clusterCooldown:3.2,clusterWarning:.75,coreCooldown:4.5,coreWarning:1.35,coreRadius:230,coreDamage:23,gravityTick:.2,buffSeconds:24,buffDamage:1.18,buffRate:1.22,buffSpeed:1.18,buffShield:35,coreScore:10,bountyScore:15};
export const BUFFS={damage:'火力 +18%',rate:'裝填頻率 +22%',speed:'移速 +18%',shield:'臨時盾'} as const;
type Special={rock:Target,expires:number,eventId:number,heading:number,nextAttack:number,attack?:{x:number,y:number,at:number,pulse:boolean}};
type Buff={kind:BuffKind,until:number,shield:number};
type BattleEvent={id:number,kind:EventKind,zone:number,x:number,y:number,r:number,start:number,end:number,phase:'warning'|'active',targetId?:number,targetName?:string,claimed?:boolean,refreshAt?:number,supply?:BuffKind,coreId?:number};
export type PublicEvent=Omit<BattleEvent,'coreId'|'refreshAt'>;
type RecordEvent={id:number,kind:EventKind,zone:number,announced:number,started:number,ended?:number,participants:Set<number>,visitors:Set<number>,avoid:Set<number>,xp:number,claimedBy?:number,reason?:string};
const TYPES=Object.keys(EVENT_DEFS) as EventKind[];
const buffs:BuffKind[]=['damage','rate','speed','shield'];
const angle=(a:Vec,b:Vec)=>Math.atan2(b.y-a.y,b.x-a.x);
export class Battlefield {
 readonly rng:()=>number; active:BattleEvent|null=null; nextAt=BATTLEFIELD.firstWarning; nextRoam=38;
 readonly specials=new Map<number,Special>(); readonly temporary=new Map<number,{rock:Target,eventId:number}>();
 readonly boosts=new Map<number,Buff>(); readonly records:RecordEvent[]=[];
 readonly dropEvents=new Map<number,number>(); private bag:EventKind[]=[];private serial=0;private roam=0;private gravityAt=0;
 private neutralOwners=new Map<number,string>();
 readonly counts={spawned:[0,0,0,0],broken:[0,0,0,0],picked:[0,0,0,0],xp:0,coreBonuses:0,bountyBonuses:0,supplies:0,neutralShots:0,neutralKills:0,pulses:0,gravityTicks:0,peakSpecial:0,peakTransient:0,peakBoosts:0};
 constructor(readonly w:World,readonly enabled:boolean,seed:number){this.rng=randomSeed(seed^0x6bb593f1);}
 get info():PublicEvent|null {const a=this.active;if(!a)return null;const {coreId,refreshAt,...publicInfo}=a;return publicInfo;}
 private record(id:number){return this.records.find(r=>r.id===id);}
 warnings(p:Vec,range:number){const out:{x:number,y:number,r:number,life:number,kind:'blast'}[]=[];for(const s of this.specials.values())if(s.attack?.pulse&&dist2(p,s.rock)<(range+BATTLEFIELD.coreRadius)**2&&lineClear(p,s.rock))out.push({x:s.rock.x,y:s.rock.y,r:BATTLEFIELD.coreRadius,life:Math.max(.01,s.attack.at-this.w.time),kind:'blast'});return out;}
 name(owner:number|null){return this.neutralOwners.get(owner??-1);}
 buff(t:Tank){const b=this.boosts.get(t.id);return b&&b.until>this.w.time?b:undefined;}
 factor(t:Tank,kind:Exclude<BuffKind,'shield'>){return this.buff(t)?.kind===kind?kind==='damage'?BATTLEFIELD.buffDamage:kind==='rate'?BATTLEFIELD.buffRate:BATTLEFIELD.buffSpeed:1;}
 absorb(t:Tank,d:number){const b=this.buff(t);if(!b||b.kind!=='shield'||b.shield<=0)return d;const n=Math.min(b.shield,d);b.shield-=n;return d-n;}
 private safe(p:Vec,r:number,zone?:number,ignore?:Target,spacing=24){
  return p.x>=r+18&&p.y>=r+18&&p.x<=this.w.size-r-18&&p.y<=this.w.size-r-18&&(zone===undefined||zoneAt(p,this.w.size)===zone)&&!OBSTACLES.some(o=>dist2(o,p)<(o.r+r+12)**2)&&!this.w.nearTanks(p.x,p.y,r+spacing+55).some(t=>t.alive&&dist2(t,p)<(t.r+r+spacing)**2)&&!this.w.nearRocks(p.x,p.y,r+80).some(o=>o!==ignore&&o.hp>0&&dist2(o,p)<(o.r+r+10)**2)&&![...this.specials.values(),...this.temporary.values()].some(s=>s.rock!==ignore&&s.rock.hp>0&&dist2(s.rock,p)<(s.rock.r+r+10)**2);
 }
 private point(zone:number,r:number,center?:Vec,range=0,spacing=24):Vec|null{
  for(let i=0;i<100;i++){const a=this.rng()*Math.PI*2,d=Math.sqrt(this.rng())*range,p=center?{x:center.x+Math.cos(a)*d,y:center.y+Math.sin(a)*d}:{x:90+this.rng()*(this.w.size-180),y:90+this.rng()*(this.w.size-180)};if(this.safe(p,r,zone,undefined,spacing))return p;}return null;
 }
 spawn(type:number,p:Vec,eventId=0){const def=ALL_RESOURCES[type];if(!def||type<3||this.specials.size>=BATTLEFIELD.specialCap||!this.safe(p,def.r))return null;
  const rock=this.w.addRock(type,{x:p.x,y:p.y});rock.temporary=true;const expires=this.w.time+(type===3?BATTLEFIELD.goldLife:type===4?BATTLEFIELD.driftLife:type===5?BATTLEFIELD.clusterLife:EVENT_DEFS.core.duration);
  this.specials.set(rock.id,{rock,expires,eventId,heading:this.rng()*Math.PI*2,nextAttack:this.w.time+2});
  this.counts.spawned[type-3]++;this.counts.peakSpecial=Math.max(this.counts.peakSpecial,this.specials.size);if(type>=5)this.neutralOwners.set(rock.id,def.name);return rock;
 }
 private schedule(){
  if(!this.bag.length){this.bag=[...TYPES];for(let i=this.bag.length-1;i>0;i--){const j=Math.floor(this.rng()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];}}
  for(let i=0;i<TYPES.length&&this.bag.length;i++){const kind=this.bag.pop()!;if(this.announce(kind))return;}
  this.nextAt=this.w.time+10;
 }
 // Public to isolated verifiable fixtures, not a player command.
 announce(kind:EventKind,forced?:Vec){
  if(this.active||!this.enabled||this.w.result||this.w.aliveCount<2)return false;
  const d=EVENT_DEFS[kind];let zone=kind==='core'?3:kind==='drought'?1+Math.floor(this.rng()*3):kind==='bounty'?0:this.rng()<.65?2:1;
  let leader:Tank|undefined,point:Vec|null=forced??null;
  if(kind==='bounty'){leader=this.w.rankings().find(t=>t.alive);if(!leader)return false;point=this.coarse(leader);zone=zoneAt(leader,this.w.size);}
  else if(!point){point=this.point(zone,kind==='core'?56:kind==='supply'?20:12,undefined,0,kind==='gravity'?d.r+30:60);if(!point&&kind==='core'){zone=2;point=this.point(zone,56,undefined,0,60);}}
  if(!point||kind!=='bounty'&&!this.safe(point,kind==='core'?56:kind==='supply'?20:12,undefined,undefined,kind==='gravity'?d.r+30:24))return false;
  if(kind!=='bounty')zone=zoneAt(point,this.w.size);
  const start=this.w.time+BATTLEFIELD.warning,id=++this.serial;
  this.active={id,kind,zone,x:point.x,y:point.y,r:d.r,start,end:start+d.duration,phase:'warning',targetId:leader?.id,targetName:leader?.name,refreshAt:start+8};
  this.records.push({id,kind,zone,announced:this.w.time,started:start,participants:new Set(),visitors:new Set(),avoid:new Set(),xp:0});this.nextAt=start+BATTLEFIELD.intervalMin+this.rng()*(BATTLEFIELD.intervalMax-BATTLEFIELD.intervalMin);return true;
 }
 private coarse(p:Vec){const cell=800;return {x:clamp(Math.floor(p.x/cell)*cell+cell/2,0,this.w.size),y:clamp(Math.floor(p.y/cell)*cell+cell/2,0,this.w.size)};}
 private activate(a:BattleEvent){
  a.phase='active';
  if(a.kind==='storm'){for(let i=0;i<18;i++){if(this.temporary.size>=BATTLEFIELD.transientCap)break;const type=i<9?0:i<15?1:2,p=this.point(a.zone,ALL_RESOURCES[type].r,a,a.r);if(!p)continue;const rock=this.w.addRock(type,{x:p.x,y:p.y});rock.temporary=true;this.temporary.set(rock.id,{rock,eventId:a.id});}for(let i=0;i<2;i++){const p=this.point(a.zone,26,a,a.r);if(p)this.spawn(i===0?3:4,p,a.id);}this.counts.peakTransient=Math.max(this.counts.peakTransient,this.temporary.size);}
  if(a.kind==='core'){const p=this.safe(a,56)?a:this.point(a.zone,56,a,150);const r=p&&this.spawn(6,p,a.id);if(!r){this.end('no safe core');return;}a.coreId=r.id;a.x=r.x;a.y=r.y;}
  if(a.kind==='supply'){const p=this.safe(a,20)?a:this.point(a.zone,20,a,120);if(!p){this.end('no safe supply');return;}a.x=p.x;a.y=p.y;a.supply=buffs[Math.floor(this.rng()*buffs.length)];}
  if(a.kind==='bounty'&&!this.w.tanksById.get(a.targetId!)?.alive)this.end('target eliminated before activation');
 }
 private retire(s:Special){s.rock.hp=0;this.w.rocksDirty=true;this.specials.delete(s.rock.id);for(const b of this.w.bullets.items)if(b.active&&b.owner===s.rock.id)this.w.bullets.release(b);}
 end(reason='expired'){
  const a=this.active;if(!a)return;const rec=this.record(a.id)!;rec.ended=this.w.time;rec.reason=reason;
  for(const s of this.specials.values())if(s.eventId===a.id)this.retire(s);
  for(const [id,s] of this.temporary)if(s.eventId===a.id){s.rock.hp=0;this.w.rocksDirty=true;this.temporary.delete(id);}
  this.active=null;
 }
 clear(){this.end('match ended');for(const s of this.specials.values())this.retire(s);this.boosts.clear();this.dropEvents.clear();}
 dead(t:Tank,owner:number){this.boosts.delete(t.id);if(this.neutralOwners.has(owner))this.counts.neutralKills++;const a=this.active;if(a?.kind!=='bounty'||a.targetId!==t.id)return;const killer=this.w.tanksById.get(owner);if(a.phase==='active'&&!a.claimed&&killer&&killer!==t){a.claimed=true;killer.score+=BATTLEFIELD.bountyScore;this.counts.bountyBonuses++;this.record(a.id)!.claimedBy=killer.id;this.record(a.id)!.participants.add(killer.id);}this.end('target eliminated');}
 damaged(r:Target,owner:number,applied:number){
  const s=this.specials.get(r.id),t=this.w.tanksById.get(owner),eventId=s?.eventId||this.temporary.get(r.id)?.eventId;if(applied>0&&t&&eventId)this.record(eventId)?.participants.add(t.id);if(!s||r.type!==5||r.hp<=0||applied<=0||!t?.alive||s.attack||this.w.time<s.nextAttack||dist2(r,t)>620**2||!lineClear(r,t))return;
  // A warned fixed direction, never instant reflection or recursive damage.
  s.attack={x:t.x,y:t.y,at:this.w.time+BATTLEFIELD.clusterWarning,pulse:false};s.nextAttack=this.w.time+BATTLEFIELD.clusterCooldown;
 }
 broken(r:Target,owner:number,drop?:Loot){
  const s=this.specials.get(r.id),tmp=this.temporary.get(r.id),eventId=s?.eventId||tmp?.eventId||0,rec=eventId?this.record(eventId):undefined;
  if(rec&&drop)this.dropEvents.set(drop.id,eventId);
  if(r.type>=3){this.counts.broken[r.type-3]++;if(s)this.retire(s);}
  this.temporary.delete(r.id);
  const a=this.active;if(r.type===6&&a?.kind==='core'&&a.coreId===r.id&&!a.claimed){const killer=this.w.tanksById.get(owner);a.claimed=true;if(killer){killer.score+=BATTLEFIELD.coreScore;this.counts.coreBonuses++;this.record(a.id)!.claimedBy=killer.id;this.record(a.id)!.participants.add(killer.id);}this.end('core destroyed');}
 }
 pickup(l:Loot,t:Tank){if(l.type>=3){this.counts.picked[l.type-3]++;this.counts.xp+=l.xp;}const id=this.dropEvents.get(l.id);if(id){const r=this.record(id);if(r){r.xp+=l.xp;r.participants.add(t.id);}this.dropEvents.delete(l.id);}}
 expireLoot(id:number){this.dropEvents.delete(id);}
 suppress(zone:number){return this.active?.phase==='active'&&this.active.kind==='drought'&&this.active.zone===zone;}
 intention(id:number,t:Tank,avoid:boolean){const r=this.record(id);if(r)(avoid?r.avoid:r.participants).add(t.id);}
 private shot(s:Special,a:number,speed:number,damage:number){
  const r=s.rock,b=this.w.bullets.spawn({x:r.x+Math.cos(a)*(r.r+6),y:r.y+Math.sin(a)*(r.r+6),vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,owner:r.id,damage,r:5,life:1.3,pierce:0,neutral:true});if(b)this.counts.neutralShots++;
 }
 private specialTick(s:Special,dt:number){
  const w=this.w,r=s.rock,now=w.time;if(r.hp<=0||now>=s.expires){if(r.type===6&&this.active?.coreId===r.id)this.end('core expired');else this.retire(s);return;}
  if(r.type===4){const p={x:r.x+Math.cos(s.heading)*BATTLEFIELD.driftSpeed*dt,y:r.y+Math.sin(s.heading)*BATTLEFIELD.driftSpeed*dt};
   if(this.safe(p,r.r,r.zone,r,2)){const x=r.x,y=r.y;r.x=p.x;r.y=p.y;if(!w.rocksDirty)w.rockIndex.move(r,x,y);}else s.heading+=Math.PI*.65;}
  if(r.type===6&&!s.attack&&now>=s.nextAttack){s.nextAttack=now+BATTLEFIELD.coreCooldown;const targets=w.nearTanks(r.x,r.y,490).filter(t=>t.alive&&dist2(r,t)<490**2&&lineClear(r,t));if(targets.length){const t=targets.reduce((a,b)=>dist2(a,r)<dist2(b,r)?a:b);s.attack={x:t.x,y:t.y,at:now+BATTLEFIELD.coreWarning,pulse:true};}}
  if(s.attack&&now>=s.attack.at){const atk=s.attack;s.attack=undefined;
   if(atk.pulse){this.counts.pulses++;for(const t of w.nearTanks(r.x,r.y,BATTLEFIELD.coreRadius+30))if(t.alive&&dist2(r,t)<(BATTLEFIELD.coreRadius+t.r)**2&&lineClear(r,t))w.damage(t,BATTLEFIELD.coreDamage,r.id,'area');
    w.combat.effect('shock',r,r,BATTLEFIELD.coreRadius,r.id,.4);if(r.hp>0&&this.specials.has(r.id))for(let i=0;i<8;i++)this.shot(s,angle(r,atk)+i*Math.PI/4,340,9);
   }else{this.shot(s,angle(r,atk),480,10);w.combat.effect('arc',r,atk,3,r.id,.2);}
  }
 }
 private applyGravity(a:BattleEvent){const w=this.w;
  for(const t of w.nearTanks(a.x,a.y,a.r)){const d=Math.sqrt(dist2(t,a));if(!t.alive||d<1||d>a.r||!lineClear(a,t))continue;const pull=85*(1-d/a.r)*BATTLEFIELD.gravityTick*resist(t)*(job(t.job).family==='guardian'?.58:1);t.x=clamp(t.x+(a.x-t.x)/d*pull,t.r,w.size-t.r);t.y=clamp(t.y+(a.y-t.y)/d*pull,t.r,w.size-t.r);w.resolveWalls(t);}
  for(const b of w.nearBullets(a.x,a.y,a.r).slice(0,80)){const d=Math.sqrt(dist2(b,a));if(!b.active||d<1||d>a.r||!lineClear(a,b))continue;const old=Math.atan2(b.vy,b.vx),desired=angle(b,a),turn=clamp(Math.atan2(Math.sin(desired-old),Math.cos(desired-old)),-.25,.25)*(1-d/a.r),speed=Math.hypot(b.vx,b.vy);b.vx=Math.cos(old+turn)*speed;b.vy=Math.sin(old+turn)*speed;}
  this.counts.gravityTicks++;
 }
 tick(dt:number){
  if(!this.enabled)return;const w=this.w,now=w.time;
  for(const [id,b] of this.boosts)if(now>=b.until||!w.tanksById.get(id)?.alive)this.boosts.delete(id);
  if(!this.active&&now>=this.nextAt)this.schedule();
  const a=this.active;if(a){if(a.phase==='warning'&&now>=a.start)this.activate(a);if(this.active===a&&a.phase==='active'){
   if(now>=a.end)this.end();else{
    if(a.kind==='gravity'&&now>=this.gravityAt){this.gravityAt=now+BATTLEFIELD.gravityTick;this.applyGravity(a);}
    if(a.kind==='bounty'&&now>=(a.refreshAt??0)){const target=w.tanksById.get(a.targetId!);if(target?.alive){Object.assign(a,this.coarse(target));a.zone=zoneAt(target,w.size);}a.refreshAt=now+8;}
    if(a.kind==='supply'&&!a.claimed&&a.supply){let best:Tank|undefined,d=45**2;for(const t of w.nearTanks(a.x,a.y,45)){const q=dist2(t,a);if(t.alive&&(q<d||q===d&&(!best||t.id<best.id))){best=t;d=q;}}if(best){a.claimed=true;this.boosts.set(best.id,{kind:a.supply,until:now+BATTLEFIELD.buffSeconds,shield:a.supply==='shield'?BATTLEFIELD.buffShield:0});this.counts.supplies++;this.counts.peakBoosts=Math.max(this.counts.peakBoosts,this.boosts.size);this.record(a.id)!.claimedBy=best.id;this.record(a.id)!.participants.add(best.id);this.end('supply claimed');}}
    if(this.active===a&&now>=a.start&&Math.floor(now)!==Math.floor(now-dt)){const rec=this.record(a.id)!;for(const t of w.nearTanks(a.x,a.y,Math.max(a.r,300)))if(t.alive&&dist2(t,a)<Math.max(a.r,300)**2)rec.visitors.add(t.id);}
   }
  }}
  if(now>=this.nextRoam){this.nextRoam=now+BATTLEFIELD.roamEvery;const type=3+this.roam++%3,zone=type===4&&this.rng()<.4?1:2,p=this.point(zone,ALL_RESOURCES[type].r);if(p)this.spawn(type,p);}
  for(const s of this.specials.values())this.specialTick(s,dt);
 }
 report(){return {...this.counts,events:this.records.map(r=>({...r,participants:[...r.participants].sort((a,b)=>a-b),visitors:[...r.visitors].sort((a,b)=>a-b),avoid:[...r.avoid].sort((a,b)=>a-b)})),active:this.info,boosts:this.boosts.size,specials:this.specials.size,transient:this.temporary.size};}
}

export function eventIntent(t:Tank,e:PublicEvent|null,visibleThreats:number,now:number,size:number,style=job(t.job).family){
 if(!e||e.end<=now||e.phase==='warning'&&e.start-now>8)return null;
 const hp=t.hp/t.stats.maxHp,p=t.brain.personality as Personality,d=Math.sqrt(dist2(t,e)),farm=p==='farmer'||p==='builder',hunter=p==='predator'||p==='berserker'||p==='opportunist',careful=p==='survivor'||p==='tactician';
 if(e.kind==='gravity'&&d<e.r+95&&(hp<.85||careful)||e.kind==='core'&&d<e.r+65&&(hp<.52||visibleThreats>=2))return {action:'eventAvoid' as const,value:1.9+(1-hp),target:e};
 if(e.kind==='drought'&&zoneAt(t,size)===e.zone){const toward=e.zone<2?{x:size/2,y:size/2}:{x:t.x<size/2?size*.11:size*.89,y:t.y};return {action:'eventSeek' as const,value:farm?.82:.55,target:toward};}
 if(e.targetId===t.id||hp<.52||visibleThreats>=3||d>1450)return null;
 const growth=t.progress.level===40?.62:t.progress.level<12?1.12:1,fortified=style==='defense'||style==='summon'||style==='control'||job(t.job).family==='guardian',route=lineClear(t,e,t.r)?1:.88;
 const value=(e.kind==='storm'?(farm?1.48:.92)*growth:e.kind==='supply'?1.42:e.kind==='core'?(p==='tactician'||hunter||fortified?1.32:.84)*growth:e.kind==='bounty'?(hunter?1.19:.46):0)*(.65+.35*hp)*route-d/2250-visibleThreats*.19;
 if(value<.3||e.kind==='core'&&(hp<.72||careful&&visibleThreats>0))return null;
 const target=e.kind==='bounty'&&d<220?{x:e.x+Math.cos(now*.3+t.id)*240,y:e.y+Math.sin(now*.3+t.id)*240}:e;
 return {action:'eventSeek' as const,value,target};
}
