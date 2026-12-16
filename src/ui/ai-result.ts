import {ATTRIBUTES} from '../core/attributes';
import type {World,Tank} from '../core/world';
import {FAMILY_NAMES,SKILL_MAP} from '../core/skills';
import {MUTATION_MAP} from '../core/mutations';
import {DIFFICULTY_LABEL,PERSONALITY_LABEL} from '../core/ai';
import {STRATEGY_MAP} from '../core/ai-build';
import {buildReport} from '../core/ai-report';
import {job} from '../core/jobs';
const escape=(v:unknown)=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function opponentResult(w:World,t:Tank|undefined,label:string){
 if(!t||t===w.player)return '';
 const d=buildReport(t,w.time,t.deathRank??w.rankings().indexOf(t)+1),names=(ids:string[],map:Map<string,{name:string}>)=>ids.map(id=>escape(map.get(id)?.name??id)).join('、')||'尚無';
 const primary=d.growth==='attributes'?ATTRIBUTES.filter(a=>d.attributes[a.id]>0).sort((a,b)=>d.attributes[b.id]-d.attributes[a.id]).map(a=>a.name+' '+d.attributes[a.id]+'/8').join(' / ')||'尚未配點':d.points.filter(p=>p.points>0).slice(0,2).map(p=>FAMILY_NAMES[p.family]+' '+p.points+' 點').join(' / ')||'尚未配點';
 return '<section class="opponent-result" aria-label="AI構築情報"><div class="eyebrow">'+escape(label)+' // 機體情報</div><h3>'+escape(t.name)+' <span>'+escape(job(t.job).name)+'</span></h3><p>'+DIFFICULTY_LABEL[d.difficulty]+' · '+PERSONALITY_LABEL[d.personality]+' · '+escape(STRATEGY_MAP.get(d.strategy)?.name??'發展中')+'</p><dl><dt>主要投資</dt><dd>'+primary+'</dd>'+(d.growth==='legacy'?'<dt>融合天賦</dt><dd>'+names(d.fusions,SKILL_MAP)+'</dd>':'')+'<dt>變異</dt><dd>'+names(d.mutations,MUTATION_MAP)+'</dd><dt>戰績</dt><dd>Lv.'+d.level+'　擊殺 '+d.kills+'　傷害 '+d.damage+'　生存 '+Math.floor(d.survival)+' 秒</dd></dl></section>';
}
