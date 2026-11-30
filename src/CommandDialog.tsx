import {useEffect, useId, useRef, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import * as Dialog from '@radix-ui/react-dialog';
import {useBackClose} from './back-stack';

type Props = {
  children: ReactNode;
  onClose: () => void;
  busy: boolean;
  container?: HTMLElement | null;
};

/** Native modality avoids repeatedly measuring the underlying outline. */
export function CommandDialog({children, onClose, busy, container}: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const origin = useRef(document.activeElement as HTMLElement | null);
  const latest = useRef({onClose, busy});
  latest.current = {onClose, busy};
  const title = useId(), description = useId();
  const native = typeof window.HTMLDialogElement?.prototype.showModal === 'function';
  const host = container || document.querySelector('.app') || document.body;
  const close = () => {
    if (!latest.current.busy) latest.current.onClose();
  };
  const restore = () => requestAnimationFrame(() => {
    const target = origin.current?.closest('details:not([open])')?.querySelector<HTMLElement>('summary') || origin.current;
    const modal = document.querySelector('dialog[open], [role="dialog"]');
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== target && active.matches('input,textarea,[contenteditable="true"]')) return;
    if (target?.isConnected && (!modal || modal.contains(target))) target.focus({preventScroll: true});
  });
  useBackClose(native, close);
  useEffect(() => {
    if (!native || !panel.current) return;
    const element = panel.current;
    const field = element.querySelector<HTMLInputElement>('input');
    field?.setAttribute('autofocus', '');
    element.showModal();
    if (field && document.activeElement !== field) field.focus({preventScroll: true});
    return () => {element.close(); restore();};
  }, [native, host]);
  if (native) return createPortal(
    <dialog ref={panel} className="command-dialog" data-command-palette aria-labelledby={title} aria-describedby={description}
      onCancel={event => {event.preventDefault(); close();}}
      onKeyDown={event => {
        if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation(); close();}
      }}
      onClick={event => {
        if (event.target !== panel.current) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
      }}
    >
      <h2 id={title} className="command-sr-only">Commands &amp; notes</h2>
      <p id={description} className="command-sr-only">Search workspace actions or any note. Use arrow keys to choose and Enter to open.</p>
      {children}
    </dialog>, host,
  );

  return <Dialog.Root open onOpenChange={open => {if (!open) close();}}>
    <Dialog.Portal container={host}>
      <Dialog.Overlay className="command-backdrop"/>
      <Dialog.Content className="command-dialog" data-command-palette aria-describedby={description}
        onEscapeKeyDown={event => {event.stopPropagation(); if (latest.current.busy) event.preventDefault();}}
        onCloseAutoFocus={event => {event.preventDefault(); restore();}}
        onOpenAutoFocus={event => {
          event.preventDefault();
          document.querySelector<HTMLInputElement>('.command-dialog input')?.focus({preventScroll: true});
        }}
      >
        <Dialog.Title className="command-sr-only">Commands &amp; notes</Dialog.Title>
        <Dialog.Description id={description} className="command-sr-only">Search workspace actions or any note. Use arrow keys to choose and Enter to open.</Dialog.Description>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
