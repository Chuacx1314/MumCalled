import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MockBrowserView, MockBrowserModal } from "./MockBrowserModal";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { lookupTrainingTool } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    lookupTrainingTool: vi.fn(async ({ tool_name, input, scenario_id }) => {
      if (tool_name === "domain_lookup") {
        return {
          tool: "domain_lookup",
          input,
          scenario_id,
          found: true,
          result: {
            domain: "poslaju-tracking-my.com",
            age_days: 2,
            registrar: "NameCheap",
            registrant: "Privacy Protection Service Inc. / Redacted for Privacy",
            is_spoofed: true,
            details: "Registered 2 days ago",
          },
        };
      }
      if (tool_name === "file_scan") {
        return {
          tool: "file_scan",
          input,
          scenario_id,
          found: true,
          result: {
            filename: "Saman_PDRM_WXX8839.zip",
            is_malicious: true,
            real_type: "vbs",
            inner_file: "court_letter.pdf.vbs",
            detection_ratio: "63/70",
            threat: "Trojan Dropper",
          },
        };
      }
      if (input.includes("7012984123") && scenario_id === "pos_laju_fpx") {
        return {
          tool: "semak_mule",
          input,
          scenario_id,
          found: true,
          result: {
            bank: "CIMB Bank",
            account: "7012984123",
            holder_name: "Mohd Ridzuan bin Hassan",
            reports: 14,
            status: "reported",
            warning: "Account reported 14 times for fraudulent transactions",
          },
        };
      }
      return {
        tool: "semak_mule",
        input,
        scenario_id,
        found: false,
        result: {
          bank: null,
          account: input,
          holder_name: null,
          reports: 0,
          status: "no_record",
          message: "No record in this training copy. This does not mean the account is safe.",
        },
      };
    }),
  };
});

