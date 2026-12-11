import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  TUTOR_RPC_URL: z.string().url(),
  TUTOR_RPC_TOKEN: z.string().optional(),
  STUDENT_RPC_URL: z.string().url(),
  STUDENT_RPC_TOKEN: z.string().optional(),
  FIBER_CURRENCY: z.enum(["Fibt", "Fibb", "Fibd"]).default("Fibt"),
  TICK_SECONDS: z.coerce.number().int().positive().default(60),
  PAYMENT_TIMEOUT_SECONDS: z.coerce.number().int().positive().default(30),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
});

export type AppConfig = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid configuration:\n${issues.join("\n")}`);
  }
  return parsed.data;
}
