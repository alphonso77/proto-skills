import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App.js';

describe('App', () => {
  it('renders the title and reports API health', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const body = url.endsWith('/health') ? { status: 'ok', uptimeSeconds: 1 } : [];
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );
    render(<App />);
    expect(screen.getByRole('heading', { name: '__APP_NAME__' })).toBeInTheDocument();
    expect(await screen.findByTestId('health')).toHaveTextContent('ok');
    vi.unstubAllGlobals();
  });
});
