// Types mirror the backend's serializeSession() and route responses.

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export type SessionStatus = "created" | "active" | "paused" | "ended";

export interface TickView {
  minute: number;
  amountShannons: string;
  amountCkb: string;
  status: "pending" | "paid" | "failed";
  invoice?: string;
  paymentHash?: string;
  feeShannons?: string;
  error?: string;
  at: string;
}

export interface SessionView {
  id: string;
  subject: string;
  tutorName: string;
  studentName: string;
  rateShannonsPerMinute: string;
  rateCkbPerMinute: string;
  maxMinutes: number;
  status: SessionStatus;
  pauseReason?: "paused_by_user" | "payment_failed";
  endReason?: "ended_by_user" | "limit_reached";
  ticks: TickView[];
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  nextChargeAt?: string;
  paidCkb: string;
}

export interface NodeHealth {
  ok: boolean;
  pubkey?: string;
  version?: string;
  error?: string;
}

export interface Health {
  tutor: NodeHealth;
  student: NodeHealth;
  tickSeconds: number;
  currency: "Fibt" | "Fibb" | "Fibd";
}

export interface ChannelView {
  tutorPubkey: string;
  channels: {
    channelId: string;
    state: string;
    studentBalanceCkb: string | null;
    tutorBalanceCkb: string | null;
  }[];
}

export interface Receipt {
  sessionId: string;
  subject: string;
  tutorName: string;
  studentName: string;
  status: SessionStatus;
  minutesPaid: number;
  rateCkbPerMinute: string;
  totalCkb: string;
  feesCkb: string;
  startedAt?: string;
  endedAt?: string;
  payments: { minute: number; paymentHash?: string; at: string }[];
}

export interface CreateSessionInput {
  subject: string;
  tutorName: string;
  studentName: string;
  rateCkbPerMinute: string;
  maxMinutes: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit, opts: { allowStatus?: number[] } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError(`Can't reach the LessonMeter API at ${API_URL}. Check that the backend is running.`, 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok && !opts.allowStatus?.includes(res.status)) {
    throw new ApiError(body?.error ?? `Request failed with status ${res.status}`, res.status);
  }
  return body as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  // /health answers 503 when a node is down but still carries useful detail.
  health: () => request<Health>("/health", undefined, { allowStatus: [503] }),
  channel: () => request<ChannelView>("/channel"),
  sessions: () => request<SessionView[]>("/sessions"),
  session: (id: string) => request<SessionView>(`/sessions/${id}`),
  receipt: (id: string) => request<Receipt>(`/sessions/${id}/receipt`),
  createSession: (input: CreateSessionInput) => post<SessionView>("/sessions", input),
  start: (id: string) => post<SessionView>(`/sessions/${id}/start`),
  pause: (id: string) => post<SessionView>(`/sessions/${id}/pause`),
  resume: (id: string) => post<SessionView>(`/sessions/${id}/resume`),
  end: (id: string) => post<SessionView>(`/sessions/${id}/end`),
  eventsUrl: (id: string) => `${API_URL}/sessions/${id}/events`,
};

export const queryKeys = {
  health: ["health"] as const,
  channel: ["channel"] as const,
  sessions: ["sessions"] as const,
  session: (id: string) => ["session", id] as const,
  receipt: (id: string) => ["receipt", id] as const,
};
