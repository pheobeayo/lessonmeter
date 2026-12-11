import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import type { Currency, FiberNode, PaymentResult } from "../fiber/rpc.js";
import { shannonsToCkb } from "../fiber/units.js";
import type { CreateSessionInput, EndReason, PauseReason, Session, Tick } from "./types.js";

export interface EngineOptions {
  tutor: FiberNode;
  student: FiberNode;
  currency: Currency;
  tickMs: number;
  paymentTimeoutMs: number;
  pollMs?: number;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
}

export class SessionError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "SessionError";
  }
}

/**
 * Billing model: prepaid per minute. Minute N is charged at the start of minute N,
 * so the tutor is never owed money. If a charge fails, the session pauses until
 * the student resumes (e.g. after topping up the channel).
 */
export class SessionEngine extends EventEmitter {
  private readonly sessions = new Map<string, Session>();
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly charging = new Set<string>();
  private readonly now: () => Date;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly pollMs: number;

  constructor(private readonly opts: EngineOptions) {
    super();
    this.now = opts.now ?? (() => new Date());
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.pollMs = opts.pollMs ?? 1000;
  }

  get tickSeconds(): number {
    return this.opts.tickMs / 1000;
  }

  get currency(): Currency {
    return this.opts.currency;
  }

  create(input: CreateSessionInput): Session {
    if (input.rateShannonsPerMinute <= 0n) throw new SessionError("Rate must be greater than zero");
    if (!Number.isInteger(input.maxMinutes) || input.maxMinutes < 1) throw new SessionError("maxMinutes must be a positive integer");

    const session: Session = {
      id: randomUUID(),
      ...input,
      status: "created",
      ticks: [],
      createdAt: this.now().toISOString(),
    };
    this.sessions.set(session.id, session);
    this.emitUpdate(session);
    return session;
  }

  get(id: string): Session {
    const session = this.sessions.get(id);
    if (!session) throw new SessionError("Session not found", 404);
    return session;
  }

  list(): Session[] {
    return [...this.sessions.values()];
  }

  async start(id: string): Promise<Session> {
    const session = this.get(id);
    if (session.status !== "created") throw new SessionError(`Cannot start a session that is ${session.status}`, 409);
    session.status = "active";
    session.startedAt = this.now().toISOString();
    this.emitUpdate(session);
    await this.chargeNextMinute(session);
    this.schedule(session);
    return session;
  }

  pause(id: string, reason: PauseReason = "paused_by_user"): Session {
    const session = this.get(id);
    if (session.status !== "active") throw new SessionError(`Cannot pause a session that is ${session.status}`, 409);
    this.unschedule(id);
    session.status = "paused";
    session.pauseReason = reason;
    this.emitUpdate(session);
    return session;
  }

  /** Resuming charges the next minute straight away. */
  async resume(id: string): Promise<Session> {
    const session = this.get(id);
    if (session.status !== "paused") throw new SessionError(`Cannot resume a session that is ${session.status}`, 409);
    session.status = "active";
    session.pauseReason = undefined;
    this.emitUpdate(session);
    await this.chargeNextMinute(session);
    this.schedule(session);
    return session;
  }

  end(id: string, reason: EndReason = "ended_by_user"): Session {
    const session = this.get(id);
    if (session.status === "ended") return session;
    this.unschedule(id);
    session.status = "ended";
    session.endReason = reason;
    session.endedAt = this.now().toISOString();
    this.emitUpdate(session);
    return session;
  }

  receipt(id: string) {
    const session = this.get(id);
    const paid = session.ticks.filter((t) => t.status === "paid");
    const total = paid.reduce((sum, t) => sum + t.amountShannons, 0n);
    const fees = paid.reduce((sum, t) => sum + (t.feeShannons ?? 0n), 0n);
    return {
      sessionId: session.id,
      subject: session.subject,
      tutorName: session.tutorName,
      studentName: session.studentName,
      status: session.status,
      minutesPaid: paid.length,
      rateCkbPerMinute: shannonsToCkb(session.rateShannonsPerMinute),
      totalCkb: shannonsToCkb(total),
      feesCkb: shannonsToCkb(fees),
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      payments: paid.map((t) => ({ minute: t.minute, paymentHash: t.paymentHash, at: t.at })),
    };
  }

