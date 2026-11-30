import { label, sectionKey } from './content.js';
import { adjacent, available, clarifications, summary } from './engine.js';
import { readURL, reflectURL, startURL } from './pages.js';
import { esc, href, button, link, detail, note, reading, paras, crumbs } from './ui.js';
import { linkedTerms, promptMarkup } from './vocabulary.js';

export function nextURL(view,row,mode,dimension) {
  const next=adjacent(view,row.q.id,1,dimension);
  return next?readURL(next,mode,dimension):reflectURL(row.set.id,mode,dimension);
}
export function phaseFor(row,requested,asked) {
  if (requested==='edit') return 'edit';
  if (row.choices.length && requested!=='open') return 'saved';
  if (row.kind==='optional' && requested!=='open' && !asked.includes(row.q.id)) return 'offer';
  return 'edit';
}
function previousAnswers(book,view,q) {
  const rows=(q.reviewPriorAnswers||[]).map(id=>view.rows.get(id)).filter(r=>r?.choices.length);
  if (!rows.length) return '';
  return detail('Review relevant earlier responses', rows.map(r=>'<article><small>'+esc(label(r.q))+'</small><p>'+esc(r.q.prompt)+'</p><ul>'+r.q.choices.filter(c=>r.choices.includes(c.id)).map(c=>'<li>'+esc(c.text)+'</li>').join('')+'</ul>'+link(readURL(r,'topic','','edit'),'Revisit this response','text-link')+'</article>').join(''));
}
export function afterAnswer(book,view,row,mode,dimension) {
  const {q,section}=row;
  const next=adjacent(view,q.id,1,dimension);
  const clarification=Object.entries(clarifications).filter(([,spec])=>spec.source===q.id && spec.text && spec.choices.some(id=>row.choices.includes(id))).map(([key,spec])=>
    '<label class="clarify"><input type="checkbox" data-confirm="'+esc(key)+'" '+(view.confirmed.has(key)?'checked':'')+'> '+esc(spec.text)+'</label>').join('');
  return '<section class="saved-panel"><p class="eyebrow">Response saved</p><ul>'+q.choices.filter(c=>row.choices.includes(c.id)).map(c=>'<li>'+esc(c.text)+'</li>').join('')+'</ul>'+
    link(readURL(row,mode,dimension,'edit'),'Revise response','text-link')+'</section>'+clarification+
    linkedTerms(book,q,'after_answer','After your response')+(reading(section)?detail('Further reading',reading(section)):'')+
    '<div class="actions">'+link(nextURL(view,row,mode,dimension),next?'Continue':'View reflection','primary')+'</div>';
}
function selectionForm(q,draft) {
  const multiple=q.selection==='multiple';
  const short=q.choices.length<=6 && q.choices.every(c=>c.text.length<110);
  const choices=q.choices.map(c=>'<label class="choice"><input type="'+(multiple?'checkbox':'radio')+'" name="response" value="'+esc(c.id)+'" '+(draft.includes(c.id)?'checked':'')+'><span class="choice-letter" aria-hidden="true">'+esc(c.label)+'</span><span class="choice-text">'+esc(c.text)+(c.status?' '+note(c.status):'')+'</span></label>').join('');
  return '<form id="response-form"><fieldset><legend>'+(multiple?'Select all that apply.':'Select one response.')+'</legend><div class="choices '+(short?'short':'')+'">'+choices+'</div></fieldset>'+
    '<div class="actions"><button class="primary" type="submit" '+(!draft.length?'disabled':'')+'>Save response</button>'+button('skip','Skip for now','quiet')+'</div></form>';
}
export function reader(book,view,state,row,mode,dimension,phase,draft) {
  const {q,set,section}=row, stats=summary(view.bySet.get(set.id));
  const prev=adjacent(view,q.id,-1,dimension);
  let interaction='';
  if (phase==='saved') interaction=afterAnswer(book,view,row,mode,dimension);
  else if (phase==='offer') interaction='<p>This optional question explores the topic further.</p><div class="actions">'+link(readURL(row,mode,dimension,'open'),'Explore this question','primary')+button('skip','Pass for now','quiet')+'</div>';
  else interaction=selectionForm(q,draft);
  const editorial=q.editorialReview?detail('Editorial note · needs attention',paras([q.editorialReview.reason,q.editorialReview.workingBankPrompt].filter(Boolean))):'';
  const rail='<aside class="reader-rail"><p class="eyebrow">'+(mode==='guided'?'Guided exploration':'Topical exploration')+'</p><h2>'+link(href('category',set.id),set.title)+'</h2><p>'+esc(set.plainLanguageTitle)+'</p><div class="progress-label">'+stats.answered.length+' of '+stats.eligible+' currently available questions answered</div>'+
    '<details class="rail-index" open><summary>In this category</summary><ol>'+set.sections.map(s=>'<li '+(s===section?'class="current"':'')+'>'+link(startURL(view,set,'topic',sectionKey(s)),s.title)+'</li>').join('')+'</ol></details>'+
    link(reflectURL(set.id,mode),'Category reflection','text-link')+'</aside>';
  return '<div class="wrap page">'+crumbs(['Topics',href('topics')],[set.title,href('category',set.id)],[label(q)])+
    '<div class="reader-layout"><article class="question"><div class="question-meta"><span>'+esc(label(q))+'</span><span>'+esc(section.title)+'</span>'+note(set.edition.includes('draft')?'Draft':set.edition)+(section.status?note(section.status):'')+(row.recommended?note('Recommended'):'')+(row.kind==='optional'?note('Optional'):'')+'</div>'+
    '<h1>'+promptMarkup(book,q)+'</h1>'+paras(q.helpText)+previousAnswers(book,view,q)+
    linkedTerms(book,q,'sidebar','Contextual vocabulary')+interaction+editorial+
    '<nav class="reader-back" aria-label="Question navigation">'+(prev?link(readURL(prev,mode,dimension),'Previous question','text-link'):link(href('category',set.id),'Category overview','text-link'))+
    link(reflectURL(set.id,mode,dimension),'Pause and reflect','text-link')+'</nav></article>'+rail+'</div></div>';
}
