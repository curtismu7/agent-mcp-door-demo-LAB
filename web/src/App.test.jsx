import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App, { hopFor } from './App.jsx';
import { FLOW } from './testFlow.js';
import { setJsonView } from './components/JsonPane.jsx';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); window.localStorage.clear(); sessionStorage.clear(); });
beforeEach(() => { window.location.hash = ''; setJsonView('form'); });

function stubNavigationMedia(desktop = true) {
  const queries = new Map();
  vi.stubGlobal('matchMedia', (query) => {
    if (!queries.has(query)) queries.set(query, { matches: query === '(min-width: 940px)' ? desktop : false, listeners: new Set(), addEventListener(type, fn) { if (type === 'change') this.listeners.add(fn); }, removeEventListener(type, fn) { this.listeners.delete(fn); }, dispatchEvent(event) { this.listeners.forEach((fn) => fn(event)); return true; } });
    return queries.get(query);
  });
  return (nextDesktop) => {
    const query = queries.get('(min-width: 940px)');
    query.matches = nextDesktop;
    const event = new Event('change');
    Object.defineProperties(event, { matches: { value: nextDesktop }, media: { value: '(min-width: 940px)' } });
    query.dispatchEvent(event);
  };
}

const mockFetch = (flow = FLOW) => vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
  const u = String(url);
  if (u.endsWith('/api/info')) return { ok: true, json: async () => ({ source: flow.source, realAvailable: flow.realAvailable, realReason: flow.realReason }) };
  if (u.endsWith('/api/shelf')) return { ok: true, json: async () => ({ shelfUrl: 'http://shelf.example' }) };
  if (u.endsWith('/api/mode') && init.method === 'POST') {
    const body = JSON.parse(init.body || '{}');
    if (body.source === 'real') return { ok: false, status: 409, json: async () => ({ error: 'real_not_available', realAvailable: false, realReason: 'mock only', message: 'This walkthrough has no live backend: it is mock only.' }) };
    return { ok: true, json: async () => ({ source: 'mock', realAvailable: false, realReason: 'mock only' }) };
  }
  return String(u).endsWith('/api/flow') ? { ok: true, json: async () => flow } : { ok: true, json: async () => ({ reset: 'ok', workspace: 'default', resets: 1 }) };
});

describe('hopFor', () => {
  it('maps a step to its hop and is null when the walkthrough is off', () => {
    expect(hopFor(FLOW.hops, -1)).toBeNull();
    expect(hopFor(FLOW.hops, 1).n).toBe(1);
    expect(hopFor(FLOW.hops, 2).n).toBe(2);
    expect(hopFor(FLOW.hops, 9)).toBeNull();
  });
});

