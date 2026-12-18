import { useEffect, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_URL ?? "/api").replace(/\\/$/, "");
type PartyData = {
  room: { id: string; name: string; visibility: "public" | "private"; game?: string; participantCount: number; capacity: number };
  participants: { id: string; displayName: string; isHost: boolean }[];
};
type JoinRequest = { id: string; displayName: string; createdAt: number };

export default function PartyRoom() {
  const roomId = window.location.pathname.split("/")[2] ?? "";
  const invite = new URLSearchParams(window.location.search).get("invite") ?? sessionStorage.getItem(`meetm:${roomId}:invite`) ?? "";
  const token = sessionStorage.getItem(`meetm:${roomId}:participant`) ?? "";
  const [data, setData] = useState<PartyData | null>(null);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = async () => {
    try {
      const response = await fetch(`${API_BASE}/rooms/${roomId}?invite=${encodeURIComponent(invite)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "This party is unavailable.");
      setData(result);
      setError("");
      if (token) {
        const requestResponse = await fetch(`${API_BASE}/rooms/${roomId}/requests`, { headers: { "X-Participant-Token": token }, cache: "no-store" });
        if (requestResponse.ok) setRequests(await requestResponse.json());
        else setRequests([]);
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

  const isHost = data.participants.some((p) => p.isHost && p.id && token && true) &&
    data.participants.some((p) => p.isHost && sessionStorage.getItem(`meetm:${roomId}:participant`) === token);

  return (
    <main className="party-page">
      <div className="party-top"><a className="footer-logo" href="/">Meet<span>✳</span>M</a><span>LIVE PARTY / {data.room.id.toUpperCase()}</span></div>
      <section className="party-panel">
        <div className="eyebrow"><span className="eyebrow-line" /> {data.room.visibility.toUpperCase()} PARTY</div>
        <h1>{data.room.name}<span>.</span></h1>
        <p className="party-subtitle">{data.room.game || "Open conversation"} · {data.participants.length} / {data.room.capacity} here</p>
        <div className="party-columns">
          <section className="party-section">
            <div className="party-section-head"><span>IN THE ROOM</span><span>{data.participants.length} PARTICIPANTS</span></div>
            {data.participants.map((person) => <div className="party-person" key={person.id}><span className="party-avatar">{person.displayName.slice(0,1).toUpperCase()}</span><span>{person.displayName}</span>{person.isHost && <small>HOST</small>}</div>)}
            {isHost && <button className="button party-secondary" onClick={copyInvite}>Copy invite link ↗</button>}
          </section>
          <section className="party-section">
            <div className="party-section-head"><span>ROOM ACTIVITY</span><span>LIVE</span></div>
            {isHost && <>
              <p className="party-note">JOIN REQUESTS</p>
              {requests.length === 0 && <p className="party-muted">No pending requests.</p>}
              {requests.map((request) => <div className="party-request" key={request.id}><span>{request.displayName}</span><button disabled={busy === request.id} onClick={() => void approve(request.id, true)}>Allow</button><button disabled={busy === request.id} onClick={() => void approve(request.id, false)}>Decline</button></div>)}
            </>}
            <div className="party-voice-state"><span className="party-live-dot" /><div><b>Voice is not connected yet</b><small>Live voice will be enabled after the media service is configured.</small></div></div>
            <p className="party-muted">This room is real and its participant list updates automatically. Voice and text chat are the next integration step.</p>
          </section>
        </div>
        {error && <p className="party-feedback">{error}</p>}
        <button className="button party-leave" onClick={() => void leave()} disabled={busy === "leave"}>Leave party <span>↗</span></button>
      </section>
    </main>
  );
}
