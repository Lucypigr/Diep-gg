import {attributeSpent} from './attributes';
// M06 data: one registry, immutable IDs, no class purchase restrictions.
import type {Progress,Stats} from './progression';
export const FAMILIES=['ballistic','explosive','precision','defense','mobility','mechanical','elemental','anomaly'] as const;
export type Family=typeof FAMILIES[number]|'fusion';
export const FAMILY_NAMES:Record<Family,string>={ballistic:'彈道精通',explosive:'爆破工程',precision:'致命精準',defense:'裝甲防禦',mobility:'機動與突進',mechanical:'機械軍團',elemental:'元素能源',anomaly:'異能科技',fusion:'融合天賦'};
export type Compatibility='all'|'primary'|'projectile'|'explosion'|'ability'|'shield';
export type Skill={id:string;name:string;desc:string;family:Family;index:number;tier:1|2|3;cost:number;requires:number;compat:Compatibility;icon:string;value:readonly number[];apply?:(s:Stats)=>void;fusion?:readonly [string,string]};
const define=(family:Family,index:number,id:string,name:string,desc:string,compat:Compatibility,icon:string,value:number[],apply?:Skill['apply']):Skill=>({id,name,desc,family,index,tier:(Math.floor((index-1)/4)+1) as 1|2|3,cost:index===12?2:1,requires:index>4?2:0,compat,icon,value,apply});
const B=(...v:Parameters<typeof define> extends [Family,...infer R]?R:never)=>define('ballistic',...v);
const E=(...v:Parameters<typeof B>)=>define('explosive',...v);
const P=(...v:Parameters<typeof B>)=>define('precision',...v);
const D=(...v:Parameters<typeof B>)=>define('defense',...v);
const M=(...v:Parameters<typeof B>)=>define('mobility',...v);
const R=(...v:Parameters<typeof B>)=>define('mechanical',...v);
const N=(...v:Parameters<typeof B>)=>define('elemental',...v);
const A=(...v:Parameters<typeof B>)=>define('anomaly',...v);
const F=(index:number,id:string,name:string,desc:string,icon:string,value:number[],a:string,b:string):Skill=>({id,name,desc,family:'fusion',index,tier:3,cost:2,requires:0,compat:'all',icon,value,fusion:[a,b]});
export const SKILLS:Skill[]=[
 B(1,'reload','快速裝填','射擊間隔 −22%','primary','⟲',[.78],s=>s.interval*=.78),
 B(2,'velocity','高速彈頭','彈速 +30%；能量束等效縮短蓄力','primary','➤',[1.3],s=>s.bulletSpeed*=1.3),
 B(3,'caliber','強化口徑','傷害 +35%，彈體 +40%','primary','◉',[1.35,1.4],s=>{s.damage*=1.35;s.bulletRadius*=1.4}),
 B(4,'pierce','貫穿彈','多穿透 1 個目標；適用直射光束','primary','⤚',[1],s=>s.pierce++),
 B(5,'multishot','多重射擊','每次主射擊追加兩枚 35% 傷害側彈；光束等效側彈','primary','⋔',[.35,.23]),
 B(6,'ricochet','反彈彈頭','主彈撞障礙反彈一次，傷害保留 75%','projectile','↱',[1,.75]),
 B(7,'split','分裂彈','首次命中分裂兩枚 25% 傷害小彈','projectile','⋎',[2,.25]),
 B(8,'trajectory','精密彈道','主武器散射與瞄準偏差降低 50%','primary','◎',[.5]),
 B(9,'saturation','飽和射擊','連射 3 秒最多縮短 25% 裝填；停火衰減','primary','≋',[3,.25]),
 B(10,'boomerang','回旋彈幕','每三次主射擊的主彈半程回返，壽命上限為原始1.7倍','projectile','↶',[3,.5]),
 B(11,'barrage','彈幕領域','射擊時每 5 秒發射 8 枚 30% 傷害環彈','primary','✺',[5,8,.30]),
 B(12,'giant','巨型彈頭','裝填 +35%，傷害 +45%，彈體 +65%，額外穿透2','primary','⬢',[1.35,1.45,1.65,2],s=>{s.interval*=1.35;s.damage*=1.45;s.bulletRadius*=1.65;s.pierce+=2}),
 E(1,'explosive','高爆彈藥','爆炸傷害 +25%；普通主彈／光束提供小型爆炸','primary','✹',[1.25,48,.30]),
 E(2,'blastRadius','擴散衝擊','爆炸半徑 +30%','explosion','⊕',[1.30]),
 E(3,'shrapnel','破片彈頭','主爆炸產生3枚 18% 傷害破片','explosion','✦',[3,.18]),
 E(4,'concussion','震盪彈','爆炸命中減速 22%，持續 1.6 秒','explosion','≈',[.22,1.6]),
 E(5,'delayed','延遲引爆','主爆炸 0.7 秒後再次爆炸，傷害45%','explosion','◷',[.7,.45]),
 E(6,'homing','追蹤彈頭','主彈在 420 距離內有限轉向，每秒1.35弧度','projectile','⌖',[420,1.35]),
 E(7,'mines','地雷部署','移動時每 5 秒部署地雷，最多3枚，12秒壽命','all','◇',[5,3,12,40,76,.65]),
 E(8,'residue','燃燒殘留','主爆炸留下 2.4 秒燃燒區，每0.2秒12%傷害','explosion','♨',[2.4,.12]),
 E(9,'cluster','集束炸彈','主爆炸追加3枚 25% 傷害的小型爆炸彈；不再次集束','explosion','⁙',[3,.25]),
 E(10,'chainBlast','連環引爆','爆炸擊殺坦克引爆一次 70 半徑／60% 傷害；不連鎖','explosion','☄',[70,.60]),
 E(11,'bombMark','轟炸標記','5 秒內同一目標3次主命中，額外空爆','primary','⊙',[3,5,68,.70]),
 E(12,'destruction','毀滅核心','爆炸傷害 +55%，半徑 +22%，裝填 +22%','explosion','✷',[1.55,1.22,1.22],undefined),
 P(1,'critical','精準打擊','主命中暴擊率 +18%','primary','⌖',[.18]),
 P(2,'critDamage','致命彈藥','主命中暴擊倍率由1.5提高至2.0；提供基礎5%暴擊','primary','✧',[.5,.05]),
 P(3,'longRange','遠距測距','距離超過射程60%時傷害 +22%','primary','⇢',[.6,.22]),
 P(4,'armorScan','裝甲分析','主命中了結算時忽略50%傷害減免，不穿過護盾','primary','▤',[.50]),
 P(5,'focus','專注射擊','持續瞄準同目標1.2秒縮小散射及提高命中暴擊率','primary','⊙',[1.2,.12,.45]),
 P(6,'weakMark','弱點標記','同一攻擊者主命中標記3秒，後續傷害+15%','primary','✛',[3,.15]),
 P(7,'firstShot','首發優勢','停火2秒後首發傷害+30%','primary','⚡',[2,.30]),
 P(8,'hunt','獵殺本能','目標生命低於35%時傷害+22%','primary','▼',[.35,.22]),
 P(9,'critRefund','精準回報','主暴擊使能力冷卻減少0.7秒，至少0.3秒；1.5秒觸發間隔','ability','⏱',[.7,.3,1.5]),
 P(10,'chargePierce','蓄能狙擊','停火2.5秒後主彈／光束多穿透2目標','primary','➳',[2.5,2]),
 P(11,'shieldBreak','破盾專家','主命中對盾傷害 +50%，不額外增加穿盾生命傷害','shield','◈',[1.5]),
 P(12,'execution','終結者','低於30%生命傷害+45%，高於70%傷害−15%','primary','✖',[.3,.45,.7,.15]),
 D(1,'armor','強化裝甲','最大生命 +30','all','▣',[30],s=>s.maxHp+=30),
 D(2,'composite','複合材質','直接傷害減少15%','all','⬡',[.15]),
 D(3,'repair','自動修復','脫戰5秒後每秒恢復最大生命2%','all','✚',[5,.02]),
 D(4,'energyShield','能量護盾','增加28點護盾；受擊4秒後充能','all','⛨',[28]),
 D(5,'counter','受擊反制','累積40點實際生命傷害，60半徑反擊；5秒冷卻','all','↯',[40,60,22,5]),
 D(6,'block','主動格擋','每7秒抵銷一次正面直接攻擊（朝向±50°）','all','⌂',[7,50*Math.PI/180]),
 D(7,'nanites','修復奈米機','擊殺對手坦克恢復最大生命12%','all','✜',[.12]),
 D(8,'tenacity','堅韌外殼','減速及引力牽引強度降低50%','all','▰',[.5]),
 D(9,'deflect','偏轉力場','每3秒有限偏轉一次來襲主彈，反射不能再次反射','all','⤴',[3,.45]),
 D(10,'lastStand','免死協議','每局一次抵抗致命傷害，保留15%生命','all','✙',[.15]),
 D(11,'conversion','裝甲轉化','100以上額外生命的40%轉換為等量護盾','all','⇄',[.4],s=>s.maxHp-=Math.floor(Math.max(0,s.maxHp-100)*.4)),
 D(12,'reactiveFort','反應要塞','受傷後3秒主火力+20%；常駐移速−15%','all','▧',[3,.20,.85],s=>s.speed*=.85),
 M(1,'light','輕量化機身','移動速度 +20%','all','»',[1.2],s=>s.speed*=1.2),
 M(2,'thrusters','高效推進器','加速度 +28%','all','⇈',[1.28],s=>s.accel*=1.28),
 M(3,'turning','急速轉向','轉向／橫移加速度 +40%','all','⤸',[1.4]),
 M(4,'impact','強化撞擊','接近速度≥230 時撞擊 14 點起；同目標0.8秒冷卻','all','◆',[230,14,.8]),
 M(5,'dashSkill','緊急推進','主動衝刺0.24秒，速度2.35倍，冷卻6秒','all','➠',[.24,2.35,6]),
 M(6,'decoy','殘影干擾','衝刺生成1.6秒誘餌，耐久12','all','♧',[1.6,12]),
 M(7,'kinetic','動能轉換','依速度增加主武器傷害，最高18%','primary','↯',[.18]),
 M(8,'reverse','反向噴射','面向附近可見敵人且反向移動時移速+18%','all','⇤',[1.18,360]),
 M(9,'dashWave','衝鋒震波','衝刺結束時85半徑震波，18傷害','all','◉',[85,18]),
 M(10,'killSpeed','擊殺加速','擊殺坦克後4秒移速+25%','all','⇶',[4,1.25]),
 M(11,'evade','戰術閃避','實際威脅彈道被移動避開時，衝刺冷卻−1秒；3秒間隔','all','⤺',[1,3]),
 M(12,'supersonic','超音速核心','高速傷害+20%，靜止−18%；移速+8%','all','⏩',[.20,.18,1.08],s=>s.speed*=1.08),
 R(1,'scout','偵察無人機','自動部署1架攻擊無人機，12秒重建','all','◈',[12,1]),
 R(2,'mechFire','火力機械','召喚物傷害+30%','all','✛',[1.3]),
 R(3,'mechHull','機體強化','召喚物最大耐久+40%','all','⬡',[1.4]),
 R(4,'production','生產效率','召喚重建及原生部署冷卻−25%','all','⟳',[.75]),
 R(5,'guardDrone','防禦無人機','每架無人機每2.8秒攔截一枚敵彈','all','⛨',[2.8,65]),
 R(6,'mechRepair','維修機械','每3秒修復最近受損友方機械或自身4%生命','all','✚',[3,.04]),
 R(7,'turret','自動砲塔','主動部署1座固定砲塔，冷卻10秒','all','▣',[10]),
 R(8,'command','集中指令','主動指向合法目標，無人機集中攻擊5秒','all','⌖',[5,5,500]),
 R(9,'selfDestruct','自爆協議','召喚物受敵方摧毀時爆炸，65半徑16傷害','all','✹',[65,16]),
 R(10,'orbit','環繞陣型','未集中指令時環繞主人，仍可攻擊','all','⦿',[82]),
 R(11,'multiDeploy','多重部署','額外2個召喚槽（砲塔額外1座）','all','⁙',[2]),
 R(12,'mechSupremacy','機械霸權','召喚傷害+35%、耐久+25%；主武器傷害−18%','all','♜',[1.35,1.25,.82],s=>s.damage*=.82),
 N(1,'flame','火焰彈頭','主命中燃燒4秒，每層每秒2傷害，最多3層','primary','♨',[4,2,3]),
 N(2,'frost','冰霜彈頭','4秒內每層減速8%，最多4層','primary','❄',[4,.08,4]),
 N(3,'chargeElement','電荷彈頭','4秒電荷；3層放電8傷害','primary','ϟ',[4,3,8]),
 N(4,'corrosion','腐蝕彈頭','4秒腐蝕，每層易傷5%，最多3層','primary','☣',[4,.05,3]),
 N(5,'heatSpread','熱能擴散','燃燒每2秒擴散至最多2個110範圍敵人','primary','✺',[2,2,110]),
 N(6,'iceBreak','冰裂反應','≥3冰層且單次傷害≥12觸發碎冰12傷害','primary','◇',[3,12,12]),
 N(7,'chainLightning','連鎖閃電','電荷3層傳導最多3人，140距離、傷害遞減','primary','↯',[3,140,.65]),
 N(8,'acid','酸液殘留','腐蝕達3層留下2.5秒、65半徑酸區','primary','◌',[3,2.5,65,3]),
 N(9,'overload','元素過載','同源≥3元素觸發16傷害反應，2秒間隔','primary','✵',[3,16,2]),
 N(10,'energyRecycle','能量回收','元素反應使能力冷卻−0.6秒，2秒間隔','all','⟳',[.6,2]),
 N(11,'resonance','元素共鳴','同源最高累積元素強度+25%','primary','◈',[1.25]),
 N(12,'fourPhase','四相核心','每次主射擊循環一種額外元素，元素強度+15%','primary','✥',[1.15]),
 A(1,'pull','引力牽引','主命中拖動敵人18距離，0.5秒間隔','primary','⇠',[18,.5]),
 A(2,'warp','空間扭曲','每2秒偏轉一枚110距離內來襲彈道','all','↪',[2,110,.7]),
 A(3,'absorbEnergy','能量吸收','每3秒吸收一枚命中主彈並儲存最多24能量','all','⊙',[3,24]),
 A(4,'phaseBullet','相位彈頭','主彈最多穿越1個障礙；保留壽命及目標碰撞','projectile','⤚',[1]),
 A(5,'gravityTrap','重力陷阱','主動建立2.4秒、115半徑引力減速區；8秒冷卻','all','◎',[8,115,2.4]),
 A(6,'teleport','短程傳送','主動傳送最多170距離至安全落點，8秒冷卻','all','⤳',[8,170]),
 A(7,'timeWarp','時間干擾','每0.25秒降低130內敵彈速度，最低原速65%','all','◷',[.25,130,.65]),
 A(8,'duplicate','能量複製','每2.5秒主射擊追加一枚40%威力彈','primary','⋔',[2.5,.4]),
 A(9,'singularity','黑洞奇點','主動建立3秒、155半徑強引力場，12秒冷卻','all','◉',[12,155,3]),
 A(10,'quantum','量子回擊','吸收或偏轉後發射消耗儲能的反擊彈，最多18傷害','all','↶',[18,2]),
 A(11,'rift','空間裂縫','傳送起點留下2.5秒、70半徑傷害區','all','╳',[2.5,70,4]),
 A(12,'voidCore','虛空核心','每4秒主彈強化25%傷害及一次額外相位；光束等效傷害','primary','⬢',[4,1.25]),
 F(1,'doomBarrage','毀滅彈幕','分裂子彈命中產生38半徑小爆炸','✹',[38,.65],'split','shrapnel'),
 F(2,'elementRain','元素彈雨','兩枚多重側彈附加輪替不同元素','❖',[1],'multishot','overload'),
 F(3,'satellite','衛星火力','無人機使用縮小版雙側彈，狙擊可穿透、爆破有小型爆炸','⋔',[.35],'multishot','scout'),
 F(4,'spacetime','時空折射','穿出障礙後額外分裂2枚低威力彈一次','⤳',[2,.25],'split','phaseBullet'),
 F(5,'gravityBomb','重力炸彈','主爆炸附加0.65秒引力場，再引爆融合彈；2.5秒間隔','◎',[.65,2.5,85,.60],'explosive','gravityTrap'),
 F(6,'kineticNuke','動能核爆','衝刺高速撞擊觸發145半徑爆炸，每次衝刺一次','☄',[145,30],'explosive','dashWave'),
 F(7,'plasmaBlast','等離子爆轟','主爆炸留下2秒、80半徑多元素反應區；3秒間隔','♨',[2,80,3],'residue','overload'),
 F(8,'suicideLegion','自爆軍團','主動引爆最近無人機，90半徑爆炸；5秒冷卻','✸',[5,90,24],'explosive','selfDestruct'),
 F(9,'spaceSniper','空間狙擊','蓄能主彈穿出障礙後傷害+40%','➳',[1.4],'chargePierce','phaseBullet'),
 F(10,'thunderExecute','雷霆處決','暴擊已標記敵人追加10點電擊，1.5秒間隔','ϟ',[10,1.5],'weakMark','chainLightning'),
 F(11,'ghostHunt','幽靈獵殺','衝刺後2秒內第一發主攻擊傷害+35%','➠',[2,1.35],'firstShot','dashSkill'),
 F(12,'voidReflect','虛空反射','偏轉／吸收時將能量轉為反擊彈，2秒間隔','↯',[2,.75],'deflect','quantum'),
 F(13,'armoredBeast','裝甲巨獸','高速撞擊消耗最多8護盾，造成等量額外傷害','⬡',[8,1],'energyShield','impact'),
 F(14,'aegisLegion','神盾軍團','召喚受傷時由主人護盾吸收最多50%傷害','⛨',[.5],'energyShield','guardDrone'),
 F(15,'thunderSwarm','雷霆蜂群','兩架無人機間每1.2秒產生8傷害電弧','ϟ',[1.2,8,240],'multiDeploy','chainLightning'),
 F(16,'frozenField','冰封領域','引力場每0.8秒為敵人施加冰霜，最多4層','❄',[.8],'frost','gravityTrap')
];
export const SKILL_MAP=new Map(SKILLS.map(s=>[s.id,s]));
export const LEGACY_SKILLS=['reload','velocity','caliber','pierce','armor','light'].map(id=>SKILL_MAP.get(id)!);
export const V=(id:string)=>SKILL_MAP.get(id)!.value;
export const has=(p:Progress,id:string)=>p.skills.has(id);
export function spent(p:Progress){if(p.growth==='attributes')return attributeSpent(p);let n=0;for(const id of p.skills)n+=SKILL_MAP.get(id)?.cost??0;return n;}
export function tierCount(p:Progress,f:Family,tier:number){let n=0;for(const s of SKILLS)if(s.family===f&&s.tier===tier&&p.skills.has(s.id))n++;return n;}
export function familySpent(p:Progress,f:Family){let n=0;for(const id of p.skills){const s=SKILL_MAP.get(id);if(s?.family===f)n+=s.cost;}return n;}
export function requirementsMet(p:Progress,s:Skill){return s.fusion?s.fusion.every(id=>p.skills.has(id)&&familySpent(p,SKILL_MAP.get(id)!.family)>=6):s.tier===1||tierCount(p,s.family,s.tier-1)>=s.requires;}
export function canBuy(p:Progress,id:string){const s=SKILL_MAP.get(id);return p.growth==='legacy'&&!!s&&!p.skills.has(id)&&p.points>=s.cost&&spent(p)+s.cost<=39&&requirementsMet(p,s);}
export function compatibility(s:Skill,weapon:string,ability:string,p?:Progress){if(s.fusion){if(['spacetime','spaceSniper','doomBarrage'].includes(s.id)&&['beam','pulse'].includes(weapon))return '需要主投射物；光束不觸發相位／分裂';return '符合指定前置機制時觸發；衍生攻擊不再次融合';}if(['mechFire','mechHull','production','guardDrone','orbit','multiDeploy','mechSupremacy','command','selfDestruct'].includes(s.id))return '適用原生或技能召喚物；需偵察無人機／部署能力';if(s.id==='dashWave'||s.id==='decoy'||s.id==='evade')return '需緊急推進或原生衝刺';if(s.id==='rift')return '需短程傳送或原生相位傳送';if(s.id==='quantum')return '需能量吸收、偏轉力場或原生反射';if(s.id==='energyRecycle')return '元素反應縮短已取得的原生／技能主動能力冷卻';if(s.id==='heatSpread')return '需要火焰彈頭或四相核心的燃燒';if(s.id==='iceBreak')return '需要冰霜彈頭或四相核心的冰霜層';if(s.id==='chainLightning')return '需要電荷彈頭或四相核心的電荷';if(s.id==='acid')return '需要腐蝕彈頭或四相核心的腐蝕';if(s.id==='overload')return '需要同源至少三種元素';const beam=weapon==='beam'||weapon==='pulse';const native=['shell','inferno','missile'].includes(weapon);if(s.compat==='projectile'&&beam)return '不適用於光束；換用投射物職業後生效';if(s.compat==='explosion'&&!native&&!p?.skills.has('explosive')&&!p?.skills.has('mines'))return '需要高爆彈藥或原生爆炸（地雷也受爆炸加成）';if(s.compat==='ability'&&ability==='none')return '需主動原生能力；目前僅保留至進化';if(s.compat==='shield')return '僅對有護盾的敵人生效';if(s.id==='velocity'&&beam)return '光束等效縮短蓄力時間';if(s.id==='trajectory'&&weapon!=='spread')return p?.skills.has('multishot')?'縮小側彈散射；不改變原本無散射的主彈':'適用散射武器、側彈及AI瞄準偏差；無散射的單發主砲不變';return s.compat==='primary'?'主武器（不含衍生彈／無人機／撞擊／持續傷害）':'目前相容';}
export const BUILDS=[
 {id:'barrage',name:'彈幕流',job:'storm',skills:['reload','velocity','caliber','pierce','multishot','ricochet','split','trajectory','saturation','boomerang','barrage','giant']},
 {id:'sniper',name:'穿透狙擊流',job:'rail',skills:['velocity','pierce','trajectory','caliber','multishot','critical','critDamage','longRange','armorScan','focus','firstShot','chargePierce','giant']},
 {id:'cluster',name:'集束爆破流',job:'missile',skills:['explosive','blastRadius','shrapnel','concussion','delayed','homing','mines','residue','cluster','chainBlast','bombMark','destruction']},
 {id:'hunt',name:'暴擊獵殺流',job:'ghost',skills:['critical','critDamage','longRange','armorScan','focus','weakMark','firstShot','hunt','critRefund','chargePierce','shieldBreak','execution']},
 {id:'shield',name:'護盾反擊流',job:'fortress',skills:['armor','composite','repair','energyShield','counter','block','nanites','tenacity','deflect','lastStand','conversion','reactiveFort']},
 {id:'mixed',name:'跨系混合流',job:'fusion',skills:['reload','caliber','multishot','trajectory','explosive','blastRadius','delayed','residue','critical','critDamage','focus','weakMark','armor','energyShield','counter','tenacity','lastStand']}
] as const;

