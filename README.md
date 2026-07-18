# Team Availability Tracker

A dashboard of team members with availability toggles. Status changes are
saved to the backend immediately and pushed live to every other open tab or
browser via **Server-Sent Events (SSE)** — no polling, no page refresh.

## Stack

- **Backend:** Node.js + Express
- **Storage:** JSON file (`data/users.json`)
- **Live sync:** SSE (`GET /api/stream`) — the server keeps a set of open
  connections and pushes an event to all of them whenever a status changes
- **Frontend:** plain HTML/CSS/JS, `EventSource` for the live stream

## Run it

```bash
npm install
npm start
```

Open `http://localhost:3004` — and open it again in a second tab. Toggle a
status in one tab and watch it update in the other without reloading. The
small dot next to the title turns green and pulses once the live connection
is established.

## API

| Method | Route                     | Body                        | Description                          |
|--------|---------------------------|------------------------------|----------------------------------------|
| GET    | `/api/users`              | —                            | List all team members                  |
| PATCH  | `/api/users/:id/status`   | `{ status }`                 | Set status: `available`/`busy`/`offline` |
| POST   | `/api/users`              | `{ name, role }`              | Add a team member                      |
| GET    | `/api/stream`             | —                            | SSE stream of live status changes      |
| GET    | `/api/health`             | —                            | Health check + connected client count  |

## How the live sync works

1. Each browser tab opens a persistent connection to `GET /api/stream`.
2. The server keeps every open connection in a `Set`.
3. When any client calls `PATCH /api/users/:id/status`, the server saves the
   change, then writes an SSE event to *every* connection in that set.
4. Every tab's `EventSource` listener receives the event and re-renders —
   including the tab that made the change, and any other tab/device open on
   the page.

This is a one-way (server → client) push, which is enough for this use case
and needs no extra dependency (no Socket.IO) since SSE is built into both
Node's `http` module and every modern browser.

## Notes

- Restarting the server drops all SSE connections; clients will show the
  live dot as disconnected until you reload the page (a production version
  would add automatic client-side reconnect/backoff).
- This demo has no authentication, so any visitor can change anyone's
  status — pair it with the `auth-jwt-app` project if you want to require
  login first.
