import {test,expect,type Page} from '@playwright/test';
import fs from 'node:fs';
import {diag,installProbe,benchmark} from './perf-helper';
async function start(p:Page,url=''){await p.goto(url||'./');await p.getByRole('button',{name:'進入戰場'}).click();await expect.poll(async()=>(await diag(p)).mode).toBe('playing');}
test('desktop: start, shoot crystals, collect, allocate, pause, restart and clean console',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.setViewportSize({width:1280,height:720});await start(page,'?scenario=legacy-training');
 const initial=await diag(page);
 for(const target of [{x:650,y:420},{x:730,y:320},{x:730,y:520}]){
  // Wait for inertia and camera tracking to settle, then aim at the exact rendered coordinate.
  await page.waitForTimeout(400);
  const d=await diag(page);await page.mouse.move(d.screen.x+target.x-d.player.x,d.screen.y+target.y-d.player.y);await page.mouse.down();
  await expect.poll(async()=>{const q=await diag(page);if(q.pickups.some((r:any)=>r.x===target.x&&r.y===target.y))return true;
   // Camera follows the coasting tank; keep the real mouse over the world target.
   await page.mouse.move(q.screen.x+target.x-q.player.x,q.screen.y+target.y-q.player.y);return false;
  },{timeout:15000,intervals:[100,150,200]}).toBe(true);await page.mouse.up();
  for(let j=0;j<80;j++){const q=await diag(page);if(!q.pickups.some((r:any)=>r.x===target.x&&r.y===target.y))break;
   const keys=[...(Math.abs(target.x-q.player.x)>12?[target.x>q.player.x?'KeyD':'KeyA']:[]),...(Math.abs(target.y-q.player.y)>12?[target.y>q.player.y?'KeyS':'KeyW']:[])];for(const key of keys)await page.keyboard.down(key);await page.waitForTimeout(100);for(const key of keys)await page.keyboard.up(key);}
  await expect.poll(async()=>(await diag(page)).pickups.some((r:any)=>r.x===target.x&&r.y===target.y)).toBe(false);
 }
 expect((await diag(page)).player.x).toBeGreaterThan(initial.player.x+100);
 await expect.poll(async()=>(await diag(page)).player.level,{timeout:8000}).toBeGreaterThanOrEqual(2);
 await page.screenshot({path:'test-results/desktop-game.png'});
 await page.getByRole('button',{name:'技能配點'}).click();await page.getByRole('button',{name:'快速裝填'}).click();await page.locator('#confirmSkill').click();expect((await diag(page)).player.skills).toContain('reload');await page.getByRole('button',{name:'返回戰場'}).click();
 await page.getByRole('button',{name:'暫停'}).click();const time=(await diag(page)).time;await page.waitForTimeout(400);expect((await diag(page)).time).toBe(time);await page.getByRole('button',{name:'重新開始'}).click();expect((await diag(page)).player.level).toBe(1);expect(errors).toEqual([]);
});
test('mobile simulated landscape and portrait: simultaneous touch and cancellation',async({browser})=>{
 const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});const page=await context.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await start(page,'?seed=7291');
 const a=await page.locator('#leftPad').boundingBox(),b=await page.locator('#rightPad').boundingBox();expect(a&&b).toBeTruthy();
 const cdp=await context.newCDPSession(page);const x=a!.x+a!.width*.77,y=a!.y+a!.height*.5,u=b!.x+b!.width*.77,v=b!.y+b!.height*.5;const old=await diag(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1},{x:u,y:v,id:2}]});await page.waitForTimeout(900);const d=await diag(page);expect(d.player.x).toBeGreaterThan(old.player.x+40);expect(d.peakBullets).toBeGreaterThan(0);await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await page.waitForTimeout(650);const stopped=await diag(page);await page.waitForTimeout(500);expect(Math.abs((await diag(page)).player.x-stopped.player.x)).toBeLessThan(5);
 await page.screenshot({path:'test-results/mobile-landscape.png'});await page.setViewportSize({width:390,height:844});await expect.poll(async()=>{const d=await diag(page),b=await page.locator('#game canvas').boundingBox();return {width:d.viewport.width,height:d.viewport.height,canvasWidth:Math.round(b!.width),canvasHeight:Math.round(b!.height)};},{timeout:10000}).toEqual({width:390,height:844,canvasWidth:390,canvasHeight:844});await expect.poll(async()=>{const d=await diag(page);return Math.abs(d.screen.x-195)<20&&Math.abs(d.screen.y-422)<20;}).toBe(true);await page.waitForTimeout(250);await expect(page.locator('#leftPad')).toBeVisible();await expect(page.locator('#rightPad')).toBeVisible();await page.screenshot({path:'test-results/mobile-portrait.png'});
 const quality=page.getByRole('button',{name:'畫質'});await quality.click();await quality.click();await quality.click();await expect.poll(async()=>(await diag(page)).qualityPreference).toBe('performance');
 await expect.poll(async()=>{const d=await diag(page);return [d.buffer.width,d.buffer.height];}).toEqual([273,591]);
 const css=await page.locator('#game canvas').boundingBox();expect(css?.width).toBe(390);expect(css?.height).toBe(844);await page.screenshot({path:'test-results/m021-mobile-portrait-performance.png'});
 await page.setViewportSize({width:844,height:390});await expect.poll(async()=>{const d=await diag(page);return [d.buffer.width,d.buffer.height,d.viewport.width,d.viewport.height];}).toEqual([591,273,844,390]);await page.waitForTimeout(200);await page.screenshot({path:'test-results/m021-mobile-landscape-performance.png'});expect(errors).toEqual([]);await context.close();
});
test('50 tank stress diagnostic',async({page})=>{await page.setViewportSize({width:1280,height:720});await start(page,'?stress&seed=7291');await page.getByRole('button',{name:'自動射擊：關'}).click();await page.waitForTimeout(10000);const d=await diag(page);expect(d.tanks).toBe(50);expect(d.peakBullets).toBeGreaterThan(0);fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/stress.json',JSON.stringify(d,null,2));await page.screenshot({path:'test-results/stress.png'});console.log('STRESS',JSON.stringify(d));});

test('death settlement and replay',async({page})=>{await start(page,'?scenario=duel');await expect.poll(async()=>(await diag(page)).mode,{timeout:15000}).toBe('dead');await expect(page.getByText('原型戰車已摧毀')).toBeVisible();await page.getByRole('button',{name:'重新部署'}).click();await expect.poll(async()=>(await diag(page)).mode).toBe('playing');});

test('M02 public entry, scoreboard, radar and repeated restarts',async({page})=>{
 await page.setViewportSize({width:1280,height:720});await start(page);
 const d=await diag(page);expect(d.version).toBe('0.9.2');await expect(page.locator('.brand small')).toContainText('M09.2 · v0.9.2');expect(d.tanks).toBe(50);expect(d.alive).toBe(50);
 await expect(page.locator('#alive')).toHaveText('50 / 50');await expect(page.locator('#ranking li')).toHaveCount(10);await page.locator('#rankToggle').click();await expect(page.locator('#ranking')).toBeHidden();await page.locator('#rankToggle').click();await expect(page.locator('#ranking')).toBeVisible();
 await page.screenshot({path:'test-results/m02-arena.png'});
 let previous=d.seed;expect(Number.isInteger(previous)).toBe(true);
 for(let i=0;i<3;i++){await page.getByRole('button',{name:'暫停'}).click();expect((await diag(page)).seed).toBe(previous);await page.getByRole('button',{name:'重新開始'}).click();const q=await diag(page);expect(q.seed).not.toBe(previous);previous=q.seed;expect(q.tanks).toBe(50);expect(q.player.level).toBe(1);expect(q.score).toBe(0);}
 await page.getByRole('button',{name:'暫停'}).click();await page.getByRole('button',{name:'主選單'}).click();await page.getByRole('button',{name:'進入戰場'}).click();expect((await diag(page)).seed).not.toBe(previous);
});
test('M09.1 URL seed holds on replay, Lv.5 offers replay exactly and vary with seed',async({page})=>{
 test.setTimeout(90000);
 await start(page,'?seed=0');expect((await diag(page)).seed).toBe(0);
 await page.locator('#pause').click();await page.getByRole('button',{name:'重新開始'}).click();expect((await diag(page)).seed).toBe(0);
 const offer=async(seed:number)=>{
  await page.goto('?scenario=mutation-test&seed='+seed);await page.getByRole('button',{name:'進入戰場'}).click();
  await expect(page.locator('[data-mutation]')).toHaveCount(3);const d=await diag(page);expect(d.seed).toBe(seed);expect(d.player.mutationOffer.level).toBe(5);expect(new Set(d.player.mutationOffer.ids).size).toBe(3);
  await page.setViewportSize({width:844,height:390});expect((await diag(page)).player.mutationOffer).toEqual(d.player.mutationOffer);
  return d.player.mutationOffer.ids as string[];
 };
 const first=await offer(7291),other=await offer(8101);expect(other).not.toEqual(first);expect(await offer(7291)).toEqual(first);
 console.log('BROWSER_FIRST_MUTATION',JSON.stringify({7291:first,8101:other}));
});
test('M02 continuous 60-second real browser performance',async({page})=>{
 test.setTimeout(110000);await installProbe(page,'high');await benchmark(page,'?seed=7291','m09-high-60sec',60);
});
test('M09.2 matched v0.9.1 baseline on same runner',async({page})=>{
 test.skip(!process.env.M021_BASELINE_DIR,'Locked baseline build supplied by CI');
 test.setTimeout(110000);await installProbe(page,'high');await benchmark(page,'http://127.0.0.1:4174/Diep-gg/?seed=7291','m091-baseline-60sec',60);
});
test('M02.1 standard and performance quality benchmarks, manual resolution',async({browser})=>{
 test.setTimeout(85000);
 for(const mode of ['standard','performance']){
  const context=await browser.newContext({viewport:{width:1280,height:720}}),page=await context.newPage();await installProbe(page,mode);
  const result=await benchmark(page,'http://127.0.0.1:4173/Diep-gg/?seed=7291','m021-'+mode+'-10sec',10);
  expect(result.quality).toBe(mode);const d=await diag(page),box=await page.locator('#game canvas').boundingBox();expect(box?.width).toBe(1280);expect(box?.height).toBe(720);
  expect(d.buffer.width).toBe(mode==='performance'?896:1280);expect(d.buffer.height).toBe(mode==='performance'?504:720);const intrinsic=await page.locator('#game canvas').evaluate(c=>({width:(c as HTMLCanvasElement).width,height:(c as HTMLCanvasElement).height}));expect(intrinsic).toEqual(d.buffer);
  await context.close();
 }
});
test('M02.1 dense browser scenario 100+ actual legal projectiles and sprite recycling',async({page})=>{
 await installProbe(page,'high');await page.setViewportSize({width:1280,height:720});await start(page,'?scenario=render-stress&seed=7291');
 await expect.poll(async()=>(await diag(page)).peakBullets,{timeout:18000}).toBeGreaterThanOrEqual(100);
 const before=await diag(page);expect(before.tanks).toBe(50);expect(before.visual.visibleBullets).toBeGreaterThan(0);await page.screenshot({path:'test-results/m021-dense.png'});
 await page.waitForTimeout(3000);const d=await diag(page);expect(d.visual.spriteAllocated).toBeLessThan(1300);expect(d.peakBullets).toBeGreaterThanOrEqual(100);fs.writeFileSync('test-results/m021-dense.json',JSON.stringify(d,null,2));console.log('M021_DENSE',JSON.stringify({peakBullets:d.peakBullets,alive:d.alive,fps:d.fps,p95:d.p95FrameMs,visual:d.visual}));
});
test('M02.1 preferences persist, diagnostics toggle, pause reuses sprites and restart stays bounded',async({page})=>{
 await page.setViewportSize({width:1280,height:720});await start(page);
 const quality=page.getByRole('button',{name:'畫質'});await quality.click();await expect.poll(async()=>(await diag(page)).qualityPreference).toBe('high');await quality.click();await expect.poll(async()=>(await diag(page)).qualityPreference).toBe('standard');await quality.click();await expect.poll(async()=>(await diag(page)).qualityPreference).toBe('performance');await page.reload();await page.getByRole('button',{name:'進入戰場'}).click();await expect.poll(async()=>(await diag(page)).qualityPreference).toBe('performance');
 await page.getByRole('button',{name:'效能診斷'}).click();await expect(page.locator('#perfPanel')).toBeVisible();await page.waitForTimeout(1200);await expect(page.locator('#perfPanel')).toContainText('FPS');await page.getByRole('button',{name:'效能診斷'}).click();await expect(page.locator('#perfPanel')).toBeHidden();
 await page.getByRole('button',{name:'暫停'}).click();await page.waitForTimeout(300);const freeze=await diag(page);await page.waitForTimeout(500);const later=await diag(page);expect(later.visual.redraws).toBe(freeze.visual.redraws);expect(later.time).toBe(freeze.time);
 for(let i=0;i<4;i++){if(i)await page.getByRole('button',{name:'暫停'}).click();await page.getByRole('button',{name:'重新開始'}).click();await expect.poll(async()=>(await diag(page)).time).toBeGreaterThan(0);const r=await diag(page);expect(r.visual.spriteAllocated).toBeLessThan(500);expect(r.visual.labelsAllocated).toBeLessThanOrEqual(50);expect(r.tanks).toBe(50);}
 await quality.click();await expect.poll(async()=>(await diag(page)).qualityPreference).toBe('auto');
});
test('M03 difficulty options change AI roster, not total contestants',async({page})=>{
 await page.goto('./');await expect(page.getByRole('button',{name:'標準',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'休閒',exact:true}).click();await page.getByRole('button',{name:'進入戰場'}).click();
 expect((await diag(page)).aiSummary.map((x:any)=>x.count)).toEqual([23,18,7,1,0]);expect((await diag(page)).tanks).toBe(50);
 await page.getByRole('button',{name:'暫停'}).click();await page.getByRole('button',{name:'主選單'}).click();await page.getByRole('button',{name:'挑戰',exact:true}).click();await page.getByRole('button',{name:'進入戰場'}).click();
 expect((await diag(page)).aiSummary.map((x:any)=>x.count)).toEqual([3,8,17,15,6]);expect((await diag(page)).tanks).toBe(50);
});
test('M03 live AI diagnostic combat screenshots and observed actions',async({page})=>{
 await page.setViewportSize({width:1280,height:720});await start(page,'?scenario=ai-demo&diagnostics=1&seed=7291');await expect(page.locator('#perfPanel')).toBeVisible();
 const records:any[]=[];const actions=new Set<string>();let hasAim=false,hasEscape=false;
 for(let i=0;i<20;i++){const d=await diag(page);if(d.mode!=='playing')break;
  for(const a of d.aiVisible??[]){actions.add(a.action);hasAim||=!!a.aim;hasEscape||=!!a.escape;}
  records.push({time:d.time,ai:d.aiVisible,summary:d.aiSummary});if(i===2||i===4||i===9||i===14)await page.screenshot({path:'test-results/m03-ai-demo-'+i+'.png'});
  await page.waitForTimeout(200);
 }
 fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/m03-ai-demo.json',JSON.stringify(records,null,2));console.log('M03_DEMO',JSON.stringify({actions:[...actions],hasAim,hasEscape}));
 expect(hasAim).toBe(true);expect(hasEscape).toBe(true);expect(actions.size).toBeGreaterThanOrEqual(2);
});
test('M09.2 fixed dense matched with exact v0.9.1',async({browser})=>{
 test.skip(!process.env.M021_BASELINE_DIR,'Published baseline supplied by CI');test.setTimeout(90000);
 for(const [port,label] of [[4174,'m091-fixed-dense'],[4173,'m09-fixed-dense']] as const){
  const context=await browser.newContext(),page=await context.newPage();await installProbe(page,'high');
  await benchmark(page,'http://127.0.0.1:'+port+'/Diep-gg/?scenario=render-stress&seed=7291',label,8);await context.close();
 }
});

test('M04 earned XP crosses both evolution gates with paused input and unused points',async({page})=>{
 await page.goto('?scenario=evolution-test');await page.getByRole('button',{name:'進入戰場'}).click();
 // Diagnostic starts Lv.1; one real fragment crosses both gates; M07 milestones precede evolution.
 const pick=async()=>{await expect(page.locator('[data-mutation]')).toHaveCount(3);await page.locator('[data-mutation]').first().click();await page.locator('#confirmMutation').click();};await pick();
 await expect(page.locator('[data-job]')).toHaveCount(8);const first=await diag(page);expect(first.mode).toBe('evolve');expect(first.player.points).toBe(21);
 await page.locator('[data-job=sniper]').click();await expect(page.locator('#jobDetails')).toContainText('狙擊');await page.screenshot({path:'test-results/m04-evolution-first.png'});await page.locator('#confirmJob').click();for(let i=0;i<3;i++)await pick();
 await expect(page.locator('[data-job]')).toHaveCount(2);const second=await diag(page);expect(second.player.level).toBe(22);const time=second.time;await page.waitForTimeout(400);expect((await diag(page)).time).toBe(time);
 await page.locator('[data-job=rail]').click();await page.screenshot({path:'test-results/m04-evolution-advanced.png'});await page.locator('#confirmJob').click();await expect.poll(async()=>(await diag(page)).player.job).toBe('rail');expect((await diag(page)).player.points).toBe(21);await expect(page.locator('#jobName')).toHaveText('磁軌獵手');
});
test('M04 lab all 25 genuine forms with desktop weapon and ability screenshots',async({page})=>{
 test.setTimeout(150000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.setViewportSize({width:1280,height:720});await page.goto('?scenario=job-lab');await page.getByRole('button',{name:'進入戰場'}).click();await expect(page.locator('[data-job]')).toHaveCount(25);
 const ids=await page.locator('[data-job]').evaluateAll(a=>a.map(x=>(x as HTMLElement).dataset.job!));expect(new Set(ids).size).toBe(25);
 await page.locator('.job-grid').evaluate(e=>e.scrollTop=0);await page.screenshot({path:'test-results/m04-job-gallery-1.png'});await page.locator('.job-grid').evaluate(e=>e.scrollTop=e.scrollHeight/2);await page.screenshot({path:'test-results/m04-job-gallery-2.png'});await page.locator('.job-grid').evaluate(e=>e.scrollTop=e.scrollHeight);await page.screenshot({path:'test-results/m04-job-gallery-3.png'});
 for(const id of ids){await page.locator('[data-job="'+id+'"]').click();await page.locator('#confirmJob').click();await expect.poll(async()=>(await diag(page)).player.job).toBe(id);expect((await diag(page)).tanks).toBe(3);await page.waitForTimeout(100);if(['storm','rail','inferno','fortress','crusher','swarm','fusion','gravity','phase'].includes(id)){await page.mouse.move(900,360);await page.mouse.down();if(await page.locator('#ability').isVisible())await page.keyboard.press('Space');await page.waitForTimeout(1050);await page.mouse.up();await page.screenshot({path:'test-results/m04-combat-'+id+'.png'});}else await page.screenshot({path:'test-results/m04-form-'+id+'.png'});await page.locator('#jobLab').click();}
 expect(errors).toEqual([]);
});
test('M04 both touch rotations can select full lab cards and trigger active ability',async({browser})=>{
 test.setTimeout(60000);const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const p=await context.newPage();await p.goto('?scenario=job-lab');await p.getByRole('button',{name:'進入戰場'}).tap();await expect(p.locator('[data-job]')).toHaveCount(25);await p.locator('[data-job=phase]').tap();await expect(p.locator('#confirmJob')).toBeVisible();await p.screenshot({path:'test-results/m04-mobile-evolution-portrait.png'});await p.locator('#confirmJob').tap();const old=await diag(p);await p.locator('#ability').tap();await expect.poll(async()=>(await diag(p)).player.native.cooldown).toBeGreaterThan(0);expect(Math.abs((await diag(p)).player.x-old.player.x)).toBeGreaterThan(50);await p.setViewportSize({width:844,height:390});await p.locator('#jobLab').tap();await p.locator('[data-job=swarm]').tap();await expect(p.locator('#confirmJob')).toBeVisible();await p.screenshot({path:'test-results/m04-mobile-evolution-landscape.png'});await p.locator('#confirmJob').tap();await p.locator('#ability').tap();await expect.poll(async()=>(await diag(p)).combat.peakSummons).toBeGreaterThan(0);await p.screenshot({path:'test-results/m04-mobile-swarm.png'});await context.close();
});
test('M04 50 mixed classes in a real browser with live projectiles and ability pools',async({page})=>{
 await installProbe(page,'high');await page.setViewportSize({width:1280,height:720});await start(page,'?scenario=profession-stress&seed=7291');await page.waitForTimeout(10000);const d=await diag(page);expect(d.tanks).toBe(50);expect(d.peakBullets).toBeGreaterThan(80);expect(d.combat.peakSummons).toBeGreaterThan(0);expect(d.combat.peakFields).toBeGreaterThan(0);expect(d.combat.peakSummons).toBeLessThanOrEqual(128);await page.screenshot({path:'test-results/m04-profession-stress.png'});fs.writeFileSync('test-results/m04-profession-stress.json',JSON.stringify(d,null,2));console.log('M04_PROFESSION_STRESS',JSON.stringify({fps:d.fps,p95:d.p95FrameMs,peakBullets:d.peakBullets,combat:d.combat,visual:d.visual,simulationMs:d.simulationMs,renderCpuMs:d.renderCpuMs,time:d.time}));
});

test('M05 isolated mobile tree: purchase gates, confirmation, pause and cross-family',async({browser})=>{
 for(const [width,height] of [[390,844],[844,390]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1}),page=await context.newPage();
  await page.goto('?scenario=skill-lab');await page.getByRole('button',{name:'進入戰場'}).tap();await page.locator('[data-job=prototype]').tap();await page.locator('#confirmJob').tap();
  await page.getByRole('button',{name:'技能配點'}).tap();await expect(page.locator('[data-skill=multishot]')).toHaveAttribute('data-status','locked');const before=await diag(page);
  await page.locator('[data-skill=reload]').tap();await page.locator('#confirmSkill').tap();await page.locator('[data-skill=velocity]').tap();await page.locator('#confirmSkill').tap();await expect(page.locator('[data-skill=multishot]')).toHaveAttribute('data-status','available');
  await page.locator('[data-skill=multishot]').tap();await page.locator('#confirmSkill').tap();await page.locator('[data-family=defense]').tap();await page.locator('[data-skill=armor]').tap();await page.locator('#confirmSkill').tap();
  const after=await diag(page);expect(after.player.points).toBe(35);expect(after.player.spent).toBe(4);expect(after.time).toBe(before.time);const detail=await page.locator('#skillDetails').boundingBox(),line=await page.locator('#skillDetails small').last().boundingBox(),confirm=await page.locator('#confirmSkill').boundingBox();expect(detail&&line&&confirm).toBeTruthy();expect(line!.y+line!.height).toBeLessThanOrEqual(detail!.y+detail!.height+1);expect(detail!.y+detail!.height).toBeLessThanOrEqual(confirm!.y+1);await page.screenshot({path:'test-results/m05-mobile-tree-'+width+'.png'});await page.locator('#resume').tap();await expect.poll(async()=>(await diag(page)).mode).toBe('playing');await context.close();
 }
});
test('M05 six legal builds in live isolated skill lab, captures actual firing',async({page})=>{
 test.setTimeout(100000);await page.setViewportSize({width:1280,height:720});await page.goto('?scenario=skill-lab');await page.getByRole('button',{name:'進入戰場'}).click();await page.locator('[data-job=prototype]').click();await page.locator('#confirmJob').click();
 for(const id of ['barrage','sniper','cluster','hunt','shield','mixed']){
  await page.getByRole('button',{name:'技能配點'}).click();await page.locator('[data-build='+id+']').click();await expect.poll(async()=>(await diag(page)).mode).toBe('playing');const d=await diag(page);expect(d.player.spent).toBeGreaterThan(10);expect(d.player.spent+d.player.points).toBe(39);await page.mouse.move(d.screen.x+280,d.screen.y);await page.mouse.down();await expect.poll(async()=>(await diag(page)).player.skillStats.shots,{timeout:10000}).toBeGreaterThan(0);await expect.poll(async()=>(await diag(page)).player.skillStats.damage,{timeout:10000}).toBeGreaterThan(0);await page.screenshot({path:'test-results/m05-build-'+id+'.png'});await page.mouse.up();
 }
});
test('M05 dense mixed class and skill battle performance',async({page})=>{
 test.setTimeout(60000);await installProbe(page,'high');const perf=await benchmark(page,'?scenario=skill-stress&seed=7291','m06-skill-stress',12);const d=await diag(page);expect(d.tanks).toBe(50);expect(d.combat.peakSummons).toBeGreaterThan(0);expect(d.combat.peakFields).toBeGreaterThan(0);expect(d.time).toBeGreaterThan(9);expect(d.alive).toBeGreaterThan(1);expect(perf.samples.every(s=>s.mode==='playing')).toBeTruthy();await page.screenshot({path:'test-results/m06-skill-stress.png'});
});
test('M06 mobile nine tabs, 96 + 16 nodes; fusion prerequisites and ability switch',async({browser})=>{
 test.setTimeout(100000);
 for(const [width,height] of [[390,844],[844,390]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2}),page=await context.newPage();
  await page.goto('?scenario=skill-lab');await page.getByRole('button',{name:'進入戰場'}).tap();await page.locator('[data-job=prototype]').tap();await page.locator('#confirmJob').tap();
  await page.getByRole('button',{name:'技能配點'}).tap();await expect(page.locator('[data-family]')).toHaveCount(9);
  for(const f of ['ballistic','explosive','precision','defense','mobility','mechanical','elemental','anomaly']){await page.locator('[data-family='+f+']').tap();await expect(page.locator('[data-skill]')).toHaveCount(12);}
  await page.locator('[data-family=fusion]').tap();await expect(page.locator('[data-skill]')).toHaveCount(16);await page.locator('[data-skill=ghostHunt]').tap();await expect(page.locator('#confirmSkill')).toBeDisabled();await expect(page.locator('#skillDetails')).toContainText('/6');
  await page.screenshot({path:'test-results/m06-fusion-'+width+'.png'});
  await page.locator('[data-family=mobility]').tap();await page.locator('[data-skill=light]').tap();await page.locator('#confirmSkill').tap();await page.locator('[data-skill=thrusters]').tap();await page.locator('#confirmSkill').tap();await page.locator('[data-skill=dashSkill]').tap();await page.locator('#confirmSkill').tap();
  await page.locator('[data-family=anomaly]').tap();for(const id of ['pull','warp','teleport']){await page.locator('[data-skill='+id+']').tap();await page.locator('#confirmSkill').tap();}
  const detail=await page.locator('#skillDetails').boundingBox(),confirm=await page.locator('#confirmSkill').boundingBox();expect(detail!.y+detail!.height).toBeLessThanOrEqual(confirm!.y+1);
  await page.screenshot({path:'test-results/m06-tree-'+width+'.png'});await page.locator('#resume').tap();await expect(page.locator('#cycleAbility')).toBeVisible();
  await expect(page.locator('#ability')).toHaveAttribute('data-active','dashSkill');await page.locator('#cycleAbility').tap();await expect(page.locator('#ability')).toHaveAttribute('data-active','teleport');await page.locator('#ability').tap();await expect.poll(async()=>(await diag(page)).player.advanced.teleport??0).toBeGreaterThan(0);
  await context.close();
 }
});
test('M06 six new builds use actual combat, capture skills and fusion effects',async({page})=>{
 test.setTimeout(200000);await page.setViewportSize({width:1280,height:720});await page.goto('?scenario=skill-lab');await page.getByRole('button',{name:'進入戰場'}).click();await page.locator('[data-job=prototype]').click();await page.locator('#confirmJob').click();
 for(const id of ['infinite','swarm','counterFort','nuclear','assassin','blackhole']){
  await page.getByRole('button',{name:'技能配點'}).click();await page.locator('[data-build='+id+']').click();await expect.poll(async()=>(await diag(page)).mode).toBe('playing');let d=await diag(page);expect(d.player.points+d.player.spent).toBe(39);await page.mouse.move(d.screen.x+200,d.screen.y);
  if(id==='blackhole'){for(let i=0;i<4&&(await page.locator('#ability').getAttribute('data-active'))!=='singularity';i++)await page.keyboard.press('KeyQ');await expect(page.locator('#ability')).toHaveAttribute('data-active','singularity');await page.mouse.move(d.screen.x+200,d.screen.y);}
  if(['swarm','nuclear','assassin','blackhole'].includes(id))await page.keyboard.press('Space');
  if(id==='swarm'){await expect.poll(async()=>(await diag(page)).combat.peakSummons,{timeout:10000}).toBeGreaterThanOrEqual(2);await expect.poll(async()=>(await diag(page)).player.advanced.thunderSwarm??0,{timeout:20000}).toBeGreaterThan(0);await page.screenshot({path:'test-results/m06-thunder-swarm.png'});}
  if(id==='counterFort'){await expect.poll(async()=>(await diag(page)).player.advanced.voidReflect??0,{timeout:16000}).toBeGreaterThan(0);await page.screenshot({path:'test-results/m06-void-reflect.png'});}
  if(id==='blackhole'){await expect.poll(async()=>(await diag(page)).player.advanced.singularity??0).toBeGreaterThan(0);await page.screenshot({path:'test-results/m06-blackhole-field.png'});}

  await page.mouse.down();await expect.poll(async()=>(await diag(page)).player.skillStats.shots,{timeout:10000}).toBeGreaterThan(0);
  await expect.poll(async()=>(await diag(page)).player.skillStats.damage,{timeout:15000}).toBeGreaterThan(0);
  if(id==='infinite')await expect.poll(async()=>(await diag(page)).player.advanced.spacetime??0,{timeout:10000}).toBeGreaterThan(0);if(id==='assassin')await expect.poll(async()=>(await diag(page)).player.advanced.ghostHunt??0,{timeout:10000}).toBeGreaterThan(0);
  if(id==='nuclear')await expect.poll(async()=>(await diag(page)).player.advanced.kineticNuke??0,{timeout:10000}).toBeGreaterThan(0);
  if(id==='blackhole'){await expect.poll(async()=>(await diag(page)).player.advanced.gravityBomb??0,{timeout:10000}).toBeGreaterThan(0);await expect.poll(async()=>(await diag(page)).player.advanced.reactions??0,{timeout:10000}).toBeGreaterThan(0);}
  await page.screenshot({path:'test-results/m06-build-'+id+'.png'});await page.mouse.up();
 }
});

test('M07 eight chronological offers across both evolutions, stable mobile rotation and pause',async({browser})=>{
 test.setTimeout(120000);const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const page=await ctx.newPage();const faults:string[]=[];page.on('pageerror',e=>faults.push(e.message));
 await page.goto('?scenario=mutation-test&seed=7291');await page.getByRole('button',{name:'進入戰場'}).tap();
 await expect(page.locator('[data-mutation]')).toHaveCount(3);const d=await diag(page);expect(d.mode).toBe('mutation');expect(d.player.level).toBe(40);expect(d.player.points).toBe(39);
 await page.screenshot({path:'test-results/m07-choice-portrait.png'});await page.setViewportSize({width:844,height:390});await page.waitForTimeout(300);expect((await diag(page)).player.mutationOffer).toEqual(d.player.mutationOffer);expect((await diag(page)).time).toBe(d.time);await page.screenshot({path:'test-results/m07-choice-landscape.png'});
 for(const lv of [5,8,10,15,20,22,25,30,35,40]){
  if(lv===8||lv===22){await expect(page.locator('[data-job]')).toHaveCount(lv===8?8:2);await page.locator('[data-job]').first().tap();await page.locator('#confirmJob').tap();continue;}
  await expect(page.locator('[data-mutation]')).toHaveCount(3);const before=await diag(page);expect(before.player.mutationOffer.level).toBe(lv);expect(new Set(before.player.mutationOffer.ids).size).toBe(3);await page.locator('[data-mutation]').first().tap();await expect(page.locator('#confirmMutation')).toBeEnabled();await page.locator('#confirmMutation').tap();expect((await diag(page)).player.mutations.length).toBe(lv/5);
 }
 await expect.poll(async()=>(await diag(page)).mode).toBe('playing');const final=await diag(page);expect(new Set(final.player.mutations).size).toBe(8);expect(final.player.points).toBe(39);await page.locator('#mutations').tap();await expect(page.locator('[data-mutation]')).toHaveCount(8);await page.screenshot({path:'test-results/m07-inventory.png'});await page.locator('#closeMutation').tap();await page.locator('#pause').tap();await page.getByRole('button',{name:'重新開始'}).tap();await expect(page.locator('[data-mutation]')).toHaveCount(3);expect((await diag(page)).player.mutations).toHaveLength(0);expect(faults).toEqual([]);await ctx.close();
});

test('M07 isolated six mutation builds, actual firing and rewind',async({page})=>{
 test.setTimeout(150000);await page.setViewportSize({width:1280,height:720});await page.goto('?scenario=mutation-lab');await page.getByRole('button',{name:'進入戰場'}).click();await page.locator('[data-job=prototype]').click();await page.locator('#confirmJob').click();
 for(const id of ['infinite','swarm','nuclear','assassin','counterFort','blackhole']){
  await page.locator('#mutations').click();await expect(page.locator('[data-mutation]')).toHaveCount(64);await page.locator('[data-mutation-build='+id+']').click();const d=await diag(page);expect(d.player.mutations).toHaveLength(3);expect(d.player.points+d.player.spent).toBe(39);await page.mouse.move(d.screen.x+210,d.screen.y);
  if(id==='nuclear'){await page.keyboard.press('Space');}
  await page.mouse.down();await expect.poll(async()=>(await diag(page)).player.skillStats.shots,{timeout:12000}).toBeGreaterThan(0);
  if(id==='infinite'){await expect.poll(async()=>(await diag(page)).player.mutationCounts.spiral??0).toBeGreaterThan(0);await expect.poll(async()=>(await diag(page)).player.mutationCounts.shadow??0).toBeGreaterThan(0);}
  if(id==='swarm'){await expect.poll(async()=>(await diag(page)).combat.peakSummons).toBeGreaterThan(0);await expect.poll(async()=>(await diag(page)).player.mutationCounts.swarmSplit??0,{timeout:15000}).toBeGreaterThan(0);}
  if(id==='nuclear')await expect.poll(async()=>(await diag(page)).player.mutationCounts.miniNuke??0).toBeGreaterThan(0);
  if(id==='assassin'){await expect.poll(async()=>(await diag(page)).player.mutationCounts.glass??0,{timeout:10000}).toBeGreaterThan(0);await expect(page.locator('#hpText')).toHaveText(/^\d+(?:\.\d)? \/ \d+(?:\.\d)?$/); }
  if(id==='counterFort')await expect.poll(async()=>(await diag(page)).player.skillStats.damage,{timeout:12000}).toBeGreaterThan(0);
  if(id==='blackhole')await expect.poll(async()=>(await diag(page)).player.mutationCounts.blackAmmo??0).toBeGreaterThan(0);
  await page.screenshot({path:'test-results/m07-build-'+id+'.png'});await page.mouse.up();
 }
 await page.locator('#jobLab').click();await page.locator('[data-job=prototype]').click();await page.locator('#confirmJob').click();await page.locator('#mutations').click();await page.locator('[data-mutation=rewind]').click();await page.locator('#confirmMutation').click();await page.keyboard.down('KeyW');await page.waitForTimeout(3800);await page.keyboard.up('KeyW');await expect(page.locator('#ability')).toHaveAttribute('data-active','rewind');await expect(page.locator('#ability')).toBeEnabled({timeout:10000});await page.locator('#ability').click();await expect.poll(async()=>(await diag(page)).player.mutationCounts.rewind??0).toBe(1);await page.screenshot({path:'test-results/m07-rewind.png'});
});
test('M07 50 participant mixed mutations actual browser pressure',async({page})=>{
 test.setTimeout(90000);await installProbe(page,'high');const r=await benchmark(page,'?scenario=mutation-stress&seed=7291','m08-mutation-stress',20);const d=await diag(page);expect(d.tanks).toBe(50);expect(d.combat.peakSummons).toBeGreaterThan(0);expect(d.combat.peakFields).toBeGreaterThan(0);expect(d.peakBullets).toBeGreaterThan(0);expect(r.samples.every(s=>s.mode==='playing')).toBe(true);
 // Separate screenshot replay, so the capture cannot contaminate timed frame samples.
 await start(page,'?scenario=mutation-stress&seed=7291');await expect.poll(async()=>(await diag(page)).combat.peakFields,{timeout:10000}).toBeGreaterThan(0);await page.screenshot({path:'test-results/m08-mutation-stress-opening.png'});
});

test('M09.2 matched legacy mixed mutation render load using exact v0.9.1',async({page})=>{
 test.skip(!process.env.M021_BASELINE_DIR,'Published baseline supplied by CI');test.setTimeout(90000);
 await installProbe(page,'high');await benchmark(page,'http://127.0.0.1:4174/Diep-gg/?scenario=mutation-stress&seed=7291','m091-baseline-mutation-stress',20);
});
test('M08 AI build observation shows real opponents, actual counters and legal abilities',async({page})=>{
 test.setTimeout(60000);await page.setViewportSize({width:1280,height:720});await start(page,'?scenario=ai-build-demo&diagnostics=1&seed=7291');
 await expect(page.locator('#perfPanel')).toContainText('M08 規劃');const frames:any[]=[];let found=false;
 for(let i=0;i<14;i++){const d=await diag(page);frames.push({time:d.time,ai:d.aiVisible,summary:d.aiBuildSummary?.counters,combos:d.aiBuildSummary?.combos});if(d.aiVisible?.some((a:any)=>a.build?.strategy&&a.build.strategy!=='尚未規劃'))found=true;if(i===1||i===4||i===8)await page.screenshot({path:'test-results/m08-ai-combat-'+i+'.png'});if(d.mode!=='playing')break;await page.waitForTimeout(220);}
 expect(found).toBe(true);const d=await diag(page);expect(d.aiBuildSummary?.tanks?.length).toBe(6);expect(d.aiBuildSummary?.uses).toBeGreaterThan(0);fs.writeFileSync('test-results/m08-ai-combat.json',JSON.stringify(frames,null,2));
});
test('M08 mobile death settlement and default hidden AI diagnostics',async({browser})=>{
 test.setTimeout(60000);const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await context.newPage();
 await start(page,'?scenario=legacy-duel');expect((await diag(page)).aiVisible).toBeUndefined();expect((await diag(page)).aiBuildSummary).toBeUndefined();await expect.poll(async()=>(await diag(page)).mode,{timeout:15000}).toBe('dead');await expect(page.locator('.opponent-result')).toHaveAttribute('aria-label','AI構築情報');await expect(page.locator('.opponent-result')).toContainText('融合天賦');await expect(page.locator('.opponent-result')).toContainText('變異');await page.screenshot({path:'test-results/m08-settlement-portrait.png'});
 await page.setViewportSize({width:844,height:390});await expect(page.locator('#restart')).toBeVisible();await page.screenshot({path:'test-results/m08-settlement-landscape.png'});await page.locator('#restart').click();await expect.poll(async()=>(await diag(page)).mode).toBe('playing');await context.close();
});

test('M08.1 mobile portrait and landscape: live attribute purchase, no accidental weapon input, mutation preserved',async({browser})=>{
 test.setTimeout(90000);
 for(const [width,height] of [[390,844],[844,390]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await ctx.newPage();const errors:string[]=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto('?scenario=attribute-test&seed=7291');await page.getByRole('button',{name:'進入戰場'}).tap();
  await expect(page.locator('[data-mutation]')).toHaveCount(3);await page.screenshot({path:'test-results/m081-mutation-'+width+'.png'});
  const offer=await diag(page);expect(offer.player.points).toBe(4);expect(offer.growth).toBe('attributes');await page.locator('[data-mutation]').first().tap();await page.locator('#confirmMutation').tap();await expect.poll(async()=>(await diag(page)).mode).toBe('playing');
  await page.locator('#skills').tap();await expect(page.locator('#attributePanel')).toBeVisible();await expect(page.locator('[data-attribute]')).toHaveCount(8);const before=await diag(page);
  const health=page.locator('.attribute-row').filter({has:page.locator('[data-attribute=health]')});
  await expect(health.locator('.attribute-value')).toContainText('→');await expect(health.locator('.attribute-detail')).toContainText('增加血量上限');
  const oldHealth=await health.locator('.attribute-value').innerText();
  await page.locator('[data-attribute=health]').tap();
  await expect(page.locator('.attribute-feedback')).toContainText('已強化 最大生命');
  await expect(health.locator('.attribute-value')).not.toHaveText(oldHealth);
  for(const id of ['damage','rate','mobility'])await page.locator('[data-attribute='+id+']').tap();
  const after=await diag(page);expect(after.mode).toBe('playing');expect(after.player.points).toBe(0);expect(after.player.attributes).toMatchObject({health:1,damage:1,rate:1,mobility:1});expect(after.player.mutations).toHaveLength(1);expect(after.player.skills).toHaveLength(0);expect(after.player.skillStats.shots).toBe(before.player.skillStats.shots);expect(after.time).toBeGreaterThan(before.time);await expect(page.locator('[data-attribute=health]')).toBeDisabled();
  const panel=(await page.locator('#attributePanel').boundingBox())!;for(const id of ['leftPad','rightPad','skills']){const control=await page.locator('#'+id).boundingBox();if(control)expect(panel.x+panel.width<=control.x||control.x+control.width<=panel.x||panel.y+panel.height<=control.y||control.y+control.height<=panel.y,id).toBe(true);}
  await page.screenshot({path:'test-results/m081-attributes-'+width+'.png'});await page.locator('#attributeClose').tap();await expect(page.locator('#attributePanel')).toBeHidden();expect((await diag(page)).mode).toBe('playing');expect(errors).toEqual([]);await ctx.close();
 }
});
test('M08.1 public default is 50 attribute participants, legacy tree inaccessible during live game',async({page})=>{
 await start(page);const d=await diag(page);expect(d.version).toBe('0.9.2');expect(d.tanks).toBe(50);expect(d.growth).toBe('attributes');await page.locator('#skills').click();await expect(page.locator('#attributePanel')).toBeVisible();await expect(page.locator('[data-skill]')).toHaveCount(0);await expect(page.locator('[data-attribute=health]')).toBeDisabled();expect((await diag(page)).mode).toBe('playing');
 await page.locator('#attributeClose').click();await page.locator('#pause').click();await page.getByRole('button',{name:'重新開始'}).click();expect((await diag(page)).player.spent).toBe(0);await expect(page.locator('#attributePanel')).toBeHidden();
});
test('M08.1 late 50-person attributes and mutations real browser load',async({page})=>{
 test.setTimeout(90000);await installProbe(page,'high');await benchmark(page,'?scenario=attribute-stress&seed=7291','m081-attribute-stress',20);
 const d=await diag(page);expect(d.tanks).toBe(50);expect(d.growth).toBe('attributes');expect(d.player.spent).toBe(39);expect(d.player.skills).toHaveLength(0);expect(d.player.mutations.length).toBeGreaterThanOrEqual(3);expect(d.combat.peakSummons).toBeLessThanOrEqual(128);await page.screenshot({path:'test-results/m081-attribute-stress.png'});
});

test('M08.1 formal death settlement reports attributes rather than retired fusions',async({page})=>{
 await start(page,'?scenario=duel');await expect.poll(async()=>(await diag(page)).mode,{timeout:15000}).toBe('dead');
 await expect(page.locator('.opponent-result')).toContainText('主要投資');await expect(page.locator('.opponent-result')).not.toContainText('融合天賦');await expect(page.locator('.opponent-result')).toContainText('變異');
});

test('M08.1 desktop pointer release over live panel cannot leave shooting stuck; movement resumes',async({page})=>{
 await page.goto('?scenario=attribute-test');await page.getByRole('button',{name:'進入戰場'}).click();await expect(page.locator('[data-mutation]')).toHaveCount(3);await page.locator('[data-mutation]').first().click();await page.locator('#confirmMutation').click();await page.locator('#skills').click();await page.locator('[data-attribute=health]').click();const before=await diag(page);await page.keyboard.down('KeyD');await page.waitForTimeout(200);await page.keyboard.up('KeyD');await expect.poll(async()=>(await diag(page)).player.x).toBeGreaterThan(before.player.x);
 await page.mouse.move(700,300);await page.mouse.down();await page.waitForTimeout(350);const b=(await page.locator('#attributePanel').boundingBox())!;await page.mouse.move(b.x+5,b.y+5);await page.mouse.up();const released=await diag(page);await page.waitForTimeout(550);expect((await diag(page)).player.skillStats.shots).toBe(released.player.skillStats.shots);
});

test('M08.1.1 touch anywhere in broad mobile control margins, rapid direction changes and center fire',async({browser})=>{
 test.setTimeout(90000);
 for(const [width,height] of [[390,844],[844,390]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await ctx.newPage();
  await start(page,'?scenario=training');const cdp=await ctx.newCDPSession(page);
  const left=(await page.locator('#leftPad').boundingBox())!,right=(await page.locator('#rightPad').boundingBox())!;
  expect(left.width).toBeGreaterThan(140);expect(right.width).toBeGreaterThan(140);
  const centerY=left.y+left.height/2,lx=left.x+left.width*.90,rx=right.x+right.width/2,ry=right.y+right.height/2;
  const first=await diag(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:lx,y:centerY,id:1}]});
  await expect(page.locator('#leftPad')).toHaveClass(/engaged/);
  await expect.poll(async()=>(await diag(page)).player.x,{timeout:5000}).toBeGreaterThan(first.player.x+18);
  expect((await diag(page)).player.skillStats.shots).toBe(first.player.skillStats.shots);
  // Add a second finger at the center of the attack area: fire in current direction.
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:lx,y:centerY,id:1},{x:rx,y:ry,id:2}]});
  await expect(page.locator('#rightPad')).toHaveClass(/engaged/);
  await expect.poll(async()=>(await diag(page)).player.skillStats.shots,{timeout:5000}).toBeGreaterThan(first.player.skillStats.shots);
  // Reverse the movement thumb without lifting. Both contacts are still active.
  const reverse=await diag(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:left.x+left.width*.10,y:centerY,id:1},{x:rx+right.width*.34,y:ry,id:2}]});
  await expect.poll(async()=>(await diag(page)).player.x,{timeout:6000}).toBeLessThan(reverse.player.x-8);
  await page.screenshot({path:'test-results/m082-touch-'+width+'.png'});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await expect(page.locator('#leftPad')).not.toHaveClass(/engaged/);await expect(page.locator('#rightPad')).not.toHaveClass(/engaged/);
  await page.waitForTimeout(800);const stopped=await diag(page);await page.waitForTimeout(500);const now=await diag(page);
  expect(Math.abs(now.player.x-stopped.player.x)).toBeLessThan(5);expect(now.player.skillStats.shots).toBe(stopped.player.skillStats.shots);
  await ctx.close();
 }
});

