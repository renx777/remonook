// Guest-only checks. No account, note edits or external services required.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 for(const width of [1280,390,320]){
  const mobile=width<640;
  const page=await browser.newPage({viewport:{width,height:760},isMobile:mobile,hasTouch:mobile,colorScheme:width===390?'dark':'light'});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.HELP_URL||'http://localhost:5194/#app');
  const help=page.locator('.guided-help');
  async function open(){
   if(mobile){
    await page.getByRole('button',{name:'Open navigation',exact:true}).click();
    await page.locator('.mobile-sidebar-dialog').getByRole('button',{name:'Help',exact:true}).click();
    await page.getByRole('menuitem',{name:'Show me how'}).click();
   }else await page.locator('.topbar [data-guide-help]').click();
   await help.waitFor();
  }
  await open();
  if(process.env.HELP_SHOTS)await help.screenshot({path:'/tmp/help'+width+'.png'});
  assert.equal(await help.locator('.guided-catalog button').count(),4);
  assert.equal(await help.locator('.help-results').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  const search=help.getByLabel('Search help');
  await search.fill('no such topic');
  await help.getByText('Show all help').waitFor();
  await search.press('Escape');
  assert.equal(await search.inputValue(),'');
  await help.getByRole('button',{name:'Quick answers',exact:true}).click();
  await search.fill('TMDB');
  await search.press('ArrowDown');
  await page.keyboard.press('Enter');
  await help.getByText('Open Connections').click();
  await page.locator('.settings-content .movie-connections').first().waitFor();
  await page.locator('.settings-dialog').getByLabel('Close dialog').click();
  await open();
  await help.getByRole('button',{name:'Walkthroughs',exact:true}).click();
  await help.getByText('Explore bullet actions').click();
  for(const title of ['Search for an action','Keep a note close','Browse the categories']){
    await page.locator('.remo-tour .driver-popover-title').filter({hasText:title}).waitFor();
    if(mobile)await page.locator('.remo-tour .driver-popover-next-btn').tap();
    else await page.keyboard.press('ArrowRight');
  }
  await page.locator('.remo-tour').waitFor({state:'hidden'});
  await open();
  await help.getByText('Completed · Replay').waitFor();
  await help.getByText('Keyboard shortcuts',{exact:true}).click();
  await page.locator('.shortcuts-dialog').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Help passed at',width);
  await page.close();
 }
}finally{await browser.close()}
