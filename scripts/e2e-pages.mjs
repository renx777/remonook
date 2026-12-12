import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const url = process.env.PAGES_TEST_URL || 'http://127.0.0.1:5412';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url) && url!=='https://staging.remonook.com')
  throw Error('Use a local test app or web staging.');

const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox']});
try {
  for (const mobile of [false,true]) {
    const page = await browser.newPage({isMobile:mobile, hasTouch:mobile, viewport:mobile?{width:390,height:844}:{width:1280,height:900}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url+'/#app');
    await page.getByRole('button',{name:'New page',exact:true}).click();
    const title = page.getByRole('textbox',{name:'Page title'});
    const body = page.getByRole('textbox',{name:'Page content'});
    await title.fill('An ordinary page');
    await title.press('Enter');
    await body.press('ControlOrMeta+b');
    await body.pressSequentially('A full document');
    await body.press('ControlOrMeta+b');
    await body.press('Enter');
    await body.pressSequentially('Separate paragraph');
    assert.equal(await body.locator('p').count(),2);
    assert.equal(await body.locator('strong').textContent(),'A full document');
    if (process.env.PAGES_TEST_FORMATTING==='true') {
      await body.locator('strong').evaluate(element=>{
        element.closest('[contenteditable]')?.focus();
        const range=document.createRange();
        range.selectNodeContents(element);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      });
      await page.getByLabel('Text color',{exact:true}).click();
      await page.getByRole('button',{name:'Blue text',exact:true}).click();
      await page.getByLabel('Highlight color',{exact:true}).click();
      await page.getByRole('button',{name:'Yellow highlight',exact:true}).click();
      await body.locator('[data-remo-color="2463BB"]').getByText('A full document',{exact:true}).waitFor();
      await body.locator('[data-remo-highlight="FFE082"]').getByText('A full document',{exact:true}).waitFor();
      const proseSize = () => body.locator('p').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
      assert.equal(await proseSize(),18);
      const fontSize = page.getByRole('combobox',{name:'Page font size'});
      await fontSize.selectOption('22');
      assert.equal(await proseSize(),22);
      await page.getByRole('button',{name:'Numbered list',exact:true}).click();
      assert.deepEqual(await body.locator('ol > li').first().evaluate(el=>[
        getComputedStyle(el,'::marker').fontSize, getComputedStyle(el.querySelector('p')).fontSize,
      ]),['22px','22px']);
      await page.getByRole('button',{name:'Numbered list',exact:true}).click();
      const oldSize=await proseSize();
      const oldWidth=await body.evaluate(el=>el.clientWidth);
      await page.getByRole('button',{name:'Zoom in',exact:true}).click();
      assert.ok(await proseSize()>oldSize);
      assert.equal(await body.evaluate(el=>el.clientWidth),oldWidth);
      await title.focus();
      assert.equal(await title.evaluate(el=>getComputedStyle(el).outlineStyle),'none');
      await body.locator('p').last().evaluate(element=>{
        element.closest('[contenteditable]')?.focus();
        const range=document.createRange();
        range.selectNodeContents(element);
        range.collapse(false);
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      });
    }

    await page.getByRole('combobox',{name:'Paragraph style'}).selectOption('2');
    await body.locator('h2').getByText('Separate paragraph').waitFor();
    await body.press('End');
    await body.press('Enter');
    await body.press('/');
    const insert = page.locator('details[open]').filter({has:page.getByText('Import Markdown',{exact:true})});
    await insert.waitFor();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button',{name:'Import Markdown',exact:true}).click();
    await (await chooser).setFiles({name:'draft.md',mimeType:'text/markdown',buffer:Buffer.from('- [ ] Keep this\n\n| A | B |\n| - | - |\n| c | d |')});
    await body.locator('table').waitFor();
    await body.locator('input[type=checkbox]').check();
    await page.getByRole('button',{name:'Undo page edit'}).click();
    await page.getByRole('button',{name:'Redo page edit'}).click();
    await body.locator('input[type=checkbox]:checked').waitFor();
    await page.getByLabel('Insert',{exact:true}).click();
    const imageChooser = page.waitForEvent('filechooser');
    await page.getByRole('button',{name:'Attach image',exact:true}).click();
    await (await imageChooser).setFiles({name:'Page image.png',mimeType:'image/png',buffer:Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64')});
    await page.getByRole('button',{name:'View full image Page image.png'}).waitFor();
    await page.locator('.breadcrumbs').getByRole('button',{name:/^(My )?Notes$/}).click();
    const pageRow = page.locator('.outline-row').filter({hasText:'An ordinary page'});
    await pageRow.getByRole('button',{name:'Open page',exact:true}).click();
    await body.locator('table').waitFor();
    await page.waitForTimeout(450);
    await page.reload();
    await title.or(pageRow).first().waitFor();
    if (!await title.isVisible()) await pageRow.getByRole('button',{name:'Open page',exact:true}).click();
    await body.locator('h2').getByText('Separate paragraph').waitFor();
    await body.locator('input[type=checkbox]:checked').waitFor();
    await page.getByRole('button',{name:'View full image Page image.png'}).waitFor();
    if (process.env.PAGES_TEST_FORMATTING==='true') {
      await body.locator('[data-remo-color="2463BB"]').getByText('A full document',{exact:true}).waitFor();
      await body.locator('[data-remo-highlight="FFE082"]').getByText('A full document',{exact:true}).waitFor();
      assert.equal(await page.getByRole('combobox',{name:'Page font size'}).inputValue(),'22');
      assert.equal(await page.getByRole('button',{name:'Reset page zoom'}).textContent(),'110%');
    }

    assert.equal(await title.inputValue(),'An ordinary page');
    await page.locator('.breadcrumbs').getByRole('button',{name:/^(My )?Notes$/}).click();
    if (!await page.getByPlaceholder('Search notes').isVisible()) await page.getByRole('button',{name:'Open search',exact:true}).click();
    const search = page.getByPlaceholder('Search notes');
    await search.fill('Separate paragraph');
    await search.press('Enter');
    await pageRow.getByRole('button',{name:'Open page',exact:true}).click();
    assert.equal(await title.inputValue(),'An ordinary page');
    if (process.env.PAGES_TEST_FLASHCARDS==='true') {
      await body.locator('h2').evaluate(element=>{
        const selection=window.getSelection();
        const range=document.createRange();
        range.selectNodeContents(element);
        element.closest('[contenteditable]')?.focus();
        selection.removeAllRanges();
        selection.addRange(range);
      });
      await page.getByRole('button',{name:'Create flashcard from selection'}).click();
      const form = page.getByRole('form',{name:'Create flashcard'});
      await form.getByLabel('Question').fill('What did the heading say?');
      await form.getByText('Separate paragraph',{exact:true}).waitFor();
      await form.getByRole('button',{name:'Add flashcard'}).click();
      await page.getByText('Flashcard added to Study Desk.',{exact:true}).waitFor();
      await body.press('ControlOrMeta+Home');
      await body.pressSequentially('New context. ');
      if(mobile)await page.getByRole('button',{name:'Open navigation'}).click();
      const sidebar = page.getByRole('navigation',{name:'Main navigation'});
      await sidebar.getByRole('button',{name:/^Study Desk(?: |$)/}).click();
      await page.getByRole('button',{name:'Open All flashcards notebook'}).click();
      await page.getByText('What did the heading say?',{exact:true}).waitFor();
      await page.getByRole('button',{name:'Show answer',exact:true}).click();
      await page.getByText('Separate paragraph',{exact:true}).waitFor();
      await page.getByRole('button',{name:'Open source',exact:true}).click();
      await body.locator('.page-source-highlight').getByText('Separate paragraph',{exact:true}).waitFor();
      assert.equal(await title.inputValue(),'An ordinary page');
    }
    if (process.env.PAGES_TEST_LONG==='true') {
      await body.press('ControlOrMeta+End');
      await page.getByLabel('Insert',{exact:true}).click();
      const longFile = page.waitForEvent('filechooser');
      await page.getByRole('button',{name:'Import Markdown',exact:true}).click();
      await (await longFile).setFiles({name:'long.md',mimeType:'text/markdown',
        buffer:Buffer.from(Array.from({length:100},(_,index)=>'Writing sample paragraph '+(index+1)).join('\n\n'))});
      const last=body.getByText('Writing sample paragraph 100',{exact:true});
      await last.scrollIntoViewIfNeeded();
      assert.ok(await page.getByRole('region',{name:'Page',exact:true}).evaluate(el=>el.scrollTop>0&&el.scrollWidth<=el.clientWidth+1));
      await page.getByRole('toolbar',{name:'Page formatting'}).waitFor();
    }

    // Phase 3 · advanced blocks (docs/PAGES.md): callouts, alignment, indentation, block moves, tables and images.
    {
      await page.locator('.breadcrumbs').getByRole('button',{name:/^(My )?Notes$/}).click();
      await page.getByRole('button',{name:'New page',exact:true}).click();
      await title.fill('Advanced page');await title.press('Enter');
      for (const [i,word] of ['Alpha','Beta','Gamma'].entries()) {if(i)await body.press('Enter');await body.pressSequentially(word);}
      const para=word=>body.locator('p').filter({hasText:new RegExp('^'+word+'$')});
      const tool=async name=>{const menu=page.getByRole('group',{name:'Block layout'});if(!await menu.isVisible())await page.getByLabel('Block layout',{exact:true}).first().click();return menu.getByRole('button',{name,exact:true});};
      // Alignment and indentation.
      await para('Beta').click();
      await (await tool('Align center')).click();
      await (await tool('Increase indent')).click();
      await body.press('Tab');
      assert.equal(await para('Beta').getAttribute('data-align'),'center');
      assert.equal(await para('Beta').getAttribute('data-indent'),'2','Button and Tab both indent');
      await body.press('Shift+Tab');assert.equal(await para('Beta').getAttribute('data-indent'),'1');
      // Moving blocks: toolbar button, keyboard shortcut and the handle.
      const order=async()=>(await body.locator(':scope > p').allTextContents()).filter(t=>/^(Alpha|Beta|Gamma)$/.test(t));
      await para('Gamma').click();await (await tool('Move block up')).click();
      assert.deepEqual(await order(),['Alpha','Gamma','Beta']);
      await body.press('Alt+Shift+ArrowDown');
      assert.deepEqual(await order(),['Alpha','Beta','Gamma'],'Alt+Shift+Down moves the block back');
      await page.waitForTimeout(800);                              // let the next move be its own undo step
      await body.press('Alt+Shift+ArrowUp');
      assert.deepEqual(await order(),['Alpha','Gamma','Beta']);
      await page.getByRole('button',{name:'Undo page edit',exact:true}).click();
      await body.locator(':scope > p').nth(2).filter({hasText:/^Gamma$/}).waitFor();
      assert.deepEqual(await order(),['Alpha','Beta','Gamma'],'One undo reverses one block move');
      await para('Gamma').click();
      await para('Alpha').click();
      const handle=page.getByRole('button',{name:/^Move block\. Drag/});
      await handle.focus();await handle.press('ArrowDown');
      assert.deepEqual(await order(),['Beta','Alpha','Gamma'],'The handle moves its block with the arrow keys');
      await page.getByRole('status').filter({hasText:'Block moved down'}).waitFor();
      if (mobile) {
        // A real touch drag (Chromium touch events): the handle sits beside the block holding the caret.
        await para('Gamma').click();
        const touch=await page.context().newCDPSession(page);
        const from=await handle.boundingBox(),to=await para('Beta').boundingBox();
        const point=(x,y)=>[{x:Math.round(x),y:Math.round(y),id:1}];
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(from.x+from.width/2,from.y+from.height/2)});
        for(let i=1;i<=8;i++)await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:point(from.x+from.width/2,from.y+from.height/2+(to.y+2-from.y-from.height/2)*i/8)});
        await page.locator('.page-drop-indicator').waitFor();
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await touch.detach();
        await body.locator(':scope > p').first().filter({hasText:/^Gamma$/}).waitFor();
        assert.deepEqual(await order(),['Gamma','Beta','Alpha'],'A touch drag on the handle drops the block above the target');
      }
      if (!mobile) {
        await para('Gamma').hover();
        const from=await handle.boundingBox(),to=await para('Beta').boundingBox();
        await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();
        await page.mouse.move(from.x+from.width/2,to.y+2,{steps:8});
        await page.locator('.page-drop-indicator').waitFor();
        await page.mouse.up();
        assert.deepEqual(await order(),['Gamma','Beta','Alpha'],'Dragging the handle drops the block above the target');
      }
      // A callout from the slash menu, then its type from the context bar.
      await body.press('ControlOrMeta+End');await body.press('Enter');await body.press('/');
      await page.getByRole('textbox',{name:'Search page commands'}).fill('warning');
      await page.getByRole('textbox',{name:'Search page commands'}).press('Enter');
      await body.pressSequentially('Mind the gap');
      await body.locator('.page-callout[data-callout="warning"]').getByText('Mind the gap').waitFor();
      await page.getByRole('toolbar',{name:'Callout'}).getByRole('combobox',{name:'Callout type'}).selectOption('tip');
      await body.locator('.page-callout[data-callout="tip"]').waitFor();
      // A table and its context bar.
      await page.getByRole('toolbar',{name:'Callout'}).getByRole('button',{name:'Remove callout'}).click();
      await body.press('ControlOrMeta+End');await body.press('Enter');
      await page.getByLabel('Insert',{exact:true}).click();
      await page.getByRole('textbox',{name:'Search page commands'}).fill('table');
      await page.getByRole('textbox',{name:'Search page commands'}).press('Enter');
      const tableBar=page.getByRole('toolbar',{name:'Table'});
      await tableBar.getByRole('button',{name:'Add row below'}).click();
      await tableBar.getByRole('button',{name:'Add column right'}).click();
      assert.equal(await body.locator('table tr').count(),4);assert.equal(await body.locator('table tr').first().locator('th,td').count(),4);
      await tableBar.getByRole('button',{name:'Delete column'}).click();
      assert.equal(await body.locator('table tr').first().locator('th,td').count(),3);
      await tableBar.getByRole('button',{name:'Align column center'}).click();
      assert.equal(await body.locator('table :is(th,td)[style*="text-align: center"]').count(),4,'Every cell in the column is centered');
      assert.equal(await tableBar.getByRole('button',{name:'Align column center'}).getAttribute('aria-pressed'),'true');
      // Image layout from an imported Markdown image (served locally so the test needs no network).
      const {deflateSync}=await import('node:zlib');
      const png=(()=>{const w=160,h=90,raw=Buffer.alloc((w*3+1)*h,0x88);for(let y=0;y<h;y++)raw[y*(w*3+1)]=0;
        const crc=b=>{let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}c=0xffffffff;for(const x of b)c=t[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
        const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const body=Buffer.concat([Buffer.from(type),data]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(body));return Buffer.concat([len,body,c]);};
        const head=Buffer.alloc(13);head.writeUInt32BE(w,0);head.writeUInt32BE(h,4);head[8]=8;head[9]=2;
        return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);})();
      await page.route('https://example.com/diagram.png',route=>route.fulfill({contentType:'image/png',body:png}));
      await body.press('ControlOrMeta+End');
      await page.getByLabel('Insert',{exact:true}).click();
      const md=page.waitForEvent('filechooser');
      await page.getByRole('button',{name:'Import Markdown',exact:true}).click();
      await (await md).setFiles({name:'img.md',mimeType:'text/markdown',buffer:Buffer.from('![Diagram](https://example.com/diagram.png)\n\nAfter image')});
      const img=body.locator('img[alt="Diagram"]');await img.scrollIntoViewIfNeeded();await img.waitFor();
      await img.click();
      const imageBar=page.getByRole('toolbar',{name:'Image layout'});await imageBar.waitFor();
      await imageBar.getByRole('button',{name:'Image width M'}).click();
      await imageBar.getByRole('button',{name:'Image center'}).click();
      assert.equal(await img.getAttribute('width'),'50%');assert.equal(await img.getAttribute('data-align'),'center');
      await imageBar.getByRole('button',{name:'Edit alt text'}).click();
      await page.getByRole('textbox',{name:'Image alt text'}).fill('Flow diagram [draft]');
      await page.getByRole('textbox',{name:'Image alt text'}).press('Enter');
      await body.locator('img[alt="Flow diagram [draft]"]').waitFor();
      await imageBar.waitFor();
      assert.equal(await imageBar.getByRole('button',{name:'Edit alt text'}).getAttribute('aria-pressed'),'false','The alt form closes after saving');
      assert.equal(await page.getByRole('textbox',{name:'Image alt text'}).count(),0);
      assert.ok(await page.getByRole('region',{name:'Page',exact:true}).evaluate(el=>el.scrollWidth<=el.clientWidth+1),'No sideways scrolling');
      if (process.env.PAGES_SCREENSHOTS) await page.screenshot({path:`${process.env.PAGES_SCREENSHOTS}-${mobile?'phone':'desktop'}.png`,fullPage:false});
      // Everything survives a reload from the stored Markdown.
      await page.waitForTimeout(450);await page.reload();
      await body.or(page.locator('.outline-scroll')).first().waitFor();
      if (!await body.isVisible()) await page.locator('.outline-row').filter({hasText:'Advanced page'}).getByRole('button',{name:'Open page',exact:true}).click();
      await body.locator('.page-callout[data-callout="tip"]').waitFor({state:'attached'}).catch(()=>{});
      assert.equal(await para('Beta').getAttribute('data-align'),'center');
      assert.equal(await para('Beta').getAttribute('data-indent'),'1');
      assert.equal(await body.locator('img[alt="Flow diagram [draft]"]').getAttribute('width'),'50%');
      assert.equal(await body.locator('table tr').count(),4);
      assert.equal(await body.locator('table :is(th,td)[style*="text-align: center"]').count(),4,'Column alignment survives reload');
    }
    assert.deepEqual(errors,[]);
    console.log(mobile ? 'Mobile Pages passed' : 'Desktop Pages passed');
    await page.close();
  }
} finally { await browser.close(); }
