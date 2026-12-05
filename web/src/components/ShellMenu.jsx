import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import TopMenu from '../top-menu/TopMenu.jsx';
import { VerifyBadge } from './VerifyMark.jsx';

export const CompactNavigationContext = createContext(true);
export const SheetDismissContext = createContext(null);
// App-owned behavior around the pinned TopMenu; CSS owns presentation.
export const desktopNavigation = () => (typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 940px)').matches : true);

export function useSheetPlacement() {
  const root = useRef(null);
  const [sheet, setSheet] = useState(false);
  useLayoutEffect(() => { setSheet(!root.current?.closest('.top-menu__row')); }, []);
  return { root, sheet };
}

export function ShellNavigation({ children }) {
  const { root, sheet } = useSheetPlacement();
  const desktop = useContext(CompactNavigationContext);
  const dismiss = useContext(SheetDismissContext);
  const hidden = !sheet && !desktop;
  return <nav ref={root} className={`shell-nav${sheet ? ' sheet-views' : ''}`} aria-label="Pages" aria-hidden={hidden || undefined} inert={hidden ? '' : undefined} onClick={() => { if (sheet) dismiss?.(); }}>{children}</nav>;
}

function HeaderExtras({ shelf, mode }) {
  const { root, sheet } = useSheetPlacement();
  if (!sheet) return <span ref={root} className="shell-sheet-tools" />;
  return <span ref={root} className="shell-sheet-tools">
    <p className="mode-chip" data-mode={mode} data-testid="sheet-mode">Mode: {mode}</p>
    <span data-testid="verify-mark"><VerifyBadge mark={shelf?.demos?.find((demo) => demo.id === 'agent-mcp-door-demo')?.verification} /></span>
  </span>;
}

