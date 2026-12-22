import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi } from "vitest";
import { PortalVisitAcknowledgments, usablePortalHostname } from "@/components/admin/PortalSignatureDomain";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), signInWithPassword: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn() },
  createPortalIdentityClient: () => ({ rpc: mocks.rpc, auth: { signInWithPassword: mocks.signInWithPassword } }),
}));

describe("portal service acknowledgments", () => {
  it("requires verified account and explicit consent without using main auth", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let verified=false;
    let signed=false;
    mocks.signInWithPassword.mockImplementation(async () => {
      verified=true;
      return { data: { session: true } };
    });
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name.endsWith("signature_view")) return { data: { verified, acknowledged: signed ? { close: "2026-12-21T10:00:00Z" } : {} } };
      if (name.endsWith("acknowledge_visit")) { signed=true;return { data: "acknowledged" }; }
      throw Error("Unexpected RPC");
    });
    render(<QueryClientProvider client={client}><PortalVisitAcknowledgments token="fixture-token" visits={[
      {id:"close",title:"Completed office clean",status:"completed"},
      {id:"open",title:"Future visit",status:"scheduled"},
    ]} /></QueryClientProvider>);
    const login=await screen.findByRole("button",{name:"Verify my account"});
    expect(screen.queryByRole("button",{name:"Record acknowledgment"})).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox",{name:"Email"}),{target:{value:"test@example.invalid"}});
    fireEvent.change(screen.getByLabelText("Password"),{target:{value:"synthetic-only"}});
    fireEvent.click(login);
    const submit=await screen.findByRole("button",{name:"Record acknowledgment"});
    expect(submit).toBeDisabled();
    expect(screen.queryByRole("option",{name:"Future visit"})).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox",{name:"Completed visit"}),{target:{value:"close"}});
    fireEvent.change(screen.getByRole("textbox",{name:"Your name"}),{target:{value:"Fixture Signer"}});
    const disclaimer=screen.getByRole("checkbox");
    expect(disclaimer).toBeRequired();
    fireEvent.submit(submit.closest("form")!);
    expect(mocks.rpc.mock.calls.some(call=>call[0]==="cleanma_portal_acknowledge_visit")).toBe(false);
    fireEvent.click(disclaimer);
    fireEvent.click(submit);
    expect(await screen.findByText("All available completed visits have been acknowledged.")).toBeVisible();
    expect(mocks.rpc).toHaveBeenCalledWith("cleanma_portal_acknowledge_visit",{
      p_token:"fixture-token",p_visit:"close",p_name:"Fixture Signer",p_confirmed:true,
    });
  });

  it("never suggests copying pending, expired or malformed custom links", () => {
    const domain={hostname:"portal.fixture-company.co.uk",active:true,challenge:"fixture",verify_until:"2099-01-01"};
    expect(usablePortalHostname(domain)).toBe(domain.hostname);
    expect(usablePortalHostname({...domain,active:false})).toBeNull();
    expect(usablePortalHostname({...domain,verify_until:"2020-01-01"})).toBeNull();
    expect(usablePortalHostname({...domain,hostname:"x@other.site.co.uk"})).toBeNull();
  });
});
