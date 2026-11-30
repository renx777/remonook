/** Reveal the selection's focus, not the entire potentially very tall bullet. */
export function revealOutlineCaret(container,row){
 const doc=container.ownerDocument,selection=doc.getSelection();
 const editor=row?.querySelector('.tiptap');
 if(!editor||!editor.contains(doc.activeElement)||!selection?.focusNode||!editor.contains(selection.focusNode))return false;
 const range=doc.createRange();range.setStart(selection.focusNode,selection.focusOffset);range.collapse(true);
 const caret=range.getBoundingClientRect?.();
 if(!caret?.height)return false;
 const box=container.getBoundingClientRect(),viewport=doc.defaultView?.visualViewport;
 const top=Math.max(box.top,viewport?.offsetTop||0)+12;
 let bottom=Math.min(box.bottom,viewport?viewport.offsetTop+viewport.height:box.bottom)-12;
 const dock=doc.querySelector('.mobile-edit-dock');
 if(dock){const bounds=dock.getBoundingClientRect();if(bounds.width&&bounds.left<box.right&&bounds.right>box.left&&bounds.bottom>top)bottom=Math.min(bottom,bounds.top-12);}
 if(bottom<=top)return true;
 const delta=caret.top<top?caret.top-top:caret.bottom>bottom?caret.bottom-bottom:0;
 if(delta)container.scrollTop+=delta;
 return true;
}
/** Fallback for empty editors/environments without a usable selection rectangle. */
export function editingScrollTop(top,height,rowTop,rowHeight){
 if(rowTop<top&&rowTop+rowHeight<=top)return rowTop;
 if(rowHeight>height)return rowTop>=top+height?rowTop:top;
 if(rowTop<top)return rowTop;
 if(rowTop+rowHeight>top+height)return rowTop+rowHeight-height;
 return top;
}
