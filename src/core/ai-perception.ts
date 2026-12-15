// M08: bounded, fallible evidence from rendered cues, never the enemy's loadout.
import {clamp,dist2,type Vec} from './config';
import type {Tank} from './world';
import {PLAN_PROFILES} from './ai-build';
export const FEATURES=['barrage','blast','sniper','shield','charge','summon','element','gravity','mobile'] as const;
export type Feature=typeof FEATURES[number];
export const FEATURE_NAMES:Record<Feature,string>={barrage:'彈幕',blast:'爆破',sniper:'狙擊',shield:'重裝',charge:'衝鋒',summon:'召喚',element:'元素',gravity:'引力',mobile:'游擊'};
export type Cue={id:number,values:Partial<Record<Feature,number>>,shield:boolean,shot:boolean};
export type Hazard=Vec&{r:number,kind:'blast'|'gravity'|'element',life:number};
export type VisibleSummon=Vec&{id:number,owner:number,r:number,hp:number};
type Memory={scores:Partial<Record<Feature,number>>,at:number,samples:number,shieldAt:number,shotAt:number};
export type Intel={memory:Map<number,Memory>,reason:string,confidence:number,enemy:number|null,counts:Record<string,number>,observations:number,peakMemory:number,lastAdapt:number};
export function intelState():Intel{return {memory:new Map(),reason:'unknown',confidence:0,enemy:null,counts:{},observations:0,peakMemory:0,lastAdapt:-100};}
export function updateIntel(t:Tank,cues:readonly Cue[],at:number){
 const intel=t.brain.intel,p=PLAN_PROFILES[t.brain.difficulty];intel.observations++;
 const expiration=p.memory+4;
 for(const [id,m] of intel.memory)if(at-m.at>expiration)intel.memory.delete(id);
 for(const c of cues.slice(0,Math.min(8,p.memory))){
  let m=intel.memory.get(c.id);
  if(!m){if(intel.memory.size>=p.memory){let oldest:number|undefined,min=Infinity;for(const [id,o] of intel.memory)if(o.at<min){min=o.at;oldest=id;}if(oldest!==undefined)intel.memory.delete(oldest);}m={scores:{},at,samples:0,shieldAt:-100,shotAt:-100};intel.memory.set(c.id,m);}
  const dt=Math.max(0,at-m.at),fade=Math.exp(-dt/5);for(const f of FEATURES){const old=m.scores[f]??0,v=c.values[f]??0;m.scores[f]=clamp(old*fade+v*p.observe*.55,0,3);}
  m.at=at;m.samples=Math.min(30,m.samples+1);if(c.shield)m.shieldAt=at;if(c.shot)m.shotAt=at;
 }
 intel.peakMemory=Math.max(intel.peakMemory,intel.memory.size);
}
export function infer(t:Tank,id:number|undefined,at:number){
 const m=id===undefined?undefined:t.brain.intel.memory.get(id);if(!m||m.samples<2||at-m.at>PLAN_PROFILES[t.brain.difficulty].memory+4)return {feature:undefined,confidence:0,shield:false,shotAge:Infinity};
 let feature:Feature|undefined,confidence=0;for(const f of FEATURES){const score=(m.scores[f]??0)*Math.exp(-Math.max(0,at-m.at)/5)/3;if(score>confidence){confidence=score;feature=f;}}
 if(confidence<.32)feature=undefined;
 return {feature,confidence,shield:at-m.shieldAt<.7,shotAge:at-m.shotAt};
}
export function counterPlan(t:Tank,enemy:{id:number,x:number,y:number,vx:number,vy:number}|undefined,at:number,d:number,optimal:number,range:number){
 const info=infer(t,enemy?.id,at),p=PLAN_PROFILES[t.brain.difficulty],hp=t.hp/t.stats.maxHp;let distance=optimal,fight=1,retreat=1,side=0,holdFire=false,cover=false;
 if(info.feature){switch(info.feature){
 case 'barrage':side=1;cover=true;distance+=45;break;
 case 'blast':side=1;distance+=70;retreat+=.12;break;
 case 'sniper':side=1;cover=true;if(info.shotAge<.9&&hp>.65){distance-=80;fight+=.18;}break;
 case 'shield':if(info.shield&&!t.progress.skills.has('shieldBreak')){fight-=.33;holdFire=hp>.55;distance+=20;}else fight+=.13;break;
 case 'charge':side=1;distance+=110;retreat+=d<190?.35:.08;break;
 case 'summon':distance+=55;retreat+=.12;break;
 case 'element':side=1;distance+=55;retreat+=.20;break;
 case 'gravity':side=1;distance+=95;retreat+=.25;break;
 case 'mobile':distance+=65;fight-=d>range*.9?.35:.08;side=1;break;
 }}
 const m=enemy?t.brain.intel.memory.get(enemy.id):undefined;
 const charge=(m?.scores.charge??0)*Math.exp(-Math.max(0,at-(m?.at??at))/5);
 if(info.feature!=='charge'&&charge>1.15&&d<330){distance+=70;side=1;retreat+=.20;holdFire=false;}
 const scale=p.control;return {...info,distance:clamp(optimal+(distance-optimal)*scale,70,range*.84),fight:1+(fight-1)*scale,retreat:1+(retreat-1)*scale,side:side*scale,holdFire:holdFire&&scale>=.7,cover:cover&&scale>=.48};
}
// Compare only local observed zones and legal movement. Keep direction if safe.
export function hazardEscape(t:Tank,desired:Vec,hazards:readonly Hazard[],at:number,age=0):Vec|undefined{
 const relevant=hazards.filter(f=>f.life>age&&dist2(t,f)<(f.r+180)**2);if(!relevant.length)return;
 const score=(v:Vec)=>{const dest={x:t.x+v.x*t.stats.speed*.55,y:t.y+v.y*t.stats.speed*.55};let danger=0;for(const f of relevant){const d=Math.sqrt(dist2(dest,f));danger+=Math.max(0,1-d/(f.r+t.r+50))*(f.kind==='gravity'?1.5:1);}
 return danger;};
 const base=score(desired);if(base<.05)return;
 let best=desired,cost=base;for(const f of relevant){const a=Math.atan2(t.y-f.y,t.x-f.x);for(const angle of [a,a+Math.PI*.33,a-Math.PI*.33]){const v={x:Math.cos(angle),y:Math.sin(angle)},c=score(v);if(c<cost-.05){best=v;cost=c;}}}return best===desired?undefined:best;
}
export function recordCounter(t:Tank,reason:string,confidence:number,id:number|null){const q=t.brain.intel;q.reason=reason;q.confidence=confidence;q.enemy=id;if(reason!=='unknown')q.counts[reason]=(q.counts[reason]??0)+1;}
