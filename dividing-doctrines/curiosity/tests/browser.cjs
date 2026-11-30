// Optional browser QA. Install Playwright separately, then run after a build.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const { pathToFileURL }=require('node:url');
const dist=path.resolve(__dirname,'../dist');
const out=path.resolve(__dirname,'../screenshots');
const shot=process.argv.includes('--screenshots');
const origin='http://curiosity.test/';
async function run() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,
    args:['--disable-crashpad-for-testing','--disable-breakpad','--disable-gpu']});
  try {
    const context=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'reduce'});
    const page=await context.newPage(), errors=[], outgoing=[];
    page.setDefaultTimeout(8000);
    page.on('pageerror',error=>errors.push(error.message));
    await context.route('http://**/*',async route=>{
      const url=new URL(route.request().url());
      assert.equal(route.request().method(),'GET');
      if(url.origin!==new URL(origin).origin){outgoing.push(url.href);await route.abort();return;}
      const file=path.resolve(dist,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
      assert.ok(file.startsWith(dist+path.sep));
      await route.fulfill({path:file});
    });
    const capture=async name=>{
      if(!shot)return;
      await fs.mkdir(out,{recursive:true});
      await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
    };
    async function fits() {
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),true,'Horizontal overflow at '+page.url());
    }
    async function open(url) {await page.goto(url);await page.waitForFunction(()=>document.querySelector('.mast'));}
    await open(pathToFileURL(path.join(dist,'open.html')).href);
    await page.getByRole('link',{name:'Begin guided exploration'}).waitFor();
    assert.equal(await page.locator('.folio img').evaluate(img=>img.complete && img.naturalWidth>0),true);
    await page.getByRole('link',{name:'Begin guided exploration'}).click();
    await page.locator('#response-form').waitFor();
    await page.locator('input[name=response]').first().check();
    await page.getByRole('button',{name:'Save response'}).click();
    await page.getByText('Response saved',{exact:true}).waitFor();
    await page.reload();await page.getByText('Response saved',{exact:true}).waitFor();
    console.log('Offline edition opened from disk and retained a response after reload.');
    await open(origin);
    await page.locator('.folio img').evaluate(img=>img.decode());
    await fits();await capture('landing-desktop');
    await page.getByRole('link',{name:'Browse topics',exact:true}).click();
    await page.locator('#topic-search').waitFor();assert.equal(await page.locator('.index-row').count(),16);
    await fits();await capture('directory-desktop');
    await page.getByLabel('Find a topic').fill('predestination');
    assert.equal(await page.locator('.index-row:visible').count(),1);
    await page.getByRole('link',{name:'Soteriology',exact:true}).click();
    await page.getByRole('link',{name:'Begin this category'}).click();
    await page.locator('.inline-term').focus();await page.keyboard.press('Enter');
    await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
    assert.equal(await page.locator('.inline-term').evaluate(e=>document.activeElement===e),true);
    const options=page.locator('[name=response]');
    await options.nth(0).check();await options.nth(1).check();assert.equal(await page.locator('[name=response]:checked').count(),2);
    await options.last().check();assert.equal(await page.locator('[name=response]:checked').count(),1);
    await options.nth(0).check();await options.nth(1).check();
    assert.match(page.url(),/SOT-R01/);
    await fits();await capture('soteriology-desktop');
    await page.getByRole('button',{name:'Save response'}).click();await page.getByRole('link',{name:'Continue',exact:true}).click();
    await page.locator('#response-form').waitFor();await options.first().check();await page.getByRole('button',{name:'Save response'}).click();
    await page.getByRole('link',{name:'Continue',exact:true}).click();await options.nth(2).check();
    await page.getByRole('button',{name:'Save response'}).click();
    await page.getByRole('heading',{name:'After your response'}).waitFor();await page.locator('.extra summary').first().click();
    await capture('after-answer-desktop');
    await page.getByRole('link',{name:'Continue',exact:true}).click();assert.match(page.url(),/SOT-R03a/);
    await options.first().check();await page.getByRole('button',{name:'Save response'}).click();
    await page.getByRole('link',{name:'Previous question'}).click();
    await page.getByRole('link',{name:'Revise response'}).click();await options.first().check();
    await page.getByRole('button',{name:'Save response'}).click();await page.getByRole('link',{name:'Continue',exact:true}).click();
    assert.doesNotMatch(page.url(),/SOT-R03a/);
    await page.getByRole('link',{name:'Pause and reflect'}).click();await page.getByText('Earlier responses outside your current path',{exact:true}).waitFor();
    await page.reload();await page.getByRole('heading',{name:'Recorded responses'}).waitFor();
    await open(origin+'#/category/SAC');await page.getByText('Editorial preview · SAC-11',{exact:true}).click();
    await page.getByLabel('Formulation',{exact:true}).selectOption('SAC-11');
    await open(origin+'#/read/SAC/SAC-11/topic/all/view');await page.locator('.inline-term').waitFor();
    assert.equal(await page.locator('.inline-term').count(),1);
    await open(origin+'#/read/PRO/P5.4/topic/all/view');await page.getByRole('link',{name:'Explore this question',exact:true}).waitFor();
    await page.getByRole('button',{name:'Pass for now'}).click();
    await open(origin+'#/reflection/PRO/topic/all');await page.getByText('Skipped questions (1)',{exact:true}).waitFor();
    await page.setViewportSize({width:390,height:844});
    await open(origin);await fits();await capture('landing-mobile');
    await open(origin+'#/topics');await fits();
    await open(origin+'#/read/SAC/SAC-23/topic/all/view');await options.first().waitFor();
    await fits();await capture('question-mobile');
    await page.setViewportSize({width:320,height:680});await fits();
    await open(origin+'#/reflections');await page.getByRole('button',{name:'Reset local progress'}).click();
    await page.getByRole('button',{name:'Keep progress'}).click();
    await page.getByRole('button',{name:'Reset local progress'}).click();await page.getByRole('button',{name:'Clear my progress'}).click();
    await page.getByText('Your reflections begin when you explore a question.').waitFor();
    assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);
    console.log('Browser flows passed at 1440, 390 and 320 px, including branching, vocabulary, revision, reflection, reset and persistence.');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
