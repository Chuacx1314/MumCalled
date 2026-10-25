// Ticket 10 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MockBrowserView, MockBrowserModal } from "./MockBrowserModal";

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

const REAL: Record<string, RegExp> = {
  "Semak Mule": /^https:\/\/semakmule\.rmp\.gov\.my\/?/,
  "Domain WHOIS": /^https:\/\/who\.is\/?/,
  "File Scanner": /^https:\/\/www\.virustotal\.com\/?/,
};

const submitFirstForm = (c: HTMLElement) => fireEvent.submit(c.querySelector("form")!);

describe("Ticket 10: realistic mock tools", () => {
  it.each(Object.entries(REAL))("%s links to the real tool in a new tab", (tab, href) => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);
    fireEvent.click(screen.getByRole("tab", { name: tab }));
    const link = screen.getByRole("link", { name: /open the real tool/i });
    expect(link.getAttribute("href")).toMatch(href);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel") || "").toMatch(/noopener/);
  });

  it("the search page has no real-tool link", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="search" />);
    expect(screen.queryByRole("link", { name: /open the real tool/i })).toBeNull();
  });

  it("browser chrome has back, forward and reload", () => {
    render(<MockBrowserView scenarioId="pos_laju_fpx" />);
    expect(screen.getByLabelText(/^back$/i)).toBeTruthy();
    expect(screen.getByLabelText(/^forward$/i)).toBeTruthy();
    expect(screen.getByLabelText(/^reload$/i)).toBeTruthy();
  });

  it("Semak result exposes a spotlight anchor on the report count", async () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" defaultQuery="7012984123" />);
    submitFirstForm(container);
    await waitFor(() => expect(container.querySelector('[data-spot="semak-reports"]')).not.toBeNull());
    expect(container.querySelector('[data-spot="semak-reports"]')!.textContent).toContain("14");
  });

  it("WHOIS result exposes age and registrar anchors", async () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="domain_lookup" defaultQuery="poslaju-tracking-my.com" />);
    submitFirstForm(container);
    await waitFor(() => expect(container.querySelector('[data-spot="whois-age"]')).not.toBeNull());
    expect(container.querySelector('[data-spot="whois-registrar"]')!.textContent).toContain("NameCheap");
  });

  it("File scan result exposes detection-ratio and real-type anchors", async () => {
    const { container } = render(<MockBrowserView scenarioId="pdrm_saman_vbs_zip" initialTool="file_scan" defaultQuery="Saman_PDRM_WXX8839.zip" />);
    submitFirstForm(container);
    await waitFor(() => expect(container.querySelector('[data-spot="scan-detections"]')).not.toBeNull());
    expect(container.querySelector('[data-spot="scan-detections"]')!.textContent).toContain("63");
    expect(container.querySelector('[data-spot="scan-real-type"]')!.textContent).toMatch(/vbs/i);
  });
});
