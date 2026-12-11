import { toHex } from "./units.js";

// Method names and fields follow the Fiber v0.10.1 RPC reference
// (crates/fiber-lib/src/rpc/README.md in nervosnetwork/fiber).

export type Currency = "Fibt" | "Fibb" | "Fibd";
export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";
export type InvoiceStatus = "Open" | "Cancelled" | "Expired" | "Received" | "Paid";

export interface NodeInfo {
  version: string;
  pubkey: string;
  node_name?: string | null;
  addresses: string[];
  channel_count: string;
  pending_channel_count: string;
  peers_count: string;
  [key: string]: unknown;
}

export interface NewInvoiceResult {
  invoice_address: string;
  invoice: { data?: { payment_hash?: string }; [key: string]: unknown };
}

export interface PaymentResult {
  payment_hash: string;
  payment_preimage?: string | null;
  status: PaymentStatus;
  created_at: string;
  last_updated_at: string;
  failed_error?: string | null;
  fee: string;
}

export interface Channel {
  channel_id: string;
  pubkey?: string;
  // Older and newer nodes report state differently; normalise with channelStateName().
  state: string | { state_name: string; [key: string]: unknown };
  local_balance?: string;
  remote_balance?: string;
  [key: string]: unknown;
}

export function channelStateName(channel: Channel): string {
  return typeof channel.state === "string" ? channel.state : channel.state.state_name;
}

export class FiberRpcError extends Error {
  constructor(
    message: string,
    public readonly code?: number,
    public readonly method?: string,
  ) {
    super(message);
    this.name = "FiberRpcError";
  }
}

/** The subset of node operations the app uses. Tests substitute a fake. */
export interface FiberNode {
  nodeInfo(): Promise<NodeInfo>;
  newInvoice(args: { amountShannons: bigint; currency: Currency; description?: string; expirySeconds?: number }): Promise<NewInvoiceResult>;
  sendPayment(args: { invoice: string; timeoutSeconds?: number }): Promise<PaymentResult>;
  getPayment(paymentHash: string): Promise<PaymentResult>;
  listChannels(args?: { pubkey?: string; includeClosed?: boolean }): Promise<Channel[]>;
}

export class FiberRpcClient implements FiberNode {
  private nextId = 1;

  constructor(
    private readonly url: string,
    private readonly token?: string,
  ) {}

  async call<T>(method: string, params: unknown[] = []): Promise<T> {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (this.token) headers.authorization = `Bearer ${this.token}`;

    let res: Response;
    try {
      res = await fetch(this.url, {
        method: "POST",
        headers,
        body: JSON.stringify({ jsonrpc: "2.0", id: this.nextId++, method, params }),
      });
    } catch (err) {
      throw new FiberRpcError(`Cannot reach Fiber node at ${this.url}: ${(err as Error).message}`, undefined, method);
    }

    if (!res.ok) throw new FiberRpcError(`HTTP ${res.status} from Fiber node`, res.status, method);

    const body = (await res.json()) as { result?: T; error?: { code: number; message: string } };
    if (body.error) throw new FiberRpcError(body.error.message, body.error.code, method);
    return body.result as T;
  }

  nodeInfo() {
    return this.call<NodeInfo>("node_info");
  }

  newInvoice({ amountShannons, currency, description, expirySeconds }: Parameters<FiberNode["newInvoice"]>[0]) {
    return this.call<NewInvoiceResult>("new_invoice", [
      {
        amount: toHex(amountShannons),
        currency,
        ...(description ? { description } : {}),
        ...(expirySeconds ? { expiry: toHex(expirySeconds) } : {}),
      },
    ]);
  }

  sendPayment({ invoice, timeoutSeconds }: Parameters<FiberNode["sendPayment"]>[0]) {
    return this.call<PaymentResult>("send_payment", [
      { invoice, ...(timeoutSeconds ? { timeout: toHex(timeoutSeconds) } : {}) },
    ]);
  }

  getPayment(paymentHash: string) {
    return this.call<PaymentResult>("get_payment", [{ payment_hash: paymentHash }]);
  }

  async listChannels(args: { pubkey?: string; includeClosed?: boolean } = {}) {
    const result = await this.call<{ channels: Channel[] }>("list_channels", [
      {
        ...(args.pubkey ? { pubkey: args.pubkey } : {}),
        ...(args.includeClosed ? { include_closed: true } : {}),
      },
    ]);
    return result.channels;
  }
}
