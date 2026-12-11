// Day-1 smoke test: confirms both nodes are reachable, that the student has a ready
// channel to the tutor, and that one small invoice can be paid end to end.
// Usage: npm run check-nodes -- [amountCkb]   (default 1 CKB)
import { loadConfig } from "../src/config.js";
import { channelStateName, FiberRpcClient } from "../src/fiber/rpc.js";
import { ckbToShannons, fromHex, shannonsToCkb } from "../src/fiber/units.js";

const config = loadConfig();
const tutor = new FiberRpcClient(config.TUTOR_RPC_URL, config.TUTOR_RPC_TOKEN || undefined);
const student = new FiberRpcClient(config.STUDENT_RPC_URL, config.STUDENT_RPC_TOKEN || undefined);
const amount = ckbToShannons(process.argv[2] ?? "1");

const step = (msg: string) => console.log(`\n▶ ${msg}`);

step("Node info");
const [t, s] = await Promise.all([tutor.nodeInfo(), student.nodeInfo()]);
console.log(`  tutor   ${t.pubkey}  v${t.version}`);
console.log(`  student ${s.pubkey}  v${s.version}`);

step("Student channels to tutor");
const channels = await student.listChannels({ pubkey: t.pubkey });
for (const c of channels) {
  const bal = c.local_balance ? `${shannonsToCkb(fromHex(c.local_balance))} CKB spendable` : "";
  console.log(`  ${c.channel_id}  ${channelStateName(c)}  ${bal}`);
}
if (!channels.some((c) => channelStateName(c) === "ChannelReady")) {
  console.error("  No ChannelReady channel yet. Open one from the student node to the tutor and wait for it to confirm.");
  process.exit(1);
}

step(`Tutor creates invoice for ${shannonsToCkb(amount)} CKB`);
const inv = await tutor.newInvoice({ amountShannons: amount, currency: config.FIBER_CURRENCY, description: "check-nodes smoke test", expirySeconds: 600 });
console.log(`  ${inv.invoice_address.slice(0, 48)}…`);

step("Student pays");
let pay = await student.sendPayment({ invoice: inv.invoice_address, timeoutSeconds: 30 });
const deadline = Date.now() + 30_000;
while (pay.status !== "Success" && pay.status !== "Failed" && Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 1000));
  pay = await student.getPayment(pay.payment_hash);
}
console.log(`  status=${pay.status} hash=${pay.payment_hash}${pay.failed_error ? ` error=${pay.failed_error}` : ""}`);
process.exit(pay.status === "Success" ? 0 : 1);
