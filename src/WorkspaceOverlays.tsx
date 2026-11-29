import {useCallback, useRef, useState, useSyncExternalStore, type ReactNode} from 'react';

type OverlayState = {dialog: string | null; settingsPanel: string; settingsList: boolean; viewMenu: boolean};
const isolated = new Set(['settings', 'shortcuts', 'jump']);
export function createWorkspaceOverlays() {
  let state: OverlayState = {dialog: null, settingsPanel: 'appearance', settingsList: true, viewMenu: false};
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {listeners.add(listener); return () => {listeners.delete(listener);};},
    update(patch: Partial<OverlayState>) {
      if (Object.entries(patch).every(([key, value]) => state[key as keyof OverlayState] === value)) return;
      state = {...state, ...patch};
      listeners.forEach(listener => listener());
    },
  };
}
type Store = ReturnType<typeof createWorkspaceOverlays>;
export function useWorkspaceOverlays() {
  const [store] = useState(createWorkspaceOverlays);
  const [dialog, setLegacyDialog] = useState<string | null>(null);
  const legacy = useRef(dialog);
  legacy.current = dialog;
  const setDialog = useCallback((value: string | null | ((previous: string | null) => string | null)) => {
    const previous = store.getSnapshot().dialog || legacy.current;
    const next = typeof value === 'function' ? value(previous) : value;
    store.update({dialog: next && isolated.has(next) ? next : null});
    const nextLegacy = next && !isolated.has(next) ? next : null;
    if (legacy.current !== nextLegacy) {legacy.current = nextLegacy; setLegacyDialog(nextLegacy);}
  }, [store]);
  const setSettingsPanel = useCallback((settingsPanel: string) => store.update({settingsPanel}), [store]);
  const setSettingsList = useCallback((settingsList: boolean) => store.update({settingsList}), [store]);
  const setViewMenu = useCallback((value: boolean | ((previous: boolean) => boolean)) => {
    store.update({viewMenu: typeof value === 'function' ? value(store.getSnapshot().viewMenu) : value});
  }, [store]);
  return {store, dialog, setDialog, setSettingsPanel, setSettingsList, setViewMenu};
}
/** Children receive current workspace closures whenever the workspace itself changes. */
export function WorkspaceOverlaySurface({store, children}: {store: Store; children: (state: OverlayState) => ReactNode}) {
  return children(useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot));
}
