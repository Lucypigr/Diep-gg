import {rank} from './attributes';
import {job,evolutionChoices} from './jobs';
import {randomSeed} from './config';
import {V} from './skills';
import type {Tank} from './world';
import type {Stats} from './progression';

export const MUTATION_FAMILIES=['武器','爆炸','精準','防禦','機動','召喚','元素','異能'] as const;
export const MUTATION_LEVELS=[5,10,15,20,25,30,35,40] as const;
export type Mutation={id:string,name:string,family:typeof MUTATION_FAMILIES[number],description:string,condition:string,limit:string,values:readonly number[],compatible:(t:Tank)=>boolean,synergy:(t:Tank)=>boolean};
const h=(t:Tank,...ids:string[])=>ids.some(id=>t.progress.skills.has(id));
export const mutated=(t:Tank,id:string)=>t.mutation.owned.has(id);
const all=()=>true, projectile=(t:Tank)=>!['beam','pulse'].includes(job(t.job).weapon);
const explosion=(t:Tank)=>job(t.job).area>0&&['shell','inferno','missile'].includes(job(t.job).weapon)||h(t,'explosive','mines')||h(t,'dashWave')&&dash(t)||h(t,'selfDestruct')&&summon(t)||mutated(t,'delayBomb')||mutated(t,'mineLayer')||mutated(t,'miniNuke')||mutated(t,'blackAmmo')&&mutated(t,'gravityBlast')||mutated(t,'martyr')&&summon(t)||mutated(t,'shieldBurst')&&shield(t);
const primaryExplosion=(t:Tank)=>['shell','inferno','missile'].includes(job(t.job).weapon)||h(t,'explosive','mines')||owns(t,'miniNuke','delayBomb','mineLayer')||owns(t,'blackAmmo')&&owns(t,'gravityBlast');
const summon=(t:Tank)=>job(t.job).deploy>0||h(t,'scout','turret')||mutated(t,'satellite')||mutated(t,'factory')||mutated(t,'guardDroneM')||mutated(t,'repairDroneM');
const shield=(t:Tank)=>job(t.job).shield>0||h(t,'energyShield')||h(t,'conversion')&&job(t.job).base.maxHp+(h(t,'armor')?V('armor')[0]:0)>100||mutated(t,'parasite')||mutated(t,'emergencyShield');
const dash=(t:Tank)=>job(t.job).ability==='dash'||h(t,'dashSkill');
const fire=(t:Tank)=>job(t.job).weapon==='inferno'||h(t,'flame','fourPhase')||h(t,'plasmaBlast','residue')&&explosion(t)||mutated(t,'chaos')||mutated(t,'flameM');
const owns=(t:Tank,...ids:string[])=>ids.some(id=>mutated(t,id));
const pierce=(t:Tank)=>projectile(t)&&(t.stats.pierce>0||h(t,'pierce','chargePierce')||owns(t,'returnBullet','kineticPierce'));
const droneSource=(t:Tank)=>job(t.job).deploy>0&&t.job!=='legion'||h(t,'scout')||owns(t,'satellite','factory','guardDroneM','repairDroneM');
const attackingSummon=(t:Tank)=>job(t.job).deploy>0||h(t,'scout','turret')||owns(t,'satellite','factory')||owns(t,'swarmSplit')&&droneSource(t);
const twoSummons=(t:Tank)=>{const j=job(t.job),extra=h(t,'multiDeploy')?V('multiDeploy')[0]:0,elite=Number(owns(t,'elite')),cap=(n:number)=>n?Math.max(1,n-elite):0;return cap(j.deploy?j.deploy+extra:0)+cap(h(t,'scout')?1+extra:0)+cap(h(t,'turret')?1+Number(extra>0):0)+Number(owns(t,'satellite'))+cap(owns(t,'factory')?2:0)+Number(owns(t,'guardDroneM'))+Number(owns(t,'repairDroneM'))+2*Number(owns(t,'swarmSplit')&&droneSource(t))>=2;};
const deflection=(t:Tank)=>job(t.job).id==='fortress'||h(t,'deflect','absorbEnergy')||owns(t,'deflectM','absorbM');
const define=(id:string,name:string,f:number,description:string,condition:string,limit:string,values:number[],compatible:(t:Tank)=>boolean=all,synergy:(t:Tank)=>boolean=compatible):Mutation=>({id,name,family:MUTATION_FAMILIES[f],description,condition,limit,values,compatible,synergy});
export const MUTATIONS:Mutation[]=[
define('doubleCore','雙重核心',0,'每 4 秒額外重複主武器一次，威力 70%。','主武器開火','衍生攻擊不觸發',[4,.7],all,t=>h(t,'multishot','split')||job(t.job).family==='assault'||rank(t.progress,'rate')>=3),
define('spiral','螺旋彈道',0,'主彈道以 ±0.32 弧度、每秒 2 次波動前進。','實體主投射物','光束暫停生效，不改變彈速',[.32,2],projectile,t=>projectile(t)&&h(t,'homing','ricochet','multishot')),
define('overdrive','過載核心',0,'射擊頻率 +35%；每發 +0.19 熱量，滿熱停火散熱 1.8 秒。','主武器開火','停火散熱，過熱不能開火',[1.35,.19,1.8,.35],all,t=>job(t.job).family==='assault'||h(t,'reload')||rank(t.progress,'rate')>=3),
define('storedBurst','蓄勢爆發',0,'每停火 1 秒累積 20% 威力，最多 60%。','下一波主武器射擊','開火消耗蓄積',[.2,.6],all,t=>job(t.job).family==='sniper'||h(t,'firstShot')||rank(t.progress,'damage')>=3),
define('martyr','殉爆反應',1,'部署物遭摧毀時爆炸，半徑 85、傷害 18。','合法部署物死亡','與自爆協議共用一次爆炸',[85,18],summon),
define('miniNuke','迷你核彈',1,'每 8 秒主攻擊附帶一枚爆炸彈頭。','開火','半徑 125、傷害為主武器 180%；單次爆炸',[8,125,1.8],all,explosion),
define('fragmentStorm','碎片風暴',1,'爆炸額外發射 8 枚環形破片，每枚 25% 爆炸威力。','主爆炸或變異核彈','0.7 秒間隔，破片不觸發爆炸',[8,.25,.7],explosion),
define('epicenter','震央',1,'爆心傷害 150%，邊緣 25%，依距離線性衰減。','爆炸命中','不作用於普通持續傷害',[1.5,.25],explosion),
define('glass','玻璃大砲',2,'直接武器傷害 +50%、最大生命 −30%。','持續生效','保持目前生命比例',[1.5,.7],all,t=>job(t.job).family==='sniper'||h(t,'critical','firstShot')),
define('deathMark','死亡標記',2,'連續命中同目標每次 +8% 傷害，上限 40%。','直接武器命中','2.5 秒或切換目標重設',[.08,.4,2.5],all,t=>h(t,'weakMark','focus')),
define('perfectCharge','完美蓄力',2,'原生蓄力達滿、最後 0.12 秒瞄準穩定時自動釋放，傷害 +35%。','蓄力武器','中斷或急轉瞄準失去加成',[.35,.12,.13],t=>job(t.job).charge>0),
define('revenge','復仇彈',2,'受到敵方有效傷害後下一波主攻擊 +35%。','敵方扣除生命','僅儲存一發',[.35],all,t=>h(t,'counter','reactiveFort')||job(t.job).family==='guardian'),
define('parasite','寄生裝甲',3,'擊殺敵坦克取得 20 點臨時護盾。','擊殺坦克','最多 40，8 秒到期',[20,40,8],all,shield),
define('desperate','絕境反擊',3,'首次受擊降至 25% 生命時發動半徑 130、傷害 35 的反擊。','存活且跨越低血門檻','每局一次',[.25,130,35],all,shield),
define('bastion','堡壘模式',3,'靜止 2 秒逐步減傷至 25%，移動後逐步消退。','速度低於 15','不能免疫傷害',[2,.25],all,t=>job(t.job).family==='guardian'||h(t,'composite')||rank(t.progress,'health')>=3),
define('shieldBurst','護盾爆裂',3,'護盾被敵方打破時爆炸，半徑 105、傷害 24。','護盾由有到無','冷卻 5 秒，不由反擊觸發',[105,24,5],shield),
define('secondBoost','二段推進',4,'額外獨立衝刺儲備 1 次。','原生衝刺或緊急推進','儲備使用後 6 秒恢復，原充能不變',[6],dash),
define('torrent','激流引擎',4,'高速移動每 0.5 秒留下尾跡，半徑 34、每 0.2 秒傷害 3。','速度超過基礎移速的 85%','存在 1.4 秒，每人最多 3 區',[.85,.5,34,1.4,3],all,t=>dash(t)||rank(t.progress,'mobility')>=3),
define('drift','漂移射擊',4,'高速轉向或側移時主武器傷害 +25%。','速度超過 65%，側向角度差 >0.75','僅直接主攻擊',[.65,.75,.25],all,t=>dash(t)||rank(t.progress,'mobility')>=3),
define('hunterMode','狩獵模式',4,'擊殺敵方坦克後 5 秒移速 +22%。','擊殺','與擊殺加速取較大值，不累乘',[5,.22],all,t=>h(t,'killSpeed')||job(t.job).family==='striker'),
define('swarmSplit','蜂群分裂',5,'無人機被摧毀有 55% 機率分裂兩架微型機。','敵方擊毀非分裂無人機','存活 6 秒、遵守部署上限，不再分裂',[.55,6],droneSource),
define('satellite','衛星核心',5,'獲得一座永久環繞微型砲台。','自動部署','可被摧毀，8 秒重建，射擊間隔 1.1 秒',[8,1.1],all,summon),
define('factory','工廠戰車',5,'移動累積 4 秒生產一架攻擊無人機。','持續移動','最多 2 架，受部署上限約束',[4,2],all,summon),
define('elite','精英機械',5,'召喚物傷害 +55%、耐久 +60%，總部署上限減少 2。','實際召喚物','至少保留 1 架，超額安靜回收',[1.55,1.6,2],summon),
define('eternalFire','永燃之火',6,'既有燃燒狀態及原生燃燒區持續時間 +70%。','燃燒效果','仍受防禦與場域上限限制',[1.7],fire),
define('frostPulse','極寒脈衝',6,'每 6 秒向半徑 175 內最多 6 名敵坦克施加冰霜。','近距離敵方','掩體阻擋、使用原元素上限',[6,175,6],all,t=>h(t,'frost','frozenField')),
define('thunderEngine','雷霆引擎',6,'高速移動 3 秒充滿電荷，下一波攻擊附加電荷。','移動與主攻擊','一次充能，使用原元素反應',[3],all,t=>h(t,'chargeElement','chainLightning')),
define('chaos','混沌試劑',6,'每 4 秒循環切換火／冰／電／酸，主武器附加當前元素。','直接主攻擊','只附加一種，不重複既有元素',[4],all,t=>h(t,'overload','fourPhase')),
define('rewind','時空回溯',7,'主動能力：返回約 3 秒前安全位置。','取得後累積位置歷史','冷卻 12 秒，不回復任何資源',[3,12,.2],all,t=>job(t.job).family==='anomaly'||h(t,'teleport')),
define('blackAmmo','黑洞彈藥',7,'每 7 秒主攻擊附帶微型重力彈，命中建立半徑 110 吸引區。','主武器開火','場域 1.8 秒，有限牽引',[7,110,1.8],all,t=>h(t,'gravityTrap','gravityBomb')||job(t.job).family==='anomaly'),
define('shadow','影子複製',7,'每 9 秒開火生成短暫幻影，模仿後續主武器。','主武器開火','持續 2.5 秒、45% 威力、最多 1 個',[9,2.5,.45],all,t=>h(t,'split','multishot')),
define('unstable','不穩定核心',7,'每 10 秒前 3 秒直接傷害 +40%，移速 −25%。','週期狀態','強化與副作用同時存在',[10,3,.4,.25],all,t=>job(t.job).family==='energy')
,
define('splitMag','分裂彈匣',0,'主投射物首次命中分裂兩枚，各 30% 傷害。','主彈首次命中','衍生彈不分裂；間隔 0.35 秒',[2,.30,.35],projectile,t=>projectile(t)&&owns(t,'fanFire','magnetic')),
define('fanFire','扇形火網',0,'每 3 波主攻擊額外兩枚側彈，各 45% 威力。','主投射物開火','衍生彈不觸發其他主彈變異',[3,.45,.23],projectile,t=>projectile(t)&&owns(t,'splitMag','magnetic','doubleCore')),
define('returnBullet','回旋彈頭',0,'每 3 波主彈增加 1 穿透，飛行 55% 原射程後轉向返回。','實體主投射物','總壽命 1.7 倍；返程可再命中一次，牆壁仍阻擋',[3,.55,1.7],projectile,t=>projectile(t)&&owns(t,'penetrationFocus','phaseM')),
define('magnetic','磁導彈頭',0,'主彈在 420 距離內追蹤可見敵方，每秒最多轉向 1.35 弧度。','實體主投射物','不得穿牆鎖定；返程優先',[420,1.35],projectile,t=>projectile(t)&&owns(t,'splitMag','fanFire')),
define('delayBomb','延時炸彈',1,'主攻擊命中敵方每 3 秒附加 0.7 秒後爆炸，半徑 85、60% 武器傷害。','直接主攻擊命中敵方','最多 3 個延時場；不重複附加',[3,.7,85,.6],all,explosion),
define('gravityBlast','重力爆破',1,'每 2.5 秒一次主爆炸先產生 0.55 秒牽引，然後引爆原爆炸。','主爆炸／黑洞彈','限 3 場；延後引爆不再次牽引',[2.5,.55,100],t=>primaryExplosion(t)||mutated(t,'blackAmmo')),
define('chainExplosion','連環引爆',1,'主爆炸擊殺敵坦克後 0.15 秒追加半徑 95、75% 武器傷害的爆炸。','主爆炸擊殺','2 秒冷卻，次爆不連鎖',[2,.15,95,.75],primaryExplosion),
define('mineLayer','雷區部署',1,'移動時每 5 秒部署一枚地雷，敵人靠近 40 觸發半徑 76 的爆炸。','移動速度 > 35','最多 3 枚、12 秒壽命、65% 武器傷害',[5,3,12,40,76,.65],all,t=>owns(t,'cruise','gravityBlast','fragmentStorm')),
define('shieldPiercer','破盾彈',2,'直接主攻擊對護盾消耗提高 65%。','主武器命中護盾','不額外提高對生命的傷害',[1.65],all,t=>job(t.job).family==='sniper'||owns(t,'lethalRhythm')),
define('rangeCalibrate','遠距校準',2,'距離超過原武器射程的 35% 後逐步增加傷害，最遠 +30%。','主攻擊實際命中距離','最大 30%，不作用於衍生傷害',[.35,.30],all,t=>job(t.job).family==='sniper'||rank(t.progress,'velocity')>=3),
define('lethalRhythm','致命節奏',2,'4 次有效敵方主攻擊命中後，下一波主攻擊必定暴擊 150%。','敵坦克或召喚物扣血','滿額不再累積；消耗一波攻擊',[4,1.5],all,t=>owns(t,'fanFire','overdrive','deathMark')),
define('penetrationFocus','穿透聚焦',2,'主彈穿透後每次提高後續傷害 20%，最多 2 次。','具有穿透能力的主彈','最高 +40%；不增加穿透次數',[.20,2],pierce),
define('emergencyShield','應急護盾',3,'單次敵方傷害扣除至少 15% 最大生命時生成 30 點臨時護盾。','存活且受到重創','10 秒冷卻、持續 5 秒、不與臨時盾相加',[.15,30,5,10],all,t=>owns(t,'shieldBurst','parasite','glass')),
define('deflectM','偏轉力場',3,'每 5 秒擋下一枚命中的非反射主投射物，反向發射 40% 威力。','敵方主投射物即將命中','反射彈不可再次偏轉',[5,.4],all,t=>owns(t,'quantumM','emergencyShield')),
define('energyRepair','能源修復',3,'拾取能源恢復 1～4% 最大生命（依 XP），每 1.5 秒一次。','拾取實體能源且生命未滿','單次最多 4%，不增加 XP',[1.5,.01,.04],all,t=>rank(t.progress,'recovery')>0||owns(t,'glass')),
define('kineticArmor','動能裝甲',3,'速度達基礎移速 75% 時減傷 18%。','高速移動','停止或減速立即失效',[.75,.18],all,t=>dash(t)||rank(t.progress,'mobility')>=3),
define('dashWaveM','衝鋒震波',4,'衝刺結束時發出半徑 105、傷害 24 的震波。','實際衝刺結束','每次衝刺一次，不引爆衍生效果',[105,24],dash),
define('escapeEngine','脫離引擎',4,'遭敵方扣血後移速 +20%，持續 2 秒。','敵方有效傷害','6 秒冷卻，不與其他變異移速加成累乘',[.20,2,6],all,t=>owns(t,'kineticArmor','glass')),
define('kineticPierce','動能穿刺',4,'速度達 75% 時發射的主投射物增加 1 穿透。','高速移動開火','僅主彈，光束不適用',[.75,1],projectile,t=>projectile(t)&&(dash(t)||rank(t.progress,'mobility')>=3||owns(t,'penetrationFocus'))),
define('cruise','巡航推進',4,'移動且停火 3 秒逐步提高移速至 +25%。','速度超過 50% 基礎移速','停下或開火後 1 秒消退',[3,.25],all,t=>owns(t,'kineticArmor','torrent','factory')),
define('guardDroneM','防禦無人機',5,'自動部署一架護航無人機，每 3 秒攔截一枚 75 範圍內敵方彈。','自動部署、彈道接近','最多 1 架，35 秒壽命，8 秒重建間隔',[3,75,8],all,summon),
define('repairDroneM','修復無人機',5,'自動部署一架修復機，每 4 秒回復附近受傷友方召喚物 12% 或主人 5% 生命。','250 範圍內受傷友方','最多 1 架，35 秒壽命，8 秒重建間隔',[4,250,.12,.05,8],all,summon),
define('focusFireM','集中火力',5,'主攻擊實際命中敵方後，召喚物優先攻擊該敵 4 秒。','可見敵方受有效命中','仍遵守召喚物射程、視線及主人距離',[4],attackingSummon),
define('arcFormation','雷霆陣型',5,'每 1.5 秒最多 5 架友方召喚物間生成電弧，每目標 9 傷害。','至少兩架召喚物，距離 ≤ 190','每次每目標僅命中一次，主人 450 範圍內',[1.5,9,190,450,5],twoSummons),
define('flameM','火焰彈頭',6,'主攻擊附加燃燒：4 秒、每層每秒 2 傷害，最多 3 層。','敵坦克受主攻擊有效傷害','同次攻擊同元素只上一次；永燃之火可延長',[4,2,3],all,t=>owns(t,'eternalFire','chaos')),
define('frostM','冰霜彈頭',6,'主攻擊附加冰霜：4 秒每層減速 8%，最多 4 層。','敵坦克受主攻擊有效傷害','共用冰霜上限，不重複上層',[4,.08,4],all,t=>owns(t,'frostPulse')),
define('chargeM','電荷彈頭',6,'主攻擊附加電荷，4 秒內 3 層放電 8 傷害。','敵坦克受主攻擊有效傷害','共用電荷層數，不重複放電',[4,3,8],all,t=>owns(t,'thunderEngine')),
define('corrosionM','腐蝕彈頭',6,'主攻擊附加腐蝕：4 秒每層易傷 5%，最多 3 層。','敵坦克受主攻擊有效傷害','共用腐蝕上限，不重複堆疊',[4,.05,3],all,t=>owns(t,'chaos','flameM')),
define('phaseM','相位彈頭',7,'主投射物可穿越一處障礙。','剩餘射程能完整穿過障礙','每枚主彈最多一處，仍受地圖邊界限制',[1],projectile,t=>projectile(t)&&owns(t,'magnetic','returnBullet')),
define('absorbM','能量吸收',7,'每 6 秒吸收一枚來襲主彈，減少主動能力剩餘冷卻 0.8 秒。','敵方非反射主彈命中','有冷卻；不能重置已消耗能力',[6,.8],all,t=>job(t.job).ability!=='none'||owns(t,'rewind','quantumM')),
define('timeField','時間干擾',7,'每 8 秒生成半徑 130、持續 3 秒的局部投射物減速區，敵彈速度 −40%。','自動生成','最多 1 區；離開恢復速度，不改全局時間',[8,130,3,.6],all,t=>owns(t,'blackAmmo','deflectM')),
define('quantumM','量子回擊',7,'吸收或偏轉敵彈時額外發射一枚反擊彈，威力為來襲彈的 60%，最多 24。','成功吸收或偏轉','3 秒冷卻，反擊彈不再反射',[3,.6,24],deflection)
];
export const MUTATION_MAP=new Map(MUTATIONS.map(m=>[m.id,m]));
export const MV=(id:string)=>MUTATION_MAP.get(id)!.values;
export type Offer={level:number,ids:string[]};
export type MutationState={owned:Set<string>,claimed:Set<number>,offer:Offer|null,rng:()=>number,seen:Record<string,number>,counts:Record<string,number>,next:Record<string,number>,heat:number,heatUntil:number,rest:number,revenge:boolean,markId:number,markHits:number,markUntil:number,tempShield:number,tempUntil:number,desperateUsed:boolean,fort:number,huntUntil:number,boostReady:number,production:number,charge:number,shotElement?:number,shotPower:number,beamPower:number,beamElement?:number,history:{x:number,y:number,time:number}[],chargeAim:number,steady:number,shadowUntil:number,shadowX:number,shadowY:number,lastBody:number,turnUntil:number,rhythm:number;shotCritical:boolean;beamCritical:boolean;cruise:number;wasDash:boolean;escapeUntil:number;echoBeams:{x:number,y:number,a:number,life:number,tick:number,damage:number,follow:boolean}[]};
export function mutationState(seed:number):MutationState{return {owned:new Set(),claimed:new Set(),offer:null,rng:randomSeed(seed),seen:{},counts:{},next:{},heat:0,heatUntil:0,rest:0,revenge:false,markId:0,markHits:0,markUntil:0,tempShield:0,tempUntil:0,desperateUsed:false,fort:0,huntUntil:0,boostReady:0,production:0,charge:0,shotPower:1,beamPower:1,history:[],chargeAim:0,steady:0,shadowUntil:0,shadowX:0,shadowY:0,lastBody:0,turnUntil:0,rhythm:0,shotCritical:false,beamCritical:false,cruise:0,wasDash:false,escapeUntil:0,echoBeams:[]};}
export function mutationStats(t:Tank,stats:Stats){if(mutated(t,'glass'))stats.maxHp*=MV('glass')[1];return stats;}
export function nextMilestone(t:Tank){const m=MUTATION_LEVELS.find(l=>l<=t.progress.level&&!t.mutation.claimed.has(l));const e=evolutionChoices(t.job,t.progress.level).length?(job(t.job).stage===0?8:22):Infinity;if(m!==undefined&&m<e)return {kind:'mutation' as const,level:m};if(e!==Infinity)return {kind:'evolve' as const,level:e};return m!==undefined?{kind:'mutation' as const,level:m}:undefined;}
export function offerMutation(t:Tank):Offer|null{const n=t.mutation;if(n.offer)return n.offer;const step=nextMilestone(t);if(step?.kind!=='mutation'||!t.alive)return null;
 const eligible=MUTATIONS.filter(m=>!n.owned.has(m.id)&&m.compatible(t)),ids:string[]=[];
 const pick=(list:Mutation[])=>{const pool=list.filter(m=>!ids.includes(m.id));if(pool.length)ids.push(pool[Math.floor(n.rng()*pool.length)].id);};
 pick(eligible.filter(m=>m.synergy(t)));const family=MUTATION_MAP.get(ids[0])?.family;pick(eligible.filter(m=>m.family!==family&&!m.synergy(t)));pick(eligible);while(ids.length<3&&eligible.some(m=>!ids.includes(m.id)))pick(eligible);
 if(ids.length!==3)throw new Error('Mutation candidate pool exhausted');for(const id of ids)n.seen[id]=(n.seen[id]??0)+1;return n.offer={level:step.level,ids};}
export function mutationWeight(t:Tank,id:string){const m=MUTATION_MAP.get(id)!;const personality=t.brain.personality;return 1+Number(m.synergy(t))*3+Number((personality==='survivor'&&m.family==='防禦')||(personality==='predator'&&m.family==='精準')||(personality==='berserker'&&m.family==='爆炸')||(personality==='tactician'&&m.family==='異能'))*2;}
export const chaosElement=(time:number)=>Math.floor(time/MV('chaos')[0])%4;
export const unstableActive=(t:Tank,time:number)=>mutated(t,'unstable')&&time%MV('unstable')[0]<MV('unstable')[1];
export const rewindReady=(t:Tank,time:number)=>mutated(t,'rewind')&&(t.mutation.next.rewind??0)<=time&&t.mutation.history.some(p=>time-p.time>=MV('rewind')[0]-.2);
