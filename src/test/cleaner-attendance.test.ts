import {describe, expect, it, vi} from "vitest";
import {fireEvent, waitFor, within} from "@testing-library/react";

const { attendance, nfc } = vi.hoisted(() => ({
  attendance: vi.fn(async () => true), nfc: vi.fn(async () => true),
}));
vi.mock("../../cleaner/src/supabase.js", () => ({
  db: {},
  dayKey: (value: string) => value.slice(0, 10),
}));
vi.mock("../../cleaner/src/use-cleaner.js", () => ({
  useCleaner(React: typeof import("react")) {
    const [taskDone, setTaskDone] = React.useState(false);
    const base = { site: "Assigned site", logo: "A", address: "Site address", time: "08:00",
      duration: "1h", pay: null, distance: "Distance unavailable", tasks: [] };
    return {
      workspace: { profile: { id: "employee", company_id: "company" }, staff: {}, managers: [] },
      session: { user: { id: "employee" } }, name: "Employee",
      jobs: [
        { ...base, id: "carry", site: "Visit started yesterday", scheduled_date: "2026-11-11T18:00:00Z",
          check_in_at: "2026-11-11T18:00:00Z", check_out_at: null, status: "IN_PROGRESS",
          tasks: [{ id: "0", label: "Clean glass", done: taskDone }] },
        { ...base, id: "finished", site: "Completed today", scheduled_date: "2026-11-12T07:00:00Z",
          check_in_at: "2026-11-12T07:00:00Z", check_out_at: "2026-11-12T08:00:00Z", status: "COMPLETED" },
        { ...base, id: "cancelled", site: "Cancelled today", scheduled_date: "2026-11-12T09:00:00Z",
          check_in_at: null, check_out_at: null, status: "CANCELLED" },
        { ...base, id: "planned", site: "New appointment", scheduled_date: "2026-11-12T10:00:00Z",
          check_in_at: null, check_out_at: null, status: "UPCOMING" },
      ],
      messages: [], notifications: [], photos: [], absences: [], pending: 0,
      today: "2026-11-12", hoursToday: "1.0", hoursWeek: "1.0", hoursMonth: "1.0", visitsWeek: 1,
      greeting: "Good morning", loading: false, error: "", notice: "", busy: false,
      attendance, nfc, cancelNfc: vi.fn(), toggle: () => setTaskDone(true),
    };
  },
}));

describe("Cleaner attendance state", () => {
  it("keeps a prior-day active visit actionable, checks off tasks, and closes after NFC checkout", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    // @ts-expect-error Standalone cleaner has its own JS React runtime.
    await import("../../cleaner/src/app.js");
    const root = within(document.getElementById("root")!);
    const visit = async (name: RegExp) => { fireEvent.click(await root.findByRole("button", { name })); };
    await visit(/Visit started yesterday/);
    const gps = root.getByRole("button", { name: /CHECK-OUT & Finish/ });
    const tag = root.getByRole("button", { name: /NFC check-out/ });
    expect(gps).toBeDisabled();
    expect(tag).toBeDisabled();
    fireEvent.click(root.getByRole("button", { name: "Clean glass" }));
    await waitFor(() => expect(tag).toBeEnabled());
    expect(root.getByRole("button", { name: "Clean glass" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(tag);
    await waitFor(() => expect(root.getByText(/Good morning/)).toBeTruthy());
    expect(nfc).toHaveBeenCalledWith("carry", "completed");
    expect(attendance).not.toHaveBeenCalled();

    for (const [name, expected] of [[/Completed today/, "COMPLETED"], [/Cancelled today/, "CANCELLED"]] as const) {
      await visit(name);
      expect(root.getByText("Attendance and checklist changes are not available for this visit.")).toBeTruthy();
      expect(root.queryByRole("button", { name: /check-(in|out)/i })).toBeNull();
      const status = root.getByText(expected, {exact: true});
      expect(status).toBeTruthy();
      fireEvent.click(root.getByRole("button", {name: "Back to visits"}));
      await waitFor(() => expect(root.getByText(/Good morning/)).toBeTruthy());
    }

    await visit(/New appointment/);
    fireEvent.click(root.getByRole("button", { name: /CHECK-IN — I'm here/ }));
    const dialog = await root.findByRole("dialog", { name: "Check-in" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm check-in" }));
    await waitFor(() => expect(root.queryByRole("dialog", { name: "Check-in" })).toBeNull());
    expect(attendance).toHaveBeenCalledWith("planned", "in_progress");
  });
});
