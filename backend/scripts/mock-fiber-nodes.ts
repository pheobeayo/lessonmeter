// DEV ONLY: fake tutor and student Fiber nodes sharing one in-memory channel.
// Lets you work on the UI without real nodes. Never use it for the demo video:
// judges need to see real Fiber payments.
//
// Usage: npm run mock-nodes   (tutor on :8227, student on :8237, matching .env.example)
// Options: MOCK_BALANCE_CKB=500  MOCK_FAIL_EVERY=0 (fail every Nth payment; 0 = never)
import http from "node:http";
import { randomBytes } from "node:crypto";

const SHANNONS = 100_000_000n;
let studentBalance = BigInt(process.env.MOCK_BALANCE_CKB ?? "500") * SHANNONS;
let tutorBalance = 0n;
const failEvery = Number(process.env.MOCK_FAIL_EVERY ?? "0");
let paymentCount = 0;

const invoices = new Map<string, bigint>();
const payments = new Map<string, { status: string; error: string | null; createdAt: number }>();

const hex = (n: bigint | number) => `0x${BigInt(n).toString(16)}`;
const id32 = () => `0x${randomBytes(32).toString("hex")}`;
const pubkey = (who: string) => (who === "tutor" ? "02" : "03") + randomBytesFor(who);
function randomBytesFor(who: string) {
  return (who === "tutor" ? "a1" : "b2").repeat(32);
}

const channel = () => ({
  channel_id: "0x" + "c3".repeat(32),
  state: { state_name: "ChannelReady" },
  local_balance: hex(studentBalance),
  remote_balance: hex(tutorBalance),
});

function handle(who: "tutor" | "student", method: string, params: any[]): unknown {
  const p = params?.[0] ?? {};
  switch (method) {
    case "node_info":
      return { version: "0.10.1-mock", pubkey: pubkey(who), addresses: [], channel_count: "0x1", pending_channel_count: "0x0", peers_count: "0x1" };
    case "new_invoice": {
      const address = `fibt${randomBytes(20).toString("hex")}`;
      invoices.set(address, BigInt(p.amount));
      return { invoice_address: address, invoice: {} };
    }
    case "send_payment": {
      const amount = invoices.get(p.invoice);
      if (amount === undefined) throw Object.assign(new Error("Invoice not found"), { code: -32602 });
      const hash = id32();
      paymentCount++;
      let error: string | null = null;
      if (failEvery > 0 && paymentCount % failEvery === 0) error = "Failed to build route";
      else if (amount > studentBalance) error = "Insufficient balance in channel";
      else {
        studentBalance -= amount;
        tutorBalance += amount;
      }
      payments.set(hash, { status: error ? "Failed" : "Inflight", error, createdAt: Date.now() });
      return { payment_hash: hash, status: error ? "Failed" : "Inflight", failed_error: error, created_at: hex(Date.now()), last_updated_at: hex(Date.now()), fee: "0x0" };
    }
    case "get_payment": {
      const pay = payments.get(p.payment_hash);
      if (!pay) throw Object.assign(new Error("Payment not found"), { code: -32602 });
      if (pay.status === "Inflight" && Date.now() - pay.createdAt > 600) pay.status = "Success";
      return { payment_hash: p.payment_hash, status: pay.status, failed_error: pay.error, created_at: hex(pay.createdAt), last_updated_at: hex(Date.now()), fee: "0x0" };
    }
    case "list_channels":
      return { channels: who === "student" ? [channel()] : [] };
    default:
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

function serve(who: "tutor" | "student", port: number) {
  http
    .createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        const body = JSON.parse(raw || "{}");
        let reply: Record<string, unknown>;
        try {
          reply = { jsonrpc: "2.0", id: body.id, result: handle(who, body.method, body.params) };
        } catch (err: any) {
          reply = { jsonrpc: "2.0", id: body.id, error: { code: err.code ?? -32000, message: err.message } };
        }
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(reply));
      });
    })
    .listen(port, "127.0.0.1", () => console.log(`mock ${who} node on http://127.0.0.1:${port}`));
}

serve("tutor", 8227);
serve("student", 8237);
console.log(`student channel balance: ${studentBalance / SHANNONS} CKB${failEvery ? `, failing every ${failEvery}th payment` : ""}`);
