import {CONFIG,RESOURCES,OBSTACLES,ZONES,zoneAt,clamp,dist2,randomSeed,type Vec} from './config';
import {progress,gain,buy,stats,type Progress,type Stats} from './progression';
import {Spatial,BulletPool,type Bullet} from './spatial';
import {idle,normalize,type Command} from './input';
import {job,classStats,evolutionChoices,chooseJob,nativeState,maxCharges,type Native} from './jobs';
import {skillState,shieldCapacity,moveFactor,type SkillState,type AttackContext} from './skill-combat';
import {advancedState,type AdvancedState} from './advanced-skills';
import {Combat,type Damageable,type DamageKind} from './combat';
import {mutationState,mutationStats,offerMutation,nextMilestone,mutationWeight,MUTATION_MAP,MUTATION_LEVELS,rewindReady,type MutationState} from './mutations';
import {createBrain,roster,tickAI,nextSkill,DIFFICULTIES,type Brain,type MatchDifficulty} from './ai';
export type Career={damage:number,kills:number,seconds:number};
export type Tank={mutation:MutationState,job:string,native:Native,skill:SkillState,advanced:AdvancedState,career:Map<string,Career>,brain:Brain,kind:'tank',id:number,x:number,y:number,r:number,hp:number,alive:boolean,name:string,vx:number,vy:number,body:number,aim:number,cooldown:number,progress:Progress,stats:Stats,kills:number,command:Command,think:number,goal:Vec,flash:number,collected:number,score:number,lastDamageBy:number|null,lastDamageAt:number,deathRank:number|null,action:string,targetId:number|null,lastDecisionPosition:Vec,stuck:number};
export type Target={kind:'resource',id:number,x:number,y:number,r:number,hp:number,maxHp:number,type:number,flash:number,zone:number};
export type Loot={id:number,x:number,y:number,xp:number,type:number,life:number};
export type Event={type:'fire'|'hit'|'pickup'|'level'|'death'|'break',x:number,y:number,player:boolean,value?:number,killer?:string,victim?:string};
export type Result={winner:number|null,reason:'last'|'time'|'draw'};
export const compareRank=(a:Tank,b:Tank)=>b.score-a.score||b.kills-a.kills||b.hp/b.stats.maxHp-a.hp/a.stats.maxHp||a.id-b.id;
export function deathDrop(t:Tank){return Math.min(CONFIG.deathDropCap,CONFIG.deathDropBase+Math.floor(t.collected*CONFIG.deathDropRatio));}
export class World{
 rng:()=>number;tanks:Tank[]=[];rocks:Target[]=[];loot:Loot[]=[];events:Event[]=[];
 tanksById=new Map<number,Tank>();tankIndex=new Spatial<Tank>(CONFIG.cell);rockIndex=new Spatial<Target>(CONFIG.cell);lootIndex=new Spatial<Loot>(CONFIG.cell);bulletIndex=new Spatial<Bullet>(CONFIG.cell);
 bullets=new BulletPool(CONFIG.bulletCap);combat=new Combat(this);indexed=false;rocksDirty=true;private indexedTankLength=0;
 time=0;nextId=1;respawns:{time:number,type:number,zone:number}[]=[];size:number;player:Tank;paused=false;result:Result|null=null;
 readonly competitive:boolean; aiMs=0;simMs=0;aiDecisions=0;peakBullets=0;totalKills=0;peakLoot=0;firstDeath:number|null=null;private scratchT:Tank[]=[];private scratchR:Target[]=[];
 constructor(readonly seed=7291,aiCount=CONFIG.aiCount,resourceCount=CONFIG.resourceCount,size=CONFIG.size,competitive=aiCount===49,readonly difficulty:MatchDifficulty='standard',readonly lab=false){
 this.rng=randomSeed(seed);this.size=size;this.competitive=competitive;
 this.player=this.makeTank('先鋒・01',{x:420,y:420});this.tanks.push(this.player);
 // Distribute on a shuffled, jittered lattice. Keep an unoccupied lane near the player.
 const slots:Vec[]=[];const cell=size/8;
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){const p={x:(x+.5)*cell+(this.rng()-.5)*cell*.22,y:(y+.5)*cell+(this.rng()-.5)*cell*.22};if(dist2(p,this.player)>CONFIG.spawnSpacing**2&&!OBSTACLES.some(o=>dist2(o,p)<(o.r+75)**2))slots.push(p);}
 for(let i=slots.length-1;i>0;i--){const j=Math.floor(this.rng()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]];}
 const profiles=roster(aiCount,difficulty,seed);for(let i=0;i<aiCount;i++){const p=slots.find(s=>this.tanks.every(t=>dist2(s,t)>CONFIG.spawnSpacing**2))??this.tryPosition(undefined,CONFIG.spawnSpacing);if(!p)throw new Error('No safe tank spawn');const t=this.makeTank('機兵 '+String(i+1).padStart(2,'0'),p);t.brain=createBrain(p,profiles[i].difficulty,profiles[i].personality);t.think=(i%17)*CONFIG.decisionInterval/17;t.goal=this.position();this.tanks.push(t);}
 if(resourceCount>=3){this.addRock(0,{x:this.player.x+230,y:this.player.y});this.addRock(0,{x:this.player.x+310,y:this.player.y-100});this.addRock(0,{x:this.player.x+310,y:this.player.y+100});}
 const counts=[...ZONES].map((z,i)=>Math.floor(resourceCount*z.share)-(i===0&&resourceCount>=3?3:0));
 for(let z=0;z<4;z++)for(let i=0;i<counts[z];i++){const p=this.tryPosition(z);if(p)this.addRock(this.rollType(z),p);}
 while(this.rocks.length<resourceCount){const p=this.tryPosition();if(!p)break;this.addRock(this.rollType(zoneAt(p,this.size)),p);}
 this.reindex();
 }
 tryPosition(zone?:number,spacing=90):Vec|null{
 const valid=(p:Vec)=> (zone===undefined||zoneAt(p,this.size)===zone)&&!OBSTACLES.some(o=>dist2(o,p)<(o.r+60)**2)&&!this.rocks.some(o=>o.hp>0&&dist2(o,p)<(o.r+34)**2)&&!this.tanks.some(o=>o.alive&&dist2(o,p)<spacing**2);
 for(let i=0;i<240;i++){const p={x:90+this.rng()*(this.size-180),y:90+this.rng()*(this.size-180)};if(valid(p))return p;}
 // Deterministic fallback, never overlap a solid body.
 for(let y=100;y<this.size-90;y+=100)for(let x=100;x<this.size-90;x+=100){const p={x,y};if(valid(p))return p;}return null;
 }
 position(away=0):Vec{for(let i=0;i<40;i++){const p={x:100+this.rng()*(this.size-200),y:100+this.rng()*(this.size-200)};if(!OBSTACLES.some(o=>dist2(o,p)<(o.r+40)**2)&&(!this.player||dist2(p,this.player)>away**2))return p;}return {x:this.size/2,y:this.size/2};}
 rollType(zone=0){const r=this.rng(),w=ZONES[zone].weights;return r<w[0]?0:r<w[0]+w[1]?1:2;}
 makeTank(name:string,p:Vec):Tank{const pr=progress();const t:Tank={mutation:mutationState((this.seed^Math.imul(this.nextId,0x9e3779b9))>>>0),job:'prototype',native:nativeState(),skill:skillState(),advanced:advancedState(),career:new Map([['prototype',{damage:0,kills:0,seconds:0}]]),brain:createBrain(p),kind:'tank',id:this.nextId++,...p,r:24,hp:100,alive:true,name,vx:0,vy:0,body:0,aim:0,cooldown:0,progress:pr,stats:stats(pr),kills:0,command:idle(),think:0,goal:p,flash:0,collected:0,score:0,lastDamageBy:null,lastDamageAt:-100,deathRank:null,action:'explore',targetId:null,lastDecisionPosition:{...p},stuck:0};this.tanksById.set(t.id,t);return t;}
 addRock(type:number,p=this.tryPosition()??this.position()){const r=RESOURCES[type];const rock:Target={kind:'resource',id:this.nextId++,...p,r:r.r,hp:r.hp,maxHp:r.hp,type,flash:0,zone:zoneAt(p,this.size)};this.rocks.push(rock);this.rocksDirty=true;return rock;}
 purchase(t:Tank,id:string){const oldCap=shieldCapacity(t);if(!t.alive||this.result||!buy(t.progress,id))return false;const hp=t.stats.maxHp;t.stats=mutationStats(t,classStats(t.progress,t.job));t.hp=Math.max(1,Math.min(t.stats.maxHp,t.hp+t.stats.maxHp-hp));const cap=shieldCapacity(t);t.native.shield=Math.min(cap,t.native.shield+Math.max(0,cap-oldCap));return true;}
 evolve(t:Tank,id:string){if(!t.alive||this.result||!evolutionChoices(t.job,t.progress.level).some(j=>j.id===id))return false;this.setJob(t,id,false);return true;}
 mutationOffer(t:Tank){return offerMutation(t);}
 chooseMutation(t:Tank,id:string){const n=t.mutation,o=n.offer;if(!t.alive||this.result||!o||!o.ids.includes(id)||n.owned.has(id)||n.claimed.has(o.level)||!MUTATION_MAP.get(id)?.compatible(t))return false;n.offer=null;n.claimed.add(o.level);this.applyMutation(t,id);return true;}
 private applyMutation(t:Tank,id:string){const ratio=t.hp/t.stats.maxHp;t.mutation.owned.add(id);t.stats=mutationStats(t,classStats(t.progress,t.job));t.hp=Math.max(.01,ratio*t.stats.maxHp);this.combat.mutations.acquired(t,id);}
 grantLabMutation(t:Tank,id:string){if(!this.lab||!MUTATION_MAP.has(id)||t.mutation.owned.has(id)||t.mutation.owned.size>=8)return false;const level=MUTATION_LEVELS[t.mutation.owned.size];if(t.progress.level<level)return false;t.mutation.claimed.add(level);this.applyMutation(t,id);return true;}
 resolveMilestones(t:Tank){for(let i=0;i<10;i++){const step=nextMilestone(t);if(!step)return;if(step.kind==='evolve'){const id=chooseJob(t.job,t.progress.level,t.brain.personality,this.rng);if(!id||!this.evolve(t,id))return;}else{const offer=this.mutationOffer(t);if(!offer)return;const weights=offer.ids.map(id=>mutationWeight(t,id));let r=t.mutation.rng()*weights.reduce((a,b)=>a+b,0),id=offer.ids.at(-1)!;for(let j=0;j<weights.length;j++){r-=weights[j];if(r<0){id=offer.ids[j];break;}}if(!this.chooseMutation(t,id))return;}}}
 autoEvolve(t:Tank){let changed=false;for(let i=0;i<2;i++){const id=chooseJob(t.job,t.progress.level,t.brain.personality,this.rng);if(!id||!this.evolve(t,id))break;changed=true;}return changed;}
 selectLabJob(t:Tank,id:string){if(!this.lab||job(id).id!==id)return false;this.combat.clear();this.bullets.clear();t.progress.level=job(id).stage===2?22:job(id).stage===1?8:1;this.setJob(t,id,true);return true;}
 private setJob(t:Tank,id:string,lab:boolean){const ratio=t.hp/t.stats.maxHp,old=t.native,j=job(id);t.job=id;t.mutation.echoBeams.length=0;t.stats=mutationStats(t,classStats(t.progress,id));t.hp=lab?t.stats.maxHp:Math.max(.01,ratio*t.stats.maxHp);const n=nativeState();n.lastFire=n.lastHurt=this.time;const cap=shieldCapacity(t);n.shield=lab?cap:Math.min(cap,old.shield);n.shieldDelay=lab?0:Math.max(old.shieldDelay,2);n.cooldown=lab?0:Math.max(old.cooldown,j.cooldown*.25);n.charges=lab?maxCharges(id):Math.min(maxCharges(id),old.charges);n.reflect=old.reflect;n.reactAt=old.reactAt;n.ramAt=old.ramAt;t.native=n;t.cooldown=lab?0:t.cooldown;t.command=idle(t.aim);if(lab)this.combat.removeOwner(t.id);else for(const s of this.combat.summons)if(s.owner===t.id&&s.source==='native')s.hp=0;if(!t.career.has(id))t.career.set(id,{damage:0,kills:0,seconds:0});}
 emit(type:Event['type'],o:Vec,player=false,value?:number){this.events.push({type,x:o.x,y:o.y,player,value});}
 clearInput(){this.player.command=idle(this.player.aim);}
 get aliveCount(){let n=0;for(const t of this.tanks)if(t.alive)n++;return n;}
 rankings(){return [...this.tanks].sort(compareRank);}
 reindex(){this.tankIndex.clear();for(const t of this.tanks)if(t.alive)this.tankIndex.add(t);if(this.rocksDirty){this.rocks=this.rocks.filter(r=>r.hp>0);this.rockIndex.clear();for(const r of this.rocks)if(r.hp>0)this.rockIndex.add(r);this.rocksDirty=false;}this.lootIndex.clear();for(const l of this.loot)this.lootIndex.add(l);this.bulletIndex.clear();for(const b of this.bullets.items)if(b.active)this.bulletIndex.add(b);this.combat.reindex();this.indexed=true;this.indexedTankLength=this.tanks.length;}
 nearTanks(x:number,y:number,r:number){return this.indexedTankLength===this.tanks.length?this.tankIndex.query(x,y,r):this.tanks.filter(t=>t.alive&&Math.abs(t.x-x)<=r&&Math.abs(t.y-y)<=r);}
 nearBullets(x:number,y:number,r:number){return this.bulletIndex.query(x,y,r);}
 nearRocks(x:number,y:number,r:number){return this.rockIndex.query(x,y,r);}
 nearLoot(x:number,y:number,r:number){return this.lootIndex.query(x,y,r);}
 shoot(t:Tank,dt=CONFIG.step){return this.combat.fire(t,dt);}
 activate(t:Tank){return this.combat.use(t);}
 damage(target:Damageable,d:number,owner:number,kind:DamageKind='projectile',ctx:AttackContext={}){if(target.hp<=0||target.kind==='tank'&&!target.alive||this.result||!Number.isFinite(d)||d<=0||target.id===owner||target.kind==='summon'&&target.owner===owner)return;
 const old=target.hp,oldShield=target.kind==='tank'?target.native.shield+target.mutation.tempShield:0,raw=this.combat.skills.beforeDamage(target,this.combat.mutations.offensive(this.tanksById.get(owner),target,d,ctx),owner,kind,ctx),amount=target.kind==='tank'?this.combat.absorb(target,raw,owner,kind,ctx):target.kind==='summon'?this.combat.advanced.summonDamaged(target,raw):raw;
 target.hp=Math.max(0,target.hp-amount);target.flash=.12;const applied=old-target.hp;this.emit('hit',target,owner===this.player.id,applied);const attacker=this.tanksById.get(owner);if(attacker&&attacker!==target&&target.kind!=='resource')attacker.career.get(attacker.job)!.damage+=applied;
 this.combat.skills.afterHit(attacker,target,applied,ctx);if(target.kind==='tank'){if(applied>0){target.lastDamageBy=owner;target.lastDamageAt=this.time;}this.combat.onDamage(target,applied,owner,kind);this.combat.mutations.damage(target,applied,owner,kind,old,oldShield);}
 this.combat.advanced.afterHit(attacker,target,applied,ctx);this.combat.mutations.element(attacker,target,applied,ctx);if(target.kind==='tank'&&!target.alive)return;
 if(target.hp>0)return;
 if(target.kind==='summon'){const master=this.tanksById.get(target.owner);if(master?.alive)this.combat.mutations.summonKilled(target,master);this.combat.advanced.summonKilled(target);this.combat.effect('blast',target,target,26,owner,.2);return;}
 if(target.kind==='resource'){if(this.loot.length<CONFIG.lootCap)this.loot.push({id:this.nextId++,x:target.x,y:target.y,xp:RESOURCES[target.type].xp,type:target.type,life:40});this.rocksDirty=true;this.respawns.push({time:this.time+(this.competitive?ZONES[target.zone].respawn:CONFIG.respawn),type:target.type,zone:target.zone});this.emit('break',target,owner===this.player.id);}
 else{target.alive=false;this.combat.removeOwner(target.id);target.brain.deathTime=this.time;target.brain.pending=null;target.brain.evades.clear();target.advanced.evades.clear();target.advanced.elements.clear();target.mutation.history.length=0;target.mutation.offer=null;target.mutation.shadowUntil=0;target.mutation.echoBeams.length=0;target.mutation.tempShield=0;target.command=idle();target.action='eliminated';target.targetId=null;target.vx=target.vy=0;target.deathRank=this.aliveCount+1;if(this.firstDeath===null)this.firstDeath=this.time;
 const killer=this.tanksById.get(owner);if(killer&&killer!==target){killer.kills++;killer.score+=20;this.totalKills++;killer.career.get(killer.job)!.kills++;this.combat.skills.killed(killer,target,ctx);this.combat.mutations.killed(killer);}
 if(this.competitive){if(this.loot.length>=CONFIG.lootCap){let oldest=0;for(let i=1;i<this.loot.length;i++)if(this.loot[i].life<this.loot[oldest].life)oldest=i;this.loot.splice(oldest,1);}this.loot.push({id:this.nextId++,x:target.x,y:target.y,xp:deathDrop(target),type:1,life:40});}
 this.events.push({type:'death',x:target.x,y:target.y,player:target===this.player,killer:killer?.name??'未知來源',victim:target.name});}}

 move(t:Tank,dt:number){const c=t.command,s=t.stats;t.career.get(t.job)!.seconds+=dt;this.combat.tickTank(t,dt);this.combat.mutations.tick(t,dt);if(!t.alive)return;
 if(c.skillAbility){t.aim=c.aim;if(c.skillAbility==='rewind')this.combat.mutations.rewind(t);else this.combat.advanced.use(t,c.skillAbility);c.skillAbility=undefined;}t.aim=c.aim;if(c.ability){this.activate(t);c.ability=false;}
 const sd=t.advanced.dash>0,dash=t.native.dash>0||sd,dir=sd?t.advanced.dashDir:t.aim,m=dash?{x:Math.cos(dir),y:Math.sin(dir)}:normalize(c.mx,c.my),speed=s.speed*moveFactor(t,this.time)*this.combat.advanced.motion(t)*this.combat.mutations.movement(t)*(dash?sd?2.35:t.job==='crusher'?2.7:t.job==='cheetah'?2.9:2.35:1),accel=s.accel*(dash?4:1)*this.combat.advanced.turnAccel(t,m);
 const change=(v:number,w:number)=>v+clamp(w-v,-accel*dt,accel*dt);t.vx=change(t.vx,m.x*speed);t.vy=change(t.vy,m.y*speed);t.x=clamp(t.x+t.vx*dt,t.r,this.size-t.r);t.y=clamp(t.y+t.vy*dt,t.r,this.size-t.r);
 this.resolveWalls(t);if(Math.hypot(t.vx,t.vy)>15)t.body=Math.atan2(t.vy,t.vx);t.cooldown=Math.max(0,t.cooldown-dt);if(c.fire)this.shoot(t,dt);t.flash=Math.max(0,t.flash-dt);}

 resolveWalls(t:Tank){for(const o of OBSTACLES){const dx=t.x-o.x,dy=t.y-o.y,d2=dx*dx+dy*dy,min=o.r+t.r;if(d2<min*min){const d=Math.sqrt(d2)||1;t.x=clamp(o.x+(dx||(!dy?1:0))/d*min,t.r,this.size-t.r);t.y=clamp(o.y+dy/d*min,t.r,this.size-t.r);t.vx*=.2;t.vy*=.2;}}}
 finish(){if(!this.competitive||this.result)return;const n=this.aliveCount;if(n<=1||this.time+1e-6>=CONFIG.matchSeconds){const living=this.tanks.filter(t=>t.alive).sort(compareRank);this.result={winner:living[0]?.id??null,reason:n===0?'draw':n===1?'last':'time'};this.bullets.clear();this.combat.clear();for(const t of this.tanks)t.command=idle(t.aim);}}
 step(dt=CONFIG.step){if(this.paused||this.result||(!this.competitive&&!this.player.alive))return;const begin=performance.now();this.time=Math.min(CONFIG.matchSeconds,this.time+dt);this.events.length=0;this.reindex();
 const aiStart=performance.now();for(const t of this.tanks){if(!t.alive||t===this.player)continue;const start=performance.now();if(tickAI(t,this,dt)){this.aiDecisions++;this.resolveMilestones(t);if(t.progress.points>0){const skill=nextSkill(t);if(skill)this.purchase(t,skill);}}t.brain.decisionMs+=performance.now()-start;}this.aiMs+=performance.now()-aiStart;
 for(const t of this.tanks)if(t.alive)this.move(t,dt);
 this.tankIndex.clear();for(const t of this.tanks)if(t.alive)this.tankIndex.add(t);
 for(const t of this.tanks)if(t.alive){
 const push=(o:Tank|Target)=>{if(o===t||o.hp<=0)return;const dx=t.x-o.x,dy=t.y-o.y,d2=dx*dx+dy*dy,min=t.r+o.r;if(d2<min*min){this.combat.ram(t,o);if(o.hp<=0)return;const d=Math.sqrt(d2)||1;t.x=clamp(o.x+(dx||(!dy?1:0))/d*min,t.r,this.size-t.r);t.y=clamp(o.y+dy/d*min,t.r,this.size-t.r);}};
 this.scratchT.length=0;this.scratchR.length=0;for(const o of this.tankIndex.query(t.x,t.y,65,this.scratchT))push(o);for(const o of this.rockIndex.query(t.x,t.y,65,this.scratchR))push(o);this.resolveWalls(t);}
 this.tankIndex.clear();for(const t of this.tanks)if(t.alive)this.tankIndex.add(t);
 this.combat.tick(dt);
 if(this.combat.fields.some(f=>['gravity','trap','blackhole','bombGravity'].includes(f.type))){this.tankIndex.clear();for(const t of this.tanks)if(t.alive)this.tankIndex.add(t);}
 for(const b of this.bullets.items){if(!b.active)continue;this.combat.steerBullet(b,dt);if(!b.active)continue;const x=b.x,y=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.life<=0||b.x<0||b.y<0||b.x>this.size||b.y>this.size){this.combat.terminate(b,{x:clamp(b.x,0,this.size),y:clamp(b.y,0,this.size)});this.bullets.release(b);continue;}
 const dx=b.x-x,dy=b.y-y,len=dx*dx+dy*dy;const hitTime=(o:Vec,r:number)=>{const u=clamp(((o.x-x)*dx+(o.y-y)*dy)/(len||1),0,1);const px=x+dx*u-o.x,py=y+dy*u-o.y;return px*px+py*py<=(r+b.r)**2?u:Infinity;};
 let wall=Infinity,wallObject:(Vec & {r:number})|undefined;for(const [oi,o] of OBSTACLES.entries()){if(b.phaseWall===oi)continue;const ox=x-o.x,oy=y-o.y,rr=o.r+b.r;const c=ox*ox+oy*oy-rr*rr,q=ox*dx+oy*dy,disc=q*q-len*c;const entry=c<=0?0:disc>=0&&len>0?(-q-Math.sqrt(disc))/len:Infinity;const u=entry>=0&&entry<=1?entry:Infinity;if(u<wall){wall=u;wallObject=o;}}
 if(b.phaseWall!==undefined){const o=OBSTACLES[b.phaseWall];if(dist2(b,o)>(o.r+b.r+.1)**2){b.phaseWall=undefined;this.combat.advanced.phaseExit(b);}}
 if(wall!==Infinity&&wallObject&&(b.phasePass??0)>0&&b.phaseWall===undefined){const oi=OBSTACLES.indexOf(wallObject as typeof OBSTACLES[number]),speed=Math.hypot(b.vx,b.vy);if(b.life*speed>2*(wallObject.r+b.r)){b.phasePass!--;b.phaseWall=oi;wall=Infinity;wallObject=undefined;}}
 const cx=(x+b.x)/2,cy=(y+b.y)/2,rad=Math.sqrt(len)/2+40;
 this.scratchT.length=0;this.scratchR.length=0;this.tankIndex.query(cx,cy,rad,this.scratchT);this.rockIndex.query(cx,cy,rad,this.scratchR);
 const hits:{o:Damageable,u:number}[]=[];const check=(o:Damageable)=>{if(o.id===b.owner||o.kind==='summon'&&o.owner===b.owner||o.hp<=0||b.hit.has(o.id))return;const u=hitTime(o,o.r);if(u<wall)hits.push({o,u});};for(const o of this.scratchT)check(o);for(const o of this.scratchR)check(o);if(this.combat.summons.length)for(const o of this.combat.summonIndex.query(cx,cy,rad))check(o);if(hits.length>1)hits.sort((a,b)=>a.u-b.u);
 for(const {o} of hits){b.hit.add(o.id);if(o.kind==='tank'){if(!b.tankHit){const shooter=this.tanksById.get(b.owner);if(shooter)shooter.brain.hits++;b.tankHit=true;}const ev=o.brain.evades.get(b.serial);if(ev)ev.hit=true;const adv=o.advanced.evades.get(b.serial);if(adv)adv.hit=true;const speed=Math.hypot(b.vx,b.vy)||1;o.brain.lastHit={x:o.x-b.vx/speed*100,y:o.y-b.vy/speed*100};}const reflected=o.kind==='tank'&&this.combat.reflect(o,b);if(!b.deflected){this.damage(o,b.damage,b.owner,'projectile',this.combat.skills.ctx(b));this.combat.hit(b,o);}if(reflected||b.pierce--<=0){this.bullets.release(b);break;}}if(wall!==Infinity&&b.active){const p={x:x+dx*wall,y:y+dy*wall};if(!wallObject||!this.combat.skills.bounce(b,p,wallObject)){this.combat.terminate(b,p,true);this.bullets.release(b);}}}
 if(this.rocksDirty)this.rocks=this.rocks.filter(r=>r.hp>0);for(const r of this.rocks)if(r.flash>0)r.flash=Math.max(0,r.flash-dt);
 let count=0;for(const l of this.loot){l.life-=dt;if(l.life<=0)continue;let t:Tank|undefined,nearest=CONFIG.collect**2;this.scratchT.length=0;for(const o of this.tankIndex.query(l.x,l.y,CONFIG.collect,this.scratchT)){const d=dist2(o,l);if(o.alive&&(d<nearest||d===nearest&&(!t||o.id<t.id))){t=o;nearest=d;}}
 if(!t){this.loot[count++]=l;continue;}const before=Math.floor(t.collected/100);t.collected+=l.xp;t.score+=Math.floor(t.collected/100)-before;const n=gain(t.progress,l.xp);this.emit('pickup',l,t===this.player,l.xp);if(n){this.emit('level',t,t===this.player,n);if(t!==this.player)this.resolveMilestones(t);}}this.loot.length=count;
 this.respawns=this.respawns.filter(r=>{if(r.time>this.time)return true;const p=this.tryPosition(this.competitive?r.zone:undefined);if(!p){r.time=this.time+1;return true;}this.addRock(r.type,p);return false;});
 this.peakBullets=Math.max(this.peakBullets,this.bullets.count);this.peakLoot=Math.max(this.peakLoot,this.loot.length);this.finish();this.simMs+=performance.now()-begin;
 }
 classSummary(){const ranks=this.rankings();const out:Record<string,{selected:number,alive:number,kills:number,damage:number,seconds:number,level:number,rank:number}>={};for(const t of this.tanks)for(const [id,c] of t.career){const v=out[id]??={selected:0,alive:0,kills:0,damage:0,seconds:0,level:0,rank:0};v.selected++;v.alive+=Number(t.alive&&t.job===id);v.kills+=c.kills;v.damage+=c.damage;v.seconds+=c.seconds;v.level+=t.progress.level;v.rank+=t.deathRank??ranks.indexOf(t)+1;}return Object.entries(out).map(([id,c])=>({id,selected:c.selected,alive:c.alive,kills:c.kills,damage:Math.round(c.damage),avgSurvival:Math.round(c.seconds/c.selected),avgLevel:c.level/c.selected,avgRank:c.rank/c.selected}));}
 aiSummary(){const ranks=this.rankings().filter(v=>v.alive);return DIFFICULTIES.map(d=>{const a=this.tanks.filter(t=>t!==this.player&&t.brain.difficulty===d),sum=(f:(t:Tank)=>number)=>a.reduce((n,t)=>n+f(t),0);return {difficulty:d,count:a.length,alive:a.filter(t=>t.alive).length,shots:sum(t=>t.brain.shots),hits:sum(t=>t.brain.hits),dodgeAttempts:sum(t=>t.brain.dodgeAttempts),dodgeSuccess:sum(t=>t.brain.dodgeSuccess),kills:sum(t=>t.kills),avgLevel:sum(t=>t.progress.level)/(a.length||1),avgSurvival:sum(t=>t.brain.deathTime??this.time)/(a.length||1),avgRank:sum(t=>t.deathRank??ranks.indexOf(t)+1)/(a.length||1),decisionMs:sum(t=>t.brain.decisionMs),decisions:sum(t=>t.brain.decisions),queries:sum(t=>t.brain.queries),stuck:sum(t=>t.brain.stuckEvents)};});}
 snapshot(){const living=this.tanks.filter(t=>t.alive);return {time:Math.round(this.time*100)/100,alive:living.length,averageLevel:this.tanks.reduce((s,t)=>s+t.progress.level,0)/this.tanks.length,highestLevel:Math.max(...this.tanks.map(t=>t.progress.level)),rocks:this.rocks.length,loot:this.loot.length,kills:this.totalKills,bullets:this.bullets.count,peakBullets:this.peakBullets,aiDecisions:this.aiDecisions,result:this.result};}
}
