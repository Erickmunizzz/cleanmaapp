import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BranchOperations } from "@/components/admin/BranchOperations";

const mocks=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc:mocks.rpc}}));
beforeEach(()=>{
  mocks.rpc.mockImplementation(async (name:string)=>({error:null,data:name==="cleanma_branch_operations"
    ? {stock:[{sku:"SOAP",label:"Hand soap",quantity:12}],movements:[],inspections:[],territories:["SW1A"]}:null}));
});
afterEach(()=>{cleanup();mocks.rpc.mockReset();vi.restoreAllMocks();});

function mount(){
  const query=new QueryClient({defaultOptions:{queries:{retry:false}}});
  return render(<QueryClientProvider client={query}>
    <BranchOperations branch="branch-a" branches={[{id:"branch-a",name:"Manchester"},{id:"branch-b",name:"Leeds"}]} customers={[{id:"customer-a",name:"Birch House"}]} />
  </QueryClientProvider>);
}

it("submits a scoped stock transfer and reloads the stock overview",async()=>{
  mount();
  await screen.findByText("Hand soap · SOAP");
  fireEvent.change(screen.getByLabelText("Stock item"),{target:{value:"SOAP"}});
  fireEvent.change(screen.getByLabelText("Destination branch"),{target:{value:"branch-b"}});
  fireEvent.change(screen.getByLabelText("Units to transfer"),{target:{value:"3"}});
  fireEvent.click(screen.getByRole("button",{name:"Transfer stock"}));
  await screen.findByText("Stock transferred.");
  expect(mocks.rpc).toHaveBeenCalledWith("cleanma_move_branch_stock",{
    branch:"branch-a",destination:"branch-b",item_sku:"SOAP",item_label:null,units:3,request_id:expect.any(String),
  });
  await waitFor(()=>expect(mocks.rpc.mock.calls.filter(x=>x[0]==="cleanma_branch_operations")).toHaveLength(2));
});

it("sends inspection and territory actions without accessing a different branch",async()=>{
  mount();
  await screen.findByText("Hand soap · SOAP");
  fireEvent.click(screen.getByRole("button",{name:"Quality inspections"}));
  fireEvent.change(screen.getByLabelText("Inspection customer"),{target:{value:"customer-a"}});
  fireEvent.change(screen.getByLabelText("Site or area checked"),{target:{value:"Reception"}});
  fireEvent.change(screen.getByLabelText("Quality score (0–100)"),{target:{value:"87"}});
  fireEvent.click(screen.getByRole("button",{name:"Save inspection"}));
  await screen.findByText("Inspection recorded.");
  expect(mocks.rpc).toHaveBeenCalledWith("cleanma_record_branch_inspection",{branch:"branch-a",customer:"customer-a",site_name:"Reception",result_score:87,findings:""});
  fireEvent.click(screen.getByRole("button",{name:"Postcode territories"}));
  fireEvent.change(screen.getByLabelText("UK postcode or district"),{target:{value:"M1 1AA"}});
  await act(async()=>fireEvent.click(screen.getByRole("button",{name:"Assign district"})));
  expect(mocks.rpc).toHaveBeenCalledWith("cleanma_set_branch_territory",{branch:"branch-a",postcode:"M1 1AA",remove_district:false});
});
