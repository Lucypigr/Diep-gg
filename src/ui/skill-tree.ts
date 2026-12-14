import {BUILDS,FAMILIES,FAMILY_NAMES,SKILLS,SKILL_MAP,canBuy,spent,tierCount,compatibility,type Family,type Skill} from '../core/skills';
import type {Tank} from '../core/world';
import {job} from '../core/jobs';

const colors:Record<Family,string>={ballistic:'#69f2ce',explosive:'#ffac77',precision:'#b8adff',defense:'#80c8ff',transition:'#bfd0d6'};
// Procedural, shared geometry; the numbered glyph and radial pips identify each distinct node.
function icon(s:Skill){const c=colors[s.family];return '<svg class="skill-icon" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2 36 11 36 29 20 38 4 29 4 11Z" fill="#10232d" stroke="'+c+'" stroke-width="'+(s.index===12?2.5:1)+'"/><text x="20" y="24" fill="'+c+'" font-size="18" text-anchor="middle">'+s.icon+'</text><text x="20" y="34" fill="'+c+'" font-size="7" text-anchor="middle">'+String(s.index).padStart(2,'0')+'</text></svg>';}
let family:Exclude<Family,'transition'>='ballistic',selected:string|undefined;
export function renderSkillTree(modal:HTMLElement,t:Tank,purchase:(id:string)=>boolean,resume:()=>void,labBuild?:(id:string)=>void){
 const p=t.progress,j=job(t.job);
 const status=(s:Skill)=>p.skills.has(s.id)?'owned':canBuy(p,s.id)?'available':'locked';
 const node=(s:Skill)=>'<button class="skill-node '+status(s)+(s.index===12?' keystone':'')+'" data-skill="'+s.id+'" data-status="'+status(s)+'" aria-label="'+s.name+'" aria-pressed="'+(selected===s.id)+'">'+icon(s)+'<b>'+s.name+'</b><small>'+(p.skills.has(s.id)?'已購買':s.cost+' 點')+(s.index===12?' · 關鍵':'')+'</small></button>';
 modal.innerHTML='<div class="skill-heading"><div><div class="eyebrow">BUILD TERMINAL</div><h2>自由構築技能樹</h2></div><div class="skill-budget"><strong id="skillRemaining">'+p.points+'</strong> 點剩餘<small>已使用 '+spent(p)+' / '+p.earned+'（上限 39）</small></div></div><div class="skill-tabs" role="group" aria-label="技能系別">'+FAMILIES.map(f=>'<button data-family="'+f+'" style="--family:'+colors[f]+'" aria-pressed="'+(family===f)+'">'+FAMILY_NAMES[f]+'</button>').join('')+'</div><div class="skill-scroll">'+[1,2,3].map(tier=>'<section class="skill-tier" style="--family:'+colors[family]+'"><div class="tier-label">第 '+tier+' 層 · '+(tier===1?'自由購買':'前層 '+tierCount(p,family,tier-1)+' / 2')+'</div><div class="skill-nodes">'+SKILLS.filter(s=>s.family===family&&s.tier===tier).map(node).join('')+'</div></section>').join('')+'<section class="skill-transition"><small>過渡機動 · M06 整合</small>'+node(SKILL_MAP.get('light')!)+'</section>'+(labBuild?'<div class="build-presets"><b>隔離測試構築</b>'+BUILDS.map(b=>'<button data-build="'+b.id+'">'+b.name+'</button>').join('')+'</div>':'')+'</div><div class="skill-detail" id="skillDetails" aria-live="polite"></div><div class="foot skill-foot"><button class="primary" id="confirmSkill" disabled>確認購買</button><button id="resume">返回戰場</button></div>';
 const detail=modal.querySelector<HTMLElement>('#skillDetails')!,confirm=modal.querySelector<HTMLButtonElement>('#confirmSkill')!;
 const show=()=>{const s=selected?SKILL_MAP.get(selected):undefined;modal.querySelectorAll<HTMLElement>('[data-skill]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skill===selected)));confirm.disabled=!s||!canBuy(p,s.id);
 if(!s){detail.textContent='選取節點以查看詳細效果、解鎖條件與武器相容性。';return;}
 detail.innerHTML='<b>'+s.name+' · '+s.cost+' 點'+(s.index===12?' · 關鍵天賦':'')+'</b><span>'+s.desc+'</span><small>'+(s.tier===1?'無前置條件':'前層至少2節點（'+tierCount(p,s.family,s.tier-1)+'/2）')+' · '+(p.skills.has(s.id)?'已購買':canBuy(p,s.id)?'可購買':'尚未解鎖／點數不足')+'</small><small>'+compatibility(s,j.weapon,j.ability,p)+'</small>';};
 show();
 modal.querySelectorAll<HTMLButtonElement>('[data-family]').forEach(b=>b.onclick=()=>{family=b.dataset.family as typeof family;selected=undefined;renderSkillTree(modal,t,purchase,resume,labBuild);});
 modal.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach(b=>b.onclick=()=>{selected=b.dataset.skill;show();});
 modal.querySelectorAll<HTMLButtonElement>('[data-build]').forEach(b=>b.onclick=()=>labBuild?.(b.dataset.build!));
 confirm.onclick=()=>{if(selected&&purchase(selected)){const top=modal.querySelector('.skill-scroll')!.scrollTop;renderSkillTree(modal,t,purchase,resume,labBuild);modal.querySelector('.skill-scroll')!.scrollTop=top;}};
 modal.querySelector<HTMLButtonElement>('#resume')!.onclick=resume;
}