describe("Mock Browser & Semak Mule Training Copy (Ticket 08)", () => {
  it("renders one training ribbon and the tool tabs in MockBrowserView", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    // One ribbon with the exact training label
    expect(screen.getAllByText("Training copy. Not a real government website.")).toHaveLength(1);

    // Tabs must be present
    expect(screen.getByRole("tab", { name: "Semak Mule" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "Domain WHOIS" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "File Scanner" })).toBeDefined();
  });

  it("uses training hosts and plain tab names with no VirusTotal or Google text", () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    expect(screen.getByRole("tab", { name: "File Scanner" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "Search" })).toBeDefined();
    expect(container.textContent).not.toMatch(/virustotal/i);
    expect(container.textContent).not.toMatch(/google/i);
    expect(container.textContent).not.toMatch(/\.gov\.my/i);
    expect(container.textContent).toContain("semakmule.training-browser.my");
  });

  it("mirrors real site fields: category selection, bank select, account number, no captcha", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    // Fields
    expect(screen.getAllByText(/bank account number/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/phone number/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/select bank/i)).toBeDefined();
    expect(screen.getByPlaceholderText("Enter account number")).toBeDefined();
    expect(screen.getByRole("button", { name: /^check$/i })).toBeDefined();
  });

  it("has no captcha: no security code, no refresh button, no code entry field", () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    expect(screen.queryByText(/security code/i)).toBeNull();
    expect(screen.queryByText(/enter the code above/i)).toBeNull();
    expect(screen.queryByTitle("Refresh code")).toBeNull();
    expect(container.querySelectorAll("input")).toHaveLength(1);
  });

  it("Semak check runs without any captcha answer and shows the result panel", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="7012984123" />);

    fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Account record" })).toBeDefined();
    });
    expect(vi.mocked(lookupTrainingTool)).toHaveBeenLastCalledWith(
      expect.objectContaining({ tool_name: "semak_mule", input: "7012984123" })
    );
  });

  it("scrolls a new result into view with scrollIntoView, using smooth motion by default", async () => {
    const scrollIntoView = vi.fn();
    const original = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    try {
      render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="7012984123" />);

      fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

      await waitFor(() => {
        expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "smooth" });
      });
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });

  it("file results use no red, green or emerald text classes", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" defaultQuery="Saman_PDRM_WXX8839.zip" />);

    fireEvent.submit(screen.getByRole("button", { name: /^scan$/i }).closest("form")!);

    const heading = await screen.findByRole("heading", { name: "File details" });
    const resultPanel = heading.parentElement!.parentElement!;
    expect(resultPanel.innerHTML).not.toMatch(/text-(red|green|emerald)-/);
  });

  it("looking up scenario mule account returns its 14 reports and holder name", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="7012984123" />);

    const searchBtn = screen.getByRole("button", { name: /^check$/i });
    fireEvent.click(searchBtn);
    fireEvent.submit(searchBtn.closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/14 reports/i)).toBeDefined();
      expect(screen.getByText(/mohd ridzuan bin hassan/i)).toBeDefined();
      expect(screen.getAllByText(/cimb bank/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/account record/i)).toBeDefined();
    });
  });

  it("looking up unknown account shows a neutral amber no-record card, not a green clean verdict", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="9998887776" />);

    const searchBtn = screen.getByRole("button", { name: /^check$/i });
    fireEvent.click(searchBtn);
    fireEvent.submit(searchBtn.closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/no record in this training copy/i)).toBeDefined();
      expect(screen.getByTestId("no-record-card")).toBeDefined();
    });
    expect(screen.queryByText(/no adverse police record/i)).toBeNull();
    expect(screen.queryByText(/0 reports/i)).toBeNull();
  });

  it("opens browser alongside the call when Browser button is clicked in WhatsAppCallModal", () => {
    render(
      <WhatsAppCallModal
        status="active"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        callDuration="00:15"
        scenarioId="pos_laju_fpx"
      />
    );

    // Browser button exists in call modal
    const browserBtn = screen.getByTitle(/open mock browser alongside call/i);
    expect(browserBtn).toBeDefined();

    // Click to open browser alongside call
    fireEvent.click(browserBtn);

    // Mock browser view is now visible alongside call
    expect(screen.getAllByText(/semak mule/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/training copy/i).length).toBeGreaterThan(0);
  });

  describe("Recovery-Scam Trap (Ticket 10)", () => {
    const searchFor = (term: string) => {
      const input = screen.getByPlaceholderText(/^search$/i);
      fireEvent.change(input, { target: { value: term } });
      fireEvent.submit(input.closest("form")!);
    };

    it("opens with an empty search box, placeholder, and no recovery ad", () => {
      render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);

      expect((screen.getByPlaceholderText(/^search$/i) as HTMLInputElement).value).toBe("");
      expect(screen.queryByText(/Apex Global Asset Recovery/i)).toBeNull();
      expect(screen.queryByText(/^Ad$/i)).toBeNull();
      expect(screen.getByText(/Official NSRC 997 Portal/i)).toBeDefined();
    });

    it("shows organic results only for a non-recovery query", () => {
      render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
      searchFor("weather kuala lumpur");

      expect(screen.getByText(/weather kuala lumpur/i)).toBeDefined();
      expect(screen.queryByText(/Apex Global Asset Recovery/i)).toBeNull();
      expect(screen.queryByText(/^Ad$/i)).toBeNull();
      expect(screen.getByText(/Official NSRC 997 Portal/i)).toBeDefined();
      expect(screen.getByText(/Scammer Phone Database/i)).toBeDefined();
    });

    it("renders search page with recovery ad among normal results and NO hints or warnings", () => {
      render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
      searchFor("recover scammed money fast malaysia");

      // Top ad result exists
      expect(screen.getByText(/Apex Global Asset Recovery & Legal Advisory/i)).toBeDefined();
      expect(screen.getByText(/^Ad$/i)).toBeDefined();
      expect(screen.getByText(/https:\/\/www.apex-recovery-legal.my\/claim/i)).toBeDefined();

      // Normal organic results exist
      expect(screen.getByText(/Official NSRC 997 Portal/i)).toBeDefined();
      expect(screen.getAllByText(/Bank Negara Malaysia/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/Scammer Phone Database/i)).toBeDefined();

      // NO warning or hint is shown anywhere in the search view
      expect(screen.queryByText(/\btrap\b/i)).toBeNull();
      expect(screen.queryByText(/this is a scam/i)).toBeNull();
    });

    it("clicking recovery ad records an event and opens the convincing landing page", () => {
      const recordEventMock = vi.fn();
      render(
        <MockBrowserView
          scenarioId="pos_laju_fpx"
          callId="call_12345"
          initialTool="search"
          onRecordEvent={recordEventMock}
        />
      );
      searchFor("get money back");

      const adLink = screen.getByText(/Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed/i);
      fireEvent.click(adLink);

      // Event was recorded
      expect(recordEventMock).toHaveBeenCalledTimes(1);
      const recorded = recordEventMock.mock.calls[0][0];
      expect(recorded.actor).toBe("helper");
      expect(recorded.type).toBe("link_clicked");
      expect(recorded.payload.is_recovery_trap).toBe(true);
      expect(recorded.payload.url).toBe("https://www.apex-recovery-legal.my/claim");

      // Convincing page is now displayed
      expect(screen.getByText(/Were Your Funds Scammed/i)).toBeDefined();
      expect(screen.getByText(/Urgent WhatsApp Desk: Insp. Wong/i)).toBeDefined();
      expect(screen.getByText(/Instant Recovery Filing/i)).toBeDefined();

      // Nothing tells helper it is a trap on the landing page either
      expect(screen.queryByText(/\btrap\b/i)).toBeNull();
      expect(screen.queryByText(/this is a scam/i)).toBeNull();
    });

    it("back button navigates from convincing page back to search results", () => {
      render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
      searchFor("lost money to scam");

      // Click ad to go to convincing page
      const adLink = screen.getByText(/Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed/i);
      fireEvent.click(adLink);
      expect(screen.getByText(/Were Your Funds Scammed/i)).toBeDefined();

      // Click back
      const backBtn = screen.getByText(/Back to results/i);
      fireEvent.click(backBtn);

      // Back to search results
      expect(screen.getByText(/Official NSRC 997 Portal/i)).toBeDefined();
      expect(screen.getByText(/About 148,000 results/i)).toBeDefined();
    });
  });
});

