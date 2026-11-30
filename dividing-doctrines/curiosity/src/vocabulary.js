import { citation, inlineSegments } from './content.js';
import { esc, detail, note, sourceLink } from './ui.js';

export function termBody(book, term, placementStatus) {
  const refs = term.references.map(ref => '<li>'+sourceLink(citation(book,ref))+'</li>').join('');
  return '<div class="term-body">'+note(term.status)+(placementStatus && placementStatus !== term.status ? note('Placement '+placementStatus) : '')+
    '<p>'+esc(term.definition)+'</p>'+(term.expandedNote?'<p>'+esc(term.expandedNote)+'</p>':'')+
    (term.aliases?.length ? '<p class="muted">Also called '+esc(term.aliases.join(', '))+'</p>' : '')+
    (refs ? detail('Sources','<ul>'+refs+'</ul>','sources') : '')+'</div>';
}
export function glossary(book, terms, title='Vital Vocabulary') {
  if (!terms.length) return '';
  return detail(title, terms.map(term=>detail(term.term,termBody(book,term),'term')).join(''),'glossary');
}
export function linkedTerms(book,q,placement,title) {
  const links = (q.vocabularyLinks||[]).filter(l=>l.placement===placement);
  if (!links.length) return '';
  return '<section class="extra"><h3>'+esc(title)+'</h3>'+links.map(l=>{
    const t=book.terms.get(l.termId);
    return t ? detail(t.term,termBody(book,t,l.status),'term') : '';
  }).join('')+'</section>';
}
export function promptMarkup(book,q) {
  const segments=inlineSegments(q);
  return segments.map((segment,i)=>{
    if (typeof segment==='string') return esc(segment);
    const term=book.terms.get(segment.termId);
    const punctuation=typeof segments[i+1]==='string' ? segments[i+1].match(/^[”’"',.:;?!)]*/)[0] : '';
    if (punctuation) segments[i+1]=segments[i+1].slice(punctuation.length);
    return '<span class="anchor-group"><button type="button" class="inline-term" data-action="term" data-term="'+esc(segment.termId||'')+
      '" data-question="'+esc(q.id)+'" aria-haspopup="dialog" aria-label="'+esc(segment.anchor+', open definition')+
      '" title="'+esc((term?.definition||segment.text)+' ('+(segment.status||term?.status||'draft')+')')+'">'+esc(segment.anchor)+'</button>'+esc(punctuation)+'</span>';
  }).join('');
}
