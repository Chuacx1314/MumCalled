// Ticket 39f4 (expert takeover). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { ExpertCallStage } from "./ExpertCallStage";

const base = {
  elapsedSec: 0,
  messages: [] as { from: "expert" | "mum"; text: string }[],
  camera: { scale: 1, x: 0, y: 0 },
  cursor: { x: 40, y: 60, clicking: false },
  spot: null as string | null,
  caption: "",
  onAccept: vi.fn(),
};

describe("ExpertCallStage (39f4)", () => {
  it("ringing: shows Mum's incoming call and an Accept button anchored for the ghost cursor", () => {
    const onAccept = vi.fn();
    render(<ExpertCallStage {...base} phase="ringing" onAccept={onAccept}><div>work</div></ExpertCallStage>);
    expect(screen.getByText(/incoming/i)).toBeTruthy();
    expect(screen.getByText("Mum")).toBeTruthy();
    const accept = screen.getByRole("button", { name: /accept call/i });
    expect(accept.getAttribute("data-spot")).toBe("call-accept");
    fireEvent.click(accept);
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it("connected: shows the call timer and no Accept button", () => {
    render(<ExpertCallStage {...base} phase="connected" elapsedSec={67}><div>work</div></ExpertCallStage>);
    expect(screen.getByText(/connected/i)).toBeTruthy();
    expect(screen.getByText(/01:07/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /accept call/i })).toBeNull();
  });

  it("lists the expert's and Mum's lines in a call log", () => {
    render(
      <ExpertCallStage
        {...base}
        phase="connected"
        messages={[
          { from: "expert", text: "Mum, don't press anything." },
          { from: "mum", text: "Okay boy." },
        ]}
      >
        <div />
      </ExpertCallStage>
    );
    const log = screen.getByRole("log", { name: /call messages/i });
    expect(within(log).getByText(/Expert/)).toBeTruthy();
    expect(within(log).getByText("Mum, don't press anything.")).toBeTruthy();
    expect(within(log).getByText("Okay boy.")).toBeTruthy();
  });

  it("puts the children inside the camera layer and applies the camera transform", () => {
    render(
      <ExpertCallStage {...base} phase="connected" camera={{ scale: 2, x: 10, y: 20 }}>
        <div data-testid="kid" />
      </ExpertCallStage>
    );
    const layer = screen.getByTestId("camera-layer");
    expect(layer.style.transform).toBe("translate(10px, 20px) scale(2)");
    expect(layer.style.transformOrigin).toBe("0 0");
    expect(within(layer).getByTestId("kid")).toBeTruthy();
  });

  it("the ghost cursor sits OUTSIDE the camera layer (screen coordinates) and follows props", () => {
    render(
      <ExpertCallStage {...base} phase="connected" cursor={{ x: 40, y: 60, clicking: true }}>
        <div />
      </ExpertCallStage>
    );
    const cursor = screen.getByTestId("ghost-cursor");
    expect(screen.getByTestId("camera-layer").contains(cursor)).toBe(false);
    expect(cursor.style.transform).toBe("translate(40px, 60px)");
    expect(screen.getByTestId("ghost-click")).toBeTruthy();
  });

  it("shows the spotlight caption only when a spot is given", () => {
    const { rerender } = render(
      <ExpertCallStage {...base} phase="connected" caption="12 reports">
        <div data-spot="semak-reports" />
      </ExpertCallStage>
    );
    expect(screen.queryByText("12 reports")).toBeNull();
    rerender(
      <ExpertCallStage {...base} phase="connected" spot="semak-reports" caption="12 reports">
        <div data-spot="semak-reports" />
      </ExpertCallStage>
    );
    expect(screen.getByText("12 reports")).toBeTruthy();
  });

  it("forwards stageRef to the stage root that contains the Accept button", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<ExpertCallStage {...base} phase="ringing" stageRef={ref}><div /></ExpertCallStage>);
    expect(ref.current?.querySelector('[data-spot="call-accept"]')).toBeTruthy();
  });
});
