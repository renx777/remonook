// Isolated guest sessions only. No credentials or changes to user settings.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try {
  for(const width of [1280,390,320]){
    const page=await browser.newPage({viewport:{width,height:760},isMobile:width<640,hasTouch:width<640,colorScheme:width===390?'dark':'light'});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(process.env.SETTINGS_URL||'http://localhost:5193/#app');
    const mobile=width<640;
    if(mobile)await page.getByRole('button',{name:'Open navigation',exact:true}).click();
    await page.locator(mobile?'.mobile-sidebar-dialog':'.sidebar-footer').getByRole('button',{name:'Settings',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:'Settings',exact:true});
    const nav=dialog.locator('.settings-navigation');
    const field=nav.getByLabel('Find a setting');
    const back=async()=>{if(mobile)await dialog.locator('.settings-back').click()};
    await field.waitFor();
    if(process.env.SETTINGS_SHOTS)await dialog.screenshot({path:'/tmp/settings-'+width+'.png'});
    await field.fill('no such setting');
    await nav.getByText('No settings found').waitFor();
    await field.press('Escape');
    assert.equal(await field.inputValue(),'');
    await field.fill('font size');
    await field.press('ArrowDown');
    await page.keyboard.press('Enter');
    await dialog.locator('[data-setting="text"]:focus').waitFor();
    await dialog.getByRole('button',{name:'Accent',exact:true}).first().click();
    await dialog.locator('.workspace-accent-picker:focus').waitFor();
    await back();
    assert.equal(await field.inputValue(),'font size');
    if(mobile)await nav.locator('.settings-directory button:focus').waitFor();
    for(const [query,selector] of [['gemini','[aria-label="AI keys"]'],['tmdb','[aria-label="Movie metadata"]'],['attachment','.upload-storage-status'],['trash','.settings-advanced-disclosure[open]']]){
      await field.fill(query);await field.press('Enter');
      await dialog.locator(selector+':focus').waitFor();
      await back();
    }
    await nav.getByRole('button',{name:'Clear settings search'}).click();
    const extra=await nav.getByRole('button',{name:'Supertags'}).count()?['Supertags']:[];
    for(const label of ['Appearance',...extra,'Study','Account and sync','Storage','Backups','Connections','AI apps','Keyboard shortcuts','About']){
      await nav.getByRole('button',{name:label,exact:true}).click();
      const panel=dialog.locator('.settings-content');
      await panel.waitFor();
      assert.equal(await panel.evaluate(el=>el.scrollWidth>el.clientWidth+1),false,width+' overflow in '+label);
      await back();
    }
    await dialog.getByRole('button',{name:'Close dialog'}).click();
    if(await page.locator('.profile-trigger').isVisible()){
      await page.locator('.profile-trigger').click();
      await page.locator('.profile-menu').getByRole('button',{name:'Backups',exact:true}).click();
      await dialog.locator('.settings-backup-actions').waitFor();
      console.log('Profile shortcut passed at',width);
    }else if(mobile){
      await page.evaluate(()=>window.dispatchEvent(new CustomEvent('remo-open-settings',{detail:'account'})));
      await dialog.locator('.cloud-account').waitFor();
      console.log('Account direct link passed at',width);
    }
    assert.deepEqual(errors,[]);
    console.log('Settings passed at',width);
    await page.close();
  }
}finally{await browser.close()}