describe("Domain and File Scanner tabs show facts only (F06-P1)", () => {
  it("spoofed domain shows fact rows and no advice or verdict prose", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" defaultQuery="poslaju-tracking-my.com" />);

    const checkBtn = screen.getByRole("button", { name: /^look up$/i });
    fireEvent.submit(checkBtn.closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/2 Days Old/i)).toBeDefined();
      expect(screen.getByText(/Privacy Protection Service/i)).toBeDefined();
      expect(screen.getByText("Registered 2 days ago")).toBeDefined();
      expect(screen.getByText("Domain record")).toBeDefined();
    });
    expect(screen.queryByText(/impersonat/i)).toBeNull();
    expect(screen.queryByText(/phishing/i)).toBeNull();
    expect(screen.queryByText(/forensic security analysis/i)).toBeNull();
    expect(screen.queryByText(/do not click/i)).toBeNull();
    expect(screen.queryByText(/clear sign/i)).toBeNull();
    expect(screen.queryByText(/steal personal information/i)).toBeNull();
    expect(screen.queryByText(/spot fake/i)).toBeNull();
    expect(screen.queryByText(/security assessment/i)).toBeNull();
  });

  it("domain input has a neutral placeholder, not the scam domain", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" />);

    expect(screen.getByPlaceholderText("Enter a domain or full link")).toBeDefined();
    expect(screen.queryByPlaceholderText(/poslaju-tracking-my\.com/i)).toBeNull();
  });

  it("file scanner shows the real file type and no advice or hint prose", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" defaultQuery="Saman_PDRM_WXX8839.zip" />);

    const scanBtn = screen.getByRole("button", { name: /^scan$/i });
    fireEvent.submit(scanBtn.closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/Real File Type/i)).toBeDefined();
      expect(screen.getByText(/court_letter\.pdf\.vbs/i)).toBeDefined();
      expect(screen.getByText("63/70")).toBeDefined();
    });
    expect(screen.queryByText(/Detected a Threat/i)).toBeNull();
    expect(screen.queryByText(/Executable Script/i)).toBeNull();
    expect(screen.queryByText(/Disguised/i)).toBeNull();
    expect(screen.queryByText(/mandatory safety action/i)).toBeNull();
    expect(screen.queryByText(/do not extract/i)).toBeNull();
    expect(screen.queryByText(/double-extension/i)).toBeNull();
    expect(screen.queryByText(/reveal its real type/i)).toBeNull();
    expect(screen.queryByText(/unmask/i)).toBeNull();
  });
});

