# __ADR__. Live updates with server-sent events

status: accepted
date: __DATE__
deciders: project owner
supersedes: 
superseded-by: 

## Context

A change made on one client should appear on the others without a manual refresh. Polling
is simple but costs a request per client per tick and adds up to one interval of delay. All
clients in this repo can read a response stream (browsers natively; Expo's `fetch` on the
phone), so a push mechanism is feasible without extra infrastructure.

## Options considered

1. **Polling** – trivial and stateless; constant request volume and latency up to the interval.
2. **Server-sent events** – one long-lived HTTP response per client; one-way; works through ordinary HTTP proxies; browsers reconnect natively; needs a small piece of server state.
3. **WebSockets** – two-way; more machinery than a one-way notification needs.

## Decision

Server-sent events. The API keeps an in-memory set of open responses (`apps/api/src/events.ts`)
and sends a payload-free `__ENTITY__-changed` event on connect and after each create or
delete. Clients refetch the list on each event, so the database stays the source of truth.

## Consequences

- Good: near-instant updates with no steady polling traffic; one code path for every client.
- Accepted cost: the hub is per process. With more than one API instance, a change handled by one will not reach clients connected to another. Move the signal to a shared bus (Postgres LISTEN/NOTIFY or Redis) before scaling out, and supersede this ADR.
- Each open stream holds a connection; shutdown closes them so deploys do not hang.
- The stream route bypasses helmet and CORS headers (Fastify hijacks the reply). The web client is same-origin and native apps ignore CORS; revisit if a browser on another origin needs it.
- The stream is as unauthenticated as the rest of the API.
