// Calendar Day · Month · Stats (docs/CALENDAR.md). Isolated guest checks only; never edits a signed-in workspace.
import {chromium} from '@playwright/test';import assert from 'node:assert/strict';
const url=process.env.CALENDAR_URL||'http://127.0.0.1:5199';if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only.');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',...(process.env.CALENDAR_IGNORE_TLS?{ignoreHTTPSErrors:true}:{})}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
 const shot=async name=>{if(process.env.CALENDAR_SCREENSHOTS)await page.screenshot({path:`${process.env.CALENDAR_SCREENSHOTS}-${mobile?'phone':'desktop'}-${name}.png`});};
 const noOverflow=async where=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal page overflow: '+where);
 await page.goto(url);await page.getByText('Try as a guest',{exact:true}).click();
 const openCalendar=async()=>{if(mobile)await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Calendar',exact:true}).click();else await page.locator('.sidebar-nav').getByRole('button',{name:/^Calendar\b/}).click();};await openCalendar();
 const views=page.getByRole('tablist',{name:'Calendar view'}),tab=name=>views.getByRole('tab',{name,exact:true});await views.waitFor();
 assert.equal(await tab('Day').getAttribute('aria-selected'),'true','Day is the default view');
 const today=await page.evaluate(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');});

 // Settings: Workdays on, Monday weeks (the default).
 await page.getByRole('button',{name:'Calendar settings',exact:true}).click();const panel=page.getByRole('group',{name:'Calendar settings'});
 assert.equal(await panel.getByLabel('Monday').isChecked(),true,'Weeks start on Monday by default');
 await panel.getByRole('switch',{name:'Enable Workdays'}).check();await panel.getByRole('button',{name:'Done',exact:true}).click();
 await page.getByRole('radiogroup',{name:/work/i}).or(page.locator('.wd2-daily')).first().waitFor();

 // Day: a check-in chip from a template, answered in place.
 await page.getByRole('button',{name:'Manage daily trackers',exact:true}).click();await page.getByRole('button',{name:'New tracker',exact:true}).click();await page.getByRole('dialog',{name:'New tracker'}).getByRole('button',{name:/^Mood template/}).click();await page.getByRole('button',{name:'Create tracker',exact:true}).click();
 await page.getByRole('button',{name:'Mood: not logged. Change',exact:true}).click();await page.getByRole('group',{name:'Mood'}).getByText('Great',{exact:true}).click();
 await page.getByRole('button',{name:'Mood: Great. Change',exact:true}).waitFor();

 // Day: an all-day reminder is listed once, in the plan.
 await page.getByRole('button',{name:'+ Reminder',exact:true}).click();await page.getByLabel('Reminder title',{exact:true}).fill('Pay rent');await page.getByRole('button',{name:'Save reminder',exact:true}).click();
 const plan=page.getByRole('region',{name:'Tasks for this day'});await plan.getByRole('button',{name:'Edit Pay rent',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Edit Pay rent',exact:true}).count(),1,'Reminder shown once on the Day page');
 await plan.getByRole('button',{name:`Complete Pay rent on ${today}`,exact:true}).click();await plan.getByRole('button',{name:`Reopen Pay rent on ${today}`,exact:true}).waitFor();
 await noOverflow('day');await shot('day');

 // Month: a picked day opens beside the grid, and Open day returns to Day.
 await tab('Month').click();const grid=page.getByRole('grid');await grid.waitFor();
 const first=grid.getByRole('gridcell').first();assert.match(await first.getAttribute('aria-label'),/^Monday/,'Month grid starts on Monday');
 const todayCell=grid.locator('.cal3-cell.today');assert.match(await todayCell.getAttribute('aria-label'),/1 reminder/);
 const other=grid.locator('.cal3-cell:not(.out):not(.today)').nth(3),label=await other.getAttribute('aria-label');await other.click();
 const dayPanel=page.getByRole('complementary',{name:label.split(',').slice(0,2).join(',')});await dayPanel.waitFor();await noOverflow('month');await shot('month');
 await dayPanel.getByRole('button',{name:'Open day',exact:true}).click();assert.equal(await tab('Day').getAttribute('aria-selected'),'true','Open day shows the Day view');
 await page.getByRole('button',{name:'Today',exact:true}).click();await plan.getByRole('button',{name:'Edit Pay rent',exact:true}).waitFor();

 // Week: seven days from the week start, today's reminder in today's column, arrows step a week, a day opens Day.
 await tab('Week').click();const week=page.getByRole('list',{name:/^Week of /});await week.waitFor();
 const days=week.locator('.cal3-week-day');assert.equal(await days.count(),7,'Seven days');assert.match(await days.first().getAttribute('aria-label'),/^Monday/,'Week starts on Monday');
 assert.match(await week.locator('.cal3-week-day.today').innerText(),/Pay rent/,"Today's reminder in today's column");
 const weekTitle=page.locator('.cal3-title'),thisWeek=await weekTitle.innerText();await page.getByRole('button',{name:'Next week',exact:true}).click();assert.notEqual(await weekTitle.innerText(),thisWeek,'Next week moves the range');
 await page.getByRole('button',{name:'Previous week',exact:true}).click();assert.equal(await weekTitle.innerText(),thisWeek);
 await noOverflow('week');await shot('week');
 await week.locator('.cal3-week-day.today .cal3-week-head').click();assert.equal(await tab('Day').getAttribute('aria-selected'),'true','A day opens Day');
 // Week start applies everywhere.
 await page.getByRole('button',{name:'Calendar settings',exact:true}).click();await panel.getByLabel('Sunday').check();await panel.getByRole('button',{name:'Done',exact:true}).click();
 await tab('Month').click();assert.match(await grid.getByRole('gridcell').first().getAttribute('aria-label'),/^Sunday/,'Month grid follows the week start');
 await tab('Week').click();assert.match(await page.getByRole('list',{name:/^Week of /}).locator('.cal3-week-day').first().getAttribute('aria-label'),/^Sunday/,'Week follows the week start');

 // Stats: the summary, the Workdays card first and Mood's card; Manage opens the Workdays dialog at Plan.
 await tab('Stats').click();const stats=page.locator('.cal3-stats');await stats.waitFor();
 assert.match(await stats.locator('.cal3-stats-summary').innerText(),/Logged 1 of \d+ days.*Mood mostly Great/);
 const cards=stats.locator('.cal3-card h2');assert.equal(await cards.first().innerText(),'Workdays');assert.ok((await cards.allInnerTexts()).includes('Mood'));
 for(const p of ['Week','Quarter','Year','Month'])await stats.getByRole('button',{name:p,exact:true}).click();
 await noOverflow('stats');await shot('stats');
 await stats.getByRole('button',{name:'Plan, leave and holidays',exact:true}).click();await page.locator('.wd2-workspace').waitFor();await page.getByRole('button',{name:'Close Workdays',exact:true}).click();
 await page.reload();await page.locator('.app').waitFor();await openCalendar();await page.locator('.cal3-stats').waitFor();assert.equal(await tab('Stats').getAttribute('aria-selected'),'true','The last view is remembered on this device');
 await tab('Day').click();

 // Theme and accent: Classic Dark with the Rose accent restyles Calendar and Stats.
 if(mobile){await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.locator('.mobile-sidebar-dialog').getByRole('button',{name:'Settings',exact:true}).click();}
 else await page.locator('.sidebar-footer').getByRole('button',{name:'Settings',exact:true}).click();
 const settingsDialog=page.getByRole('dialog',{name:'Settings'});await settingsDialog.getByRole('button',{name:'Appearance',exact:true}).click();
 await settingsDialog.locator('input[value="Classic Dark"]').check();await settingsDialog.getByText('Rose',{exact:true}).click();await page.keyboard.press('Escape');
 await page.locator('.app[data-theme="Classic Dark"][data-mode="dark"]').waitFor();
 const rgb=hex=>`rgb(${[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')})`,rose=rgb('#e7a1be');
 assert.equal(await page.locator('.cal3-today').evaluate(el=>getComputedStyle(el).backgroundColor),rose,'Today uses the accent');
 await tab('Stats').click();const firstCard=page.locator('.cal3-card').first();await firstCard.waitFor();
 const panelColour=await page.locator('.app').evaluate(app=>{const probe=document.createElement('div');probe.style.background='var(--panel)';app.appendChild(probe);const c=getComputedStyle(probe).backgroundColor;probe.remove();return c;});
 assert.equal(await firstCard.evaluate(el=>getComputedStyle(el).backgroundColor),panelColour,'Cards sit on the theme surface');
 assert.equal((await page.locator('.cal3-card[aria-label="Mood"]').evaluate(el=>getComputedStyle(el).getPropertyValue('--trk'))).trim(),'#e7a1be','Trackers without a colour follow the accent');
 assert.equal(await page.getByRole('tab',{name:'Stats',exact:true}).evaluate(el=>getComputedStyle(el).color),rose,'The selected view uses the accent');
 await shot('stats-classic-dark-rose');await tab('Month').click();await page.locator('.cal3-cell.today').waitFor();await shot('month-classic-dark-rose');await tab('Day').click();await shot('day-classic-dark-rose');
 assert.deepEqual(errors,[]);console.log(`Calendar v3 ${mobile?'phone dark':'desktop light'}: views, Today, settings, week start, check-in chip, reminder listed once, Week view, Month day panel, Stats cards, Workdays dialog and theme/accent styling passed`);await context.close();
}}finally{await browser.close();}
