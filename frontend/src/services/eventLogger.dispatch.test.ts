import { describe, it, expect, beforeEach, vi } from "vitest";
import { recordCallEvent } from "./api";
import { globalEventLogger, recordEvent } from "./eventLogger";

vi.mock("./api", () => ({
  recordCallEvent: vi.fn(async (_callId: string, event: unknown) => event),
}));

describe("EventLogger dispatch to the backend (J2)", () => {
  beforeEach(() => {
    vi.mocked(recordCallEvent).mockClear();
    localStorage.clear();
  });

  it("posts a recorded event exactly once, to the explicit call id", () => {
    globalEventLogger.startSession(Date.now(), "call_real_1");

    recordEvent({ actor: "helper", type: "tool_opened", payload: { tool: "semak_mule" } }, "call_real_1");

    expect(recordCallEvent).toHaveBeenCalledTimes(1);
    expect(vi.mocked(recordCallEvent).mock.calls[0][0]).toBe("call_real_1");
  });

  it("does not post to a made-up session id when the session had no call id", () => {
    globalEventLogger.startSession(Date.now());

    globalEventLogger.recordMessage("mum", "Hello, are you free?");

    expect(recordCallEvent).not.toHaveBeenCalled();
  });
});
