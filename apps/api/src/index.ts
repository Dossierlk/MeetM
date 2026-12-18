import { Hono } from "hono";
import { cors } from "hono/cors";

interface Participant {
  id: string;
  displayName: string;
  token: string;
  isHost: boolean;
  joinedAt: number;
  lastSeenAt: number;
}
interface JoinRequest {
  id: string;
  displayName: string;
  token: string;
  createdAt: number;
}
interface ChatMessage {
  id: string;
  participantId: string;
  displayName: string;
  text: string;
  createdAt: number;
}
interface Party {
  id: string;
  name: string;
  visibility: "public" | "private";
  game: string;
  capacity: number;
  createdAt: number;
  inviteCode: string;
  participants: Participant[];
  requests: JoinRequest[];
  messages: ChatMessage[];
}
interface Env {
  Bindings: {
    APP_ENV: string;
    ROOMS: DurableObjectNamespace;
    LIVEKIT_API_KEY: string;
    LIVEKIT_API_SECRET: string;
    LIVEKIT_URL: string;
  };
}

const app = new Hono<Env>();
app.use("/api/*", cors({ origin: "*", allowMethods: ["GET", "POST", "OPTIONS"], allowHeaders: ["Content-Type", "X-Participant-Token"] }));

app.get("/api/health", (c) => c.json({
  ok: true,
  service: "meetm-api",
  environment: c.env.APP_ENV ?? "unknown",
}));

app.all("/api/rooms", (c) => {
  const id = c.env.ROOMS.idFromName("meetm-room-directory");
  const url = new URL(c.req.url);
  url.pathname = "/rooms";
  return c.env.ROOMS.get(id).fetch(new Request(url, c.req.raw));
});
app.all("/api/rooms/*", (c) => {
  const id = c.env.ROOMS.idFromName("meetm-room-directory");
  const url = new URL(c.req.url);
  url.pathname = url.pathname.replace(/^\/api/, "");
  return c.env.ROOMS.get(id).fetch(new Request(url, c.req.raw));
});

app.notFound((c) => c.json({ error: "Not found" }, 404));
export default app;

const base64Url = (value: string | Uint8Array): string => {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\\+/g, "-").replace(/\\//g, "_");
};

export class MeetMRooms {
  constructor(private state: DurableObjectState, private env: Env["Bindings"]) {}

