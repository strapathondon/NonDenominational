import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { makeBook, artwork, inlineSegments, citation, sectionKey } from '../src/content.js';
import { emptyState, openProgress, STORAGE_KEY } from '../src/state.js';
import { matches, evaluate, toggleChoice, available, answer, confirm, chooseVariant, summary, adjacent } from '../src/engine.js';
import { phaseFor, reader, nextURL } from '../src/reader.js';
import { directory, category, reflection, startURL, guidedURL, readURL } from '../src/pages.js';
import { linkedTerms, promptMarkup } from '../src/vocabulary.js';
import { route, href } from '../src/ui.js';

const base=new URL('../../',import.meta.url), assets=new URL('assets/',base);
const json=async path=>JSON.parse(await readFile(new URL(path,base),'utf8'));
const index=await json('question-bank/index.json');
const sets=await Promise.all(index.sets.map(r=>json('question-bank/'+r.file)));
const book=makeBook(sets,await json('assets/manifest.json'),await json('question-bank/vocabulary-sources.json'),assets);
const q=id=>book.questions.get(id).q;
function storeMock() {
  const map=new Map();
  return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
test('all 16 ordered categories load with unique stable question, display and choice identifiers',()=>{
  assert.equal(book.sets.length,16);
  assert.deepEqual(book.sets.map(s=>s.id),index.sets.map(r=>r.id));
  const ids=new Set(),labels=new Set();
  for(const [id,{q}] of book.questions) {
    const display=q.displayId||id;assert.ok(!labels.has(display));labels.add(display);
    for(const c of q.choices) {assert.ok(c.id.startsWith(id+'/'));assert.ok(!ids.has(c.id));ids.add(c.id);}
  }
  assert.ok(ids.size>book.questions.size);
  assert.equal(q('P1.1').displayId,'PRO-01');
  assert.equal(q('P1.1').choices[0].id,'P1.1/A');
});
test('all branching operators follow the reference evaluator, including asked history',()=>{
  const ctx={active:{Q:['Q/A']},asked:new Set(['P']),confirmed:new Set(['clarify']),variants:{G:'Q2'}};
  for(const [cond,want] of [[true,true],[false,false],[undefined,false],[{selectedAny:['Q/B','Q/A']},true],[{selectedAny:['Q/B']},false],
    [{answered:'Q'},true],[{answered:'P'},false],[{unasked:'P'},false],[{unasked:'Q'},false],[{unasked:'R'},true],
    [{confirmed:'clarify'},true],[{confirmed:'unknown'},false],[{variant:{groupId:'G',questionId:'Q2'}},true],
    [{variant:{groupId:'G',questionId:'Q1'}},false],[{all:[true,{any:[false,{answered:'Q'}]}]},true],
    [{any:[false,false]},false],[{all:[true,false]},false]]) assert.equal(matches(cond,ctx),want);
});
test('multiple selections preserve authored order; exclusive choices and single selections stand alone',()=>{
  const multi=q('SOT-R01'),single=q('SOT-R02'),s=emptyState();
  assert.deepEqual(toggleChoice(multi,['SOT-R01/B'],'SOT-R01/A'),['SOT-R01/A','SOT-R01/B']);
  assert.deepEqual(toggleChoice(multi,['SOT-R01/A'],'SOT-R01/E'),['SOT-R01/E']);
  assert.deepEqual(toggleChoice(multi,['SOT-R01/E'],'SOT-R01/B'),['SOT-R01/B']);
  assert.deepEqual(toggleChoice(multi,['SOT-R01/B'],'SOT-R01/B'),[]);
  assert.deepEqual(toggleChoice(single,['SOT-R02/A'],'SOT-R02/B'),['SOT-R02/B']);
  assert.throws(()=>answer(book,s,multi.id,['SOT-R01/E','SOT-R01/B']));
  assert.throws(()=>answer(book,s,single.id,['SOT-R01/A']));
  assert.throws(()=>answer(book,s,single.id,[]));
});
test('Soteriology revisions deactivate a conditional answer, preserve its history and reevaluate the next question',()=>{
  const s=emptyState();
  answer(book,s,'SOT-R03',['SOT-R03/C']);
  let view=evaluate(book,s);
  assert.equal(adjacent(view,'SOT-R03',1).q.id,'SOT-R03a');
  answer(book,s,'SOT-R03a',['SOT-R03a/A']);
  answer(book,s,'SOT-R03',['SOT-R03/A']);
  view=evaluate(book,s);
  assert.equal(view.rows.get('SOT-R03a').kind,'inactive');
  assert.equal(view.active['SOT-R03a'],undefined);
  assert.deepEqual(s.responses['SOT-R03a'].choices,['SOT-R03a/A']);
  assert.deepEqual(s.responses['SOT-R03'].history[0].choices,['SOT-R03/C']);
  assert.notEqual(adjacent(view,'SOT-R03',1).q.id,'SOT-R03a');
  assert.throws(()=>answer(book,s,'SOT-R03a',['SOT-R03a/B']));
  assert.match(reflection(book,view,s,book.categories.get('SOT'),'topic',''),/Earlier responses outside your current path/);
});
test('optional invitation stays optional; skipped, unopened and explicit uncertainty remain distinct',()=>{
  const s=emptyState();let view=evaluate(book,s);
  const optional=view.rows.get('P5.4');assert.equal(optional.kind,'optional');
  assert.equal(phaseFor(optional,'view',s.asked),'offer');assert.equal(phaseFor(optional,'open',s.asked),'edit');
  answer(book,s,'P5.4',[],true);
  answer(book,s,'SOT-R01',['SOT-R01/E']);
  view=evaluate(book,s);
  assert.equal(view.rows.get('P5.4').skipped,true);assert.equal(view.active['P5.4'],undefined);
  assert.deepEqual(summary(view.bySet.get('SOT')).uncertain.map(r=>r.q.id),['SOT-R01']);
  assert.ok(summary(view.bySet.get('PRO')).open.length);
  assert.equal(phaseFor(view.rows.get('SOT-R01'),'view',s.asked),'saved');
});
test('unresolved variants are unselected in both paths; changing previews removes the old answer from routing',()=>{
  const s=emptyState();
  let v=evaluate(book,s);
  for(const id of ['SAC-11','SAC-11B','SAC-11a']) assert.equal(v.rows.get(id).kind,'inactive');
  chooseVariant(book,s,'SAC','SAC-11','SAC-11');
  answer(book,s,'SAC-11',['SAC-11/A']);
  assert.equal(evaluate(book,s).rows.get('SAC-11a').kind,'optional');
  chooseVariant(book,s,'SAC','SAC-11','SAC-11B');v=evaluate(book,s);
  assert.equal(v.rows.get('SAC-11').kind,'inactive');assert.equal(v.rows.get('SAC-11B').kind,'guided');assert.equal(v.rows.get('SAC-11a').kind,'inactive');
  chooseVariant(book,s,'SAC','SAC-11',null);assert.equal(evaluate(book,s).rows.get('SAC-11B').kind,'inactive');
  assert.throws(()=>chooseVariant(book,s,'SAC','SAC-11','SAC-12'));
});
test('clarification gates need explicit input, support revision clears consent, undefined criterion cannot be confirmed',()=>{
  const s=emptyState();answer(book,s,'E7',['E7/D']);
  assert.equal(evaluate(book,s).rows.get('E7.3').kind,'inactive');
  confirm(book,s,'futureTribulationAffirmed',true);
  assert.equal(evaluate(book,s).rows.get('E7.3').kind,'guided');
  answer(book,s,'E7',['E7/A']);answer(book,s,'E7',['E7/D']);
  assert.equal(evaluate(book,s).rows.get('E7.3').kind,'inactive');
  answer(book,s,'P3.1',['P3.1/B']);confirm(book,s,'rationalJustificationNeedsClarification',true);
  assert.equal(evaluate(book,s).rows.get('P3.4').kind,'guided');
  answer(book,s,'P3.1',[],true);assert.equal(s.confirmations.rationalJustificationNeedsClarification,undefined);
  answer(book,s,'P5.4',['P5.4/A']);assert.throws(()=>confirm(book,s,'meaningfulCreedSelection',true));
});
test('backward navigation, scoped dimensions and guided resume use authored order',()=>{
  const s=emptyState(),v=evaluate(book,s),sot=book.categories.get('SOT'),d=sectionKey(sot.sections[0]);
  assert.equal(adjacent(v,'SOT-R02',-1,d).q.id,'SOT-R01');
  assert.equal(adjacent(v,'SOT-R03',1,d),null);
  assert.equal(nextURL(v,v.rows.get('SOT-R03'),'topic',d),'#/reflection/SOT/topic/43');
  assert.equal(startURL(v,sot,'topic',d),'#/read/SOT/SOT-R01/topic/43/view');
  s.bookmark={page:'read',id:'SOT',qid:'SOT-R02'};
  assert.equal(guidedURL(book,v,s),'#/read/SOT/SOT-R02/guided/all/view');
  assert.deepEqual(route(href('category','SOT')),{page:'category',parts:['SOT']});
});
test('recommendations apply only to eligible questions and prior answers display their own original text',()=>{
  const s=emptyState();answer(book,s,'BIB-2.1',['BIB-2.1/A']);
  const v=evaluate(book,s);assert.equal(v.rows.get('BIB-2.2').recommended,true);
  answer(book,s,'BIB-2.4',['BIB-2.4/A']);answer(book,s,'BIB-5.1',['BIB-5.1/A']);
  const updated=evaluate(book,s),r=updated.rows.get('BIB-5.5');
  const html=reader(book,updated,s,r,'topic','','edit',[]);
  assert.match(html,/Review relevant earlier responses/);assert.ok(html.includes(q('BIB-2.4').choices[0].text));
});
test('inline anchors reproduce the exact prompt once; sidebar and post-answer terms preserve draft status and sources',()=>{
  for(const {q} of book.questions.values()) assert.equal(inlineSegments(q).map(p=>typeof p==='string'?p:p.anchor).join(''),q.prompt);
  assert.equal((promptMarkup(book,q('SAC-11')).match(/data-action="term"/g)||[]).length,1);
  assert.match(linkedTerms(book,q('SOT-R02'),'sidebar','Vocabulary'),/Election/);
  assert.match(linkedTerms(book,q('SOT-R03'),'after_answer','After answering'),/Unconditional election/i);
  assert.match(linkedTerms(book,q('SOT-R03'),'after_answer','After answering'),/draft/);
  assert.equal(citation(book,'WCF 1.1').url,book.sources.find(t=>t.id==='WCF').url);
});
test('persistence survives reloads, independent updates and reset; unreadable records survive until explicit reset',()=>{
  const st=storeMock(), a=openProgress(st), b=openProgress(st);
  a.update(s=>answer(book,s,'SOT-R01',['SOT-R01/E']));
  b.update(s=>answer(book,s,'SOT-R02',['SOT-R02/A']));
  const reload=openProgress(st);assert.equal(Object.keys(reload.state.responses).length,2);
  reload.reset();assert.equal(openProgress(st).state.asked.length,0);
  st.setItem(STORAGE_KEY,'invalid');let warned=false;const locked=openProgress(st,()=>{warned=true;});
  locked.update(s=>{s.asked.push('P1.1');});assert.ok(warned);assert.equal(st.getItem(STORAGE_KEY),'invalid');
  assert.equal(locked.reset(),true);assert.equal(st.getItem(STORAGE_KEY),null);
});
test('every approved illustration and registered logo resolve from the manifest, pending categories have a text-only view',async()=>{
  const s=emptyState(),v=evaluate(book,s);
  for(const set of sets) {
    const entry=book.manifest.categories[set.id],art=artwork(book,set.id);
    if(entry.status==='approved') {
      assert.equal(art.url,new URL(entry.card||entry.emblem,assets).href);
      await access(new URL(art.url));
    } else {assert.equal(art,null);assert.doesNotMatch(category(book,v,s,set),/<img /);}
  }
  await access(new URL(book.manifest.brand.logo,assets));
  assert.equal(artwork(book,'unknown'),null);
  assert.equal((directory(book,v).match(/data-filter=/g)||[]).length,sets.length);
});
test('every dimension opens, every guided category reaches reflection and every rendered choice retains its wording',()=>{
  const s=emptyState();
  for(const set of sets) {
    for(const section of set.sections) assert.ok(startURL(evaluate(book,s),set,'topic',sectionKey(section)));
    for(const section of set.sections) for(const q of section.questions) {
      const v=evaluate(book,s), r=v.rows.get(q.id);
      if(r.kind==='inactive') continue;
      const html=reader(book,v,s,r,'guided','','edit',[]);
      assert.ok(html.includes('type="submit"'));assert.equal((html.match(/class="choice-text"/g)||[]).length,q.choices.length);
      answer(book,s,q.id,[q.choices[0].id]);
    }
    const v=evaluate(book,s),rows=available(v,set.id);
    assert.equal(summary(rows).answered.length,rows.length);
    assert.match(nextURL(v,rows.at(-1),'guided',''),/^#\/reflection\//);
  }
});
