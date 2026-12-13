import {CONFIG,RESOURCES,OBSTACLES,clamp,dist2,randomSeed,type Vec} from './config';
import {progress,gain,buy,stats,SKILLS,type Progress,type Stats} from './progression';
import {Spatial,BulletPool} from './spatial';
import {idle,normalize,type Command} from './input';
import {decide} from './ai';
export type Tank={kind:'tank',id:number,x:number,y:number,r:number,hp:number,alive:boolean,name:string,vx:number,vy:number,body:number,aim:number,cooldown:number,progress:Progress,stats:Stats,kills:number,command:Command,think:number,goal:Vec,flash:number};
export type Target={kind:'resource',id:number,x:number,y:number,r:number,hp:number,maxHp:number,type:number,flash:number};
export type Loot={id:number,x:number,y:number,xp:number,type:number,life:number};
export type Event={type:'fire'|'hit'|'pickup'|'level'|'death'|'break',x:number,y:number,player:boolean,value?:number};
export class World{
 rng:()=>number;tanks:Tank[]=[];rocks:Target[]=[];loot:Loot[]=[];events:Event[]=[];
 targets=new Spatial<Tank|Target>(CONFIG.cell);bullets=new BulletPool(CONFIG.bulletCap);
 time=0;nextId=1;respawns:{time:number,type:number}[]=[];size:number;player:Tank;paused=false;
 constructor(seed=7291,aiCount=CONFIG.aiCount,resourceCount=CONFIG.resourceCount,size=CONFIG.size){
 this.rng=randomSeed(seed);this.size=size;this.player=this.makeTank('先鋒・01',{x:420,y:420});this.tanks.push(this.player);
 for(let i=0;i<aiCount;i++)this.tanks.push(this.makeTank('機兵 '+String(i+1).padStart(2,'0'),this.position(900)));
 if(resourceCount>=3){this.addRock(0,{x:this.player.x+230,y:this.player.y});this.addRock(0,{x:this.player.x+310,y:this.player.y-100});this.addRock(0,{x:this.player.x+310,y:this.player.y+100});}
 for(let i=this.rocks.length;i<resourceCount;i++)this.addRock(this.rollType());
 }
 position(away=0):Vec{for(let i=0;i<150;i++){const p={x:100+this.rng()*(this.size-200),y:100+this.rng()*(this.size-200)};if(!OBSTACLES.some(o=>dist2(o,p)<(o.r+65)**2)&&(!this.player||dist2(p,this.player)>away**2)&&!this.rocks.some(o=>dist2(o,p)<(o.r+40)**2)&&!this.tanks.some(o=>o.alive&&dist2(o,p)<90**2))return p;}return {x:this.size/2,y:this.size/2};}
 rollType(){const r=this.rng();return r<.72?0:r<.95?1:2;}
 makeTank(name:string,p:Vec):Tank{const pr=progress();return {kind:'tank',id:this.nextId++,...p,r:24,hp:100,alive:true,name,vx:0,vy:0,body:0,aim:0,cooldown:0,progress:pr,stats:stats(pr),kills:0,command:idle(),think:0,goal:p,flash:0};}
 addRock(type:number,p=this.position()){const r=RESOURCES[type];const rock:Target={kind:'resource',id:this.nextId++,...p,r:r.r,hp:r.hp,maxHp:r.hp,type,flash:0};this.rocks.push(rock);return rock;}
 purchase(t:Tank,id:string){if(!buy(t.progress,id))return false;const hp=t.stats.maxHp;t.stats=stats(t.progress);t.hp+=t.stats.maxHp-hp;return true;}
 emit(type:Event['type'],o:Vec,player=false,value?:number){this.events.push({type,x:o.x,y:o.y,player,value});}
 clearInput(){this.player.command=idle(this.player.aim);}
 shoot(t:Tank){if(!t.alive||t.cooldown>1e-6)return false;const a=t.aim,s=t.stats;const b=this.bullets.spawn({x:t.x+Math.cos(a)*33,y:t.y+Math.sin(a)*33,vx:Math.cos(a)*s.bulletSpeed,vy:Math.sin(a)*s.bulletSpeed,owner:t.id,damage:s.damage,r:s.bulletRadius,life:s.range/s.bulletSpeed,pierce:s.pierce});if(!b)return false;t.cooldown=s.interval;this.emit('fire',t,t===this.player);return true;}
 damage(target:Tank|Target,d:number,owner:number){if(target.hp<=0)return;target.hp=Math.max(0,target.hp-d);target.flash=.12;this.emit('hit',target,owner===this.player.id,d);if(target.hp>0)return;
 if(target.kind==='resource'){if(this.loot.length<CONFIG.lootCap)this.loot.push({id:this.nextId++,x:target.x,y:target.y,xp:RESOURCES[target.type].xp,type:target.type,life:40});this.respawns.push({time:this.time+CONFIG.respawn,type:target.type});this.emit('break',target,owner===this.player.id);}
 else{target.alive=false;target.command=idle();const killer=this.tanks.find(t=>t.id===owner);if(killer)killer.kills++;this.emit('death',target,target===this.player);}}
 move(t:Tank,dt:number){const c=t.command,m=normalize(c.mx,c.my),s=t.stats;const change=(v:number,w:number)=>v+clamp(w-v,-s.accel*dt,s.accel*dt);t.vx=change(t.vx,m.x*s.speed);t.vy=change(t.vy,m.y*s.speed);t.x=clamp(t.x+t.vx*dt,t.r,this.size-t.r);t.y=clamp(t.y+t.vy*dt,t.r,this.size-t.r);
 for(const o of OBSTACLES){const dx=t.x-o.x,dy=t.y-o.y,d=Math.hypot(dx,dy),min=o.r+t.r;if(d<min){const a=d>0?Math.atan2(dy,dx):0;t.x=o.x+Math.cos(a)*min;t.y=o.y+Math.sin(a)*min;t.vx*=.2;t.vy*=.2;}}
 if(Math.hypot(t.vx,t.vy)>15)t.body=Math.atan2(t.vy,t.vx);t.aim=c.aim;t.cooldown=Math.max(0,t.cooldown-dt);if(c.fire)this.shoot(t);t.flash=Math.max(0,t.flash-dt);}
 step(dt=CONFIG.step){if(this.paused||!this.player.alive)return;this.time+=dt;this.events.length=0;this.targets.clear();for(const t of this.tanks)if(t.alive)this.targets.add(t);for(const r of this.rocks)if(r.hp>0)this.targets.add(r);
 for(const t of this.tanks){if(!t.alive)continue;if(t!==this.player){t.think-=dt;if(t.think<=0){t.command=decide(t,this);t.think=.18+this.rng()*.16;if(t.progress.points>0){const choices=SKILLS.filter(s=>!t.progress.skills.has(s.id));if(choices.length)this.purchase(t,choices[Math.floor(this.rng()*choices.length)].id);}}}this.move(t,dt);}
 // Resolve nearby solid bodies using the spatial index, never a global all-pairs pass.
 this.targets.clear();for(const t of this.tanks)if(t.alive)this.targets.add(t);for(const r of this.rocks)if(r.hp>0)this.targets.add(r);
 for(const t of this.tanks)if(t.alive)for(const o of this.targets.query(t.x,t.y,65)){if(o===t||o.hp<=0)continue;const dx=t.x-o.x,dy=t.y-o.y,d=Math.hypot(dx,dy),min=t.r+o.r;if(d<min){const a=d>0?Math.atan2(dy,dx):0;t.x=clamp(o.x+Math.cos(a)*min,t.r,this.size-t.r);t.y=clamp(o.y+Math.sin(a)*min,t.r,this.size-t.r);}}
 this.targets.clear();for(const t of this.tanks)if(t.alive)this.targets.add(t);for(const r of this.rocks)if(r.hp>0)this.targets.add(r);
 for(const b of this.bullets.items){if(!b.active)continue;const x=b.x,y=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.life<=0||b.x<0||b.y<0||b.x>this.size||b.y>this.size){this.bullets.release(b);continue;}
 const dx=b.x-x,dy=b.y-y,len=dx*dx+dy*dy;const hitTime=(o:Vec,r:number)=>{const u=clamp(((o.x-x)*dx+(o.y-y)*dy)/(len||1),0,1);return dist2(o,{x:x+dx*u,y:y+dy*u})<=(r+b.r)**2?u:Infinity;};
 let wall=Infinity;for(const o of OBSTACLES)wall=Math.min(wall,hitTime(o,o.r));
 const hits=this.targets.query((x+b.x)/2,(y+b.y)/2,Math.sqrt(len)/2+40).filter(o=>o.id!==b.owner&&o.hp>0&&!b.hit.has(o.id)).map(o=>({o,u:hitTime(o,o.r)})).filter(h=>h.u!==Infinity&&h.u<wall).sort((a,b)=>a.u-b.u);
 for(const {o} of hits){b.hit.add(o.id);this.damage(o,b.damage,b.owner);if(b.pierce--<=0){this.bullets.release(b);break;}}if(wall!==Infinity&&b.active)this.bullets.release(b);}
 this.rocks=this.rocks.filter(r=>r.hp>0);for(const r of this.rocks)r.flash=Math.max(0,r.flash-dt);
 this.loot=this.loot.filter(l=>{l.life-=dt;if(l.life<=0)return false;const t=this.targets.query(l.x,l.y,CONFIG.collect).filter((o):o is Tank=>o.kind==='tank'&&o.alive&&dist2(o,l)<=CONFIG.collect**2).sort((a,b)=>dist2(a,l)-dist2(b,l))[0];if(!t)return true;const n=gain(t.progress,l.xp);this.emit('pickup',l,t===this.player,l.xp);if(n)this.emit('level',t,t===this.player,n);return false;});
 this.respawns=this.respawns.filter(r=>{if(r.time>this.time)return true;this.addRock(r.type);return false;});
 }
}
