// The outline's selection format bar (docs/SELECTION-EDITING.md): selecting or double-clicking text opens it next to
// the selection; there is no separate format button in the top bar. Guest data only.
import {chromium} from '@playwright/test';import assert from 'node:assert/strict';
const url=process.env.FORMATBAR_URL||'http://127.0.0.1:5201';if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only.');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
 await page.goto(url);await page.getByText('Try as a guest',{exact:true}).click();await page.locator('.outline-scroll').waitFor();
 assert.equal(await page.getByRole('button',{name:'Format selected text'}).count(),0,'No format button in the top bar');
 // A fresh bullet with a known sentence.
 const row=page.locator('.outline-row').first();await row.locator('.text-button').first().click();
 const editor=page.locator('.tiptap:focus');await editor.waitFor();
 await page.keyboard.press('End');await page.keyboard.press('Enter');await page.keyboard.type('Bring the format bubble back',{delay:5});
 const bar=page.getByRole('toolbar',{name:'Text formatting'});
 assert.equal(await bar.isVisible(),false,'A caret alone shows no bubble');
 // Double-click a word: the bubble opens near it.
 const word=editor.getByText('Bring the format bubble back');
 const box=await word.boundingBox();await page.mouse.dblclick(box.x+18,box.y+box.height/2);
 if(mobile){
  // Phones keep formatting in the edit dock above the keyboard (mobile.css); the bubble stays out of the way.
  assert.equal(await page.evaluate(()=>String(getSelection())),'Bring','Double-click selects the word');
  await page.locator('.mobile-edit-dock').getByRole('button',{name:/^Bold/}).click();
  await page.locator('.tiptap strong').filter({hasText:'Bring'}).first().waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow');
  if(process.env.FORMATBAR_SCREENSHOTS)await page.screenshot({path:`${process.env.FORMATBAR_SCREENSHOTS}-phone.png`});
  assert.deepEqual(errors,[],'No page errors');await context.close();console.log('phone ok');continue;
 }
 await bar.waitFor({state:'visible'});
 const barBox=await bar.boundingBox();assert.ok(Math.abs((barBox.y+barBox.height/2)-(box.y+box.height/2))<160,'Bubble is next to the selection');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow');
 if(process.env.FORMATBAR_SCREENSHOTS){await page.waitForTimeout(250);await page.screenshot({path:`${process.env.FORMATBAR_SCREENSHOTS}-desktop.png`});}
 await bar.getByRole('button',{name:/^Bold/}).click();
 await page.locator('.tiptap strong').filter({hasText:'Bring'}).first().waitFor();
 // Keyboard selection also opens it; collapsing hides it.
 await page.keyboard.press('End');await bar.waitFor({state:'hidden'});
 await page.keyboard.press('Shift+Home');await bar.waitFor({state:'visible'});
 await page.keyboard.press('ArrowRight');await bar.waitFor({state:'hidden'});
 assert.deepEqual(errors,[],'No page errors');await context.close();
 console.log('desktop ok');
}}finally{await browser.close();}
console.log('Selection format bar e2e passed');
