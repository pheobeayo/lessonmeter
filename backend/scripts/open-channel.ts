// Connects the student node to the tutor node and opens a one-way channel
// (student pays tutor), then waits until it is ChannelReady.
//
// Usage: npm run open-channel -- <fundingCkb> [tutorMultiaddr]
//   fundingCkb      CKB the student locks into the channel, e.g. 1000
//   tutorMultiaddr  optional; defaults to the tutor on 127.0.0.1:8228, which is
//                   right for the docker-compose deployment
import { loadConfig } from "../src/config.js";
import { channelStateName, FiberRpcClient } from "../src/fiber/rpc.js";
import { ckbToShannons, toHex } from "../src/fiber/units.js";

const [fundingArg, addrArg] = process.argv.slice(2);
if (!fundingArg) {
  console.error("Usage: npm run open-channel -- <fundingCkb> [tutorMultiaddr]");
  process.exit(1);
}

const config = loadConfig();
const tutor = new FiberRpcClient(config.TUTOR_RPC_URL, config.TUTOR_RPC_TOKEN || undefined);
const student = new FiberRpcClient(config.STUDENT_RPC_URL, config.STUDENT_RPC_TOKEN || undefined);

const tutorInfo = await tutor.nodeInfo();
console.log(`tutor pubkey ${tutorInfo.pubkey}`);

const existing = (await student.listChannels({ pubkey: tutorInfo.pubkey })).filter((c) => channelStateName(c) !== "Closed");
if (existing.length > 0) {
  for (const c of existing) console.log(`existing channel ${c.channel_id} ${channelStateName(c)}`);
  console.log("A channel to the tutor already exists. Close it first if you want a new one.");
  process.exit(0);
}

let address = addrArg;
if (!address) {
  const peerId = tutorInfo.addresses.map((a) => a.match(/\/p2p\/([^/]+)/)?.[1]).find(Boolean);
  if (!peerId) {
    console.error("Couldn't find the tutor's peer ID in node_info.addresses. Pass the tutor multiaddr explicitly.");
    console.error(`node_info.addresses: ${JSON.stringify(tutorInfo.addresses)}`);
    process.exit(1);
  }
  address = `/ip4/127.0.0.1/tcp/8228/p2p/${peerId}`;
}

console.log(`connecting student -> ${address}`);
await student.call("connect_peer", [{ address }]);
await new Promise((r) => setTimeout(r, 3000));

console.log(`opening one-way channel with ${fundingArg} CKB`);
const opened = await student.call<{ temporary_channel_id: string }>("open_channel", [
  { pubkey: tutorInfo.pubkey, funding_amount: toHex(ckbToShannons(fundingArg)), public: false, one_way: true },
]);
console.log(`temporary channel id ${opened.temporary_channel_id}`);

// Funding needs an on-chain transaction to confirm; this can take a few minutes.
const deadline = Date.now() + 15 * 60_000;
let last = "";
while (Date.now() < deadline) {
  const channels = await student.listChannels({ pubkey: tutorInfo.pubkey });
  const states = channels.map(channelStateName);
  const line = states.join(", ") || "(no channel yet)";
  if (line !== last) {
    console.log(`state: ${line}`);
    last = line;
  }
  if (states.includes("ChannelReady")) {
    console.log("Channel ready. Run: npm run check-nodes -- 1");
    process.exit(0);
  }
  await new Promise((r) => setTimeout(r, 10_000));
}
console.error("Timed out after 15 minutes. Check the node logs: docker compose logs student-node tutor-node");
process.exit(1);
