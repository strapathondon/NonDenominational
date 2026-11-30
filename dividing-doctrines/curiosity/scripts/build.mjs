import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const dist = resolve(root, 'dist');
const source = resolve(root, '..');
const json = async path => JSON.parse(await readFile(path, 'utf8'));

// File URLs cannot fetch JSON or adjacent ES modules in most browsers. This
// generated entry runs the very same modules, content and images offline.
async function writeLocalEdition(out, index, manifest) {
  const sets = await Promise.all(index.sets.map(x => json(resolve(out,'question-bank',x.file))));
  const sources = await json(resolve(out,'question-bank/vocabulary-sources.json'));
  const palette = manifest.brand.palette ? await json(resolve(out,'assets',manifest.brand.palette)) : null;
  const imports = {};
  for (const name of await readdir(resolve(out,'src'))) {
    if (!name.endsWith('.js')) continue;
    const text = await readFile(resolve(out,'src',name),'utf8');
    const code = text.replace(/(from\s+['"])\.\/(\w+\.js)(['"])/g,'$1curiosity/$2$3');
    imports['curiosity/'+name] = 'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
  }
  const snapshot = JSON.stringify({sets,manifest,sources,palette}).replaceAll('<','\\u003c');
  const html = (await readFile(resolve(out,'index.html'),'utf8')).replace(
    '<script type="module" src="./src/app.js"></script>',
    () => '<script type="application/json" id="local-edition">'+snapshot+'</script>\n'+
      '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
      '<script type="module">import "curiosity/app.js";</script>'
  );
  await writeFile(resolve(out,'open.html'),html);
}

function inside(base, file) {
  const dest = resolve(base, file);
  const rel = relative(base, dest);
  if (!rel || rel.startsWith('..' + sep) || rel === '..' || isAbsolute(rel)) throw Error('Invalid content path: ' + file);
  return dest;
}

export async function build() {
  const out = await mkdtemp(resolve(root, '.build-'));
  try {
    for (const path of ['index.html', 'src']) await cp(resolve(root, path), resolve(out, path), { recursive: true });
    const index = await json(resolve(source, 'question-bank/index.json'));
    const manifest = await json(resolve(source, 'assets/manifest.json'));
    const paths = new Set(['question-bank/index.json', 'question-bank/vocabulary-sources.json', 'assets/manifest.json']);
    for (const item of index.sets) {
      inside(resolve(source, 'question-bank'), item.file);
      paths.add('question-bank/' + item.file);
      const art = manifest.categories[item.id];
      if (!art) throw Error('Category missing from asset manifest: ' + item.id);
      if (art.status === 'approved') {
        for (const asset of [art.card, art.emblem].filter(Boolean)) paths.add('assets/' + asset);
      }
    }
    for (const asset of [manifest.brand.logo, manifest.brand.palette].filter(Boolean)) paths.add('assets/' + asset);
    for (const path of paths) {
      const dest = inside(out, path);
      await mkdir(dirname(dest), { recursive: true });
      await cp(inside(source, path), dest);
    }
    await writeLocalEdition(out,index,manifest);
    // Finish the new tree before replacing the previous build.
    const previous = out + '-previous';
    const exists = await stat(dist).then(() => true, () => false);
    if (exists) await rename(dist, previous);
    try { await rename(out, dist); }
    catch (error) { if (exists) await rename(previous, dist); throw error; }
    if (exists) await rm(previous, { recursive: true, force: true });
    console.log('Built Curiosity with ' + index.sets.length + ' categories in ' + dist);
  } finally { await rm(out, { recursive: true, force: true }); }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();
