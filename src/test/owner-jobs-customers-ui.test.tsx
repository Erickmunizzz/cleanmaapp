import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustomersPage } from "@/components/admin/CustomersPage";
import { Route } from "@/routes/admin.jobs";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options, useSearch: () => ({}) }),
  Link: ({ children }: { children: ReactNode }) => <a href="/admin/jobs">{children}</a>,
}));
vi.mock("@/components/admin/AdminSession", () => ({ AdminDataBoundary: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/admin/OwnerLocale", () => ({ useOwnerLocale: () => ({ locale: "fr-FR" }) }));
vi.mock("@/components/admin/SubscriptionProvider", () => ({ useSubscription: () => ({ requireCapacity: () => true }) }));
vi.mock("@/lib/owner-context", () => ({ ownerContextOptions: { queryKey: ["owner-context"] } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
    removeChannel: () => undefined,
    from: () => { throw new Error("Unexpected attempt to use a real data path in an offline test"); },
  },
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: () => Promise.resolve() }),
  useMutation: () => ({ isPending: false, mutate: vi.fn() }),
  useQuery: ({ queryKey }: { queryKey: string[] }) => {
    const cache = {
      "owner-context": { companyId: "test-company" },
      "customer-admin": [{ id: "fixture-client", name: "Fixture Customer Name", email: "sample@example.invalid", is_archived: false }],
      "customer-locations": [{ id: "fixture-location", customer_id: "fixture-client", label: "Fixture Site Label", is_main: true }],
      jobs: [{ id: "job", title: "Fixture Job Title", status: "scheduled", scheduled_date: "2027-06-15T10:30:00Z", clients: { name: "Fixture Customer Name" }, checklist: [{ label: "Fixture checklist content", done: false }] }],
      "job-pickers": { clients: [{ id: "fixture-client", name: "Fixture Customer Name" }], staff: [{ id: "fixture-staff", name: "Fixture Cleaner Name" }] },
    };
    return { isLoading: false, isSuccess: true, data: cache[queryKey[0] as keyof typeof cache] };
  },
}));
afterEach(cleanup);

describe("French Owner UI with synthetic records", () => {
  it("localises the jobs board and form without translating record data", () => {
    const Page = Route.options.component!;
    render(<Page />);
    expect(screen.getByRole("heading", { name: "Interventions" })).toBeTruthy();
    expect(screen.getByText("Fixture Job Title")).toBeTruthy();
    expect(screen.getByText("Fixture checklist content")).toBeTruthy();
    expect(screen.getByText(/juin.*11:30/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une intervention" }));
    expect(screen.getByRole("dialog", { name: "Ajouter une intervention" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Sélectionner un client" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Fixture Cleaner Name" })).toBeTruthy();
  });
  it("localises the customers list, edit and site dialogs", () => {
    render(<CustomersPage search="" onSearch={() => undefined} />);
    expect(screen.getByRole("heading", { name: "Clients" })).toBeTruthy();
    expect(screen.getByText("Fixture Customer Name")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Modifier le client" }));
    expect(screen.getByRole("dialog", { name: "Modifier le client" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Nom" })).toHaveProperty("value","Fixture Customer Name");
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un site" }));
    expect(screen.getByRole("dialog", { name: "Ajouter un site" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Fixture Customer Name" })).toBeTruthy();
  });
});
