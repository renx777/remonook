// Type and paste Markdown into isolated guest Pages and check the formatting and the stored Markdown.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const url=process.env.PAGES_TEST_URL||'http://localhost:5412';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Use local or staging.');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try {
  for(const width of [1280,390]){
    const mobile=width<600;
    const context=await browser.newContext({viewport:{width,height:mobile?760:900},isMobile:mobile,hasTouch:mobile});
    const p=await context.newPage();
    const errors=[];
    p.on('pageerror',error=>errors.push(error.message));
    await p.goto(url+'/#app');
    const title=p.getByLabel('Page title',{exact:true}),body=p.locator('.page-prose');
    await p.getByRole('button',{name:'New page',exact:true}).first().click();
    await title.fill('Markdown test');
    await title.press('Enter');
    const line=async text=>{await body.pressSequentially(text);await body.press('Enter');};
    const paste=(text,html='')=>body.evaluate((el,[text,html])=>{
      const data=new DataTransfer();data.setData('text/plain',text);if(html)data.setData('text/html',html);
      el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    },[text,html]);
    const stored=()=>body.evaluate(el=>el.editor.getMarkdown());

    // Typed shortcuts StarterKit already had keep working.
    await line('## Typed heading');
    await body.locator('h2').getByText('Typed heading').waitFor();
    await line('Use **bold** and *italic* here');
    await body.locator('strong').getByText('bold').waitFor();
    // New typed shortcuts.
    await line('Read [the docs](https://example.org/docs) now');
    await body.locator('a[href="https://example.org/docs"]').getByText('the docs').waitFor();
    await line('A [bad](javascript:alert(1)) link');
    assert.equal(await body.locator('a[href^="javascript"]').count(),0);
    await line('Some ==marked== and ++underlined++ words');
    await body.locator('mark').getByText('marked').waitFor();
    await body.locator('u').getByText('underlined').waitFor();
    await body.pressSequentially('> [!TIP] ');
    await body.locator('.page-callout[data-callout="tip"]').waitFor();
    await line('Callout text');
    await body.press('Enter');
    await line('| Task | Due |');
    await body.locator('table th').getByText('Due').waitFor();
    await body.pressSequentially('Ship');
    await body.press('Tab');
    await body.pressSequentially('Friday');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('ArrowDown');

    // Markdown source pasted from an editor is formatted; a single line joins the paragraph.
    await body.pressSequentially('before ');
    await paste('with **pasted bold**');
    await body.pressSequentially(' after');
    await body.locator('p',{hasText:'before with pasted bold after'}).locator('strong').waitFor();
    await body.press('Enter');
    await paste('### Pasted plan\n\n- first\n- [x] done\n\n```\n==literal==\n```','<meta charset="utf-8"><div><span>### Pasted plan</span></div>');
    await body.locator('h3').getByText('Pasted plan').waitFor();
    await body.locator('pre').getByText('==literal==').waitFor();
    // Ordinary text and rich HTML paste as before (leave the pasted code block first).
    await body.press('Control+End');
    await p.keyboard.press('ArrowDown');
    if(await body.evaluate(el=>el.editor.isActive('codeBlock'))){await body.press('Enter');await body.press('Enter');await body.press('Enter');}
    await paste('2 * 3 * 4 = 24 stays literal');
    await body.getByText('2 * 3 * 4 = 24 stays literal').waitFor();
    await body.press('Enter');
    await paste('# not this','<h4>Rich heading</h4>');
    await body.locator('h4').getByText('Rich heading').waitFor();

    const markdown=await stored();
    for(const part of ['## Typed heading','[the docs](https://example.org/docs)','<mark data-remo-highlight="FFE082">marked</mark>','++underlined++',
      '> [!TIP]','| Task | Due','| Ship | Friday','### Pasted plan','- [x] done','==literal==','before with **pasted bold** after'])
      assert.ok(markdown.includes(part),`stored Markdown has ${part}\n${markdown}`);
    assert.ok(markdown.includes('A \\[bad\\](javascript:alert(1)) link'),'unsafe link stays text');
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(`Markdown typing and paste passed at ${width}px`);
  }
} finally { await browser.close(); }
