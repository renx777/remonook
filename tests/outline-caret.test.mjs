import test from 'node:test';import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {revealOutlineCaret,editingScrollTop} from '../src/outline-caret.mjs';
test('a tall bullet already intersects the viewport: fallback preserves its visible part',()=>{
 assert.equal(editingScrollTop(100,400,80,1500),100);
 assert.equal(editingScrollTop(100,400,700,1500),700);
 assert.equal(editingScrollTop(800,400,50,100),50);
 assert.equal(editingScrollTop(0,400,350,100),50);
});
test('caret reveal respects selection focus, keyboard viewport and toolbar; never scrolls for another field',()=>{
 const dom=new JSDOM('<div id="scroll"><div id="row"><div class="tiptap" contenteditable="true" tabindex="0">First\nLast</div></div></div><div class="mobile-edit-dock"></div><input>',{pretendToBeVisual:true});
 try{
 const doc=dom.window.document,container=doc.getElementById('scroll'),row=doc.getElementById('row'),editor=row.firstChild;
 container.getBoundingClientRect=()=>({top:60,bottom:800,left:0,right:390});
 doc.querySelector('.mobile-edit-dock').getBoundingClientRect=()=>({top:390,bottom:450,left:0,right:390,width:390});
 Object.defineProperty(dom.window,'visualViewport',{value:{offsetTop:0,height:450}});
 let rect={top:100,bottom:120,height:20};dom.window.Range.prototype.getBoundingClientRect=()=>rect;
 editor.focus();doc.getSelection().setBaseAndExtent(editor.firstChild,0,editor.firstChild,7);
 assert.equal(revealOutlineCaret(container,row),true);assert.equal(container.scrollTop,0);
 rect={top:430,bottom:450,height:20};revealOutlineCaret(container,row);assert.equal(container.scrollTop,72);
 rect={top:40,bottom:60,height:20};revealOutlineCaret(container,row);assert.equal(container.scrollTop,40);
 doc.querySelector('input').focus();assert.equal(revealOutlineCaret(container,row),false);assert.equal(container.scrollTop,40);
 editor.focus();rect={top:0,bottom:0,height:0};assert.equal(revealOutlineCaret(container,row),false);
 delete dom.window.Range.prototype.getBoundingClientRect;assert.equal(revealOutlineCaret(container,row),false);
 }finally{dom.window.close();}
});
