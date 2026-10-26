// Ticket 39f2 (expert takeover). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import { useRef, useState } from "react";
import { useActionRunner } from "./useActionRunner";
import type { ExpertAction } from "./expertActions";

const FAST = { moveMs: 5, clickMs: 5, charMs: 2, zoomMs: 5, waitSpotMs: 300 };

// Fixture: a controlled input inside a form; the result appears after an async "lookup".
function Fixture(props: {
  actions: ExpertAction[];
  run: boolean;
  runKey: number;
  onSubmit: (v: string) => void;
  onDone: () => void;
  resultDelayMs?: number;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState("old");
  const [shown, setShown] = useState(false);
  const r = useActionRunner({
    actions: props.actions,
    rootRef,
    run: props.run,
    runKey: props.runKey,
    timing: FAST,
    onDone: props.onDone,
  });
  return (
    <div ref={rootRef} data-testid="root">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          props.onSubmit(value);
          setTimeout(() => setShown(true), props.resultDelayMs ?? 20);
        }}
      >
        <input data-spot="in" value={value} onChange={(e) => setValue(e.target.value)} />
        <button type="submit" data-spot="go">Go</button>
      </form>
      {shown && <div data-spot="result">12 reports</div>}
      <output data-testid="cursor">{`${r.cursor.x},${r.cursor.y}`}</output>
      <output data-testid="camera">{`${r.camera.scale}`}</output>
      <output data-testid="focus">{r.focusSpot ?? ""}</output>
      <output data-testid="done">{String(r.done)}</output>
    </div>
  );
}

const recipe: ExpertAction[] = [
  { kind: "click", spot: "in" },
  { kind: "type", spot: "in", text: "8888" },
  { kind: "click", spot: "go" },
  { kind: "zoom", spot: "result" },
];

let rectSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  // jsdom has no layout: give the root and each data-spot element a box.
  rectSpy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const spot = this.getAttribute("data-spot");
    const box = (left: number, top: number, width: number, height: number) =>
      ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON() {} }) as DOMRect;
    if (this.getAttribute("data-testid") === "root") return box(100, 50, 1000, 800);
    if (spot === "in") return box(300, 250, 200, 40);
    if (spot === "go") return box(520, 250, 80, 40);
    if (spot === "result") return box(300, 400, 200, 50);
    return box(0, 0, 0, 0);
  });
});
afterEach(() => rectSpy.mockRestore());

describe("useActionRunner (39f2)", () => {
  it("clicks, types through React, submits, waits for the result, then zooms and focuses it", async () => {
    const onSubmit = vi.fn();
    const onDone = vi.fn();
    render(<Fixture actions={recipe} run runKey={0} onSubmit={onSubmit} onDone={onDone} />);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 3000 });
    // Old text was cleared and the new value reached React state before submit.
    expect(onSubmit).toHaveBeenCalledWith("8888");
    expect((document.querySelector('[data-spot="in"]') as HTMLInputElement).value).toBe("8888");
    expect(Number(screen.getByTestId("camera").textContent)).toBeGreaterThan(1);
    expect(screen.getByTestId("focus").textContent).toBe("result");
    expect(screen.getByTestId("done").textContent).toBe("true");
    // Cursor ended on the submit button's centre, relative to the root: (520+40-100, 250+20-50).
    expect(screen.getByTestId("cursor").textContent).toBe("460,220");
  });

  it("empty action list is done at once", async () => {
    const onDone = vi.fn();
    render(<Fixture actions={[]} run runKey={0} onSubmit={vi.fn()} onDone={onDone} />);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(screen.getByTestId("camera").textContent).toBe("1");
  });

  it("skips a click on a missing spot, and finishes without zoom when the result never appears", async () => {
    const onDone = vi.fn();
    render(
      <Fixture
        actions={[{ kind: "click", spot: "nope" }, { kind: "zoom", spot: "never" }]}
        run
        runKey={0}
        onSubmit={vi.fn()}
        onDone={onDone}
      />
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(screen.getByTestId("camera").textContent).toBe("1");
    expect(screen.getByTestId("focus").textContent).toBe("");
  });

  it("stopping mid-run (pause / next) aborts: no submit, no onDone", async () => {
    const onSubmit = vi.fn();
    const onDone = vi.fn();
    const slow: ExpertAction[] = [
      { kind: "type", spot: "in", text: "a-long-account-number-1234567890" },
      { kind: "click", spot: "go" },
    ];
    const { rerender } = render(<Fixture actions={slow} run runKey={0} onSubmit={onSubmit} onDone={onDone} />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });
    rerender(<Fixture actions={slow} run={false} runKey={0} onSubmit={onSubmit} onDone={onDone} />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("a new runKey restarts from the first action and resets the camera", async () => {
    const onSubmit = vi.fn();
    const onDone = vi.fn();
    const { rerender } = render(<Fixture actions={recipe} run runKey={0} onSubmit={onSubmit} onDone={onDone} />);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 3000 });
    rerender(<Fixture actions={recipe} run runKey={1} onSubmit={onSubmit} onDone={onDone} />);
    await waitFor(() => expect(screen.getByTestId("focus").textContent).toBe(""));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(2), { timeout: 3000 });
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});
