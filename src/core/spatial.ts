import type {Vec} from './config';
export class Spatial<T extends Vec>{
 private cells=new Map<number,T[]>();
 constructor(private cell:number,private width=128){}
 private key(x:number,y:number){return x+y*this.width;}
 clear(){this.cells.clear()}
 add(o:T){const k=this.key(Math.floor(o.x/this.cell),Math.floor(o.y/this.cell));const a=this.cells.get(k);if(a)a.push(o);else this.cells.set(k,[o]);}
 query(x:number,y:number,r:number){const result:T[]=[];for(let cy=Math.floor((y-r)/this.cell);cy<=Math.floor((y+r)/this.cell);cy++)for(let cx=Math.floor((x-r)/this.cell);cx<=Math.floor((x+r)/this.cell);cx++){const a=this.cells.get(this.key(cx,cy));if(a)result.push(...a);}return result;}
}
export type Bullet={active:boolean,x:number,y:number,vx:number,vy:number,owner:number,damage:number,r:number,life:number,pierce:number,hit:Set<number>};
export class BulletPool{
 items:Bullet[]=[];free:Bullet[]=[];
 constructor(public cap:number){}
 spawn(data:Omit<Bullet,'active'|'hit'>){let b=this.free.pop();if(!b){if(this.items.length>=this.cap)return; b={...data,active:false,hit:new Set()};this.items.push(b);}Object.assign(b,data,{active:true});b.hit.clear();return b;}
 release(b:Bullet){if(!b.active)return;b.active=false;this.free.push(b);}
 get count(){return this.items.length-this.free.length;}
}