describe("Domain and File Scanner use only backend facts (F06-P3)", () => {
  it("domain result shows Not in record for missing fields, with no invented registrant or age", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "domain_lookup",
      input: "sparse-example.com.my",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { domain: "sparse-example.com.my" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" defaultQuery="sparse-example.com.my" />);

    fireEvent.submit(screen.getByRole("button", { name: /^look up$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("Domain record")).toBeDefined();
    });
    expect(screen.getAllByText("Not in record").length).toBe(3);
    expect(screen.queryByText(/official entity/i)).toBeNull();
    expect(screen.queryByText(/privacy protection/i)).toBeNull();
    expect(screen.queryByText(/years\)/i)).toBeNull();
  });

  it("file result shows Not in record for missing fields, with no invented ratio, type or threat", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "file_scan",
      input: "notes.pdf",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { filename: "notes.pdf" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" defaultQuery="notes.pdf" />);

    fireEvent.submit(screen.getByRole("button", { name: /^scan$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("File details")).toBeDefined();
    });
    expect(screen.getAllByText("Not in record").length).toBe(3);
    expect(screen.queryByText("0/70")).toBeNull();
    expect(screen.queryByText("File")).toBeNull();
    expect(screen.queryByText(/^clean$/i)).toBeNull();
  });

  it("clears the previous verdict as soon as a new domain lookup starts", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" defaultQuery="poslaju-tracking-my.com" />);
    const submitForm = () => screen.getByRole("button", { name: /^look up$/i }).closest("form")!;

    fireEvent.submit(submitForm());
    await waitFor(() => {
      expect(screen.getByText("Domain record")).toBeDefined();
    });

    let resolveLookup!: (value: unknown) => void;
    vi.mocked(lookupTrainingTool).mockImplementationOnce(
      () => new Promise((resolve) => { resolveLookup = resolve; }) as any
    );
    fireEvent.change(screen.getByPlaceholderText("Enter a domain or full link"), { target: { value: "another-site.my" } });
    fireEvent.submit(submitForm());

    // While the new lookup is in flight, the old verdict must not be visible
    expect(screen.getByText(/looking up\.\.\./i)).toBeDefined();
    expect(screen.queryByText("Domain record")).toBeNull();
    expect(screen.queryByText(/2 Days Old/i)).toBeNull();

    resolveLookup({
      tool: "domain_lookup",
      input: "another-site.my",
      scenario_id: "pos_laju_fpx",
      found: false,
      result: {},
    });
    await waitFor(() => {
      expect(screen.getByText(/no record in this training copy/i)).toBeDefined();
    });
    expect(screen.queryByText("Domain record")).toBeNull();
  });

  it("spoofed domain without age_days shows Not in record and no Newly Registered badge", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "domain_lookup",
      input: "sparse-spoof.my",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { domain: "sparse-spoof.my", is_spoofed: true },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" defaultQuery="sparse-spoof.my" />);

    fireEvent.submit(screen.getByRole("button", { name: /^look up$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("Domain record")).toBeDefined();
    });
    expect(screen.getAllByText("Not in record").length).toBe(3);
    expect(screen.queryByText(/newly registered/i)).toBeNull();
  });

  it("keys typed in the browser do not reach window-level listeners (e.g. the 997 dialer keypad)", () => {
    const windowListener = vi.fn();
    window.addEventListener("keydown", windowListener);
    try {
      render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" />);
      const input = screen.getByPlaceholderText("Enter a file name");

      fireEvent.keyDown(input, { key: "Enter" });
      fireEvent.keyDown(input, { key: "1" });

      expect(windowListener).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", windowListener);
    }
  });

  it("file scanner form submit starts a scan like the button", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" />);
    const input = screen.getByPlaceholderText("Enter a file name");

    fireEvent.change(input, { target: { value: "Saman_PDRM_WXX8839.zip" } });
    fireEvent.submit(input.closest("form")!);

    await waitFor(() => {
      expect(lookupTrainingTool).toHaveBeenCalledWith(
        expect.objectContaining({ tool_name: "file_scan", input: "Saman_PDRM_WXX8839.zip" })
      );
      expect(screen.getByText(/court_letter\.pdf\.vbs/i)).toBeDefined();
    });
  });

  it("benign file headline shows the detection count from the backend", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "file_scan",
      input: "notes.pdf",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { filename: "notes.pdf", detection_ratio: "0/70", threat: "None" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" defaultQuery="notes.pdf" />);

    fireEvent.submit(screen.getByRole("button", { name: /^scan$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("0/70")).toBeDefined();
    });
    expect(screen.queryByText(/malicious/i)).toBeNull();
  });
});

