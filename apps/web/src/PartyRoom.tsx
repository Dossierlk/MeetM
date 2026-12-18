import { useEffect, useState } from "react";
import type { FormEvent } from "react";

const API_BASE = (import.meta.env.VITE_API_URL ?? "/api").replace(/\/$/, "");
type PartyData = {
  room: { id: string; name: string; visibility: "public" | "private"; game?: string; participantCount: number; capacity: number };
  isHost: boolean;
  participants: { id: string; displayName: string; isHost: boolean }[];
};
type JoinRequest = { id: string; displayName: string; createdAt: number };
type ChatMessage = { id: string; participantId: string; displayName: string; text: string; createdAt: number };

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "?";
}
function formatUptime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [hours, minutes, secs].map((value) => String(value).padStart(2, "0")).join(":");
}

export default function PartyRoom() {
  const roomId = window.location.pathname.split("/")[2] ?? "";
  const invite = new URLSearchParams(window.location.search).get("invite") ?? sessionStorage.getItem(`meetm:${roomId}:invite`) ?? "";
  const token = sessionStorage.getItem(`meetm:${roomId}:participant`) ?? "";
  const [data, setData] = useState<PartyData | null>(null);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [pending, setPending] = useState<{ requestId: string; requestToken: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageText, setMessageText] = useState("");
  const [sessionStartedAt] = useState(() => Date.now());
  const [uptime, setUptime] = useState(0);

  const refresh = async () => {
    try {
      const response = await fetch(`${API_BASE}/rooms/${roomId}?invite=${encodeURIComponent(invite)}`, { headers: token ? { "X-Participant-Token": token } : {}, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "This party is unavailable.");
      setData(result);
      setError("");
      if (token) {
        const headers = { "X-Participant-Token": token };
        const [requestResponse, chatResponse] = await Promise.all([
          fetch(`${API_BASE}/rooms/${roomId}/requests`, { headers, cache: "no-store" }),
          fetch(`${API_BASE}/rooms/${roomId}/messages`, { headers, cache: "no-store" }),
        ]);
        if (requestResponse.ok) setRequests(await requestResponse.json());
        else setRequests([]);
        if (chatResponse.ok) setMessages(await chatResponse.json());
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load this party.");
    }
  };

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 4000);
    return () => window.clearInterval(timer);
  }, [roomId]);

  useEffect(() => {
    const timer = window.setInterval(() => setUptime(Math.floor((Date.now() - sessionStartedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [sessionStartedAt]);

  useEffect(() => {
    if (!token) return;
    const heartbeat = () => fetch(`${API_BASE}/rooms/${roomId}/heartbeat`, { method: "POST", headers: { "X-Participant-Token": token } }).catch(() => undefined);
    void heartbeat();
    const timer = window.setInterval(() => void heartbeat(), 20_000);
    return () => window.clearInterval(timer);
  }, [roomId, token]);

  useEffect(() => {
    if (!pending) return;
    const check = async () => {
      try {
        const response = await fetch(`${API_BASE}/rooms/${roomId}/join/${pending.requestId}?token=${encodeURIComponent(pending.requestToken)}`, { cache: "no-store" });
        const result = await response.json();
        if (result.status === "approved" && result.participantToken) {
          sessionStorage.setItem(`meetm:${roomId}:participant`, result.participantToken);
          setPending(null);
          window.location.reload();
        } else if (result.status === "rejected") {
          setPending(null);
          setError("The host declined your request.");
        }
      } catch { /* Retry on the next poll. */ }
    };
    void check();
    const timer = window.setInterval(() => void check(), 2500);
    return () => window.clearInterval(timer);
  }, [pending, roomId]);

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = messageText.trim();
    if (!text || !token) return;
    setMessageText("");
    try {
      const response = await fetch(`${API_BASE}/rooms/${roomId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Participant-Token": token },
        body: JSON.stringify({ text }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn't send message.");
      setMessages((current) => [...current.filter((message) => message.id !== result.id), result].slice(-100));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send message.");
    }
  };

  const requestToJoin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy("join");
    try {
      const response = await fetch(`${API_BASE}/rooms/${roomId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, inviteCode: invite }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn't request access.");
      setPending({ requestId: result.requestId, requestToken: result.requestToken });
      setError("Request sent. Waiting for the host.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't request access.");
    } finally {
      setBusy("");
    }
  };

  const approve = async (requestId: string, approveRequest: boolean) => {
    setBusy(requestId);
    try {
      const response = await fetch(`${API_BASE}/rooms/${roomId}/requests/${requestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Participant-Token": token },
        body: JSON.stringify({ approve: approveRequest }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn't update the request.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't update the request.");
    } finally {
      setBusy("");
    }
  };

  const endParty = async () => {
    if (!window.confirm("End this party for everyone?")) return;
    setBusy("end");
    try {
      const response = await fetch(`${API_BASE}/rooms/${roomId}/end`, { method: "POST", headers: { "X-Participant-Token": token } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Couldn't end the party.");
      sessionStorage.removeItem(`meetm:${roomId}:participant`);
      sessionStorage.removeItem(`meetm:${roomId}:invite`);
      window.location.href = "/";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't end the party.");
      setBusy("");
    }
  };

  const leave = async () => {
    setBusy("leave");
    try {
      if (token) await fetch(`${API_BASE}/rooms/${roomId}/leave`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ participantToken: token }) });
    } finally {
      sessionStorage.removeItem(`meetm:${roomId}:participant`);
      sessionStorage.removeItem(`meetm:${roomId}:invite`);
      window.location.href = "/";
    }
  };

  const copyInvite = async () => {
    const code = sessionStorage.getItem(`meetm:${roomId}:invite`) ?? invite;
    const link = `${window.location.origin}/party/${roomId}?invite=${encodeURIComponent(code)}`;
    try { await navigator.clipboard.writeText(link); setError("Invite link copied."); }
    catch { setError(link); }
  };

  if (error && !data) return <main className="party-page"><div className="party-panel"><p className="eyebrow">MEETM / PARTY</p><h1>Party unavailable.</h1><p>{error}</p><a className="button button-primary" href="/">Back home</a></div></main>;
  if (!data) return <main className="party-page"><div className="party-panel"><p className="eyebrow">MEETM / PARTY</p><h1>Joining the signal…</h1></div></main>;

  const isHost = data.isHost;
  return (
    <main className="party-room-shell">
      <header className="party-room-topbar">
        <a className="footer-logo" href="/">Meet<span>✳</span>M</a>
        <div className="party-room-live"><i /> {data.room.visibility.toUpperCase()} PARTY <span>·</span> {data.room.id.toUpperCase()}</div>
        <div className="party-top-uptime"><span>SESSION</span><b>{formatUptime(uptime)}</b></div>
      </header>

      <div className="party-room-layout">
        <aside className="party-info-panel">
          <div className="party-panel-kicker">PARTY INFORMATION</div>
          <h1 className="party-room-title">{data.room.name}<span>.</span></h1>
          <div className="party-info-block"><span>MEMBERS</span><strong>{data.participants.length} <small>/ {data.room.capacity}</small></strong></div>
          <div className="party-info-block"><span>UPTIME</span><strong className="party-uptime-value">{formatUptime(uptime)}</strong></div>
          <div className="party-info-block"><span>GAME PLAYING</span><strong>{data.room.game || "Not specified"}</strong></div>
          <div className="party-info-block"><span>VISIBILITY</span><strong>{data.room.visibility === "public" ? "Public" : "Private"}</strong></div>
          <div className="party-info-note"><span>DESCRIPTION</span><p>No description added.</p></div>
          {isHost && data.room.visibility === "private" && <button className="party-outline-button" onClick={copyInvite}>Copy invite link ↗</button>}
          {isHost && <div className="party-requests-block">
            <div className="party-panel-kicker">JOIN REQUESTS <span>{requests.length}</span></div>
            {requests.length === 0 && <p className="party-muted">No pending requests.</p>}
            {requests.map((request) => <div className="party-request" key={request.id}><span>{request.displayName}</span><button disabled={busy === request.id} onClick={() => void approve(request.id, true)}>Allow</button><button disabled={busy === request.id} onClick={() => void approve(request.id, false)}>Decline</button></div>)}
          </div>}
          {error && <p className="party-feedback">{error}</p>}
        </aside>

        <section className="party-stage">
          <div className="party-stage-heading"><div><span className="party-panel-kicker">THE ROOM</span><h2>Participants <span>{data.participants.length.toString().padStart(2, "0")}</span></h2></div><span className="party-stage-capacity">{data.participants.length} / {data.room.capacity} IN ROOM</span></div>
          {!token && !pending && <form className="party-join-form party-join-inline" onSubmit={requestToJoin}>
            <label>YOUR DISPLAY NAME<input required maxLength={24} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="What should we call you?" /></label>
            <button className="button button-primary" type="submit" disabled={busy === "join"}>Request to join</button>
          </form>}
          {pending && <p className="party-feedback">Your request is waiting for the host's approval…</p>}
          <div className={`party-participant-grid count-${Math.min(data.participants.length, 4)}`}>
            {data.participants.map((person, index) => <article className="party-participant-tile" key={person.id}>
              <div className={`party-participant-avatar avatar-${index % 5}`}>{initials(person.displayName)}</div>
              <div className="party-participant-meta"><strong>{person.displayName}</strong><span>{person.isHost ? "HOST" : "PARTICIPANT"}</span></div>
              <div className="party-camera-state">CAMERA OFF</div>
            </article>)}
            {Array.from({ length: Math.max(0, Math.min(4, data.room.capacity) - data.participants.length) }).map((_, index) => <div className="party-empty-tile" key={index}><span>+</span><small>WAITING FOR SOMEONE</small></div>)}
          </div>
          <div className="party-media-notice"><span className="party-media-pulse" /><div><strong>Video tiles are ready for the media connection</strong><p>Camera and microphone controls will activate when the LiveKit call is connected.</p></div></div>
          {token && <div className="party-call-controls">
            <button type="button" disabled title="Available after LiveKit connection"><span>⌁</span><small>MIC</small></button>
            <button type="button" disabled title="Available after LiveKit connection"><span>▣</span><small>CAMERA</small></button>
            <button type="button" disabled title="Available after LiveKit connection"><span>▤</span><small>SHARE</small></button>
            {isHost && <button className="party-end-control" onClick={() => void endParty()} disabled={busy === "end"}><span>×</span><small>END PARTY</small></button>}
            <button className="party-leave-control" onClick={() => void leave()} disabled={busy === "leave"}><span>↗</span><small>LEAVE</small></button>
          </div>}
        </section>

        <aside className="party-chat-panel">
          <div className="party-chat-panel-head"><div><span className="party-panel-kicker">THE CONVERSATION</span><h2>Live chat</h2></div><span className="party-chat-live"><i /> LIVE</span></div>
          {token ? <>
            <div className="party-chat-messages party-chat-full">
              {messages.length === 0 && <p className="party-muted">No messages yet. Start the conversation.</p>}
              {messages.map((message) => <div className="party-chat-message" key={message.id}><b>{message.displayName}</b><p>{message.text}</p><time>{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></div>)}
            </div>
            <form className="party-chat-form party-chat-full-form" onSubmit={sendMessage}>
              <input value={messageText} onChange={(event) => setMessageText(event.target.value)} maxLength={500} placeholder="Message the party…" aria-label="Write a message" />
              <button type="submit" disabled={!messageText.trim()} aria-label="Send message">↗</button>
            </form>
          </> : <p className="party-muted">Join the party to take part in chat.</p>}
        </aside>
      </div>
    </main>
  );
}
