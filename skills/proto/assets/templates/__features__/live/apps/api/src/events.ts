import type { IncomingMessage, ServerResponse } from 'node:http';

// In-memory fan-out for server-sent events. The event carries no payload: clients refetch
// the list, so the database stays the single source of truth and a missed event costs
// nothing. This works with ONE api process; with several instances the signal needs a
// shared bus (Postgres LISTEN/NOTIFY or Redis). See docs/adr for the decision.
const HEARTBEAT_MS = 15_000;

export function createChangeEvents(eventName: string) {
  const frame = `event: ${eventName}\ndata: {}\n\n`;
  const clients = new Map<ServerResponse, NodeJS.Timeout>();

  function detach(res: ServerResponse) {
    const timer = clients.get(res);
    if (timer) clearInterval(timer);
    clients.delete(res);
  }

  return {
    /** Takes over the response and keeps it open until the client goes away. */
    attach(req: IncomingMessage, res: ServerResponse) {
      res.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive',
        'x-accel-buffering': 'no', // tells nginx not to buffer the stream
      });
      res.write('retry: 3000\n\n');
      // A heartbeat comment keeps proxies and phones from dropping an idle connection.
      clients.set(
        res,
        setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS),
      );
      req.on('close', () => detach(res));
      // Signal immediately so a (re)connecting client catches up on anything it missed.
      res.write(frame);
    },
    publish() {
      for (const res of clients.keys()) res.write(frame);
    },
    closeAll() {
      for (const res of [...clients.keys()]) {
        detach(res);
        res.end();
      }
    },
    get size() {
      return clients.size;
    },
  };
}
