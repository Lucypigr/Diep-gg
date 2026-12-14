import {dist2,clamp,OBSTACLES,zoneAt} from './config';
import type {Tank,World,Target,Loot} from './world';
import type {Command} from './input';
// M02: local decisions only; no prediction, personality or advanced dodging.
function nearest<T extends {x:number,y:number}>(t:Tank,objects:T[],range:number,ok:(o:T)=>boolean):T|undefined{
 let best:T|undefined,d=range*range;
 for(const o of objects){const q=dist2(t,o);if(q<d&&ok(o)){d=q;best=o;}}return best;
}
function clearLine(t:Tank,o:{x:number,y:number}){const dx=o.x-t.x,dy=o.y-t.y,len=dx*dx+dy*dy||1;return !OBSTACLES.some(w=>{const u=clamp(((w.x-t.x)*dx+(w.y-t.y)*dy)/len,0,1);return dist2(w,{x:t.x+dx*u,y:t.y+dy*u})<(w.r+7)**2;});}
function steer(t:Tank,w:World,angle:number){
 // Simple obstacle tangent and boundary avoidance, not combat dodge.
 let x=Math.cos(angle),y=Math.sin(angle);
 for(const o of OBSTACLES){const dx=t.x-o.x,dy=t.y-o.y,d=Math.hypot(dx,dy);if(d<o.r+t.r+110&&d>0&&(x*dx+y*dy)<0){const side=(x*(-dy)+y*dx)>=0?1:-1;x+=(-dy*side+dx*.7)/d*1.5;y+=(dx*side+dy*.7)/d*1.5;}}
 if(t.x<100&&x<0)x+=1.5;if(t.x>w.size-100&&x>0)x-=1.5;
 if(t.y<100&&y<0)y+=1.5;if(t.y>w.size-100&&y>0)y-=1.5;
 const m=Math.max(1,Math.hypot(x,y));return {x:x/m,y:y/m};
}
export function decide(t:Tank,w:World):Command{
 const enemies=w.nearTanks(t.x,t.y,570).filter(e=>e!==t&&e.alive);
 const enemy=nearest(t,enemies,570,e=>clearLine(t,e));
 const threat=nearest(t,enemies,570,e=>e.alive);
 const loot=nearest<Loot>(t,w.nearLoot(t.x,t.y,650),650,()=>true);
 const rock=nearest<Target>(t,w.nearRocks(t.x,t.y,950),950,e=>e.hp>0&&clearLine(t,e));
 const hp=t.hp/t.stats.maxHp,d=enemy?Math.sqrt(dist2(t,enemy)):Infinity;
 const last=w.tanksById.get(t.lastDamageBy??-1)??enemies.find(e=>e.id===t.lastDamageBy);
 const danger=hp<.65||enemies.filter(e=>dist2(e,t)<300**2).length>2;
 const zone=zoneAt(t,w.size),retaliate=last===enemy&&w.time-t.lastDamageAt<3;
 // A healthy unit may challenge a weaker opponent in contested zones; the
 // outskirts prioritize farming. Close defensive shots use the same gun.
 const attack=!!enemy&&(!w.competitive&&d<470||retaliate&&hp>.78||d<115&&hp>.75||zone>=2&&hp>.85&&enemy.hp/enemy.stats.maxHp<.55&&d<330);
 const avoid=!!threat&&(danger&&dist2(threat,t)<480**2||!attack&&dist2(threat,t)<235**2);
 let target:{x:number,y:number,id?:number}|undefined,move=0,aim=t.aim,fire=false,factor=1;
 // Retreat early enough to survive; fight only if threatened or local opportunity.
 if(threat&&avoid){target=threat;move=Math.atan2(t.y-threat.y,t.x-threat.x);aim=enemy?Math.atan2(enemy.y-t.y,enemy.x-t.x):t.aim;fire=!!enemy&&d<150&&retaliate;t.action='retreat';}
 else if(loot&&(!enemy||dist2(t,loot)<150**2||d>320)){target=loot;move=Math.atan2(loot.y-t.y,loot.x-t.x);aim=move;t.action='loot';}
 else if(enemy&&(attack||(!rock&&!loot&&d<420&&hp>.65))){
  target=enemy;aim=Math.atan2(enemy.y-t.y,enemy.x-t.x);move=d<240?aim+Math.PI:d>340?aim:aim+Math.PI/2*(t.id%2?1:-1);fire=true;t.action='fight';
 }else if(rock){target=rock;aim=Math.atan2(rock.y-t.y,rock.x-t.x);move=aim;factor=dist2(t,rock)<185**2?.0:1;fire=true;t.action='harvest';}
 else if(loot){target=loot;move=Math.atan2(loot.y-t.y,loot.x-t.x);aim=move;t.action='loot';}
 else{if(dist2(t,t.goal)<100**2||w.rng()<.025)t.goal=w.position();target=t.goal;move=Math.atan2(t.goal.y-t.y,t.goal.x-t.x);t.action='explore';}
 // If a resource/obstacle blocks movement for multiple decisions, change exploration bearing.
 if(w.time>1&&dist2(t,t.lastDecisionPosition)<12**2&&factor>0){t.stuck++;if(t.stuck>=4){move+=Math.PI*.55*(t.id%2?1:-1);t.goal=w.position();t.stuck=0;}}else t.stuck=0;
 t.lastDecisionPosition={x:t.x,y:t.y};t.targetId=target?.id??null;
 const v=steer(t,w,move);return {mx:v.x*factor,my:v.y*factor,aim,fire};
}
