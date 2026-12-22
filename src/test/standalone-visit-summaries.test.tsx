import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { makePrintableVisits, nextBranchWeek } from "@/lib/standalone-visit-summaries";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), portal: { customers: [] as unknown[], visits: [] as unknown[], links: [] } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock("@/components/admin/AdminSession", () => ({ useAdminSession: () => ({ user: { id: "fixture-owner" } }) }));
vi.mock("@/components/admin/ClientPortalBrandingSettings", () => ({ ClientPortalBrandingSettings: () => null }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => ({
    isPending: false,
    isError: false,
    data: queryKey[0] === "standalone-portal" ? mocks.portal :
      ["cleanma-client-actions-owner", "standalone-owner-portal-invoices", "standalone-owner-documents", "owner-portal-photo-pairs"].includes(String(queryKey[0])) ? [] : {
      companyId: "fixture-company",
      brandedClientPortal: true,
      additionalBranches: 1,
      products: { branded_client_portal: { state: "paid", trialEnd: null }, advanced_multibranch: { state: "paid", trialEnd: null } },
    },
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
import { StandaloneProducts } from "@/components/admin/StandaloneProducts";
import { OwnerBranches } from "@/components/admin/Branches";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  mocks.rpc.mockReset();
  mocks.portal = { customers: [], visits: [], links: [] };
});

const example = (customer: string, title: string) => ({
  id: customer, customer_id: customer, title, scheduled_date: "2026-03-30T22:30:00.000Z", status: "scheduled" as const,
});
const assigned = (date: string, overrides: Record<string, string | number> = {}) => ({
  team_id: "team", staff_id: "staff", scheduled_date: date, status: "scheduled", duration_minutes: 75, ...overrides,
});

it("counts only future assigned scheduled time inside seven London dates through a DST weekend", () => {
  const visits = [
    assigned("2026-03-24T10:59:59Z"),
    assigned("2026-03-29T00:55:00Z"),
    assigned("2026-03-30T22:59:59Z"),
    assigned("2026-03-30T23:00:00Z"), // 31 March in London, outside this week.
    assigned("2026-03-30T19:00:00Z", { staff_id: "" }),
    assigned("2026-03-30T19:00:00Z", { status: "completed" }),
    assigned("bad date"),
  ];
  expect(nextBranchWeek(visits, new Date("2026-03-24T11:00:00Z"))).toEqual({ count: 2, minutes: 150 });
});

it("builds a printable summary without rendering another customer's rows, HTML or tokens", () => {
  const doc = document.implementation.createHTMLDocument("");
  expect(makePrintableVisits(doc, "Selected <b>name</b>", "chosen", [
    example("chosen", "<script>throw 'unsafe';</script>"),
    example("other", "Another customer's visit"),
  ])).toBe(true);
  const content = doc.body.textContent ?? "";
  expect(content).toContain("Selected <b>name</b>");
  expect(content).toContain("<script>");
  expect(content).not.toContain("Another customer");
  expect(content).not.toContain("token=");
  expect(doc.querySelector("script,b,a,img")).toBeNull();
});

it("opens the chosen customer's print preview in the paid standalone portal with no new RPC", () => {
  vi.stubEnv("VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED", "true");
  history.replaceState({}, "", "/admin/standalone-products?extra=branded-client-portal");
  mocks.portal = {
    customers: [{ id: "chosen", name: "Birch House" }, { id: "other", name: "Different House" }],
    visits: [example("chosen", "Selected visit"), example("other", "Another visit")], links: [],
  };
  const view = { document: document.implementation.createHTMLDocument(""), opener: window, close: vi.fn() };
  const open = vi.spyOn(window, "open").mockReturnValue(view as unknown as Window);
  render(<StandaloneProducts />);
  fireEvent.change(screen.getByLabelText("Summary customer"), { target: { value: "chosen" } });
  fireEvent.click(screen.getByRole("button", { name: "Open printable summary" }));
  expect(open).toHaveBeenCalledWith("about:blank", "_blank");
  expect(view.opener).toBeNull();
  expect(view.document.body.textContent).toContain("Selected visit");
  expect(view.document.body.textContent).not.toContain("Another visit");
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("shows workload in the standalone owner branch using only its original reads", async () => {
  const date = new Date(Date.now() + 1000 * 60 * 60).toISOString();
  mocks.rpc.mockImplementation(async name => ({ error: null, data: name === "cleanma_branch_owner_overview"
    ? { capacity: 1, branches: [{ id: "branch", name: "One", enabled: true, teams: 1, upcoming: 2 }], customers: [], staff: [] }
    : { customers: [], teams: [], visits: [{
      ...assigned(date), id: "soon", title: "Office clean", customer: "Birch House", cleaner: "Office Team", team: "A",
    }], managers: [] } }));
  const view = render(<OwnerBranches standalone />);
  expect(await screen.findByRole("heading", { name: "Upcoming scheduled workload" })).toBeTruthy();
  expect(screen.getByText("1h 15m")).toBeTruthy();
  expect(mocks.rpc.mock.calls.map(call => call[0])).toEqual(["cleanma_branch_owner_overview", "cleanma_branch_schedule"]);
  view.unmount();
  render(<OwnerBranches />);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Branch schedule" })).toBeTruthy());
  expect(screen.queryByRole("heading", { name: "Upcoming scheduled workload" })).toBeNull();
});

it("filters portal history by customer and status without making a server request", () => {
  vi.stubEnv("VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED", "true");
  history.replaceState({}, "", "/admin/standalone-products?extra=branded-client-portal");
  mocks.portal = {
    customers: [{ id: "one", name: "Birch House" }, { id: "two", name: "Cedar Court" }],
    visits: [example("one", "Weekly cleaning"), { ...example("two", "Completed cleaning"), status: "completed" }], links: [],
  };
  render(<StandaloneProducts />);
  fireEvent.change(screen.getByLabelText("Filter by status"), { target: { value: "completed" } });
  expect(screen.queryByText("Weekly cleaning")).toBeNull();
  expect(screen.getByText("Completed cleaning")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Filter by customer"), { target: { value: "one" } });
  expect(screen.getByText("No visits match these filters.")).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("filters the selected branch schedule independently of its scheduled workload", async () => {
  const date = new Date(Date.now() + 1000 * 60 * 60).toISOString();
  const first = { ...assigned(date), id: "visit1", title: "Birch House clean", customer: "Birch House", cleaner: "Ava", team: "A" };
  const second = {
    ...assigned(date, { staff_id: "staff-b", team_id: "team-b", duration_minutes: 45 }),
    id: "visit2", title: "Cedar Court clean", customer: "Cedar Court", cleaner: "Sam", team: "B",
  };
  mocks.rpc.mockImplementation(async name => ({ error: null, data: name === "cleanma_branch_owner_overview"
    ? { capacity: 1, branches: [{ id: "branch", name: "One", enabled: true, teams: 2, upcoming: 2 }], customers: [], staff: [] }
    : { customers: [], teams: [{id:"team",name:"A",staff:[]},{id:"team-b",name:"B",staff:[]}], visits: [first, second], managers: [] } }));
  render(<OwnerBranches standalone />);
  expect(await screen.findByText("Birch House clean")).toBeTruthy();
  expect(screen.getByText("2h 0m")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Filter by cleaner"), { target: { value: "staff-b" } });
  expect(screen.queryByText("Birch House clean")).toBeNull();
  expect(screen.getByText("Cedar Court clean")).toBeTruthy();
  expect(screen.getByText("2h 0m")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Filter by team"), { target: { value: "team" } });
  expect(screen.getByText("No visits match these filters.")).toBeTruthy();
  expect(mocks.rpc.mock.calls.map(call=>call[0])).toEqual(["cleanma_branch_owner_overview", "cleanma_branch_schedule"]);
});
