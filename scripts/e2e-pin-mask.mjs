// Guest-only acceptance for password masks on Pinboard cards: never accesses a signed-in notebook or production.
import {chromium} from '@playwright/test';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const url=process.env.PINBOARD_URL||'http://127.0.0.1:5300';
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging guest tests only');
const shots=process.env.PINBOARD_SCREENSHOTS;if(shots)await mkdir(shots,{recursive:true});
const fixture=(await build({stdin:{contents:"import * as data from './src/data.ts';import {bullet} from './src/domain.mjs';globalThis.pinFixture={data,bullet};",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'iife',platform:'browser',define:{'import.meta.env':'{}'},logLevel:'silent'})).outputFiles[0].text;
const browser=await chromium.launch({headless:true,...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',serviceWorkers:'block',deviceScaleFactor:mobile?undefined:2}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'/#app');await page.locator('.outline-scroll').waitFor();await page.evaluate(fixture);
 await page.evaluate(async()=>{const {data,bullet}=pinFixture;let d=data.withNodes(data.empty(),[
  bullet('bank',{text:'Bank and cards #pin',position:0}),bullet('pin-code',{parentId:'bank',text:'Debit card PIN 4821'}),bullet('locker',{parentId:'bank',position:1,text:'Locker number 17'}),
  bullet('trip',{text:'A weekend away #pin #travel',position:1}),bullet('pack',{parentId:'trip',text:'Pack a notebook',taskState:'TODO'}),
  bullet('ideas',{text:'Small things worth keeping #pin',position:2}),bullet('idea',{parentId:'ideas',text:'A thought for tomorrow'})]);
  d={...d,web:{...d.web,pinboard:{version:1,cards:{bank:{color:'blue',rank:0},trip:{color:'yellow',rank:1},ideas:{color:'green',rank:2}}}}};
  await data.save(await data.load(),d,'pin mask fixture');});
 await page.reload();await page.locator('.app').waitFor();
 const go=async()=>{if(mobile){await page.locator('.mobile-nav').getByRole('button',{name:/More|Pinboard/}).click();await page.getByRole('menuitem',{name:'Pinboard',exact:true}).click();}else await page.locator('.sidebar-nav').getByRole('button',{name:'Pinboard',exact:true}).click();await page.getByRole('heading',{name:'Pinboard',exact:true}).waitFor();};
 const card=id=>page.locator('[data-pin-id="'+id+'"]'),lock=page.locator('dialog.pin-lock-dialog');
 await go();await card('bank').getByText('Debit card PIN 4821').waitFor();
 // First mask asks for a password; mismatches are refused.
 await card('bank').getByLabel('Card options',{exact:true}).click();await card('bank').locator('.pin-move').getByRole('button',{name:'Mask with password',exact:true}).click();await lock.waitFor();
 await lock.getByLabel('New Pinboard password').fill('tulip42');await lock.getByLabel('Confirm Pinboard password').fill('tulip43');await lock.getByRole('button',{name:'Save password'}).click();await lock.getByText('The two passwords do not match.').waitFor();
 if(shots)await page.screenshot({path:`${shots}/${mobile?'phone':'desktop'}-set-password.png`});
 await lock.getByLabel('Confirm Pinboard password').fill('tulip42');await lock.getByRole('button',{name:'Save password'}).click();await lock.waitFor({state:'detached'});
 await card('bank').getByRole('button',{name:'Unlock masked note'}).waitFor();assert.equal(await page.getByText('Debit card PIN 4821').count(),0,'masked text is not on the page');assert.equal(await card('bank').getByText('Bank and cards').count(),0,'title is hidden');
 await page.getByRole('searchbox',{name:'Search pinned notes'}).fill('4821');await page.getByText('No matching notes').waitFor();await page.getByRole('searchbox',{name:'Search pinned notes'}).fill('');
 await page.locator('.pin-toast').waitFor({state:'hidden',timeout:10000}).catch(()=>{});
 if(shots)await page.screenshot({path:`${shots}/${mobile?'phone':'desktop'}-masked-card.png`});
 // Wrong password is refused, right one opens the note.
 await card('bank').getByRole('button',{name:'Unlock masked note'}).click();await lock.waitFor();await lock.getByLabel('Pinboard password').fill('nope');await lock.getByRole('button',{name:'Unlock'}).click();await lock.getByText('That password is not right.').waitFor();
 if(shots)await page.screenshot({path:`${shots}/${mobile?'phone':'desktop'}-unlock.png`});
 await lock.getByLabel('Pinboard password').fill('tulip42');await lock.getByRole('button',{name:'Unlock'}).click();
 const dialog=page.getByRole('dialog',{name:'Pinned note'});await dialog.waitFor();await dialog.getByText('Debit card PIN 4821').waitFor();
 await dialog.getByRole('button',{name:mobile?'Back to Pinboard':'Close note',exact:true}).click();await card('bank').getByText('Debit card PIN 4821').waitFor();
 // Lock again hides it; a reload keeps it masked.
 await card('bank').getByRole('button',{name:'Lock note again'}).click();await card('bank').getByRole('button',{name:'Unlock masked note'}).waitFor();
 await page.reload();await page.locator('.app').waitFor();await go();await card('bank').getByRole('button',{name:'Unlock masked note'}).waitFor();assert.equal(await page.getByText('Debit card PIN 4821').count(),0);
 if(!mobile){const side=page.locator('.sidebar-pinned').filter({hasText:'Masked note'});await side.waitFor();assert.equal(await page.locator('.sidebar-pinned').filter({hasText:'Bank and cards'}).count(),0,'sidebar shortcut is masked');}
 // Forgot password removes it and shows the note again, with nothing deleted.
 await card('bank').getByRole('button',{name:'Unlock masked note'}).click();await lock.waitFor();await lock.getByRole('button',{name:'Forgot password?'}).click();
 if(shots)await page.screenshot({path:`${shots}/${mobile?'phone':'desktop'}-forgot.png`});
 await lock.getByText('this device is not signed in').waitFor();assert.equal(await lock.getByRole('button',{name:/remove/i}).count(),0,'a guest cannot reset the password without an account sign-in');
 await lock.getByRole('button',{name:'Back',exact:true}).click();await lock.getByLabel('Pinboard password').fill('tulip42');await lock.getByRole('button',{name:'Unlock'}).click();await dialog.waitFor();await dialog.getByRole('button',{name:mobile?'Back to Pinboard':'Close note',exact:true}).click();
 await card('bank').getByLabel('Card options',{exact:true}).click();await card('bank').locator('.pin-move').getByRole('button',{name:'Remove mask',exact:true}).click();await card('bank').getByText('Debit card PIN 4821').waitFor();
 assert.deepEqual(errors,[]);console.log(`Pin mask ${mobile?'phone dark':'desktop light'}: set password, mismatch, hidden text/title/search/sidebar, wrong and right password, lock again, reload, guest cannot reset, remove mask passed`);
 await context.close();
}}finally{await browser.close();}
