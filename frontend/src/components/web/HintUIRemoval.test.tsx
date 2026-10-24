import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { PhoneDialerModal } from "./PhoneDialerModal";
import { ChatArea } from "./ChatArea";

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

  it("should NOT render 'Quick Autofill 997' in PhoneDialerModal", () => {
    render(
      <PhoneDialerModal
        isOpen={true}
        onClose={vi.fn()}
        onCallNSRC={vi.fn()}
      />
    );
    expect(screen.queryByText(/quick autofill 997/i)).toBeNull();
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
});
