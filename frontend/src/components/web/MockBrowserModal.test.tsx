import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MockBrowserView } from "./MockBrowserModal";
import { WhatsAppCallModal } from "./WhatsAppCallModal";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    lookupTrainingTool: vi.fn(async ({ input, scenario_id }) => {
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
  it("renders the Training copy label and bookmarks in MockBrowserView", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    // Training copy label must be present
    expect(screen.getAllByText(/training copy/i).length).toBeGreaterThan(0);

    // Bookmarks must be present
    expect(screen.getAllByText(/semak mule/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/domain whois/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/file scanner/i).length).toBeGreaterThan(0);
  });

  it("uses training hosts and (training) bookmark names with no VirusTotal or Google text", () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    expect(screen.getByText("File Scanner (training)")).toBeDefined();
    expect(screen.getByText("Search (training)")).toBeDefined();
    expect(container.textContent).not.toMatch(/virustotal/i);
    expect(container.textContent).not.toMatch(/google/i);
    expect(container.textContent).not.toMatch(/\.gov\.my/i);
    expect(container.textContent).toContain("semakmule.training-browser.my");
  });

  it("mirrors real site fields: category selection, bank select, account number, captcha", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    // Fields
    expect(screen.getAllByText(/bank account number/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/phone number/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/select bank/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/example: 7012984123/i)).toBeDefined();
    expect(screen.getByText(/security code/i)).toBeDefined();
    expect(screen.getAllByText(/^check$/i).length).toBeGreaterThan(0);
  });

  it("leaves the captcha answer empty on open, after refresh and after Set Semula, while the code stays shown", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    const getInput = () =>
      screen.getByText(/enter the code above/i).parentElement!.querySelector("input") as HTMLInputElement;
    const getCode = () =>
      screen.getByText(/security code/i).parentElement!.querySelector("div.font-mono") as HTMLElement;

    expect(getInput().value).toBe("");
    expect(getCode().textContent).toMatch(/^\d{4}$/);

    fireEvent.click(screen.getByTitle("Refresh code"));
    expect(getInput().value).toBe("");
    expect(getCode().textContent).toMatch(/^\d{4}$/);

    fireEvent.change(getInput(), { target: { value: "1234" } });
    fireEvent.click(screen.getAllByRole("button", { name: /reset/i })[0]);
    expect(getInput().value).toBe("");
    expect(getCode().textContent).toMatch(/^\d{4}$/);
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
      expect(screen.getByText(/warning: police record found/i)).toBeDefined();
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
      const input = screen.getByPlaceholderText(/search for information/i);
      fireEvent.change(input, { target: { value: term } });
      fireEvent.submit(input.closest("form")!);
    };

    it("opens with an empty search box, placeholder, and no recovery ad", () => {
      render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);

      expect((screen.getByPlaceholderText(/search for information/i) as HTMLInputElement).value).toBe("");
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
      expect(screen.getByText(/Semak Mule CCID PDRM/i)).toBeDefined();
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
      expect(screen.getByText(/Semak Mule CCID PDRM/i)).toBeDefined();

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
      const backBtn = screen.getByText(/Back to Search Results/i);
      fireEvent.click(backBtn);

      // Back to search results
      expect(screen.getByText(/Official NSRC 997 Portal/i)).toBeDefined();
      expect(screen.getByText(/About 148,000 results/i)).toBeDefined();
    });
  });
});
