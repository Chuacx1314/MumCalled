import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SettingsModal } from "./SettingsModal";
import { maskPrivacyText, fetchPrivacyDemo, testLLMConnection, type PrivacyMaskResponse } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return {
    ...actual,
    checkBackendHealth: vi.fn().mockResolvedValue(null),
    testLLMConnection: vi.fn(),
    maskPrivacyText: vi.fn(),
    fetchPrivacyDemo: vi.fn(),
  };
});

const MASKED_TEXT =
  "Hi Mum, my IC is [IC MASKED] and phone is [PHONE MASKED]. Please pay the fine of RM 300 to Maybank account [ACCOUNT MASKED] or email confirmation to [EMAIL MASKED]";

const gatewayResponse: PrivacyMaskResponse = {
  original_text: "raw",
  masked_text: MASKED_TEXT,
  gateway_url: "http://dlp.local/mask",
  gateway_active: true,
  entities_detected: ["ic", "phone", "account", "email"],
};

const regexResponse: PrivacyMaskResponse = {
  original_text: "raw",
  masked_text: "Hi Mum, my IC is [IC MASKED].",
  gateway_url: null,
  gateway_active: false,
  entities_detected: ["ic"],
};

// Fixtures with the additive masked_by field (F10-P4).
const gatewayByGateway: PrivacyMaskResponse = { ...gatewayResponse, masked_by: "gateway" };
const regexWithGatewayUrl: PrivacyMaskResponse = { ...gatewayResponse, masked_by: "regex" };
const regexNoGateway: PrivacyMaskResponse = { ...regexResponse, masked_by: "regex" };

describe("SettingsModal English-only labels (F10-P1)", () => {
  it("renders no CJK characters in the default English flow", () => {
    const { container } = render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    expect(container.textContent).not.toMatch(/[一-鿿]/);
  });
});

describe("SettingsModal masking demo results (F10-P2)", () => {
  beforeEach(() => {
    vi.mocked(maskPrivacyText).mockReset();
    vi.mocked(fetchPrivacyDemo).mockReset();
  });

  it("shows no After box, badge or claim before any Simulate run", () => {
    const { container } = render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.queryByText(/After \(What the Cloud AI receives\)/)).toBeNull();
    expect(screen.queryByText(/types? masked/)).toBeNull();
    expect(screen.queryByText("Zero PII Leakage")).toBeNull();
    expect(screen.queryByText(/Masked by:/)).toBeNull();
    expect(container.textContent).not.toContain("[IC MASKED]");
  });

  it("keeps the After box hidden after loading the sample, before Simulate", async () => {
    vi.mocked(fetchPrivacyDemo).mockResolvedValue({ ...gatewayResponse, original_text: "sample raw" });
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Load sample"));
    await screen.findByDisplayValue("sample raw");
    expect(screen.queryByText(/After \(What the Cloud AI receives\)/)).toBeNull();
    expect(screen.queryByText(/types? masked/)).toBeNull();
  });

  it("after a Simulate run with a gateway set, shows the count, chips and gateway label", async () => {
    vi.mocked(maskPrivacyText).mockResolvedValue(gatewayResponse);
    const { container } = render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Mask text"));

    expect(await screen.findByText("4 types masked")).toBeTruthy();
    expect(screen.getByText("Masked by: DLP gateway")).toBeTruthy();
    expect(screen.getByText("IC 1")).toBeTruthy();
    expect(screen.getByText("PHONE 1")).toBeTruthy();
    expect(screen.getByText("ACCOUNT 1")).toBeTruthy();
    expect(screen.getByText("EMAIL 1")).toBeTruthy();
    expect(container.textContent).toContain(MASKED_TEXT);
    expect(screen.queryByText("Zero PII Leakage")).toBeNull();
  });

  it("after a Simulate run with no gateway, shows the built-in regex label", async () => {
    vi.mocked(maskPrivacyText).mockResolvedValue(regexResponse);
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Mask text"));

    expect(await screen.findByText("1 type masked")).toBeTruthy();
    expect(screen.getByText("Masked by: built-in regex (gateway not set)")).toBeTruthy();
    expect(screen.getByText("IC 1")).toBeTruthy();
    expect(screen.queryByText("PHONE 1")).toBeNull();
  });

  it("shows a one-line error when masking fails, and clears it on the next successful run", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(maskPrivacyText).mockRejectedValueOnce(new Error("backend down"));
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Mask text"));

    expect(await screen.findByText("Could not mask this text.")).toBeTruthy();

    vi.mocked(maskPrivacyText).mockResolvedValueOnce(gatewayResponse);
    fireEvent.click(screen.getByText("Mask text"));

    expect(await screen.findByText("IC 1")).toBeTruthy();
    expect(screen.queryByText("Could not mask this text.")).toBeNull();
    consoleSpy.mockRestore();
  });
});

