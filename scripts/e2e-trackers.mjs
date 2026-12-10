// Custom trackers (docs/CALENDAR.md, phase 2). Isolated guest checks only; never edits a signed-in workspace.
import {chromium} from '@playwright/test';import assert from 'node:assert/strict';
const url=process.env.CALENDAR_URL||'http://127.0.0.1:5199';if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only.');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',...(process.env.CALENDAR_IGNORE_TLS?{ignoreHTTPSErrors:true}:{})}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
 const shot=async name=>{if(process.env.CALENDAR_SCREENSHOTS)await page.screenshot({path:`${process.env.CALENDAR_SCREENSHOTS}-${mobile?'phone':'desktop'}-${name}.png`});};
 const noOverflow=async where=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal page overflow: '+where);
 const openCalendar=async()=>{if(mobile)await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Calendar',exact:true}).click();else await page.locator('.sidebar-nav').getByRole('button',{name:/^Calendar\b/}).click();};
 await page.goto(url);await page.getByText('Try as a guest',{exact:true}).click();await openCalendar();
 const views=page.getByRole('tablist',{name:'Calendar view'}),tab=name=>views.getByRole('tab',{name,exact:true});await views.waitFor();
 if(await tab('Day').getAttribute('aria-selected')!=='true')await tab('Day').click();

 // Gym from a template: Yes/No, 3 a week.
 await page.getByRole('button',{name:'Manage daily trackers',exact:true}).click();await page.getByRole('button',{name:'New tracker',exact:true}).click();
 const editor=page.getByRole('dialog',{name:'New tracker'});await editor.waitFor();await shot('templates');
 await editor.getByRole('button',{name:/^Gym template/}).click();
 assert.equal(await page.getByLabel('Tracker name',{exact:true}).inputValue(),'Gym');assert.equal(await page.getByLabel('Goal period',{exact:true}).inputValue(),'week');
 await shot('editor');await page.getByRole('button',{name:'Create tracker',exact:true}).click();
 const gym=page.getByRole('button',{name:'Gym: not logged. Change',exact:true});await gym.click();await page.getByRole('group',{name:'Gym'}).getByRole('button',{name:'Yes',exact:true}).click();
 await page.getByRole('button',{name:'Gym: Yes. Change',exact:true}).waitFor();

 // Water from a template: a number with a stepper and a daily goal.
 await page.getByRole('button',{name:'New tracker',exact:true}).click();await page.getByRole('dialog',{name:'New tracker'}).getByRole('button',{name:/^Water template/}).click();await page.getByRole('button',{name:'Create tracker',exact:true}).click();
 await page.getByRole('button',{name:'Water: not logged. Change',exact:true}).click();const water=page.getByRole('group',{name:'Water'});
 for(let i=0;i<3;i++)await water.getByRole('button',{name:'More Water',exact:true}).click();
 assert.equal(await water.getByLabel('Water in glasses',{exact:true}).inputValue(),'3');await water.getByRole('button',{name:'Save',exact:true}).click();
 const waterChip=page.getByRole('button',{name:'Water: 3 glasses of 8. Change',exact:true});await waterChip.waitFor();assert.equal((await waterChip.locator('b').innerText()).trim(),'3/8');

 // Sleep from a template: a duration with quick adds.
 await page.getByRole('button',{name:'New tracker',exact:true}).click();await page.getByRole('dialog',{name:'New tracker'}).getByRole('button',{name:/^Sleep template/}).click();await page.getByRole('button',{name:'Create tracker',exact:true}).click();
 await page.getByRole('button',{name:'Sleep: not logged. Change',exact:true}).click();const sleep=page.getByRole('group',{name:'Sleep'});
 await sleep.getByLabel('Sleep hours',{exact:true}).fill('7');await sleep.getByRole('button',{name:'Add 30m',exact:true}).click();await sleep.getByRole('button',{name:'Save',exact:true}).click();
 await page.getByRole('button',{name:'Sleep: 7h 30m of 7h. Change',exact:true}).waitFor();
 // A reminder for Gym becomes a Calendar reminder in the Day plan; a check-in ticks it off.
 await page.getByRole('button',{name:'Manage daily trackers',exact:true}).click();await page.getByRole('button',{name:'Edit Gym',exact:true}).click();
 await page.getByLabel('Reminder time',{exact:true}).fill('19:00');await page.getByRole('button',{name:'Save',exact:true}).click();
 const plan=page.getByRole('region',{name:'Tasks for this day'});await plan.getByRole('group',{name:'Day plan view'}).getByRole('button',{name:'List',exact:true}).click();await plan.getByRole('button',{name:'Edit Log Gym',exact:true}).waitFor();
 await page.getByRole('button',{name:'Gym: Yes. Change',exact:true}).click();await page.getByRole('group',{name:'Gym'}).getByRole('button',{name:'No',exact:true}).click();
 await plan.locator('li.cal-reminder.is-complete').filter({hasText:'Log Gym'}).waitFor();
 await page.getByRole('button',{name:'Gym: No. Change',exact:true}).click();await page.getByRole('group',{name:'Gym'}).getByRole('button',{name:'Yes',exact:true}).click();
 await page.getByRole('button',{name:'Gym: Yes. Change',exact:true}).waitFor();
 // Phone: an open check-in stays on screen.
 await page.getByRole('button',{name:/^Sleep:/}).click();await noOverflow('check-in open');const box=await page.getByRole('group',{name:'Sleep'}).boundingBox();assert.ok(box.x>=0&&box.x+box.width<=(mobile?390:1440),'Check-in input inside the screen');await page.getByRole('button',{name:/^Sleep:/}).click();
 await noOverflow('day');await shot('day');

 // Rail: goal progress.
 const rail=page.getByRole('region',{name:/^This month/});if(mobile)await page.getByRole('button',{name:'Show month and agenda',exact:true}).click();
 assert.match(await rail.innerText(),/Gym\s*1\/3\s*this week/);assert.match(await rail.innerText(),/Water\s*3\/8\s*today/);
 if(mobile)await page.getByRole('button',{name:'Hide month and agenda',exact:true}).click();

 // Stats: a card per tracker in its default view; changing the view is saved with the workspace.
 await tab('Stats').click();const stats=page.locator('.cal3-stats');await stats.waitFor();
 const card=name=>stats.getByRole('region',{name,exact:true});
 await card('Gym').waitFor();assert.match(await card('Gym').innerText(),/1\/3 this week/);
 assert.equal(await card('Water').getByLabel('View for Water',{exact:true}).inputValue(),'bars');
 await card('Gym').getByLabel('View for Gym',{exact:true}).selectOption('month');await card('Gym').locator('.trk-month').waitFor();
 await card('Sleep').getByLabel('View for Sleep',{exact:true}).selectOption('ring');await card('Sleep').getByRole('img',{name:/Sleep: 7h 30m of 7h today, goal met/}).waitFor();
 await noOverflow('stats');await shot('stats');
 await page.waitForTimeout(600);await page.reload();await page.locator('.app').waitFor();await openCalendar();await stats.waitFor();
 assert.equal(await card('Gym').getByLabel('View for Gym',{exact:true}).inputValue(),'month','View choice survives reload');

 // Tracker panel: every view, then archive moves it to Past trackers.
 await card('Water').getByRole('button',{name:'Open Water',exact:true}).click();const panel=page.getByRole('dialog',{name:'Water'});await panel.waitFor();
 for(const v of ['Bars','Trend','Heatmap','Goal ring','Streak'])await panel.getByRole('region',{name:v,exact:true}).waitFor();
 await panel.getByText('Compare with other trackers',{exact:true}).click();await panel.getByText(/Not enough days yet/).waitFor();
 await shot('panel');await panel.getByRole('button',{name:'Archive',exact:true}).click();await panel.getByRole('button',{name:'Restore',exact:true}).waitFor();await page.getByRole('button',{name:'Close Water',exact:true}).click();
 await stats.locator('.cal3-past summary').click();await stats.locator('.cal3-past').getByRole('region',{name:'Water',exact:true}).waitFor();
 await tab('Day').click();assert.equal(await page.getByRole('button',{name:/^Water:/}).count(),0,'Archived trackers leave the check-in row');
 assert.deepEqual(errors,[]);console.log(`Trackers ${mobile?'phone dark':'desktop light'}: templates, yes/no, number stepper, duration, goal progress, Stats views, reload, panel, compare, reminders and archive passed`);await context.close();
}}finally{await browser.close();}
