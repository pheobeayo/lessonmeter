import { afterEach, describe, expect, it } from "vitest";
import { SessionEngine } from "../src/sessions/engine.js";
import { FakeNetwork } from "./fakeNode.js";

const CKB = 100_000_000n;
const engines: SessionEngine[] = [];

function setup(balanceCkb: bigint) {
  const net = new FakeNetwork(balanceCkb * CKB);
  const engine = new SessionEngine({
    tutor: net.tutor(),
    student: net.student(),
    currency: "Fibt",
    tickMs: 60_000, // ticks driven manually in tests
    paymentTimeoutMs: 2_000,
    pollMs: 1,
    sleep: async () => {},
  });
  engines.push(engine);
  const session = engine.create({ subject: "WAEC Maths", tutorName: "T", studentName: "S", rateShannonsPerMinute: 2n * CKB, maxMinutes: 3 });
  return { net, engine, session };
}

afterEach(() => engines.splice(0).forEach((e) => e.shutdown()));

describe("SessionEngine", () => {
  it("charges the first minute up front on start", async () => {
    const { net, engine, session } = setup(10n);
    await engine.start(session.id);
    expect(session.status).toBe("active");
    expect(session.ticks).toHaveLength(1);
    expect(session.ticks[0].status).toBe("paid");
    expect(net.paid).toBe(2n * CKB);
    expect(session.nextChargeAt).toBeDefined();
  });

  it("clears the next charge time when paused", async () => {
    const { engine, session } = setup(10n);
    await engine.start(session.id);
    engine.pause(session.id);
    expect(session.nextChargeAt).toBeUndefined();
  });

  it("waits for an in-flight payment to settle", async () => {
    const { net, engine, session } = setup(10n);
    net.pendingPolls = 3;
    await engine.start(session.id);
    expect(session.ticks[0].status).toBe("paid");
  });

  it("ends the session when the minute limit is reached", async () => {
    const { net, engine, session } = setup(100n);
    await engine.start(session.id);
    await engine.chargeNextMinute(session);
    await engine.chargeNextMinute(session);
    await engine.chargeNextMinute(session);
    expect(session.status).toBe("ended");
    expect(session.endReason).toBe("limit_reached");
    expect(net.paid).toBe(6n * CKB);
  });

  it("pauses when the channel runs out, and resumes after top-up", async () => {
    const { net, engine, session } = setup(3n);
    await engine.start(session.id); // 2 CKB paid, 1 left
    await engine.chargeNextMinute(session); // fails: needs 2
    expect(session.status).toBe("paused");
    expect(session.pauseReason).toBe("payment_failed");
    expect(session.ticks.at(-1)?.error).toBe("insufficient balance");

    net.balance += 10n * CKB;
    await engine.resume(session.id);
    expect(session.status).toBe("active");
    expect(engine.receipt(session.id).minutesPaid).toBe(2);
  });

  it("produces a receipt that only counts paid minutes", async () => {
    const { net, engine, session } = setup(10n);
    await engine.start(session.id);
    net.failNext = 1;
    await engine.chargeNextMinute(session);
    engine.end(session.id);
    const receipt = engine.receipt(session.id);
    expect(receipt.minutesPaid).toBe(1);
    expect(receipt.totalCkb).toBe("2");
    expect(receipt.status).toBe("ended");
  });

  it("rejects invalid transitions", async () => {
    const { engine, session } = setup(10n);
    expect(() => engine.pause(session.id)).toThrow(/created/);
    await engine.start(session.id);
    await expect(engine.start(session.id)).rejects.toThrow(/active/);
  });
});
