import type {Vec} from './config';
export class Spatial<T extends Vec>{
 private cells=new Map<number,T[]>();
 private active:T[][]=[];
 constructor(private cell:number,private width=128){}
 private key(x:number,y:number){return x+y*this.width;}
 clear(){for(const a of this.active)a.length=0;this.active.length=0;}
 add(o:T){const k=this.key(Math.floor(o.x/this.cell),Math.floor(o.y/this.cell));let a=this.cells.get(k);if(!a){a=[];this.cells.set(k,a);}if(!a.length)this.active.push(a);a.push(o);}
 move(o:T,oldX:number,oldY:number){const before=this.key(Math.floor(oldX/this.cell),Math.floor(oldY/this.cell)),after=this.key(Math.floor(o.x/this.cell),Math.floor(o.y/this.cell));if(before===after)return;const a=this.cells.get(before);if(a){const i=a.indexOf(o);if(i>=0)a.splice(i,1);if(!a.length){const j=this.active.indexOf(a);if(j>=0)this.active.splice(j,1);}}this.add(o);}
 query(x:number,y:number,r:number,result:T[]=[]){for(let cy=Math.floor((y-r)/this.cell);cy<=Math.floor((y+r)/this.cell);cy++)for(let cx=Math.floor((x-r)/this.cell);cx<=Math.floor((x+r)/this.cell);cx++){const a=this.cells.get(this.key(cx,cy));if(a?.length)for(const o of a)result.push(o);}return result;}
}
export type Payload='normal'|'shell'|'inferno'|'missile'|'arc';
export type Bullet={mutationCrit?:boolean,mutationReturn?:boolean,returnStarted?:boolean,mutationHoming?:boolean,focusHits?:number,neutral?:boolean,spiral?:number,mutationElement?:number,special?:'nuke'|'black',payload?:Payload,area?:number,target?:number,turn?:number,retarget?:number,reflected?:boolean,deflected?:boolean,primary?:boolean,first?:boolean,originX?:number,originY?:number,bounces?:number,returnAt?:number,triggered?:boolean,phasePass?:number,phaseWall?:number,phaseBoosted?:boolean,phaseSplit?:boolean,charged?:boolean,element?:number,elementOnly?:boolean,timeSlowed?:boolean,summonAttack?:boolean,serial:number,tankHit:boolean,active:boolean,x:number,y:number,vx:number,vy:number,owner:number,damage:number,r:number,life:number,pierce:number,hit:Set<number>};
export class BulletPool{
 items:Bullet[]=[];free:Bullet[]=[];private serial=0;
 constructor(public cap:number){}
 spawn(data:Omit<Bullet,'active'|'hit'|'serial'|'tankHit'>){let b=this.free.pop();if(!b){if(this.items.length>=this.cap)return; b={...data,serial:0,tankHit:false,active:false,hit:new Set()};this.items.push(b);}Object.assign(b,{mutationCrit:false,mutationReturn:false,returnStarted:false,mutationHoming:false,focusHits:0,neutral:false,spiral:undefined,mutationElement:undefined,special:undefined,payload:undefined,area:undefined,target:undefined,turn:undefined,retarget:undefined,reflected:false,deflected:false,primary:false,first:false,originX:undefined,originY:undefined,bounces:0,returnAt:undefined,triggered:false,phasePass:0,phaseWall:undefined,phaseBoosted:false,phaseSplit:false,charged:false,element:undefined,elementOnly:false,timeSlowed:false,summonAttack:false},data,{active:true,serial:++this.serial,tankHit:false});b.hit.clear();return b;}
 release(b:Bullet){if(!b.active)return;b.active=false;b.hit.clear();this.free.push(b);}
 clear(){for(const b of this.items)this.release(b);}
 get count(){return this.items.length-this.free.length;}
}
