import {dist2} from './config';
import type {Tank,World,Target} from './world';
import type {Command} from './input';
export function decide(t:Tank,w:World):Command{
 const enemies=w.tanks.filter(e=>e.id!==t.id&&e.alive&&dist2(t,e)<470**2).sort((a,b)=>dist2(t,a)-dist2(t,b));
 const enemy=enemies[0];const loot=w.loot.filter(e=>dist2(t,e)<550**2).sort((a,b)=>dist2(t,a)-dist2(t,b))[0];
 const rock=w.targets.query(t.x,t.y,850).filter((e):e is Target=>e.kind==='resource'&&e.hp>0&&dist2(t,e)<850**2).sort((a,b)=>dist2(t,a)-dist2(t,b))[0];
 const target=enemy||loot||rock;
 if(!target){if(dist2(t,t.goal)<100**2||w.rng()<.02)t.goal=w.position();return {mx:Math.cos(Math.atan2(t.goal.y-t.y,t.goal.x-t.x)),my:Math.sin(Math.atan2(t.goal.y-t.y,t.goal.x-t.x)),aim:t.aim,fire:false};}
 const angle=Math.atan2(target.y-t.y,target.x-t.x),d=Math.sqrt(dist2(t,target));
 let move=angle;let factor=1;
 if(enemy&&t.hp<t.stats.maxHp*.30)move+=Math.PI;
 else if(enemy&&d<160)move+=Math.PI/2*(t.id%2?1:-1);
 else if(!enemy&&!loot&&d<175)factor=.1;
 return {mx:Math.cos(move)*factor,my:Math.sin(move)*factor,aim:angle,fire:!!enemy||(!loot&&!!rock)};
}
