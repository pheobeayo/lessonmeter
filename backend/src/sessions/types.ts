export type SessionStatus = "created" | "active" | "paused" | "ended";

export type EndReason = "ended_by_user" | "limit_reached";
export type PauseReason = "paused_by_user" | "payment_failed";

export interface Tick {
  minute: number;
  amountShannons: bigint;
  status: "pending" | "paid" | "failed";
  invoice?: string;
  paymentHash?: string;
  feeShannons?: bigint;
  error?: string;
  at: string;
}

export interface Session {
  id: string;
  subject: string;
  tutorName: string;
  studentName: string;
  rateShannonsPerMinute: bigint;
  maxMinutes: number;
  status: SessionStatus;
  pauseReason?: PauseReason;
  endReason?: EndReason;
  ticks: Tick[];
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  /** When the next minute will be charged; only set while the session is active. */
  nextChargeAt?: string;
}

export interface CreateSessionInput {
  subject: string;
  tutorName: string;
  studentName: string;
  rateShannonsPerMinute: bigint;
  maxMinutes: number;
}
