import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {aiRoute,aiStatus} from '../cloud/ai.mjs';
import {readLimited} from '../cloud/worker.mjs';
import {empty,withNodes} from './.build/data.mjs';
import {bullet} from '../src/domain.mjs';
import {noteTrait} from '../src/traits-block.mjs';
import {applyMoviePlans} from '../src/movie-search.mjs';
import {fillableFields,fillItem,fillCandidates,traitFillPrompt,validateTraitFill,validateFillRequest,planFill,fillable} from '../src/trait-fill.mjs';

function films(){
 const nodes=[bullet('c',{text:'Films #views'})];
 const item=(id,title,rows,pos)=>{nodes.push(bullet(id,{text:title,parentId:'c',position:pos}),bullet(id+'-t',{text:'Traits',traitsBlock:true,parentId:id,position:0}));rows.forEach((r,i)=>nodes.push(bullet(id+'-r'+i,{text:r,parentId:id+'-t',position:i})));};
 item('a','Inception',['Director: Christopher Nolan','Year: 2010','Rating: 5','Cover: https://img/x.jpg'],0);
 item('b','Heat',['Director:','Year: 1995','Rating:'],1);
 item('d','Alien',['Director:','Year:','Rating:'],2);
 nodes.push(bullet('d-note',{text:'Seen at the <b>cinema</b> club',parentId:'d',position:1}));
 return withNodes(empty(),nodes);
}
const ids=['a','b','d'];

test('fields: shown, recipe and used traits, minus personal and invented ones, with inferred types', ()=>{
 const doc=films();
 const f=fillableFields(doc,ids,{fields:null,recipe:'movie'});
 assert.deepEqual(f.map(x=>[x.name,x.type]),[['Director','text'],['Year','number']]);
 for(const name of ['Rating','Status','Cover','Poster','IMDb','YouTube','Due','TMDB rating','Cover (TMDB)','Notes'])assert.equal(fillable(name),false,name);
 assert.equal(fillable('Genre'),true);
});

test('items and candidates: context without personal values; only items with gaps', ()=>{
 const doc=films(),fields=fillableFields(doc,ids,{recipe:'movie'});
 assert.deepEqual(fillCandidates(doc,ids,fields),['b','d']);
 assert.deepEqual(fillCandidates(doc,ids,fields,true),['a','b','d']);
 assert.deepEqual(fillItem(doc,'d'),{id:'d',title:'Alien',known:{},notes:'Seen at the cinema club'});
 assert.deepEqual(fillItem(doc,'a').known,{Director:'Christopher Nolan',Year:'2010'},'Rating and Cover are not sent');
});

test('prompt numbers items; validator checks numbers, fields and types', ()=>{
 const fields=[{name:'Director',type:'text'},{name:'Year',type:'number'},{name:'Format',type:'select',options:['Film','Series']},{name:'Seen',type:'checkbox'}];
 const [system,user]=traitFillPrompt('movie',fields,[{title:'Heat',known:{Year:'1995'}},{title:'Alien'}]);
 assert.match(system.content,/untrusted data/);assert.match(user.content,/"n":2,"title":"Alien"/);assert.doesNotMatch(user.content,/"id"/);
 assert.throws(()=>traitFillPrompt('m',fields,[]),/1 to 10/);
 const reply={items:[{n:1,values:{Director:'Michael Mann',Year:'1,995',Format:'Film',Seen:'yes',Rating:'5'}},{n:2,values:{Director:'unknown',Year:'nineteen',Format:'Movie',Genre:'Horror'}},{n:9,values:{Director:'X'}},{n:2,values:{Seen:false}}]};
 assert.deepEqual(validateTraitFill(JSON.stringify(reply),fields,['b','d']),{b:{Director:'Michael Mann',Year:'1995',Format:'Film',Seen:'true'},d:{Seen:'false'}});
 assert.deepEqual(validateTraitFill({items:[{n:1,values:{Director:'https://evil.example'}}]},fields,['b']),{},'links are never accepted as text');
 assert.throws(()=>validateTraitFill('nope',fields,['b']),/expected format/);
});

