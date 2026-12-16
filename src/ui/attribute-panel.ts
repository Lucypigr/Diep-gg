import {ATTRIBUTES,ATTRIBUTE_CAP,canInvest,type AttributeId} from '../core/attributes';
import type {Tank} from '../core/world';
export class AttributePanel {
 private entries=new Map<AttributeId,{button:HTMLButtonElement;level:HTMLElement;progress:HTMLElement}>();
 constructor(readonly root:HTMLElement,spend:(id:AttributeId)=>void){
  root.innerHTML='<div class="attribute-head"><b>機體強化</b><span id="attributeRemaining"></span><button id="attributeClose" aria-label="收合屬性面板">收合</button></div><div class="attribute-grid"></div>';
  const grid=root.querySelector('.attribute-grid')!;
  for(const a of ATTRIBUTES){
   const row=document.createElement('div');row.className='attribute-row';
   row.innerHTML='<div class="attribute-info"><span>'+a.name+'</span><small>'+a.unit+'</small><span class="attribute-progress" role="progressbar" aria-label="'+a.name+'" aria-valuemin="0" aria-valuemax="8">'+Array.from({length:8},()=>'<i></i>').join('')+'</span></div><span class="attribute-level">0/8</span><button data-attribute="'+a.id+'" aria-label="增加'+a.name+'" title="'+a.description+'" aria-description="'+a.description+'">+</button>';
   row.title=a.description;grid.append(row);const button=row.querySelector('button')!;button.onclick=e=>{spend(a.id);if(e.detail>0)button.blur();};
   this.entries.set(a.id,{button,level:row.querySelector('.attribute-level')!,progress:row.querySelector('.attribute-progress')!});
  }
  root.querySelector<HTMLButtonElement>('#attributeClose')!.onclick=()=>this.setOpen(false);
  // Do not dispatch pointer input through the battlefield or its joystick surface.
  for(const event of ['pointerdown','pointermove','touchstart'])root.addEventListener(event,e=>e.stopPropagation());
 }
 setOpen(open:boolean){this.root.hidden=!open;document.getElementById('skills')?.setAttribute('aria-expanded',String(open));}
 toggle(){this.setOpen(this.root.hidden);}
 refresh(t:Tank){if(this.root.hidden)return;const p=t.progress;const label=this.root.querySelector('#attributeRemaining')!;label.textContent='剩餘 '+p.points+' 點';
  for(const a of ATTRIBUTES){const e=this.entries.get(a.id)!,level=p.attributes[a.id];e.level.textContent=level+'/'+ATTRIBUTE_CAP;e.button.disabled=!t.alive||!canInvest(p,a.id);e.progress.setAttribute('aria-valuenow',String(level));for(let i=0;i<ATTRIBUTE_CAP;i++)e.progress.children[i].classList.toggle('filled',i<level);}
 }
}