test('M09 real ancient core warning, battle and physical HP effect on desktop',async({page})=>{
 test.setTimeout(60000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.setViewportSize({width:1280,height:720});await start(page,'?scenario=event-demo&event=core&seed=7291');
 await expect(page.locator('#guide')).toContainText('古代核心啟動');
 await expect.poll(async()=>(await diag(page)).specialResources.some((v:any)=>v.type===6),{timeout:15000}).toBe(true);let d=await diag(page);const core=d.specialResources.find((v:any)=>v.type===6),initial=core.hp;
 expect(d.tanks).toBe(7);expect(d.battlefield.active.kind).toBe('core');
 await page.mouse.move(d.screen.x+core.x-d.player.x,d.screen.y+core.y-d.player.y);await page.mouse.down();
 await expect.poll(async()=>{const x=await diag(page);return x.specialResources.find((v:any)=>v.type===6)?.hp??initial;},{timeout:12000}).toBeLessThan(initial);await page.mouse.up();
 await expect.poll(async()=>(await diag(page)).specialResources.some((v:any)=>v.type===6&&v.warning),{timeout:15000}).toBe(true);
 await page.screenshot({path:'test-results/m09-core-warning.png'});
 await expect.poll(async()=>(await diag(page)).battlefield.pulses,{timeout:12000}).toBeGreaterThan(0);await page.screenshot({path:'test-results/m09-core-combat.png'});
 await page.locator('#pause').click();d=await diag(page);await page.waitForTimeout(300);expect((await diag(page)).time).toBe(d.time);await page.getByRole('button',{name:'重新開始'}).click();expect((await diag(page)).battlefield.pulses).toBe(0);expect(errors).toEqual([]);
});

test('M09 storm and gravity live mobile HUD, radar, touch and attribute panel in both orientations',async({browser})=>{
 test.setTimeout(90000);
 for(const [width,height,event,name] of [[390,844,'storm','能源風暴'],[844,390,'gravity','重力異常']] as const){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await ctx.newPage(),errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await start(page,'?scenario=event-demo&event='+event+'&seed=7291');
  await expect(page.locator('#guide')).toContainText(name);
  await expect.poll(async()=>(await diag(page)).battlefield.active?.phase,{timeout:15000}).toBe('active');
  const alert=(await page.locator('#guide').boundingBox())!,left=(await page.locator('#leftPad').boundingBox())!,right=(await page.locator('#rightPad').boundingBox())!;
  for(const pad of [left,right])expect(alert.x+alert.width<=pad.x||pad.x+pad.width<=alert.x||alert.y+alert.height<=pad.y||pad.y+pad.height<=alert.y).toBe(true);
  await page.screenshot({path:'test-results/m09-'+event+'-'+width+'.png'});
  const cd=await ctx.newCDPSession(page),before=await diag(page);await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:left.x+left.width*.9,y:left.y+left.height*.5,id:1},{x:right.x+right.width*.5,y:right.y+right.height*.5,id:2}]});
  await expect.poll(async()=>(await diag(page)).player.skillStats.shots,{timeout:5000}).toBeGreaterThan(before.player.skillStats.shots);await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.locator('#skills').tap();await expect(page.locator('#attributePanel')).toBeVisible();expect((await diag(page)).mode).toBe('playing');await page.locator('#attributeClose').tap();expect(errors).toEqual([]);await ctx.close();
 }
});

