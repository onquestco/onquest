'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { CloseIcon } from './icons';

// A bottom sheet on phones, a centred panel on wider screens. Built on <dialog>, so focus is
// trapped, Escape closes it and the page behind is inert without extra code. On desktop (lg, OQ-5)
// the drag handle goes and a Close button appears: a mouse can't swipe a sheet down.

type Props = {
  open: boolean;
  onClose: () => void;
  /** Shown as the sheet's heading and used as its accessible name. */
  title: string;
  children: ReactNode;
};

export function Sheet({ open, onClose, title, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Closing because `open` turned false isn't the person closing it: don't report it. Otherwise a
  // sheet that hides itself to show a confirm step (Delete Quest, OQ-1) would close the whole flow.
  const closingFromProp = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) {
      closingFromProp.current = true;
      element.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={() => {
        if (closingFromProp.current) closingFromProp.current = false;
        else onClose();
      }}
      // A tap on the backdrop lands on the dialog itself, not on its content.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="m-0 mt-auto w-full max-w-none rounded-t-lg bg-surface p-0 text-ink backdrop:bg-night/50 sm:m-auto sm:max-w-md sm:rounded-lg"
    >
      <div className="flex max-h-[85svh] flex-col gap-4 overflow-y-auto px-4 pt-3 pb-8 lg:pt-4">
        <span aria-hidden className="mx-auto h-1 w-10 rounded-pill bg-line lg:hidden" />
        <h2 className="text-lead font-semibold lg:pr-12">{title}</h2>
        {children}
      </div>
      {/* Last, so the dialog's first focus lands where it does on phones. */}
      <SheetCloseButton onClose={onClose} />
    </dialog>
  );
}

/** Desktop only. The open modal <dialog> is position: fixed, so this sits in its top-right corner. */
export function SheetCloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      aria-label="Close"
      onClick={onClose}
      className="absolute top-2 right-2 hidden size-11 items-center justify-center rounded-pill text-ink-muted hover:bg-brand-wash focus-visible:outline-2 focus-visible:outline-brand-strong lg:flex"
    >
      <CloseIcon />
    </button>
  );
}
