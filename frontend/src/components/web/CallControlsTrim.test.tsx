// Tickets 03 + 04 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { WhatsAppCallModal } from "./WhatsAppCallModal";

const renderActive = () =>
  render(
    <WhatsAppCallModal
      status="active"
      onAccept={vi.fn()}
      onDecline={vi.fn()}
      onEndCall={vi.fn()}
      onMinimize={vi.fn()}
      onExpand={vi.fn()}
      callDuration="00:10"
      scenarioId="pos_laju_fpx"
    />
  );

describe("Ticket 03: trimmed call controls", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("does not render camera, reactions, share screen or add people", () => {
    renderActive();
    expect(screen.queryByLabelText(/camera/i)).toBeNull();
    expect(screen.queryByTitle(/camera/i)).toBeNull();
    expect(screen.queryByLabelText(/reactions/i)).toBeNull();
    expect(screen.queryByTitle(/share screen/i)).toBeNull();
    expect(screen.queryByLabelText(/add people/i)).toBeNull();
    expect(screen.queryByTitle(/add people/i)).toBeNull();
  });

  it("keeps mic, keypad, browser, chat and hang-up", () => {
    renderActive();
    expect(screen.getByLabelText(/^microphone$/i)).toBeTruthy();
    expect(screen.getByLabelText(/keypad/i)).toBeTruthy();
    expect(screen.getAllByTitle(/mock browser/i).length).toBeGreaterThan(0);
    expect(screen.getAllByTitle(/in-call chat/i).length).toBeGreaterThan(0);
    expect(screen.getAllByTitle(/end call/i).length).toBeGreaterThan(0);
  });
});

describe("Ticket 04: no leftover hints", () => {
  const src = readFileSync(resolve(__dirname, "WhatsAppCallModal.tsx"), "utf8");

  it("has no 'Mum is ready' / 'fully relieved' banner", () => {
    expect(src).not.toMatch(/Mum is ready/);
    expect(src).not.toMatch(/fully relieved/);
  });

  it("has no frontend goodbye-keyword detection", () => {
    expect(src).not.toMatch(/"byebye"/);
    expect(src).not.toMatch(/拜拜/);
    expect(src).not.toMatch(/isGoodbye/);
  });
});
