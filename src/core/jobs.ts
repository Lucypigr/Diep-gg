import {V} from './skills';
import {BASE,stats,type Stats,type Progress} from './progression';
export type Weapon='gun'|'spread'|'tactical'|'rail'|'shell'|'inferno'|'missile'|'pulse'|'arc'|'beam';
export type Ability='none'|'shield'|'dash'|'deploy'|'gravity'|'phase';
export type Job={id:string;name:string;parent:string|null;stage:0|1|2;family:string;desc:string;weak:string;weapon:Weapon;ability:Ability;base:Stats;optimal:number;cooldown:number;shield:number;ram:number;deploy:number;charge:number;area:number};
const config=(id:string,name:string,parent:string|null,stage:0|1|2,family:string,desc:string,weak:string,weapon:Weapon,ability:Ability,patch:Partial<Stats>,optimal:number,extra:Partial<Pick<Job,'cooldown'|'shield'|'ram'|'deploy'|'charge'|'area'>>={}):Job=>({id,name,parent,stage,family,desc,weak,weapon,ability,base:{...BASE,...patch},optimal,cooldown:0,shield:0,ram:0,deploy:0,charge:0,area:0,...extra});
export const JOBS:Job[]=[
config('prototype','原型坦克',null,0,'prototype','均衡單砲','沒有專精能力','gun','none',{},310),
config('assault','突擊','prototype',1,'assault','高速機砲 · 穩定壓制','短射程、單發較弱','gun','none',{damage:8,interval:.19,range:560,speed:260},245),
config('sniper','狙擊','prototype',1,'sniper','遠程高速精準彈','近身與空砲風險','gun','none',{damage:26,interval:.79,range:1080,bulletSpeed:1180,maxHp:88,speed:228},490),
config('artillery','重砲','prototype',1,'artillery','榴彈爆炸 · 區域壓制','慢彈、長裝填','shell','none',{damage:19,interval:.83,range:720,bulletSpeed:395,bulletRadius:9,speed:220},380,{area:82}),
config('guardian','重裝','prototype',1,'guardian','蓄能護盾 · 高耐久','低機動、追擊困難','gun','shield',{maxHp:148,speed:180,accel:680,damage:13,interval:.43,range:580},280,{shield:42,cooldown:7}),
config('striker','突進','prototype',1,'striker','快速推進 · 速度撞擊','遠程輸出低','gun','dash',{maxHp:110,speed:325,accel:1220,damage:8,range:370,interval:.23},125,{ram:18,cooldown:4.5}),
config('commander','指揮','prototype',1,'commander','部署1架可破壞攻擊無人機','本體火力較弱','gun','deploy',{damage:7,interval:.46,range:520,maxHp:108},360,{deploy:1,cooldown:5}),
config('energy','能源','prototype',1,'energy','蓄能後釋放短能量束','攻擊間隔、掩體可阻擋','pulse','none',{damage:18,interval:.72,range:610,bulletSpeed:900,bulletRadius:7,maxHp:105},310,{charge:.24}),
config('anomaly','異能','prototype',1,'anomaly','短時間牽引場 · 彈道干擾','低基礎火力、長冷卻','gun','gravity',{damage:8,interval:.36,range:560,maxHp:96,speed:265},280,{area:145,cooldown:8}),
config('storm','暴雨機兵','assault',2,'assault','三重多砲管高速彈幕','散射、單發較低','spread','none',{damage:5.5,interval:.19,range:535,bulletSpeed:760,speed:260,maxHp:105},225),
config('tactical','戰術砲塔','assault',2,'assault','主砲及兩門副砲有限自動鎖定','副砲近程、單發偏低','tactical','none',{damage:9,interval:.29,range:650,speed:235,maxHp:112},290),
config('rail','磁軌獵手','sniper',2,'sniper','蓄力高速穿透磁軌彈','蓄力提示可見、近身弱','rail','none',{damage:42,interval:1.1,range:1240,bulletSpeed:1650,bulletRadius:7,pierce:2,maxHp:88,speed:222},545,{charge:.55}),
config('ghost','幽靈射手','sniper',2,'sniper','停火隱匿、伏擊首發加成','開火或受擊暴露、近距可察覺','gun','none',{damage:24,interval:.79,range:1080,bulletSpeed:1280,maxHp:92,speed:255},475),
config('inferno','地獄榴砲','artillery',2,'artillery','爆炸留下燃燒區','慢速彈道與裝填','inferno','none',{damage:22,interval:1.0,range:780,bulletSpeed:420,bulletRadius:10,maxHp:112,speed:210},390,{area:100}),
config('missile','飛彈要塞','artillery',2,'artillery','有限轉向飛彈及三枚集束碎彈','飛彈可被掩體阻隔','missile','none',{damage:21,interval:1.0,range:830,bulletSpeed:475,bulletRadius:8,maxHp:118,speed:210},420,{area:65}),
config('fortress','不朽堡壘','guardian',2,'guardian','強化護盾 · 有限反射','低速、破盾後可反制','gun','shield',{maxHp:175,speed:163,accel:640,damage:14,interval:.46,range:600},285,{shield:72,cooldown:8}),
config('reactive','反應裝甲','guardian',2,'guardian','受傷累積反擊震波','需要接近、反擊有冷卻','gun','none',{maxHp:170,speed:190,accel:700,damage:13,interval:.4,range:565},235,{area:145}),
config('crusher','粉碎者','striker',2,'striker','強化衝鋒、速度撞擊','遠程劣勢、衝鋒有冷卻','gun','dash',{maxHp:125,speed:335,accel:1350,damage:9,range:390,interval:.25},100,{ram:32,cooldown:4.2}),
config('cheetah','獵豹戰車','striker',2,'striker','三次短衝刺、逐次充能','單發弱、充能耗盡有空窗','gun','dash',{maxHp:94,speed:350,accel:1450,damage:8,range:425,interval:.23},155,{ram:12,cooldown:4}),
config('swarm','蜂群母艦','commander',2,'commander','三架輕型攻擊無人機','無人機可被破壞、本體弱','gun','deploy',{damage:7,interval:.45,range:550,maxHp:110,speed:235},375,{deploy:3,cooldown:3}),
config('legion','機械軍團','commander',2,'commander','重型機械與固定砲塔','部署慢、部署位置重要','gun','deploy',{damage:8,interval:.48,range:560,maxHp:126,speed:210},370,{deploy:2,cooldown:5}),
config('thunder','雷霆核心','energy',2,'energy','命中後最多三次衰減電弧','目標分散可反制','arc','none',{damage:17,interval:.5,range:640,bulletSpeed:900,bulletRadius:7,maxHp:110},310),
config('fusion','聚變巨砲','energy',2,'energy','蓄能、持續高熱光束','冷卻空窗、有限轉向','beam','none',{damage:8,interval:1.65,range:770,bulletSpeed:1300,bulletRadius:7,maxHp:106,speed:220},340,{charge:.55}),
config('gravity','引力主宰','anomaly',2,'anomaly','強引力場與有限彈道牽引','控制有範圍、冷卻與抗性','gun','gravity',{damage:10,interval:.37,range:630,maxHp:108,speed:245},290,{area:220,cooldown:9}),
config('phase','相位旅者','anomaly',2,'anomaly','安全傳送 · 短暫相位、反擊','落點受限、冷卻後可反制','gun','phase',{damage:11,interval:.36,range:620,maxHp:100,speed:290},285,{cooldown:7})
];
export const JOB_BY_ID=new Map(JOBS.map(j=>[j.id,j]));
export const job=(id:string)=>JOB_BY_ID.get(id)??JOBS[0];
export function classStats(p:Progress,id:string){const j=job(id),s=stats(p,j.base);if(p.skills.has('destruction')&&(p.skills.has('explosive')||p.skills.has('mines')||['shell','inferno','missile'].includes(j.weapon)))s.interval*=V('destruction')[2];return s;}
export function evolutionChoices(id:string,level:number){const j=job(id);return level>=(j.stage===0?8:22)&&j.stage<2?JOBS.filter(v=>v.parent===id):[];}
export const maxCharges=(id:string)=>id==='cheetah'?3:1;
export type Native={cooldown:number;shield:number;shieldDelay:number;reflect:number;charge:number;beam:number;beamAngle:number;beamTick:number;dash:number;phase:number;charges:number;ramAt:number;lastFire:number;lastHurt:number;reactive:number;reactAt:number;chainAt:number;hidden:boolean};
export function nativeState():Native{return {cooldown:0,shield:0,shieldDelay:0,reflect:0,charge:0,beam:0,beamAngle:0,beamTick:0,dash:0,phase:0,charges:1,ramAt:0,lastFire:0,lastHurt:0,reactive:0,reactAt:0,chainAt:0,hidden:false};}
const BIAS:Record<string,string[]>={predator:['sniper','striker'],farmer:['assault','energy'],opportunist:['sniper','anomaly'],tactician:['sniper','commander','anomaly'],berserker:['assault','artillery'],survivor:['guardian','striker'],territorial:['guardian','commander'],builder:['energy','commander','anomaly']};
export function chooseJob(id:string,level:number,personality:string,rng:()=>number){const opts=evolutionChoices(id,level);if(!opts.length)return;const weights=opts.map(j=>1+(BIAS[personality]?.includes(j.family)?2.4:0)+(j.stage===2&&((personality==='predator'&&['rail','crusher'].includes(j.id))||(personality==='survivor'&&['fortress','cheetah'].includes(j.id)))?1.3:0));let n=rng()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<opts.length;i++){n-=weights[i];if(n<0)return opts[i].id;}return opts.at(-1)!.id;}
