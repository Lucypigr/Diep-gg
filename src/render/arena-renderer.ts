import {mutated,unstableActive} from '../core/mutations';
import Phaser from 'phaser';
import {OBSTACLES,ALL_RESOURCES,ZONES} from '../core/config';
import {EVENT_DEFS,BATTLEFIELD} from '../core/battlefield';
import {job} from '../core/jobs';
import {shieldCapacity} from '../core/skill-combat';
import {visibleTo} from '../core/combat';
import type {World,Tank,Target} from '../core/world';
import {ATLAS,COLORS,colorIndex,makeAtlas} from './atlas';
import {QUALITY,type Quality} from './quality';
export type Particle={x:number,y:number,vx:number,vy:number,life:number,max:number,color:number};
export class ParticlePool{
 items:Particle[]=[];private free:Particle[]=[];
 add(x:number,y:number,vx:number,vy:number,life:number,color:number,cap:number){if(this.items.length>=cap)return;const p=this.free.pop()??{x:0,y:0,vx:0,vy:0,life:0,max:0,color:0};Object.assign(p,{x,y,vx,vy,life,max:life,color});this.items.push(p);}
 step(dt:number,cap:number){while(this.items.length>cap)this.free.push(this.items.pop()!);for(let i=this.items.length-1;i>=0;i--){const p=this.items[i];p.life-=dt;if(p.life<=0){this.free.push(p);this.items[i]=this.items[this.items.length-1];this.items.pop();}else {p.x+=p.vx*dt;p.y+=p.vy*dt;}}}
 clear(){while(this.items.length)this.free.push(this.items.pop()!);}
 get allocated(){return this.items.length+this.free.length;}
}
class SpritePool{
 items:Phaser.GameObjects.Image[]=[];used=0;peak=0;
 constructor(private scene:Phaser.Scene,private depth:number){}
 begin(){this.used=0;}
 take(frame:string,x:number,y:number,width?:number,height?:number,tint=0xffffff,alpha=1,rotation=0){
  let s=this.items[this.used];if(!s){s=this.scene.add.image(0,0,ATLAS,frame).setDepth(this.depth);this.items.push(s);}
  this.used++;if(s.frame.name!==frame)s.setFrame(frame);
  s.setPosition(x,y).setRotation(rotation).setTint(tint).setAlpha(alpha).setVisible(true);
  if(width!==undefined&&height!==undefined)s.setDisplaySize(width,height);else s.setScale(1);
  return s;
 }
 end(){for(let i=this.used;i<this.peak;i++)this.items[i].setVisible(false);this.peak=this.used;}
 reset(){this.begin();this.end();}
}
export class ArenaRenderer{
 private pools:SpritePool[];
 private zones:SpritePool;private boundaries:SpritePool;private terrain:SpritePool;private rocks:SpritePool;private loot:SpritePool;private tails:SpritePool;private bullets:SpritePool;private shadow:SpritePool;private bodies:SpritePool;private turrets:SpritePool;private bars:SpritePool;private effects:SpritePool;
 private grid:Phaser.GameObjects.TileSprite;
 private specialLabels:Phaser.GameObjects.Text[]=[];private specialUsed=0;
 private labels=new Map<number,Phaser.GameObjects.Text>();
 private visibleLabels=new Set<number>();private nextLabels=new Set<number>();
 private nearbyR:Target[]=[];private nearbyT:Tank[]=[];
 private ox=0;private oy=0;private w=0;private h=0;private q:Quality='high';private redraws=0;
 private visibleRocks=0;private visibleTanks=0;private visibleBullets=0;private visibleLoot=0;
 readonly textureCount=3;
 constructor(private scene:Phaser.Scene){
  makeAtlas(scene);this.zones=new SpritePool(scene,-10);this.boundaries=new SpritePool(scene,-8);this.terrain=new SpritePool(scene,-7);this.rocks=new SpritePool(scene,-6);this.loot=new SpritePool(scene,-5);this.tails=new SpritePool(scene,-4);this.bullets=new SpritePool(scene,-3);this.shadow=new SpritePool(scene,-2);this.bodies=new SpritePool(scene,-1);this.turrets=new SpritePool(scene,0);this.bars=new SpritePool(scene,1);this.effects=new SpritePool(scene,3);
  this.pools=[this.zones,this.boundaries,this.terrain,this.rocks,this.loot,this.tails,this.bullets,this.shadow,this.bodies,this.turrets,this.bars,this.effects];
  this.grid=scene.add.tileSprite(0,0,1,1,'core-grid-high').setOrigin(0).setDepth(-9);
 }
 private visible(x:number,y:number,r=70){return x>=this.ox-r&&x<=this.ox+this.w+r&&y>=this.oy-r&&y<=this.oy+this.h+r;}
 private box(pool:SpritePool,x:number,y:number,w:number,h:number,tint:number,alpha=1){
  const a=Math.max(0,x),b=Math.max(0,y),c=Math.min(this.w,x+w),d=Math.min(this.h,y+h);
  if(c>a&&d>b)pool.take('solid'+tint,(a+c)/2,(b+d)/2,c-a,d-b,0xffffff,alpha);
 }
 private outline(x:number,y:number,size:number,thick:number,color:number,alpha:number){this.box(this.boundaries,x,y-thick/2,size,thick,color,alpha);this.box(this.boundaries,x,y+size-thick/2,size,thick,color,alpha);this.box(this.boundaries,x-thick/2,y,thick,size,color,alpha);this.box(this.boundaries,x+size-thick/2,y,thick,size,color,alpha);}
 private bar(x:number,y:number,w:number,h:number,ratio:number,color:number){
  this.bars.take('solid'+0x091014,x,y,w,h);const fill=w*Math.max(0,Math.min(1,ratio));if(fill>0)this.bars.take('solid'+color,x-w/2+fill/2,y,fill,h);
 }
 private label(t:Tank,x:number,y:number){let l=this.labels.get(t.id);if(!l){l=this.scene.add.text(x,y,t.name,{fontFamily:'system-ui, sans-serif',fontSize:'11px',color:'#d7e9e9',stroke:'#071016',strokeThickness:3}).setOrigin(.5,0).setDepth(2);this.labels.set(t.id,l);}l.setPosition(x,y+29).setVisible(true);this.nextLabels.add(t.id);}
 private specialLabel(text:string,x:number,y:number){let l=this.specialLabels[this.specialUsed];if(!l){l=this.scene.add.text(x,y,text,{fontFamily:'system-ui,sans-serif',fontSize:'12px',color:'#ffe8ad',stroke:'#071016',strokeThickness:3}).setOrigin(.5,0).setDepth(2);this.specialLabels.push(l);}this.specialUsed++;if(l.text!==text)l.setText(text);l.setPosition(x,y).setVisible(true);}
 reset(){for(const l of this.specialLabels)l.setVisible(false);this.specialUsed=0;for(const p of this.pools)p.reset();for(const l of this.labels.values())l.setVisible(false);this.visibleLabels.clear();this.nextLabels.clear();this.redraws=0;}
 draw(world:World,cameraX:number,cameraY:number,w:number,h:number,q:Quality,particles:ParticlePool){
  this.redraws++;this.w=w;this.h=h;this.ox=cameraX-w/2;this.oy=cameraY-h/2;const ox=this.ox,oy=this.oy,p=world.player;
  for(const pool of this.pools)pool.begin();this.nextLabels.clear();this.specialUsed=0;this.visibleRocks=this.visibleTanks=this.visibleBullets=this.visibleLoot=0;
  for(const z of ZONES){const m=z.edge*world.size,sz=world.size-2*m;this.box(this.zones,m-ox,m-oy,sz,sz,z.color,.10+z.edge*.35);if(z.edge>0)this.outline(m-ox,m-oy,sz,3,z.color,.85);}
  if(this.grid.width!==w||this.grid.height!==h)this.grid.setSize(w,h);
  if(q!==this.q){this.grid.setTexture(q==='high'?'core-grid-high':'core-grid-low');this.q=q;}
  this.grid.tilePositionX=ox;this.grid.tilePositionY=oy;
  this.outline(-ox,-oy,world.size,8,0x84594c,1);
  if(this.visible(420,420,110))this.terrain.take('spawn-ring',420-ox,420-oy);
  for(const o of OBSTACLES)if(this.visible(o.x,o.y,o.r))this.terrain.take('obstacle',o.x-ox,o.y-oy,272*o.r/130,272*o.r/130);
  // Query existing simulation spatial cells with reusable buffers. Newly
  // respawned rocks index on the next fixed step; no simulation changes.
  this.nearbyR.length=0;world.rockIndex.query(cameraX,cameraY,Math.max(w,h)/2+90,this.nearbyR);
  for(const r of this.nearbyR)if(r.hp>0&&this.visible(r.x,r.y,r.r+8)){this.visibleRocks++;const x=r.x-ox,y=r.y-oy;const special=world.battlefield.specials.get(r.id),sz=r.type>=3?(r.r+10)*2:undefined;this.rocks.take('rock'+r.type,x,y,sz,sz,r.flash?0xdfffff:0xffffff,1,r.type===4?world.time*.85:0);
   if(r.hp<r.maxHp||r.type===6)this.bar(x,y-r.r-9,2*r.r,r.type===6?7:3,r.hp/r.maxHp,ALL_RESOURCES[r.type].color);
   if(special){const secs=Math.max(0,Math.ceil(special.expires-world.time));this.specialLabel(ALL_RESOURCES[r.type].name+(r.type===3?' '+secs+'s':' · '+ALL_RESOURCES[r.type].xp+' XP'),x,y+r.r+8);if(special.expires-world.time<8)this.effects.take('fx-ring',x,y,(r.r+12)*2,(r.r+12)*2,ALL_RESOURCES[r.type].color,.3+.6*Math.abs(Math.sin(world.time*7)));if(special.attack){const a=special.attack;if(a.pulse){this.effects.take('fx-field',x,y,BATTLEFIELD.coreRadius*2,BATTLEFIELD.coreRadius*2,0xffa471,.42+.18*Math.sin(world.time*9));this.effects.take('fx-ring',x,y,BATTLEFIELD.coreRadius*2,BATTLEFIELD.coreRadius*2,0xffa471,.95);}else{const dx=a.x-r.x,dy=a.y-r.y;this.effects.take('fx-line',x+dx/2,y+dy/2,Math.hypot(dx,dy),7,0xffac83,.75,Math.atan2(dy,dx));}}}}
  const event=world.battlefield.active;
  if(event&&event.r>0&&this.visible(event.x,event.y,event.r)){const d=EVENT_DEFS[event.kind],x=event.x-ox,y=event.y-oy;if(event.kind!=='supply'||event.phase==='warning')this.effects.take('fx-ring',x,y,event.r*2,event.r*2,d.color,event.phase==='warning'?.68:.9,event.kind==='gravity'?world.time*.35:0);
   if(event.phase==='active'&&event.kind==='gravity')this.effects.take('fx-field',x,y,event.r*2,event.r*2,d.color,.44,world.time*.4);
   if(event.phase==='active'&&event.kind==='supply'&&!event.claimed)this.loot.take('supply',x,y,48,48);}
  for(const l of world.loot)if(this.visible(l.x,l.y)){this.visibleLoot++;const scale=1+Math.sin(world.time*6)*.20;this.loot.take('loot'+l.type,l.x-ox,l.y-oy,44*scale,44*scale);}
  for(const b of world.bullets.items)if(b.active&&this.visible(b.x,b.y)){this.visibleBullets++;const c=b.owner===p.id?0x9affdf:0xff9678,x=b.x-ox,y=b.y-oy;if(QUALITY[q].trail){const dx=b.vx*.023,dy=b.vy*.023;this.tails.take('tail',x-dx/2,y-dy/2,Math.hypot(dx,dy),b.r*2,c,.85,Math.atan2(dy,dx));}this.bullets.take('dot'+c,x,y,b.r*2.5,b.r*2.5);if(b.neutral)this.effects.take('fx-ring',x,y,b.r*5,b.r*5,0xffc46f,.92);if(b.spiral!==undefined)this.effects.take('fx-ring',x,y,b.r*4,b.r*4,0x9ff6c9,.65,b.spiral);if(b.special)this.effects.take('fx-ring',x,y,b.r*5,b.r*5,b.special==='black'?0xc496ff:0xffb65c,.9);if(b.phasePass||b.phaseWall!==undefined)this.effects.take('fx-ring',x,y,b.r*4,b.r*4,0xc496ff,.8);if(b.element!==undefined||b.mutationElement!==undefined)this.effects.take('fx-ring',x,y,b.r*3.5,b.r*3.5,[0xff9c50,0x7fdcff,0xffe371,0x9fe56b][b.mutationElement??b.element!],.8);}
  this.nearbyT.length=0;world.tankIndex.query(cameraX,cameraY,Math.max(w,h)/2+90,this.nearbyT);
  for(const t of this.nearbyT)if(t.alive&&this.visible(t.x,t.y)&&(t===p||visibleTo(p,t))){
   this.visibleTanks++;const player=t===p,x=t.x-ox,y=t.y-oy,i=colorIndex(t.id,player),c=COLORS[i];
   this.shadow.take('shadow',x+3,y+6);
   const body=t.job==='prototype'?'body'+i:'job-body-'+t.job,turret=t.job==='prototype'?'turret'+i:'job-turret-'+t.job,tint=t.job==='prototype'?0xffffff:c,alpha=t.native.hidden?.42:1;
   this.bodies.take(body,x,y,undefined,undefined,tint,alpha,t.body);
   if(t.flash){this.bodies.take(body,x,y,undefined,undefined,0xffffff,.65*alpha,t.body).setTintFill(0xc9ffff);}
   this.turrets.take(turret,x,y,undefined,undefined,tint,alpha,t.aim);
   if(t.mutation.shadowUntil>world.time&&this.visible(t.mutation.shadowX,t.mutation.shadowY)){this.bodies.take(body,t.mutation.shadowX-ox,t.mutation.shadowY-oy,undefined,undefined,0xb8a5ff,.38,t.body);this.turrets.take(turret,t.mutation.shadowX-ox,t.mutation.shadowY-oy,undefined,undefined,0xb8a5ff,.45,t.aim);}if(world.battlefield.buff(t)?.kind==='shield'&&world.battlefield.buff(t)!.shield>0)this.effects.take('fx-ring',x,y,85,85,0x6ff6b9,.8);if(t.mutation.tempShield>0)this.effects.take('fx-ring',x,y,76,76,0x8beac7,.6);if(t.mutation.heatUntil>world.time||unstableActive(t,world.time))this.effects.take('fx-ring',x,y,83,83,0xff9a58,.58);if(t.native.shield>0)this.effects.take('fx-ring',x,y,68,68,0x72bcff,.42+t.native.shield/Math.max(1,shieldCapacity(t))*.35);
   if(t.native.charge>0)this.effects.take('fx-ring',x,y,65,65,0xffe5a0,.3+t.native.charge/Math.max(.1,job(t.job).charge)*.55);
   if(t.skill.markedUntil>world.time)this.effects.take('fx-ring',x,y,55,55,0xffc17e,.48);
   if(t.skill.slowUntil>world.time)this.effects.take('fx-ring',x,y,78,78,0x69d9ff,.25);
   if(t.advanced.frost>0)this.effects.take('fx-ring',x,y,62,62,0x8ee5ff,.55);if(t.advanced.corrosion>0)this.effects.take('fx-ring',x,y,48,48,0xa5e96d,.55);if(t.advanced.dash>0||t.native.dash>0)this.effects.take('fx-line',x-Math.cos(t.body)*35,y-Math.sin(t.body)*35,65,20,0xffdb95,.6,t.body);if(t.native.phase>0)this.effects.take('fx-ring',x,y,76,76,0xc29bff,.6);
   if(t.cooldown>t.stats.interval-.045)this.effects.take('muzzle',x+Math.cos(t.aim)*37,y+Math.sin(t.aim)*37,undefined,undefined,c);
   this.bar(x,y-32,48,5,t.hp/t.stats.maxHp,c);
   if(player)this.bars.take('player-ring',x,y);else this.bars.take('marker',x,y-41);
   this.label(t,x,y);
  }
  for(const id of this.visibleLabels)if(!this.nextLabels.has(id))this.labels.get(id)?.setVisible(false);
  const tmp=this.visibleLabels;this.visibleLabels=this.nextLabels;this.nextLabels=tmp;
  for(const s of world.combat.summons)if(s.hp>0&&this.visible(s.x,s.y)){const c=s.owner===p.id?0x69f2ce:0xffb78d;this.bodies.take(s.type==='turret'||s.source==='satellite'?'skill-turret':s.type==='decoy'?'body0':'summon',s.x-ox,s.y-oy,s.r*2.6,s.r*2.6,c,s.type==='decoy'?.42:1,s.aim);if(s.source==='guardM'||s.source==='repairM')this.effects.take(s.source==='guardM'?'fx-ring':'fx-line',s.x-ox,s.y-oy,s.r*3.3,s.r*3.3,s.source==='guardM'?0x91cfff:0x83f1b2,.8,s.aim);this.bar(s.x-ox,s.y-oy-s.r-4,s.r*2,3,s.hp/s.maxHp,s.owner===p.id?COLORS[0]:COLORS[1]);}
  for(const f of world.combat.fields)if(f.life>0&&this.visible(f.x,f.y,f.r)){if(['blackhole','trap','bombGravity','time'].includes(f.type))this.effects.take('fx-ring',f.x-ox,f.y-oy,f.r*1.15,f.r*1.15,0xddaaff,.85,-world.time);this.effects.take(f.type==='rift'?'fx-rift':'fx-field',f.x-ox,f.y-oy,f.r*2,f.r*2,f.type==='time'?0x62e4ff:f.type==='trail'?0x86efff:f.type==='fire'?0xff9952:f.type==='mine'?0xe7c464:f.type==='acid'?0xa4de68:f.type==='plasma'?0xff88cf:f.type==='rift'?0x93b5ff:f.type==='delay'||f.type==='chain'?0xffca7d:0xb38bff,.48,['gravity','trap','blackhole','bombGravity'].includes(f.type)?world.time*.55:0);}
  for(const e of world.combat.effects)if(this.visible((e.x+e.endX)/2,(e.y+e.endY)/2,e.r+Math.hypot(e.endX-e.x,e.endY-e.y)/2)){const c=e.type==='crit'?0xffff70:e.type==='beam'?0x8bfbff:e.type==='arc'?0xc4f6ff:e.type==='phase'?0xc496ff:e.type==='shield'?0x91cfff:e.type==='flame'?0xff8e4d:e.type==='frost'?0x8ee5ff:e.type==='acid'?0xa5e96d:0xffc17e,d=Math.hypot(e.endX-e.x,e.endY-e.y);
   if(d>1)this.effects.take('fx-line',(e.x+e.endX)/2-ox,(e.y+e.endY)/2-oy,d,e.r,c,.8,Math.atan2(e.endY-e.y,e.endX-e.x));else this.effects.take('fx-ring',e.x-ox,e.y-oy,e.r*2,e.r*2,c,.7);}
  for(const v of particles.items)if(this.visible(v.x,v.y)){const r=v.max>.5?4:2.5;this.effects.take('dot'+v.color,v.x-ox,v.y-oy,r*2.5,r*2.5,0xffffff,v.life/v.max);}
  for(const pool of this.pools)pool.end();for(let i=this.specialUsed;i<this.specialLabels.length;i++)this.specialLabels[i].setVisible(false);
 }
 metrics(){let allocated=0,visible=0;for(const p of this.pools){allocated+=p.items.length;visible+=p.used;}return {atlasTextures:this.textureCount,atlasWidth:1024,atlasHeight:1024,spriteAllocated:allocated,spriteVisible:visible,labelsAllocated:this.labels.size+this.specialLabels.length,labelsVisible:this.visibleLabels.size+this.specialUsed,visibleRocks:this.visibleRocks,visibleTanks:this.visibleTanks,visibleBullets:this.visibleBullets,visibleLoot:this.visibleLoot,redraws:this.redraws};}
}
