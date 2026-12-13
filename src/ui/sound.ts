export class Sound{
 ctx?:AudioContext;last=0;
 init(){try{this.ctx??=new AudioContext();void this.ctx.resume();}catch{}}
 play(type:string){const c=this.ctx;if(!c||c.state!=='running')return;const now=c.currentTime;if(type==='fire'&&now-this.last<.08)return;if(type==='fire')this.last=now;
 const o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);const [a,b,d]=type==='level'?[420,900,.24]:type==='pickup'?[680,1100,.10]:type==='fire'?[160,55,.065]:[95,48,.07];o.type=type==='fire'?'triangle':'sine';o.frequency.setValueAtTime(a,now);o.frequency.exponentialRampToValueAtTime(b,now+d);g.gain.setValueAtTime(.035,now);g.gain.exponentialRampToValueAtTime(.001,now+d);o.start();o.stop(now+d);}
}
