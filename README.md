# MeetM

**A different way to meet.**

MeetM is a lightweight, browser-first space for temporary voice rooms, gaming groups, and casual conversations. No account required to join a room.

## Product principles

- Fast, lightweight, and mobile-responsive.
- Public rooms with host-approved join requests.
- Private rooms accessible through invite links.
- Temporary rooms; no permanent user profiles.
- Voice first, with text chat and optional screen sharing.
- No application-specific VPS dependency.

## Planned architecture

| Area | Technology |
| --- | --- |
| Web app | React, TypeScript, Vite |
| Styling | CSS design system (Tailwind is not required for the initial UI) |
| API | Cloudflare Workers, Hono |
| Temporary party state | Cloudflare Durable Objects |
| Voice and screen sharing | LiveKit Cloud |
| Abuse protection | Cloudflare Turnstile |
| Package manager | pnpm workspaces |

Provider limits, pricing, and browser compatibility must be verified before production deployment.

## Repository layout

- `apps/web` — browser application
- `apps/api` — Cloudflare Worker API
- `packages/shared` — shared types
- `docs` — product and architecture documentation

## Development

Requirements: Node.js LTS and pnpm.

```bash
pnpm install
pnpm dev:web
```

Run the API locally in another terminal:

```bash
pnpm dev:api
```

## Project status

Initial scaffold and experimental homepage concept. Cloud services, voice connectivity, party APIs, and production deployment are not configured yet.
