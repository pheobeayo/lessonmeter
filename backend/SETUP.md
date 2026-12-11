# LessonMeter: dev setup notes

These are working notes for getting the backend talking to real Fiber nodes.
Write the submission README yourself; judges penalise unedited AI text.

## What's here

```
src/fiber/rpc.ts        Thin JSON-RPC client for fnn (node_info, new_invoice, send_payment, get_payment, list_channels)
src/fiber/units.ts      CKB <-> shannons, hex encoding (Fiber sends integers as 0x-hex)
src/sessions/engine.ts  Per-minute billing: prepaid each minute, auto-pause on failed payment, receipt
src/app.ts              Express API + server-sent events for the live meter
scripts/check-nodes.ts  Day-1 smoke test: both nodes up, channel ready, one invoice paid
scripts/mock-fiber-nodes.ts  Fake node pair for UI work without real nodes (dev only)
tests/                  Vitest suite against a fake node pair (no network needed)
```

## Demo architecture (honest version for the submission)

- **Tutor node**: fnn on a VPS. Issues one invoice per minute.
- **Student node**: a second fnn node that you run. The backend tells it to pay.
  In the submission, state that the student wallet is server-side for the demo.
- **Stretch**: replace the student node with a browser node (`@fiber-pay/sdk/browser`
  or `@nervosnetwork/fiber-js`). The WASM bundle is large and needs COOP/COEP headers,
  so only attempt this once everything else works.

## Day 1 checklist

1. Register on CKBoost and join the Build on CKB Telegram group.
2. Get testnet CKB from https://faucet.nervos.org/ for **both** node addresses.
   The student node needs the most (it funds the channel).
3. Run two fnn v0.10.1 nodes following the "Run a Fiber Node" quick start on fiber.world.
   Give them separate data directories and ports, e.g.:
   - tutor: RPC `127.0.0.1:8227`
   - student: RPC `127.0.0.1:8237`
   Keep RPC on 127.0.0.1. On a public address fnn requires Biscuit auth.
4. Connect the student to the tutor and open a channel from the student side
   (RPC examples below; `fnn-cli` works too).
5. Wait for `ChannelReady`, then:
   ```
   cp .env.example .env
   npm install
   npm run check-nodes -- 1
   ```
   A `status=Success` at the end means Day 1 is done.

## RPC examples

```bash
TUTOR=http://127.0.0.1:8227
STUDENT=http://127.0.0.1:8237
rpc() { curl -s -X POST "$1" -H 'content-type: application/json' \
  -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$2\",\"params\":[$3]}"; echo; }

# Tutor's pubkey and listening addresses
rpc $TUTOR node_info

# Student connects to the tutor (multiaddr from the tutor's node_info "addresses")
rpc $STUDENT connect_peer '{"address":"<tutor multiaddr>"}'

# Student opens a 500 CKB channel (amounts are hex shannons: 500 * 10^8 = 0xba43b7400).
# one_way suits student-pays-tutor; see the "Open a Unidirectional Fiber Channel" tutorial.
# If the tutor doesn't auto-accept, check open_channel_auto_accept_min_ckb_funding_amount in its node_info.
rpc $STUDENT open_channel '{"pubkey":"<tutor pubkey>","funding_amount":"0xba43b7400","public":false,"one_way":true}'

# Watch the state reach ChannelReady
rpc $STUDENT list_channels '{"pubkey":"<tutor pubkey>"}'
```

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Both nodes reachable? 503 if not |
| GET | `/channel` | Student's spendable balance towards the tutor |
| POST | `/sessions` | `{ subject, tutorName, studentName, rateCkbPerMinute: "1.5", maxMinutes }` |
| POST | `/sessions/:id/start` | Charges minute 1 immediately, then every `TICK_SECONDS` |
| POST | `/sessions/:id/pause` / `resume` / `end` | Resume charges the next minute straight away |
| GET | `/sessions/:id/events` | Server-sent events for the live meter |
| GET | `/sessions/:id/receipt` | Minutes paid, total, fees, payment hashes |

Set `TICK_SECONDS=10` while recording the demo video so payments land quickly.

## Mock nodes (UI work only)

`npm run mock-nodes` starts a fake tutor node on :8227 and student node on :8237 sharing
one in-memory channel. `MOCK_BALANCE_CKB=12` makes the channel run dry quickly so you can
see the payment-failed pause; `MOCK_FAIL_EVERY=5` fails every fifth payment.
Never record the demo against these.

## Known gaps (put the relevant ones in "what's mocked")

- Sessions are in memory; a restart loses them. Fine for the demo, so say so.
- No auth on the API yet.
- `local_balance` / `remote_balance` field names in `/channel` are taken from the channel
  object; confirm against your node's `list_channels` output on Day 1.
