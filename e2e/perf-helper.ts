import {expect,type Page} from '@playwright/test';
import fs from 'node:fs';
export const diag=(p:Page)=>p.evaluate(()=>(window as any).coreDiagnostics());
export async function installProbe(page:Page,quality='high'){
 await page.addInitScript(q=>{
  try{localStorage.setItem('core-quality-v1',q);}catch{}
  const probe={active:false,last:0,intervals:[] as number[],draw:0,available:false};
  const gls=[window.WebGLRenderingContext,window.WebGL2RenderingContext];
  for(const ctor of gls)if(ctor)for(const name of ['drawElements','drawArrays'] as const){
   const proto=ctor.prototype as any;if(!Object.prototype.hasOwnProperty.call(proto,name))continue;
   const original=proto[name];proto[name]=function(...args:any[]){if(probe.active)probe.draw++;return original.apply(this,args);};probe.available=true;
  }
  const tick=(ts:number)=>{if(probe.active){if(probe.last)probe.intervals.push(ts-probe.last);probe.last=ts;}requestAnimationFrame(tick);};requestAnimationFrame(tick);
  (window as any).__matchedPerf=probe;
 },quality);
}
export async function benchmark(page:Page,url:string,label:string,seconds=60){
 await page.setViewportSize({width:1280,height:720});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(url);await page.getByRole('button',{name:'進入戰場'}).click();await expect.poll(async()=>(await diag(page)).mode).toBe('playing');
 const initial=await diag(page);expect(initial.tanks).toBe(50);expect(initial.alive).toBe(50);
 const session=await page.context().newCDPSession(page);const heapBefore=await session.send('Runtime.getHeapUsage');
 await page.evaluate(()=>{const p=(window as any).__matchedPerf;p.active=true;p.last=0;p.intervals.length=0;p.draw=0;});
 const started=Date.now(),samples:any[]=[];for(let remaining=seconds;remaining>0;remaining-=10){await page.waitForTimeout(Math.min(remaining,10)*1000);const d=await diag(page);samples.push({wallSeconds:(Date.now()-started)/1000,mode:d.mode,fps:d.fps,frameMs:d.frameMs,maxFrameMs:d.maxFrameMs,p95FrameMs:d.p95FrameMs,aiMs:d.aiMs,simulationMs:d.simulationMs,renderCpuMs:d.renderCpuMs,renderSubmissionMs:d.renderSubmissionMs,drawCalls:d.drawCalls,simSteps:d.simSteps,frames:d.frames,quality:d.quality,buffer:d.buffer,visual:d.visual,particles:d.particles,combat:d.combat,...d.stats});expect(d.mode).toBe('playing');expect(d.tanks).toBe(50);}
 const end=await diag(page);const wallSeconds=(Date.now()-started)/1000;
 const probe=await page.evaluate(()=>{const p=(window as any).__matchedPerf;p.active=false;const sorted=p.intervals.slice().sort((a:number,b:number)=>a-b),sum=sorted.reduce((a:number,b:number)=>a+b,0);return {frames:sorted.length,fps:sorted.length*1000/sum,p95:sorted[Math.ceil(sorted.length*.95)-1],worst:sorted.at(-1),drawCalls:p.available?p.draw:null,average:sum/sorted.length};});
 const heapAfter=await session.send('Runtime.getHeapUsage');await session.detach();
 const result={label,version:end.version,renderer:end.renderer,viewport:[1280,720],quality:end.quality??'high',wallSeconds,simulationSeconds:end.time-initial.time,probe,heapBefore,heapAfter,samples};
 fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/'+label+'.json',JSON.stringify(result,null,2));await page.screenshot({path:'test-results/'+label+'.png'});console.log('M03_BENCH',JSON.stringify(result));
 expect(result.wallSeconds).toBeGreaterThanOrEqual(seconds);expect(result.simulationSeconds).toBeGreaterThan(seconds*(end.version!=='0.2.0'?.75:.25));expect(end.peakBullets).toBeGreaterThan(0);expect(errors).toEqual([]);
 if(end.version!=='0.2.0'){expect(end.qualityPreference).not.toBe('auto');expect(end.visual.visibleTanks).toBeGreaterThan(0);expect(end.visual.atlasTextures).toBe(3);expect(end.p95FrameMs).toBeGreaterThan(0);}
 return result;
}
