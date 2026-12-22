import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExternalClientPortal } from "@/components/admin/PortalAndHistory";
import { StandaloneClientInbox, prepareClientIssuePhoto } from "@/components/admin/StandaloneClientInteractions";

const mock = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mock, createPortalIdentityClient: () => mock }));
const token = "40000000-0000-4000-8000-000000000001";
const times = { upcoming: new Date(Date.now() + 86_400_000).toISOString(), previous: "2026-01-04T09:00:00Z" };
const portal = { customer: "Fixture customer", jobs: [
  { id: "upcoming", title: "Upcoming office clean", scheduled_date: times.upcoming, status: "scheduled" },
  { id: "past", title: "Completed office clean", scheduled_date: times.previous, status: "completed" },
] };
function mount(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}
function expectRpc(name: string, fields: Record<string, unknown>) {
  expect(mock.rpc).toHaveBeenCalledWith(`cleanma_standalone_portal_${name}`, expect.objectContaining(fields));
}

beforeEach(() => { mock.rpc.mockReset(); });
describe("standalone guest portal and owner inbox", () => {
  function wire(status = true, submit = () => ({ data: "submitted" })) {
    mock.rpc.mockImplementation(async (name: string) => {
      if (name === "read_client_portal") return { data: portal };
      if (name.endsWith("_status")) return { data: status };
      if (name.endsWith("_signature_view")) return { data: { verified: false } };
      if (name.endsWith("_submit_interaction")) return submit();
      throw Error("Unexpected RPC " + name);
    });
  }
  it("keeps legacy links read-only", async () => {
    wire(false);
    mount(<ExternalClientPortal token={token} />);
    expect(await screen.findByText("Fixture customer")).toBeVisible();
    await waitFor(() => expectRpc("interaction_status", { access_token: token }));
    expect(screen.queryByRole("heading", { name: "How can we help?" })).not.toBeInTheDocument();
  });
  it("requires details for an additional service and submits them for the link's customer", async () => {
    wire();
    mount(<ExternalClientPortal token={token} />);
    fireEvent.click(await screen.findByRole("button", { name: "Request extra cleaning" }));
    expect(screen.getByRole("textbox", { name: "Details" })).toBeRequired();
    fireEvent.submit(screen.getByRole("button", { name: "Send to cleaning team" }).closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("Check the visit and details");
    fireEvent.change(screen.getByRole("textbox", { name: "Details" }), { target: { value: "Please clean the second floor" } });
    fireEvent.click(screen.getByRole("button", { name: "Send to cleaning team" }));
    expect(await screen.findByText("Sent to your cleaning team. No booking was changed.")).toBeVisible();
    expectRpc("submit_interaction", { access_token: token, kind: "service", detail: "Please clean the second floor", visit: null });
  });
  it("offers only completed visits for star feedback and keeps the request key on retry", async () => {
    let replies = 0;
    wire(true, () => ++replies === 1 ? { error: "lost response" } as never : { data: "submitted" });
    mount(<ExternalClientPortal token={token} />);
    fireEvent.click(await screen.findByRole("button", { name: "Rate a visit" }));
    expect(screen.queryByRole("option", { name: /Upcoming office clean/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Visit" }), { target: { value: "past" } });
    fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("safely retry");
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    expect(await screen.findByText("Thanks. Your feedback was sent.")).toBeVisible();
    expectRpc("submit_interaction", { access_token: token, kind: "feedback", stars: 4, visit: "past" });
    const requests = mock.rpc.mock.calls.filter(call => call[0].endsWith("_submit_interaction"));
    expect(requests[0]?.[1].request_key).toBe(requests[1]?.[1].request_key);
  });
  it("offers future visits for schedule changes without changing the current booking", async () => {
    wire();
    mount(<ExternalClientPortal token={token} />);
    fireEvent.click(await screen.findByRole("button", { name: "Request a cancellation" }));
    expect(screen.queryByRole("option", { name: /Completed office clean/ })).not.toBeInTheDocument();
    expect(screen.getByText(/current visit stays booked/)).toBeVisible();
    fireEvent.change(screen.getByRole("combobox", { name: "Visit" }), { target: { value: "upcoming" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Details" }), { target: { value: "Office closed that day" } });
    fireEvent.click(screen.getByRole("button", { name: "Send to cleaning team" }));
    await screen.findByText("Sent to your cleaning team. No booking was changed.");
    expectRpc("submit_interaction", { access_token: token, kind: "cancel", visit: "upcoming" });
  });
  it("rejects a non-photo attachment before sending any data", async () => {
    await expect(prepareClientIssuePhoto(new File(["dummy"], "unsafe.svg", { type: "image/svg+xml" }))).rejects.toThrow("JPG, PNG or WebP");
  });
  it("loads a private issue image only on request and reviews the inbox item", async () => {
    let reviewed = false;
    mock.rpc.mockImplementation(async (name: string) => {
      if (name.endsWith("_interaction_inbox")) return { data: [{
        id: "id1", action: "issue", message: "Please check the door", rating: null, has_photo: true,
        customer_name: "Fixture", visit_title: null, created_at: times.previous, reviewed_at: reviewed ? times.previous : null,
      }] };
      if (name.endsWith("_interaction_photo")) return { data: "/9j/4AD/2Q==" };
      if (name.endsWith("_review_interaction")) { reviewed = true; return { data: true }; }
      throw Error("Unexpected RPC " + name);
    });
    mount(<StandaloneClientInbox companyId="fixture" />);
    expect(await screen.findByText("Please check the door")).toBeVisible();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View private photo" }));
    expect(await screen.findByRole("img", { name: "Photo attached to the issue" })).toHaveAttribute("src", "data:image/jpeg;base64,/9j/4AD/2Q==");
    fireEvent.click(screen.getByRole("button", { name: "Mark reviewed" }));
    expect(await screen.findByText("Reviewed")).toBeVisible();
  });
});