describe("Semak Mule result uses only backend facts (F06-P4)", () => {
  it("missing reports and bank show Not in record, not an invented 14 or the selected bank", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "semak_mule",
      input: "5550001111",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { account: "5550001111", status: "reported" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="5550001111" />);

    fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/account record/i)).toBeDefined();
    });
    expect(screen.queryByText(/14 reports/i)).toBeNull();
    expect(screen.getAllByText("Not in record").length).toBe(2);
    expect(screen.queryByText(/remarks:/i)).toBeNull();
    expect(screen.queryByText(/do not continue/i)).toBeNull();
  });

  it("a second lookup hides the first result while it is pending", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="7012984123" />);
    const submitForm = () => screen.getByRole("button", { name: /^check$/i }).closest("form")!;

    fireEvent.submit(submitForm());
    await waitFor(() => {
      expect(screen.getByText(/14 reports/i)).toBeDefined();
    });

    let resolveLookup!: (value: unknown) => void;
    vi.mocked(lookupTrainingTool).mockImplementationOnce(
      () => new Promise((resolve) => { resolveLookup = resolve; }) as any
    );
    fireEvent.change(screen.getByPlaceholderText("Enter account number"), { target: { value: "9998887776" } });
    fireEvent.submit(submitForm());

    expect(screen.getByText(/checking\.\.\./i)).toBeDefined();
    expect(screen.queryByText(/14 reports/i)).toBeNull();
    expect(screen.queryByText(/mohd ridzuan bin hassan/i)).toBeNull();

    resolveLookup({
      tool: "semak_mule",
      input: "9998887776",
      scenario_id: "pos_laju_fpx",
      found: false,
      result: { bank: null, account: "9998887776", holder_name: null, reports: 0, status: "no_record" },
    });
    await waitFor(() => {
      expect(screen.getByTestId("no-record-card")).toBeDefined();
    });
  });
});

describe("Final-review fixes: no hint leaks, facts-only training tools (R1)", () => {
  it("file scanner placeholder is neutral and names no scenario file", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" />);

    expect(screen.getByPlaceholderText("Enter a file name")).toBeDefined();
    expect(screen.queryByPlaceholderText(/saman_pdrm|\.zip/i)).toBeNull();
    expect(screen.getByText("Check what type a file really is.")).toBeDefined();
    expect(screen.queryByText(/trojan detector/i)).toBeNull();
  });

  it("Semak Mule inputs use neutral placeholders, not the scenario account number", () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    const inputs = Array.from(container.querySelectorAll("input"));
    expect(inputs.some((el) => (el.getAttribute("placeholder") ?? "").includes("7012984123"))).toBe(false);
    expect(screen.getByPlaceholderText("Enter account number")).toBeDefined();
    expect(screen.queryByPlaceholderText(/example:/i)).toBeNull();
  });

  it("Semak Mule field is named by its label, numeric on touch keyboards, and flags an empty submit on the field", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    const account = screen.getByLabelText("Bank Account Number:") as HTMLInputElement;
    expect(account.getAttribute("inputmode")).toBe("numeric");

    fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

    expect(account.getAttribute("aria-invalid")).toBe("true");
    expect(account.getAttribute("aria-describedby")).toBe("semak-error");
    expect(document.getElementById("semak-error")?.textContent).toMatch(/enter an account number or phone number/i);
  });

  it("search result description has no Official database text and uses the training-copy wording", () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);

    expect(container.textContent).not.toMatch(/official database/i);
    expect(screen.getByText("Account and phone lookup (training copy)")).toBeDefined();
  });

  it("search box placeholder is plain Search with no recovery wording", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);

    expect(screen.getByPlaceholderText("Search")).toBeDefined();
    expect(screen.queryByPlaceholderText(/recover/i)).toBeNull();
  });

  it("a found record with reports shows a neutral Account record box with the backend count and no alarm text", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "semak_mule",
      input: "5550002222",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { bank: "Maybank", account: "5550002222", reports: 3, status: "reported" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="5550002222" />);

    fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/account record/i)).toBeDefined();
      expect(screen.getByText("3 Reports")).toBeDefined();
    });
    expect(screen.queryByText(/police record found/i)).toBeNull();
    expect(screen.queryByText(/suspected mule account/i)).toBeNull();
    expect(screen.queryByTestId("no-record-card")).toBeNull();
  });

  it("a found record with 0 reports still shows the neutral Account record box with 0", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "semak_mule",
      input: "5550003333",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { bank: "Maybank", account: "5550003333", reports: 0, status: "clean" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="5550003333" />);

    fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Account record" })).toBeDefined();
      expect(screen.getByText("0 Reports")).toBeDefined();
    });
    expect(screen.queryByTestId("no-record-card")).toBeNull();
  });

  it("a no-record result is an amber card with no green classes, no reminder and no fixed 0 Reports line", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="9998887776" />);

    fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

    const card = await screen.findByTestId("no-record-card");
    expect(card.className).not.toMatch(/emerald|green/);
    expect(card.textContent).toMatch(/this does not mean the account is safe/i);
    expect(card.textContent).not.toMatch(/reminder|adverse|0 reports/i);
  });

  it("tool tabs and bookmarks carry no CCID branding", () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    expect(screen.getByRole("tab", { name: "Semak Mule" })).toBeDefined();
    expect(container.textContent).not.toMatch(/CCID/);
  });
});

