import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { FiberRpcClient } from "./fiber/rpc.js";
import { SessionEngine } from "./sessions/engine.js";

const config = loadConfig();

const tutor = new FiberRpcClient(config.TUTOR_RPC_URL, config.TUTOR_RPC_TOKEN || undefined);
const student = new FiberRpcClient(config.STUDENT_RPC_URL, config.STUDENT_RPC_TOKEN || undefined);

const engine = new SessionEngine({
  tutor,
  student,
  currency: config.FIBER_CURRENCY,
  tickMs: config.TICK_SECONDS * 1000,
  paymentTimeoutMs: config.PAYMENT_TIMEOUT_SECONDS * 1000,
});

const app = createApp({
  engine,
  tutor,
  student,
  corsOrigins: config.CORS_ORIGINS.split(",").map((o) => o.trim()),
});

const server = app.listen(config.PORT, () => {
  console.log(`LessonMeter API listening on http://localhost:${config.PORT} (tick every ${config.TICK_SECONDS}s, ${config.FIBER_CURRENCY})`);
});

const stop = () => {
  engine.shutdown();
  server.close(() => process.exit(0));
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
