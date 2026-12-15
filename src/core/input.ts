export type Command={mx:number,my:number,aim:number,fire:boolean,ability?:boolean;skillAbility?:import("./advanced-skills").ActiveSkill|'rewind'};
export const idle=(aim=0):Command=>({mx:0,my:0,aim,fire:false});
export function normalize(x:number,y:number){const m=Math.max(1,Math.hypot(x,y));return {x:x/m,y:y/m};}
