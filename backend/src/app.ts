import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { z } from "zod";
import { channelStateName, FiberRpcError, type FiberNode } from "./fiber/rpc.js";
import { ckbToShannons, fromHex, shannonsToCkb } from "./fiber/units.js";
import { serializeSession, SessionEngine, SessionError } from "./sessions/engine.js";
import type { Session } from "./sessions/types.js";

const createSessionBody = z.object({
  subject: z.string().min(1).max(120),
  tutorName: z.string().min(1).max(80),
  studentName: z.string().min(1).max(80),
  rateCkbPerMinute: z.string(),
  maxMinutes: z.number().int().min(1).max(240),
});

type Handler = (req: Request, res: Response) => Promise<unknown> | unknown;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) =>
  Promise.resolve(fn(req, res)).catch(next);

export function createApp(deps: { engine: SessionEngine; tutor: FiberNode; student: FiberNode; corsOrigins: string[] }) {
  const { engine, tutor, student } = deps;
  const app = express();
  app.use(cors({ origin: deps.corsOrigins }));
  app.use(express.json());

  app.get(
    "/health",
    wrap(async (_req, res) => {
      const [tutorInfo, studentInfo] = await Promise.allSettled([tutor.nodeInfo(), student.nodeInfo()]);
      const view = (r: PromiseSettledResult<{ pubkey: string; version: string }>) =>
        r.status === "fulfilled" ? { ok: true, pubkey: r.value.pubkey, version: r.value.version } : { ok: false, error: String(r.reason?.message ?? r.reason) };
      const body = {
        tutor: view(tutorInfo),
        student: view(studentInfo),
        tickSeconds: engine.tickSeconds,
        currency: engine.currency,
      };
      res.status(body.tutor.ok && body.student.ok ? 200 : 503).json(body);
    }),
  );

  // Student's view of the channel(s) to the tutor: how much they can still spend.
  app.get(
    "/channel",
    wrap(async (_req, res) => {
      const tutorInfo = await tutor.nodeInfo();
      const channels = await student.listChannels({ pubkey: tutorInfo.pubkey });
      res.json({
        tutorPubkey: tutorInfo.pubkey,
        channels: channels.map((c) => ({
          channelId: c.channel_id,
          state: channelStateName(c),
          studentBalanceCkb: c.local_balance ? shannonsToCkb(fromHex(c.local_balance)) : null,
          tutorBalanceCkb: c.remote_balance ? shannonsToCkb(fromHex(c.remote_balance)) : null,
        })),
      });
    }),
  );

  app.get("/sessions", (_req, res) => {
    res.json(engine.list().map(serializeSession));
  });

  app.post(
    "/sessions",
    wrap((req, res) => {
      const body = createSessionBody.parse(req.body);
      const session = engine.create({
        subject: body.subject,
        tutorName: body.tutorName,
        studentName: body.studentName,
        rateShannonsPerMinute: ckbToShannons(body.rateCkbPerMinute),
        maxMinutes: body.maxMinutes,
      });
      res.status(201).json(serializeSession(session));
    }),
  );

  app.get("/sessions/:id", (req, res) => {
    res.json(serializeSession(engine.get(req.params.id)));
  });

  app.post("/sessions/:id/start", wrap(async (req, res) => res.json(serializeSession(await engine.start(req.params.id)))));
  app.post("/sessions/:id/pause", wrap((req, res) => res.json(serializeSession(engine.pause(req.params.id)))));
  app.post("/sessions/:id/resume", wrap(async (req, res) => res.json(serializeSession(await engine.resume(req.params.id)))));
  app.post("/sessions/:id/end", wrap((req, res) => res.json(serializeSession(engine.end(req.params.id)))));
  app.get("/sessions/:id/receipt", (req, res) => res.json(engine.receipt(req.params.id)));

  // Server-sent events: the frontend's live meter subscribes here.
  app.get("/sessions/:id/events", (req, res) => {
    const id = req.params.id;
    const initial = engine.get(id);
    res.set({ "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
    res.flushHeaders();

    const send = (s: Session) => res.write(`data: ${JSON.stringify(serializeSession(s))}\n\n`);
    const onUpdate = (s: Session) => {
      if (s.id === id) send(s);
    };
    send(initial);
    engine.on("update", onUpdate);
    const keepAlive = setInterval(() => res.write(": ping\n\n"), 15000);
    req.on("close", () => {
      clearInterval(keepAlive);
      engine.off("update", onUpdate);
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof z.ZodError) return res.status(400).json({ error: "Invalid request", details: err.issues });
    if (err instanceof SessionError) return res.status(err.status).json({ error: err.message });
    if (err instanceof FiberRpcError) return res.status(502).json({ error: err.message, method: err.method, code: err.code });
    const message = err instanceof Error ? err.message : "Unexpected error";
    return res.status(500).json({ error: message });
  });

  return app;
}