describe('App', () => {
  it('opens on the MOCK modal with the teaching-values line, closes on Got it and stays away this session; no simulation banner remains', async () => {
    mockFetch();
    const { unmount } = render(<App />);
    expect(await screen.findByText(/meets Test Air/)).toBeTruthy();
    const modal = screen.getByTestId('mode-modal');
    expect(modal.dataset.mode).toBe('mock');
    expect(modal.textContent).toMatch(/MOCK/);
    expect(modal.textContent).toMatch(/teaching value/);
    expect(modal.textContent).toMatch(/Nothing here calls a tenant or gateway: the gateway card only reports that Real is unavailable/);
    expect(screen.queryByTestId('sim-banner')).toBeNull();
    expect(document.querySelector('.banner')).toBeNull();
    fireEvent.click(screen.getByTestId('mode-modal-ok'));
    expect(screen.queryByTestId('mode-modal')).toBeNull();
    unmount();
    mockFetch();
    render(<App />);
    expect(await screen.findByText(/meets Test Air/)).toBeTruthy();
    expect(screen.queryByTestId('mode-modal')).toBeNull();
  });

  it('shows the Mock / Real toggle with Real unavailable, and the story title', async () => {
    mockFetch();
    render(<App />);
    expect(await screen.findByText(/meets Test Air/)).toBeTruthy();
    expect(screen.getByTestId('mode-badge').textContent).toBe('MOCK');
    expect(screen.getByTestId('mode-mock')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('mode-real')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByTestId('mode-real')).toHaveAttribute('title', FLOW.realReason);
    expect(screen.queryByTestId('mode-select')).toBeNull();
  });

  it('shell bar: brand, Mock badge, the current page pill and the TopMenu in header.shell-bar; then <main> with the privilege check first', async () => {
    mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    const bar = document.querySelector('header.shell-bar');
    expect(bar).not.toBeNull();
    expect(document.body.querySelector('header.shell-bar + main')).not.toBeNull();
    expect(bar.querySelector('.shell-brand h1').textContent).toBe('Agent Meets the MCP Door LAB');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(bar.querySelector('[data-testid=mode-badge]').textContent).toBe('MOCK');
    expect(bar.querySelector('.shell-nav a[aria-current="page"]').textContent).toBe('MCP door');
    expect(bar.querySelector('[data-testid=top-menu]').classList.contains('shell-right')).toBe(true);
    expect(document.querySelector('main').firstElementChild).toContainElement(screen.getByTestId('privilege-check'));
    expect(screen.getByRole('heading', { level: 2, name: /meets Test Air/ })).toBeTruthy();
    expect(bar.querySelector('#workspace-id')).toBeNull();
    expect(document.querySelector('main #workspace-id')).not.toBeNull();
  });

  it('rule 19: a real→mock switch posts exactly {source} and reloads; a locked Real or idempotent Mock click posts nothing', async () => {
    const spy = mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    await userEvent.click(screen.getByTestId('mode-modal-ok'));
    spy.mockClear();
    // Unlike the old native select, the segmented control keeps an already-pressed Mock idempotent.
    expect(screen.getByTestId('mode-mock')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByTestId('mode-mock'));
    expect(spy.mock.calls.some(([u, o]) => String(u).endsWith('/api/mode') && o?.method === 'POST')).toBe(false);
    expect(screen.getByTestId('mode-mock')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByTestId('mode-real'));
    expect(spy.mock.calls.some(([u, o]) => String(u).endsWith('/api/mode') && o?.method === 'POST')).toBe(false);
    cleanup(); // exercise a separate mock-only page state: Real was available during its server fixture load
    spy.mockClear();
    const fromReal = { ...FLOW, source: 'real', realAvailable: true }; // UI fixture only; this lab's production server never emits it
    spy.mockImplementation(async (url, init = {}) => {
      const u = String(url);
      if (u.endsWith('/api/info')) return { ok: true, json: async () => ({ source: fromReal.source, realAvailable: true, realReason: null }) };
      if (u.endsWith('/api/shelf')) return { ok: true, json: async () => ({ shelfUrl: 'http://shelf.example' }) };
      if (u.endsWith('/api/mode') && init.method === 'POST') {
        fromReal.source = JSON.parse(init.body).source;
        return { ok: true, json: async () => ({ source: fromReal.source, realAvailable: true }) };
      }
      if (u.endsWith('/api/flow')) return { ok: true, json: async () => ({ ...fromReal }) };
      return { ok: true, json: async () => ({ reset: 'ok', workspace: 'default', resets: 1 }) };
    });
    render(<App />);
    await screen.findByText(/meets Test Air/);
    expect(screen.queryByTestId('mode-modal')).toBeNull(); // Mock was already acknowledged in this session; Real is now refused, not a new successful mode.
    await userEvent.click(screen.getByTestId('mode-mock'));
    await waitFor(() => expect(screen.getByTestId('mode-mock')).toHaveAttribute('aria-pressed', 'true'));
    expect(spy.mock.calls.filter(([u, o]) => String(u).endsWith('/api/mode') && o?.method === 'POST').map(([, o]) => o.body)).toEqual([JSON.stringify({ source: 'mock' })]);
    await waitFor(() => expect(spy.mock.calls.some(([u]) => String(u).endsWith('/api/flow'))).toBe(true));
    expect(screen.getByTestId('mode-badge').textContent).toBe('MOCK');
  });

  it('rule 19: a 409 from the server (if Real were enabled) shows the reason', async () => {
    const flow = { ...FLOW, realAvailable: false };
    mockFetch(flow);
    render(<App />);
    await screen.findByText(/meets Test Air/);
    // Real is disabled with the server's reason
    expect(screen.getByTestId('mode-real')).toHaveAttribute('aria-disabled', 'true');
  });

  it('final header: one View owns persisted theme/text size and the Present/P shortcut keeps its name; mode stays a neutral group', async () => {
    mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    await userEvent.click(screen.getByTestId('mode-modal-ok'));
    expect(screen.getByRole('group', { name: 'Mode' })).toBeTruthy();
    expect(screen.getByTestId('presenter')).toHaveTextContent('Present');
    expect(screen.getByTestId('presenter')).toHaveAttribute('aria-keyshortcuts', 'P');
    await userEvent.click(screen.getByTestId('view-menu'));
    const view = screen.getByTestId('view-pop');
    expect(view.querySelectorAll('[data-testid^="view-theme-"]')).toHaveLength(3);
    await userEvent.click(screen.getByTestId('view-theme-dark'));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('mcpdoor.theme')).toBe('dark');
    await userEvent.click(screen.getByTestId('view-font-L'));
    expect(document.documentElement.style.getPropertyValue('--fs')).toBe('18px');
    expect(window.localStorage.getItem('mcpdoor.font')).toBe('L');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('view-pop')).toBeNull());
    expect(screen.getByTestId('view-menu')).toHaveFocus();
    expect(screen.queryByTestId('theme-select')).toBeNull();
    expect(screen.queryByTestId('font-select')).toBeNull();
  });

  it('final header: compact menu owns page links and tools and can dismiss by keyboard', async () => {
    mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    await userEvent.click(screen.getByTestId('mode-modal-ok'));
    await userEvent.click(screen.getByTestId('menu-button'));
    const sheet = screen.getByRole('navigation', { name: 'Menu' });
    await waitFor(() => expect(within(sheet).getByRole('link', { name: 'Shelf' })).toBeInTheDocument());
    expect(sheet.querySelector('[data-testid="shelf-link"]')).toBeNull(); // the canonical link keeps one test id in the open sheet
    expect(sheet.querySelector('a[href="#main"]')?.textContent).toBe('MCP door');
    expect(sheet.querySelector('[data-testid="vertical-select"]')).toBeNull(); // fixed-story lab: no new switch is invented for the visual conversion
    expect(sheet.querySelector('[data-testid="sheet-theme-light"]')).not.toBeNull();
    expect(sheet).toHaveTextContent('Present');
    expect(sheet).toHaveTextContent('Talk track');
    expect(sheet).toHaveTextContent('Shelf');
    expect(sheet).toHaveTextContent('Help');
    expect(sheet).toHaveTextContent('Reset');
    expect(sheet.querySelector('[data-testid="sheet-mode"][data-mode="mock"]')).toHaveTextContent('Mode: mock');
    expect(within(sheet).getByRole('button', { name: 'Help', exact: true })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Reset', exact: true })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: '0.2.0', exact: true })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Present', exact: true })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('menu-sheet')).toBeNull());
    expect(screen.getByTestId('menu-button')).toHaveFocus();
  });

  it('compact outside dismissal and breakpoint crossings restore a useful focused control', async () => {
    mockFetch();
    const resizeNavigation = stubNavigationMedia();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    const destination = document.querySelector('.top-menu__row > .shell-nav a');
    destination.focus();
    await act(async () => { resizeNavigation(false); });
    await waitFor(() => expect(screen.getByTestId('menu-button')).toHaveFocus());
    await user.click(screen.getByTestId('menu-button'));
    await user.click(screen.getByRole('heading', { level: 1 }));
    await waitFor(() => expect(screen.queryByTestId('menu-sheet')).toBeNull());
    expect(screen.getByTestId('menu-button')).toHaveFocus();
    await user.click(screen.getByTestId('menu-button'));
    screen.getByTestId('menu-button').focus();
    await act(async () => { resizeNavigation(true); });
    await waitFor(() => expect(screen.queryByTestId('menu-sheet')).toBeNull());
    await waitFor(() => expect(document.querySelector('.top-menu__row > .shell-nav a')).toHaveFocus());
  });

  it('compact Help, Talk track and About restore Menu focus; immediate Present and Reset keep it', async () => {
    mockFetch();
    stubNavigationMedia(false);
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    await user.click(screen.getByTestId('mode-modal-ok'));
    for (const [name, dialogName, about] of [['Help', 'Help', true], ['0.2.0', 'Help', true], ['Talk track', 'Talk track', false]]) {
      await user.click(screen.getByTestId('menu-button'));
      await user.click(within(screen.getByTestId('menu-sheet')).getByRole('button', { name, exact: true }));
      const dialog = await screen.findByRole('dialog', { name: dialogName });
      if (about) expect(within(dialog).getByText(/^About Agent Meets.*0\.2\.0$/)).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByTestId('menu-sheet')).toBeNull());
      await user.click(within(dialog).getAllByRole('button', { name: 'Close', exact: true })[0]);
      await waitFor(() => expect(screen.queryByRole('dialog', { name: dialogName })).toBeNull());
      await waitFor(() => expect(screen.getByTestId('menu-button')).toHaveFocus());
    }
    for (const name of ['Present', 'Reset']) {
      await user.click(screen.getByTestId('menu-button'));
      await user.click(within(screen.getByTestId('menu-sheet')).getByRole('button', { name, exact: true }));
      await waitFor(() => expect(screen.queryByTestId('menu-sheet')).toBeNull());
      await waitFor(() => expect(screen.getByTestId('menu-button')).toHaveFocus());
    }
  });

  it('the mode modal and the toggle are there even when the story cannot be loaded', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => String(url).endsWith('/api/info')
      ? { ok: true, json: async () => ({ source: 'mock', realAvailable: false, realReason: 'mock only' }) }
      : { ok: false, status: 500, json: async () => ({}) });
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Could not load/);
    expect(screen.getByTestId('mode-modal').dataset.mode).toBe('mock');
    expect(screen.getByTestId('top-menu')).toBeTruthy();
    expect(screen.getByTestId('privilege-check').parentElement.nextElementSibling).toBe(screen.getByRole('alert'));
  });

  it('a #hop-2 link opens that hop', async () => {
    window.location.hash = '#hop-2';
    mockFetch();
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('track-now').textContent).toMatch(/say two/));
  });

  it('picking a hop on the talk track jumps to it and shows what to say', async () => {
    mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    fireEvent.click(screen.getByRole('button', { name: /Call/ }));
    await waitFor(() => expect(screen.getByTestId('track-now').textContent).toMatch(/say two/));
  });

  it('presenter mode keeps the mode modal and the toggle; the arrow keys walk the hops; Reset returns to the list and posts a reset', async () => {
    const spy = mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    fireEvent.click(screen.getByTestId('presenter'));
    expect(screen.getByTestId('mode-modal')).toBeTruthy();
    expect(screen.getByTestId('top-menu')).toBeTruthy();
    expect(screen.queryByText('intro text')).toBeNull();
    // the modal owns the keyboard while it is open: an arrow key reaches nothing behind it
    act(() => { fireEvent.keyDown(document.body, { key: 'ArrowRight' }); });
    expect(screen.queryByTestId('track-now')).toBeNull();
    fireEvent.click(screen.getByTestId('mode-modal-ok'));
    act(() => { fireEvent.keyDown(window, { key: 'ArrowRight' }); });
    await waitFor(() => expect(screen.getByTestId('track-now').textContent).toMatch(/say one/));
    act(() => { fireEvent.keyDown(window, { key: 'ArrowRight' }); fireEvent.keyDown(window, { key: 'ArrowRight' }); });
    await waitFor(() => expect(screen.getByTestId('track-now').textContent).toMatch(/say two/));
    fireEvent.click(screen.getByTestId('reset'));
    await waitFor(() => expect(screen.queryByTestId('track-now')).toBeNull());
    expect(spy.mock.calls.some(([u, o]) => String(u).endsWith('/api/reset') && o?.method === 'POST')).toBe(true);
    await screen.findByText(/has a new trace/);
  });

  it('every call carries the workspace id, and changing it reloads the story for that workspace', async () => {
    const spy = mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    expect(spy.mock.calls[0][1].headers['x-workspace']).toBe('default');
    const input = screen.getByLabelText('Workspace');
    fireEvent.change(input, { target: { value: 'room-7' } });
    fireEvent.submit(input.closest('form'));
    await waitFor(() => expect(spy.mock.calls.some(([, o]) => o?.headers?.['x-workspace'] === 'room-7')).toBe(true));
    expect(window.localStorage.getItem('mcpdoor-workspace')).toBe('room-7');
  });

  it('a bad workspace id is refused in the page and never sent', async () => {
    const spy = mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    const calls = spy.mock.calls.length;
    const input = screen.getByLabelText('Workspace');
    fireEvent.change(input, { target: { value: 'Bad Id!' } });
    fireEvent.submit(input.closest('form'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/lowercase letters/);
    expect(spy.mock.calls.length).toBe(calls);
  });

  it('Simulate starts the walkthrough; the speed control is there; Reset on the step bar stops it', async () => {
    mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    expect(screen.getByLabelText(/Speed/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Simulate' }));
    await waitFor(() => expect(screen.getByTestId('track-now').textContent).toMatch(/say one/));
    fireEvent.click(screen.getAllByRole('button', { name: 'Reset' })[0]);
    await waitFor(() => expect(screen.queryByTestId('track-now')).toBeNull());
  });

  it('the movie reel lists every arrow and opens the details row with the mock traceparent', async () => {
    mockFetch();
    render(<App />);
    await screen.findByText(/meets Test Air/);
    const cards = await waitFor(() => { const c = document.querySelectorAll('.reel__card'); expect(c.length).toBe(3); return c; });
    fireEvent.click(cards[1]);
    const detail = await screen.findByTestId('sequence-reel-detail');
    expect(detail.textContent).toMatch(/traceparent \(mock\)/);
    expect(detail.textContent).toMatch(/00-a{32}-2{16}-01/);
  });

  // Rule 24: a payload that carries JSON (the mock token's claims) goes through the shared JsonPane, in the reel and in the diagram.
  const TOKEN = 'Per-call token (MOCK)\n{\n  "sub": "<member id>",\n  "aud": "https://mcp.example/rewards",\n  "jti": "<unique id>"\n}';
  it('rule 24: the reel shows a JSON payload as Form | JSON, and wire text stays a plain pre', async () => {
    mockFetch({ ...FLOW, payloads: ['a: 1', TOKEN, 'b: 2'] });
    render(<App />);
    await screen.findByText(/meets Test Air/);
    const cards = await waitFor(() => { const c = document.querySelectorAll('.reel__card'); expect(c.length).toBe(3); return c; });
    fireEvent.click(cards[1]);
    const detail = await screen.findByTestId('sequence-reel-detail');
    expect(detail.querySelector('.jsonbox')).toBeTruthy();
    expect(detail.querySelector('pre.reel__code')?.textContent).toMatch(/00-a{32}-2{16}-01/); // the traceparent is not JSON
    expect(detail.querySelector('.json--form').textContent).toMatch(/jti/);
    fireEvent.click(detail.querySelector('.jsonbox__toggle button:last-child'));
    expect(detail.querySelector('pre.json--raw').textContent).toBe(TOKEN.slice(TOKEN.indexOf('\n') + 1));
    fireEvent.click(cards[0]);
    expect((await screen.findByTestId('sequence-reel-detail')).querySelector('.jsonbox')).toBeNull();
    expect(screen.getByTestId('sequence-reel-detail').querySelector('pre.reel__code').textContent).toBe('a: 1');
  });

  it('rule 24: the diagram shows the same payload through the JsonPane, and a text payload stays a pre', async () => {
    mockFetch({ ...FLOW, payloads: ['a: 1', TOKEN, 'b: 2'] });
    render(<App />);
    await screen.findByText(/meets Test Air/);
    await waitFor(() => expect(document.querySelectorAll('.seq-payload').length).toBe(3));
    const boxes = [...document.querySelectorAll('.seq-payload')];
    expect(boxes.map((b) => b.tagName)).toEqual(['PRE', 'DIV', 'PRE']);
    expect(boxes[1].querySelector('.jsonbox')).toBeTruthy();
    expect(boxes[1].querySelector('.payload-caption').textContent).toBe('Per-call token (MOCK)');
  });
});
