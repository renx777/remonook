// Check the writing controls in isolated guest pages.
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
    await button('New page').click();
    await title.fill('Writing test');
    await title.press('Enter');
    await body.press('/');
    const search=p.getByLabel('Search page commands');
    await search.waitFor();
    await search.fill('heading');
    await search.press('ArrowDown');
    await search.press('Enter');
    await body.pressSequentially('Section');
    await body.locator('h2').getByText('Section').waitFor();
    await body.press('Enter');
    await body.press('/');
    await search.fill('nonsense');
    await p.getByText('No matching commands').waitFor();
    await search.press('Escape');
    await body.press('/');
    await search.press('/');
    await body.pressSequentially('notes for tomorrow');
    await p.getByText('4 words · 1 min read').waitFor();
    assert.match(await body.innerText(),/\/notes for tomorrow/);
    await button('Focus mode').click();
    assert.equal(await p.getByLabel('Paragraph style').isVisible(),false);
    await body.press('Control+End');
    await body.getByText('/notes for tomorrow').evaluate(el=>{
      const selection=window.getSelection();
      selection.selectAllChildren(el);
    });
    const tools=p.getByRole('group',{name:'Selected text'});
    await tools.waitFor();
    const rect=await tools.boundingBox();
    assert.ok(rect.x>=0&&rect.x+rect.width<=width);
    await button('Bold selection').click();
    await body.locator('strong').waitFor();
    await button('Link selection').click();
    await p.getByLabel('Link address').fill('https://example.org/');
    await button('Apply').click();
    await body.locator('a[href="https://example.org/"]').waitFor();
    await button('Exit focus mode').click();
    await body.press('Control+End');
    await body.press('Enter');
    await body.press('/');
    await search.fill('todo');
    await search.press('Enter');
    await body.locator('input[type=checkbox]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Pages writing passed at',width);
    await p.close();
  }
}finally{await browser.close()}
