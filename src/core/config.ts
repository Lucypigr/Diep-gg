export const CONFIG={size:4800,step:1/60,aiCount:5,resourceCount:190,bulletCap:1300,lootCap:400,respawn:9,cell:160,collect:36};
export const RESOURCES=[
 {name:'能量晶片',xp:10,hp:18,r:17,color:0x53dfce},
 {name:'能量碎礦',xp:30,hp:38,r:24,color:0xf6b85c},
 {name:'充能晶石',xp:100,hp:90,r:32,color:0xc29bff}
] as const;
export const OBSTACLES=[{x:850,y:950,r:100},{x:1600,y:600,r:125},{x:2600,y:1500,r:105},{x:3250,y:3200,r:130},{x:1100,y:3200,r:110},{x:3900,y:1150,r:110},{x:3500,y:4200,r:105},{x:2250,y:3900,r:100}];
export type Vec={x:number,y:number};
export const dist2=(a:Vec,b:Vec)=>(a.x-b.x)**2+(a.y-b.y)**2;
export const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export function randomSeed(seed:number){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