test('request check drops personal fields and needs titles', ()=>{
 const v=validateFillRequest({kind:'movie',fields:[{name:'Director',type:'text'},{name:'Rating',type:'number'},{name:'Kind',type:'select',options:[]}],items:[{title:'Heat',known:{Year:1995}}]});
 assert.deepEqual(v.fields.map(f=>f.name),['Director']);assert.deepEqual(v.items[0].known,{Year:'1995'});
 assert.throws(()=>validateFillRequest({fields:[{name:'Rating'}],items:[{title:'x'}]}),/at least one field/);
 assert.throws(()=>validateFillRequest({fields:[{name:'Director'}],items:[{title:''}]}),/each with a title/);
 assert.throws(()=>validateFillRequest({fields:[{name:'Director'}],items:Array.from({length:11},()=>({title:'x'}))}),/1 to 10/);
});

test('plan fills gaps only (unless replacing), never Rating, and applies as one refusable change', ()=>{
 const doc=films();
 const results={a:{Director:'C. Nolan',Year:'2010'},b:{Director:'Michael Mann',Year:'1996',Rating:'5'},d:{Director:'Ridley Scott',Year:'1979'}};
 const plans=planFill(doc,results);
 assert.deepEqual(plans.map(p=>[p.id,p.changes.map(c=>`${c.key}:${c.before}→${c.after}`)]),[['b',['Director:→Michael Mann']],['d',['Director:→Ridley Scott','Year:→1979']]]);
 assert.equal(planFill(doc,results,true).find(p=>p.id==='a').changes[0].after,'C. Nolan');
 const next=applyMoviePlans(doc,plans);
 assert.equal(noteTrait(next,'b','Director'),'Michael Mann');assert.equal(noteTrait(next,'d','Year'),'1979');assert.equal(noteTrait(next,'b','Rating'),'');assert.equal(noteTrait(next,'b','Year'),'1995');
 const renamed=withNodes(doc,doc.tables.bullets.map(n=>n.id==='d'?{...n,text:'Aliens'}:n));
 assert.throws(()=>applyMoviePlans(renamed,plans),/changed while you were reviewing/);
});

function fixture(respond){const sql=new DatabaseSync(':memory:');sql.exec(readFileSync('cloud/ai.sql','utf8'));const calls=[];
 return {sql,calls,env:{AI_ENABLED:'true',AI_FREE_TIER_CONFIRMED:'true',DB:{prepare(q){let a=[];return{bind(...v){a=v;return this;},async first(){return sql.prepare(q).get(...a);},async run(){return sql.prepare(q).run(...a);}};}},AI:{async run(m,input){calls.push(input);return respond(input);}}}};}
const post=body=>new Request('https://sync.test/ai/traits',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:crypto.randomUUID(),...body})});

test('/ai/traits: numbered values back, own allowance, bad replies rejected', async()=>{
 const f=fixture(()=>({response:{items:[{n:1,values:{Director:'Michael Mann',Rating:'5'}},{n:2,values:{Year:'1979'}}]},usage:{neurons:10}}));
 const body={kind:'movie',fields:[{name:'Director',type:'text'},{name:'Year',type:'number'}],items:[{title:'Heat'},{title:'Alien'}]};
 const r=await aiRoute(post(body),f.env,'alice',{readLimited,waitUntil:p=>p});assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{values:{'1':{Director:'Michael Mann'},'2':{Year:'1979'}}});
 assert.match(f.calls[0].messages[1].content,/"title":"Heat"/);
 assert.equal((await aiRoute(post({...body,fields:[{name:'Rating',type:'number'}]}),f.env,'alice',{readLimited})).status,400);
 const bad=fixture(()=>({response:'sorry'}));assert.equal((await aiRoute(post(body),bad.env,'alice',{readLimited,waitUntil:p=>p})).status,422);
 f.sql.prepare("INSERT INTO ai_requests(uid,id,day,minute,reserved,state,created_at,expires_at) VALUES('bob','traits:x',?,0,1490,'succeeded',0,0)").run(new Date().toISOString().slice(0,10));
 const limited=await aiRoute(post(body),f.env,'bob',{readLimited});assert.equal(limited.status,429);assert.equal((await limited.json()).code,'traits_limit');
 assert.equal((await aiStatus(f.env,'bob')).traitsAvailable,false);assert.equal((await aiStatus(f.env,'alice')).traitsAvailable,true);
});
