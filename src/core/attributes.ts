// M08.1: one budget shared by player & AI, no tree prerequisites.
import type {Progress,Stats} from './progression';
export const ATTRIBUTE_CAP=8, ATTRIBUTE_BUDGET=39;
export const ATTRIBUTES=[
 {id:'health',name:'最大生命',description:'每級最大生命 +7%',unit:'+7%',step:.07},
 {id:'recovery',name:'生命恢復',description:'停止開火及受擊 5 秒後，每級每秒恢復最大生命 0.3%',unit:'+0.3%/秒',step:.003},
 {id:'impact',name:'撞擊威力',description:'高速合法碰撞：一般機體每級 +1.5 傷害；原生撞擊每級 +25%',unit:'+1.5 / +25%',step:.25},
 {id:'damage',name:'武器傷害',description:'每級主武器及攻擊召喚物傷害 +8%',unit:'+8%',step:.08},
 {id:'rate',name:'攻擊速度',description:'每級裝填頻率 +7.5%，含攻擊召喚物；光束持續時間不縮短',unit:'+7.5%',step:.075},
 {id:'velocity',name:'投射物速度',description:'每級彈速 +6%；光束／脈衝蓄力速度等效提升',unit:'+6%',step:.06},
 {id:'penetration',name:'投射物穿透',description:'每級額外貫穿 1 個目標；光束及攻擊召喚物同樣適用，不穿越障礙',unit:'+1 目標',step:1},
 {id:'mobility',name:'移動速度',description:'每級最大移速 +4%，加速度維持不變',unit:'+4%',step:.04}
] as const;
export type AttributeId=typeof ATTRIBUTES[number]['id'];
export type AttributeLevels=Record<AttributeId,number>;
export type GrowthMode='attributes'|'legacy';
export const ATTRIBUTE_MAP=new Map(ATTRIBUTES.map(a=>[a.id,a]));
export const emptyAttributes=():AttributeLevels=>({health:0,recovery:0,impact:0,damage:0,rate:0,velocity:0,penetration:0,mobility:0});
export const attributeSpent=(p:Progress)=>ATTRIBUTES.reduce((n,a)=>n+p.attributes[a.id],0);
export const rank=(p:Progress,id:AttributeId)=>p.growth==='attributes'?p.attributes[id]:0;
export const multiplier=(p:Progress,id:AttributeId)=>1+rank(p,id)*ATTRIBUTE_MAP.get(id)!.step;
export const recoveryPerSecond=(p:Progress,maxHp:number)=>maxHp*ATTRIBUTE_MAP.get('recovery')!.step*rank(p,'recovery');
export const impactBase=(p:Progress,nativeRam:number)=>nativeRam?nativeRam*multiplier(p,'impact'):rank(p,'impact')*1.5;
export function canInvest(p:Progress,id:string):id is AttributeId{return p.growth==='attributes'&&ATTRIBUTE_MAP.has(id as AttributeId)&&p.points>=1&&p.attributes[id as AttributeId]<ATTRIBUTE_CAP&&attributeSpent(p)<ATTRIBUTE_BUDGET&&p.skills.size===0;}
export function invest(p:Progress,id:string){if(!canInvest(p,id))return false;p.attributes[id]++;p.points--;return true;}
export function applyAttributes(p:Progress,s:Stats){if(p.growth!=='attributes')return s;s.maxHp*=multiplier(p,'health');s.damage*=multiplier(p,'damage');s.interval/=multiplier(p,'rate');s.bulletSpeed*=multiplier(p,'velocity');s.pierce+=rank(p,'penetration');s.speed*=multiplier(p,'mobility');return s;}
export function validAttributes(p:Progress){return ATTRIBUTES.every(a=>Number.isInteger(p.attributes[a.id])&&p.attributes[a.id]>=0&&p.attributes[a.id]<=ATTRIBUTE_CAP)&&(p.growth==='attributes'?p.skills.size===0&&attributeSpent(p)+p.points===p.earned:attributeSpent(p)===0);}
