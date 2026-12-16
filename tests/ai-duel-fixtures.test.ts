import fs from 'node:fs';
// This fixture is also copied unchanged to the published M07 worktree by CI.
// Equal legal initial builds, mutations, seed and scripted opponent; no new match mode.
import {it,expect} from 'vitest';
import {World} from '../src/core/world';
import {CONFIG,dist2} from '../src/core/config';
import {gain,xpNeeded} from '../src/core/progression';
import {SKILLS,M06_BUILDS,canBuy,spent} from '../src/core/skills';
import {MUTATIONS} from '../src/core/mutations';
import {createBrain} from '../src/core/ai';
import {job} from '../src/core/jobs';
const definitions=[
 {name:'sniper-spacing',a:'rail',b:'crusher',build:'assassin',distance:330},
 {name:'charge-entry',a:'crusher',b:'rail',build:'nuclear',distance:290},
 {name:'gravity-zone',a:'gravity',b:'storm',build:'blackhole',distance:230},
 {name:'shield-window',a:'storm',b:'fortress',build:'infinite',distance:280},
 {name:'summon-pressure',a:'swarm',b:'gravity',build:'swarm',distance:310}
];
it('M08/M07 matched five real tactical fixtures',()=>{
 const results=[];
 for(const spec of definitions){
  const w=new World(7291,1,0,CONFIG.size,false,'standard',true,'legacy'),t=w.tanks[1],p=w.player;
  t.x=1800;t.y=1950;p.x=1800+spec.distance;p.y=1950;
  w.selectLabJob(t,spec.a);w.selectLabJob(p,spec.b);t.brain=createBrain(t,'expert','tactician');
  for(const unit of [t,p]){
   unit.progress.level=1;gain(unit.progress,Array.from({length:21},(_,i)=>xpNeeded(i+1)).reduce((a,b)=>a+b,0));
   const build=M06_BUILDS.find(b=>b.id===spec.build)!;
   const ids=unit===t?build.skills:['armor','energyShield','composite','repair','light','thrusters','impact','turning','dashSkill','kinetic','pull','warp','absorbEnergy','gravityTrap','teleport'];
   for(const id of ids)w.purchase(unit,id);
   // Fill remaining earned points with defensive/movement nodes, not a second damage build.
   for(const s of SKILLS.filter(s=>['defense','mobility','anomaly'].includes(s.family)))if(unit.progress.points&&canBuy(unit.progress,s.id))w.purchase(unit,s.id);
   for(const id of ['parasite','bastion','rewind','desperate','hunterMode','secondBoost']){const m=MUTATIONS.find(m=>m.id===id)!;if(unit.mutation.owned.size===4)break;if(m.compatible(unit))w.grantLabMutation(unit,id);}
   expect(unit.progress.earned).toBe(unit.progress.points+spent(unit.progress));expect(unit.mutation.owned.size).toBe(4);
  }
  t.hp=t.stats.maxHp;p.hp=p.stats.maxHp;t.think=0;w.reindex();
  let sum=0,min=Infinity,max=0,samples=0,close=0,shieldFire=0,fieldExposure=0,dashTicks=0,sideways=0,fireTicks=0,acceptedControl=0;
  for(let tick=0;tick<600&&t.alive&&p.alive;tick++){
   const a=Math.atan2(t.y-p.y,t.x-p.x),d=Math.sqrt(dist2(t,p));p.command={mx:spec.name==='sniper-spacing'?Math.cos(a)*.6:0,my:spec.name==='sniper-spacing'?Math.sin(a)*.6:0,aim:a,fire:tick>65&&tick%120<45,ability:job(p.job).ability!=='none'&&tick>60&&tick%180===0};
   // Opponent genuinely activates a learned control field in matched fixture.
   if(spec.name==='gravity-zone'&&tick%180===0)p.command.skillAbility='gravityTrap';
   w.step();
   if(tick%6===0){const dist=Math.sqrt(dist2(t,p));samples++;sum+=dist;min=Math.min(min,dist);max=Math.max(max,dist);close+=Number(dist<130);fireTicks+=Number(t.command.fire);
    shieldFire+=Number(p.native.shield>0&&t.command.fire);fieldExposure+=Number(w.combat.fields.some(f=>f.owner===p.id&&f.life>0&&dist2(t,f)<f.r**2));
    sideways+=Number(Math.abs(t.command.mx*Math.sin(a)-t.command.my*Math.cos(a))>.45);dashTicks+=Number(t.native.dash>0||t.advanced.dash>0);
    acceptedControl+=Number(w.combat.fields.some(f=>f.owner===t.id&&['gravity','trap','blackhole','bombGravity'].includes(f.type)&&dist2(p,f)<f.r**2));
   }
  }
  expect(samples).toBeGreaterThan(0);expect(w.bullets.count).toBeLessThanOrEqual(CONFIG.bulletCap);
  results.push({name:spec.name,ticks:samples,survival:w.time,meanDistance:Math.round(sum/samples),minDistance:Math.round(min),maxDistance:Math.round(max),close,shieldFire,fieldExposure,dashTicks,sideways,fireTicks,acceptedControl,actualDamage:Math.round([...t.career.values()].reduce((n,c)=>n+c.damage,0)),hp:t.hp/t.stats.maxHp,opponentHp:p.hp/p.stats.maxHp,actions:t.brain.actions});
 }
 fs.mkdirSync('reports',{recursive:true});fs.writeFileSync('reports/matched-tactics.json',JSON.stringify(results,null,2));console.log('M08_TACTICS',JSON.stringify(results));expect(results).toHaveLength(5);
});

it('matched 50 high-level autonomous combat CPU load, with legal fusion and mutation, distributed spawns',()=>{
 const w=new World(7291,49,440,CONFIG.size,true,'standard',true,'legacy');
 for(let i=0;i<w.tanks.length;i++){const t=w.tanks[i],b=M06_BUILDS[i%M06_BUILDS.length];w.selectLabJob(t,b.job);t.progress.level=1;gain(t.progress,1e9);
  for(const id of b.skills)w.purchase(t,id);for(const s of SKILLS.filter(s=>['defense','mobility','precision'].includes(s.family)))if(t.progress.points&&canBuy(t.progress,s.id))w.purchase(t,s.id);
  for(let j=0;j<MUTATIONS.length&&t.mutation.owned.size<8;j++){const m=MUTATIONS[(i+j)%MUTATIONS.length];if(m.compatible(t))w.grantLabMutation(t,m.id);}
  expect(t.progress.earned).toBe(t.progress.points+spent(t.progress));expect(t.mutation.owned.size).toBe(8);
 }
 w.reindex();const started=performance.now();for(let tick=0;tick<3600&&!w.result;tick++)w.step();
 const record={wallMs:performance.now()-started,simSeconds:w.time,aiMs:w.aiMs,simMs:w.simMs,alive:w.aliveCount,decisions:w.aiDecisions,peakBullets:w.peakBullets,peakSummons:w.combat.peakSummons,peakFields:w.combat.peakFields,peakEffects:w.combat.peakEffects,kills:w.totalKills};fs.mkdirSync('reports',{recursive:true});fs.writeFileSync('reports/high-level-cpu.json',JSON.stringify(record,null,2));console.log('M08_HIGH_LEVEL',JSON.stringify(record));
 expect(w.time).toBeGreaterThan(0);expect(w.tanks).toHaveLength(50);expect(w.peakBullets).toBeLessThanOrEqual(CONFIG.bulletCap);
},60000);
