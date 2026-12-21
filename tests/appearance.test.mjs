import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contrast,readableAccent,isHex,luminance} from './.build/color-contrast.mjs';
import {resolveWorkspaceAccent,customAccentAdjusted,workspaceThemes,workspaceAccents,themeMode,readingFonts,resolveReadingFont} from './.build/workspace-themes.mjs';

// Hue of saturated colours only (below 15% saturation the hue is too ill-defined to compare after rounding).
const hue=hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(!d||d/mx<0.15)return null;
 const h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return (h*60+360)%360;};

test('WCAG contrast and luminance match known values',()=>{
 assert.equal(Math.round(contrast('#000000','#ffffff')*100)/100,21);assert.equal(contrast('#777777','#777777'),1);
 assert.ok(Math.abs(luminance('#ffffff')-1)<1e-9);assert.ok(isHex('#a1B2c3'));assert.ok(!isHex('red'));assert.ok(!isHex('#abc'));
});

test('a custom accent is made readable (4.5:1) against every theme page, keeping its hue',()=>{
 let seed=7;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<200;i++){
  const hex='#'+[0,0,0].map(()=>Math.floor(rand()*256).toString(16).padStart(2,'0')).join('');
  for(const t of workspaceThemes){
   const {color,adjusted}=readableAccent(hex,t.bg,t.mode);
   assert.ok(contrast(color,t.bg)>=4.5,`${hex} on ${t.id} → ${color}`);
   if(!adjusted)assert.equal(color,hex);
   const h0=hue(hex),h1=hue(color);if(h0!==null&&h1!==null&&color!=='#000000'&&color!=='#ffffff'){const dh=Math.min(Math.abs(h0-h1),360-Math.abs(h0-h1));assert.ok(dh<2,`hue kept for ${hex} on ${t.id}`);}
  }
 }
});

test('resolveWorkspaceAccent handles presets, theme default and custom colours',()=>{
 assert.equal(resolveWorkspaceAccent('rose','Classic Dark'),'#e7a1be');assert.equal(resolveWorkspaceAccent('rose','Light'),'#983e66');
 assert.equal(resolveWorkspaceAccent('theme','Dark'),undefined);assert.equal(resolveWorkspaceAccent('custom','Dark','nope'),undefined);
 const yellowLight=resolveWorkspaceAccent('custom','Light','#ffd400');assert.notEqual(yellowLight,'#ffd400');assert.ok(contrast(yellowLight,'#faf8f2')>=4.5);
 assert.equal(customAccentAdjusted('Light','#ffd400'),true);assert.equal(customAccentAdjusted('Dark','#ffd400'),false);
 assert.equal(resolveWorkspaceAccent('custom','Dark','#ffd400'),'#ffd400');
 assert.equal(themeMode('Classic Dark'),'dark');assert.equal(themeMode('Nope'),'light');
 for(const a of workspaceAccents)for(const t of workspaceThemes)assert.ok(contrast(a[t.mode],t.bg)>=3,`preset ${a.id} on ${t.id}`);
});

test('workspace themes and reading fonts keep existing IDs unique and include PKM additions',()=>{
 const themeIds=workspaceThemes.map(t=>t.id);
 assert.equal(new Set(themeIds).size,themeIds.length,'unique theme IDs');
 for(const id of ['Light','Catppuccin Latte','Classic Light','Sepia','Solarized Light','Frost','Dark','Nord','Gruvbox','Dracula','Catppuccin Mocha','Classic Dark','Solarized Dark','Tokyo Night','OLED'])assert.ok(themeIds.includes(id),`missing theme ${id}`);
 const fontNames=readingFonts.map(f=>f.name);
 assert.equal(new Set(fontNames).size,fontNames.length,'unique font IDs');
 for(const name of ['Sans','Rounded','Carlito','Inter','IBM Plex Sans','Source Sans 3','Atkinson Hyperlegible Next','Serif','Literata','Newsreader','Source Serif 4','EB Garamond','Lora','iA Writer Quattro','JetBrains Mono','Mono'])assert.ok(fontNames.includes(name),`missing font ${name}`);
 assert.equal(resolveReadingFont('Carlito').family.includes('"Carlito"'),true);
 assert.equal(resolveReadingFont('Unknown Font').name,'Sans');
});

test('Follow device uses the chosen light and dark themes, and falls back safely',async()=>{
 const {resolveWorkspaceTheme,themeBackground}=await import('./.build/workspace-themes.mjs');
 assert.equal(resolveWorkspaceTheme('System',false),'Light');assert.equal(resolveWorkspaceTheme(undefined,true),'Dark');
 assert.equal(resolveWorkspaceTheme('System',false,'Sepia','Tokyo Night'),'Sepia');
 assert.equal(resolveWorkspaceTheme('System',true,'Sepia','Tokyo Night'),'Tokyo Night');
 // A fixed theme wins over the pair; a pair entry from the wrong mode or an unknown ID is ignored.
 assert.equal(resolveWorkspaceTheme('Frost',true,'Sepia','Tokyo Night'),'Frost');
 assert.equal(resolveWorkspaceTheme('System',true,'Sepia','Sepia'),'Dark');
 assert.equal(resolveWorkspaceTheme('System',false,'Gone theme','OLED'),'Light');
 assert.equal(themeBackground('OLED'),'#09090b');assert.equal(themeBackground('Nope'),'#faf8f2');
});
