import {idle,normalize,type Command} from '../core/input';
import {touchVector} from './touch-vector';
export class Controls{
 keys=new Set<string>();mouse={x:0,y:0,active:false,down:false};move={x:0,y:0};aim={x:0,y:0};aimActive=false;private aimHeld=false;auto=false;enabled=false;private pendingAbility=false;
 requestAbility(){if(this.enabled)this.pendingAbility=true;}
 takeAbility(){const pending=this.pendingAbility;this.pendingAbility=false;return pending;}
 constructor(canvas:HTMLElement,private change:()=>void){
 window.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target instanceof HTMLElement&&e.target.closest('#attributePanel'))return;if(e.code==='Space'&&this.enabled&&!e.repeat){e.preventDefault();this.requestAbility();}if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){if(this.enabled)e.preventDefault();this.keys.add(e.code);}});
 window.addEventListener('keyup',e=>this.keys.delete(e.code));
 canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){this.mouse.x=e.clientX;this.mouse.y=e.clientY;this.mouse.active=true;}});
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0&&this.enabled){this.mouse={x:e.clientX,y:e.clientY,active:true,down:true};}});
 window.addEventListener('pointerup',()=>this.mouse.down=false);
 window.addEventListener('pointercancel',()=>this.clear());
 window.addEventListener('blur',()=>this.clear());
 window.addEventListener('resize',()=>this.clear());
 document.addEventListener('visibilitychange',()=>this.clear());
 this.pad('leftPad',false);this.pad('rightPad',true);
 }
 pad(id:string,right:boolean){const el=document.getElementById(id)!,dot=el.querySelector<HTMLElement>('.pad-dot')!;let pointer:number|null=null;
 const end=()=>{pointer=null;el.classList.remove('engaged');dot.style.transform='';if(right){this.aim={x:0,y:0};this.aimActive=false;this.aimHeld=false;}else this.move={x:0,y:0};};
 const update=(e:PointerEvent)=>{const b=el.getBoundingClientRect(),r=30;const v=touchVector(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
  dot.style.transform='translate('+v.x*r+'px,'+v.y*r+'px)';
  if(right){if(v.x||v.y){this.aim=v;this.aimActive=true;}}else this.move=v;
 };
 el.addEventListener('pointerdown',e=>{if(!this.enabled||pointer!==null||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();e.stopPropagation();pointer=e.pointerId;el.setPointerCapture(pointer);el.classList.add('engaged');if(right){this.aimHeld=true;this.mouse.active=false;this.mouse.down=false;}update(e);this.change();});
 el.addEventListener('pointermove',e=>{if(e.pointerId===pointer)update(e);});
 for(const n of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,e=>{if((e as PointerEvent).pointerId===pointer)end();});
 el.addEventListener('reset-control',()=>{if(pointer!==null&&el.hasPointerCapture(pointer))el.releasePointerCapture(pointer);end();});
 }
 clear(){this.pendingAbility=false;this.keys.clear();this.mouse.down=false;this.mouse.active=false;this.move={x:0,y:0};this.aim={x:0,y:0};this.aimActive=false;this.aimHeld=false;for(const id of ['leftPad','rightPad'])document.getElementById(id)?.dispatchEvent(new Event('reset-control'));}
 command(sx:number,sy:number,previous:number):Command{if(!this.enabled)return idle(previous);const k=this.keys;let x=this.move.x,y=this.move.y;x+=Number(k.has('KeyD')||k.has('ArrowRight'))-Number(k.has('KeyA')||k.has('ArrowLeft'));y+=Number(k.has('KeyS')||k.has('ArrowDown'))-Number(k.has('KeyW')||k.has('ArrowUp'));const m=normalize(x,y);let aim=previous;if(this.aimActive)aim=Math.atan2(this.aim.y,this.aim.x);else if(this.mouse.active)aim=Math.atan2(this.mouse.y-sy,this.mouse.x-sx);return {mx:m.x,my:m.y,aim,fire:this.auto||this.aimHeld||this.mouse.down};}
}
