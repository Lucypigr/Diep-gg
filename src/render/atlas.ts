import Phaser from 'phaser';
import {RESOURCES,ZONES} from '../core/config';
export const ATLAS='core-arena-atlas';
export const COLORS=[0x69f2ce,0xe18f63,0xffc76e,0xaa9bda,0x79afd9,0xdc899a] as const;
export const colorIndex=(id:number,player:boolean)=>player?0:1+id%5;
const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0');
type Painter=(ctx:CanvasRenderingContext2D)=>void;
function circle(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string,alpha=1){ctx.globalAlpha=alpha;ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
function strokeCircle(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,width=2,alpha=1){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
function rounded(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,color:string){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function polygon(ctx:CanvasRenderingContext2D,points:number[][],fill:string,stroke?:string){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}}
// Shared 1024-square atlas; original vector art is drawn only once at boot.
// Gutter preserves linear filtering between frames. Future weapons/units can add frames.
export function makeAtlas(scene:Phaser.Scene){
 if(scene.textures.exists(ATLAS))return;
 const tex=scene.textures.createCanvas(ATLAS,1024,1024)!;const ctx=tex.context;
 let x=2,y=2,row=0;
 const frame=(name:string,w:number,h:number,fn:Painter)=>{if(x+w+2>1024){x=2;y+=row+4;row=0;}if(y+h+2>1024)throw new Error('Arena atlas capacity');tex.add(name,0,x,y,w,h);ctx.save();ctx.translate(x+w/2,y+h/2);fn(ctx);ctx.restore();x+=w+4;row=Math.max(row,h);};
 frame('white',4,4,c=>{c.fillStyle='white';c.fillRect(-2,-2,4,4);});
 for(const color of new Set([...ZONES.map(z=>z.color),...COLORS,...RESOURCES.map(r=>r.color),0x84594c,0x091014]))frame('solid'+color,4,4,c=>{c.fillStyle=hex(color);c.fillRect(-2,-2,4,4);});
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
 frame('obstacle',272,272,g=>{const r=130;circle(g,0,0,r,'#1c3038');strokeCircle(g,0,0,r-3,'#3d555a',5);strokeCircle(g,0,0,r-13,'#627d7d',2);g.strokeStyle='#627d7d';g.lineWidth=2;g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4;g.moveTo(Math.cos(a)*r*.72,Math.sin(a)*r*.72);g.lineTo(Math.cos(a)*r*.92,Math.sin(a)*r*.92);}g.stroke();});
 tex.refresh();
 // 400-unit repeating grid, no huge world texture. The grid is independent
 // of arena size; two variants share all other geometry and art.
 for(const dense of [true,false]){
  const t=scene.textures.createCanvas(dense?'core-grid-high':'core-grid-low',400,400)!;const g=t.context;
  g.fillStyle='rgba(24,48,57,.75)';for(let i=0;i<400;i+=dense?80:160){g.fillRect(i,0,1,400);g.fillRect(0,i,400,1);}
  g.fillStyle='rgba(36,72,83,.7)';g.fillRect(0,0,2,400);g.fillRect(0,0,400,2);t.refresh();
 }
}
