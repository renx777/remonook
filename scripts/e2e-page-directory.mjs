import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const url=process.env.PAGES_TEST_URL || 'http://127.0.0.1:5412';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Use local or staging.');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try {
  for(const width of [390,320,1280]){
    const phone=width<760;
    const page=await browser.newPage({viewport:{width,height:800},hasTouch:phone,isMobile:phone});
    const client=await page.context().newCDPSession(page);
    const swipe=async(x,y,dx,dy)=>{
      for(let i=0;i<=6;i++)await client.send('Input.dispatchTouchEvent',{
        type:i===0?'touchStart':i===6?'touchEnd':'touchMove',
        touchPoints:i===6?[]:[{x:x+dx*i/5,y:y+dy*i/5}]
      });
    };
    const nav=page.locator('.mobile-sidebar-dialog');
    await page.goto(url+'/#app');
    await page.getByRole('button',{name:'New page',exact:true}).first().waitFor();
    const directory=async()=>{
      if(phone){
        await swipe(24,510,120,3);
        await nav.waitFor({timeout:4000});
      }
      await page.locator(phone?'.mobile-sidebar-dialog nav':'.sidebar nav').getByText('Pages',{exact:true}).click();
      await page.getByRole('searchbox',{name:'Search pages'}).waitFor();
      assert.ok(await page.locator('.pages-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    };
    if(phone){
      await swipe(24,480,6,100);
      await swipe(100,480,110,0);
      assert.equal(await nav.count(),0);
      await swipe(24,510,120,1);
      await nav.waitFor({timeout:4000});
      await page.waitForTimeout(250);
      await swipe(210,410,-128,0);
      await nav.waitFor({state:'detached',timeout:4000});
    }
    await directory();
    await page.locator('.pages-dialog .primary').click();
    const title=page.getByLabel('Page title',{exact:true});
    await title.fill('Notebook draft');
    await title.press('Enter');
    await page.locator('.page-prose').pressSequentially('Rare phrase');
    if(phone)await page.getByRole('button',{name:'Open navigation',exact:true}).click();
    await page.locator(phone?'.mobile-sidebar-dialog nav':'.sidebar nav').getByText('Notes',{exact:true}).click();
    await directory();
    const search=page.getByRole('searchbox',{name:'Search pages'});
    await search.fill('Missing phrase');
    await page.getByText(/No matching pages/).waitFor();
    await search.fill('Rare phrase');
    await page.getByLabel('Sort pages').selectOption('name');
    const result=page.locator('.page-directory-list button').filter({hasText:'Notebook draft'});
    assert.match(await result.innerText(),/Rare phrase/);
    if(phone) await result.click();
    else await search.press('Enter');
    assert.equal(await title.inputValue(),'Notebook draft');
    assert.equal(await page.locator('.page-prose').innerText(),'Rare phrase');
    await page.locator('.breadcrumbs').getByRole('button',{name:/^(My )?Notes$/}).click();
    await page.locator('.text-button').filter({hasText:'Notebook draft'}).click();
    assert.equal(await title.inputValue(),'Notebook draft');
    console.log('Pages directory passed',width);
    await page.close();
  }
} finally { await browser.close(); }