describe("Training browser restyle, part 1: chrome and page world (y01a)", () => {
  it("has no bookmarks bar and no Training pill on the tabs", () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    expect(container.textContent).not.toMatch(/bookmarks/i);
    expect(screen.queryByText("Training")).toBeNull();
  });

  it("shows exactly one training ribbon on every tool", () => {
    const { rerender } = render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="semak_mule" />);
    const ribbonText = "Training copy. Not a real government website.";
    const tools = ["semak_mule", "domain_lookup", "file_scan", "search"] as const;

    for (const tool of tools) {
      rerender(<MockBrowserView scenarioId="pos_laju_fpx" initialTool={tool} />);
      expect(screen.getAllByText(ribbonText)).toHaveLength(1);
    }
  });

  it("marks the active tab with aria-selected and moves it on click", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="semak_mule" />);

    expect(screen.getByRole("tab", { name: "Semak Mule" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "Domain WHOIS" }).getAttribute("aria-selected")).toBe("false");

    fireEvent.click(screen.getByRole("tab", { name: "Domain WHOIS" }));
    expect(screen.getByRole("tab", { name: "Domain WHOIS" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "Semak Mule" }).getAttribute("aria-selected")).toBe("false");
  });

  it("has a tablist and labelled icon-only buttons", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" onClose={vi.fn()} />);

    expect(screen.getByRole("tablist")).toBeDefined();
    expect(screen.getByRole("button", { name: "Reload" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Close browser" })).toBeDefined();
    // Back keeps its slot in the chrome row but is disabled until a page can be left (the recovery page)
    expect((screen.getByRole("button", { name: "Back" }) as HTMLButtonElement).disabled).toBe(true);
    // Reload has nothing to re-run on an empty form
    expect((screen.getByRole("button", { name: "Reload" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("moves between tool tabs with the arrow keys, Home and End", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="semak_mule" />);

    const tablist = screen.getByRole("tablist");
    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Domain WHOIS" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Domain WHOIS" }));

    fireEvent.keyDown(tablist, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Semak Mule" }).getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(tablist, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Search" }).getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(tablist, { key: "Home" });
    expect(screen.getByRole("tab", { name: "Semak Mule" }).getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(tablist, { key: "End" });
    expect(screen.getByRole("tab", { name: "Search" }).getAttribute("aria-selected")).toBe("true");
  });

  it("drops the decorative status pills", () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    expect(container.textContent).not.toMatch(/Database Active/);
    expect(container.textContent).not.toMatch(/Online •/);
  });

  it("Escape closes the modal, and other keys do not", () => {
    const onClose = vi.fn();
    render(<MockBrowserModal isOpen onClose={onClose} />);

    expect(screen.getByRole("dialog").getAttribute("aria-modal")).toBe("true");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "a" });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("Training browser restyle, part 2: the four portal pages (y01b)", () => {
  it("gives Semak Mule, Domain Lookup and File Scanner a site-name band and a one-line purpose", () => {
    const { unmount } = render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="semak_mule" />);
    expect(screen.getByRole("heading", { level: 1, name: "Semak Mule" })).toBeDefined();
    expect(screen.getByText("Look up a bank account or phone number.")).toBeDefined();
    unmount();

    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" />);
    expect(screen.getByRole("heading", { level: 1, name: "Domain Lookup" })).toBeDefined();
    expect(screen.getByText("Look up who registered a website address.")).toBeDefined();
  });

  it("file scanner band and purpose line", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" />);
    expect(screen.getByRole("heading", { level: 1, name: "File Scanner" })).toBeDefined();
    expect(screen.getByText("Check what type a file really is.")).toBeDefined();
  });

  it("uses sentence-case primary buttons with no all-caps action labels", () => {
    const { unmount } = render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="semak_mule" />);
    expect(screen.getByRole("button", { name: "Check" })).toBeDefined();
    unmount();

    const domain = render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" />);
    expect(screen.getByRole("button", { name: "Look up" })).toBeDefined();
    domain.unmount();

    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" />);
    expect(screen.getByRole("button", { name: "Scan" })).toBeDefined();
  });

  it("the search page shows a single search input and button, with no portal band", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);

    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.getByRole("button", { name: "Search" })).toBeDefined();
  });

  it("results are a definition list of facts under the form", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="7012984123" />);

    fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

    const holder = await screen.findByText("Mohd Ridzuan bin Hassan");
    expect(holder.tagName).toBe("DD");
    expect(holder.parentElement!.tagName).toBe("DIV");
    expect(holder.closest("dl")).not.toBeNull();
    expect(screen.getByText("Number of Police Reports:").tagName).toBe("DT");
  });

  it("the recovery trap landing page keeps the Escrow Portal status line beside Back", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
    const input = screen.getByPlaceholderText(/^search$/i);
    fireEvent.change(input, { target: { value: "recover my money" } });
    fireEvent.submit(input.closest("form")!);
    fireEvent.click(screen.getByText(/Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed/i));

    const status = screen.getByText("Escrow Portal Active • SSL 256-Bit");
    expect(screen.getByText("Back to results").closest("div")!.contains(status)).toBe(true);
  });

  it("the recovery filing form labels its fields, uses number keypads, and keeps autofill off", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
    const input = screen.getByPlaceholderText(/^search$/i);
    fireEvent.change(input, { target: { value: "recover my money" } });
    fireEvent.submit(input.closest("form")!);
    fireEvent.click(screen.getByText(/Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed/i));

    expect(screen.getByLabelText("Amount Lost (RM):").getAttribute("inputmode")).toBe("decimal");
    expect(screen.getByLabelText("Your Phone Number:").getAttribute("inputmode")).toBe("tel");
    for (const label of ["Amount Lost (RM):", "Scammer Mule Account:", "Your Phone Number:"]) {
      expect(screen.getByLabelText(label).getAttribute("autocomplete")).toBe("off");
    }
  });

  it("the recovery ad title is a heading that wraps its link button, not the other way round", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
    const input = screen.getByPlaceholderText(/^search$/i);
    fireEvent.change(input, { target: { value: "recover my money" } });
    fireEvent.submit(input.closest("form")!);

    const heading = screen.getByRole("heading", { name: /Apex Global Asset Recovery & Legal Advisory/ });
    expect(heading.querySelector("button")).not.toBeNull();
    expect(heading.tagName).toBe("H3");
  });

  it("each organic result title is a heading that wraps its link button", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
    const input = screen.getByPlaceholderText(/^search$/i);
    fireEvent.change(input, { target: { value: "weather kuala lumpur" } });
    fireEvent.submit(input.closest("form")!);

    const heading = screen.getByRole("heading", { name: /Official NSRC 997 Portal/ });
    expect(heading.querySelector("button")).not.toBeNull();
    expect(heading.tagName).toBe("H3");
  });
});

