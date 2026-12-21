import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
const fixture = vi.hoisted(() => ({
  session: {user:{id:"fixture"},access_token:"fixture-token"} as {user:{id:string},access_token:string} | null,
  state: "eligible",
  rpc: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock("@/components/admin/AdminSession",()=>({useAdminSession:()=>fixture.session}));
vi.mock("@/components/admin/Branches",()=>({OwnerBranches:()=>null}));
vi.mock("@/components/admin/ClientPortalBrandingSettings",()=>({ClientPortalBrandingSettings:()=>null}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc:fixture.rpc}}));
vi.mock("@tanstack/react-query",()=>({
 useQuery:()=>({isPending:false,isError:false,refetch:fixture.refetch,data:{companyId:"company",brandedClientPortal:false,additionalBranches:0,
  products:{branded_client_portal:{state:fixture.state,trialEnd:null},advanced_multibranch:{state:fixture.state,trialEnd:null}}}}),
 useQueryClient:()=>({invalidateQueries:vi.fn()}),
}));
import {StandaloneProducts} from "@/components/admin/StandaloneProducts";
afterEach(()=>{cleanup();vi.unstubAllEnvs();vi.unstubAllGlobals();fixture.session={user:{id:"fixture"},access_token:"fixture-token"};fixture.state="eligible";fixture.rpc.mockClear();fixture.refetch.mockClear();});
it("shows Portal price and a no-card trial action, with no paid action or eager call",()=>{
 vi.stubEnv("VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED","true");
 history.replaceState({},"","/admin/standalone-products?extra=branded-client-portal");
 render(<StandaloneProducts />);
 expect(screen.getByRole("heading",{name:"Branded Client Portal"})).toBeTruthy();
 expect(screen.getByText("£29")).toBeTruthy();
 expect(screen.getByRole("button",{name:"Start free trial"})).toBeTruthy();
 expect(screen.queryByRole("button",{name:"Choose plan"})).toBeNull();
 expect(fixture.rpc).not.toHaveBeenCalled();
});
it("shows only a paid action for an expired Multi-branch plan and preserves the unit price",()=>{
 vi.stubEnv("VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED","true");
 fixture.state="expired";
 history.replaceState({},"","/admin/standalone-products?extra=advanced-multi-branch");
 render(<StandaloneProducts />);
 expect(screen.getByRole("heading",{name:"Advanced Multi-branch"})).toBeTruthy();
 expect(screen.getAllByText("£39")).toHaveLength(2);
 fireEvent.change(screen.getByLabelText(/Additional branches/), { target: { value: "2" } });
 expect(screen.getByText("£78")).toBeTruthy();
 expect(screen.getByText("per additional branch / month")).toBeTruthy();
 expect(screen.queryByRole("button",{name:"Start free trial"})).toBeNull();
 expect(screen.getByRole("button",{name:"Choose plan"})).toBeTruthy();
 expect(fixture.rpc).not.toHaveBeenCalled();
});
it("keeps the selected plan in the signed-out signup and sign-in links",()=>{
 vi.stubEnv("VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED","true");
 fixture.session=null;
 history.replaceState({},"","/admin/standalone-products?extra=advanced-multi-branch");
 render(<StandaloneProducts />);
 expect(screen.getByRole("link",{name:"Create owner account"}).getAttribute("href")).toContain("mode=signup&extra=advanced-multi-branch");
 expect(screen.getByRole("link",{name:"Sign in as owner"}).getAttribute("href")).toContain("advanced-multi-branch");
});

it.each([
 ["branded-client-portal", "branded_client_portal"],
 ["advanced-multi-branch", "advanced_multibranch"],
])("starts %s via the same-origin trial endpoint, not a browser RPC, then refreshes even if welcome mail is pending",async (slug, sku)=>{
 vi.stubEnv("VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED","true");
 const launch = vi.fn().mockResolvedValue(new Response(JSON.stringify({endsAt:"2026-12-31T13:00:00Z",welcomeEmail:"pending"})));
 vi.stubGlobal("fetch", launch);
 history.replaceState({}, "", "/admin/standalone-products?extra="+slug);
 render(<StandaloneProducts />);
 fireEvent.click(screen.getByRole("button",{name:"Start free trial"}));
 await waitFor(()=>expect(fixture.refetch).toHaveBeenCalledTimes(1));
 expect(launch).toHaveBeenCalledWith("/api/standalone-billing",{
   method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer fixture-token"},
   body:JSON.stringify({action:"start_trial",sku}),
 });
 expect(fixture.rpc).not.toHaveBeenCalled();
});
