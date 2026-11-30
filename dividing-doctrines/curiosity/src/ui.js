export const esc = value => String(value ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const href = (page,...parts) => '#/' + [page,...parts.filter(p => p !== undefined && p !== null && p !== '')].map(encodeURIComponent).join('/');
export function route(hash) {
  try { const [page = '', ...parts] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); return {page,parts}; }
  catch { return {page:'missing',parts:[]}; }
}
export const link = (url,text,cls='') => '<a class="'+esc(cls)+'" href="'+esc(url)+'">'+esc(text)+'</a>';
export const button = (action,text,cls='',attrs='') => '<button type="button" class="'+esc(cls)+'" data-action="'+esc(action)+'" '+attrs+'>'+esc(text)+'</button>';
export const detail = (title,body,cls='disclosure') => '<details class="'+esc(cls)+'"><summary>'+esc(title)+'</summary><div class="detail-body">'+body+'</div></details>';
export const note = text => '<span class="status">'+esc(String(text).replaceAll('_',' '))+'</span>';
export const crumbs = (...items) => '<nav class="crumbs" aria-label="Breadcrumb">'+items.map(([text,url])=>url?link(url,text):'<span aria-current="page">'+esc(text)+'</span>').join('<span aria-hidden="true">/</span>')+'</nav>';
export const paras = list => (list || []).map(p => '<p>'+esc(p)+'</p>').join('');
export function sourceLink(item) {
  return /^https?:\/\//i.test(item.url || '') ? '<a href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">'+esc(item.label || item.text)+'</a>' : esc(item.label || item.text);
}
export function reading(section) {
  const links = (section.furtherStudy || []).map(item=>'<li>'+sourceLink(item)+'</li>').join('');
  return (section.reading ? '<p>'+esc(section.reading)+'</p>' : '') + (links ? '<ul>'+links+'</ul>' : '');
}