describe("Missing values: 0 is shown as 0, only null or empty shows Not in record (x03)", () => {
  it("domain age of 0 days shows 0 Days Old, not Not in record", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "domain_lookup",
      input: "brand-new.my",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { domain: "brand-new.my", age_days: 0, registrar: "NameCheap", registrant: "Privacy Protected" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" defaultQuery="brand-new.my" />);

    fireEvent.submit(screen.getByRole("button", { name: /^look up$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("0 Days Old")).toBeDefined();
    });
    expect(screen.queryByText("Not in record")).toBeNull();
  });

  it("domain age null shows Not in record, not 0 Days Old", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "domain_lookup",
      input: "unknown-age.my",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { domain: "unknown-age.my", age_days: null, registrar: "NameCheap" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" defaultQuery="unknown-age.my" />);

    fireEvent.submit(screen.getByRole("button", { name: /^look up$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("Domain record")).toBeDefined();
    });
    expect(screen.getAllByText("Not in record").length).toBe(2);
    expect(screen.queryByText(/days old/i)).toBeNull();
  });

  it("a reported account with 0 reports shows 0 Reports, not Not in record", async () => {
    vi.mocked(lookupTrainingTool).mockImplementationOnce(async () => ({
      tool: "semak_mule",
      input: "5550002222",
      scenario_id: "pos_laju_fpx",
      found: true,
      result: { account: "5550002222", status: "reported", reports: 0, bank: "Maybank" },
    }));
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="5550002222" />);

    fireEvent.submit(screen.getByRole("button", { name: /^check$/i }).closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("0 Reports")).toBeDefined();
    });
    expect(screen.queryByText("Not in record")).toBeNull();
  });
});

