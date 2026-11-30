import test from 'node:test';
import assert from 'node:assert/strict';
import React, {act} from 'react';
import {JSDOM} from 'jsdom';
const dom = new JSDOM('<div id="root"></div>', {url:'https://app.test', pretendToBeVisual:true});
for (const key of ['window','document','navigator','HTMLElement']) Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {createRoot}=await import('react-dom/client');
const {useWorkspaceOverlays,WorkspaceOverlaySurface}=await import('./.build/WorkspaceOverlays.mjs');

test('overlay changes leave the workspace idle, retain settings and use fresh workspace callbacks', async()=>{
  const root=createRoot(document.getElementById('root'));
  let controller, renders=0, chosen;
  function Workspace({note}) {
    renders++;
    controller=useWorkspaceOverlays();
    return React.createElement(WorkspaceOverlaySurface,{store:controller.store},state=>
      React.createElement('button',{onClick:()=>{chosen=note;}},JSON.stringify(state)));
  }
  try {
    await act(()=>root.render(React.createElement(Workspace,{note:'first'})));
    const baseline=renders;
    await act(()=>controller.setDialog('settings'));
    await act(()=>controller.setSettingsPanel('backups'));
    await act(()=>controller.setSettingsList(false));
    await act(()=>controller.setViewMenu(previous=>!previous));
    assert.equal(controller.store.getSnapshot().viewMenu,true);
    assert.equal(renders,baseline);
    assert(document.querySelector('button').textContent.includes('backups'));
    await act(()=>controller.setDialog(null));
    await act(()=>controller.setDialog(previous=>previous==='jump'?null:'jump'));
    assert.equal(controller.store.getSnapshot().dialog,'jump');
    await act(()=>root.render(React.createElement(Workspace,{note:'edited'})));
    await act(()=>document.querySelector('button').click());
    assert.equal(chosen,'edited');
    await act(()=>controller.setDialog('trash'));
    assert.equal(controller.dialog,'trash');
    assert.equal(controller.store.getSnapshot().dialog,null);
    await act(()=>controller.setDialog('settings'));
    assert.equal(controller.dialog,null);
    assert.equal(controller.store.getSnapshot().settingsPanel,'backups');
  } finally {await act(()=>root.unmount());}
});
