// Isolated guest pages only. Exercise real undo paths and measure visible layout.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const url=process.env.PAGES_TEST_URL||'http://localhost:5412';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Use local or staging.');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try {
  for(const width of [1280,390,320]){
    const mobile=width<600;
    const p=await browser.newPage({viewport:{width,height:mobile?760:900},isMobile:mobile,hasTouch:mobile,colorScheme:width===390?'dark':'light'});
    const errors=[];
    p.on('pageerror',error=>errors.push(error.message));
    await p.goto(url+'/#app');
    const button=name=>p.getByRole('button',{name,exact:true}).first();
    const title=p.getByLabel('Page title',{exact:true}),body=p.locator('.page-prose');
    const size=p.getByLabel('Page font size',{exact:true});
    const home=async()=>{
      await p.locator('.breadcrumbs').getByRole('button',{name:/^(My )?Notes$/}).click();
      await button('New page').waitFor();
    };
    const open=async name=>{
      await p.locator('.outline-row').filter({hasText:name}).getByRole('button',{name:'Open page',exact:true}).click();
      await body.waitFor();
    };
    if(!mobile){
      for(const name of ['Sample A','Sample B']){
        await button('New page').click();
        await title.fill(name);
        await title.press('Enter');
        await body.pressSequentially(name+' paragraph');
        await home();
      }
      await open('Sample A');
      await size.selectOption('26');
      await home();
      await open('Sample B');
      assert.equal(await size.inputValue(),'18');
      await body.press('Control+End');
      await body.pressSequentially(' important edit');
      await home();
      await open('Sample A');
      assert.equal(await size.inputValue(),'26');
      await button('Undo page edit').click();
      assert.equal((await body.innerText()).trim(),'');
      await p.locator('.topbar').getByRole('button',{name:'Redo',exact:true}).click();
      await body.getByText('Sample A paragraph').waitFor();
      await body.press('Control+z');
      assert.equal((await body.innerText()).trim(),'');
      await body.press('Control+Shift+z');
      await body.getByText('Sample A paragraph').waitFor();
      await size.selectOption('0');
      assert.equal(await size.inputValue(),'18');
      await home();
      await open('Sample B');
      assert.match(await body.innerText(),/important edit/);
      await home();
    }
    await button('New page').click();
    await title.fill('An introduction to machine learning and data visualization with Python');
    await title.press('Enter');
    await body.pressSequentially('Draft for today');
    assert.ok(await title.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1));
    const bar=p.locator('.document-page-toolbar');
    assert.ok((await bar.boundingBox()).height<75);
    if(mobile){
      await button('Show all formatting tools').click();
      assert.ok((await bar.boundingBox()).height>75);
      assert.ok(await bar.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await button('Collapse formatting tools').click();
      assert.ok((await bar.boundingBox()).height<75);
    }
    await p.getByLabel('Insert',{exact:true}).click();
    const menu=bar.locator('details[open] .page-popover-menu');
    await p.waitForFunction(()=>{const el=document.querySelector('.document-page-toolbar details[open] .page-popover-menu');return el?.style.left});
    const box=await menu.boundingBox();
    assert.ok(box.x>=0&&box.x+box.width<=width+1);
    const f=p.waitForEvent('filechooser');
    await button('Import Markdown').click();
    const sample=Array.from({length:60},(_,i)=>'## Section '+i+'\n\n'+'Testing the page layout for notes. '.repeat(5)).join('\n\n');
    await(await f).setFiles({name:'long.md',mimeType:'text/markdown',buffer:Buffer.from('\n\n'+sample)});
    await p.getByText('Contents',{exact:true}).first().click();
    await button('Section 30').click();
    const heading=await body.getByText('Section 30',{exact:true}).boundingBox();
    const toolbar=await bar.boundingBox();
    assert.ok(heading.y>=toolbar.y+toolbar.height&&heading.y<p.viewportSize().height);
    const scroll=()=>p.locator('.document-page').evaluate(el=>el.scrollTop);
    for(const [label,selector] of [['Link','.page-link-form'],['Create flashcard from selection','.page-card-form']]){
      await body.press('Control+End');
      if(label!=='Link')await body.press('Shift+Home');
      await button(label).waitFor();
      await p.waitForTimeout(200);
      const before=await scroll();
      await button(label).click();
      await p.locator(selector+' input:focus').waitFor();
      assert.ok(before>1000&&Math.abs(await scroll()-before)<2,label+' changed the reading position');
      await p.locator(selector).getByText('Cancel',{exact:true}).click();
    }
    assert.deepEqual(errors,[]);
    console.log('Pages reliability passed at',width);
    await p.close();
  }
}finally{await browser.close()}