test('M09 50 participant actual active ancient core event mixed browser load',async({page})=>{
 test.setTimeout(90000);await installProbe(page,'high');const result=await benchmark(page,'?scenario=event-stress&event=core&seed=7291','m09-event-stress',20);const d=await diag(page);expect(result.samples.length).toBeGreaterThan(0);expect(d.tanks).toBe(50);expect(d.battlefield.counts?.pulses??d.battlefield.pulses).toBeGreaterThan(0);expect(d.battlefield.peakSpecial).toBeLessThanOrEqual(8);expect(d.peakBullets).toBeLessThanOrEqual(1300);await page.screenshot({path:'test-results/m09-event-stress.png'});
});

test('M09.2 64-mutation attribute-only lab, split-and-fan fire and new cards',async({page})=>{
 test.setTimeout(90000);await page.setViewportSize({width:1280,height:720});await page.goto('?scenario=mutation-expansion-lab&seed=7291');await page.getByRole('button',{name:'進入戰場'}).click();await page.locator('[data-job=prototype]').click();await page.locator('#confirmJob').click();await page.locator('#mutations').click();await expect(page.locator('[data-mutation]')).toHaveCount(64);
 await page.locator('[data-mutation-build=infinite]').click();const d=await diag(page);expect(d.growth).toBe('attributes');expect(d.player.skills).toHaveLength(0);expect(d.player.mutations).toEqual(['splitMag','fanFire','magnetic']);
 await page.mouse.move(d.screen.x+220,d.screen.y);await page.mouse.down();await expect.poll(async()=>(await diag(page)).player.mutationCounts.fanFire??0,{timeout:15000}).toBeGreaterThan(0);await expect.poll(async()=>(await diag(page)).player.mutationCounts.splitMag??0,{timeout:15000}).toBeGreaterThan(0);await page.screenshot({path:'test-results/m092-split-fan.png'});await page.mouse.up();
 await page.locator('#mutations').click();await page.locator('[data-mutation-build=nuclear]').click();const n=await diag(page);await page.mouse.move(n.screen.x+130,n.screen.y);await page.mouse.down();await expect.poll(async()=>(await diag(page)).player.mutationCounts.gravityBlast??0,{timeout:12000}).toBeGreaterThan(0);await expect.poll(async()=>(await diag(page)).player.mutationCounts.fragmentStorm??0,{timeout:12000}).toBeGreaterThan(0);await page.screenshot({path:'test-results/m092-gravity-nuke.png'});await page.mouse.up();
});
test('M09.2 new pool mobile portrait and landscape three-choice is stable',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await page.goto('?scenario=mutation-test&seed=8101');await page.getByRole('button',{name:'進入戰場'}).tap();await expect(page.locator('[data-mutation]')).toHaveCount(3);const d=await diag(page);expect(d.mutationPool).toBe(64);expect(d.player.mutationOffer.ids).toContain('splitMag');await page.screenshot({path:'test-results/m092-choice-portrait.png'});await page.setViewportSize({width:844,height:390});await expect(page.locator('[data-mutation=splitMag]')).toBeVisible();expect((await diag(page)).player.mutationOffer).toEqual(d.player.mutationOffer);await page.locator('[data-mutation=splitMag]').tap();await page.screenshot({path:'test-results/m092-choice-landscape.png'});await page.locator('#confirmMutation').tap();expect((await diag(page)).player.mutations).toContain('splitMag');await context.close();
});
test('M09.2 50 mixed expanded mutations in attribute-only high density battle',async({page})=>{
 test.setTimeout(90000);await installProbe(page,'high');const r=await benchmark(page,'?scenario=mutation-expansion-stress&seed=7291','m092-mixed-stress',20);const d=await diag(page);expect(d.growth).toBe('attributes');expect(d.tanks).toBe(50);expect(d.player.skills).toHaveLength(0);expect(d.loadedMutations.length).toBeGreaterThan(32);expect(d.combat.peakSummons).toBeLessThanOrEqual(128);expect(d.combat.peakFields).toBeLessThanOrEqual(100);expect(d.peakBullets).toBeLessThanOrEqual(1300);expect(r.samples.every(s=>s.mode==='playing')).toBe(true);await page.screenshot({path:'test-results/m092-stress.png'});
});
