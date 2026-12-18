export type PartyVisibility = "public" | "private";
export type PartyStatus = "active" | "ending";

export interface PartySummary {
  id: string;
  name: string;
  visibility: PartyVisibility;
  participantCount: number;
  capacity: number;
  status: PartyStatus;
  game?: { id: string; name: string; coverUrl?: string };
}

export interface GuestIdentity {
  participantId: string;
  displayName: string;
}
