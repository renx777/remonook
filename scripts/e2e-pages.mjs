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
    assert.deepEqual(errors,[]);
    console.log(mobile ? 'Mobile Pages passed' : 'Desktop Pages passed');
    await page.close();
  }
} finally { await browser.close(); }
