/**
 * confirmAction(): the app's own confirm dialog, replacing window.confirm. Same look as every other
 * confirm (design-tokens.css, "Dialogs"); destructive choices are filled red. Resolves true on the
 * confirm button, false on Cancel, Escape or a click outside. Works outside React components too.
 */
export function confirmAction({title,message='',confirm='OK',cancel='Cancel',danger=false}:{title:string;message?:string;confirm?:string;cancel?:string;danger?:boolean}):Promise<boolean>{
  if(typeof document==='undefined')return Promise.resolve(false);
  return new Promise(resolve=>{
    const host=document.querySelector('.app')||document.body,previous=document.activeElement as HTMLElement|null;
    const dialog=document.createElement('dialog');dialog.className='rn-confirm';dialog.setAttribute('aria-label',title);
    const h=document.createElement('h2');h.textContent=title;dialog.append(h);
    if(message){const p=document.createElement('p');p.textContent=message;dialog.append(p);}
    const actions=document.createElement('div');actions.className='rn-confirm-actions';
    const no=document.createElement('button');no.type='button';no.textContent=cancel;
    const yes=document.createElement('button');yes.type='button';yes.textContent=confirm;yes.className=danger?'danger':'primary';
    actions.append(no,yes);dialog.append(actions);host.append(dialog);
    let done=false;const finish=(v:boolean)=>{if(done)return;done=true;try{dialog.close();}catch{}dialog.remove();if(previous?.isConnected)previous.focus();resolve(v);};
    no.onclick=()=>finish(false);yes.onclick=()=>finish(true);
    dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
    dialog.addEventListener('click',e=>{if(e.target===dialog)finish(false);});
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
    // The safe choice has focus for destructive actions, so Enter never deletes by accident.
    (danger?no:yes).focus();
  });
}
