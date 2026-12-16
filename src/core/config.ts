export const CONFIG={size:4800,step:1/60,aiCount:49,resourceCount:440,bulletCap:1300,lootCap:600,respawn:9,cell:160,collect:36,matchSeconds:25*60,radarRange:750,deathDropBase:10,deathDropRatio:.15,deathDropCap:160,spawnSpacing:460,decisionInterval:.28};
export const RESOURCES=[
 {name:'能量晶片',xp:10,hp:18,r:17,color:0x53dfce},
 {name:'能量碎礦',xp:30,hp:38,r:24,color:0xf6b85c},
 {name:'充能晶石',xp:100,hp:90,r:32,color:0xc29bff}
] as const;
export const OBSTACLES=[{x:850,y:950,r:100},{x:1600,y:600,r:125},{x:2600,y:1500,r:105},{x:3250,y:3200,r:130},{x:1100,y:3200,r:110},{x:3900,y:1150,r:110},{x:3500,y:4200,r:105},{x:2250,y:3900,r:100}];
export const ZONES=[
 {name:'外圍採集區',edge:0,share:.30,weights:[.86,.13,.01],color:0x274a48,respawn:9},
 {name:'資源競爭區',edge:.13,share:.32,weights:[.70,.25,.05],color:0x315260,respawn:8},
 {name:'高價資源區',edge:.29,share:.25,weights:[.46,.40,.14],color:0x56475f,respawn:7},
 {name:'中央交戰區',edge:.41,share:.13,weights:[.30,.44,.26],color:0x654344,respawn:6}
] as const;
export type Vec={x:number,y:number};
export const dist2=(a:Vec,b:Vec)=>(a.x-b.x)**2+(a.y-b.y)**2;
export const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export function zoneAt(p:Vec,size=CONFIG.size){const edge=Math.min(p.x,p.y,size-p.x,size-p.y)/size;return edge>=ZONES[3].edge?3:edge>=ZONES[2].edge?2:edge>=ZONES[1].edge?1:0;}
export function randomSeed(seed:number){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}

// M09: special objects are not part of normal resource respawn tables.
export const SPECIAL_RESOURCES=[
 {name:'黃金能源',xp:250,hp:135,r:26,color:0xffdd65},
 {name:'游離核心',xp:150,hp:82,r:22,color:0x78f4ff},
 {name:'防禦晶簇',xp:350,hp:240,r:34,color:0xf493a8},
 {name:'巨型古代核心',xp:1000,hp:2000,r:56,color:0xefb5ff},
] as const;
export const ALL_RESOURCES=[...RESOURCES,...SPECIAL_RESOURCES] as const;
