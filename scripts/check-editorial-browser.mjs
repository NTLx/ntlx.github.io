// CI-only browser smoke test. Production has no Playwright dependency.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE ?? 'playwright');

const origin = 'http://127.0.0.1:4321';
const article = '/articles/recursive-self-improvement-bottleneck/';
const note = '/ai-tools/install-cli-tools/';
const out = 'editorial-qa';
await mkdir(out,{recursive:true});
const server = spawn('node_modules/.bin/astro',['preview','--host','127.0.0.1','--port','4321'],{stdio:'inherit'});
let browser;
try {
  let ready=false;
  for(let i=0;i<60;i++){
    try { if((await fetch(origin)).ok){ready=true;break;} }catch{}
    await new Promise(r=>setTimeout(r,500));
  }
  assert(ready,'preview server did not start');
  browser = await chromium.launch({headless:true});
  for(const viewport of [{width:390,height:844},{width:768,height:1024},{width:1440,height:1000}]){
    for(const theme of ['light','dark']){
      const context = await browser.newContext({viewport,colorScheme:theme,reducedMotion:'reduce'});
      // Keep tests deterministic and avoid third-party analytics/assets.
      await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const open=async path=>{
        const response=await page.goto(origin+path,{waitUntil:'domcontentloaded'});
        assert.equal(response?.status(),200,path);
        await page.locator('main h1').waitFor({state:'visible'});
        await page.evaluate(()=>document.fonts.ready);
        assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert(overflow<=2,path+' horizontal overflow '+overflow+' at '+viewport.width);
        assert.equal(await page.locator('main h1').count(),1,path+' h1');
      };
      await open('/');
      assert.equal(await page.locator('.front-page .lead').count(),1);
      await page.screenshot({path:out+'/home-'+viewport.width+'-'+theme+'.png'});
      await open(article);
      const tools=page.locator('[data-reader-tools]');
      await tools.waitFor({state:'visible'});
      assert.equal(await page.locator('.page').getAttribute('data-editorial'),'article');
      assert.equal(await page.locator('#starlight__sidebar').count(),0);
      await page.screenshot({path:out+'/article-'+viewport.width+'-'+theme+'.png'});
      const settings=tools.locator('summary');
      await settings.click();
      await tools.locator('[data-reader-setting="size"]').selectOption('22');
      assert.equal(await page.locator('html').evaluate(el=>el.style.getPropertyValue('--ed-reader-size')),'22px');
      await tools.locator('[data-reader-reset]').click();
      await settings.click();
      await tools.locator('[data-reader-focus]').click();
      assert.equal(await tools.locator('[data-reader-focus]').getAttribute('aria-pressed'),'true');
      await page.keyboard.press('Escape');
      assert.equal(await tools.locator('[data-reader-focus]').getAttribute('aria-pressed'),'false');
      await tools.locator('[data-reader-bookmark]').click();
      assert.equal(await tools.locator('[data-reader-bookmark]').getAttribute('aria-pressed'),'true');
      await open('/archive/?saved=1');
      assert.equal(await page.locator('[data-result-count]').innerText(),'1');
      assert.equal(await page.locator('[data-article-item]:visible').count(),1);
      await page.locator('[data-filter-reset]').click();
      assert.equal(await page.locator('[data-article-item]:visible').count(),30);
      await page.locator('[data-page-next]').click();
      assert.equal(await page.locator('[data-page-label]').innerText(), '2 / '+Math.ceil(Number(await page.locator('[data-result-count]').innerText())/30));
      await open('/topics/');
      assert(await page.locator('.tag-index a').count()>0);
      await page.locator('.tag-index a').first().click();
      await page.waitForURL('**/archive/?q=*');
      await page.locator('[data-filter-query]').waitFor({state:'visible'});
      assert(Number(await page.locator('[data-result-count]').innerText())>0);
      await open(note);
      assert.equal(await page.locator('.page').getAttribute('data-editorial'),'reference');
      assert.equal(await page.locator('#starlight__sidebar').count(),1);
      await page.keyboard.press('Control+k');
      await page.locator('site-search dialog[open]').waitFor({state:'visible'});
      await page.keyboard.press('Escape');
      await page.locator('site-search dialog[open]').waitFor({state:'hidden'});
      assert.deepEqual(errors,[], 'uncaught browser errors '+viewport.width+' '+theme);
      await context.close();
      console.log('Browser smoke passed:',viewport.width,theme);
    }
  }
} finally {
  await browser?.close();
  server.kill();
}
