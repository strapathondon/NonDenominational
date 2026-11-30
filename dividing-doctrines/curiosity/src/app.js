import { loadBook, label } from './content.js';
import { answer, chooseVariant, confirm, evaluate, toggleChoice, available } from './engine.js';
import { openProgress, STORAGE_KEY } from './state.js';
import { home, directory, category, reflection, reflections, startURL, reflectURL, readURL } from './pages.js';
import { reader, phaseFor, nextURL } from './reader.js';
import { esc, href, link, button, note, route } from './ui.js';
import { termBody } from './vocabulary.js';

const main=document.querySelector('main'), header=document.querySelector('header');
const notify=message=>{ document.querySelector('#notice').textContent=message; };
let storage;
try { storage=window.localStorage; } catch { storage=null; }
const progress=openProgress(storage,notify);
const drafts=new Map();
let book,current=null;

function dialog(title,body,action='') {
  const el=document.createElement('dialog');
  el.setAttribute('aria-labelledby','dialog-title');
  el.innerHTML='<div class="dialog-head"><h2 id="dialog-title">'+esc(title)+'</h2>'+button('close-dialog','Close','quiet')+'</div>'+body+action;
  const opener=document.activeElement;
  document.body.append(el);
  el.addEventListener('close',()=>{el.remove();if (opener?.isConnected) opener.focus();},{once:true});
  el.addEventListener('click',e=>{if(e.target===el){const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close();}});
  el.showModal();
}

