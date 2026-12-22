import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BranchGovernance } from "../components/admin/BranchGovernance";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({supabase:{ rpc }}));
const rights = {create_visits:true,edit_visits:true,submit_requests:false};
const record = {id:"r1",kind:"expense",summary:"Replacement supplies",details:"Soap dispenser is broken.",amount_pence:1975,leave_start:null,leave_end:null,status:"pending",decision_note:null,decided_at:null,created_at:"2026-12-21T10:00:00Z",requester:"Manager A"};
function app(viewer:string) {
  render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><BranchGovernance branch="branch-a" viewer={viewer} /></QueryClientProvider>);
}
describe("branch governance",() => {
  beforeEach(()=>rpc.mockReset());
  it("owner assigns individual manager rights and records an approval decision without payment promise",async()=>{
    rpc.mockImplementation(async (name:string) => ({data:name==="cleanma_branch_governance"
      ? {owner:true,permissions:rights,managers:[{id:"Manager A",permissions:rights}],requests:[record],activity:[]}
      : true}));
    app("owner");
    fireEvent.click(await screen.findByRole("checkbox",{name:"Create scheduled visits"}));
    fireEvent.click(screen.getByRole("checkbox",{name:"Submit approval requests"}));
    fireEvent.click(screen.getByRole("button",{name:"Save manager permissions"}));
    expect(await screen.findByText("Manager permissions updated.")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("cleanma_set_manager_permissions",{p_branch:"branch-a",p_manager:"Manager A",p_create:false,p_edit:true,p_submit:true});
    const dialog = vi.spyOn(window,"confirm").mockReturnValue(true);
    try {
      const centre = within(screen.getByRole("region",{name:"Approval Centre"}));
      expect(centre.getByText(/does not pay an expense/)).toBeInTheDocument();
      fireEvent.change(centre.getByRole("combobox",{name:"Outcome"}),{target:{value:"approved"}});
      fireEvent.change(centre.getByRole("textbox",{name:"Decision note"}),{target:{value:"Okay to purchase."}});
      fireEvent.click(centre.getByRole("button",{name:"Save decision"}));
      expect(rpc).toHaveBeenCalledWith("cleanma_decide_branch_approval",{p_branch:"branch-a",p_id:"r1",p_decision:"approved",p_reason:"Okay to purchase."});
    } finally { dialog.mockRestore(); }
  });
  it("enabled manager submits exact GBP pence and never sees the owner controls",async()=>{
    rpc.mockImplementation(async (name:string)=>({data:name==="cleanma_branch_governance"
      ? {owner:false,permissions:{...rights,submit_requests:true},managers:[],requests:[],activity:[]}
      : "request-id"}));
    app("manager");
    expect(await screen.findByRole("region",{name:"Approval Centre"})).toBeInTheDocument();
    expect(screen.queryByRole("region",{name:"Manager permissions"})).not.toBeInTheDocument();
    expect(screen.queryByRole("region",{name:"Manager activity"})).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox",{name:"Short title"}),{target:{value:"Replace brush"}});
    fireEvent.change(screen.getByRole("textbox",{name:"Amount (GBP)"}),{target:{value:"19.75"}});
    fireEvent.change(screen.getByRole("textbox",{name:"Details for the owner"}),{target:{value:"Replacement brush for common areas."}});
    fireEvent.click(screen.getByRole("button",{name:"Request approval"}));
    expect(await screen.findByText("Request sent for owner approval.")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("cleanma_submit_branch_approval",expect.objectContaining({p_kind:"expense",p_amount:1975,p_leave_start:null,p_leave_end:null}));
  });
  it("manager without the new right can see history but has no submit controls",async()=>{
    rpc.mockResolvedValue({data:{owner:false,permissions:rights,managers:[],requests:[{...record,requester:null}],activity:[]}});
    app("limited");
    expect(await screen.findByText("Replacement supplies")).toBeInTheDocument();
    expect(screen.queryByRole("button",{name:"Request approval"})).not.toBeInTheDocument();
    expect(screen.queryByRole("button",{name:"Save decision"})).not.toBeInTheDocument();
  });
});