// All presets are legal sequential purchases, isolated from competitive games.
export const M06_BUILDS=[
{id:'infinite',name:'無限彈幕',job:'storm',skills:['reload','velocity','caliber','pierce','multishot','split','boomerang','phaseBullet','pull','warp','absorbEnergy','gravityTrap','duplicate','spacetime']},
{id:'swarm',name:'雷霆蜂群',job:'swarm',skills:['scout','mechFire','mechHull','production','guardDrone','turret','orbit','multiDeploy','flame','frost','chargeElement','corrosion','chainLightning','heatSpread','thunderSwarm']},
{id:'counterFort',name:'反擊要塞',job:'fortress',skills:['armor','energyShield','composite','repair','counter','block','deflect','pull','warp','absorbEnergy','phaseBullet','gravityTrap','teleport','quantum','voidReflect']},
{id:'nuclear',name:'核爆衝鋒',job:'crusher',skills:['light','thrusters','turning','impact','dashSkill','kinetic','dashWave','explosive','blastRadius','shrapnel','concussion','delayed','homing','kineticNuke']},
{id:'assassin',name:'幽靈刺客',job:'ghost',skills:['critical','critDamage','longRange','armorScan','weakMark','firstShot','light','thrusters','turning','impact','dashSkill','kinetic','ghostHunt']},
{id:'blackhole',name:'黑洞轟炸',job:'gravity',skills:['pull','warp','absorbEnergy','phaseBullet','gravityTrap','teleport','singularity','explosive','blastRadius','shrapnel','concussion','delayed','residue','gravityBomb','flame','frost','chargeElement','corrosion','heatSpread','chainLightning','overload','plasmaBlast','frozenField']}
] as const;
