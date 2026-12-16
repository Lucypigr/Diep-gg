// Read-only presentation of the exact next legal rank, independent of points
// currently available. Base values exclude transient combat multipliers.
import {ATTRIBUTE_CAP,ATTRIBUTE_MAP,impactBase,recoveryPerSecond,type AttributeId} from '../core/attributes';
import {classStats,job} from '../core/jobs';
import {mutationStats} from '../core/mutations';
import type {Tank} from '../core/world';

const fmt=(n:number,digits=1)=>Number(n.toFixed(digits)).toString();
export function attributePreview(t:Tank,id:AttributeId){
 const p=t.progress,j=job(t.job),maxed=p.attributes[id]>=ATTRIBUTE_CAP;
 const next={...p,attributes:{...p.attributes,[id]:Math.min(ATTRIBUTE_CAP,p.attributes[id]+1)}};
 const before=t.stats,after=mutationStats(t,classStats(next,t.job));
 let a=0,b=0,unit='',detail='',digits=1;
 switch(id){
  case 'health':a=before.maxHp;b=after.maxHp;unit=' HP';detail='增加血量上限，維持生命比例';break;
  case 'recovery':a=recoveryPerSecond(p,before.maxHp);b=recoveryPerSecond(next,after.maxHp);unit=' HP/秒';detail='停火且未受傷 5 秒後恢復';digits=2;break;
  case 'impact':a=impactBase(p,j.ram);b=impactBase(next,j.ram);unit=' 傷害';detail='高速撞擊傷害，依速度結算';break;
  case 'damage':a=before.damage;b=after.damage;unit=' 傷害';detail='主武器基礎傷害／召喚物傷害';digits=2;break;
  case 'rate':a=before.interval;b=after.interval;unit=' 秒';detail='縮短裝填，召喚物也加快';digits=3;break;
  case 'velocity':
   if((j.weapon==='beam'||j.weapon==='pulse')&&j.charge){a=j.charge*j.base.bulletSpeed/before.bulletSpeed;b=j.charge*j.base.bulletSpeed/after.bulletSpeed;unit=' 秒';detail='縮短能量武器蓄力時間';digits=3;}
   else{a=before.bulletSpeed;b=after.bulletSpeed;unit=' 單位/秒';detail='加快主彈及召喚物彈速';}
   break;
  case 'penetration':a=before.pierce+1;b=after.pierce+1;unit=' 目標';detail='額外命中目標，不穿牆';digits=0;break;
  case 'mobility':a=before.speed;b=after.speed;unit=' 單位/秒';detail='移速上限，不改加速度';break;
 }
 return {current:a,next:b,detail,unit,maxed,text:fmt(a,digits)+(maxed?'':' → '+fmt(b,digits))+unit,label:ATTRIBUTE_MAP.get(id)!.name};
}
