import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from '@playwright/test';

const url = process.env.TIER_TEST_URL || 'http://127.0.0.1:5418';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url) && url !== 'https://staging.remonook.com')
  throw Error('Use a local guest workspace or web staging.');
const fixture = (await build({
  stdin: {
    contents: "import * as data from './src/data.ts'; import {bullet} from './src/domain.mjs'; globalThis.tierFixture={data,bullet};",
    resolveDir: process.cwd(),
  },
  bundle:true, write:false, format:'iife', platform:'browser', define:{'import.meta.env':'{}'}, logLevel:'silent',
})).outputFiles[0].text;

const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox']});
try {
  for (const mobile of [false,true]) {
    const page = await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:900}});
    const errors = [];
    page.on('pageerror', error=>errors.push(error.message));
    const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAJcYxFsAAAAASUVORK5CYII=','base64');
    await page.route('https://example.com/interstellar.png',route=>route.fulfill({body:pixel,contentType:'image/png'}));
    await page.goto(url+'/#app');
    await page.locator('.outline-scroll').waitFor();
    await page.evaluate(fixture);
    await page.evaluate(async () => {
      const {data,bullet} = globalThis.tierFixture;
      const titles = ['Interstellar','Arrival','The Prestige','Moon','Contact','Solaris','The Martian','Gattaca','Ex Machina','Sunshine'];
      const rows = [bullet('shelf',{text:'Science fiction shelf'})];
      function movie(id, name, rank, position) {
        rows.push(bullet(id,{parentId:'shelf',text:name,position}));
        if (rank) rows.push(bullet(id+'traits',{parentId:id,text:'Traits'}),bullet(id+'rank',{parentId:id+'traits',text:'Rank: '+rank}));
      }
      for (let i=0;i<28;i++) movie('m'+i,titles[i]||'Movie '+i,'S+',i);
      rows.push(bullet('poster',{parentId:'m0traits',position:1,text:'Cover: https://example.com/interstellar.png'}));
      movie('second','Inception','S-',29);
      movie('third','Blade Runner','A',30);
      movie('later','For later','',31);
      await data.save(await data.load(),data.withNodes(data.empty(),rows),'isolated tier list fixture');
    });
    await page.reload();
    const shelf = page.locator('[data-node-id=shelf]');
    await shelf.getByRole('button',{name:'Zoom into bullet',exact:true}).click();
    const tiers = page.getByRole('region',{name:'Tier list',exact:true});
    await tiers.waitFor();
    assert.deepEqual(await tiers.locator('.tier-label h3').allTextContents(),['S+','S-','A','Unranked']);
    await tiers.getByRole('button',{name:'Open note: Interstellar',exact:true}).locator('img').waitFor();
    assert.equal(await tiers.getByRole('button',{name:'Open note: Arrival',exact:true}).locator('img').count(),0);
    const track = tiers.getByRole('list',{name:'S+ items',exact:true});
    assert.ok(await track.evaluate(el=>el.scrollWidth>el.clientWidth),'the row scrolls horizontally');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'the page stays within its viewport');
    if(!mobile) {
      const row = tiers.getByRole('region',{name:'Tier S+',exact:true});
      await row.getByRole('button',{name:'Scroll S+ forward'}).click();
      await row.getByRole('button',{name:'Scroll S+ back'}).waitFor();
      assert.ok(await track.evaluate(el=>el.scrollLeft>0),'the arrow moves the row');
    }
    await track.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
    await track.getByRole('button',{name:'Open note: Movie 27',exact:true}).waitFor();
    await page.getByRole('button',{name:'Outline view',exact:true}).click();
    await page.locator('[data-node-id=m0]').waitFor();
    await page.getByRole('button',{name:'Tier list view',exact:true}).click();
    assert.equal(await tiers.locator('.tier-label small').count(),0);
    const grip=tiers.getByRole('button',{name:'Move Inception to another tier',exact:true});
    const target=tiers.getByRole('region',{name:'Tier A',exact:true});
    if(mobile){
      await grip.click();
      await tiers.getByLabel('New tier for Inception',{exact:true}).selectOption('A');
    }else{
      await grip.evaluate(el=>el.scrollIntoView({block:'center'}));
      const start=await grip.boundingBox();
      await page.mouse.move(start.x+start.width/2,start.y+start.height/2);
      await page.mouse.down();
      await page.mouse.move(start.x+45,start.y+15,{steps:6});
      // Dragging reveals additional empty grades, shifting the destination.
      await tiers.getByRole('region',{name:'Tier S',exact:true}).waitFor();
      const end=await target.locator('.tier-label').boundingBox();
      await page.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:20});
      await page.mouse.up();
    }
    const moved=target.getByRole('button',{name:'Open note: Inception',exact:true});
    await moved.waitFor();
    await page.waitForTimeout(800);
    await page.reload();
    await page.locator('.outline-scroll,.tier-list').first().waitFor();
    if(await shelf.isVisible())await shelf.getByRole('button',{name:'Zoom into bullet',exact:true}).click();
    await moved.waitFor();
    await tiers.getByRole('button',{name:'Open note: Interstellar',exact:true}).click();
    await page.locator('[data-node-id=m0rank]').waitFor();
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(`Tier list passed on ${mobile?'mobile':'desktop'}`);
  }
} finally {
  await browser.close();
}
