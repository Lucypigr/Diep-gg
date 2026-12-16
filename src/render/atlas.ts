import Phaser from 'phaser';
import {JOBS,type Job} from '../core/jobs';
import {RESOURCES,ALL_RESOURCES,ZONES} from '../core/config';
export const ATLAS='core-arena-atlas';
export const COLORS=[0x69f2ce,0xe18f63,0xffc76e,0xaa9bda,0x79afd9,0xdc899a] as const;
export const colorIndex=(id:number,player:boolean)=>player?0:1+id%5;
const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0');
type Painter=(ctx:CanvasRenderingContext2D)=>void;
function circle(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string,alpha=1){ctx.globalAlpha=alpha;ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
function strokeCircle(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,width=2,alpha=1){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
function rounded(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,color:string){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function polygon(ctx:CanvasRenderingContext2D,points:number[][],fill:string,stroke?:string){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}}
// Neutral metal plates are tinted per contestant; geometry varies by family and branch.
export function paintJobBody(g:CanvasRenderingContext2D,j:Job){
 const family=j.family,advanced=j.stage===2,special=JOBS.indexOf(j)%2;
 const heavy=family==='guardian'||family==='artillery',fast=family==='striker',commander=family==='commander';
 const w=heavy?29:fast?22:commander?27:25,h=heavy?25:fast?17:23;
 rounded(g,-w,-h,w*2,9,3,'#657581');rounded(g,-w,h-9,w*2,9,3,'#657581');
 g.strokeStyle='#b7ced3';g.lineWidth=1;for(let x=-w+5;x<w;x+=8){g.beginPath();g.moveTo(x,-h+1);g.lineTo(x,-h+8);g.moveTo(x,h-8);g.lineTo(x,h-1);g.stroke();}
 const pts=fast?[[-29,-12],[12,-18],[30,0],[12,18],[-29,12],[-19,0]]:heavy?[[-28,-20],[14,-23],[29,-14],[29,14],[14,23],[-28,20]]:family==='sniper'?[[-26,-15],[14,-17],[31,0],[14,17],[-26,15],[-21,0]]:[[-24,-16],[12,-19],[26,-10],[26,10],[12,19],[-24,16],[-28,0]];
 polygon(g,pts,'#758992','#e1f3f2');
 if(family==='guardian'){for(const y of [-23,15])rounded(g,-19,y,31,8,2,'#d8e7e6');if(advanced){for(const y of [-26,18])rounded(g,-29,y,17,8,2,'#eefbfa');if(j.id==='reactive')for(const y of [-20,20])circle(g,15,y,5,'#fff0c2');}}
 if(family==='assault'){for(const y of [-13,13])rounded(g,-22,y-4,15,8,2,'#bacbcf');if(advanced){for(const y of [-22,16])rounded(g,-15,y,24,6,2,'#e8ffff');}}
 if(family==='sniper'){polygon(g,[[-25,-17],[-8,-22],[3,-18],[-8,-12]],'#b9c9ce');polygon(g,[[-25,17],[-8,22],[3,18],[-8,12]],'#b9c9ce');if(advanced){for(const y of [-17,17])rounded(g,-27,y-3,21,6,2,j.id==='ghost'?'#9cb7bb':'#edfafa');}}
 if(family==='artillery'){for(const y of [-17,17]){rounded(g,-28,y-5,17,10,2,'#dbe4e3');if(advanced)for(let i=0;i<3;i++)circle(g,-25+i*6,y,2,j.id==='inferno'?'#fff0c2':'#273b45');}}
 if(fast){for(const y of [-14,14]){polygon(g,[[-31,y-6],[-19,y-4],[-13,y],[-19,y+4],[-31,y+6]],'#e2faff');if(advanced)polygon(g,[[-33,y-3],[-21,y],[-33,y+3]],'#fff');}if(j.id==='crusher')polygon(g,[[19,-9],[34,0],[19,9]],'#e6f3ef');}
 if(commander){for(const y of [-21,12]){rounded(g,-21,y,20,9,2,'#c1d6da');g.fillStyle='#33464d';g.fillRect(-17,y+2,12,5);}if(advanced){for(const y of [-21,21])circle(g,17,y,j.id==='swarm'?5:7,'#e1f4f4');}}
 if(family==='energy'||family==='anomaly'){strokeCircle(g,-7,0,19,'#cdeff4',3);for(const y of [-20,20])circle(g,-12,y,advanced?5:3,'#eafcff');if(advanced)strokeCircle(g,0,0,25,'#acdbec',j.id==='gravity'?3:1,.85);}
 if(advanced){g.fillStyle='#effaff';g.fillRect(-17,-3,8,6);if(special)g.fillRect(-25,-3,4,6);}
}
export function paintJobTurret(g:CanvasRenderingContext2D,j:Job){
 const f=j.family;const barrel=(x:number,y:number,len:number,width:number)=>{rounded(g,x,y-width/2,len,width,2,'#aebdc2');g.fillStyle='#f2ffff';g.fillRect(x+len-5,y-width/2,4,width);};
 if(j.id==='storm'){barrel(8,-12,34,6);barrel(8,0,37,7);barrel(8,12,34,6);}
 else if(j.id==='tactical'){barrel(8,0,26,10);g.save();g.rotate(Math.PI/2);barrel(8,0,21,8);g.restore();g.save();g.rotate(-Math.PI/2);barrel(8,0,21,8);g.restore();}
 else if(f==='sniper'){barrel(8,0,j.id==='rail'?41:37,7);if(j.id==='rail'){barrel(13,-6,29,4);barrel(13,6,29,4);}if(j.id==='ghost')rounded(g,28,-6,17,12,3,'#718b98');}
 else if(f==='artillery'){barrel(7,0,j.id==='inferno'?35:29,18);if(j.id==='missile'){barrel(9,-12,28,8);barrel(9,12,28,8);}}
 else if(f==='guardian'){barrel(7,0,29,15);if(j.id==='fortress'){rounded(g,-10,-20,18,10,3,'#d8e4e4');rounded(g,-10,10,18,10,3,'#d8e4e4');}}
 else if(f==='striker'){barrel(7,0,25,13);if(j.id==='cheetah'){barrel(9,-9,23,5);barrel(9,9,23,5);}}
 else if(f==='commander'){barrel(8,0,24,9);if(j.id==='legion'){barrel(5,-11,22,7);barrel(5,11,22,7);}}
 else if(f==='energy'){barrel(7,0,j.id==='fusion'?37:29,11);for(let x=15;x<35;x+=7){g.fillStyle='#f2ffff';g.fillRect(x,-7,3,14);}if(j.id==='thunder'){barrel(8,-9,23,4);barrel(8,9,23,4);}}
 else if(f==='anomaly'){barrel(8,0,28,8);strokeCircle(g,0,0,j.stage===2?22:17,'#d9ffff',2);if(j.id==='phase')barrel(8,8,27,4);}
 else barrel(7,0,31,11);
 circle(g,0,0,f==='guardian'?17:14,'#394e58');strokeCircle(g,0,0,12,'#eeffff',2);circle(g,0,0,6,'#c9f9fa');if(j.stage===2)strokeCircle(g,0,0,18,'#d4ecef',1,.65);
}
const previews=new Map<string,string>();
export function jobPreview(j:Job){let cached=previews.get(j.id);if(cached)return cached;const c=document.createElement('canvas');c.width=116;c.height=84;const g=c.getContext('2d')!;g.translate(52,42);if(j.stage===0){rounded(g,-24,-22,48,44,5,'#344b53');strokeCircle(g,0,0,19,'#69f2ce',2);rounded(g,5,-7,31,14,2,'#526d72');circle(g,0,0,12,'#69f2ce');}else{paintJobBody(g,j);paintJobTurret(g,j);}cached=c.toDataURL();previews.set(j.id,cached);return cached;}
// Shared 1024-square atlas; original vector art is drawn only once at boot.
// Gutter preserves linear filtering between frames. Future weapons/units can add frames.
export function makeAtlas(scene:Phaser.Scene){
 if(scene.textures.exists(ATLAS))return;
 const tex=scene.textures.createCanvas(ATLAS,1024,1024)!;const ctx=tex.context;
 let x=2,y=2,row=0;
 const frame=(name:string,w:number,h:number,fn:Painter)=>{if(x+w+2>1024){x=2;y+=row+4;row=0;}if(y+h+2>1024)throw new Error('Arena atlas capacity');tex.add(name,0,x,y,w,h);ctx.save();ctx.translate(x+w/2,y+h/2);fn(ctx);ctx.restore();x+=w+4;row=Math.max(row,h);};
 frame('white',4,4,c=>{c.fillStyle='white';c.fillRect(-2,-2,4,4);});
 for(const color of new Set([...ZONES.map(z=>z.color),...COLORS,...ALL_RESOURCES.map(r=>r.color),0x84594c,0x091014]))frame('solid'+color,4,4,c=>{c.fillStyle=hex(color);c.fillRect(-2,-2,4,4);});
 frame('shadow',64,54,c=>{c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(0,0,28.5,23.5,0,0,Math.PI*2);c.fill();});
 frame('player-ring',76,76,c=>strokeCircle(c,0,0,34,hex(COLORS[0]),1,.5));
 frame('spawn-ring',208,208,c=>strokeCircle(c,0,0,100,hex(COLORS[0]),2,.6));
 frame('marker',16,12,c=>polygon(c,[[0,-4],[-5,3],[5,3]],'#f7d6ad'));
 frame('dot',20,20,c=>circle(c,0,0,8,'white'));
 for(const color of [0x9affdf,0xff9678,0x69f2ce,0xffc17e])frame('dot'+color,20,20,c=>circle(c,0,0,8,hex(color)));
 frame('muzzle',20,20,c=>circle(c,0,0,7,'white',.65));
 frame('tail',32,16,c=>{const g=c.createLinearGradient(-16,0,16,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(255,255,255,.55)');c.fillStyle=g;c.fillRect(-16,-4,32,8);});
 for(let i=0;i<COLORS.length;i++){
  const c=hex(COLORS[i]);
  frame('body'+i,60,60,g=>{
   rounded(g,-24,-22,48,12,3,'#14272e');rounded(g,-24,10,48,12,3,'#14272e');
   g.strokeStyle='#6e8584';g.lineWidth=1;g.beginPath();for(let j=-18;j<20;j+=8){g.moveTo(j,-20);g.lineTo(j,-12);g.moveTo(j,12);g.lineTo(j,20);}g.stroke();
   polygon(g,[[-19,-14],[15,-14],[24,0],[15,14],[-19,14],[-24,0]],'#344b53',c);
  });
  frame('turret'+i,80,44,g=>{rounded(g,5,-7,31,14,2,'#526d72');g.fillStyle=c;g.fillRect(28,-7,4,14);circle(g,0,0,15,'#192c33');strokeCircle(g,0,0,14,c);circle(g,0,0,10,c,.18);circle(g,0,0,5,c);});
 }
 for(let i=0;i<RESOURCES.length;i++){
  const r=RESOURCES[i],color=hex(r.color),sz=(r.r+10)*2;
  frame('rock'+i,sz,sz,g=>{circle(g,0,0,r.r+8,color,.10);const pts=[];for(let k=0;k<[4,6,8][i];k++){const a=k*Math.PI*2/[4,6,8][i]+Math.PI/4;pts.push([Math.cos(a)*r.r,Math.sin(a)*r.r]);}g.globalAlpha=.35;polygon(g,pts,color);g.globalAlpha=1;g.beginPath();pts.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.strokeStyle=color;g.lineWidth=2;g.stroke();circle(g,0,0,4+i*2,color,.8);});
  frame('loot'+i,44,44,g=>{circle(g,0,0,19,color,.18);polygon(g,[[0,-7],[7,0],[0,7],[-7,0]],color);});
 }
 // Four original machine silhouettes; reuse the same atlas and pooled sprites.
 for(let i=3;i<ALL_RESOURCES.length;i++){
  const r=ALL_RESOURCES[i],color=hex(r.color);
  frame('rock'+i,64,64,g=>{circle(g,0,0,30,color,.12);if(i===3){polygon(g,[[0,-27],[21,-14],[21,14],[0,27],[-21,14],[-21,-14]],'#634820',color);polygon(g,[[0,-17],[11,0],[0,17],[-11,0]],color,'#fff1a6');}
   else if(i===4){strokeCircle(g,0,0,22,color,3);for(let k=0;k<3;k++){g.save();g.rotate(k*2*Math.PI/3);polygon(g,[[6,-8],[26,-6],[30,0],[26,6],[6,8]],'#255765',color);g.restore();}circle(g,0,0,9,color);}
   else if(i===5){for(let k=0;k<5;k++){g.save();g.rotate(k*2*Math.PI/5);polygon(g,[[-7,0],[-12,-22],[0,-29],[12,-22],[7,0]],'#572a44',color);g.restore();}strokeCircle(g,0,0,16,color,3);circle(g,0,0,8,'#fff0e8');}
   else{for(let k=0;k<8;k++){g.save();g.rotate(k*Math.PI/4);rounded(g,15,-6,15,12,2,'#665072');g.fillStyle=color;g.fillRect(24,-4,5,8);g.restore();}circle(g,0,0,23,'#30253d');strokeCircle(g,0,0,22,color,2);strokeCircle(g,0,0,15,'#dfccff',2);polygon(g,[[0,-13],[13,0],[0,13],[-13,0]],color,'#fff');}});
  frame('loot'+i,44,44,g=>{circle(g,0,0,19,color,.22);polygon(g,[[0,-11],[11,0],[0,11],[-11,0]],color,'#fff');});
 }
 frame('supply',48,48,g=>{rounded(g,-20,-16,40,32,5,'#204b42');strokeCircle(g,0,0,20,'#7cf9c1',2);g.fillStyle='#adffda';g.fillRect(-4,-12,8,24);g.fillRect(-12,-4,24,8);});
 frame('fx-ring',80,80,g=>{strokeCircle(g,0,0,37,'white',2);strokeCircle(g,0,0,30,'white',1,.45);});
 frame('fx-field',80,80,g=>{circle(g,0,0,38,'white',.23);strokeCircle(g,0,0,37,'white',2,.60);});
 frame('fx-line',40,12,g=>{rounded(g,-20,-5,40,10,3,'white');});
 frame('skill-turret',48,48,g=>{polygon(g,[[-19,-12],[0,-21],[19,-12],[19,12],[0,21],[-19,12]],'#526e7e','#d7f4fc');rounded(g,-2,-5,24,10,3,'#d9f8fa');circle(g,0,0,7,'#fff');});
 frame('fx-rift',80,80,g=>{circle(g,0,0,37,'white',.12);strokeCircle(g,0,0,37,'white',2,.6);polygon(g,[[-30,-23],[-6,-9],[-14,5],[28,27],[4,5],[15,-5]],'#e4c3ff','#fff');});
 frame('summon',44,44,g=>{polygon(g,[[-17,-11],[12,-15],[20,0],[12,15],[-17,11],[-13,0]],'#899faa','#eaffff');rounded(g,0,-4,20,8,2,'#d9f8fa');circle(g,0,0,5,'#fff');});
 frame('obstacle',272,272,g=>{const r=130;circle(g,0,0,r,'#1c3038');strokeCircle(g,0,0,r-3,'#3d555a',5);strokeCircle(g,0,0,r-13,'#627d7d',2);g.strokeStyle='#627d7d';g.lineWidth=2;g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4;g.moveTo(Math.cos(a)*r*.72,Math.sin(a)*r*.72);g.lineTo(Math.cos(a)*r*.92,Math.sin(a)*r*.92);}g.stroke();});
 for(const j of JOBS.slice(1)){frame('job-body-'+j.id,70,68,g=>paintJobBody(g,j));frame('job-turret-'+j.id,96,62,g=>paintJobTurret(g,j));}
 tex.refresh();
 // 400-unit repeating grid, no huge world texture. The grid is independent
 // of arena size; two variants share all other geometry and art.
 for(const dense of [true,false]){
  const t=scene.textures.createCanvas(dense?'core-grid-high':'core-grid-low',400,400)!;const g=t.context;
  g.fillStyle='rgba(24,48,57,.75)';for(let i=0;i<400;i+=dense?80:160){g.fillRect(i,0,1,400);g.fillRect(0,i,400,1);}
  g.fillStyle='rgba(36,72,83,.7)';g.fillRect(0,0,2,400);g.fillRect(0,0,400,2);t.refresh();
 }
}
