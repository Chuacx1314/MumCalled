import { describe, it, expect, beforeEach, vi } from "vitest";
import { readJson, writeJson, removeItem } from "./safeStorage";

describe("safeStorage (J4)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("writes JSON in the same format the saved calls already use", () => {
    expect(writeJson("mumcalled_test_key", [{ a: 1 }])).toBe(true);
    expect(localStorage.getItem("mumcalled_test_key")).toBe('[{"a":1}]');
    expect(readJson<{ a: number }[]>("mumcalled_test_key")).toEqual([{ a: 1 }]);
  });

  it("returns null instead of throwing when a value is missing or corrupt", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    localStorage.setItem("mumcalled_test_key", "{not json");
    expect(readJson("mumcalled_test_key")).toBeNull();
    expect(readJson("mumcalled_missing_key")).toBeNull();
  });

  it("removes a stored value", () => {
    writeJson("mumcalled_test_key", { a: 1 });
    removeItem("mumcalled_test_key");
    expect(localStorage.getItem("mumcalled_test_key")).toBeNull();
  });
});
