import {clamp,dist2,OBSTACLES,CONFIG,type Vec} from './config';
import {job,maxCharges} from './jobs';
import {SkillCombat,shieldCapacity,resist,spreadFactor,type AttackContext} from './skill-combat';
import {V} from './skills';
import {lineClear} from './ai';
import {Spatial,type Bullet,type Payload} from './spatial';
import type {Tank,Target,World} from './world';

export type Summon={kind:'summon';id:number;owner:number;x:number;y:number;r:number;hp:number;maxHp:number;type:'drone'|'heavy'|'turret';life:number;cooldown:number;aim:number;flash:number;think:number;target:number|null;targetRef?:Damageable};
export type Damageable=Tank|Target|Summon;
export type DamageKind='projectile'|'area'|'ram'|'reactive'|'beam'|'arc';
export type Field={id:number;owner:number;type:'fire'|'gravity'|'mine'|'delay'|'chain';x:number;y:number;r:number;life:number;tick:number;damage:number};
export type Effect={type:'beam'|'arc'|'blast'|'shock'|'dash'|'phase'|'shield'|'crit';x:number;y:number;endX:number;endY:number;r:number;life:number;owner:number};
export const COMBAT_LIMITS={summons:128,fields:100,effects:180,chain:3,missileFragments:3};
const angle=(a:Vec,b:Vec)=>Math.atan2(b.y-a.y,b.x-a.x);
const deltaAngle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function visibleTo(observer:Vec,target:Tank){return !target.native.hidden||dist2(observer,target)<=185**2;}
const finite=(n:number)=>Number.isFinite(n)&&n>0;
export class Combat{
 summons:Summon[]=[];summonIndex=new Spatial<Summon>(CONFIG.cell);fields:Field[]=[];effects:Effect[]=[];
 skills=new SkillCombat(this);
 private freeSummons:Summon[]=[];private freeFields:Field[]=[];private freeEffects:Effect[]=[];
 peakSummons=0;peakFields=0;peakEffects=0;
 constructor(readonly w:World){}
 effect(type:Effect['type'],a:Vec,b:Vec,r:number,owner:number,life=.20){if(this.effects.length>=COMBAT_LIMITS.effects)return;const e=this.freeEffects.pop()??{} as Effect;Object.assign(e,{type,x:a.x,y:a.y,endX:b.x,endY:b.y,r,owner,life});this.effects.push(e);this.peakEffects=Math.max(this.peakEffects,this.effects.length);}
 clear(){this.freeSummons.push(...this.summons);this.freeFields.push(...this.fields);this.freeEffects.push(...this.effects);this.summons.length=this.fields.length=this.effects.length=0;this.summonIndex.clear();}
 reindex(){this.summonIndex.clear();for(const s of this.summons)if(s.hp>0)this.summonIndex.add(s);}
 removeOwner(id:number){for(const s of this.summons)if(s.owner===id)s.hp=0;for(const f of this.fields)if(f.owner===id)f.life=0;}
 private fromOwner(o:Damageable,id:number){return o.id===id||o.kind==='summon'&&o.owner===id;}
 targets(x:number,y:number,r:number,owner:number,rocks=true):Damageable[]{const out:Damageable[]=[];for(const t of this.w.nearTanks(x,y,r))if(t.alive&&t.id!==owner)out.push(t);for(const s of this.summonIndex.query(x,y,r))if(s.hp>0&&s.owner!==owner)out.push(s);if(rocks)for(const r0 of this.w.nearRocks(x,y,r))if(r0.hp>0)out.push(r0);return out;}
 findTarget(p:Vec,owner:number,r:number,rocks=true,heading?:number,cone=Math.PI){let best:Damageable|undefined,dist=r*r;for(const o of this.targets(p.x,p.y,r,owner,rocks)){if(o.hp<=0||this.fromOwner(o,owner)||o.kind==='tank'&&!visibleTo(p,o))continue;const d=dist2(p,o);if(d>dist||!lineClear(p,o,3)||heading!==undefined&&Math.abs(deltaAngle(heading,angle(p,o)))>cone)continue;if(d<dist||!best||o.id<best.id){best=o;dist=d;}}return best;}
 private shot(t:Tank,a:number,damage=t.stats.damage,payload:Payload='normal',area=0,origin:Vec=t,offset=33,speed=t.stats.bulletSpeed,range=t.stats.range,pierce=t.stats.pierce,r=t.stats.bulletRadius,side=0,primary=false){const x=origin.x+Math.cos(a)*offset-Math.sin(a)*side,y=origin.y+Math.sin(a)*offset+Math.cos(a)*side;
  // Every barrel and summon uses the same projectile pool and physical rules.
  const b=this.w.bullets.spawn({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,owner:t.id,damage,r,life:range/speed,pierce,payload,area});if(b){t.brain.shots++;if(payload==='missile'){const target=this.findTarget(origin,t.id,range,true,a,Math.PI*.32);b.target=target?.id;b.turn=1.8;b.retarget=.12;}if(primary)this.skills.initBullet(t,b);}return b;}
 skillShot(t:Tank,a:number,damage:number,origin:Vec=t,range=Math.min(t.stats.range,550),payload:Payload='normal',area=0){return this.shot(t,a,damage,payload,area,origin,origin===t?33:14,Math.min(t.stats.bulletSpeed,850),range,0,Math.min(5,t.stats.bulletRadius));}
 fire(t:Tank,dt=CONFIG.step){if(!t.alive||this.w.result||t.cooldown>1e-6)return false;const j=job(t.job),n=t.native,s=t.stats,a=t.aim;
  if(j.charge&&n.beam<=0){const charge=j.charge*(j.weapon==='beam'||j.weapon==='pulse'?j.base.bulletSpeed/s.bulletSpeed:1);n.charge=Math.min(charge,n.charge+dt);if(n.charge+1e-8<charge)return false;}n.charge=0;
  this.skills.beforeFire(t);let fired=false,damage=s.damage;if(j.id==='ghost'&&n.hidden)damage*=1.35;
  if(j.weapon==='beam'||j.weapon==='pulse'){n.beam=j.weapon==='beam'?.88:.32;n.beamAngle=a;n.beamTick=0;fired=true;}
  else if(j.weapon==='spread'){for(const [i,off] of [-.13,0,.13].entries())if(this.shot(t,a+off*spreadFactor(t,this.w.time),damage,'normal',0,t,33,s.bulletSpeed,s.range,s.pierce,s.bulletRadius,(i-1)*7,true))fired=true;}
  else if(j.weapon==='tactical'){fired=!!this.shot(t,a,damage,'normal',0,t,33,s.bulletSpeed,s.range,s.pierce,s.bulletRadius,0,true); // Two different side ports each require a target in their own half-plane.
   for(const side of [-1,1]){const bearing=a+side*Math.PI/2,o=this.findTarget(t,t.id,310,true,bearing,Math.PI*.68);if(o){const dir=angle(t,o);if(this.shot(t,dir,damage*.57,'normal',0,t,27,s.bulletSpeed,360,0,4,side*9,true))fired=true;}}}
  else {const payload:Payload=j.weapon==='shell'?'shell':j.weapon==='inferno'?'inferno':j.weapon==='missile'?'missile':j.weapon==='arc'?'arc':'normal';fired=!!this.shot(t,a,damage,payload,j.area,t,33,s.bulletSpeed,s.range,s.pierce,s.bulletRadius,0,true);}
  if(fired){this.skills.fired(t);n.lastFire=this.w.time;n.hidden=false;t.cooldown=this.skills.interval(t)+(n.beam>0?n.beam:0);this.w.emit('fire',t,t===this.w.player);}return fired;
 }
 use(t:Tank){if(!t.alive||this.w.result)return false;const j=job(t.job),n=t.native;if(j.ability==='none')return false;
  if(j.ability==='dash'){if(n.charges<=0||n.dash>0)return false;n.charges--;n.cooldown=n.cooldown>0?n.cooldown:j.cooldown;n.dash=j.id==='cheetah'?.17:j.id==='crusher'?.40:.28;this.effect('dash',t,{x:t.x+Math.cos(t.aim)*105,y:t.y+Math.sin(t.aim)*105},15,t.id,.25);return true;}
  if(n.cooldown>1e-6)return false;
  if(j.ability==='shield'){if(n.shield>=shieldCapacity(t)-.01)return false;n.shield=Math.min(shieldCapacity(t),n.shield+j.shield*.55);n.shieldDelay=4;this.effect('shield',t,t,37,t.id,.35);}
  else if(j.ability==='deploy'){if(!this.deploy(t))return false;}
  else if(j.ability==='gravity'){const point={x:clamp(t.x+Math.cos(t.aim)*170,40,this.w.size-40),y:clamp(t.y+Math.sin(t.aim)*170,40,this.w.size-40)};if(!this.field(t.id,point,'gravity',j.area,j.id==='gravity'?2.8:1.6,0))return false;}
  else if(j.ability==='phase'){const old={x:t.x,y:t.y},a=t.aim;let pos:Vec|undefined;for(let distance=215;distance>=55;distance-=20){const q={x:t.x+Math.cos(a)*distance,y:t.y+Math.sin(a)*distance};if(this.safe(q,t.r,t.id)){pos=q;break;}}if(!pos)return false;t.x=pos.x;t.y=pos.y;t.vx=t.vy=0;n.phase=.45;n.reflect=0;this.effect('phase',old,pos,25,t.id,.35);}
  n.cooldown=j.cooldown;return true;
 }
 private safe(p:Vec,r:number,owner:number){return p.x>=r&&p.y>=r&&p.x<=this.w.size-r&&p.y<=this.w.size-r&&!OBSTACLES.some(o=>dist2(o,p)<(o.r+r+2)**2)&&!this.targets(p.x,p.y,r+45,owner).some(o=>o.hp>0&&dist2(o,p)<(o.r+r+2)**2)&&!this.w.nearTanks(p.x,p.y,70).some(t=>t.alive&&t.id===owner&&dist2(t,p)<(r+t.r+2)**2);}
 private deploy(t:Tank){const j=job(t.job);const owned=this.summons.filter(s=>s.hp>0&&s.owner===t.id);if(owned.length>=j.deploy||this.summons.length>=COMBAT_LIMITS.summons)return false;const type:Summon['type']=j.id==='legion'?(owned.some(s=>s.type==='heavy')?'turret':'heavy'):'drone';const r=type==='drone'?11:18,hp=type==='drone'?26:type==='turret'?58:70;
  let pos:Vec|undefined;for(const v of [0,1.2,-1.2,Math.PI]){const a=t.aim+v,q={x:t.x+Math.cos(a)*65,y:t.y+Math.sin(a)*65};if(this.safe(q,r,t.id)){pos=q;break;}}if(!pos)return false;
  const s=this.freeSummons.pop()??{} as Summon;Object.assign(s,{kind:'summon',id:this.w.nextId++,owner:t.id,...pos,r,hp,maxHp:hp,type,life:type==='turret'?24:35,cooldown:.35,aim:t.aim,flash:0,think:0,target:null,targetRef:undefined});this.summons.push(s);this.summonIndex.add(s);this.peakSummons=Math.max(this.peakSummons,this.summons.length);return true;}
 field(owner:number,p:Vec,type:Field['type'],r:number,life:number,damage:number){if(this.fields.length>=COMBAT_LIMITS.fields||this.fields.filter(f=>f.owner===owner&&f.type===type&&f.life>0).length>=3)return false;const f=this.freeFields.pop()??{} as Field;Object.assign(f,{id:this.w.nextId++,owner,type,x:p.x,y:p.y,r,life,tick:0,damage});this.fields.push(f);this.peakFields=Math.max(this.peakFields,this.fields.length);return true;}
 tickTank(t:Tank,dt:number){const j=job(t.job),n=t.native;this.skills.tickTank(t,dt);if(j.stage===0&&!t.progress.skills.size)return;
  n.cooldown=Math.max(0,n.cooldown-dt);n.shieldDelay=Math.max(0,n.shieldDelay-dt);n.reflect=Math.max(0,n.reflect-dt);n.phase=Math.max(0,n.phase-dt);n.chainAt=Math.max(0,n.chainAt-dt);n.reactAt=Math.max(0,n.reactAt-dt);n.dash=Math.max(0,n.dash-dt);
  if(j.ability==='dash'&&n.cooldown<=0&&n.charges<maxCharges(j.id)){n.charges++;if(n.charges<maxCharges(j.id))n.cooldown=j.cooldown;}
  const cap=shieldCapacity(t);if(cap&&n.shieldDelay<=0)n.shield=Math.min(cap,n.shield+dt*cap/5);
  if(j.id==='ghost')n.hidden=this.w.time-Math.max(n.lastFire,n.lastHurt)>3.5;
  if(!t.command.fire&&n.beam<=0)n.charge=0;
  if(n.beam>0){n.beam=Math.max(0,n.beam-dt);n.beamAngle+=clamp(deltaAngle(n.beamAngle,t.command.aim),-1.8*dt,1.8*dt);n.beamTick-=dt;if(n.beamTick<=0){n.beamTick+=.10;this.beam(t,n.beamAngle,j.weapon==='pulse'?t.stats.damage/3:t.stats.damage);}}
 }
 private beam(t:Tank,a:number,damage:number){const x=t.x+Math.cos(a)*31,y=t.y+Math.sin(a)*31,range=t.stats.range,dx=Math.cos(a)*range,dy=Math.sin(a)*range,den=range*range;
  const time=(o:Vec,r:number)=>{const u=((o.x-x)*dx+(o.y-y)*dy)/den;if(u<0||u>1)return Infinity;const d2=(o.x-x-u*dx)**2+(o.y-y-u*dy)**2;if(d2>r*r)return Infinity;return Math.max(0,u-Math.sqrt(r*r-d2)/range);};
  let end=1;for(const o of OBSTACLES)end=Math.min(end,time(o,o.r+4));const hits:{o:Damageable,u:number}[]=[];for(const o of this.targets(x+dx/2,y+dy/2,range/2+45,t.id)){const u=time(o,o.r+t.stats.bulletRadius);if(u<end&&o.hp>0)hits.push({o,u});}hits.sort((a,b)=>a.u-b.u);let count=t.stats.pierce+1+t.skill.beamPierce;for(const h of hits){this.w.damage(h.o,damage,t.id,'beam',{primary:true,origin:t,first:t.skill.beamFirst,direction:angle(h.o,t)});this.skills.beamHit(t,h.o,damage);if(--count<=0){end=h.u;break;}}
  this.effect('beam',{x,y},{x:x+dx*end,y:y+dy*end},t.stats.bulletRadius,t.id,.13);
 }
 ram(t:Tank,o:Tank|Target){const j=job(t.job);if(!j.ram||t.native.ramAt>this.w.time||o.id===t.id||o.hp<=0)return;const dx=o.x-t.x,dy=o.y-t.y,d=Math.hypot(dx,dy)||1;const closing=(t.vx*dx+t.vy*dy)/d;if(closing<230)return;const scale=clamp(closing/400,.55,1.65);t.native.ramAt=this.w.time+.65;this.w.damage(o,j.ram*scale,t.id,'ram');this.effect('shock',o,o,45,t.id);}
 absorb(t:Tank,d:number,owner:number,kind:DamageKind,ctx:AttackContext={}){const n=t.native;n.lastHurt=this.w.time;n.hidden=false;n.shieldDelay=4;let damage=this.skills.defense(t,d,owner,kind,ctx);if(n.phase>0&&kind==='projectile'){damage*=.45;if(n.reflect<=0&&owner!==t.id){n.reflect=2;const attacker=this.w.tanksById.get(owner);if(attacker?.alive&&lineClear(t,attacker)&&dist2(t,attacker)<620**2){this.shot(t,angle(t,attacker),t.stats.damage*.65,'normal',0,t,33,750,600,0,4);}}}
  if(n.shield>0){const multiplier=this.skills.shieldMultiplier(owner,ctx),absorbed=Math.min(n.shield,damage*multiplier);n.shield-=absorbed;damage-=absorbed/multiplier;t.skill.shieldAbsorbed+=absorbed;this.effect('shield',t,t,34,t.id,.13);}return this.skills.lethal(t,this.skills.mitigation(t,damage,owner,kind,ctx));
 }
 onDamage(t:Tank,amount:number,owner:number,kind:DamageKind){this.skills.onDamage(t,amount,owner,kind);if(t.job!=='reactive'||kind==='reactive'||owner===t.id||!finite(amount)||!t.alive||t.hp<=0)return;const n=t.native;n.reactive=Math.min(60,n.reactive+amount);if(n.reactive>=36&&n.reactAt<=0){n.reactive=0;n.reactAt=4;this.area(t,t.id,145,23,undefined,'reactive');this.effect('shock',t,t,145,t.id,.3);}}
 reflect(t:Tank,b:Bullet){if(b.reflected)return false;const n=t.native,native=t.job==='fortress'&&n.shield>0&&n.reflect<=0,deflect=t.progress.skills.has('deflect')&&b.primary&&this.w.time>=t.skill.nextDeflect;if(!native&&!deflect)return false;const a=Math.atan2(-b.vy,-b.vx);const reflected=this.shot(t,a,b.damage*(native?.55:V('deflect')[1]),'normal',0,t,34,Math.hypot(b.vx,b.vy),420,0,Math.min(b.r,8));if(reflected){reflected.reflected=true;if(native)n.reflect=.8;else {t.skill.nextDeflect=this.w.time+V('deflect')[0];b.deflected=true;this.effect('shield',t,t,48,t.id,.2);}}return !!reflected;}
 area(p:Vec,owner:number,r:number,damage:number,exclude?:number,kind:DamageKind='area',ctx:AttackContext={},slow=false){for(const o of this.targets(p.x,p.y,r+35,owner))if(o.id!==exclude&&o.hp>0&&dist2(p,o)<=(r+o.r)**2&&lineClear(p,o)){const ratio=1-.50*clamp(Math.sqrt(dist2(p,o))/r,0,1);this.w.damage(o,damage*ratio,owner,kind,ctx);if(slow&&o.kind==='tank'&&o.alive){o.skill.slowUntil=Math.max(o.skill.slowUntil,this.w.time+V('concussion')[1]);o.skill.slow=V('concussion')[0];}}}
 hit(b:Bullet,o:Damageable){const p={x:o.x,y:o.y};if(b.primary)this.skills.hit(b,p,o.id);else if(b.payload==='shell'||b.payload==='inferno'||b.payload==='missile'){const r=b.area||70;this.area(p,b.owner,r,b.damage*.65,o.id,'area',{explosion:true,chain:false});this.effect('blast',p,p,r,b.owner,.25);if(b.payload==='inferno')this.field(b.owner,p,'fire',r,2.6,b.damage*.18);if(b.payload==='missile')this.fragments(b,p);}
  if(b.payload==='arc'){let from:Vec=o,damage=b.damage*.62;const hit=new Set<number>([o.id,b.owner]);for(let i=0;i<COMBAT_LIMITS.chain;i++){let target:Damageable|undefined,dist=145**2;for(const q of this.targets(from.x,from.y,145,b.owner))if(!hit.has(q.id)&&q.hp>0&&dist2(from,q)<dist&&lineClear(from,q)){dist=dist2(from,q);target=q;}if(!target)break;this.w.damage(target,damage,b.owner,'arc');this.effect('arc',from,target,4,b.owner,.20);hit.add(target.id);from=target;damage*=.65;}}
 }
 fragments(b:Bullet,p:Vec){const owner=this.w.tanksById.get(b.owner);if(!owner?.alive)return;const a=Math.atan2(b.vy,b.vx);for(let i=0;i<COMBAT_LIMITS.missileFragments;i++)this.shot(owner,a+(i-1)*.65,b.damage*.30,'normal',0,p,8,570,165,0,4);}
 terminate(b:Bullet,p:Vec,wall=false){if(b.primary){if(!wall)this.skills.hit(b,p);else if(b.payload!=='normal'&&b.payload!=='arc')this.effect('blast',p,p,b.area||70,b.owner,.22);return;}if(b.payload==='shell'||b.payload==='inferno'||b.payload==='missile'){if(!wall){this.area(p,b.owner,b.area||70,b.damage*.60);if(b.payload==='inferno')this.field(b.owner,p,'fire',b.area||70,2.6,b.damage*.18);if(b.payload==='missile')this.fragments(b,p);}this.effect('blast',p,p,b.area||70,b.owner,.22);}}
 steerBullet(b:Bullet,dt:number){this.skills.steer(b,dt);if(!b.active||b.returnAt!==undefined&&b.life<=b.returnAt)return;if(b.payload!=='missile'&&!b.turn)return;b.retarget=(b.retarget??0)-dt;if(b.retarget<=0){b.retarget=.16;const a=Math.atan2(b.vy,b.vx);const target=this.findTarget(b,b.owner,Math.min(b.payload==='missile'?650:V('homing')[0],b.life*Math.hypot(b.vx,b.vy)+30),true,a,Math.PI*.48);b.target=target?.id;}
  if(!b.target)return;const o=this.w.tanksById.get(b.target)??this.targets(b.x,b.y,650,b.owner).find(o=>o.id===b.target);if(!o||o.hp<=0||o.kind==='tank'&&!visibleTo(b,o)||!lineClear(b,o,4))return;const a=Math.atan2(b.vy,b.vx),speed=Math.hypot(b.vx,b.vy),next=a+clamp(deltaAngle(a,angle(b,o)),-(b.turn??1.8)*dt,(b.turn??1.8)*dt);b.vx=Math.cos(next)*speed;b.vy=Math.sin(next)*speed;}
 tick(dt:number){
  for(let i=this.effects.length-1;i>=0;i--){const e=this.effects[i];e.life-=dt;if(e.life<=0){this.freeEffects.push(e);this.effects[i]=this.effects[this.effects.length-1];this.effects.pop();}}
  for(let i=this.fields.length-1;i>=0;i--){const f=this.fields[i];f.life-=dt;const owner=this.w.tanksById.get(f.owner);if(f.life<=0||!owner?.alive){if(owner?.alive&&(f.type==='delay'||f.type==='chain'))this.skills.explode(f,f.owner,f.r,f.damage,false);this.freeFields.push(f);this.fields[i]=this.fields[this.fields.length-1];this.fields.pop();continue;}f.tick-=dt;if(f.tick>0)continue;f.tick+=.20;
   if(f.type==='fire')this.area(f,f.owner,f.r,f.damage,undefined,'area',{explosion:false});
   else if(f.type==='mine'){if(this.targets(f.x,f.y,V('mines')[3],f.owner,false).some(t=>dist2(f,t)<=(V('mines')[3]+t.r)**2&&lineClear(f,t))){f.life=0;this.skills.explode(f,f.owner,f.r,f.damage,true);}}
   else if(f.type==='gravity'){for(const t of this.w.nearTanks(f.x,f.y,f.r)){const d=Math.sqrt(dist2(f,t));if(!t.alive||t.id===f.owner||d>f.r||d<1||!lineClear(f,t))continue;const pull=(owner.job==='gravity'?110:65)*(1-d/f.r)*(job(t.job).family==='guardian'?.58:1)*resist(t);t.x=clamp(t.x+(f.x-t.x)/d*pull*.2,t.r,this.w.size-t.r);t.y=clamp(t.y+(f.y-t.y)/d*pull*.2,t.r,this.w.size-t.r);this.w.resolveWalls(t);}
    for(const b of this.w.nearBullets(f.x,f.y,f.r)){const d=Math.sqrt(dist2(f,b));if(!b.active||b.owner===f.owner||d>f.r||d<1||!lineClear(f,b))continue;const speed=Math.hypot(b.vx,b.vy);const a=Math.atan2(b.vy,b.vx),turn=clamp(deltaAngle(a,angle(b,f)),-.20,.20)*(1-d/f.r);b.vx=Math.cos(a+turn)*speed;b.vy=Math.sin(a+turn)*speed;}}
  }
  for(let i=this.summons.length-1;i>=0;i--){const s=this.summons[i],owner=this.w.tanksById.get(s.owner);s.life-=dt;if(s.life<=0||s.hp<=0||!owner?.alive){this.freeSummons.push(s);this.summons[i]=this.summons[this.summons.length-1];this.summons.pop();continue;}
   s.cooldown=Math.max(0,s.cooldown-dt);s.flash=Math.max(0,s.flash-dt);s.think-=dt;if(s.think<=0){s.think=.24+(s.id%5)*.014;const o=this.findTarget(s,s.owner,s.type==='turret'?420:340,true);s.target=o?.id??null;s.targetRef=o;}
   const target=s.targetRef?.id===s.target?s.targetRef:undefined;
   const legal=target&&target.hp>0&&dist2(target,owner)<650**2&&dist2(s,target)<450**2&&lineClear(s,target)&&!(target.kind==='tank'&&!visibleTo(s,target));
   if(s.type!=='turret'){const destination=dist2(s,owner)>310**2?owner:legal?target:owner,d=Math.sqrt(dist2(s,destination)),stop=destination===owner?65:150;if(d>stop){const step=Math.min(d-stop,(s.type==='heavy'?140:220)*dt),a=angle(s,destination),nx=s.x+Math.cos(a)*step,ny=s.y+Math.sin(a)*step;s.x=clamp(nx,s.r,this.w.size-s.r);s.y=clamp(ny,s.r,this.w.size-s.r);for(const o of OBSTACLES){const dx=s.x-o.x,dy=s.y-o.y,d=Math.hypot(dx,dy)||1;if(d<o.r+s.r){s.x=o.x+dx/d*(o.r+s.r);s.y=o.y+dy/d*(o.r+s.r);}}}}
   if(legal&&s.cooldown<=0&&dist2(s,target)<(s.type==='turret'?400:290)**2){s.aim=angle(s,target);const b=this.shot(owner,s.aim,s.type==='drone'?4.3:8.5,'normal',0,s,s.r+4,680,s.type==='turret'?430:325,0,4);if(b)s.cooldown=s.type==='drone'?.65:.85;}
  }this.reindex();
 }
}
