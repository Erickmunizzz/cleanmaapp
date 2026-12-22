// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { BranchWorkforce } from "@/components/admin/BranchWorkforce";

const backend = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: backend }));
afterEach(() => { cleanup(); backend.rpc.mockReset(); });

it("shows check-in and weekly-hour alerts, and requires a separate decision for one-visit cover", async () => {
  const refresh = vi.fn();
  const date = "2034-01-08T11:00:00Z";
  backend.rpc.mockImplementation(async (name: string) => {
    if (name === "cleanma_branch_workforce") return { error: null, data: {
      week_start: date,
      overdue: [{ id: "late", title: "Office clean", assigned_name: "Sample cleaner", scheduled_at: date }],
      overtime: [{ staff_id: "original", name: "Sample cleaner", worked_hours: 19, target_hours: 16, excess: 3 }],
      upcoming: [{ id: "future", title: "Evening shift", assigned_id: "original", team_name: "Team A", duration_minutes: 45, scheduled_at: date }],
    }};
    if (name === "cleanma_branch_workforce_candidates") return { error: null, data: [
      { staff_id: "cover", name: "Cover cleaner", source_name: "Sample other branch", cross_branch: true, has_cleaner_account: false },
    ] };
    if (name === "cleanma_branch_assign_cover") return { error: null, data: "future" };
    throw Error("Unexpected RPC " + name);
  });
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={cache}><BranchWorkforce branchId="destination" onAssignment={refresh} /></QueryClientProvider>);
  expect(await screen.findByText("Office clean")).toBeTruthy();
  expect(screen.getByText(/19 h confirmed.*3 h over/)).toBeTruthy();
  expect(screen.getByText(/Verify before treating a visit as missed/)).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Visit to cover"), { target: { value: "future" } });
  const cleanerSelect = await screen.findByLabelText("Suggested cleaner");
  fireEvent.change(cleanerSelect, { target: { value: "cover" } });
  expect(screen.getByText(/does not have an active Cleaner account/)).toBeTruthy();
  const confirmButton = screen.getByRole("button", { name: "Confirm replacement" }) as HTMLButtonElement;
  expect(confirmButton.disabled).toBe(true);
  expect(backend.rpc.mock.calls.some(([name]) => name === "cleanma_branch_assign_cover")).toBe(false);
  fireEvent.click(screen.getByRole("checkbox", { name: /update only this visit/i }));
  expect(confirmButton.disabled).toBe(false);
  fireEvent.click(confirmButton);
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  expect(backend.rpc).toHaveBeenCalledWith("cleanma_branch_assign_cover", {
    branch: "destination", visit: "future", expected_staff: "original", replacement: "cover",
  });
  expect(await screen.findByText(/No roster memberships were changed/)).toBeTruthy();
});

it("distinguishes unavailable workforce data from an empty alert list", async () => {
  backend.rpc.mockResolvedValue({ error: { message: "Entitlement missing" } });
  const cache = new QueryClient();
  render(<QueryClientProvider client={cache}><BranchWorkforce branchId="destination" /></QueryClientProvider>);
  expect(await screen.findByRole("alert")).toHaveProperty("textContent","Workforce records could not be verified. Refresh to try again.");
  expect(screen.queryByText(/No missing check-ins/)).toBeNull();
});
