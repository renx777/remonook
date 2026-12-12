import test from 'node:test';
import assert from 'node:assert/strict';
import {createPageHistory} from '../src/page-history.mjs';

test('undo and redo affect only the selected page, including title edits',()=>{
  const history=createPageHistory();
  const rows={
    A:{id:'A',pageRole:'page',text:'Title'},
    bodyA:{id:'bodyA',pageRole:'body',parentId:'A',text:'one'},
    bodyB:{id:'bodyB',pageRole:'body',parentId:'B',text:'two'},
  };
  const step=(page,redo=false)=>history.step(page,redo,id=>rows[id],(id,text)=>rows[id].text=text);
  history.record('A','bodyA','','o',0);
  history.record('A','bodyA','o','one',250);
  history.record('A','A','Old','Title',300);
  history.record('B','bodyB','','two',400);
  step('A');
  assert.equal(rows.A.text,'Old');
  step('A');
  assert.equal(rows.bodyA.text,'');
  assert.equal(rows.bodyB.text,'two');
  step('B');
  step('A',true);
  assert.equal(rows.bodyA.text,'one');
  assert.equal(rows.bodyB.text,'');
  history.record('A','bodyA','one','new');
  assert.equal(history.can('A',true),false);
  assert.equal(history.can('B',true),true);
  history.clear();
  assert.equal(history.can('B',true),false);
});

test('a replaced, moved or remotely edited page body cannot be overwritten by undo',()=>{
  for(const row of [undefined,{parentId:'B',pageRole:'body',text:'edited'},{parentId:'A',pageRole:'body',text:'newer'}]){
    const history=createPageHistory();
    history.record('A','body','','edited');
    assert.equal(history.step('A',false,()=>row,()=>assert.fail('unsafe update')),false);
    assert.equal(history.can('A'),false);
  }
});
