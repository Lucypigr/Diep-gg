import {clamp,dist2,CONFIG,type Vec} from './config';
import {job} from './jobs';
import {has,V,SKILLS,spent,FAMILIES,familySpent,SKILL_MAP,type Family} from './skills';
import {lineClear} from './ai';
import type {Tank,World} from './world';
import type {Bullet} from './spatial';
import type {Combat,Damageable,DamageKind} from './combat';
export type AttackContext={mutationCrit?:boolean,mutationElement?:number,primary?:boolean;origin?:Vec;first?:boolean;explosion?:boolean;chain?:boolean;direction?:number;element?:number;critical?:boolean;marked?:boolean;event?:'direct'|'summon'|'derived'|'element'|'reactive'|'collision'|'explosion'};
type Mark={weakUntil:number;bombUntil:number,bomb:number};
export type SkillState={lastShot:number;shots:number;streak:number;first:boolean;extraPierce:number;focusId:number;focusSince:number;focusCheck:number;focusTarget?:Vec;nextBarrage:number;nextMine:number;nextRefund:number;nextBlock:number;nextDeflect:number;nextCounter:number;counter:number;slowUntil:number;slow:number;fortUntil:number;lastStandUsed:boolean;marks:Map<number,Mark>;markedUntil:number;critHits:number;hitCount:number;totalDamage:number;shieldAbsorbed:number;nextBeamBlast:number;beamFirst:boolean;beamPierce:number};
export const skillState=():SkillState=>({lastShot:-100,shots:0,streak:0,first:false,extraPierce:0,focusId:0,focusSince:0,focusCheck:0,nextBarrage:0,nextMine:0,nextRefund:0,nextBlock:0,nextDeflect:0,nextCounter:0,counter:0,slowUntil:0,slow:0,fortUntil:0,lastStandUsed:false,marks:new Map(),markedUntil:0,critHits:0,hitCount:0,totalDamage:0,shieldAbsorbed:0,nextBeamBlast:0,beamFirst:false,beamPierce:0});
const h=(t:Tank,id:string)=>has(t.progress,id);
export function shieldCapacity(t:Tank){const j=job(t.job);let cap=j.shield;if(h(t,'energyShield'))cap+=V('energyShield')[0];if(h(t,'conversion'))cap+=Math.floor(Math.max(0,j.base.maxHp+(h(t,'armor')?V('armor')[0]:0)-100)*V('conversion')[0]);return cap;}
export const resist=(t:Tank)=>h(t,'tenacity')?1-V('tenacity')[0]:1;
export const moveFactor=(t:Tank,time:number)=>t.skill.slowUntil>time?1-t.skill.slow*resist(t):1;
const angle=(a:Vec,b:Vec)=>Math.atan2(b.y-a.y,b.x-a.x);
const delta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const spreadFactor=(t:Tank,time:number)=> (h(t,'trajectory')?V('trajectory')[0]:1)*(h(t,'focus')&&t.skill.focusId>0&&time-t.skill.focusSince>=V('focus')[0]?V('focus')[2]:1);
export class SkillCombat{
 constructor(readonly c:Combat){}
 get w(){return this.c.w;}
 beforeFire(t:Tank){const n=t.skill,time=this.w.time;n.first=h(t,'firstShot')&&time-n.lastShot>=V('firstShot')[0];n.extraPierce=h(t,'chargePierce')&&time-n.lastShot>=V('chargePierce')[0]?V('chargePierce')[1]:0;this.c.advanced.beforeFire(t);}
 fired(t:Tank){const n=t.skill,time=this.w.time;n.shots++;n.lastShot=time;n.beamFirst=n.first;n.beamPierce=n.extraPierce;
  if(h(t,'multishot')){const [damage,offset]=V('multishot');for(const s of [-1,1])this.c.advanced.side(t,this.c.skillShot(t,t.aim+s*offset*spreadFactor(t,time),t.stats.damage*damage),s);}
  if(h(t,'barrage')&&time>=n.nextBarrage){const [interval,count,damage]=V('barrage');n.nextBarrage=time+interval;for(let i=0;i<count;i++)this.c.skillShot(t,t.aim+i*Math.PI*2/count,t.stats.damage*damage);}
  this.c.advanced.fired(t);
 }
 interval(t:Tank){return t.stats.interval*(h(t,'saturation')?1-V('saturation')[1]*clamp(t.skill.streak/V('saturation')[0],0,1):1);}
 initBullet(t:Tank,b:Bullet){const n=t.skill;b.primary=true;b.originX=t.x;b.originY=t.y;b.first=n.first;b.pierce+=n.extraPierce;b.bounces=h(t,'ricochet')?V('ricochet')[0]:0;
 if(h(t,'boomerang')&&(n.shots+1)%V('boomerang')[0]===0){const outbound=b.life*V('boomerang')[1];b.life*=1.7;b.returnAt=b.life-outbound;}
 if(h(t,'homing')){b.turn=Math.max(b.turn??0,V('homing')[1]);b.retarget=0;}this.c.advanced.initBullet(t,b);
 }
 steer(b:Bullet,dt:number){if(b.returnAt===undefined||b.life>b.returnAt)return;const t=this.w.tanksById.get(b.owner);if(!t?.alive)return;
 const d=dist2(t,b);if(d<32**2){this.w.bullets.release(b);return;}const speed=Math.hypot(b.vx,b.vy),a=Math.atan2(b.vy,b.vx),next=a+clamp(delta(angle(b,t),a),-12*dt,12*dt);b.vx=Math.cos(next)*speed;b.vy=Math.sin(next)*speed;}
 bounce(b:Bullet,p:Vec,wall:Vec & {r:number}){if(!b.bounces)return false;let dx=p.x-wall.x,dy=p.y-wall.y,d=Math.hypot(dx,dy);if(d<1){dx=-b.vx;dy=-b.vy;d=Math.hypot(dx,dy)||1;}dx/=d;dy/=d;const dot=b.vx*dx+b.vy*dy;if(dot>=0)return false;b.vx-=2*dot*dx;b.vy-=2*dot*dy;b.x=wall.x+dx*(wall.r+b.r+.5);b.y=wall.y+dy*(wall.r+b.r+.5);b.bounces--;b.damage*=V('ricochet')[1];this.c.effect('shock',p,p,20,b.owner,.13);return true;}
 ctx(b:Bullet):AttackContext{return {primary:b.primary,origin:{x:b.originX??b.x,y:b.originY??b.y},first:b.first,element:b.elementOnly||b.primary?b.element:undefined,mutationElement:b.mutationElement,mutationCrit:b.mutationCrit,event:b.primary?'direct':b.summonAttack?'summon':'derived',direction:Math.atan2(-b.vy,-b.vx)};}
 tickTank(t:Tank,dt:number){if(!t.progress.skills.size)return;const n=t.skill,time=this.w.time;const active=t.command.fire;
 if(h(t,'saturation'))n.streak=clamp(n.streak+(active?dt:-dt*2),0,V('saturation')[0]);
 if(h(t,'focus')){if(!active){n.focusId=0;n.focusSince=time;}else if(time>=n.focusCheck){n.focusCheck=time+.20;const target=this.c.findTarget(t,t.id,t.stats.range,true,t.command.aim,.14);const id=target?.id??0;if(id!==n.focusId){n.focusId=id;n.focusSince=time;}n.focusTarget=target;}}
 if(h(t,'repair')&&time-Math.max(t.native.lastHurt,t.native.lastFire)>=V('repair')[0]&&t.hp<t.stats.maxHp){t.hp=Math.min(t.stats.maxHp,t.hp+t.stats.maxHp*V('repair')[1]*dt);}
 if(h(t,'mines')&&time>=n.nextMine&&Math.hypot(t.vx,t.vy)>35){const [interval,cap,life,,r,damage]=V('mines');if(this.c.fields.filter(f=>f.owner===t.id&&f.type==='mine').length<cap){if(this.c.field(t.id,t,'mine',r,life,t.stats.damage*damage))n.nextMine=time+interval;}else n.nextMine=time+.6;}
 }
 beforeDamage(target:Damageable,d:number,owner:number,kind:DamageKind,ctx:AttackContext){const a=this.w.tanksById.get(owner);if(!a?.progress.skills.size||!ctx.primary)return d;let damage=d*this.c.advanced.damageFactor(a);const n=a.skill,time=this.w.time,ratio=target.hp/(target.kind==='tank'?target.stats.maxHp:target.maxHp);
 if(h(a,'reactiveFort')&&time<n.fortUntil)damage*=1+V('reactiveFort')[1];
 if(h(a,'longRange')&&dist2(ctx.origin??a,target)>=(a.stats.range*V('longRange')[0])**2)damage*=1+V('longRange')[1];
 if(ctx.first)damage*=1+V('firstShot')[1];
 if(h(a,'hunt')&&target.kind!=='resource'&&ratio<V('hunt')[0])damage*=1+V('hunt')[1];
 if(h(a,'execution')&&target.kind!=='resource'){const [low,up,high,down]=V('execution');damage*=ratio<low?1+up:ratio>high?1-down:1;}
 const mark=n.marks.get(target.id);if(h(a,'weakMark')&&mark&&mark.weakUntil>time){damage*=1+V('weakMark')[1];ctx.marked=true;}
 let chance=(h(a,'critical')?V('critical')[0]:0)+(h(a,'critDamage')?V('critDamage')[1]:0);
 if(h(a,'focus')&&n.focusId===target.id&&time-n.focusSince>=V('focus')[0])chance+=V('focus')[1];
 n.hitCount++;
 if(!ctx.critical&&chance>0&&this.w.rng()<chance){damage*=1.5+(h(a,'critDamage')?V('critDamage')[0]:0);n.critHits++;ctx.critical=true;this.c.effect('crit',target,target,30,owner,.21);
 if(h(a,'critRefund')&&time>=n.nextRefund&&a.native.cooldown>V('critRefund')[1]){a.native.cooldown=Math.max(V('critRefund')[1],a.native.cooldown-V('critRefund')[0]);n.nextRefund=time+V('critRefund')[2];}}
 return damage;}
 defense(t:Tank,d:number,owner:number,kind:DamageKind,ctx:AttackContext){const a=this.w.tanksById.get(owner),n=t.skill,time=this.w.time,direct=kind==='projectile'||kind==='beam'||kind==='ram';
 if(direct&&h(t,'block')&&time>=n.nextBlock){const bearing=ctx.direction??(a?angle(t,a):undefined);if(bearing!==undefined&&Math.abs(delta(t.aim,bearing))<=V('block')[1]){n.nextBlock=time+V('block')[0];this.c.effect('shield',t,t,43,t.id,.25);return 0;}}
 return d;}
 shieldMultiplier(owner:number,ctx:AttackContext){const a=this.w.tanksById.get(owner);return Math.max(ctx.primary&&a&&h(a,'shieldBreak')?V('shieldBreak')[0]:1,this.c.mutations.shieldMultiplier(owner,ctx));}
 mitigation(t:Tank,d:number,owner:number,kind:DamageKind,ctx:AttackContext){const a=this.w.tanksById.get(owner);const direct=kind==='projectile'||kind==='beam'||kind==='ram';if(direct&&h(t,'composite'))d*=1-V('composite')[0]*(ctx.primary&&a&&h(a,'armorScan')?1-V('armorScan')[0]:1);return d*(1+t.advanced.corrosion);}
 lethal(t:Tank,damage:number){if(damage>=t.hp&&h(t,'lastStand')&&!t.skill.lastStandUsed){t.skill.lastStandUsed=true;this.c.effect('shield',t,t,65,t.id,.55);const survivor=Math.min(t.hp,Math.max(1,t.stats.maxHp*V('lastStand')[0]));return t.hp-survivor;}return damage;}
 onDamage(t:Tank,amount:number,owner:number,kind:DamageKind){if(amount<=0||owner===t.id||kind==='reactive')return;const time=this.w.time,n=t.skill;
 if(h(t,'reactiveFort'))n.fortUntil=time+V('reactiveFort')[0];
 if(h(t,'counter')&&t.hp>0){const [threshold,r,damage,cd]=V('counter');n.counter=Math.min(threshold,n.counter+amount);if(n.counter>=threshold&&time>=n.nextCounter){n.counter=0;n.nextCounter=time+cd;this.c.area(t,t.id,r,damage,undefined,'reactive');this.c.effect('shock',t,t,r,t.id,.25);}}
 }
 afterHit(a:Tank|undefined,target:Damageable,applied:number,ctx:AttackContext){if(!a||applied<=0)return;const n=a.skill;n.totalDamage+=applied;if(!ctx.primary||!a.progress.skills.size)return;const time=this.w.time;
 if(!h(a,'weakMark')&&!h(a,'bombMark'))return;let m=n.marks.get(target.id);if(!m){if(n.marks.size>=12)n.marks.delete(n.marks.keys().next().value!);m={weakUntil:0,bombUntil:0,bomb:0};n.marks.set(target.id,m);}
 if(h(a,'weakMark')){m.weakUntil=time+V('weakMark')[0];if(target.kind==='tank')target.skill.markedUntil=Math.max(target.skill.markedUntil,m.weakUntil);}
 if(h(a,'bombMark')){const [count,duration,r,ratio]=V('bombMark');if(time>=m.bombUntil)m.bomb=0;m.bombUntil=time+duration;if(++m.bomb>=count){m.bomb=0;this.c.field(a.id,target,'chain',r,.05,a.stats.damage*ratio);}}
 }
 killed(a:Tank|undefined,target:Tank,ctx:AttackContext){if(!a?.alive)return;this.c.advanced.killed(a);if(h(a,'nanites'))a.hp=Math.min(a.stats.maxHp,a.hp+a.stats.maxHp*V('nanites')[0]);if(ctx.explosion&&ctx.chain!==false&&h(a,'chainBlast')){const [r,d]=V('chainBlast');this.c.field(a.id,target,'chain',r,.15,a.stats.damage*d);}}
 // Primary explosion pipeline. Descendants call non-primary explosion and never reschedule.
 explode(p:Vec,owner:number,r:number,damage:number,primary:boolean,exclude?:number,skipGravity=false){const a=this.w.tanksById.get(owner);if(!a?.alive)return;if(primary&&!skipGravity&&this.c.mutations.beforeExplosion(a,p,r,damage,exclude))return;let radius=r,d=damage;const now=this.w.time;
 if(h(a,'explosive'))d*=V('explosive')[0];if(h(a,'blastRadius'))radius*=V('blastRadius')[0];if(h(a,'destruction')){d*=V('destruction')[0];radius*=V('destruction')[1];}
 this.c.area(p,owner,radius,d,exclude,'area',{explosion:true,chain:primary},h(a,'concussion'));this.c.effect('blast',p,p,radius,owner,.27);
 if(!primary)return;this.c.mutations.exploded(a,p,d);this.c.advanced.explosion(a,p,radius,damage);
 if(h(a,'shrapnel')){const [count,scale]=V('shrapnel');for(let i=0;i<count;i++)this.c.skillShot(a,i*Math.PI*2/count+now,d*scale,p,190);}
 if(h(a,'delayed')){const [delay,scale]=V('delayed');this.c.field(owner,p,'delay',radius,delay,damage*scale);}
 if(h(a,'residue')){const [life,scale]=V('residue');this.c.field(owner,p,'fire',radius,life,d*scale);}
 if(h(a,'cluster')){const [count,scale]=V('cluster');for(let i=0;i<count;i++)this.c.skillShot(a,i*Math.PI*2/count+now,d*scale,p,130,'shell',35);}
 }
 hit(b:Bullet,p:Vec,exclude?:number){const a=this.w.tanksById.get(b.owner);if(!a?.alive||!b.primary||b.triggered)return;b.triggered=true;
 if(h(a,'split')&&exclude!==undefined){const [count,scale]=V('split'),heading=Math.atan2(b.vy,b.vx);for(let i=0;i<count;i++)this.c.advanced.split(a,this.c.skillShot(a,heading+(i===0?-.55:.55),b.damage*scale,p,210));}
 if(h(a,'concussion')&&(h(a,'explosive')||['shell','inferno','missile'].includes(b.payload??''))&&exclude!==undefined){const t=this.w.tanksById.get(exclude);if(t?.alive){t.skill.slowUntil=Math.max(t.skill.slowUntil,this.w.time+V('concussion')[1]);t.skill.slow=V('concussion')[0];}}
 const native=b.payload==='shell'||b.payload==='inferno'||b.payload==='missile';
 if(native){this.explode(p,b.owner,b.area||70,b.damage*.65,true,exclude);if(b.payload==='inferno')this.c.field(b.owner,p,'fire',b.area||70,2.6,b.damage*.18);if(b.payload==='missile')this.c.fragments(b,p);}
 else if(h(a,'explosive'))this.explode(p,b.owner,V('explosive')[1],b.damage*V('explosive')[2],true,exclude);
 }
 beamHit(t:Tank,o:Damageable,damage:number){const n=t.skill;if(h(t,'explosive')&&this.w.time>=n.nextBeamBlast){n.nextBeamBlast=this.w.time+.5;if(o.kind==='tank'&&h(t,'concussion')){o.skill.slowUntil=Math.max(o.skill.slowUntil,this.w.time+V('concussion')[1]);o.skill.slow=V('concussion')[0];}this.explode(o,t.id,V('explosive')[1],damage*V('explosive')[2],true,o.id);}}
}
export function skillSummary(w:World){const skills:Record<string,number>={};const families=Object.fromEntries(FAMILIES.map(f=>[f,{users:0,points:0,keystones:0}])) as Record<Exclude<Family,'fusion'>,{users:number;points:number;keystones:number}>;const builds:Record<string,{count:number,alive:number,kills:number,damage:number,points:number}>= {};let unused=0,valid=true;for(const t of w.tanks){let best='none',max=0;const p=t.progress;unused+=p.points;for(const f of FAMILIES){const a=SKILLS.filter(s=>s.family===f&&p.skills.has(s.id));if(!a.length)continue;const pts=a.reduce((sum,s)=>sum+s.cost,0);families[f].users++;families[f].points+=pts;families[f].keystones+=a.some(s=>s.index===12)?1:0;if(pts>max){best=f;max=pts;}for(const s of a)if(s.tier>1&&a.filter(x=>x.tier===s.tier-1).length<2)valid=false;}for(const id of p.skills)skills[id]=(skills[id]??0)+1;valid&&=p.points>=0&&spent(p)+p.points===p.earned&&p.earned<=39;const b=builds[best]??={count:0,alive:0,kills:0,damage:0,points:0};b.count++;b.alive+=Number(t.alive);b.kills+=t.kills;b.damage+=Math.round(t.skill.totalDamage);b.points+=spent(p);}const fusions:Record<string,number>={};const events:Record<string,number>={};let illegal=0;for(const t of w.tanks){for(const id of t.progress.skills){const s=SKILLS.find(x=>x.id===id);if(s?.fusion){fusions[id]=(fusions[id]??0)+1;if(!s.fusion.every(x=>t.progress.skills.has(x)&&familySpent(t.progress,SKILL_MAP.get(x)!.family)>=6))illegal++;}else if(!s||s.tier>1&&SKILLS.filter(q=>q.family===s.family&&q.tier===s.tier-1&&t.progress.skills.has(q.id)).length<2)illegal++;}if(t.progress.points<0||spent(t.progress)+t.progress.points!==t.progress.earned||t.progress.earned>39)illegal++;for(const [id,n] of Object.entries(t.advanced.stats))events[id]=(events[id]??0)+n;}return {skills,families,builds,fusions,events,illegal,averageUnspent:unused/w.tanks.length,valid:valid&&illegal===0};}
