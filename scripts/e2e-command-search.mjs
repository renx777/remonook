// Fresh guest contexts only. This script never accesses a signed-in account.
import {chromium} from '@playwright/test';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const url=process.env.COMMAND_URL||'http://127.0.0.1:5290';
if(!/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only.');
const fixture=(await build({
  stdin:{contents:"import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';globalThis.fixture={data,bullet}",resolveDir:process.cwd(),loader:'ts'},
  bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent',
})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
async function seed(page){
  await page.goto(url+'/#app');
  await page.locator('.outline-scroll').waitFor();
  await page.evaluate(fixture);
  await page.evaluate(async()=>{
    const {data,bullet}=globalThis.fixture;
    const nodes=Array.from({length:6000},(_,i)=>bullet('search-'+i,{
      text:i===5999?'Long source '+'.'.repeat(10000)+' needle in appendix':'Research note '+i+' about learning and knowledge',position:i,
    }));
    await data.save(await data.load(),data.withNodes(data.empty(),nodes),'command search fixture');
  });
  await page.reload();
  await page.locator('[data-node-id="search-0"]').waitFor();
}
try{
  if(process.env.COMMAND_BENCHMARK){
    const page=await browser.newPage({viewport:{width:1440,height:1000},serviceWorkers:'block'});
    await seed(page);
    const client=await page.context().newCDPSession(page);
    await client.send('Emulation.setCPUThrottlingRate',{rate:4});
    const openings=[];
    for(let i=0;i<4;i++){
      openings.push(await page.evaluate(async()=>{
        const start=performance.now();
        document.querySelector('[aria-label="Commands & notes"]').click();
        let focused=null;
        while(performance.now()-start<10000){
          await new Promise(requestAnimationFrame);
          const panel=document.querySelector('.command-dialog'),input=panel?.querySelector('input');
          if(input===document.activeElement&&focused===null)focused=performance.now()-start;
          if(focused!==null&&panel.querySelector('[data-value="note:search-0"]'))return{focused,notesReady:performance.now()-start};
        }
        throw Error('Command palette did not become ready');
      }));
      await page.keyboard.press('Escape');
      await page.locator('.command-dialog').waitFor({state:'hidden'});
    }
    console.log(JSON.stringify({openings},null,2));
  }else{
    for(const phone of [false,true]){
      const context=await browser.newContext({
        viewport:phone?{width:390,height:844}:{width:1440,height:1000},isMobile:phone,hasTouch:phone,colorScheme:phone?'dark':'light',
        ...(process.env.COMMAND_IGNORE_TLS?{ignoreHTTPSErrors:true}:{}),
      });
      const page=await context.newPage(),errors=[];
      let workers=0;
      page.on('pageerror',error=>errors.push(error.message));
      page.on('worker',worker=>{if(worker.url().includes('palette-search-worker'))workers++;});
      try{
        await seed(page);
        await page.keyboard.press('Control+k');
        const panel=page.locator('.command-dialog'),input=panel.getByRole('combobox');
        await panel.waitFor();
        await page.waitForFunction(()=>document.activeElement===document.querySelector('.command-dialog input'));
        await page.waitForFunction(()=>document.querySelectorAll('.command-dialog [data-value^="note:"]').length===40);
        const lastDefault=await panel.locator('[data-value^="note:"]').last().getAttribute('data-value');
        const box=await panel.boundingBox();assert(box.x>=0&&box.y>=0&&box.width<=(phone?390:1440));
        if(phone)assert(box.y<40,'Phone dialog stays near the top of the viewport');
        assert.equal(workers,0,'Blank opening starts no search worker');
        const active=()=>input.evaluate(el=>document.getElementById(el.getAttribute('aria-activedescendant'))?.getAttribute('data-value'));
        assert(await active());
        const first=await active();
        await page.keyboard.press('ArrowDown');
        assert.notEqual(await active(),first);
        await page.keyboard.press('End');
        assert.equal(await active(),lastDefault);
        assert(await panel.locator('[cmdk-list]').evaluate(el=>el.scrollTop>0));
        await page.keyboard.press('Home');assert.equal(await active(),first);
        await input.fill('needle in appendix');
        const long=panel.locator('[data-value="note:search-5999"]');
        await long.waitFor();
        assert.equal(workers,1);
        assert((await long.locator('strong').textContent()).length<=241);
        await input.fill('Research note 5998');
        await panel.locator('[data-value="note:search-5998"][aria-selected="true"]').waitFor();
        await page.keyboard.press('Enter');await panel.waitFor({state:'hidden'});
        await page.getByRole('textbox',{name:'Zoomed node title',exact:true}).waitFor();
        assert((await page.getByRole('textbox',{name:'Zoomed node title',exact:true}).inputValue()).includes('Research note 5998'));
        await page.keyboard.press('Control+k');await panel.waitFor();
        assert.equal(workers,1,'Reopening an empty palette starts no worker');
        if(phone){await page.goBack();}else{await page.keyboard.press('Escape');}
        await panel.waitFor({state:'hidden'});
        if(!phone){
          const origin=page.getByRole('button',{name:'Commands & notes',exact:true});
          await origin.click();await panel.waitFor();
          await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
          await page.waitForFunction(()=>document.activeElement===document.querySelector('[aria-label="Commands & notes"]'));
        }
        await page.keyboard.press('Control+k');await panel.waitFor();
        await input.fill('New note from template');
        await panel.locator('[data-value="action:note-templates"][aria-selected="true"]').waitFor();
        await page.keyboard.press('Enter');await panel.waitFor({state:'hidden'});
        const templates=page.getByRole('dialog',{name:'Note templates',exact:true});
        await templates.waitFor();
        await page.waitForFunction(()=>document.querySelector('dialog.pkm-templates')?.contains(document.activeElement));
        await templates.getByRole('button',{name:'Close image dialog',exact:true}).click();
        await templates.waitFor({state:'hidden'});
        await page.evaluate(fixture);
        const text=await page.evaluate(async()=>(await fixture.data.load()).tables.bullets.find(node=>node.id==='search-5999').text);
        assert(text.length>10000&&text.endsWith('needle in appendix'));
        assert.deepEqual(errors,[]);
        console.log((phone?'Phone':'Desktop')+': blank opening, keyboard scrolling, selection announcement, late/full-text matches, worker lifecycle, source navigation and dismissal passed.');
      }finally{await context.close();}
    }
  }
}finally{await browser.close();}
