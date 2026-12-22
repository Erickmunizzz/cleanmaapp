import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortalDeliverySettings } from "../components/admin/PortalDeliverySettings";
import { PortalDeliveryVisits } from "../components/admin/PortalDeliveryVisits";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const jobs = [
  { id: "visit-a", customer_id: "customer", title: "Reception clean", status: "scheduled", scheduled_date: "2026-12-21T09:30:00Z" },
  { id: "visit-b", customer_id: "customer", title: "Kitchen clean", status: "scheduled", scheduled_date: "2026-12-21T10:00:00Z" },
];
const evidence = [
  { visit_id: "visit-a", location: { id: "site-a", label: "Reception" }, status: "completed", proof: { check_in: "2026-12-21T09:30:00Z", check_out: "2026-12-21T10:10:00Z" }, completed_tasks: ["Mopped floors"] },
  { visit_id: "visit-b", location: { id: "site-b", label: "Kitchen" }, status: "in_progress", proof: null, completed_tasks: [] },
];
const token = "private-token";
function harness(children: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}>{children}</QueryClientProvider>) };
}

describe("standalone portal service evidence", () => {
  beforeEach(() => rpc.mockReset());

  it("filters customer sites, renders actual linked status and prints a scoped copy without exposing the token", async () => {
    rpc.mockResolvedValue({ data: evidence });
    const proofDoc = document.implementation.createHTMLDocument();
    const print = vi.fn();
    const open = vi.spyOn(window, "open").mockReturnValue({ opener: window, document: proofDoc, print, focus: vi.fn(), close: vi.fn() } as unknown as Window);
    try {
      harness(<PortalDeliveryVisits token={token} jobs={jobs} customer="Riverside" />);
      expect(await screen.findByText("Proof of service")).toBeInTheDocument();
      expect(screen.getByText("In progress")).toBeInTheDocument();
      expect(screen.getByText("Mopped floors")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Print or save as PDF" }));
      expect(open).toHaveBeenCalledWith("about:blank", "_blank", "popup");
      expect(print).toHaveBeenCalledOnce();
      expect(proofDoc.body.textContent).toContain("Recorded check-out");
      expect(proofDoc.body.textContent).not.toContain(token);
      fireEvent.change(screen.getByRole("combobox", { name: "Filter visits by site" }), { target: { value: "site-b" } });
      expect(screen.queryByText("Reception clean")).not.toBeInTheDocument();
      expect(screen.queryByText("Proof of service")).not.toBeInTheDocument();
      expect(screen.getByText("Kitchen clean")).toBeInTheDocument();
    } finally { open.mockRestore(); }
  });

  it("does not show stale evidence after a guest refresh failure", async () => {
    rpc.mockResolvedValue({ data: evidence });
    const { client } = harness(<PortalDeliveryVisits token={token} jobs={jobs} customer="Riverside" />);
    expect(await screen.findByText("Proof of service")).toBeInTheDocument();
    rpc.mockResolvedValue({ error: { message: "Unavailable" } });
    await client.invalidateQueries({ queryKey: ["portal-delivery-evidence", token] });
    await waitFor(() => expect(screen.queryByText("Proof of service")).not.toBeInTheDocument());
    expect(screen.getByText("Reception clean")).toBeInTheDocument();
  });

  it("lets the owner explicitly select a job, site and approved task", async () => {
    const settings = { selection: null, locations: [evidence[0]!.location], jobs: [{ id: "job-a", title: "Job A", scheduled_date: jobs[0]!.scheduled_date, status: "completed", tasks: ["Mopped floors", "Task kept private"] }] };
    rpc.mockImplementation(async (name: string) => ({ data: name === "cleanma_portal_delivery_options" ? settings : true }));
    harness(<PortalDeliverySettings companyId="company-a" visits={jobs} customers={[{ id: "customer", name: "Riverside" }]} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Portal visit" }), { target: { value: "visit-a" } });
    fireEvent.change(await screen.findByRole("combobox", { name: "Matching job" }), { target: { value: "job-a" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Customer site" }), { target: { value: "site-a" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Mopped floors" }));
    fireEvent.click(screen.getByRole("button", { name: "Save what the client can see" }));
    expect(await screen.findByText("Portal visibility saved.")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("cleanma_save_portal_delivery", {
      p_visit: "visit-a", p_job: "job-a", p_location: "site-a", p_task_labels: ["Mopped floors"],
    });
  });
  it("registers a site for a selected visit without publishing it until save", async () => {
    const settings = { selection: null, locations: [] as {id: string;label: string}[], jobs: [] };
    rpc.mockImplementation(async (name: string) => {
      if (name === "cleanma_add_portal_site") {
        settings.locations = [{ id: "site-new", label: "North office" }];
        return { data: "site-new" };
      }
      return { data: name === "cleanma_portal_delivery_options" ? settings : true };
    });
    harness(<PortalDeliverySettings companyId="company-a" visits={jobs} customers={[{ id: "customer", name: "Riverside" }]} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Portal visit" }), { target: { value: "visit-a" } });
    fireEvent.click(await screen.findByText("Add a site for this customer"));
    fireEvent.change(screen.getByRole("textbox", { name: "Site display name" }), { target: { value: "North office" } });
    fireEvent.click(screen.getByRole("button", { name: /^Add site$/ }));
    expect(await screen.findByText("Site added. Save below to publish it on the selected visit.")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Customer site" })).toHaveValue("site-new");
    expect(rpc).toHaveBeenCalledWith("cleanma_add_portal_site", { p_visit: "visit-a", p_label: "North office" });
    expect(rpc.mock.calls.some(([name]) => name === "cleanma_save_portal_delivery")).toBe(false);
  });
});
