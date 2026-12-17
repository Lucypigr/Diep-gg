import {ATTRIBUTES,canInvest,rank,type AttributeId} from './attributes';
// M08: deterministic, bounded build planning. Only the agent's own loadout and
// decaying observations are inputs; the shared purchase/evolution APIs remain authoritative.
import {clamp,randomSeed} from './config';
import {FAMILIES,SKILLS,SKILL_MAP,spent,canBuy,type Skill,type Family} from './skills';
import {job,evolutionChoices,type Job} from './jobs';
import {MUTATION_MAP,mutationWeight} from './mutations';
import type {Tank} from './world';
import type {Difficulty,Personality} from './ai';
type BaseFamily=typeof FAMILIES[number];
export type Style='barrage'|'blast'|'sniper'|'defense'|'charge'|'ambush'|'summon'|'control'|'element'|'mobile'|'adaptive';
type Strategy={id:string,name:string,style:Style,primary:BaseFamily,secondary:BaseFamily,skills:readonly string[],fusions:readonly string[],jobs:readonly string[],mutations:readonly string[]};
const S=(id:string,name:string,style:Style,primary:BaseFamily,secondary:BaseFamily,skills:string[],fusions:string[],jobs:string[],mutations:string[]):Strategy=>({id,name,style,primary,secondary,skills,fusions,jobs,mutations});
export const STRATEGIES=[
 S('infinite','無限彈幕','barrage','ballistic','anomaly',['reload','multishot','split','boomerang','phaseBullet'],['spacetime'],['assault','storm','tactical'],['doubleCore','spiral','overdrive','shadow','splitMag','fanFire','returnBullet','magnetic']),
 S('shatter','裂片轟炸','blast','explosive','ballistic',['explosive','shrapnel','blastRadius','cluster','split'],['doomBarrage'],['artillery','inferno','missile'],['fragmentStorm','miniNuke','epicenter','delayBomb','gravityBlast','chainExplosion','mineLayer']),
 S('sniper','致命狙擊','sniper','precision','anomaly',['velocity','longRange','weakMark','chargePierce','phaseBullet'],['spaceSniper'],['sniper','rail','ghost'],['perfectCharge','storedBurst','deathMark','rangeCalibrate','penetrationFocus','shieldPiercer','lethalRhythm']),
 S('counter','反擊要塞','defense','defense','anomaly',['armor','energyShield','deflect','quantum','absorbEnergy','repair'],['voidReflect'],['guardian','fortress','reactive'],['shieldBurst','bastion','revenge','parasite','emergencyShield','deflectM','absorbM','quantumM']),
 S('nuclear','核爆衝鋒','charge','mobility','explosive',['impact','dashSkill','dashWave','explosive','light'],['kineticNuke'],['striker','crusher','cheetah'],['secondBoost','torrent','drift','dashWaveM','kineticArmor','kineticPierce']),
 S('assassin','幽靈刺客','ambush','precision','mobility',['firstShot','weakMark','dashSkill','light','hunt'],['ghostHunt'],['sniper','ghost','striker'],['glass','storedBurst','hunterMode','rewind','lethalRhythm','escapeEngine','rangeCalibrate']),
 S('swarm','雷霆蜂群','summon','mechanical','elemental',['scout','multiDeploy','chainLightning','chargeElement','mechFire'],['thunderSwarm'],['commander','swarm','thunder'],['swarmSplit','factory','satellite','thunderEngine','arcFormation','focusFireM','chargeM']),
 S('fort','機械堡壘','defense','mechanical','defense',['scout','guardDrone','mechRepair','energyShield','mechHull'],['aegisLegion'],['commander','legion','guardian','fortress'],['satellite','elite','parasite','guardDroneM','repairDroneM','energyRepair']),
 S('suicide','自爆軍團','blast','mechanical','explosive',['scout','selfDestruct','explosive','shrapnel','multiDeploy'],['suicideLegion'],['commander','swarm','legion','artillery'],['martyr','fragmentStorm','swarmSplit','guardDroneM','delayBomb','chainExplosion']),
 S('burn','烈焰侵蝕','element','elemental','explosive',['flame','corrosion','heatSpread','acid','residue','explosive'],['plasmaBlast'],['energy','inferno','thunder','artillery'],['eternalFire','chaos','deathMark','flameM','corrosionM']),
 S('ice','冰封控制','control','elemental','anomaly',['frost','gravityTrap','singularity','iceBreak'],['frozenField'],['anomaly','gravity','energy'],['frostPulse','blackAmmo','chaos','frostM','timeField','gravityBlast']),
 S('elements','元素風暴','element','elemental','ballistic',['flame','frost','chargeElement','overload','fourPhase','multishot'],['elementRain'],['energy','thunder','fusion','assault'],['chaos','thunderEngine','doubleCore','flameM','frostM','chargeM','corrosionM']),
 S('blackhole','黑洞轟炸','control','anomaly','explosive',['gravityTrap','singularity','explosive','blastRadius','residue','cluster'],['gravityBomb'],['anomaly','gravity','artillery'],['blackAmmo','miniNuke','frostPulse','gravityBlast','delayBomb','timeField']),
 S('phase','相位游擊','mobile','anomaly','precision',['phaseBullet','teleport','rift','chargePierce','firstShot'],['spaceSniper','spacetime'],['anomaly','phase','ghost'],['rewind','shadow','drift','phaseM','magnetic','absorbM']),
 S('speed','超音速獵手','mobile','mobility','precision',['light','thrusters','turning','dashSkill','supersonic','kinetic','hunt'],['ghostHunt','armoredBeast'],['striker','cheetah','crusher'],['drift','hunterMode','secondBoost','torrent','cruise','kineticPierce','escapeEngine','kineticArmor']),
 S('adaptive','全能適應者','adaptive','defense','ballistic',['reload','caliber','repair','light','scout','explosive'],[],[],[])
] as const;
export const STRATEGY_MAP=new Map(STRATEGIES.map(s=>[s.id,s]));
const PERSONAL:Record<Personality,string[]>={predator:['sniper','assassin','nuclear','speed'],farmer:['fort','adaptive','infinite','burn'],opportunist:['assassin','shatter','suicide','phase'],tactician:['blackhole','ice','sniper','elements'],berserker:['nuclear','shatter','infinite','suicide'],survivor:['counter','fort','phase','adaptive'],territorial:['fort','swarm','blackhole','ice'],builder:['elements','swarm','phase','adaptive']};
export const PLAN_PROFILES:Record<Difficulty,{depth:number,alternatives:number,memory:number,observe:number,control:number}>={novice:{depth:1,alternatives:0,memory:3,observe:.35,control:.25},normal:{depth:6,alternatives:1,memory:5,observe:.55,control:.48},skilled:{depth:18,alternatives:2,memory:8,observe:.8,control:.72},expert:{depth:24,alternatives:3,memory:10,observe:1,control:.9},legend:{depth:39,alternatives:4,memory:12,observe:1,control:1}};
export type BuildState={strategy:string,initial:string,weights:Record<string,number>,goal:string|null,goals:string[],path:string[],remaining:number,signature:string,replans:number,reasons:Record<string,number>,evaluations:number,ms:number,lastPlan:number,lastAdapt:number,revision:number,switches:number,fusions:string[],offered:number,chosen:number,synergistic:number,choices:string[],offers:string[][],feedback:{damage:number,hurt:number,nearHurt:number,shielded:number,control:number,summonLoss:number,shots:number,hits:number,combatShots:number,combatHits:number,last:number,exposure:number},combos:Record<string,number>,legalUses:number,rejectedUses:number,lastAbility:string,lastAbilityAt:number,lastComboAt:number,illegalPurchases:number};
export function buildState():BuildState{return {strategy:'',initial:'',weights:{},goal:null,goals:[],path:[],remaining:0,signature:'',replans:0,reasons:{},evaluations:0,ms:0,lastPlan:-100,lastAdapt:-100,revision:0,switches:0,fusions:[],offered:0,chosen:0,synergistic:0,choices:[],offers:[],feedback:{damage:0,hurt:0,nearHurt:0,shielded:0,control:0,summonLoss:0,shots:0,hits:0,combatShots:0,combatHits:0,last:0,exposure:0},combos:{},legalUses:0,rejectedUses:0,lastAbility:'',lastAbilityAt:-100,lastComboAt:-100,illegalPurchases:0};}
export function initBuild(t:Tank,seed=7291){const b=t.brain.build;if(b.strategy)return b;const rng=randomSeed((seed^Math.imul(t.id,0x85ebca6b))>>>0),pref=PERSONAL[t.brain.personality];let total=0;for(const s of STRATEGIES){const weight=.65+rng()*.7+(pref.includes(s.id)?1.9:0);b.weights[s.id]=weight;total+=weight;}let roll=rng()*total;const s=STRATEGIES.find(v=>(roll-=b.weights[v.id])<0)??STRATEGIES[15];b.strategy=b.initial=s.id;return b;}
export const strategyOf=(t:Tank)=>STRATEGY_MAP.get(initBuild(t).strategy)??STRATEGIES[15];
const familySkills=Object.fromEntries(FAMILIES.map(f=>[f,SKILLS.filter(s=>s.family===f)])) as Record<BaseFamily,Skill[]>;
const fusionSkills=SKILLS.filter(s=>s.fusion);
const nativeFamily:Record<string,BaseFamily>={assault:'ballistic',artillery:'explosive',sniper:'precision',guardian:'defense',striker:'mobility',commander:'mechanical',energy:'elemental',anomaly:'anomaly'};
const beam=(j:Job)=>j.weapon==='beam'||j.weapon==='pulse';
const summonSkills=new Set(['mechFire','mechHull','production','guardDrone','mechRepair','command','selfDestruct','orbit','multiDeploy','mechSupremacy']);
const deps:Record<string,string[]>={heatSpread:['flame'],iceBreak:['frost'],chainLightning:['chargeElement'],acid:['corrosion'],overload:['flame','frost','chargeElement'],dashWave:['dashSkill'],decoy:['dashSkill'],evade:['dashSkill'],rift:['teleport'],quantum:['absorbEnergy']};
type PlanInventory={owned:Set<string>,counts:Record<string,number[]>,cost:number};
function inventory(owned:Set<string>):PlanInventory{const q:PlanInventory={owned:new Set(),counts:{},cost:0};for(const id of owned){const s=SKILL_MAP.get(id);if(s)add(q,s);}return q;}
function add(q:PlanInventory,s:Skill){if(q.owned.has(s.id))return;q.owned.add(s.id);q.cost+=s.cost;const a=q.counts[s.family]??=[0,0,0,0];a[0]+=s.cost;a[s.tier]++;}
const points=(q:PlanInventory,f:Family)=>q.counts[f]?.[0]??0;
const unlocked=(q:PlanInventory,s:Skill)=>!q.owned.has(s.id)&&(s.fusion?s.fusion.every(id=>q.owned.has(id)&&points(q,SKILL_MAP.get(id)!.family)>=6):s.tier===1||(q.counts[s.family]?.[s.tier-1]??0)>=2);
function prerequisites(s:Skill,j:Job,q:PlanInventory,t:Tank):string[]{
 if(summonSkills.has(s.id)&&!j.deploy&&!t.mutation.owned.has('satellite')&&!t.mutation.owned.has('factory'))return ['scout'];
 if(s.compat==='explosion'&&!['shell','inferno','missile'].includes(j.weapon)&&!q.owned.has('mines'))return ['explosive'];
 if(['dashWave','decoy','evade'].includes(s.id)&&j.ability==='dash')return [];
 if(s.id==='rift'&&j.ability==='phase')return [];
 return deps[s.id]??[];
}
function usable(s:Skill,j:Job){return !(beam(j)&&(s.compat==='projectile'||['spacetime','spaceSniper','doomBarrage'].includes(s.id)));}
function rankSkill(t:Tank,s:Skill,q:PlanInventory,st:Strategy,j=job(t.job)){
 const b=t.brain.build;b.evaluations++;if(!usable(s,j))return -30;
 let n=(s.family===st.primary?3:s.family===st.secondary?2:0)+(nativeFamily[j.family]===s.family?1.2:0)+(st.skills.includes(s.id)?4:0)+Math.min(points(q,s.family),6)*.10+s.tier*.22;
 if(s.fusion)n=st.fusions.includes(s.id)?12:4;
 if(summonSkills.has(s.id)&&!q.owned.has('scout')&&!j.deploy&&!t.mutation.owned.has('satellite')&&!t.mutation.owned.has('factory'))n-=2.6;
 if(prerequisites(s,j,q,t).some(id=>!q.owned.has(id)))n-=2;
 if(s.id==='armor'||s.id==='repair'||s.id==='energyShield')n+=Math.min(2.8,b.feedback.hurt/35)+Number(t.mutation.owned.has('glass'))*1.8;
 if(s.id==='light'||s.id==='dashSkill'||s.id==='tenacity')n+=Math.min(2,b.feedback.nearHurt/28+b.feedback.exposure*.12);
 if(s.id==='mechHull'||s.id==='mechRepair')n+=Math.min(2,b.feedback.summonLoss*.4);
 if(s.id==='armorScan'||s.id==='shieldBreak')n+=Math.min(2,b.feedback.shielded/20);
 if(s.id==='scout'&&[...t.mutation.owned].some(id=>['elite','martyr','swarmSplit'].includes(id)))n+=3;
 if(s.family==='explosive'&&[...t.mutation.owned].some(id=>['fragmentStorm','epicenter','miniNuke'].includes(id)))n+=1.2;
 if(s.family==='elemental'&&[...t.mutation.owned].some(id=>['chaos','thunderEngine','eternalFire'].includes(id)))n+=1.4;
 return n+(Math.imul(t.id,s.index+19)>>>0)%17*.012;
}
// Construct a legal path by unlocking prerequisites in the two relevant families.
// Each loop buys one node, cost is monotonic, and the maximum search is 39 purchases.
export function fusionPath(t:Tank,goal:string,limit=39):string[]|null{
 const f=SKILL_MAP.get(goal),j=job(t.job),st=strategyOf(t);if(!f?.fusion||t.progress.skills.has(goal)||!usable(f,j))return null;
 const q=inventory(t.progress.skills),start=q.cost,out:string[]=[];
 const needed=new Set<string>(f.fusion);for(const id of f.fusion){const s=SKILL_MAP.get(id)!;for(const d of prerequisites(s,j,q,t))needed.add(d);}
 // For element overload there are three real elemental sources, and summon/dash fusions require their enabling nodes.
 for(let i=0;i<limit;i++){
  if(unlocked(q,f)&&[...needed].every(id=>q.owned.has(id))){if(q.cost+f.cost<=39&&q.cost+f.cost-start<=limit)return [...out,f.id];return null;}
  const families=new Set([...f.fusion.map(id=>SKILL_MAP.get(id)!.family),...[...needed].filter(id=>!q.owned.has(id)).map(id=>SKILL_MAP.get(id)!.family)]);
  let best:Skill|undefined,value=-Infinity;
  for(const family of families){if(family==='fusion')continue;for(const s of familySkills[family]){if(!unlocked(q,s)||!usable(s,j)||q.cost+s.cost+f.cost>39)continue;
   const req=[...needed].filter(id=>!q.owned.has(id)&&SKILL_MAP.get(id)!.family===family);
   if(points(q,family)>=6&&!req.length)continue;
   const v=rankSkill(t,s,q,st,j)+(needed.has(s.id)?50:0)+(req.some(id=>SKILL_MAP.get(id)!.tier>s.tier)?6:0)-(s.cost-1)*2;
   if(v>value){best=s;value=v;}
  }}
  if(!best)return null;add(q,best);out.push(best.id);if(q.cost-start+f.cost>limit)return null;
 }
 return null;
}
function potential(t:Tank,s:Strategy){const b=t.brain.build,j=job(t.job);let v=b.weights[s.id]??1;v+=s.id===b.strategy?1.4:0;v+=s.jobs.includes(j.id)?1.9:s.jobs.includes(j.family)?1.2:0;for(const id of t.progress.skills)if(s.skills.includes(id)||s.fusions.includes(id))v+=.45;for(const id of t.mutation.owned)if(s.mutations.includes(id))v+=2.1;v+=s.style==='defense'?Math.min(2.4,b.feedback.hurt/38):s.style==='mobile'?Math.min(1.8,b.feedback.nearHurt/28):0;
 const f=b.feedback;v+=s.style==='control'?Math.min(1.4,f.control/5):s.style==='summon'?Math.min(1.2,f.damage/80)-Math.min(1.4,f.summonLoss*.25):0;
 if(s.style==='sniper'&&f.exposure>3)v-=.8;
 return v;}