function render(move=true) {
  const {page,parts}=route(location.hash);
  const set=book.categories.get(parts[0]), state=progress.state;
  const view=evaluate(book,state);
  const logo=book.manifest.brand.logo;
  const nav=[['','Field guide'],['topics','Topics'],['reflections','Reflections']];
  const active=['read','category','topics'].includes(page)?'topics':page.startsWith('reflection')?'reflections':page;
  header.innerHTML='<div class="wrap mast"><a class="brand" href="#/">'+(logo?'<img src="'+esc(new URL(logo,book.assetBase).href)+'" alt="">':'')+'<span>Dividing Doctrines</span></a><nav aria-label="Main">'+nav.map(([id,text])=>'<a href="'+href(id)+'" '+(active===id?'aria-current="page"':'')+'>'+text+'</a>').join('')+'</nav></div>';
  let html='',title='Field guide';
  current=null;
  if (!page) html=home(book,view,state);
  if (page==='topics') {title='The topic index'; html='<div class="wrap page">'+directory(book,view)+'</div>';}
  if (page==='category' && set) { title=set.title; html=category(book,view,state,set); }
  if (page==='reflections') {title='My reflections';html=reflections(book,view,state);}
  if (page==='reflection' && set) {
    title=set.title+' reflection';
    const mode=parts[1]==='guided'?'guided':'topic', dim=parts[2]==='all'?'':parts[2]||'';
    if (!dim || set.sections.some(s=>String(s.dimensionId??'supplement')===dim)) {
      html=reflection(book,view,state,set,mode,dim);
      if (mode==='guided' && !dim && (state.bookmark?.page!=='reflection' || state.bookmark.id!==set.id))
        progress.update(s=>{s.bookmark={page:'reflection',id:set.id};});
    }
  }
  if (page==='read' && set) {
    const row=view.rows.get(parts[1]), mode=parts[2]==='guided'?'guided':'topic', dim=parts[3]==='all'?'':parts[3]||'';
    if (row?.set===set && available(view,set.id,dim).includes(row)) {
      const phase=phaseFor(row,parts[4],state.asked);
      const ask=phase!=='offer' && !state.asked.includes(row.q.id);
      const mark=mode==='guided' && !dim && (state.bookmark?.qid!==row.q.id || state.bookmark?.page!=='read');
      if (ask || mark) progress.update(s=>{
        if (ask && !s.asked.includes(row.q.id)) s.asked.push(row.q.id);
        if (mark) s.bookmark={page:'read',id:set.id,qid:row.q.id};
      });
      current={row,mode,dim,phase};
      title=label(row.q)+' · '+set.title;
      html=reader(book,view,progress.state,row,mode,dim,phase,drafts.get(row.q.id)??row.choices);
    } else if (row?.set===set) {
      title='Path updated';
      html='<div class="wrap page narrow"><h1>This question is outside your current path.</h1><p>Your earlier responses are available in the category reflection.</p><div class="actions">'+link(startURL(view,set,mode),'Continue exploring','primary')+link(reflectURL(set.id,mode),'View reflection','secondary')+'</div></div>';
    }
  }
  if (!html) {title='Page unavailable';html='<div class="wrap page narrow"><h1>Page unavailable</h1>'+link(href('topics'),'Return to the topic index','primary')+'</div>';}
  main.innerHTML=html;
  document.title=title+' · Dividing Doctrines';
  if(move){main.focus({preventScroll:true});window.scrollTo(0,0);}
}
function go(url) {
  if(location.hash===url) render(); else location.hash=url;
}
document.addEventListener('click',event=>{
  if(event.target.closest('.skip-link')) {event.preventDefault();main.focus();return;}
  const el=event.target.closest('[data-action]');
  if(!el || !book) return;
  const action=el.dataset.action;
  if(action==='close-dialog') el.closest('dialog')?.close();
  if(action==='term') {
    const q=book.questions.get(el.dataset.question)?.q;
    const t=book.terms.get(el.dataset.term);
    const l=q?.vocabularyLinks?.find(l=>l.termId===t?.id && l.placement==='inline');
    if(t) dialog(t.term,termBody(book,t,l?.status));
    else if(q?.draftHover) dialog(q.draftHover.anchor,note(q.draftHover.status)+'<p>'+esc(q.draftHover.text)+'</p>');
  }
  if(action==='reset') dialog('Reset local progress?','<p>This clears all saved responses, answer history, clarifications and your reading place in this browser.</p>',
    '<div class="actions">'+button('close-dialog','Keep progress','secondary')+button('confirm-reset','Clear my progress','primary')+'</div>');
  if(action==='confirm-reset' && progress.reset()){el.closest('dialog').close(); drafts.clear(); render();notify('Local progress cleared.');}
  if(action==='skip') submit(true);
});
function submit(skipped) {
  if(!current) return;
  const {row,mode,dim}=current;
  const ids=skipped?[]:(drafts.get(row.q.id)??row.choices);
  try {
    progress.update(s=>answer(book,s,row.q.id,ids,skipped));
    drafts.delete(row.q.id);
    const updated=evaluate(book,progress.state);
    go(skipped?nextURL(updated,row,mode,dim):readURL(row,mode,dim,'saved'));
  } catch(error) {render(false);notify(error.message);}
}
document.addEventListener('submit',event=>{
  if(event.target.id==='response-form'){event.preventDefault();submit(false);}
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.name==='response' && current) {
    const {row}=current, next=toggleChoice(row.q,drafts.get(row.q.id)??row.choices,el.value);
    drafts.set(row.q.id,next);
    for(const input of el.form.elements.response) input.checked=next.includes(input.value);
    el.form.querySelector('[type=submit]').disabled=!next.length;
  }
  if(el.dataset.confirm) {
    try {progress.update(s=>confirm(book,s,el.dataset.confirm,el.checked)); render(false); main.querySelector('[data-confirm]')?.focus({preventScroll:true});}
    catch(error){render(false);notify(error.message);}
  }
  if(el.dataset.variant) {
    progress.update(s=>chooseVariant(book,s,el.dataset.set,el.dataset.variant,el.value||null));render(false);
    const control=main.querySelector('[data-variant]');if(control){control.closest('details').open=true;control.focus();}
  }
});
document.addEventListener('input',event=>{
  if(event.target.id!=='topic-search') return;
  const query=event.target.value.trim().toLowerCase();
  const rows=[...main.querySelectorAll('[data-filter]')];
  for(const row of rows) row.hidden=!row.dataset.filter.includes(query);
  const count=rows.filter(row=>!row.hidden).length;
  main.querySelector('#filter-result').textContent=query?(count?count+' matching '+(count===1?'category':'categories'):'No matching categories. Try a category or dimension name.'):'';
});
document.addEventListener('error',event=>{
  const img=event.target;
  if(img.tagName!=='IMG') return;
  (img.closest('.folio,.thumbnail,.category-plate') || img).hidden=true;
},true);

try {
  book=await loadBook();
  for(const [key,value] of Object.entries(book.palette?.colors||{})) if(/^#[0-9a-f]{6}$/i.test(value)) document.documentElement.style.setProperty('--'+key,value);
  render(false);
  window.addEventListener('hashchange',()=>render());
  window.addEventListener('storage',event=>{
    if(event.key===STORAGE_KEY || event.key===null){progress.refresh();drafts.clear();render(false);}
  });
} catch(error) {
  main.innerHTML='<div class="wrap page"><h1>The field guide could not open.</h1><p>Reload this page to try again.</p></div>';
  console.error(error);
}
