import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { ChatArea } from "./ChatArea";

const baseProps = {
  onStartCall: vi.fn(),
  onOpenSandbox: vi.fn(),
  isCallActive: false,
  isCallRinging: false,
  callDuration: "00:00",
  onExpandCallModal: vi.fn(),
  messages: [],
  onSendMessage: vi.fn(),
  hasForwardedFile: true,
};

describe("ChatArea forwarded artifact preview (Medium #12)", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("renders a clean domain/link subtitle for forwarded URL artifacts without a fake file size", () => {
    render(
      <ChatArea
        {...baseProps}
        scamCardData={{
          title: "Pos Laju Tracking & Online Customs Payment",
          subtitle: "https://poslaju-tracking-my.com/pay?track=MY883921092",
          message: "Pos Laju: Please pay RM3.50 at https://poslaju-tracking-my.com/pay",
          target: "https://poslaju-tracking-my.com/pay?track=MY883921092",
          type: "url",
        }}
      />
    );

    expect(screen.getByText("poslaju-tracking-my.com • Web link")).toBeTruthy();
    expect(screen.queryByText(/4\.2 MB/i)).toBeNull();
  });

  it("renders a clean ZIP archive subtitle for zip_vbs attachments", () => {
    render(
      <ChatArea
        {...baseProps}
        scamCardData={{
          title: "Saman_PDRM_WXX8839.zip",
          subtitle: "Saman_PDRM_WXX8839.zip",
          message: "PDRM Trafik: Sila ekstrak fail lampiran Saman_PDRM_WXX8839.zip",
          target: "Saman_PDRM_WXX8839.zip",
          type: "zip_vbs",
        }}
      />
    );

    expect(screen.getByText("ZIP archive")).toBeTruthy();
    expect(screen.queryByText(/4\.2 MB/i)).toBeNull();
  });

  it("retains file-style metadata for APK attachments", () => {
    render(
      <ChatArea
        {...baseProps}
        scamCardData={{
          title: "Wedding_Invitation_MeiLing.apk",
          subtitle: "Wedding_Invitation_MeiLing.apk",
          message: "Please install our wedding invitation app.",
          target: "Wedding_Invitation_MeiLing.apk",
          type: "apk",
        }}
      />
    );

    expect(screen.getByText("4.2 MB • apk")).toBeTruthy();
  });
});
