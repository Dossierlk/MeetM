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
    if (!token) return;
    const heartbeat = () => fetch(`${API_BASE}/rooms/${roomId}/heartbeat`, {
      method: "POST",
      headers: { "X-Participant-Token": token },
    }).catch(() => undefined);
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
      const response = await fetch(`${API_BASE}/rooms/${roomId}/end`, {
        method: "POST",
        headers: { "X-Participant-Token": token },
      });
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
      if (token) await fetch(`${API_BASE}/rooms/${roomId}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantToken: token }),
      });
    } finally {
      sessionStorage.removeItem(`meetm:${roomId}:participant`);
      sessionStorage.removeItem(`meetm:${roomId}:invite`);
      window.location.href = "/";
    }
  };

  const copyInvite = async () => {
    const code = sessionStorage.getItem(`meetm:${roomId}:invite`) ?? invite;
    const link = `${window.location.origin}/party/${roomId}?invite=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(link);
      setError("Invite link copied.");
    } catch {
      setError(link);
    }
  };

  if (error && !data) return <main className="party-page"><div className="party-panel"><p className="eyebrow">MEETM / PARTY</p><h1>Party unavailable.</h1><p>{error}</p><a className="button button-primary" href="/">Back home</a></div></main>;
  if (!data) return <main className="party-page"><div className="party-panel"><p className="eyebrow">MEETM / PARTY</p><h1>Joining the signal…</h1></div></main>;

  const isHost = data.isHost;

  return (
    <main className="party-page">
      <div className="party-top"><a className="footer-logo" href="/">Meet<span>✳</span>M</a><span>LIVE PARTY / {data.room.id.toUpperCase()}</span></div>
      <section className="party-panel">
        <div className="eyebrow"><span className="eyebrow-line" /> {data.room.visibility.toUpperCase()} PARTY</div>
        <h1>{data.room.name}<span>.</span></h1>
        <p className="party-subtitle">{data.room.game || "Open conversation"} · {data.participants.length} / {data.room.capacity} here</p>
        {!token && !pending && <form className="party-join-form" onSubmit={requestToJoin}>
          <label>YOUR DISPLAY NAME<input required maxLength={24} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="What should we call you?" /></label>
          <button className="button button-primary" type="submit" disabled={busy === "join"}>Request to join</button>
        </form>}
        {pending && <p className="party-feedback">Your request is waiting for the host's approval…</p>}
        <div className="party-columns">
          <section className="party-section">
            <div className="party-section-head"><span>IN THE ROOM</span><span>{data.participants.length} PARTICIPANTS</span></div>
            {data.participants.map((person) => <div className="party-person" key={person.id}><span className="party-avatar">{person.displayName.slice(0,1).toUpperCase()}</span><span>{person.displayName}</span>{person.isHost && <small>HOST</small>}</div>)}
            {isHost && data.room.visibility === "private" && <button className="button party-secondary" onClick={copyInvite}>Copy invite link ↗</button>}
          </section>
          <section className="party-section">
            <div className="party-section-head"><span>ROOM ACTIVITY</span><span>LIVE</span></div>
            {isHost && <>
              <p className="party-note">JOIN REQUESTS</p>
              {requests.length === 0 && <p className="party-muted">No pending requests.</p>}
              {requests.map((request) => <div className="party-request" key={request.id}><span>{request.displayName}</span><button disabled={busy === request.id} onClick={() => void approve(request.id, true)}>Allow</button><button disabled={busy === request.id} onClick={() => void approve(request.id, false)}>Decline</button></div>)}
            </>}
            {token && <div className="party-chat">
              <div className="party-section-head"><span>ROOM CHAT</span><span>{messages.length} / 100</span></div>
              <div className="party-chat-messages">
                {messages.length === 0 && <p className="party-muted">No messages yet. Start the conversation.</p>}
                {messages.map((message) => <div className="party-chat-message" key={message.id}><b>{message.displayName}</b><p>{message.text}</p></div>)}
              </div>
              <form className="party-chat-form" onSubmit={sendMessage}>
                <input value={messageText} onChange={(event) => setMessageText(event.target.value)} maxLength={500} placeholder="Write a message…" aria-label="Write a message" />
                <button type="submit" disabled={!messageText.trim()}>Send ↗</button>
              </form>
            </div>}
            <div className="party-voice-state"><span className="party-live-dot" /><div><b>Voice is not connected yet</b><small>Live voice will be enabled after the media service is configured.</small></div></div>
            <p className="party-muted">Room membership and text chat are live. Voice still needs the media service connection.</p>
          </section>
        </div>
        {error && <p className="party-feedback">{error}</p>}
        {token && <div className="party-footer-actions">
          {isHost && <button className="button party-end" onClick={() => void endParty()} disabled={busy === "end"}>End party for everyone</button>}
          <button className="button party-leave" onClick={() => void leave()} disabled={busy === "leave"}>Leave party <span>↗</span></button>
        </div>}
      </section>
    </main>
  );
}
