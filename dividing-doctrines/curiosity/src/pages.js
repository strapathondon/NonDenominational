import { artwork, label, sectionKey } from './content.js';
import { available, summary } from './engine.js';
import { glossary } from './vocabulary.js';
import { esc, href, link, button, crumbs, detail, note, paras, reading } from './ui.js';

export const readURL = (row,mode='topic',dimension='',phase='view') => href('read',row.set.id,row.q.id,mode,dimension||'all',phase);
export const reflectURL = (id,mode='topic',dimension='') => href('reflection',id,mode,dimension||'all');
export function startURL(view,set,mode='topic',dimension='') {
  const rows = available(view,set.id,dimension);
  const row = rows.find(r=>!r.choices.length && !r.skipped) || rows[0];
  return row ? readURL(row,mode,dimension) : reflectURL(set.id,mode,dimension);
}
export function guidedURL(book,view,state) {
  if (state.bookmark) {
    const {page,id,qid}=state.bookmark;
    if (page==='reflection' && book.categories.has(id)) return reflectURL(id,'guided');
    const r=view.rows.get(qid);
    if (r && r.set.id===id && r.kind!=='inactive') return readURL(r,'guided');
    if (book.categories.has(id)) return startURL(view,book.categories.get(id),'guided');
  }
  return startURL(view,book.sets[0],'guided');
}

export function home(book,view,state) {
  const ref=book.sets.find(s=>book.manifest.categories[s.id].visualReference && artwork(book,s.id));
  const art=ref && artwork(book,ref.id);
  const figure=art ? '<a class="folio" href="'+href('category',ref.id)+'" aria-label="Explore '+esc(ref.title)+'"><div class="folio-mount"><img src="'+esc(art.url)+'" width="1254" height="1254" alt="'+esc(ref.title+', '+art.concept)+'"></div><div class="folio-caption"><span>'+esc(art.concept)+'</span><span>Explore topic</span></div></a>' : '';
  return '<div class="wrap"><section class="hero '+(figure?'':'text-only')+'"><div class="hero-copy"><p class="eyebrow"><span class="red-rule"></span>Curiosity</p><h1>A field guide to <em>Christian doctrine.</em></h1><p class="intro">Examine your convictions, consider how other Christians answer, and discover questions you have yet to ask.</p><div class="actions">'+link(guidedURL(book,view,state),state.bookmark?'Resume guided exploration':'Begin guided exploration','primary')+link(href('topics'),'Browse topics','secondary')+'</div></div>'+figure+'</section>'+directory(book,view,true)+'</div>';
}

