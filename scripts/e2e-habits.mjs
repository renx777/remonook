// Habits screen (docs/HABITS.md). Isolated guest checks only; never edits a signed-in workspace.
// HABITS_URL=http://127.0.0.1:5414 HABITS_SCREENSHOTS=/tmp/habits node scripts/e2e-habits.mjs
import {chromium} from '@playwright/test';import assert from 'node:assert/strict';
const url=process.env.HABITS_URL||'http://127.0.0.1:5199';if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only.');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},deviceScaleFactor:2,isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const shot=async name=>{if(process.env.HABITS_SCREENSHOTS)await page.screenshot({path:`${process.env.HABITS_SCREENSHOTS}-${mobile?'phone':'desktop'}-${name}.png`});};
 const noOverflow=async where=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal page overflow: '+where);
 const openHabits=async()=>{if(mobile){await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:/More|Habits/}).click();await page.getByRole('menuitem',{name:'Habits'}).click();}else await page.locator('.sidebar-nav').getByRole('button',{name:/^Habits\b/}).click();};
 await page.goto(url);await page.getByText('Try as a guest',{exact:true}).click();await openHabits();
 const habits=page.getByRole('region',{name:'Habits'}).first();await habits.waitFor();
 await page.getByText('Start with one small habit').waitFor();await shot('empty');

 // Three habits: a custom Yes/No with an icon and reason, a count from a template, and a time.
 const create=async(template,custom)=>{await habits.getByRole('button',{name:'New habit',exact:true}).first().click();const editor=page.getByRole('dialog',{name:'New tracker'});await editor.waitFor();
  if(template)await editor.getByRole('button',{name:new RegExp('^'+template+' template')}).click();else await editor.getByRole('button',{name:/^Start from scratch/}).click();
  if(custom)await custom();await page.getByRole('button',{name:'Create tracker',exact:true}).click();await editor.waitFor({state:'detached'});};
 await create(null,async()=>{await page.getByLabel('Tracker name',{exact:true}).fill('Morning run');await page.getByRole('button',{name:'Use 🏃',exact:true}).click();await page.getByLabel('Why it matters',{exact:true}).fill('Start the day with energy');await page.getByRole('radio',{name:'green'}).check({force:true});});
 await create('Water',async()=>{await page.getByRole('button',{name:'Use 💧',exact:true}).click();await page.getByRole('radio',{name:'blue'}).check({force:true});});
 await create('Reading',async()=>{await page.getByRole('button',{name:'Use 📖',exact:true}).click();await page.getByRole('radio',{name:'violet'}).check({force:true});});
 assert.equal(await habits.locator('.hb-card').count(),3);

 // One tap ticks Yes/No; the ring adds a step toward the goal; times open a small editor.
 const run=page.getByRole('button',{name:'Morning run today: not done',exact:true});await run.click();
 await page.getByRole('button',{name:'Morning run today: done',exact:true}).waitFor();
 for(let i=0;i<3;i++)await habits.getByRole('button',{name:/^Add 1 glasses to Water/}).click();
 await habits.getByRole('button',{name:'Add 1 glasses to Water. Today: 3 of 8',exact:true}).waitFor();
 await habits.getByRole('button',{name:'Reading today: not logged. Change',exact:true}).click();
 await page.getByRole('button',{name:'Add 15m',exact:true}).click();await page.getByRole('button',{name:'Add 15m',exact:true}).click();await page.locator('.hb-popover').getByRole('button',{name:'Save',exact:true}).click();
 await habits.getByRole('button',{name:'Reading today: Done. Change',exact:false}).or(habits.getByRole('button',{name:/^Reading today: 30m/})).first().waitFor();
 await page.keyboard.press('Escape');
 await page.getByText('2 of 3 done today').waitFor();

 // Habit page: fill some past days from the year grid, write a note, see the streak.
 await habits.getByRole('button',{name:'Open Morning run',exact:true}).click();const pageRegion=page.getByRole('region',{name:'Morning run'});await pageRegion.waitFor();
 const days=pageRegion.locator('.hb-grid .hb-dot:not([disabled])');const n=await days.count();
 for(let i=n-2;i>=Math.max(0,n-40);i--){if(i%5===0)continue;await days.nth(i).click();await pageRegion.locator('.hb-day').getByRole('button',{name:'Done',exact:true}).click();}
 await days.nth(n-1).click();
 await pageRegion.getByLabel('Note',{exact:true}).fill('Easy 5 km in the park');await pageRegion.getByRole('button',{name:'Save note',exact:true}).click();
 await pageRegion.locator('.hb-notes li').filter({hasText:'Easy 5 km in the park'}).waitFor();
 assert.match(await pageRegion.locator('.hb-chips').innerText(),/Streak \d+ days?/);
 await noOverflow('habit page');assert.equal(await page.evaluate(()=>[...document.querySelectorAll('*')].filter(e=>e.scrollLeft>0).length),0,'Nothing scrolled sideways on the habit page');await shot('habit-page');
 await pageRegion.getByRole('button',{name:'Back to habits',exact:true}).click();
 await noOverflow('habits list');await shot('list');

 // Week and Month views on the cards, remembered on this device.
 await habits.getByRole('group',{name:'Show'}).getByRole('button',{name:'Week',exact:true}).click();
 await habits.getByRole('group',{name:'Morning run, this week'}).waitFor();await shot('week');
 await habits.getByRole('group',{name:'Show'}).getByRole('button',{name:'Month',exact:true}).click();
 await habits.locator('.hb-days-month').first().waitFor();await noOverflow('month view');await shot('month');
 await habits.getByRole('group',{name:'Show'}).getByRole('button',{name:'Year',exact:true}).click();

 // Settings: leave and holidays keep streaks, and the Dashboard habits choice.
 await habits.getByRole('button',{name:'Habit settings',exact:true}).click();const settings=page.getByRole('dialog',{name:'Habit settings'});await settings.waitFor();
 assert.equal(await settings.getByRole('switch',{name:/Leave and holidays keep streaks/}).isChecked(),true);
 assert.equal(await settings.getByRole('radio',{name:/Ask me each time/}).isChecked(),true);await shot('settings');
 await settings.getByRole('radio',{name:/Move them here automatically/}).check();await settings.getByRole('status').filter({hasText:/Moved 2 Dashboard habits/}).waitFor();
 await settings.getByRole('button',{name:'Done',exact:true}).click();
 await habits.getByRole('button',{name:'Open Read for 10 minutes',exact:true}).waitFor();
 // Looks: Quiet glass by default (frosted sticky bar on the page), Soft tonal on request.
 assert.match(await habits.getAttribute('class'),/hb-look-glass/);
 if(!(await habits.getAttribute('class')).includes('is-embedded'))assert.equal(await habits.locator('.hb-bar').evaluate(e=>getComputedStyle(e).position),'sticky','The glass bar floats over the list');
 await habits.getByRole('group',{name:'Show'}).getByRole('button',{name:'Week',exact:true}).click();await noOverflow('glass week');await shot('glass-week');
 await habits.getByRole('button',{name:'Habit settings',exact:true}).click();await settings.waitFor();
 await settings.getByRole('radio',{name:/Soft tonal/}).check();await shot('settings-look');await settings.getByRole('button',{name:'Done',exact:true}).click();
 assert.match(await habits.getAttribute('class'),/hb-look-tonal/);await noOverflow('tonal week');await shot('tonal-week');
 await habits.getByRole('group',{name:'Show'}).getByRole('button',{name:'Month',exact:true}).click();await shot('tonal-month');
 await habits.getByRole('button',{name:'Habit settings',exact:true}).click();await settings.waitFor();await settings.getByRole('radio',{name:/Quiet glass/}).check();await settings.getByRole('button',{name:'Done',exact:true}).click();
 await habits.getByRole('group',{name:'Show'}).getByRole('button',{name:'Year',exact:true}).click();
 // With five habits the page is taller than a phone: it scrolls, and the navigation stays on screen.
 const scrolled=await page.evaluate(()=>{const el=document.querySelector('.habits:not(.is-embedded)');el.scrollTop=10000;return {top:el.scrollTop,tall:el.scrollHeight>el.clientHeight};});
 if(mobile){assert.ok(scrolled.tall&&scrolled.top>0,'Habits scrolls on a phone');await page.locator('.habits .hb-card').last().scrollIntoViewIfNeeded();
  const nav=await page.getByRole('navigation',{name:'Mobile navigation'}).boundingBox();assert.ok(nav&&nav.y+nav.height<=844+1,'Phone navigation stays on screen');await shot('scrolled');}

 // The Dashboard shows the same habits in its Habits tab.
 if(mobile)await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Dashboard',exact:true}).click();else await page.locator('.sidebar-nav').getByRole('button',{name:/^Dashboard\b/}).click();
 await page.getByRole('tab',{name:'Habits',exact:true}).click();
 await page.locator('.habits.is-embedded .hb-card').first().waitFor();assert.equal(await page.locator('.habits.is-embedded .hb-card').count(),5);
 await noOverflow('dashboard tab');await shot('dashboard-tab');

 // Both places can be turned off in Settings → Features.
 await page.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.includes('remo-feature-preferences-v1'))||'remo-feature-preferences-v1';localStorage.setItem(k,JSON.stringify({habits:false,habitsTab:false}));});
 await page.reload();const guest=page.getByText('Try as a guest',{exact:true});await guest.or(page.locator(mobile?'.mobile-nav':'.sidebar-nav')).first().waitFor();if(await guest.isVisible())await guest.click();if(mobile)await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Dashboard',exact:true}).click();else await page.locator('.sidebar-nav').getByRole('button',{name:/^Dashboard\b/}).click();await page.locator('.dashboard').waitFor();
 assert.equal(await page.getByRole('tab',{name:'Habits',exact:true}).count(),0,'Habits tab hidden');
 if(!mobile)assert.equal(await page.locator('.sidebar-nav').getByRole('button',{name:/^Habits\b/}).count(),0,'Sidebar entry hidden');
 assert.deepEqual(errors,[]);await context.close();
 console.log(`habits ${mobile?'phone':'desktop'}: ok`);
}}finally{await browser.close();}
