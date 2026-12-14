export type Quality='high'|'standard'|'performance';
export type QualityPreference=Quality|'auto';
export const QUALITY:Record<Quality,{label:string,scale:number,pixels:number,particles:number,hit:number,death:number,trail:boolean,shake:boolean}> = {
 high:{label:'高',scale:1,pixels:2073600,particles:180,hit:4,death:18,trail:true,shake:true},
 standard:{label:'標準',scale:1,pixels:1555200,particles:96,hit:2,death:10,trail:false,shake:false},
 performance:{label:'效能',scale:.7,pixels:1036800,particles:48,hit:1,death:5,trail:false,shake:false}
};
export const PREFERENCES:QualityPreference[]=['auto','high','standard','performance'];
export function readPreference(value:string|null):QualityPreference{return PREFERENCES.includes(value as QualityPreference)?value as QualityPreference:'auto';}
export function initialQuality(pref:QualityPreference,mobile:boolean):Quality{return pref==='auto'?(mobile?'standard':'high'):pref;}
export function nextPreference(pref:QualityPreference):QualityPreference{return PREFERENCES[(PREFERENCES.indexOf(pref)+1)%PREFERENCES.length];}
export function resolution(width:number,height:number,quality:Quality){
 const q=QUALITY[quality],scale=Math.min(q.scale,Math.sqrt(q.pixels/(width*height)));
 return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale)),scale};
}
// Three consecutive bad five-second windows to degrade; six good windows
// to recover. Fifteen/thirty seconds respectively and a cooldown prevent flashing.
export class AutoQuality{
 private slow=0;private fast=0;private cooldown=0;
 reset(){this.slow=0;this.fast=0;this.cooldown=0;}
 sample(q:Quality,fps:number,p95:number,seconds=5):Quality{
  if(this.cooldown>0){this.cooldown-=seconds;return q;}
  const bad=fps<35||p95>42,good=fps>54&&p95<22;
  this.slow=bad?this.slow+1:0;this.fast=good?this.fast+1:0;
  const order:Quality[]=['high','standard','performance'],i=order.indexOf(q);
  if(this.slow>=3&&i<2){this.slow=this.fast=0;this.cooldown=15;return order[i+1];}
  if(this.fast>=6&&i>0){this.slow=this.fast=0;this.cooldown=30;return order[i-1];}
  return q;
 }
}
// Use the real elapsed frame time, not Phaser’s smoothed delta. Cap long stalls
// to 15 fixed 60Hz steps; pause/resume resets the timestamp.
export function frameElapsed(now:number,last:number,step:number){return last?Math.max(0,Math.min((now-last)/1000,15*step)):step;}
export class FrameStats{
 private samples=new Float32Array(8192);private n=0;private cursor=0;total=0;sum=0;max=0;
 reset(){this.n=this.cursor=this.total=this.sum=this.max=0;}
 add(ms:number){if(!Number.isFinite(ms)||ms<=0)return;this.samples[this.cursor]=ms;this.cursor=(this.cursor+1)%this.samples.length;this.n=Math.min(this.n+1,this.samples.length);this.total++;this.sum+=ms;this.max=Math.max(this.max,ms);}
 get fps(){return this.sum?this.total*1000/this.sum:0;}
 get average(){return this.total?this.sum/this.total:0;}
 p95(){if(!this.n)return 0;const a=this.samples.slice(0,this.n).sort();return a[Math.ceil(a.length*.95)-1];}
}
