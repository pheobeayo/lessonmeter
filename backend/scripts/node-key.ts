// Creates a CKB private key for a Fiber node (if none exists) and prints the
// node's testnet address, so you can fund it from https://faucet.nervos.org/.
//
// Usage: npm run node-key -- <node-data-dir>      e.g. /data/tutor
//
// Run this BEFORE the node starts for the first time: on first start fnn
// encrypts ckb/key with FIBER_SECRET_KEY_PASSWORD, after which it can't be read
// here. The address is also saved to <node-data-dir>/address.txt.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { ccc } from "@ckb-ccc/core";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: npm run node-key -- <node-data-dir>");
  process.exit(1);
}

const keyPath = join(dir, "ckb", "key");
const addressPath = join(dir, "address.txt");

if (existsSync(addressPath) && existsSync(keyPath)) {
  console.log(readFileSync(addressPath, "utf8").trim());
  process.exit(0);
}

mkdirSync(join(dir, "ckb"), { recursive: true });

let hex: string;
if (existsSync(keyPath)) {
  hex = readFileSync(keyPath, "utf8").split("\n")[0].trim().replace(/^0x/, "");
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    console.error(`${keyPath} isn't a plain 32-byte hex key (it may already be encrypted by fnn).`);
    process.exit(1);
  }
} else {
  hex = randomBytes(32).toString("hex");
  writeFileSync(keyPath, `${hex}\n`, { mode: 0o600 });
}

const signer = new ccc.SignerCkbPrivateKey(new ccc.ClientPublicTestnet(), `0x${hex}`);
const address = await signer.getRecommendedAddress();
writeFileSync(addressPath, `${address}\n`);
console.log(address);
