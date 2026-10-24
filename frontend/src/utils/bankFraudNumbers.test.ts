import { describe, it, expect } from "vitest";
import { fraudLineFor } from "./bankFraudNumbers";

describe("fraudLineFor", () => {
  it("returns the number for a known bank", () => {
    expect(fraudLineFor("Maybank")).toBe("03-5891 4744");
    expect(fraudLineFor("CIMB Bank")).toBe("03-6204 7788");
  });

  it("returns undefined for an unknown or missing bank", () => {
    expect(fraudLineFor(undefined)).toBeUndefined();
    expect(fraudLineFor("")).toBeUndefined();
    expect(fraudLineFor("Public Bank")).toBeUndefined();
  });
});
