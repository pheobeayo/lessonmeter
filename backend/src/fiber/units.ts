// Fiber's JSON-RPC encodes integers (u64/u128) as 0x-prefixed hex strings.
// CKB amounts are in shannons: 1 CKB = 100,000,000 shannons.

export const SHANNONS_PER_CKB = 100_000_000n;

export function toHex(value: bigint | number): string {
  const big = typeof value === "number" ? BigInt(value) : value;
  if (big < 0n) throw new Error("Cannot hex-encode a negative number");
  return `0x${big.toString(16)}`;
}

export function fromHex(hex: string): bigint {
  if (!/^0x[0-9a-fA-F]+$/.test(hex)) throw new Error(`Not a hex number: ${hex}`);
  return BigInt(hex);
}

/** Converts a decimal CKB string ("0.5", "12", "0.00000001") to shannons without float rounding. */
export function ckbToShannons(ckb: string): bigint {
  const trimmed = ckb.trim();
  if (!/^\d+(\.\d{1,8})?$/.test(trimmed)) {
    throw new Error(`Invalid CKB amount "${ckb}" (max 8 decimal places)`);
  }
  const [whole, frac = ""] = trimmed.split(".");
  return BigInt(whole) * SHANNONS_PER_CKB + BigInt(frac.padEnd(8, "0"));
}

export function shannonsToCkb(shannons: bigint): string {
  const whole = shannons / SHANNONS_PER_CKB;
  const frac = (shannons % SHANNONS_PER_CKB).toString().padStart(8, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}
