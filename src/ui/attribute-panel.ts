import {ATTRIBUTES,ATTRIBUTE_CAP,canInvest,type AttributeId} from '../core/attributes';
import type {Tank} from '../core/world';
import {attributePreview} from './attribute-preview';

const previewHint='目前 → 下一級（基礎數值）';
export class AttributePanel {
 private entries=new Map<AttributeId,{button:HTMLButtonElement;level:HTMLElement;progress:HTMLElement;value:HTMLElement;detail:HTMLElement}>();
 private lastStats:Tank['stats']|undefined;
 private feedback:HTMLElement;
 constructor(readonly root:HTMLElement,spend:(id:AttributeId)=>boolean){
  root.innerHTML='<div class="attribute-head-wrap"><div class="attribute-head"><b>機體強化</b><span id="attributeRemaining"></span><button id="attributeClose" aria-label="收合屬性面板">收合</button></div><div class="attribute-feedback" aria-live="polite">'+previewHint+'</div></div><div class="attribute-grid"></div>';
  this.feedback=root.querySelector('.attribute-feedback')!;
  const grid=root.querySelector('.attribute-grid')!;
  for(const a of ATTRIBUTES){
   const row=document.createElement('div');row.className='attribute-row';
   row.innerHTML='<div class="attribute-info"><div class="attribute-title"><span>'+a.name+'</span><span class="attribute-level">0/8</span></div><span class="attribute-value"></span><small class="attribute-detail"></small><span class="attribute-progress" role="progressbar" aria-label="'+a.name+'" aria-valuemin="0" aria-valuemax="8">'+Array.from({length:8},()=>'<i></i>').join('')+'</span></div><button data-attribute="'+a.id+'" aria-label="增加'+a.name+'" title="'+a.description+'" aria-description="'+a.description+'">+</button>';
   row.title=a.description;grid.append(row);const button=row.querySelector('button')!,value=row.querySelector<HTMLElement>('.attribute-value')!,detail=row.querySelector<HTMLElement>('.attribute-detail')!;
   button.onclick=e=>{const previous=value.textContent;if(spend(a.id)){this.feedback.textContent='已強化 '+a.name+'：'+previous;this.feedback.classList.add('confirmed');}if(e.detail>0)button.blur();};
   this.entries.set(a.id,{button,level:row.querySelector('.attribute-level')!,progress:row.querySelector('.attribute-progress')!,value,detail});
  }
  root.querySelector<HTMLButtonElement>('#attributeClose')!.onclick=()=>this.setOpen(false);
  for(const event of ['pointerdown','pointermove','touchstart'])root.addEventListener(event,e=>e.stopPropagation());
 }
 setOpen(open:boolean){this.root.hidden=!open;document.getElementById('skills')?.setAttribute('aria-expanded',String(open));if(!open){this.feedback.textContent=previewHint;this.feedback.classList.remove('confirmed');this.lastStats=undefined;}}
 toggle(){this.setOpen(this.root.hidden);}
 refresh(t:Tank){if(this.root.hidden)return;const p=t.progress;const label=this.root.querySelector('#attributeRemaining')!;label.textContent='剩餘 '+p.points+' 點';
  const changed=this.lastStats!==t.stats;this.lastStats=t.stats;
  for(const a of ATTRIBUTES){const e=this.entries.get(a.id)!,level=p.attributes[a.id];e.level.textContent=level+'/'+ATTRIBUTE_CAP;e.button.disabled=!t.alive||!canInvest(p,a.id);
   if(changed){const v=attributePreview(t,a.id);e.value.textContent=v.maxed?'已滿級 · '+v.text:v.text;e.detail.textContent=v.detail;e.progress.setAttribute('aria-valuenow',String(level));for(let i=0;i<ATTRIBUTE_CAP;i++)e.progress.children[i].classList.toggle('filled',i<level);}
  }
 }
}
