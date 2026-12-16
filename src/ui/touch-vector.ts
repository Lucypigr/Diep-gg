// Smaller dead zone and a short throw. Touching a direction in the broad
// region immediately provides input, without first dragging from its center.
export const TOUCH_DEAD_ZONE=6, TOUCH_FULL_RADIUS=30;
export function touchVector(dx:number,dy:number){
 const distance=Math.hypot(dx,dy);
 if(distance<=TOUCH_DEAD_ZONE)return {x:0,y:0};
 const power=Math.min(1,(distance-TOUCH_DEAD_ZONE)/(TOUCH_FULL_RADIUS-TOUCH_DEAD_ZONE));
 return {x:dx/distance*power,y:dy/distance*power};
}
