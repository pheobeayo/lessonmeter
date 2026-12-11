import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function shortHash(hash?: string, size = 6) {
  if (!hash) return "—";
  return hash.length <= size * 2 + 3 ? hash : `${hash.slice(0, size + 2)}…${hash.slice(-size)}`;
}

const SHANNONS_PER_CKB = BigInt(100_000_000);

/** Multiplies a CKB decimal string by an integer without floating-point drift. */
export function multiplyCkb(ckb: string, times: number): string {
  if (!/^\d+(\.\d{1,8})?$/.test(ckb.trim()) || !Number.isInteger(times) || times < 0) return "0";
  const [whole, frac = ""] = ckb.trim().split(".");
  const shannons = (BigInt(whole) * SHANNONS_PER_CKB + BigInt(frac.padEnd(8, "0"))) * BigInt(times);
  const w = shannons / SHANNONS_PER_CKB;
  const f = (shannons % SHANNONS_PER_CKB).toString().padStart(8, "0").replace(/0+$/, "");
  return f ? `${w}.${f}` : w.toString();
}

/** Fixed-width CKB for the meter, e.g. "18.00". */
export function meterCkb(ckb: string, decimals = 2): string {
  const [whole, frac = ""] = ckb.split(".");
  return `${whole}.${frac.padEnd(decimals, "0").slice(0, decimals)}`;
}

export function formatTime(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function formatDateTime(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const statusLabel: Record<string, string> = {
  created: "Ready to start",
  active: "In session",
  paused: "Paused",
  ended: "Ended",
};
