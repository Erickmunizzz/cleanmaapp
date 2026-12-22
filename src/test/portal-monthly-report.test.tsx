import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { londonReportMonth, PortalMonthlyReport } from "@/components/admin/PortalMonthlyReport";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); rpc.mockReset(); });

it("uses the London calendar on the month boundary", () => {
  expect(londonReportMonth(new Date("2026-06-30T23:30:00Z"))).toBe("2026-07");
  expect(londonReportMonth(new Date("2026-06-30T23:30:00Z"), -1)).toBe("2026-06");
  expect(londonReportMonth(new Date("2026-12-31T23:30:00Z"))).toBe("2026-12");
});

it("opens a private print view containing only customer-scoped report records", async () => {
  const reportWindow = { opener: window, document: document.implementation.createHTMLDocument(""), close: vi.fn() };
  vi.spyOn(window, "open").mockReturnValue(reportWindow as unknown as Window);
  rpc.mockResolvedValue({ data: { customer: "Blue customer", month: "2026-11", over_limit: false,
    visits: [{ title: "<script>not code</script>", scheduled_date: "2026-11-14T08:15:00Z", status: "completed" }] } });
  render(<PortalMonthlyReport token="test-link" branding={{primary_color:"#1356bc",accent_color:"#0ba9e4"}} />);
  fireEvent.change(screen.getByLabelText("Report month"), {target:{value:"2026-11"}});
  fireEvent.click(screen.getByRole("button", {name:"Open report"}));
  await waitFor(() => expect(reportWindow.document.title).toBe("Monthly visit report"));
  expect(rpc).toHaveBeenCalledWith("cleanma_standalone_portal_monthly_report", {access_token:"test-link",report_month:"2026-11-01"});
  expect(reportWindow.opener).toBeNull();
  expect(reportWindow.document.body.textContent).toContain("Blue customer");
  expect(reportWindow.document.body.textContent).toContain("November 2026");
  expect(reportWindow.document.body.textContent).toContain("<script>not code</script>");
  expect(reportWindow.document.body.textContent).not.toContain("test-link");
  expect(reportWindow.document.querySelector("script")).toBeNull();
});

it("closes the print view if the bearer link is no longer allowed", async () => {
  const reportWindow = { opener: window, document: document.implementation.createHTMLDocument(""), close: vi.fn() };
  vi.spyOn(window, "open").mockReturnValue(reportWindow as unknown as Window);
  rpc.mockResolvedValue({ data: null });
  render(<PortalMonthlyReport token="revoked-link" branding={null} />);
  fireEvent.click(screen.getByRole("button", {name:"Open report"}));
  await screen.findByText("This link can no longer open reports.");
  expect(reportWindow.close).toHaveBeenCalledOnce();
});
