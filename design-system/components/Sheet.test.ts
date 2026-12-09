import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Sheet, SheetCloseButton } from './Sheet';

// Desktop sheets (desktop layout spec AC9). Rendered on the server, so no clicks: the Close
// button's own onClick is called directly.

// Children go in createElement's third argument; the cast says so to the props type.
const props = { open: true, onClose: () => undefined, title: 'Sign in' } as Parameters<typeof Sheet>[0];
const render = () => renderToStaticMarkup(createElement(Sheet, props, 'Body'));

describe('Sheet', () => {
  it('hides the drag handle and shows a Close button only from lg', () => {
    const html = render();
    expect(html).toMatch(/<span aria-hidden="true" class="[^"]*\blg:hidden\b/);
    expect(html).toMatch(/<button[^>]*aria-label="Close"[^>]*class="[^"]*\bhidden\b[^"]*\blg:flex\b/);
  });

  it('keeps the phone classes the sheet had before (mobile unchanged)', () => {
    const html = render();
    expect(html).toContain('m-0 mt-auto w-full max-w-none rounded-t-lg bg-surface p-0 text-ink');
    expect(html).toContain('mx-auto h-1 w-10 rounded-pill bg-line');
    expect(html).toContain('flex max-h-[85svh] flex-col gap-4 overflow-y-auto px-4 pt-3 pb-8');
  });

  it('Close calls onClose', () => {
    const onClose = vi.fn();
    const button = SheetCloseButton({ onClose }) as ReactElement<{ onClick: () => void }>;
    button.props.onClick();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
