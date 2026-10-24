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
          message: "Tiada rekod laporan polis ditemui bagi nombor akaun ini / No adverse police reports found.",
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

  it("mirrors real site fields: category selection, bank select, account number, captcha", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);

    // Fields
    expect(screen.getAllByText(/nombor akaun bank/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/nombor telefon/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/pilih bank/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/contoh: 7012984123/i)).toBeDefined();
    expect(screen.getByText(/kod keselamatan/i)).toBeDefined();
    expect(screen.getAllByText(/semak maklumat/i).length).toBeGreaterThan(0);
  });

  it("looking up scenario mule account returns its 14 reports and holder name", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="7012984123" />);

    const searchBtn = screen.getByRole("button", { name: /semak maklumat/i });
    fireEvent.click(searchBtn);
    fireEvent.submit(searchBtn.closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/14 laporan/i)).toBeDefined();
      expect(screen.getByText(/mohd ridzuan bin hassan/i)).toBeDefined();
      expect(screen.getAllByText(/cimb bank/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/amaran: rekod polis dikesan/i)).toBeDefined();
    });
  });

  it("looking up unknown account returns realistic no record", async () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="9998887776" />);

    const searchBtn = screen.getByRole("button", { name: /semak maklumat/i });
    fireEvent.click(searchBtn);
    fireEvent.submit(searchBtn.closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/0 laporan/i)).toBeDefined();
      expect(screen.getByText(/tiada rekod dijumpai/i)).toBeDefined();
    });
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
});
