// Ticket 13c (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { expertPlayerReducer, initialExpertPlayer } from "./expertPlayer";

const steps = [{ say: "a" }, { say: "b" }, { say: "c" }];
const start = () => initialExpertPlayer(steps);
const run = (...actions: any[]) => actions.reduce(expertPlayerReducer, start());

describe("Ticket 13c: expert player state", () => {
  it("starts playing at step 0", () => {
    expect(start()).toMatchObject({ index: 0, status: "playing" });
  });
  it("auto-advances when a line ends and is done after the last", () => {
    expect(run({ type: "lineEnded" })).toMatchObject({ index: 1, status: "playing" });
    expect(run({ type: "lineEnded" }, { type: "lineEnded" }, { type: "lineEnded" })).toMatchObject({ index: 2, status: "done" });
  });
  it("lineEnded while paused does not advance", () => {
    expect(run({ type: "pause" }, { type: "lineEnded" })).toMatchObject({ index: 0, status: "paused" });
  });
  it("pause / resume", () => {
    expect(run({ type: "pause" }, { type: "resume" })).toMatchObject({ index: 0, status: "playing" });
  });
  it("next / prev are clamped and keep the status", () => {
    expect(run({ type: "prev" })).toMatchObject({ index: 0 });
    expect(run({ type: "next" }, { type: "next" }, { type: "next" })).toMatchObject({ index: 2 });
    expect(run({ type: "pause" }, { type: "next" })).toMatchObject({ index: 1, status: "paused" });
  });
  it("asking a question freezes, answering leaves it paused on the same step", () => {
    expect(run({ type: "askStart" })).toMatchObject({ index: 0, status: "asking" });
    expect(run({ type: "askStart" }, { type: "lineEnded" })).toMatchObject({ index: 0, status: "asking" });
    expect(run({ type: "askStart" }, { type: "askEnd" })).toMatchObject({ index: 0, status: "paused" });
  });
  it("resume after done restarts nothing", () => {
    const done = run({ type: "lineEnded" }, { type: "lineEnded" }, { type: "lineEnded" });
    expect(expertPlayerReducer(done, { type: "resume" })).toMatchObject({ index: 2, status: "done" });
  });
  it("empty script is done at once", () => {
    expect(initialExpertPlayer([])).toMatchObject({ status: "done" });
  });
});
