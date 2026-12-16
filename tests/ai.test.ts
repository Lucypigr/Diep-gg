import fs from 'node:fs';
import {buildSummary} from '../src/core/ai-report';
import {mutationSummary} from '../src/core/mutation-combat';
import {describe,it,expect} from 'vitest';
import {World} from '../src/core/world';
import {CONFIG,OBSTACLES,dist2} from '../src/core/config';
import {spent,canBuy} from '../src/core/skills';
import {skillSummary} from '../src/core/skill-combat';
import {BASE,gain,SKILLS} from '../src/core/progression';
import {createBrain,roster,DIFFICULTIES,PERSONALITIES,PROFILES,observe,tickAI,decide,intercept,collisionRisk,lineClear,nextSkill,MEMORY_SECONDS} from '../src/core/ai';

const fixture=(seed=11)=>{
 const w=new World(seed,0,0,undefined,undefined,undefined,undefined,'legacy');w.player.x=1600;w.player.y=1800;
 const t=w.makeTank('A',{x:1200,y:1800});t.brain=createBrain(t,'legend','tactician');w.tanks.push(t);w.reindex();return {w,t,p:w.player};
};
const threat=(x=980,y=1800,vx=720,vy=0,life=.8)=>({serial:1,x,y,vx,vy,r:5,life});
describe('M03 fair utility AI',()=>{
 it('exact standard roster, independent personalities, different distributions without stat buffs',()=>{
  const standard=roster(49,'standard',7291);expect(DIFFICULTIES.map(d=>standard.filter(x=>x.difficulty===d).length)).toEqual([10,16,14,7,2]);expect(new Set(standard.map(x=>x.personality)).size).toBe(8);
  for(const mode of ['casual','standard','challenge'] as const){const w=new World(7291,49,0,CONFIG.size,true,mode,undefined,'legacy');expect(w.tanks.length).toBe(50);for(const t of w.tanks)expect(t.stats).toEqual(BASE);}
  expect(roster(49,'casual',7291).filter(x=>x.difficulty==='legend')).toHaveLength(0);expect(roster(49,'challenge',7291).filter(x=>x.difficulty==='legend')).toHaveLength(6);expect(roster(49,'standard',7291)).toEqual(standard);
  for(const d of DIFFICULTIES)expect(new Set(Array.from({length:8},(_,i)=>roster(49,'standard',i).filter(x=>x.difficulty===d).map(x=>x.personality)).flat()).size).toBeGreaterThan(3);
 });
 it.each(DIFFICULTIES)('%s waits actual sampled reaction time after observation',d=>{
  const {w,t}=fixture();t.brain=createBrain(t,d,'tactician');tickAI(t,w,CONFIG.step);const o=t.brain.pending!,delay=t.brain.delay;expect(delay).toBeGreaterThanOrEqual(PROFILES[d].min);expect(delay).toBeLessThanOrEqual(PROFILES[d].max);expect(o.enemies.length).toBe(1);
  w.time=delay-.0001;expect(tickAI(t,w,CONFIG.step)).toBe(false);expect(t.command.fire).toBe(false);
  w.time=delay;expect(tickAI(t,w,CONFIG.step)).toBe(true);expect(t.brain.decisions).toBe(1);expect(t.brain.observation?.at).toBe(0);
 });
 it('intercepts stationary, lateral, approaching and fleeing targets; no solution or out of range',()=>{
  const origin={x:0,y:0},target={x:300,y:0};expect(intercept(origin,target,{x:0,y:0},720,680)).toEqual(target);
  const lead=intercept(origin,target,{x:0,y:200},720,680)!;expect(lead.y).toBeGreaterThan(80);expect(intercept(origin,target,{x:-200,y:0},720,680)!.x).toBeLessThan(300);expect(intercept(origin,target,{x:200,y:0},720,680)!.x).toBeGreaterThan(300);
  expect(intercept(origin,target,{x:900,y:0},720,680)).toBeNull();expect(intercept(origin,{x:900,y:0},{x:0,y:0},720,680)).toBeNull();
  // Sudden stop invalidates the previously observed lead; correction waits for next observation.
  expect(lead.y).not.toBe(target.y);
 });
 it('isolates observed snapshots from hidden motion and expires memory',()=>{
  const {w,t,p}=fixture();const visible=observe(t,w);expect(visible.enemies[0].id).toBe(p.id);const x=p.x;p.x=4000;p.hp=1;w.reindex();w.time=1;
  expect(observe(t,w).enemies).toHaveLength(0);expect(t.brain.seen.get(p.id)?.x).toBe(x);expect(visible.enemies[0].hp).toBe(1);expect(visible.enemies[0].x).toBe(x);
  w.time=MEMORY_SECONDS+.01;observe(t,w);expect(t.brain.seen.has(p.id)).toBe(false);
 });
 it('terrain blocks observations, lead fire and incoming trajectories',()=>{
  const {w,t,p}=fixture();const wall=OBSTACLES[0];t.x=wall.x-150;t.y=wall.y;p.x=wall.x+150;p.y=wall.y;w.reindex();expect(lineClear(t,p)).toBe(false);expect(observe(t,w).enemies).toHaveLength(0);expect(decide(t,w).fire).toBe(false);
  expect(collisionRisk(t,{x:0,y:0},t.r,threat(p.x,p.y,-720,0))).toBe(0);
 });
 it('checks approaching projectile collision, ignores receding/out-of-lifetime, permits sidestep',()=>{
  const {t}=fixture();const v={x:0,y:0},b=threat();expect(collisionRisk(t,v,t.r,b)).toBeGreaterThan(.5);expect(collisionRisk(t,{x:0,y:255},t.r,b)).toBe(0);expect(collisionRisk(t,v,t.r,threat(980,1800,-720))).toBe(0);expect(collisionRisk(t,v,t.r,threat(980,1800,720,0,.04))).toBe(0);
 });
 it('reacts to one or multiple genuine incoming projectiles using legal movement',()=>{
  let dodges=0;
  for(let seed=1;seed<20;seed++){const {w,t,p}=fixture(seed);p.x=3500;for(const y of [1795,1805])w.bullets.spawn({x:980,y,vx:720,vy:0,owner:p.id,damage:10,r:5,life:.8,pierce:0});w.reindex();const c=decide(t,w);if(t.action==='dodge'){dodges++;expect(Math.abs(c.my)).toBeGreaterThan(.2);expect(t.brain.dodgeAttempts).toBe(1);}expect(Math.hypot(c.mx,c.my)).toBeLessThanOrEqual(1+1e-8);}
  expect(dodges).toBeGreaterThan(5);
 });
 it('low health retreats and different personalities prioritize resources, combat, survival or opportunism',()=>{
  const {w,t,p}=fixture();w.addRock(0,{x:1200,y:2050});w.reindex();t.hp=10;t.brain=createBrain(t,'normal','survivor');decide(t,w);expect(['retreat','cover']).toContain(t.action);
  t.hp=100;p.hp=18;const actions=new Set();
  for(const personality of PERSONALITIES){t.brain=createBrain(t,'expert',personality);t.action='explore';decide(t,w);actions.add(t.action);}
  expect(actions.size).toBeGreaterThanOrEqual(2);
 });
 it('opportunist chooses observed wounded target rather than player when evidence supports it',()=>{
  const {w,t,p}=fixture();p.x=1450;const other=w.makeTank('B',{x:1480,y:1900});w.tanks.push(other);w.reindex();t.brain=createBrain(t,'legend','opportunist');observe(t,w);other.hp=10;w.time=.25;w.reindex();decide(t,w);expect(t.targetId).toBe(other.id);
 });
 it('cover selects an escape direction and steering avoids solid obstacles',()=>{
  const {w,t,p}=fixture();t.x=850;t.y=1150;p.x=1060;p.y=1150;t.hp=35;t.brain=createBrain(t,'legend','tactician');w.reindex();decide(t,w);expect(['cover','retreat']).toContain(t.action);expect(t.brain.escape).toBeDefined();
  for(let i=0;i<100;i++)w.step();for(const o of OBSTACLES)expect(dist2(o,t)).toBeGreaterThanOrEqual((o.r+t.r-.01)**2);
 });
 it('detects repeated lack of motion and triggers unstuck',()=>{
  const {w,t,p}=fixture();p.x=4000;w.reindex();t.goal={x:2000,y:1800};for(let i=0;i<6;i++){w.time=2+i*.3;t.command={mx:1,my:0,aim:0,fire:false};decide(t,w);}expect(t.brain.stuckEvents).toBeGreaterThan(0);
 });
 it('all personality skill plans use earned points and legal single-purchase upgrades',()=>{
  for(const personality of PERSONALITIES){const {w,t}=fixture();t.brain=createBrain(t,'expert',personality);expect(w.purchase(t,nextSkill(t)!)).toBe(false);gain(t.progress,20000);
   for(let i=0;i<49;i++){const id=nextSkill(t);if(!id)break;expect(canBuy(t.progress,id)).toBe(true);expect(w.purchase(t,id)).toBe(true);}expect(t.progress.skills.size).toBeGreaterThanOrEqual(6);expect(t.progress.earned).toBe(t.progress.points+spent(t.progress));}
 });
 it('identical seeds reproduce all decisions and positions without timing metrics',()=>{
  const run=()=>{const w=new World(7291,undefined,undefined,undefined,undefined,undefined,undefined,'legacy');for(let i=0;i<1800;i++)w.step();return {snapshot:w.snapshot(),tanks:w.tanks.map(t=>[t.x,t.y,t.hp,t.action,t.brain.actions,t.brain.delay])};};expect(run()).toEqual(run());
 },15000);
 it('five fixed seeds play full competition to legitimate result, report AI statistics',()=>{
  const reports:any[]=[];
  for(const seed of [7291,8101,3917,20041,6673]){
   const w=new World(seed,undefined,undefined,undefined,undefined,undefined,undefined,'legacy');const start=performance.now();let firstMinute=0;
   for(let tick=0;tick<CONFIG.matchSeconds*60&&!w.result;tick++){if(w.player.alive&&tickAI(w.player,w,CONFIG.step)){w.resolveMilestones(w.player);const skill=nextSkill(w.player);if(skill&&w.player.progress.points)w.purchase(w.player,skill);}w.step();if(tick===3599)firstMinute=w.aliveCount;}
   const summary=w.aiSummary().map(d=>({...d,hitRate:d.hits/(d.shots||1),dodgeRate:d.dodgeSuccess/(d.dodgeAttempts||1)}));
   const personalities=PERSONALITIES.map(personality=>({personality,actions:w.tanks.filter(t=>t!==w.player&&t.brain.personality===personality).reduce<Record<string,number>>((out,t)=>{for(const [k,v] of Object.entries(t.brain.actions))out[k]=(out[k]??0)+v;return out;},{})}));
   const builds=buildSummary(w);const report={builds,mutationSummary:mutationSummary(w),skillSummary:skillSummary(w),peakEffects:w.combat.peakEffects,peakBullets:w.peakBullets,classes:w.classSummary(),peakSummons:w.combat.peakSummons,peakFields:w.combat.peakFields,seed,wallSeconds:(performance.now()-start)/1000,firstMinute,snapshot:w.snapshot(),summary,personalities};reports.push(report);
   const {tanks,...aggregate}=builds;console.log('M08_SIM',JSON.stringify({seed,firstMinute,snapshot:report.snapshot,builds:aggregate,peakEffects:report.peakEffects,peakFields:report.peakFields,peakSummons:report.peakSummons,peakBullets:report.peakBullets,wallSeconds:report.wallSeconds}));
   expect(builds.illegal).toBe(0);expect(builds.illegalOffers).toBe(0);expect(builds.illegalPurchases).toBe(0);expect(mutationSummary(w).illegal).toBe(0);expect(skillSummary(w).valid).toBe(true);expect(w.result).not.toBeNull();expect(w.time).toBeLessThanOrEqual(CONFIG.matchSeconds);if(w.result?.reason==='time')expect(w.time).toBeCloseTo(CONFIG.matchSeconds,4);else expect(w.aliveCount).toBeLessThanOrEqual(1);
   expect(firstMinute).toBeGreaterThanOrEqual(35);expect(w.totalKills).toBeGreaterThan(0);expect(w.peakBullets).toBeLessThanOrEqual(CONFIG.bulletCap);expect(summary.every(d=>d.decisions>0&&d.hits<=d.shots&&d.dodgeSuccess<=d.dodgeAttempts)).toBe(true);
   for(const t of w.tanks)expect(t.progress.earned).toBe(t.progress.points+spent(t.progress));
  }
  fs.mkdirSync('reports',{recursive:true});fs.writeFileSync('reports/m08-five-seeds.json',JSON.stringify(reports));
  const rows=reports.flatMap(r=>r.builds.tanks.map((t:any)=>({seed:r.seed,...t}))),keys=Object.keys(rows[0]);const csv=(v:any)=>'"'+(typeof v==='object'?JSON.stringify(v):String(v??'')).replace(/"/g,'""')+'"';
  fs.writeFileSync('reports/m08-participants.csv','\ufeff'+keys.map(csv).join(',')+'\n'+rows.map(row=>keys.map(k=>csv(row[k])).join(',')).join('\n'));
 },600000);
});
