import {applyAttributes,emptyAttributes,type AttributeLevels,type GrowthMode} from './attributes';
import {SKILLS,canBuy,SKILL_MAP} from './skills';
export {SKILLS,LEGACY_SKILLS,spent,canBuy} from './skills';
const anchors=[[1,30],[5,110],[10,250],[15,450],[20,730],[25,1050],[30,1450],[35,1850],[39,2200]];
export function xpNeeded(level:number){if(level>=40)return 0;for(let i=1;i<anchors.length;i++){const [a,x]=anchors[i-1],[b,y]=anchors[i];if(level<=b)return Math.round(x+(y-x)*(level-a)/(b-a));}return 2200;}
export type Progress={level:number,xp:number,points:number,earned:number,skills:Set<string>,growth:GrowthMode,attributes:AttributeLevels};
export const progress=(growth:GrowthMode='legacy'):Progress=>({level:1,xp:0,points:0,earned:0,skills:new Set(),growth,attributes:emptyAttributes()});
export function gain(p:Progress,amount:number){if(p.level>=40)return 0;p.xp+=Math.max(0,amount);let gained=0;while(p.level<40&&p.xp>=xpNeeded(p.level)){p.xp-=xpNeeded(p.level);p.level++;p.points++;p.earned++;gained++;}if(p.level===40)p.xp=0;return gained;}
export type Stats={maxHp:number,speed:number,accel:number,damage:number,interval:number,bulletSpeed:number,bulletRadius:number,pierce:number,range:number};
export const BASE:Stats={maxHp:100,speed:255,accel:920,damage:10,interval:.30,bulletSpeed:720,bulletRadius:5,pierce:0,range:680};
export function stats(p:Progress,base:Stats=BASE){const s={...base};if(p.growth==='legacy')for(const skill of SKILLS)if(p.skills.has(skill.id))skill.apply?.(s);return applyAttributes(p,s);}
export function buy(p:Progress,id:string){if(!canBuy(p,id))return false;p.points-=SKILL_MAP.get(id)!.cost;p.skills.add(id);return true;}
