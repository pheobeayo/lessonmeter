import { describe, expect, it } from "vitest";
import { ckbToShannons, fromHex, shannonsToCkb, toHex } from "../src/fiber/units.js";

describe("units", () => {
  it("converts CKB strings to shannons without float error", () => {
    expect(ckbToShannons("1")).toBe(100_000_000n);
    expect(ckbToShannons("0.1")).toBe(10_000_000n);
    expect(ckbToShannons("0.00000001")).toBe(1n);
    expect(ckbToShannons("12.5")).toBe(1_250_000_000n);
  });

  it("rejects bad CKB amounts", () => {
    expect(() => ckbToShannons("-1")).toThrow();
    expect(() => ckbToShannons("1.123456789")).toThrow();
    expect(() => ckbToShannons("abc")).toThrow();
  });

  it("formats shannons as CKB", () => {
    expect(shannonsToCkb(100_000_000n)).toBe("1");
    expect(shannonsToCkb(10_000_000n)).toBe("0.1");
    expect(shannonsToCkb(1n)).toBe("0.00000001");
  });

  it("round-trips hex", () => {
    expect(toHex(1000)).toBe("0x3e8");
    expect(fromHex("0x3e8")).toBe(1000n);
    expect(() => fromHex("3e8")).toThrow();
  });
});
