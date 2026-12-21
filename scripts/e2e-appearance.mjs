// Settings → Appearance (docs/DESIGN.md → Theming). Isolated guest checks only; never edits a signed-in workspace.
import {chromium} from '@playwright/test';import assert from 'node:assert/strict';
const url=process.env.APPEARANCE_URL||'http://127.0.0.1:5199';if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&url!=='https://staging.remonook.com')throw Error('Local or staging only.');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{for(const mobile of [false,true]){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',...(process.env.APPEARANCE_IGNORE_TLS?{ignoreHTTPSErrors:true}:{})}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errs(e));function errs(e){errors.push(e.message);}page.setDefaultTimeout(20000);
 const shot=async name=>{if(process.env.APPEARANCE_SCREENSHOTS)await page.screenshot({path:`${process.env.APPEARANCE_SCREENSHOTS}-${mobile?'phone':'desktop'}-${name}.png`});};
 const app=page.locator('.app');
 const cssVar=name=>app.evaluate((el,n)=>getComputedStyle(el).getPropertyValue(n).trim(),name);
 // Resolves any CSS colour (var(), color-mix()) to rgb and measures WCAG contrast in the page.
 const ratio=(fg,bg)=>app.evaluate((el,[a,b])=>{const probe=c=>{const d=document.createElement('i');d.style.color=c;el.appendChild(d);const v=getComputedStyle(d).color;d.remove();const ctx=document.createElement('canvas').getContext('2d');ctx.fillStyle=v;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3);};
  const lum=([r,g,b])=>[r,g,b].map(v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i],0);
  const [x,y]=[lum(probe(a)),lum(probe(b))].sort((p,q)=>q-p);return (x+0.05)/(y+0.05);},[fg,bg]);
 const openSettings=async()=>{if(mobile){await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.locator('.mobile-sidebar-dialog').getByRole('button',{name:'Settings',exact:true}).click();}else await page.locator('.sidebar-footer').getByRole('button',{name:'Settings',exact:true}).click();
  const s=page.getByRole('dialog',{name:'Settings'});await s.waitFor();
  // Phones reopen Settings on the last panel; click Appearance only when it is not already showing.
  if(!await s.locator('section[aria-label="Appearance"]').isVisible())await s.getByRole('button',{name:'Appearance',exact:true}).click();
  await s.locator('section[aria-label="Appearance"]').waitFor();return s;};
 const choose=(s,name,value)=>s.locator(`label:has(> input[name="appearance-${name}"][value="${value}"])`).click();
 const go=async name=>{if(mobile){const nav=page.getByRole('navigation',{name:'Mobile navigation'}),b=nav.getByRole('button',{name,exact:true});if(await b.count())return b.click();await nav.locator('button').last().click();return page.getByRole('menu',{name:'More views'}).getByRole('menuitem',{name,exact:true}).click();}return page.locator('.sidebar-nav').getByRole('button',{name:new RegExp('^'+name+'\\b')}).click();};

 await page.goto(url);await page.getByText('Try as a guest',{exact:true}).click();await app.waitFor();
 const theme=mobile?'Dark':'Light';let s=await openSettings();await s.locator(`input[value="${theme}"]`).check();await page.locator(`.app[data-theme="${theme}"]`).waitFor();

 // Verify real font loads in the preview and the persisted reading preference.
 assert.equal(await s.locator('.theme-group').count(),2);
 assert.equal(await s.locator('.theme-sample').count(),15);
 const readingFont = s.getByRole('combobox', {name: 'Reading font'});
 for (const [name, face] of [
   ['Carlito', 'Carlito'],
   ['Inter', 'Inter Variable'],
   ['IBM Plex Sans', 'IBM Plex Sans Variable'],
   ['Source Sans 3', 'Source Sans 3 Variable'],
   ['Atkinson Hyperlegible Next', 'Atkinson Hyperlegible Next Variable'],
   ['Source Serif 4', 'Source Serif 4 Variable'],
   ['Newsreader', 'Newsreader Variable'],
   ['EB Garamond', 'EB Garamond Variable'],
   ['Lora', 'Lora Variable'],
   ['iA Writer Quattro', 'iA Writer Quattro'],
   ['JetBrains Mono', 'JetBrains Mono Variable'],
   ['Literata', 'Literata Variable'],
 ]) {
   await readingFont.selectOption(name);
   await page.waitForFunction(font => getComputedStyle(document.querySelector('.reading-font-sample')).fontFamily.includes(font), name);
   const faces = await page.evaluate(async family => {
     const loaded = await document.fonts.load('16px "' + family + '"', 'Field notes');
     return loaded.length;
   }, face);
   assert.ok(faces > 0, name + ' loads from the app bundle');
 }
 await s.locator('.reading-font-sample').scrollIntoViewIfNeeded();
 await shot('reading-font');

 // Custom accent: a bright yellow is darkened on a light page, kept on a dark one; either way it reads at 4.5:1.
 await s.getByText('Custom',{exact:true}).click();await s.getByLabel('Custom accent hex',{exact:true}).fill('#ffd400');
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.theme-sample[data-theme="Dark"]')).getPropertyValue('--sample-accent').trim()==='#ffd400');
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.app')).getPropertyValue('--workspace-accent').trim()!=='');
 const accent=await cssVar('--accent');
 if(mobile)assert.equal(accent,'#ffd400','A readable custom colour is used as chosen');else{assert.notEqual(accent,'#ffd400','Adjusted on a light page');await s.getByText('Adjusted for readability in this theme.').waitFor();}
 assert.ok(await ratio('var(--accent)','var(--bg)')>=4.5,'Custom accent reads at 4.5:1');await shot('custom-accent');

 // Area colours: with Theme default, Calendar differs from Notes; with One colour, they match.
 await s.getByText('Theme default',{exact:true}).click();await choose(s,'area-colors','on');await page.keyboard.press('Escape');
 await go('Notes');const notesAccent=await cssVar('--accent');await go('Calendar');await page.locator('.app[data-page="calendar"]').waitFor();
 assert.notEqual(await cssVar('--accent'),notesAccent,'Per-area colours by default');
 s=await openSettings();await choose(s,'area-colors','off');await page.locator('.app[data-area-colors="off"]').waitFor();
 assert.equal(await cssVar('--accent'),notesAccent,'One colour everywhere');

 // Density, button style, headings and contrast.
 const lineBefore=parseFloat(await cssVar('--outline-line-height'));
 await choose(s,'density','compact');await page.locator('.app[data-density="compact"]').waitFor();
 assert.ok(parseFloat(await cssVar('--outline-line-height'))<lineBefore,'Compact rows are shorter');
 await choose(s,'buttons','ink');await page.locator('.app[data-buttons="ink"]').waitFor();
 assert.equal(await ratio('var(--action-bg)','var(--text)'),1,'Ink buttons use the text colour');
 await choose(s,'headings','sans');await page.locator('.app[data-headings="sans"]').waitFor();assert.match(await cssVar('--title-font'),/^"?Inter/);
 await choose(s,'contrast','high');await page.locator('.app[data-contrast="high"]').waitFor();
 assert.ok(await ratio('var(--muted)','var(--bg)')>=4.5,'High contrast: secondary text reads at 4.5:1');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow');await shot('options');
 await page.keyboard.press('Escape');
 const today=page.getByRole('button',{name:'Today',exact:true});if(await today.count()){assert.equal(await ratio(await today.evaluate(el=>getComputedStyle(el).backgroundColor),'var(--text)'),1,'Calendar Today follows the ink button style');}
 await shot('calendar');

 // Everything persists across a reload.
 await page.waitForTimeout(700);await page.reload();await app.waitFor();
 for(const [k,v] of [['area-colors','off'],['density','compact'],['buttons','ink'],['headings','sans'],['contrast','high']])assert.equal(await app.getAttribute('data-'+k),v,`${k} persists`);
 assert.match(await cssVar('--reading-font'), /Literata/);
 await go('Dashboard');
 await page.locator('.dash-widget').first().waitFor();
 s = await openSettings();
 for (const theme of ['Light', 'Catppuccin Latte', 'Classic Light', 'Sepia', 'Solarized Light', 'Frost', 'Dark', 'Nord', 'Gruvbox', 'Dracula', 'Catppuccin Mocha', 'Classic Dark', 'Solarized Dark', 'Tokyo Night', 'OLED']) {
   await s.locator('input[value="' + theme + '"]').check();
   await page.locator('.app[data-theme="' + theme + '"]').waitFor();
   const surfaces = await app.evaluate(root => {
     const matches = (selector, token) => {
       const probe = document.createElement('span');
       root.appendChild(probe);
       probe.style.backgroundColor = 'var(' + token + ')';
       const expected = getComputedStyle(probe).backgroundColor;
       probe.remove();
       return getComputedStyle(root.querySelector(selector)).backgroundColor === expected;
     };
     return matches('.dashboard', '--bg') && matches('.dash-widget', '--panel');
   });
   assert.ok(surfaces, theme + ' dashboard uses workspace and panel surfaces');
 }
 // The browser bar and the page edge follow the theme.
 const chrome = () => page.evaluate(() => [document.querySelector('meta[name="theme-color"]').content, getComputedStyle(document.documentElement).backgroundColor, document.documentElement.style.colorScheme]);
 assert.deepEqual(await chrome(), ['#09090b', 'rgb(9, 9, 11)', 'dark'], 'Ink Black paints the browser bar and page edge');
 // Follow device with a chosen pair: Sepia Paper by day, Tokyo Night by night.
 await s.locator('input[name="workspace-theme"][value="System"]').check();
 await s.getByRole('combobox', {name: 'When light'}).selectOption('Sepia');
 await s.getByRole('combobox', {name: 'When dark'}).selectOption('Tokyo Night');
 const paired = mobile ? 'Tokyo Night' : 'Sepia';
 await page.locator('.app[data-theme="' + paired + '"]').waitFor();
 assert.equal(await s.locator('.theme-choice[data-following="now"] input').getAttribute('value'), paired, 'The theme in use is marked');
 assert.equal(await s.locator('.theme-choice[data-following="paired"]').count(), 1, 'The other half of the pair is marked');
 await s.locator('.theme-device-pair').scrollIntoViewIfNeeded();
 await shot('follow-device');
 await page.keyboard.press('Escape');
 await page.waitForTimeout(700); await page.reload();
 // index.html paints the saved theme colour before the app loads, then the pair still resolves after reload.
 assert.equal(await page.evaluate(() => document.documentElement.style.background !== ''), true, 'Saved theme colour painted early');
 await page.locator('.app[data-theme="' + paired + '"]').waitFor();
 assert.equal((await chrome())[0], mobile ? '#1a1b26' : '#f4ebd9', 'Browser bar follows the paired theme');
 await go('Dashboard'); await page.locator('.dash-widget').first().waitFor();
 await shot('dashboard');
 assert.deepEqual(errors,[]);console.log(`Appearance ${mobile?'phone dark':'desktop light'}: custom accent readability, area colours, density, ink buttons, sans titles, high contrast and reload passed`);await context.close();
}}finally{await browser.close();}