  private async all(): Promise<Party[]> {
    return (await this.state.storage.get<Party[]>("parties")) ?? [];
  }
  private async save(parties: Party[]) {
    await this.state.storage.put("parties", parties);
  }
  private json(data: unknown, status = 200) {
    return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
  }
  private token() {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  private safe(party: Party) {
    return {
      id: party.id,
      name: party.name,
      visibility: party.visibility,
      game: party.game || undefined,
      participantCount: party.participants.length,
      capacity: party.capacity,
      status: "active" as const,
    };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    let parties = await this.all();
    const now = Date.now();
    let changed = false;
    for (const party of parties) {
      const before = party.participants.length;
      party.participants = party.participants.filter((participant) => now - participant.lastSeenAt < 90_000);
      if (party.participants.length !== before) {
        changed = true;
        if (!party.participants.some((participant) => participant.isHost) && party.participants.length) {
          party.participants[0].isHost = true;
        }
      }
      const oldRequestCount = party.requests.length;
      party.requests = party.requests.filter((entry) => now - entry.createdAt < 5 * 60_000);
      if (party.requests.length !== oldRequestCount) changed = true;
    }
    const activeParties = parties.filter((party) => party.participants.length > 0);
    if (activeParties.length !== parties.length) changed = true;
    parties = activeParties;
    if (changed) await this.save(parties);

    if (path === "/rooms" && method === "GET") {
      return this.json(parties.filter((p) => p.visibility === "public").map((p) => this.safe(p)));
    }

    if (path === "/rooms" && method === "POST") {
      const body = await request.json().catch(() => null) as Record<string, unknown> | null;
      const name = typeof body?.name === "string" ? body.name.trim().slice(0, 36) : "";
      const displayName = typeof body?.displayName === "string" ? body.displayName.trim().slice(0, 24) : "";
      const visibility = body?.visibility === "private" ? "private" : "public";
      const game = typeof body?.game === "string" ? body.game.trim().slice(0, 40) : "";
      const capacity = Number(body?.capacity ?? 8);
      if (!name || !displayName) return this.json({ error: "Room name and display name are required." }, 400);
      if (!Number.isInteger(capacity) || capacity < 2 || capacity > 20) return this.json({ error: "Capacity must be between 2 and 20." }, 400);
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
      const participantToken = this.token();
      const inviteCode = this.token().slice(0, 12);
      const party: Party = {
        id, name, visibility, game, capacity, createdAt: Date.now(), inviteCode, requests: [], messages: [],
        participants: [{ id: crypto.randomUUID(), displayName, token: participantToken, isHost: true, joinedAt: Date.now(), lastSeenAt: Date.now() }],
      };
      parties.push(party);
      await this.save(parties);
      return this.json({ room: this.safe(party), participantToken, inviteCode: visibility === "private" ? inviteCode : undefined }, 201);
    }

    const match = path.match(/^\/rooms\/([a-zA-Z0-9]+)(?:\/(join|requests|leave|messages|end|heartbeat|livekit-token))?(?:\/([a-zA-Z0-9-]+))?$/);
    if (!match) return this.json({ error: "Not found" }, 404);
    const [, roomId, action, requestId] = match;
    const party = parties.find((p) => p.id === roomId);
    if (!party) return this.json({ error: "This party no longer exists." }, 404);

    if (!action && method === "GET") {
      const invite = url.searchParams.get("invite");
      if (party.visibility === "private" && invite !== party.inviteCode) return this.json({ error: "A valid invite link is required." }, 403);
      const participantToken = request.headers.get("X-Participant-Token") ?? "";
      return this.json({
        room: this.safe(party),
        isHost: party.participants.some((p) => p.token === participantToken && p.isHost),
        participants: party.participants.map(({ id, displayName, isHost }) => ({ id, displayName, isHost })),
      });
    }

    if (action === "join" && method === "POST") {
      const body = await request.json().catch(() => null) as Record<string, unknown> | null;
      const displayName = typeof body?.displayName === "string" ? body.displayName.trim().slice(0, 24) : "";
      const invite = typeof body?.inviteCode === "string" ? body.inviteCode : "";
      if (!displayName) return this.json({ error: "Display name is required." }, 400);
      if (party.visibility === "private" && invite !== party.inviteCode) return this.json({ error: "A valid invite link is required." }, 403);
      if (party.participants.length >= party.capacity) return this.json({ error: "This party is full." }, 409);
      if (party.participants.some((p) => p.displayName.toLowerCase() === displayName.toLowerCase())) return this.json({ error: "That display name is already in use." }, 409);
      const token = this.token();
      const requestEntry: JoinRequest = { id: crypto.randomUUID(), displayName, token, createdAt: Date.now() };
      party.requests.push(requestEntry);
      await this.save(parties);
      return this.json({ requestId: requestEntry.id, requestToken: requestEntry.token, status: "pending", message: "Your request was sent to the host." }, 202);
    }

    if (action === "join" && requestId && method === "GET") {
      const requestToken = url.searchParams.get("token") ?? "";
      const pending = party.requests.find((r) => r.id === requestId && r.token === requestToken);
      if (pending) return this.json({ status: "pending" });
      const participant = party.participants.find((p) => p.token === requestToken);
      if (participant) return this.json({ status: "approved", participantToken: participant.token });
      return this.json({ status: "rejected" });
    }


    if (action === "livekit-token" && method === "POST") {
      const participant = party.participants.find((p) => p.token === request.headers.get("X-Participant-Token"));
      if (!participant) return this.json({ error: "Join this party to start a call." }, 403);
      if (!this.env.LIVEKIT_API_KEY || !this.env.LIVEKIT_API_SECRET || !this.env.LIVEKIT_URL) {
        return this.json({ error: "The media service is not configured." }, 503);
      }

      const now = Math.floor(Date.now() / 1000);
      const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
      const payload = base64Url(JSON.stringify({
        iss: this.env.LIVEKIT_API_KEY,
        sub: participant.id,
        name: participant.displayName,
        nbf: now - 5,
        exp: now + 60 * 60,
        video: {
          roomJoin: true,
          room: party.id,
          canPublish: true,
          canSubscribe: true,
          canPublishData: true,
        },
      }));
      const unsignedToken = header + "." + payload;
      const signingKey = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(this.env.LIVEKIT_API_SECRET),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      );
      const signature = await crypto.subtle.sign("HMAC", signingKey, new TextEncoder().encode(unsignedToken));
      const accessToken = unsignedToken + "." + base64Url(new Uint8Array(signature));
      return this.json({ token: accessToken, serverUrl: this.env.LIVEKIT_URL, roomName: party.id });
    }

    if (action === "heartbeat" && method === "POST") {
      const participant = party.participants.find((p) => p.token === request.headers.get("X-Participant-Token"));
      if (!participant) return this.json({ error: "Participant not found." }, 403);
      participant.lastSeenAt = Date.now();
      await this.save(parties);
      return this.json({ ok: true, serverTime: participant.lastSeenAt });
    }

    if (action === "messages" && method === "GET") {
      const participant = party.participants.find((p) => p.token === request.headers.get("X-Participant-Token"));
      if (!participant) return this.json({ error: "Join this party to read chat." }, 403);
      return this.json(party.messages.slice(-100));
    }

    if (action === "messages" && method === "POST") {
      const participant = party.participants.find((p) => p.token === request.headers.get("X-Participant-Token"));
      if (!participant) return this.json({ error: "Join this party to send messages." }, 403);
      const body = await request.json().catch(() => null) as Record<string, unknown> | null;
      const messageText = typeof body?.text === "string" ? body.text.trim().slice(0, 500) : "";
      if (!messageText) return this.json({ error: "Message cannot be empty." }, 400);
      const message: ChatMessage = {
        id: crypto.randomUUID(),
        participantId: participant.id,
        displayName: participant.displayName,
        text: messageText,
        createdAt: Date.now(),
      };
      party.messages.push(message);
      if (party.messages.length > 100) party.messages.splice(0, party.messages.length - 100);
      await this.save(parties);
      return this.json(message, 201);
    }

    if (action === "requests" && method === "GET") {
      const host = party.participants.find((p) => p.token === request.headers.get("X-Participant-Token") && p.isHost);
      if (!host) return this.json({ error: "Only the host can view join requests." }, 403);
      return this.json(party.requests.map(({ id, displayName, createdAt }) => ({ id, displayName, createdAt })));
    }

    if (action === "requests" && requestId && method === "POST") {
      const host = party.participants.find((p) => p.token === request.headers.get("X-Participant-Token") && p.isHost);
      if (!host) return this.json({ error: "Only the host can manage join requests." }, 403);
      const body = await request.json().catch(() => null) as Record<string, unknown> | null;
      const entryIndex = party.requests.findIndex((r) => r.id === requestId);
      if (entryIndex < 0) return this.json({ error: "Join request not found." }, 404);
      const [entry] = party.requests.splice(entryIndex, 1);
      if (body?.approve === true) {
        if (party.participants.length >= party.capacity) return this.json({ error: "This party is full." }, 409);
        const participant: Participant = { id: crypto.randomUUID(), displayName: entry.displayName, token: entry.token, isHost: false, joinedAt: Date.now(), lastSeenAt: Date.now() };
        party.participants.push(participant);
        await this.save(parties);
        return this.json({ approved: true, participantToken: participant.token });
      }
      await this.save(parties);
      return this.json({ approved: false });
    }

    if (action === "end" && method === "POST") {
      const host = party.participants.find((p) => p.token === request.headers.get("X-Participant-Token") && p.isHost);
      if (!host) return this.json({ error: "Only the host can end this party." }, 403);
      await this.save(parties.filter((p) => p.id !== party.id));
      return this.json({ ok: true, ended: true });
    }

    if (action === "leave" && method === "POST") {
      const body = await request.json().catch(() => null) as Record<string, unknown> | null;
      const token = typeof body?.participantToken === "string" ? body.participantToken : "";
      const index = party.participants.findIndex((p) => p.token === token);
      if (index < 0) return this.json({ error: "Participant not found." }, 404);
      const [leaving] = party.participants.splice(index, 1);
      if (leaving.isHost && party.participants.length) party.participants[0].isHost = true;
      if (!party.participants.length) {
        await this.save(parties.filter((p) => p.id !== party.id));
      } else {
        await this.save(parties);
      }
      return this.json({ ok: true, ended: party.participants.length === 0 });
    }

    return this.json({ error: "Not found" }, 404);
  }
}