export function adaptBuild(t:Tank,time:number,reason:string,force=false){
 const b=initBuild(t);if(!force&&time-b.lastAdapt<12)return false;ownFeedback(t,time,'damage',0);b.lastAdapt=time;const p=PLAN_PROFILES[t.brain.difficulty];if(p.depth<6)return false;
 const current=strategyOf(t);let best=current,score=potential(t,current);for(const s of STRATEGIES){const v=potential(t,s);if(v>score+1.1){best=s;score=v;}}
 if(best!==current){b.strategy=best.id;b.switches++;b.revision++;b.signature='';b.reasons['adapt:'+reason]=(b.reasons['adapt:'+reason]??0)+1;return true;}return false;
}
function signature(t:Tank){return t.job+'|'+t.progress.level+'|'+t.progress.skills.size+'|'+t.mutation.owned.size+'|'+t.brain.build.revision;}
export function replan(t:Tank,time:number,reason='growth'){
 const b=initBuild(t);if(t.progress.growth==='attributes')return b;const sig=signature(t);if(b.signature===sig)return b;
 const start=performance.now(),st=strategyOf(t),p=PLAN_PROFILES[t.brain.difficulty],q=inventory(t.progress.skills);b.replans++;b.reasons[reason]=(b.reasons[reason]??0)+1;b.lastPlan=time;b.signature=sig;b.path=[];b.goal=null;b.remaining=0;
 const targets=[...st.fusions,...fusionSkills.filter(s=>s.fusion!.some(id=>SKILL_MAP.get(id)!.family===st.primary)&&s.fusion!.some(id=>SKILL_MAP.get(id)!.family===st.secondary)).map(s=>s.id)];
 if(st.style==='adaptive')for(const s of fusionSkills){if(s.fusion!.some(id=>q.owned.has(id)))targets.push(s.id);}
 if(p.depth>=18){const choices=[...new Set(targets)].filter(id=>!q.owned.has(id)).slice(0,p.alternatives);
  for(const id of choices){const route=fusionPath(t,id,Math.min(39-q.cost,p.depth));if(route){b.goal=id;b.path=route;b.remaining=route.reduce((n,id)=>n+SKILL_MAP.get(id)!.cost,0);if(!b.goals.includes(id))b.goals.push(id);break;}}
 }
 if(!b.path.length){const depth=p.depth===1?1:Math.min(3,p.depth,39-q.cost);for(let i=0;i<depth;i++){let best:Skill|undefined,score=-Infinity;for(const s of SKILLS){if(!unlocked(q,s)||q.cost+s.cost>39)continue;const v=rankSkill(t,s,q,st)+(s.fusion?2:0);if(v>score){best=s;score=v;}}if(!best)break;add(q,best);b.path.push(best.id);}b.remaining=b.path.reduce((n,id)=>n+SKILL_MAP.get(id)!.cost,0);}
 b.ms+=performance.now()-start;return b;
}
export function plannedSkill(t:Tank,time=t.brain.decisionAt){
 if(t.progress.growth!=='legacy'||!t.progress.points)return;const b=replan(t,time,'growth'),id=b.path[0];if(!id)return;
 if(canBuy(t.progress,id))return id;
 // Reserve only for a legal two-point node when another point can still be earned.
 if(t.progress.points===1&&t.progress.level<40&&spent(t.progress)<38&&SKILL_MAP.get(id)?.cost===2)return;
 const q=inventory(t.progress.skills),st=strategyOf(t);let best:Skill|undefined,score=-Infinity;for(const s of SKILLS){if(s.cost>t.progress.points||q.cost+s.cost>39||!unlocked(q,s))continue;const v=rankSkill(t,s,q,st);if(v>score){best=s;score=v;}}return best?.id;
}
// Eight candidates only, evaluated on spending opportunities (never search the retired tree).
const ATTR_PREF:Record<Style,readonly AttributeId[]>={
 barrage:['rate','damage','penetration'],blast:['damage','rate','velocity'],sniper:['damage','velocity','penetration'],defense:['health','recovery','damage'],charge:['mobility','impact','health'],ambush:['damage','mobility','velocity'],summon:['damage','rate','health'],control:['mobility','damage','health'],element:['rate','damage','velocity'],mobile:['mobility','rate','damage'],adaptive:['health','damage','rate','mobility']
};
export function plannedAttribute(t:Tank,time:number):AttributeId|undefined{
 if(t.progress.growth!=='attributes'||!t.progress.points)return;
 const start=performance.now(),b=initBuild(t),p=t.progress,j=job(t.job),st=strategyOf(t),f=b.feedback,preferred=ATTR_PREF[st.style],native=ATTR_PREF[j.family==='striker'?'charge':j.family==='guardian'?'defense':j.family==='commander'?'summon':j.family==='sniper'?'sniper':j.family==='artillery'?'blast':j.family==='assault'?'barrage':j.family==='anomaly'?'control':'adaptive'];
 b.replans++;b.reasons.attribute=(b.reasons.attribute??0)+1;b.lastPlan=time;
 let best:AttributeId|undefined,score=-Infinity;
 for(const a of ATTRIBUTES){if(!canInvest(p,a.id))continue;b.evaluations++;const i=preferred.indexOf(a.id),k=native.indexOf(a.id);let v=2+(i<0?0:3-i*.65)+(k<0?0:1.5-k*.3)-rank(p,a.id)*.38;
  if(a.id==='health'||a.id==='recovery')v+=Math.min(2.8,f.hurt/38)+(t.mutation.owned.has('glass')?1.6:0);
  if(a.id==='mobility')v+=Math.min(2,f.nearHurt/30+f.exposure*.10)+(t.mutation.owned.has('torrent')?1:0);
  if(a.id==='impact')v+=j.ram?2:0;
  if(a.id==='velocity')v+=Math.min(1.7,f.exposure*.25)+(j.charge?.55:0);
  if(a.id==='damage'||a.id==='rate')v+=j.deploy||t.mutation.owned.has('satellite')||t.mutation.owned.has('factory')?.8:0;
  if(a.id==='damage'&&t.mutation.owned.has('storedBurst'))v+=.7;
  if(a.id==='rate'&&t.mutation.owned.has('overdrive'))v-=.5;
  v+=(Math.imul(t.id,97+ATTRIBUTES.indexOf(a)*19)>>>0)%31*.035;
  if(v>score){score=v;best=a.id;}
 }
 b.ms+=performance.now()-start;return best;
}
export function plannedJob(t:Tank,level:number,time:number,rng:()=>number){
 const choices=evolutionChoices(t.job,level);if(!choices.length)return;adaptBuild(t,time,'evolution',true);const st=strategyOf(t),b=t.brain.build,q=inventory(t.progress.skills);
 const scores=choices.map(j=>{let score=2+(st.jobs.includes(j.id)?4:0)+(st.jobs.includes(j.family)?2:0)+(nativeFamily[j.family]===st.primary?2:0);for(const id of q.owned){const s=SKILL_MAP.get(id)!;if(!usable(s,j))score-=1.4;else if(nativeFamily[j.family]===s.family)score+=.35;}for(const id of t.mutation.owned){if(id==='perfectCharge')score+=j.charge>0?4:-3;if(id==='glass')score+=j.family==='sniper'?2:j.family==='striker'?-1:0;if(['swarmSplit','elite','martyr'].includes(id)&&j.deploy)score+=2.5;if(id==='secondBoost'&&j.ability==='dash')score+=2;if(id==='spiral'&&beam(j))score-=3;}if(t.progress.growth==='attributes'){score+=j.ram?rank(t.progress,'impact')*.4:0;score+=j.family==='guardian'?rank(t.progress,'health')*.22+rank(t.progress,'recovery')*.18:0;score+=j.family==='sniper'?rank(t.progress,'velocity')*.18+rank(t.progress,'penetration')*.15:0;score+=j.deploy?rank(t.progress,'rate')*.15+rank(t.progress,'damage')*.15:0;}score+=j.family==='guardian'?Math.min(2,b.feedback.hurt/40):0;return Math.max(.15,score);});
 let roll=rng()*scores.reduce((a,c)=>a+c,0);return choices.find((j,i)=>(roll-=scores[i])<0)?.id??choices.at(-1)!.id;
}
export function plannedMutation(t:Tank,ids:readonly string[],time:number,rng:()=>number){
 const b=initBuild(t),st=strategyOf(t);b.offered+=ids.length;b.offers.push([...ids]);const scores=ids.map(id=>{const m=MUTATION_MAP.get(id)!;let s=mutationWeight(t,id)+(st.mutations.includes(id)?5:0)+(m.synergy(t)?2:0);
 if(id==='glass')s+=t.hp/t.stats.maxHp>.7&&['sniper','ambush'].includes(st.style)?2:-2.5;if(id==='bastion'&&['charge','mobile'].includes(st.style))s-=2;if(id==='elite'&&st.id==='swarm')s-=2;if(id==='unstable'&&st.style==='mobile')s-=1.5;
 return Math.max(.1,s);});let roll=rng()*scores.reduce((a,c)=>a+c,0);const id=ids.find((_,i)=>(roll-=scores[i])<0)??ids.at(-1)!;
 b.chosen++;b.choices.push(id);b.synergistic+=Number(MUTATION_MAP.get(id)!.synergy(t)||st.mutations.includes(id));return id;
}
export function ownFeedback(t:Tank,time:number,kind:'hurt'|'damage'|'summonLoss'|'shielded'|'control',amount:number,near=false){
 const f=t.brain.build.feedback,decay=Math.exp(-Math.max(0,time-f.last)/18);for(const key of ['damage','hurt','nearHurt','summonLoss','shielded','control','exposure'] as const)f[key]*=decay;f.last=time;f[kind]=Math.min(kind==='summonLoss'?12:180,f[kind]+Math.max(0,amount));if(kind==='hurt'&&near)f.nearHurt=Math.min(100,f.nearHurt+amount);
}
export function periodicAdapt(t:Tank,time:number,reason:string){
 const b=initBuild(t);if(time-b.lastAdapt<15)return;
 const f=b.feedback,shots=f.combatShots-f.shots,hits=f.combatHits-f.hits;
 if(shots>=12&&hits/shots<.10)f.exposure=Math.min(12,f.exposure+1);
 const changed=adaptBuild(t,time,reason);
 if(changed||f.hurt>22||f.summonLoss>=2||f.shielded>15||f.exposure>2){b.revision++;b.signature='';b.reasons['review:'+reason]=(b.reasons['review:'+reason]??0)+1;}
 f.shots=f.combatShots;f.hits=f.combatHits;
}
export function abilityResult(t:Tank,id:string,ok:boolean,time:number){
 const b=t.brain.build;if(!ok){b.rejectedUses++;return;}b.legalUses++;
 const prev=b.lastAbility;if(time-b.lastAbilityAt<4&&prev!==id){let combo='';if(['gravityTrap','singularity','native:gravity'].includes(prev)&&['command','suicideLegion','native:deploy'].includes(id))combo='controlFollowup';if(['dashSkill','native:dash'].includes(prev)&&['teleport','rewind','native:phase'].includes(id))combo='strikeExit';if(['native:deploy','turret'].includes(prev)&&id==='command')combo='summonFocus';if(combo){b.combos[combo]=(b.combos[combo]??0)+1;}}
 b.lastAbility=id;b.lastAbilityAt=time;
}
export function recordAttackCombo(t:Tank,time:number){
 const b=t.brain.build;if(['fight','chase','dodge','cover','retreat'].includes(t.action))b.feedback.combatShots++;if(time-b.lastComboAt<1||time-b.lastAbilityAt>2.5)return;
 const type=['gravityTrap','singularity','native:gravity'].includes(b.lastAbility)?'controlFire':['dashSkill','native:dash'].includes(b.lastAbility)?'dashFire':['teleport','rewind','native:phase'].includes(b.lastAbility)?'phaseFire':b.lastAbility==='command'?'focusFire':'';
 if(type){b.combos[type]=(b.combos[type]??0)+1;b.lastComboAt=time;}
}