  /** Stops all timers. Call on shutdown and in tests. */
  shutdown() {
    for (const id of this.timers.keys()) this.unschedule(id);
  }

  async chargeNextMinute(session: Session): Promise<void> {
    if (session.status !== "active" || this.charging.has(session.id)) return;

    const paidMinutes = session.ticks.filter((t) => t.status === "paid").length;
    if (paidMinutes >= session.maxMinutes) {
      this.end(session.id, "limit_reached");
      return;
    }

    this.charging.add(session.id);
    const tick: Tick = {
      minute: paidMinutes + 1,
      amountShannons: session.rateShannonsPerMinute,
      status: "pending",
      at: this.now().toISOString(),
    };
    session.ticks.push(tick);
    this.emitUpdate(session);

    try {
      const { invoice_address } = await this.opts.tutor.newInvoice({
        amountShannons: tick.amountShannons,
        currency: this.opts.currency,
        description: `${session.subject} - minute ${tick.minute}`,
        expirySeconds: Math.ceil(this.opts.paymentTimeoutMs / 1000) * 4,
      });
      tick.invoice = invoice_address;

      const sent = await this.opts.student.sendPayment({
        invoice: invoice_address,
        timeoutSeconds: Math.ceil(this.opts.paymentTimeoutMs / 1000),
      });
      tick.paymentHash = sent.payment_hash;

      const final = await this.waitForPayment(sent);
      if (final.status === "Success") {
        tick.status = "paid";
        tick.feeShannons = BigInt(final.fee ?? "0x0");
      } else {
        tick.status = "failed";
        tick.error = final.failed_error ?? "Payment did not complete in time";
      }
    } catch (err) {
      tick.status = "failed";
      tick.error = (err as Error).message;
    } finally {
      this.charging.delete(session.id);
    }

    tick.at = this.now().toISOString();
    if (tick.status === "failed" && session.status === "active") {
      this.pause(session.id, "payment_failed");
    } else {
      this.emitUpdate(session);
    }
  }

  private async waitForPayment(initial: PaymentResult): Promise<PaymentResult> {
    let current = initial;
    const deadline = Date.now() + this.opts.paymentTimeoutMs;
    while (current.status !== "Success" && current.status !== "Failed") {
      if (Date.now() >= deadline) return { ...current, status: "Failed", failed_error: "Timed out waiting for payment" };
      await this.sleep(this.pollMs);
      current = await this.opts.student.getPayment(initial.payment_hash);
    }
    return current;
  }

  private schedule(session: Session) {
    if (session.status !== "active") return;
    this.unschedule(session.id);
    this.setNextChargeAt(session);
    const timer = setInterval(() => {
      this.setNextChargeAt(session);
      void this.chargeNextMinute(session);
    }, this.opts.tickMs);
    this.timers.set(session.id, timer);
    this.emitUpdate(session);
  }

  private setNextChargeAt(session: Session) {
    session.nextChargeAt = new Date(this.now().getTime() + this.opts.tickMs).toISOString();
  }

  private unschedule(id: string) {
    const timer = this.timers.get(id);
    if (timer) clearInterval(timer);
    this.timers.delete(id);
    const session = this.sessions.get(id);
    if (session) session.nextChargeAt = undefined;
  }

  private emitUpdate(session: Session) {
    this.emit("update", session);
  }
}

/** JSON-safe view of a session (bigints become CKB strings). */
export function serializeSession(session: Session) {
  return {
    ...session,
    rateShannonsPerMinute: session.rateShannonsPerMinute.toString(),
    rateCkbPerMinute: shannonsToCkb(session.rateShannonsPerMinute),
    ticks: session.ticks.map((t) => ({
      ...t,
      amountShannons: t.amountShannons.toString(),
      amountCkb: shannonsToCkb(t.amountShannons),
      feeShannons: t.feeShannons?.toString(),
    })),
    paidCkb: shannonsToCkb(session.ticks.filter((t) => t.status === "paid").reduce((s, t) => s + t.amountShannons, 0n)),
  };
}
