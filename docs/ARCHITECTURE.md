# MeetM Architecture

## Services

- Cloudflare Pages hosts the web application.
- Cloudflare Workers (Hono) exposes the API.
- Durable Objects coordinate temporary party state and room events.
- LiveKit Cloud handles real-time audio and screen-sharing media.
- Cloudflare Turnstile and server-side rate limits help reduce automated abuse.

## Trust boundaries

- Never expose LiveKit API secrets in browser code.
- Issue short-lived LiveKit tokens from the Worker after validating room access.
- Validate host-only actions on the server; hiding UI controls is not authorization.
- Validate and expire invite codes and join-request state.
- Keep guest identity temporary and scoped to a room.
- Store secrets in Cloudflare environment bindings, never in Git.

## Party state

Durable Objects coordinate room visibility, participants, join requests, host assignment, chat events, disconnect grace handling, and cleanup.

## Real-time media

LiveKit handles audio and screen-sharing tracks. The application backend makes access decisions and issues scoped, short-lived tokens.

## Open decisions

- Room capacity and disconnect grace duration
- Whether text history lasts only for the room lifetime
- LiveKit region and service plan
- Rate-limit thresholds and abuse response
- Game metadata provider

Verify provider pricing, free-tier limits, and browser support before production use.
