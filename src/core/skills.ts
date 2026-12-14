// M05 data: one registry, immutable IDs, no class purchase restrictions.
import type {Progress,Stats} from './progression';
export const FAMILIES=['ballistic','explosive','precision','defense'] as const;
export type Family=typeof FAMILIES[number]|'transition';
export const FAMILY_NAMES:Record<Family,string>={ballistic:'彈道精通',explosive:'爆破工程',precision:'致命精準',defense:'裝甲防禦',transition:'過渡機動'};
export type Compatibility='all'|'primary'|'projectile'|'explosion'|'ability'|'shield';
export type Skill={id:string;name:string;desc:string;family:Family;index:number;tier:1|2|3;cost:number;requires:number;compat:Compatibility;icon:string;value:readonly number[];apply?:(s:Stats)=>void};
const define=(family:Family,index:number,id:string,name:string,desc:string,compat:Compatibility,icon:string,value:number[],apply?:Skill['apply']):Skill=>({id,name,desc,family,index,tier:(Math.floor((index-1)/4)+1) as 1|2|3,cost:index===12?2:1,requires:index>4?2:0,compat,icon,value,apply});
const B=(...v:Parameters<typeof define> extends [Family,...infer R]?R:never)=>define('ballistic',...v);
const E=(...v:Parameters<typeof B>)=>define('explosive',...v);
const P=(...v:Parameters<typeof B>)=>define('precision',...v);
const D=(...v:Parameters<typeof B>)=>define('defense',...v);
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
 define('transition',1,'light','輕量化機身','移動速度 +20%；M06整合機動系','all','»',[1.2],s=>s.speed*=1.2)
];
export const SKILL_MAP=new Map(SKILLS.map(s=>[s.id,s]));
export const LEGACY_SKILLS=['reload','velocity','caliber','pierce','armor','light'].map(id=>SKILL_MAP.get(id)!);
export const V=(id:string)=>SKILL_MAP.get(id)!.value;
export const has=(p:Progress,id:string)=>p.skills.has(id);
export function spent(p:Progress){let n=0;for(const id of p.skills)n+=SKILL_MAP.get(id)?.cost??0;return n;}
export function tierCount(p:Progress,f:Family,tier:number){let n=0;for(const s of SKILLS)if(s.family===f&&s.tier===tier&&p.skills.has(s.id))n++;return n;}
export function canBuy(p:Progress,id:string){const s=SKILL_MAP.get(id);return !!s&&!p.skills.has(id)&&p.points>=s.cost&&spent(p)+s.cost<=39&&(s.tier===1||tierCount(p,s.family,s.tier-1)>=s.requires);}
export function compatibility(s:Skill,weapon:string,ability:string,p?:Progress){const beam=weapon==='beam'||weapon==='pulse';const native=['shell','inferno','missile'].includes(weapon);if(s.compat==='projectile'&&beam)return '不適用於光束；換用投射物職業後生效';if(s.compat==='explosion'&&!native&&!p?.skills.has('explosive')&&!p?.skills.has('mines'))return '需要高爆彈藥或原生爆炸（地雷也受爆炸加成）';if(s.compat==='ability'&&ability==='none')return '需主動原生能力；目前僅保留至進化';if(s.compat==='shield')return '僅對有護盾的敵人生效';if(s.id==='velocity'&&beam)return '光束等效縮短蓄力時間';if(s.id==='trajectory'&&weapon!=='spread')return p?.skills.has('multishot')?'縮小側彈散射；不改變原本無散射的主彈':'適用散射武器、側彈及AI瞄準偏差；無散射的單發主砲不變';return s.compat==='primary'?'主武器（不含衍生彈／無人機／撞擊／持續傷害）':'目前相容';}
export const BUILDS=[
 {id:'barrage',name:'彈幕流',job:'storm',skills:['reload','velocity','caliber','pierce','multishot','ricochet','split','trajectory','saturation','boomerang','barrage','giant']},
 {id:'sniper',name:'穿透狙擊流',job:'rail',skills:['velocity','pierce','trajectory','caliber','multishot','critical','critDamage','longRange','armorScan','focus','firstShot','chargePierce','giant']},
 {id:'cluster',name:'集束爆破流',job:'missile',skills:['explosive','blastRadius','shrapnel','concussion','delayed','homing','mines','residue','cluster','chainBlast','bombMark','destruction']},
 {id:'hunt',name:'暴擊獵殺流',job:'ghost',skills:['critical','critDamage','longRange','armorScan','focus','weakMark','firstShot','hunt','critRefund','chargePierce','shieldBreak','execution']},
 {id:'shield',name:'護盾反擊流',job:'fortress',skills:['armor','composite','repair','energyShield','counter','block','nanites','tenacity','deflect','lastStand','conversion','reactiveFort']},
 {id:'mixed',name:'跨系混合流',job:'fusion',skills:['reload','caliber','multishot','trajectory','explosive','blastRadius','delayed','residue','critical','critDamage','focus','weakMark','armor','energyShield','counter','tenacity','lastStand']}
] as const;
