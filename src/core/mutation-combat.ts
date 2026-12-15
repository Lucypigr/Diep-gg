import {clamp,dist2,type Vec} from './config';
import {job} from './jobs';
import {V} from './skills';
import {lineClear} from './ai';
import {MUTATION_MAP,MV,mutated as has,chaosElement,unstableActive,rewindReady} from './mutations';
import type {Combat,Damageable,DamageKind,Summon} from './combat';
import type {Tank,World} from './world';
import type {Bullet} from './spatial';
import type {AttackContext} from './skill-combat';
const angle=(a:Vec,b:Vec)=>Math.atan2(b.y-a.y,b.x-a.x);
const diff=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
export class MutationCombat{
 constructor(readonly c:Combat){}
 get w(){return this.c.w;}
 count(t:Tank,id:string){t.mutation.counts[id]=(t.mutation.counts[id]??0)+1;}
 gate(t:Tank,id:string,cd:number){if((t.mutation.next[id]??0)>this.w.time)return false;t.mutation.next[id]=this.w.time+cd;return true;}
 acquired(t:Tank,id:string){if(id==='elite')this.c.convertElite(t);if(id==='secondBoost')t.mutation.boostReady=this.w.time;if(id==='satellite'&&this.c.deploy(t,'satellite'))this.count(t,'satellite');}
 canFire(t:Tank){return !has(t,'overdrive')||t.mutation.heatUntil<=this.w.time;}
 fireDuration(t:Tank){if(has(t,'eternalFire')){this.count(t,'eternalFire');return MV('eternalFire')[0];}return 1;}
 interval(t:Tank){return has(t,'overdrive')?1/MV('overdrive')[0]:1;}
 beginFire(t:Tank){const n=t.mutation;n.shotPower=1;n.shotElement=undefined;if(!n.owned.size)return;
 if(has(t,'storedBurst')&&n.rest>0){n.shotPower+=n.rest;this.count(t,'storedBurst');}
 if(has(t,'revenge')&&n.revenge){n.shotPower+=MV('revenge')[0];this.count(t,'revenge');}
 if(has(t,'perfectCharge')&&job(t.job).charge&&n.steady>=MV('perfectCharge')[1]){n.shotPower+=MV('perfectCharge')[0];this.count(t,'perfectCharge');this.c.effect('crit',t,t,38,t.id,.3);}
 if(has(t,'drift')&&Math.hypot(t.vx,t.vy)>t.stats.speed*MV('drift')[0]&&(Math.abs(Math.sin(t.aim-t.body))>Math.sin(MV('drift')[1])||n.turnUntil>this.w.time)){n.shotPower+=MV('drift')[2];this.count(t,'drift');}
 if(unstableActive(t,this.w.time)){n.shotPower+=MV('unstable')[2];this.count(t,'unstable');}
 if(has(t,'thunderEngine')&&n.charge>=1){n.shotElement=2;this.count(t,'thunderEngine');}
 else if(has(t,'chaos')){n.shotElement=chaosElement(this.w.time);this.count(t,'chaos');}
 }
 initBullet(t:Tank,b:Bullet){const n=t.mutation;b.damage*=n.shotPower;b.mutationElement=n.shotElement;if(has(t,'spiral')){b.spiral=0;this.count(t,'spiral');}}
 fired(t:Tank,damage:number){const n=t.mutation;if(!n.owned.size)return;
 n.beamPower=n.shotPower;n.beamElement=n.shotElement;n.rest=0;n.revenge=false;n.steady=0;if(n.shotElement===2&&n.charge>=1)n.charge=0;
 if(has(t,'overdrive')){n.heat=Math.min(1,n.heat+MV('overdrive')[1]);this.count(t,'overdrive');if(n.heat>=1){n.heatUntil=this.w.time+MV('overdrive')[2];this.c.effect('flame',t,t,45,t.id,.6);}}
 if(has(t,'doubleCore')&&this.gate(t,'doubleCore',MV('doubleCore')[0])){this.c.echo(t,t,damage*MV('doubleCore')[1]);this.count(t,'doubleCore');}
 if(has(t,'miniNuke')&&this.gate(t,'miniNuke',MV('miniNuke')[0])){const b=this.c.skillShot(t,t.aim,damage*MV('miniNuke')[2],t,Math.min(t.stats.range,650),'shell',MV('miniNuke')[1]);if(b){b.r=11;b.special='nuke';this.count(t,'miniNuke');}}
 if(has(t,'blackAmmo')&&this.gate(t,'blackAmmo',MV('blackAmmo')[0])){const b=this.c.skillShot(t,t.aim,damage*.35,t,Math.min(t.stats.range,520));if(b){b.special='black';b.r=8;this.count(t,'blackAmmo');}}
 if(has(t,'shadow')&&this.gate(t,'shadow',MV('shadow')[0])){n.shadowUntil=this.w.time+MV('shadow')[1];const a=t.aim+Math.PI/2;const q={x:t.x+Math.cos(a)*67,y:t.y+Math.sin(a)*67};n.shadowX=this.c.safe(q,20,t.id)?q.x:t.x;n.shadowY=this.c.safe(q,20,t.id)?q.y:t.y;this.count(t,'shadow');}
 if(n.shadowUntil>this.w.time&&has(t,'shadow'))this.c.echo(t,{x:n.shadowX,y:n.shadowY},damage*MV('shadow')[2]);
 }
 steer(b:Bullet,dt:number){if(b.spiral===undefined)return;const a=Math.atan2(b.vy,b.vx),speed=Math.hypot(b.vx,b.vy),old=b.spiral;b.spiral+=dt*MV('spiral')[1]*Math.PI*2;const turn=MV('spiral')[0]*(Math.sin(b.spiral)-Math.sin(old));b.vx=Math.cos(a+turn)*speed;b.vy=Math.sin(a+turn)*speed;}
 offensive(t:Tank|undefined,o:Damageable,d:number,ctx:AttackContext){if(!t||!ctx.primary||!t.mutation.owned.size)return d;const n=t.mutation;if(has(t,'glass')){d*=MV('glass')[0];this.count(t,'glass');}
 if(has(t,'deathMark')){if(n.markId!==o.id||n.markUntil<=this.w.time){n.markId=o.id;n.markHits=0;}d*=1+Math.min(MV('deathMark')[1],n.markHits*MV('deathMark')[0]);n.markHits=Math.min(5,n.markHits+1);n.markUntil=this.w.time+MV('deathMark')[2];this.count(t,'deathMark');}return d;}
 element(a:Tank|undefined,o:Damageable,applied:number,ctx:AttackContext){if(!a?.alive||!ctx.primary||ctx.mutationElement===undefined||o.kind!=='tank'||o.hp<=0||applied<=0)return;const i=ctx.mutationElement;const ids=['flame','frost','chargeElement','corrosion'];if(ctx.element===i||a.progress.skills.has(ids[i]))return;this.c.advanced.applyElement(a,o,i,true);}
 explosionScale(owner:number,ratio:number){const a=this.w.tanksById.get(owner);if(a&&has(a,'epicenter')){this.count(a,'epicenter');return MV('epicenter')[0]-(MV('epicenter')[0]-MV('epicenter')[1])*ratio;}return 1-.5*ratio;}
 exploded(t:Tank,p:Vec,damage:number){if(!has(t,'fragmentStorm')||!this.gate(t,'fragmentStorm',MV('fragmentStorm')[2]))return;const [num,ratio]=MV('fragmentStorm');for(let i=0;i<num;i++)this.c.skillShot(t,i*Math.PI*2/num,damage*ratio,p,200);this.count(t,'fragmentStorm');}
 impact(b:Bullet,p:Vec,exclude?:number){if(!b.special||b.triggered)return false;b.triggered=true;const a=this.w.tanksById.get(b.owner);if(!a?.alive)return true;if(b.special==='nuke'){this.c.skills.explode(p,b.owner,MV('miniNuke')[1],b.damage,true,exclude);return true;}if(b.special==='black'){this.c.field(a.id,p,'blackhole',MV('blackAmmo')[1],MV('blackAmmo')[2],0);this.c.effect('phase',p,p,70,a.id,.5);return true;}return false;}
 defense(t:Tank,d:number){if(has(t,'bastion')&&t.mutation.fort>0&&d>0){this.count(t,'bastion');return d*(1-t.mutation.fort*MV('bastion')[1]);}return d;}
 tempAbsorb(t:Tank,d:number,multiplier=1){const n=t.mutation,absorbed=Math.min(n.tempShield,d*multiplier);n.tempShield-=absorbed;t.skill.shieldAbsorbed+=absorbed;return d-absorbed/multiplier;}
 damage(t:Tank,amount:number,owner:number,kind:DamageKind,oldHp:number,oldShield:number){if(!t.mutation.owned.size||owner===t.id||kind==='reactive'||!this.w.tanksById.has(owner)||t.hp<=0)return;const n=t.mutation;
 if(amount>0&&has(t,'revenge'))n.revenge=true;
 if(has(t,'desperate')&&!n.desperateUsed&&oldHp/t.stats.maxHp>MV('desperate')[0]&&t.hp/t.stats.maxHp<=MV('desperate')[0]){n.desperateUsed=true;this.c.area(t,t.id,MV('desperate')[1],MV('desperate')[2],undefined,'reactive');this.c.effect('shock',t,t,MV('desperate')[1],t.id,.45);this.count(t,'desperate');}
 if(has(t,'shieldBurst')&&oldShield>0&&t.native.shield+n.tempShield<=1e-6&&this.gate(t,'shieldBurst',MV('shieldBurst')[2])){this.c.area(t,t.id,MV('shieldBurst')[0],MV('shieldBurst')[1],undefined,'reactive',{explosion:true,chain:false});this.c.effect('blast',t,t,MV('shieldBurst')[0],t.id,.35);this.count(t,'shieldBurst');}}
 killed(t:Tank){if(!t.alive)return;const n=t.mutation;if(has(t,'parasite')){n.tempShield=Math.min(MV('parasite')[1],n.tempShield+MV('parasite')[0]);n.tempUntil=this.w.time+MV('parasite')[2];this.count(t,'parasite');}if(has(t,'hunterMode')){n.huntUntil=this.w.time+MV('hunterMode')[0];this.count(t,'hunterMode');}}
 movement(t:Tank){const n=t.mutation;return (has(t,'hunterMode')&&n.huntUntil>this.w.time&&t.advanced.speedUntil<=this.w.time?1+MV('hunterMode')[1]:1)*(unstableActive(t,this.w.time)?1-MV('unstable')[3]:1);}
 boostAvailable(t:Tank){return has(t,'secondBoost')&&t.mutation.boostReady<=this.w.time;}
 consumeBoost(t:Tank){if(!this.boostAvailable(t))return false;t.mutation.boostReady=this.w.time+MV('secondBoost')[0];this.count(t,'secondBoost');return true;}
 rewind(t:Tank){if(!t.alive||!rewindReady(t,this.w.time))return false;const n=t.mutation,old={x:t.x,y:t.y};const target=this.w.time-MV('rewind')[0];let p:typeof n.history[number]|undefined,best=Infinity;for(const h of n.history){const delta=Math.abs(h.time-target);if(this.w.time-h.time>=1.5&&delta<best&&this.c.safe(h,t.r,t.id)){best=delta;p=h;}}if(!p)return false;t.x=p.x;t.y=p.y;t.vx=t.vy=0;n.next.rewind=this.w.time+MV('rewind')[1];this.c.effect('phase',old,p,24,t.id,.6);this.count(t,'rewind');return true;}
 summonKilled(s:Summon,t:Tank){if(s.type==='decoy'||s.detonated)return;const n=t.mutation;
 if(has(t,'martyr')){s.detonated=true;const r=Math.max(MV('martyr')[0],t.progress.skills.has('selfDestruct')?V('selfDestruct')[0]:0),d=Math.max(MV('martyr')[1],t.progress.skills.has('selfDestruct')?V('selfDestruct')[1]:0);this.c.skills.explode(s,t.id,r,d,false);this.exploded(t,s,d);this.count(t,'martyr');}
 if(has(t,'swarmSplit')&&s.type==='drone'&&s.source!=='splitDrone'&&n.rng()<MV('swarmSplit')[0]){let count=0;for(let i=0;i<2;i++)if(this.c.deploy(t,'splitDrone',s))count++;if(count)this.count(t,'swarmSplit');}
 if(s.source==='satellite')n.next.satellite=this.w.time+MV('satellite')[0];}
 tick(t:Tank,dt:number){const n=t.mutation;if(!n.owned.size)return;const time=this.w.time,speed=Math.hypot(t.vx,t.vy);
 if(has(t,'overdrive')){if(n.heatUntil>time)n.heat=Math.max(0,(n.heatUntil-time)/MV('overdrive')[2]);else if(!t.command.fire)n.heat=Math.max(0,n.heat-dt*MV('overdrive')[3]);else if(n.heatUntil>0&&n.heatUntil<=time){n.heat=0;n.heatUntil=0;}}
 if(has(t,'storedBurst')&&!t.command.fire)n.rest=Math.min(MV('storedBurst')[1],n.rest+MV('storedBurst')[0]*dt);
 if(has(t,'perfectCharge')){const a=t.command.aim;if(t.command.fire&&diff(a,n.chargeAim)<MV('perfectCharge')[2])n.steady+=dt;else n.steady=0;n.chargeAim=a;}
 if(has(t,'drift')){if(speed>t.stats.speed*MV('drift')[0]&&diff(t.body,n.lastBody)>.07)n.turnUntil=time+.25;n.lastBody=t.body;}
 if(has(t,'bastion'))n.fort=clamp(n.fort+(speed<15?dt:-dt*2)/MV('bastion')[0],0,1);
 if(n.tempUntil<=time)n.tempShield=0;
 if(has(t,'torrent')&&speed>t.stats.speed*MV('torrent')[0]&&this.gate(t,'torrent',MV('torrent')[1])){if(this.c.field(t.id,t,'trail',MV('torrent')[2],MV('torrent')[3],MV('torrent')[4]))this.count(t,'torrent');}
 if(has(t,'factory')&&speed>t.stats.speed*.5){n.production=Math.min(MV('factory')[0],n.production+dt);if(n.production>=MV('factory')[0]&&this.gate(t,'factory',.5)&&this.c.deploy(t,'factory')){n.production=0;this.count(t,'factory');}}
 if(has(t,'satellite')&&this.gate(t,'satellite',MV('satellite')[0])){if(this.c.deploy(t,'satellite'))this.count(t,'satellite');}
 if(has(t,'frostPulse')&&this.gate(t,'frostPulse',MV('frostPulse')[0])){const r=MV('frostPulse')[1];this.c.effect('frost',t,t,r,t.id,.4);let hits=0;for(const o of this.c.targets(t.x,t.y,r,t.id,false)){if(o.kind==='tank'&&o.alive&&dist2(t,o)<=r*r&&lineClear(t,o)){this.c.advanced.applyElement(t,o,1,true);if(++hits>=MV('frostPulse')[2])break;}}if(hits)this.count(t,'frostPulse');}
 if(has(t,'thunderEngine')&&speed>t.stats.speed*.65)n.charge=Math.min(1,n.charge+dt/MV('thunderEngine')[0]);
 if(has(t,'rewind')&&this.gate(t,'history',MV('rewind')[2])){n.history.push({x:t.x,y:t.y,time});if(n.history.length>24)n.history.shift();}
 }
}
export function mutationSummary(w:World){const appearances:Record<string,number>={},choices:Record<string,number>={},triggers:Record<string,number>={};let illegal=0;const ranks=w.rankings();const tanks=w.tanks.map(t=>{const n=t.mutation;for(const [id,k] of Object.entries(n.seen))appearances[id]=(appearances[id]??0)+k;for(const [id,k] of Object.entries(n.counts))triggers[id]=(triggers[id]??0)+k;for(const id of n.owned)choices[id]=(choices[id]??0)+1;if(n.owned.size!==n.claimed.size||n.owned.size>Math.floor(t.progress.level/5)||[...n.owned].some(id=>!MUTATION_MAP.has(id)||!w.lab&&!n.seen[id])||[...n.claimed].some(l=>l%5!==0||l<5||l>t.progress.level))illegal++;return {id:t.id,job:t.job,skills:[...t.progress.skills],mutations:[...n.owned],level:t.progress.level,kills:t.kills,damage:Math.round([...t.career.values()].reduce((s,c)=>s+c.damage,0)),survival:t.brain.deathTime??w.time,rank:t.deathRank??ranks.indexOf(t)+1};});return {appearances,choices,triggers,illegal,tanks};}
