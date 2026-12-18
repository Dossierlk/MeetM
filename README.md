# MeetM

**A different way to meet.**

MeetM is a lightweight, browser-first space for temporary voice rooms, gaming groups, and casual conversations. No account required to join a room.

## Product principles

- Fast, lightweight, and mobile-responsive.
- Public rooms with host-approved join requests.
- Private rooms accessible through invite links.
- Temporary guest identities; no permanent user profiles.
- Room-scoped text chat.
- Voice and optional screen sharing are planned through LiveKit.

## Architecture

| Area | Technology |
| --- | --- |
| Web app | React, TypeScript, Vite |
| API | Cloudflare Workers, Hono |
| Temporary party state | Cloudflare Durable Objects |
| Voice and screen sharing | LiveKit Cloud (not connected yet) |
| Abuse protection | Cloudflare Turnstile (not connected yet) |
| Package manager | pnpm workspaces |

## Repository layout

- `apps/web` — browser application
- `apps/api` — Cloudflare Worker API and Durable Object
- `packages/shared` — shared types
- `docs` — product and architecture

## Local development

Requirements: Node.js LTS and pnpm.

Terminal 1 — API:

```bash
pnpm dev:api
```

Terminal 2 — web:

```bash
pnpm dev:web
```

Vite proxies `/api` to the local Wrangler server at `http://127.0.0.1:8787`.

## Deploy

1. Authenticate Wrangler with Cloudflare.
2. Deploy the API Worker from the repository root:

   ```bash
   pnpm --filter @meetm/api deploy
   ```

3. Copy the deployed Worker URL and set `VITE_API_URL` in the Cloudflare Pages environment to `https://YOUR-WORKER.workers.dev/api`.
4. Set the Pages build command to `pnpm --filter @meetm/web build`, with build output directory `apps/web/dist`.
5. Redeploy Pages after setting the environment variable.

Do not put LiveKit API secrets in Pages or browser variables. They belong only in Worker secrets when the LiveKit token endpoint is implemented.

## Current implementation

- Real public room directory backed by a Durable Object.
- Create public/private parties with temporary guest identities.
- Private invite links.
- Public/private join requests and host approval.
- Participant list, host transfer when the host leaves, and host-only end-party control.
- Temporary room text chat (latest 100 messages).
- Participant heartbeats; inactive participants are removed after 90 seconds, and empty rooms are cleaned up.
- Automatic room directory and party updates by polling.

## Not connected yet

- LiveKit voice/video and screen sharing.
- Turnstile and production rate limiting.
- Automated expiry for abandoned rooms.
- Full production load, security, and browser testing.

Provider pricing, limits, and browser compatibility must be verified before production use.