/** Keyboard, selection and focus behavior around (never inside) the pinned TopMenu. */
export default function ShellMenu({ shelfHeaders = () => ({}), mode, children, ...props }) {
  const root = useRef(null);
  const [desktop, setDesktop] = useState(desktopNavigation);
  const [shelf, setShelf] = useState(null);
  const focusedDestination = useRef(false);
  const dismissRef = useRef(null);
  const toolOpenerRef = useRef(null);
  const toolDialogRef = useRef(null);
  const menu = () => root.current?.querySelector('[data-testid="menu-button"]');
  const sheet = () => root.current?.querySelector('[data-testid="menu-sheet"]');
  const dismiss = (focusMenu = true) => {
    if (!sheet()) return false;
    const destination = focusMenu || !desktopNavigation()
      ? menu()
      : root.current?.querySelector('.top-menu__row > .shell-nav [aria-current="page"]');
    menu()?.click();
    (destination || menu())?.focus({ preventScroll: true });
    return true;
  };
  dismissRef.current = dismiss;
  useEffect(() => {
    let alive = true;
    fetch('/api/shelf', { credentials: 'same-origin', headers: { Accept: 'application/json', ...shelfHeaders() } })
      .then((r) => (r.ok ? r.json() : null)).then((data) => { if (alive) setShelf(data); }).catch(() => { if (alive) setShelf(null); });
    return () => { alive = false; };
    // A workspace change reloads this app just as it did the previous separate Shelf/Verify reads.
  }, []);
  useEffect(() => {
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 940px)') : null;
    let frame;
    const breakpoint = () => {
      cancelAnimationFrame(frame);
      const focusedMenu = menu() === document.activeElement;
      const nav = root.current?.querySelector('.top-menu__row > .shell-nav');
      const navWasVisible = nav && getComputedStyle(nav).display !== 'none';
      const leavingDestination = focusedDestination.current || document.activeElement === document.body && navWasVisible;
      const open = Boolean(sheet());
      setDesktop(desktopNavigation());
      if (media?.matches && open) frame = requestAnimationFrame(() => dismissRef.current?.(false));
      else if (media?.matches && focusedMenu) frame = requestAnimationFrame(() => root.current?.querySelector('.top-menu__row > .shell-nav [aria-current="page"]')?.focus({ preventScroll: true }));
      else if (!media?.matches && (leavingDestination || open)) {
        focusedDestination.current = false;
        if (document.activeElement === menu()) return;
        const outgoing = document.activeElement;
        frame = requestAnimationFrame(() => {
          if (!media?.matches && (document.activeElement === document.body || document.activeElement === outgoing)) menu()?.focus({ preventScroll: true });
        });
      }
    };
    breakpoint();
    media?.addEventListener('change', breakpoint);
    return () => { media?.removeEventListener('change', breakpoint); cancelAnimationFrame(frame); };
  }, []);
  useEffect(() => {
    const key = (event) => {
      if (event.key !== 'Escape' || !sheet()) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    };
    const outside = (event) => {
      const openSheet = sheet();
      // A direct synthetic pointerdown has no matching click to toggle Menu.
      // Real pointer sequences are dismissed on their ensuing outside click.
      if (openSheet && !openSheet.contains(event.target) && !menu()?.contains(event.target)) dismiss();
    };
    const restoreAfterTool = (event) => {
      const opener = event.target.closest?.('.sheet__tools button');
      if (!opener || !sheet()?.contains(opener)) return;
      if (opener.textContent === 'Reset' || opener.textContent === 'Present' || opener.textContent === 'Exit present') {
        setTimeout(() => menu()?.focus({ preventScroll: true }), 0);
        return;
      }
      // The canonical sheet unmounts its opener. FloatingDialog cannot retain it;
      // verify dialog focus after this click, then track its eventual close.
      toolOpenerRef.current = opener;
      toolDialogRef.current = null;
      setTimeout(() => {
        if (!toolOpenerRef.current || toolDialogRef.current) return;
        toolDialogRef.current = [...document.querySelectorAll('[role="dialog"], dialog[open]')].find((dialog) => dialog.contains(document.activeElement)) || null;
        if (!toolDialogRef.current) {
          toolOpenerRef.current = null;
          menu()?.focus({ preventScroll: true });
        }
      });
    };
    const dialogObserver = new MutationObserver(() => {
      if (!toolOpenerRef.current || !toolDialogRef.current) return;
      if (!toolDialogRef.current.isConnected || !toolDialogRef.current.contains(document.activeElement)) {
        toolDialogRef.current = null;
        toolOpenerRef.current = null;
        menu()?.focus({ preventScroll: true });
      }
    });
    dialogObserver.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', key, true);
    document.addEventListener('click', outside, true);
    document.addEventListener('click', restoreAfterTool, true);
    return () => {
      dialogObserver.disconnect();
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('click', outside, true);
      document.removeEventListener('click', restoreAfterTool, true);
    };
  }, []);
  return <CompactNavigationContext.Provider value={desktop}><SheetDismissContext.Provider value={dismiss}><span ref={root} className="shell-menu" onFocus={(event) => {
    focusedDestination.current = event.target.matches('.top-menu__row > .shell-nav a');
  }} onBlurCapture={(event) => {
    if (!event.target.matches('.top-menu__row > .shell-nav a')) return;
    const hidden = !event.relatedTarget && !event.target.getClientRects().length;
    if (!hidden) {
      focusedDestination.current = false;
      if (!desktopNavigation() && !event.relatedTarget) menu()?.focus({ preventScroll: true });
    }
  }}><TopMenu shelfUrl={shelf?.shelfUrl} mode={mode} {...props} extra={<VerifyBadge mark={shelf?.demos?.find((demo) => demo.id === 'agent-mcp-door-demo')?.verification} note={false} />}>{children}<HeaderExtras shelf={shelf} mode={mode?.value ?? 'mock'} /></TopMenu></span></SheetDismissContext.Provider></CompactNavigationContext.Provider>;
}
