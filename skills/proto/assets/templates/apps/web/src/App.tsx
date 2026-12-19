import type { __ENTITY_PASCAL__ } from '@__APP_NAME__/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { api } from './api.js';

export function App() {
  const [health, setHealth] = useState<'checking' | 'ok' | 'down'>('checking');
  const [rows, setRows] = useState<__ENTITY_PASCAL__[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .health()
      .then(() => setHealth('ok'))
      .catch(() => setHealth('down'));
    api
      .list__ENTITY_PASCAL_PLURAL__()
      .then(setRows)
      .catch((e: Error) => setError(e.message));
  }, []);
__IF_LIVE__

  // Live updates: the API pushes a `__ENTITY__-changed` signal over server-sent events;
  // refetch on each one. EventSource reconnects by itself and the API signals on reconnect.
  useEffect(() => {
    const source = new EventSource('/api/v1/__ENTITY__/events');
    source.addEventListener('__ENTITY__-changed', () => {
      api
        .list__ENTITY_PASCAL_PLURAL__()
        .then((next) =>
          setRows((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next)),
        )
        .catch(() => {});
    });
    return () => source.close();
  }, []);
__END_IF__

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await api.create__ENTITY_PASCAL__({ name });
      setRows((prev) => [created, ...prev]);
      setName('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function onDelete(id: number) {
    setError(null);
    try {
      await api.delete__ENTITY_PASCAL__(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <main>
      <h1>__APP_NAME__</h1>
      <p>
        API: <strong data-testid="health">{health}</strong>
      </p>
      <form onSubmit={onSubmit}>
        <input
          aria-label="New __ENTITY_ONE__ name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New __ENTITY_ONE__"
        />
        <button type="submit" disabled={!name.trim()}>
          Add
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            {row.name} <small>{new Date(row.createdAt).toLocaleString()}</small>{' '}
            <button
              type="button"
              aria-label={`Delete ${row.name}`}
              onClick={() => onDelete(row.id)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