export function directory(book,view,compact=false) {
  const sets=compact?book.sets.slice(0,3):book.sets;
  const n=book.sets.length;
  const dims=book.sets.flatMap(s=>s.sections).filter(t=>t.dimensionId!=null).length;
  const heading=compact?'<h2>The topic index</h2>':'<h1>The topic index</h1>';
  return '<section class="index-section '+(compact?'compact':'')+'"><div class="index-head"><div><p class="eyebrow">Topical exploration</p>'+heading+'<p class="muted">'+n+' categories · '+dims+' doctrinal dimensions</p></div>'+
    (compact?link(href('topics'),'View all '+n+' categories','text-link'):'<label class="search">Find a topic<input type="search" id="topic-search" placeholder="Category or dimension"></label>')+'</div>'+
    '<div id="topic-rows">'+sets.map(s=>directoryRow(book,view,s)).join('')+'</div><p id="filter-result" role="status"></p></section>';
}
function directoryRow(book,view,set) {
  const art=artwork(book,set.id), url=href('category',set.id);
  const count=summary(view.bySet.get(set.id)).answered.length;
  const featured=book.questions.get(set.featuredQuestionId)?.q;
  const filter=[set.id,set.title,set.plainLanguageTitle,...set.sections.map(t=>t.title)].join(' ').toLowerCase();
  return '<article class="index-row" data-filter="'+esc(filter)+'"><div class="category-identity">'+
    (art?'<a href="'+url+'" class="thumbnail" tabindex="-1" aria-hidden="true"><img loading="lazy" alt="" src="'+esc(art.url)+'"></a>':'')+
    '<div><a class="category-name" href="'+url+'">'+esc(set.title)+'</a><p>'+esc(set.plainLanguageTitle)+'</p></div></div>'+
    '<div class="row-vocab">'+glossary(book,set.vocabulary)+'</div><div class="row-explore">'+
    (featured?'<blockquote>'+esc(featured.prompt)+'</blockquote>':'')+link(url,'Explore questions','text-link')+
    '<small>'+(count?count+' answered':set.sections.length+' sections')+'</small></div></article>';
}
export function category(book,view,state,set) {
  const rows=view.bySet.get(set.id), stats=summary(rows), art=artwork(book,set.id);
  const spot=book.questions.get(set.featuredQuestionId)?.q;
  const visual=art?'<figure class="category-plate"><img src="'+esc(art.url)+'" alt="'+esc(art.concept || set.title)+'"></figure>':'';
  return '<div class="wrap page">'+crumbs(['Topic index',href('topics')],[set.id])+
    '<section class="category-intro '+(art?'with-plate':'')+'"><div><p class="eyebrow">Curiosity · '+esc(set.id)+'</p><h1>'+esc(set.title)+'</h1><p class="subtitle">'+esc(set.plainLanguageTitle)+'</p>'+
    '<p class="muted">'+set.sections.length+' sections · '+stats.answered.length+' answered</p>'+
    (spot?'<blockquote>'+esc(spot.prompt)+'</blockquote>':'')+'<div class="actions">'+link(startURL(view,set),stats.answered.length?'Continue this category':'Begin this category','primary')+link(reflectURL(set.id),'View reflection','secondary')+'</div></div>'+visual+'</section>'+
    '<div class="section-columns"><section><h2>Explore a dimension</h2><ul class="dimension-list">'+set.sections.map(section=>{
      const key=sectionKey(section), scoped=available(view,set.id,key);
      return '<li>'+link(startURL(view,set,'topic',key),section.title)+'<small>'+scoped.filter(r=>r.choices.length).length+' answered</small></li>';
    }).join('')+'</ul></section><aside><h2>Before you begin</h2>'+glossary(book,set.vocabulary)+variants(set,state)+'</aside></div></div>';
}
function variants(set,state) {
  return (set.variantGroups||[]).map(g=>{
    const current=Object.hasOwn(state.variants,g.id)?state.variants[g.id]:g.selected;
    const control='variant-'+esc(g.id);
    return detail('Editorial preview · '+g.id,'<p>'+esc(g.status.replaceAll('_',' '))+'. Choose a formulation to preview.</p><label for="'+control+'">Formulation</label><select id="'+control+'" data-variant="'+esc(g.id)+'" data-set="'+esc(set.id)+'"><option value="">Neither formulation</option>'+g.members.map(id=>'<option '+(id===current?'selected':'')+' value="'+esc(id)+'">'+esc(id)+'</option>').join('')+'</select>');
  }).join('');
}
function responseLine(row,ids) {
  return '<ul class="recorded">'+row.q.choices.filter(c=>ids.includes(c.id)).map(c=>'<li>'+esc(c.text)+'</li>').join('')+'</ul>';
}
export function reflection(book,view,state,set,mode,dimension) {
  const rows=view.bySet.get(set.id).filter(r=>!dimension || sectionKey(r.section)===dimension);
  const stats=summary(rows);
  function entry(r) {
    return '<li><small>'+esc(label(r.q))+'</small><p>'+esc(r.q.prompt)+'</p>'+responseLine(r,r.choices)+link(readURL(r,mode,dimension,'edit'),r.choices.length?'Revise response':'Open question','text-link')+'</li>';
  }
  const past=rows.filter(r=>r.kind==='inactive' && state.responses[r.q.id]);
  const sections=set.sections.filter(s=>!dimension || sectionKey(s)===dimension);
  const study=sections.filter(s=>reading(s)).map(s=>detail(s.title,reading(s),'term')).join('');
  const next=book.sets[book.sets.indexOf(set)+1];
  const topic=dimension?sections[0]?.title:set.plainLanguageTitle;
  return '<div class="wrap page narrow">'+crumbs(['Reflections',href('reflections')],[set.title,href('category',set.id)],[topic || 'Reflection'])+
    '<p class="eyebrow">Your reflection</p><h1>'+esc(topic || set.title)+'</h1><p class="intro">'+stats.answered.length+' answered · '+stats.skipped.length+' skipped · '+stats.open.length+' open on your current path</p>'+
    '<section class="reflection-block"><h2>Recorded responses</h2>'+(stats.answered.length?'<ul class="reflection-list">'+stats.answered.map(entry).join('')+'</ul>':'<p>Your submitted responses will appear here.</p>')+'</section>'+
    (stats.uncertain.length?detail('Where you expressed uncertainty ('+stats.uncertain.length+')','<ul class="reflection-list">'+stats.uncertain.map(entry).join('')+'</ul>'):'')+
    (stats.skipped.length?detail('Skipped questions ('+stats.skipped.length+')','<ul class="reflection-list">'+stats.skipped.map(entry).join('')+'</ul>'):'')+
    (stats.open.length?detail('Still open for exploration ('+stats.open.length+')','<ul class="reflection-list">'+stats.open.map(entry).join('')+'</ul>'):'')+
    (past.length?detail('Earlier responses outside your current path','<ul class="reflection-list">'+past.map(r=>'<li><small>'+esc(label(r.q))+'</small><p>'+esc(r.q.prompt)+'</p>'+(state.responses[r.q.id].skipped?'<p>Skipped</p>':responseLine(r,state.responses[r.q.id].choices))+'</li>').join('')+'</ul>'):'')+
    '<section class="reflection-block"><h2>Vocabulary and reading</h2>'+glossary(book,set.vocabulary)+
    glossary(book,[...new Set(stats.answered.flatMap(r=>(r.q.vocabularyLinks||[]).map(l=>l.termId)))].map(id=>book.terms.get(id)).filter(Boolean),'Terms from your responses')+study+'</section><div class="actions">'+
    (mode==='guided'&&next?link(startURL(view,next,'guided'),'Continue to '+next.title,'primary'):link(href('topics'),'Browse topics','primary'))+
    link(href('category',set.id),'Return to category','secondary')+'</div></div>';
}
export function reflections(book,view,state) {
  const started=book.sets.filter(s=>view.bySet.get(s.id).some(r=>state.asked.includes(r.q.id)||state.responses[r.q.id]));
  return '<div class="wrap page narrow"><p class="eyebrow">Curiosity</p><h1>My reflections</h1><p class="intro">Return to your questions and the responses you have recorded on this device.</p>'+
    (started.length?'<ul class="dimension-list">'+started.map(s=>'<li>'+link(reflectURL(s.id),s.title)+'<small>'+summary(view.bySet.get(s.id)).answered.length+' answered</small></li>').join('')+'</ul>':'<p class="empty">Your reflections begin when you explore a question.</p>'+link(href('topics'),'Explore topics','primary'))+
    '<div class="reset-area">'+button('reset','Reset local progress','quiet')+'</div></div>';
}
