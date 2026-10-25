import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { PhoneDialerModal } from "./PhoneDialerModal";
import { ChatArea } from "./ChatArea";
import { BankHotlineCallModal } from "./BankHotlineCallModal";

describe("Hint UI Removal (Ticket 05)", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("should NOT render 'Tactical Response Directives' anywhere in WhatsAppCallModal", () => {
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
    expect(screen.queryByText(/tactical response directives/i)).toBeNull();
    expect(screen.queryByText(/快捷战术防骗指令/i)).toBeNull();
  });

  it("should NOT render 'Hang Up & Dial 997' banner anywhere in WhatsAppCallModal even when evidenceData exists", () => {
    const { container } = render(
      <WhatsAppCallModal
        status="active"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        callDuration="00:10"
        scenarioId="pos_laju_fpx"
        phase="post_incident"
        evidenceData={{
          mule_bank: "Maybank",
          mule_account: "1234567890",
          loss_amount: "RM 3,800.00",
        }}
        hasForwardedFile={true}
      />
    );
    expect(screen.queryAllByText(/hang up & dial 997/i)).toHaveLength(0);
    expect(screen.queryAllByText(/挂断电话并拨打 997/i)).toHaveLength(0);
    expect(container.textContent).not.toContain("Hang Up & Dial 997");
  });

  it("should NOT render 'Quick Autofill 997' or any hint or 997 text in PhoneDialerModal", () => {
    const { container } = render(
      <PhoneDialerModal
        isOpen={true}
        onClose={vi.fn()}
        onCallNSRC={vi.fn()}
      />
    );
    expect(screen.queryByText(/quick autofill 997/i)).toBeNull();
    // The "Use keypad or keyboard to dial" hint was removed (it told the helper what to do).
    expect(container.textContent).not.toMatch(/use keypad/i);
    // 997 must be typed by the user: nothing on the dialer should show it on open.
    expect(container.textContent).not.toContain("997");
  });

  it("should NOT render 'Inspect Attachment in Sandbox' in ChatArea", () => {
    render(
      <ChatArea
        onStartCall={vi.fn()}
        onOpenSandbox={vi.fn()}
        isCallActive={true}
        isCallRinging={false}
        isTyping={false}
        callDuration="00:10"
        onExpandCallModal={vi.fn()}
        messages={[]}
        onSendMessage={vi.fn()}
        scamCardData={{
          title: "Pos Laju",
          subtitle: "Tracking",
          message: "Test scam message",
          target: "poslaju.apk",
          type: "APK",
        }}
      />
    );
    expect(screen.queryByText(/inspect attachment in sandbox/i)).toBeNull();
    expect(screen.queryByText(/investigate link in sandbox/i)).toBeNull();
  });

  it("should NOT render 'Tip:' or 'Transfer to Person' at the bank IVR menu stage", async () => {
    const { container } = render(
      <BankHotlineCallModal
        isOpen
        onClose={vi.fn()}
        onCompletedFreeze={vi.fn()}
        evidenceData={{ mule_bank: "CIMB", mule_account: "7012984123", loss_amount: "RM 4,850.00" }}
      />
    );
    // Dialing takes about 2s; the option labels only render once the menu stage is shown.
    await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 });

    expect(container.textContent).not.toMatch(/Tip:/);
    expect(screen.queryByText(/transfer to person/i)).toBeNull();
    // The three plain options still render, each with its description line.
    // (Labels differ between the live backend menu and the offline fallback, so count instead of matching text.)
    expect(container.querySelectorAll("button.rounded-2xl")).toHaveLength(3);
    expect(container.querySelectorAll("button.rounded-2xl span.line-clamp-1")).toHaveLength(3);
  });
});
