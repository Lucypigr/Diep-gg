const anchors=[[1,30],[5,110],[10,250],[15,450],[20,730],[25,1050],[30,1450],[35,1850],[39,2200]];
export function xpNeeded(level:number){if(level>=40)return 0;for(let i=1;i<anchors.length;i++){const [a,x]=anchors[i-1],[b,y]=anchors[i];if(level<=b)return Math.round(x+(y-x)*(level-a)/(b-a));}return 2200;}
export type Progress={level:number,xp:number,points:number,earned:number,skills:Set<string>};
export const progress=():Progress=>({level:1,xp:0,points:0,earned:0,skills:new Set()});
export function gain(p:Progress,amount:number){if(p.level>=40)return 0;p.xp+=Math.max(0,amount);let gained=0;while(p.level<40&&p.xp>=xpNeeded(p.level)){p.xp-=xpNeeded(p.level);p.level++;p.points++;p.earned++;gained++;}if(p.level===40)p.xp=0;return gained;}
export type Stats={maxHp:number,speed:number,accel:number,damage:number,interval:number,bulletSpeed:number,bulletRadius:number,pierce:number,range:number};
export const BASE:Stats={maxHp:100,speed:255,accel:920,damage:10,interval:.30,bulletSpeed:720,bulletRadius:5,pierce:0,range:680};
export const SKILLS=[
 {id:'reload',name:'快速裝填',desc:'射擊間隔 −22%',tier:1,cost:1,requires:[],fusion:[],apply:(s:Stats)=>s.interval*=.78},
 {id:'velocity',name:'高速彈頭',desc:'彈速 +30%',tier:1,cost:1,requires:[],fusion:[],apply:(s:Stats)=>s.bulletSpeed*=1.3},
 {id:'caliber',name:'強化口徑',desc:'傷害 +35%，彈體 +40%',tier:1,cost:1,requires:[],fusion:[],apply:(s:Stats)=>{s.damage*=1.35;s.bulletRadius*=1.4}},
 {id:'pierce',name:'貫穿彈',desc:'多穿透 1 個目標',tier:1,cost:1,requires:[],fusion:[],apply:(s:Stats)=>s.pierce++},
 {id:'armor',name:'強化裝甲',desc:'最大生命 +30',tier:1,cost:1,requires:[],fusion:[],apply:(s:Stats)=>s.maxHp+=30},
 {id:'light',name:'輕量化機身',desc:'移動速度 +20%',tier:1,cost:1,requires:[],fusion:[],apply:(s:Stats)=>s.speed*=1.2}
];
export function stats(p:Progress,base:Stats=BASE){const s={...base};for(const skill of SKILLS)if(p.skills.has(skill.id))skill.apply(s);return s;}
export function buy(p:Progress,id:string){const skill=SKILLS.find(s=>s.id===id);if(!skill||p.points<skill.cost||p.skills.has(id))return false;p.points-=skill.cost;p.skills.add(id);return true;}
