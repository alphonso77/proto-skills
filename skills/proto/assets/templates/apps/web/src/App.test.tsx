import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.js';
__IF_LIVE__

// jsdom has no EventSource; this fake lets a test fire the server's change signal.
class FakeEventSource {
  static instances: FakeEventSource[] = [];
  listeners = new Map<string, () => void>();
  closed = false;
  constructor(public url: string) {
    FakeEventSource.instances.push(this);
  }
  addEventListener(type: string, fn: () => void) {
    this.listeners.set(type, fn);
  }
  close() {
    this.closed = true;
  }
}
__END_IF__

type Row = { id: number; name: string; createdAt: string };

function stubApi(rows: () => Row[]) {
__IF_LIVE__
  vi.stubGlobal('EventSource', FakeEventSource);
__END_IF__
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === 'DELETE') return new Response(null, { status: 204 });
      const body = url.endsWith('/health') ? { status: 'ok', uptimeSeconds: 1 } : rows();
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
}

// Testing Library only auto-cleans with Vitest globals on, which this project leaves off.
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
__IF_LIVE__
  FakeEventSource.instances = [];
__END_IF__
});

describe('App', () => {
  it('renders the title and reports API health', async () => {
    stubApi(() => []);
    render(<App />);
    expect(screen.getByRole('heading', { name: '__APP_NAME__' })).toBeInTheDocument();
    expect(await screen.findByTestId('health')).toHaveTextContent('ok');
  });

  it('deletes a row through the API', async () => {
    stubApi(() => [{ id: 7, name: 'to-delete', createdAt: new Date().toISOString() }]);
    render(<App />);
    const button = await screen.findByRole('button', { name: 'Delete to-delete' });
    await act(async () => button.click());
    expect(screen.queryByText(/to-delete/)).not.toBeInTheDocument();
    const calls = (fetch as unknown as { mock: { calls: [string, RequestInit?][] } }).mock.calls;
    expect(
      calls.some(([url, init]) => url === '/api/v1/__ENTITY__/7' && init?.method === 'DELETE'),
    ).toBe(true);
  });
__IF_LIVE__

  it('refetches the list when the server signals a change', async () => {
    let rows: Row[] = [];
    stubApi(() => rows);
    render(<App />);
    await screen.findByTestId('health');
    const source = FakeEventSource.instances[0];
    expect(source?.url).toBe('/api/v1/__ENTITY__/events');

    rows = [{ id: 1, name: 'pushed-row', createdAt: new Date().toISOString() }];
    await act(async () => source?.listeners.get('__ENTITY__-changed')?.());
    expect(await screen.findByText(/pushed-row/)).toBeInTheDocument();
  });
__END_IF__
});
