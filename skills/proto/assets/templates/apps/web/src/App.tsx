import type { Item } from '@__APP_NAME__/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { api } from './api.js';

export function App() {
  const [health, setHealth] = useState<'checking' | 'ok' | 'down'>('checking');
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .health()
      .then(() => setHealth('ok'))
      .catch(() => setHealth('down'));
    api
      .listItems()
      .then(setItems)
      .catch((e: Error) => setError(e.message));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await api.createItem({ name });
      setItems((prev) => [created, ...prev]);
      setName('');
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
          aria-label="New item name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New item"
        />
        <button type="submit" disabled={!name.trim()}>
          Add
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            {item.name} <small>{new Date(item.createdAt).toLocaleString()}</small>
          </li>
        ))}
      </ul>
    </main>
  );
}