describe("SettingsModal masked_by labels (F10-P4)", () => {
  beforeEach(() => {
    vi.mocked(maskPrivacyText).mockReset();
    vi.mocked(fetchPrivacyDemo).mockReset();
  });

  it("says DLP gateway only when masked_by is gateway", async () => {
    vi.mocked(maskPrivacyText).mockResolvedValue(gatewayByGateway);
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Mask text"));

    expect(await screen.findByText("Masked by: DLP gateway")).toBeTruthy();
    expect(screen.queryByText(/gateway unavailable/)).toBeNull();
  });

  it("says gateway unavailable when the gateway is set but masked_by is regex", async () => {
    vi.mocked(maskPrivacyText).mockResolvedValue(regexWithGatewayUrl);
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Mask text"));

    expect(await screen.findByText("Masked by: built-in regex (gateway unavailable)")).toBeTruthy();
    expect(screen.queryByText("Masked by: DLP gateway")).toBeNull();
  });

  it("says gateway not set when no gateway is configured and masked_by is regex", async () => {
    vi.mocked(maskPrivacyText).mockResolvedValue(regexNoGateway);
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    fireEvent.click(screen.getByText("Mask text"));

    expect(await screen.findByText("Masked by: built-in regex (gateway not set)")).toBeTruthy();
    expect(screen.queryByText(/gateway unavailable/)).toBeNull();
  });
});

describe("SettingsModal voice preset chips (SET-16..19)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("marks the selected preset with aria-pressed and shows Voice ID not saved until Save", () => {
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Bella/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /Matilda/ }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText("Voice ID not saved")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Matilda/ }));
    expect(screen.getByRole("button", { name: /Matilda/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Voice ID not saved")).toBeTruthy();

    fireEvent.click(screen.getByText("Save"));
    expect(screen.queryByText("Voice ID not saved")).toBeNull();
    expect(localStorage.getItem("elevenlabs_voice_id")).toBe("XrExE9yKIg1WjnnlVkGX");
  });
});

describe("SettingsModal connection test and ElevenLabs key guards (Medium #11)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(testLLMConnection).mockReset();
  });

  it("fires only one /api/llm/test request when Test connection is clicked rapidly while in-flight", async () => {
    let resolveTest!: (val: any) => void;
    vi.mocked(testLLMConnection).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveTest = resolve;
        })
    );

    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    const testBtn = screen.getByRole("button", { name: "Test connection" });
    fireEvent.click(testBtn);
    fireEvent.click(testBtn);

    expect(testLLMConnection).toHaveBeenCalledTimes(1);

    resolveTest({
      success: true,
      provider: "openai",
      model: "deepseek-chat",
      reply: "PONG",
      latency_ms: 120,
    });

    expect(await screen.findByText("Connected to live model")).toBeTruthy();
    expect(testLLMConnection).toHaveBeenCalledTimes(1);
  });

  it("clears and refuses to display or persist literal [REDACTED] in the ElevenLabs API key input", () => {
    localStorage.setItem("elevenlabs_api_key", "[REDACTED]");
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);

    const keyInput = screen.getByLabelText(/ElevenLabs API Key/i) as HTMLInputElement;
    expect(keyInput.value).toBe("");
    expect(keyInput.placeholder).toBe("Blank uses the backend key");
    expect(localStorage.getItem("elevenlabs_api_key")).toBeNull();

    // Typing literal [REDACTED] and clicking Save must not persist it
    fireEvent.change(keyInput, { target: { value: "[REDACTED]" } });
    fireEvent.click(screen.getByText("Save"));
    expect(keyInput.value).toBe("");
    expect(localStorage.getItem("elevenlabs_api_key")).toBeNull();
  });

  it("shows placeholder instead of prefilling stored key and preserves saved key when updating voice preset", () => {
    localStorage.setItem("elevenlabs_api_key", "xi-real-secret-key");
    render(<SettingsModal isOpen={true} onClose={vi.fn()} />);

    const keyInput = screen.getByLabelText(/ElevenLabs API Key/i) as HTMLInputElement;
    expect(keyInput.value).toBe("");
    expect(keyInput.placeholder).toContain("Saved in browser");

    fireEvent.click(screen.getByRole("button", { name: /Matilda/ }));
    fireEvent.click(screen.getByText("Save"));

    expect(localStorage.getItem("elevenlabs_api_key")).toBe("xi-real-secret-key");
    expect(localStorage.getItem("elevenlabs_voice_id")).toBe("XrExE9yKIg1WjnnlVkGX");

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(localStorage.getItem("elevenlabs_api_key")).toBeNull();
  });
});
