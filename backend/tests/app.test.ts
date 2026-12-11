import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { SessionEngine } from "../src/sessions/engine.js";
import { FakeNetwork } from "./fakeNode.js";

let engine: SessionEngine;
afterEach(() => engine?.shutdown());

function build() {
  const net = new FakeNetwork(20n * 100_000_000n);
  const tutor = net.tutor();
  const student = net.student();
  engine = new SessionEngine({ tutor, student, currency: "Fibt", tickMs: 60_000, paymentTimeoutMs: 1000, pollMs: 1, sleep: async () => {} });
  return createApp({ engine, tutor, student, corsOrigins: ["http://localhost:3000"] });
}

describe("HTTP API", () => {
  it("reports node health", async () => {
    const res = await request(build()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.tutor.pubkey).toBe("tutor-pubkey");
  });

  it("runs a session through create, start, end and receipt", async () => {
    const app = build();
    const created = await request(app)
      .post("/sessions")
      .send({ subject: "Physics", tutorName: "Ife", studentName: "Tunde", rateCkbPerMinute: "1.5", maxMinutes: 30 });
    expect(created.status).toBe(201);
    const id = created.body.id;

    const started = await request(app).post(`/sessions/${id}/start`);
    expect(started.body.status).toBe("active");
    expect(started.body.paidCkb).toBe("1.5");

    await request(app).post(`/sessions/${id}/end`).expect(200);
    const receipt = await request(app).get(`/sessions/${id}/receipt`);
    expect(receipt.body).toMatchObject({ minutesPaid: 1, totalCkb: "1.5", status: "ended" });
  });

  it("shows the student's spendable channel balance", async () => {
    const res = await request(build()).get("/channel");
    expect(res.body.channels[0]).toMatchObject({ state: "ChannelReady", studentBalanceCkb: "20" });
  });

  it("validates input", async () => {
    const res = await request(build()).post("/sessions").send({ subject: "" });
    expect(res.status).toBe(400);
  });

  it("returns 404 for unknown sessions", async () => {
    const res = await request(build()).get("/sessions/nope");
    expect(res.status).toBe(404);
  });
});
