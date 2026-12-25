import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MarketplaceBilling } from "@/components/admin/MarketplaceBilling";
import { findAdminNavItem } from "@/lib/admin-nav";
const mocks = vi.hoisted(()=>({owner:vi.fn(),rpc:vi.fn(),usage:vi.fn(),session:{user:{id:"owner-a"},access_token:"fixture"}}));
vi.mock("@tanstack/react-router",()=>({ Link:({ params, children }: {params:{section:string};children:React.ReactNode})=><a href={"/admin/"+params.section}>{children}</a> }));
vi.mock("@/lib/owner-context",()=>({getOwnerContext:mocks.owner}));
vi.mock("@/lib/subscriptions",()=>({loadSubscription:mocks.usage,plans:[{id:"growth",name:"Growth"}]}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc:mocks.rpc}}));
vi.mock("@/components/admin/AdminSession",()=>({useAdminSession:()=>mocks.session}));
vi.mock("@/components/admin/ProfessionalServices",()=>({ProfessionalServices:()=> <section id="professional-services">Existing services</section>}));
function mount(section: "marketplace"|"usage-billing") {
 return render(<QueryClientProvider client={new QueryClient()}><MarketplaceBilling section={section} /></QueryClientProvider>);
}
beforeEach(()=>{
  vi.stubEnv("VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED", "true");
  mocks.owner.mockResolvedValue({ownerId:"owner-a",companyId:"company-a"});
  mocks.usage.mockResolvedValue({plan:"growth",month:"2026-12-01",staffUsed:3,staffLimit:12,jobsUsed:20,jobsLimit:570});
  mocks.rpc.mockResolvedValue({data:{companyId:"company-a",additionalBranches:0,products:{branded_client_portal:{state:"paid",trialEnd:null},advanced_multibranch:{state:"eligible",trialEnd:null}}},error:null});
});
afterEach(()=>{cleanup();vi.unstubAllEnvs();vi.resetAllMocks();});
it("finds both owner navigation tabs, shows real active subscriptions, and does not offer checkout for upcoming cards",async()=>{
  expect(findAdminNavItem("marketplace")?.label).toBe("Marketplace");
  expect(findAdminNavItem("usage-billing")?.label).toBe("Usage & Billing");
  mount("marketplace");
  expect(await screen.findByText("Active subscription")).toBeTruthy();
  expect(screen.getByRole("link",{name:"Manage plan"}).getAttribute("href")).toContain("extra=branded-client-portal");
  expect(screen.getAllByText("Coming soon")).toHaveLength(3);
  expect(screen.getByText("£14.99/month")).toBeTruthy();
  expect(screen.getByText("£24.99/month")).toBeTruthy();
  expect(screen.getByText("From £59.99/month + minutes")).toBeTruthy();
  expect(screen.queryByRole("button",{name:/buy|purchase|checkout/i})).toBeNull();
  expect(mocks.usage).not.toHaveBeenCalled();
});
it("shows verified usage for the active owner and leaves credit top-ups off",async()=>{
 mount("usage-billing");
 expect(await screen.findByText("3 / 12")).toBeTruthy();
 expect(screen.getByText("20 / 570")).toBeTruthy();
 expect(screen.getByText("Credit balances, metered usage and Stripe top-ups are not available yet.")).toBeTruthy();
 expect(mocks.usage).toHaveBeenCalledWith("company-a");
});
it("does not query a denied workspace or display another company's add-on result",async()=>{
 mocks.owner.mockRejectedValueOnce(new Error("Denied"));
 const view=mount("usage-billing");
 expect(await screen.findByText("Sign in as an active workspace owner to view this page.")).toBeTruthy();
 expect(mocks.usage).not.toHaveBeenCalled();
 expect(mocks.rpc).not.toHaveBeenCalled();
 view.unmount();
 mocks.rpc.mockResolvedValue({data:{companyId:"other-company",additionalBranches:0,products:{branded_client_portal:{state:"paid",trialEnd:null},advanced_multibranch:{state:"eligible",trialEnd:null}}},error:null});
 mount("marketplace");
 expect((await screen.findAllByText("Access could not be verified"))).toHaveLength(2);
 expect(screen.queryByText("Active subscription")).toBeNull();
});
