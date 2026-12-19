__IF_LIVE__
import { fetch as streamFetch } from 'expo/fetch';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { BASE_URL } from './api';

// Server-sent events over expo/fetch (a streaming fetch, included in Expo Go). Calls
// onChange whenever the API sends the named event; the API also sends one on every
// (re)connect, so a reconnect always catches up. Reconnects after errors and when the app
// returns to the foreground, because iOS can silently kill a backgrounded socket.
const RETRY_MS = 2000;

export function useChangeEvents(path: string, eventName: string, onChange: () => void) {
  const latest = useRef(onChange);
  latest.current = onChange;

  useEffect(() => {
    let stopped = false;
    let controller = new AbortController();

    async function connect() {
      while (!stopped) {
        controller = new AbortController();
        try {
          const res = await streamFetch(`${BASE_URL}${path}`, {
            headers: { accept: 'text/event-stream', 'ngrok-skip-browser-warning': '1' },
            signal: controller.signal,
          });
          if (!res.ok || !res.body) throw new Error(`events ${res.status}`);
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let end = buffer.indexOf('\n\n');
            while (end !== -1) {
              const frame = buffer.slice(0, end);
              buffer = buffer.slice(end + 2);
              if (frame.includes(`event: ${eventName}`)) latest.current();
              end = buffer.indexOf('\n\n');
            }
          }
        } catch {
          // dropped or aborted: fall through to the retry delay
        }
        if (!stopped) await new Promise((r) => setTimeout(r, RETRY_MS));
      }
    }

    connect();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        latest.current();
        controller.abort(); // the loop reconnects
      }
    });
    return () => {
      stopped = true;
      controller.abort();
      sub.remove();
    };
  }, [path, eventName]);
}
__END_IF__
__IF_NOT_LIVE__
// Live updates are off for this project (prototype.yaml: live_updates). Re-scaffold with
// --live-updates sse, or add server-sent events by hand, to fill this hook in.
export function useChangeEvents(_path: string, _eventName: string, _onChange: () => void) {}
__END_IF__
