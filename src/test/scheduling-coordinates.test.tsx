import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import {expect, test, vi} from "vitest";
import {SchedulingCalendar} from "@/components/admin/SchedulingCalendar";
import {newJobChecklist} from "@/lib/job-form";

const {insert, update, eq, scheduled} = vi.hoisted(() => ({
  insert: vi.fn(), update: vi.fn(), eq: vi.fn(), scheduled: new Date().toISOString(),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({data: {companyId: "company"}}),
  useQueryClient: () => ({invalidateQueries: vi.fn()}),
  useSuspenseQuery: () => ({
    data: {
      clients: [],
      staff: [],
      jobs: [{
        id: "existing", title: "Existing visit", scheduled_date: scheduled,
        client_id: null, staff_id: null, duration_minutes: 60, priority: "medium", notes: null,
        site_latitude: 51.51, site_longitude: -0.12,
      }],
    },
  }),
}));
vi.mock("@/components/admin/SubscriptionProvider", () => ({
  useSubscription: () => ({requireCapacity: async () => true, handleError: vi.fn()}),
}));
vi.mock("@/lib/admin-records.query", () => ({adminRecordsOptions: {}}));
vi.mock("@/lib/owner-context", () => ({ownerContextOptions: {}}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: () => {const ch = {on: () => ch, subscribe: () => ch}; return ch;},
    removeChannel: vi.fn(),
    from: () => ({insert, update}),
  },
}));

test("calendar starts new shifts with the same checklist and can set and edit check-in coordinates", async () => {
  const single = async () => ({data: {id: "shift"}, error: null});
  insert.mockReturnValue({select: () => ({single})});
  const updateResult = {eq, select: () => ({single})};
  eq.mockReturnValue(updateResult);
  update.mockReturnValue(updateResult);

  render(<SchedulingCalendar />);
  fireEvent.click(screen.getByRole("button", {name: "New shift"}));
  fireEvent.change(await screen.findByLabelText("Shift title"), {target: {value: "New visit"}});
  const latitude = screen.getByLabelText("Site latitude");
  const longitude = screen.getByLabelText("Site longitude");
  fireEvent.change(latitude, {target: {value: "51.502"}});
  fireEvent.click(screen.getByRole("button", {name: "Save shift"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("Enter both site coordinates.");
  expect(insert).not.toHaveBeenCalled();
  fireEvent.change(longitude, {target: {value: "0"}});
  fireEvent.click(screen.getByRole("button", {name: "Save shift"}));
  await waitFor(() => expect(insert).toHaveBeenCalledWith(expect.objectContaining({
    company_id: "company", title: "New visit", status: "scheduled",
    site_latitude: 51.502, site_longitude: 0, checklist: newJobChecklist(),
  })));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  fireEvent.click(screen.getByRole("button", {name: /Existing visit/}));
  expect(await screen.findByLabelText("Site latitude")).toHaveValue(51.51);
  expect(screen.getByLabelText("Site longitude")).toHaveValue(-0.12);
  fireEvent.change(screen.getByLabelText("Site longitude"), {target: {value: "-0.13"}});
  fireEvent.click(screen.getByRole("button", {name: "Save shift"}));
  await waitFor(() => expect(update).toHaveBeenCalledWith(expect.objectContaining({
    title: "Existing visit", scheduled_date: scheduled, site_latitude: 51.51, site_longitude: -0.13,
  })));
  expect(update.mock.calls[0]?.[0]).not.toHaveProperty("checklist");
  expect(eq.mock.calls).toEqual([["company_id", "company"], ["id", "existing"]]);
});
