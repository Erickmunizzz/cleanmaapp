import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { OwnerLocalePicker, OwnerLocaleProvider } from "@/components/admin/OwnerLocale";
import { OwnerMessages } from "@/components/admin/OwnerMessages";
import { translateOwnerChat } from "@/lib/owner-chat-copy";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  range: vi.fn(),
}));
vi.mock("@/lib/owner-context", () => ({
  ownerContextOptions: {queryKey: ["owner-context"], queryFn: async () => ({ ownerId: "owner-1", companyId: "company-1" })},
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const builder = { select: () => builder, eq: () => builder, not: () => builder, or: () => builder, order: () => builder, range: () => mocks.range(table), insert: mocks.insert };
      return builder;
    },
    channel: () => {
      const channel = { on: () => channel, subscribe: () => channel };
      return channel;
    },
    removeChannel: () => undefined,
  },
}));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cleanma-market", "DE");
  mocks.range.mockReset();
  mocks.insert.mockReset();
});
afterEach(cleanup);

function mount() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<OwnerLocaleProvider><OwnerLocalePicker />
    <QueryClientProvider client={queryClient}><OwnerMessages /></QueryClientProvider>
  </OwnerLocaleProvider>);
}

describe("Owner chat localization", () => {
  it("localizes chat controls and keeps names, timestamps, drafts and message bodies intact", async () => {
    const message = { id: "m1", sender_id: "profile-1", recipient_id: "owner-1", created_at: "2026-01-01T18:00:00Z", body: "Send {name} – this is a company’s original message." };
    mocks.range.mockImplementation(async (table: string) => ({data: table === "staff" ? [{id:"person-1",name:"Casey {name}",email:"",profile_id:"profile-1"}] : [message], error:null}));
    mount();
    const chat = await screen.findByRole("region", {name:"Nachrichten der Mitarbeitenden"});
    expect(await within(chat).findByText(message.body)).toBeVisible();
    expect(within(chat).getByRole("option", {name:"Casey {name}"})).toBeVisible();
    const input = within(chat).getByRole("textbox", {name:"Nachricht"});
    fireEvent.change(input, {target:{value:"My unsent draft"}});
    fireEvent.change(screen.getByLabelText("Sprache und Region"), {target:{value:"FR"}});
    const french = await screen.findByRole("region", {name:"Messages du personnel"});
    expect(within(french).getByRole("textbox", {name:"Message"})).toHaveValue("My unsent draft");
    expect(within(french).getByText(message.body)).toBeVisible();
    expect(french.querySelector("time")?.dateTime).toBe(message.created_at);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("keeps the composer disabled in the translated empty state", async () => {
    mocks.range.mockResolvedValue({data: [], error:null});
    mount();
    const chat = await screen.findByRole("region", {name:"Nachrichten der Mitarbeitenden"});
    expect(await within(chat).findByText("Keine verknüpften Konten für Reinigungskräfte")).toBeVisible();
    expect(within(chat).getByRole("button", {name:"Senden"})).toBeDisabled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("does not rewrite provider details inserted into a localized error label", () => {
    expect(translateOwnerChat("fr-FR", "Couldn't load messages: {detail}", {detail:"arbitrary {name} detail"})).toBe("Impossible de charger les messages : arbitrary {name} detail");
  });
});
