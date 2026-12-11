import type { Channel, FiberNode, NewInvoiceResult, NodeInfo, PaymentResult, PaymentStatus } from "../src/fiber/rpc.js";

/** In-memory stand-in for a pair of Fiber nodes sharing one channel. */
export class FakeNetwork {
  balance: bigint;
  paid = 0n;
  failNext = 0;
  pendingPolls = 0;
  private invoices = new Map<string, bigint>();
  private payments = new Map<string, { result: PaymentResult; polls: number }>();
  private n = 0;

  constructor(balanceShannons: bigint) {
    this.balance = balanceShannons;
  }

  info(pubkey: string): NodeInfo {
    return { version: "0.10.1", pubkey, addresses: [], channel_count: "0x1", pending_channel_count: "0x0", peers_count: "0x1" };
  }

  tutor(): FiberNode {
    return {
      nodeInfo: async () => this.info("tutor-pubkey"),
      newInvoice: async ({ amountShannons }): Promise<NewInvoiceResult> => {
        const addr = `fibt${++this.n}`;
        this.invoices.set(addr, amountShannons);
        return { invoice_address: addr, invoice: {} };
      },
      sendPayment: async () => {
        throw new Error("tutor does not pay");
      },
      getPayment: async () => {
        throw new Error("not used");
      },
      listChannels: async () => [],
    };
  }

  student(): FiberNode {
    return {
      nodeInfo: async () => this.info("student-pubkey"),
      newInvoice: async () => {
        throw new Error("student does not invoice");
      },
      sendPayment: async ({ invoice }) => {
        const amount = this.invoices.get(invoice);
        if (amount === undefined) throw new Error("unknown invoice");
        const hash = `0xhash${this.n}`;
        let status: PaymentStatus = "Inflight";
        let failed_error: string | null = null;
        if (this.failNext > 0) {
          this.failNext--;
          status = "Failed";
          failed_error = "no route";
        } else if (amount > this.balance) {
          status = "Failed";
          failed_error = "insufficient balance";
        } else {
          this.balance -= amount;
          this.paid += amount;
        }
        const result: PaymentResult = { payment_hash: hash, status, failed_error, created_at: "0x0", last_updated_at: "0x0", fee: "0x0" };
        this.payments.set(hash, { result, polls: 0 });
        return { ...result };
      },
      getPayment: async (hash) => {
        const p = this.payments.get(hash)!;
        p.polls++;
        if (p.result.status === "Inflight" && p.polls > this.pendingPolls) p.result.status = "Success";
        return { ...p.result };
      },
      listChannels: async (): Promise<Channel[]> => [
        { channel_id: "0xchan", state: { state_name: "ChannelReady" }, local_balance: `0x${this.balance.toString(16)}`, remote_balance: `0x${this.paid.toString(16)}` },
      ],
    };
  }
}