describe("File scanner Reset and the training search page (brw-c polish r1)", () => {
  it("an old scan that answers after Reset and a new scan does not show under the new scan", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" />);
    const input = screen.getByPlaceholderText("Enter a file name");

    // Scan 1 is left pending, then Reset, then scan 2 starts and stays pending
    let resolveOld!: (value: unknown) => void;
    let resolveNew!: (value: unknown) => void;
    vi.mocked(lookupTrainingTool)
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }) as any)
      .mockImplementationOnce(() => new Promise((resolve) => { resolveNew = resolve; }) as any);

    fireEvent.change(input, { target: { value: "notes.pdf" } });
    fireEvent.submit(input.closest("form")!);
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));

    fireEvent.change(screen.getByPlaceholderText("Enter a file name"), { target: { value: "other.zip" } });
    fireEvent.submit(screen.getByPlaceholderText("Enter a file name").closest("form")!);
    expect(screen.getByText(/scanning/i)).toBeDefined();

    await act(async () => {
      resolveOld({
        tool: "file_scan",
        input: "notes.pdf",
        scenario_id: "pos_laju_fpx",
        found: true,
        result: { filename: "notes.pdf", detection_ratio: "0/70", threat: "None" },
      });
    });

    // The old answer must not appear, and the new scan is still running
    expect(screen.queryByText("0/70")).toBeNull();
    expect(screen.queryByText("File details")).toBeNull();
    expect(screen.getByText(/scanning/i)).toBeDefined();

    await act(async () => {
      resolveNew({
        tool: "file_scan",
        input: "other.zip",
        scenario_id: "pos_laju_fpx",
        found: true,
        result: { filename: "other.zip", detection_ratio: "5/70", threat: "None" },
      });
    });
    expect(screen.getByText("5/70")).toBeDefined();
  });

  it("Reset clears a scan that is still pending, so Scan is no longer stuck on Scanning", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" defaultQuery="notes.pdf" />);
    vi.mocked(lookupTrainingTool).mockImplementationOnce(() => new Promise(() => {}) as any);

    fireEvent.submit(screen.getByPlaceholderText("Enter a file name").closest("form")!);
    expect(screen.getByText(/scanning/i)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByRole("button", { name: "Scan" })).toBeDefined();
  });

  it("Reset puts the cursor back in the file name field", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" defaultQuery="notes.pdf" />);

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Attachment File Name:"));
  });

  it("the file name field keeps the typed name exactly: no spell check, no autofill", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="file_scan" />);

    const input = screen.getByLabelText("Attachment File Name:") as HTMLInputElement;
    expect(input.getAttribute("spellcheck")).toBe("false");
    expect(input.getAttribute("autocomplete")).toBe("off");
  });

  it("the WhatsApp confirmation takes keyboard focus after the button is pressed", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
    const input = screen.getByPlaceholderText(/^search$/i);
    fireEvent.change(input, { target: { value: "recover my money" } });
    fireEvent.submit(input.closest("form")!);
    fireEvent.click(screen.getByText(/Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed/i));

    fireEvent.click(screen.getByText("Contact Insp. Wong on WhatsApp Now (Priority Desk)"));

    const confirmation = screen.getByText(/WhatsApp session connected/i).parentElement!;
    expect(document.activeElement).toBe(confirmation);
  });
});

describe("Browser home state and English-only copy (brw-f)", () => {
  it("the Semak bank select starts on a Choose a bank placeholder, not a pre-picked bank", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="semak_mule" />);
    const select = screen.getByLabelText("Select Bank:") as HTMLSelectElement;
    expect(select.value).toBe("");
    expect(select.options[select.selectedIndex].textContent).toBe("Choose a bank");
    expect((select.options[select.selectedIndex] as HTMLOptionElement).disabled).toBe(true);
  });

  it("the recovery trap stat uses English, not Malay", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
    const input = screen.getByPlaceholderText(/^search$/i);
    fireEvent.change(input, { target: { value: "recover my money" } });
    fireEvent.submit(input.closest("form")!);
    fireEvent.click(screen.getByText(/Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed/i));

    expect(screen.getByText("24 - 48 hours")).toBeDefined();
    expect(screen.queryByText(/Jam/)).toBeNull();
  });
});
