import {test,expect,type Page} from '@playwright/test';
import fs from 'node:fs';
const diag=(p:Page)=>p.evaluate(()=>(window as any).coreDiagnostics());
async function start(p:Page,url=''){await p.goto(url||'./');await p.getByRole('button',{name:'進入戰場'}).click();await expect.poll(async()=>(await diag(p)).mode).toBe('playing');}
test('desktop: start, shoot crystals, collect, allocate, pause, restart and clean console',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.setViewportSize({width:1280,height:720});await start(page,'?scenario=training');
 const initial=await diag(page);
 for(const target of [{x:650,y:420},{x:730,y:320},{x:730,y:520}]){
  // Wait for inertia and camera tracking to settle, then aim at the exact rendered coordinate.
  await page.waitForTimeout(400);
  const d=await diag(page);await page.mouse.move(d.screen.x+target.x-d.player.x,d.screen.y+target.y-d.player.y);await page.mouse.down();await page.waitForTimeout(1000);await page.mouse.up();
  await expect.poll(async()=>(await diag(page)).pickups.some((r:any)=>r.x===target.x&&r.y===target.y)).toBe(true);
  for(let j=0;j<35;j++){const q=await diag(page);if(!q.pickups.some((r:any)=>r.x===target.x&&r.y===target.y))break;
   const keys=[...(Math.abs(target.x-q.player.x)>12?[target.x>q.player.x?'KeyD':'KeyA']:[]),...(Math.abs(target.y-q.player.y)>12?[target.y>q.player.y?'KeyS':'KeyW']:[])];for(const key of keys)await page.keyboard.down(key);await page.waitForTimeout(100);for(const key of keys)await page.keyboard.up(key);}
  await expect.poll(async()=>(await diag(page)).pickups.some((r:any)=>r.x===target.x&&r.y===target.y)).toBe(false);
 }
 expect((await diag(page)).player.x).toBeGreaterThan(initial.player.x+100);
 await expect.poll(async()=>(await diag(page)).player.level,{timeout:8000}).toBeGreaterThanOrEqual(2);
 await page.screenshot({path:'test-results/desktop-game.png'});
 await page.getByRole('button',{name:'技能配點'}).click();await page.getByRole('button',{name:'快速裝填'}).click();expect((await diag(page)).player.skills).toContain('reload');await page.getByRole('button',{name:'返回戰場'}).click();
 await page.getByRole('button',{name:'暫停'}).click();const time=(await diag(page)).time;await page.waitForTimeout(400);expect((await diag(page)).time).toBe(time);await page.getByRole('button',{name:'重新開始'}).click();expect((await diag(page)).player.level).toBe(1);expect(errors).toEqual([]);
});
test('mobile simulated landscape and portrait: simultaneous touch and cancellation',async({browser})=>{
 const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});const page=await context.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await start(page);
 const a=await page.locator('#leftPad').boundingBox(),b=await page.locator('#rightPad').boundingBox();expect(a&&b).toBeTruthy();
 const cdp=await context.newCDPSession(page);const x=a!.x+a!.width*.77,y=a!.y+a!.height*.5,u=b!.x+b!.width*.77,v=b!.y+b!.height*.5;const old=await diag(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1},{x:u,y:v,id:2}]});await page.waitForTimeout(900);const d=await diag(page);expect(d.player.x).toBeGreaterThan(old.player.x+40);expect(d.peakBullets).toBeGreaterThan(0);await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await page.waitForTimeout(650);const stopped=await diag(page);await page.waitForTimeout(500);expect(Math.abs((await diag(page)).player.x-stopped.player.x)).toBeLessThan(5);
 await page.screenshot({path:'test-results/mobile-landscape.png'});await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);await expect(page.locator('#leftPad')).toBeVisible();await expect(page.locator('#rightPad')).toBeVisible();await page.screenshot({path:'test-results/mobile-portrait.png'});expect(errors).toEqual([]);await context.close();
});
test('50 tank stress diagnostic',async({page})=>{await page.setViewportSize({width:1280,height:720});await start(page,'?stress&seed=7291');await page.getByRole('button',{name:'自動射擊：關'}).click();await page.waitForTimeout(10000);const d=await diag(page);expect(d.tanks).toBe(50);expect(d.peakBullets).toBeGreaterThan(0);fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/stress.json',JSON.stringify(d,null,2));await page.screenshot({path:'test-results/stress.png'});console.log('STRESS',JSON.stringify(d));});

test('death settlement and replay',async({page})=>{await start(page,'?scenario=duel');await expect.poll(async()=>(await diag(page)).mode,{timeout:15000}).toBe('dead');await expect(page.getByText('原型戰車已摧毀')).toBeVisible();await page.getByRole('button',{name:'重新部署'}).click();await expect.poll(async()=>(await diag(page)).mode).toBe('playing');});
