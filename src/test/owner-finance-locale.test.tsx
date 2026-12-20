import { render, screen, cleanup } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { translateFinanceText } from "@/lib/owner-finance-messages";
const fx = vi.hoisted(() => ({
  subscription: { on(){return this;}, subscribe(){return this;} },
  invoice: {id:"qa-invoice",invoice_number:"QA-001",status:"paid",amount:89.99,due_date:"2027-01-02",customer_id:"qa-client"},
}));
vi.mock("@/integrations/supabase/client",()=>({
  supabase:{channel:()=>fx.subscription,removeChannel:vi.fn()}
}));
vi.mock("@/lib/owner-context",()=>({ownerContextOptions:{ queryKey:["owner"] }}));
vi.mock("@/lib/admin-records.query",()=>({adminRecordsOptions:{ queryKey:["records"] }}));
vi.mock("./../components/admin/WageListing",()=>({WageListing:()=>null}));
vi.mock("@tanstack/react-query",()=>({
  useQueryClient:()=>({invalidateQueries:vi.fn()}),
  useSuspenseQuery:({queryKey}: {queryKey:string[]})=>queryKey[0]==="owner"
    ? {data:{companyId:"qa-workspace"}}
    : {data:{clients:[{id:"qa-client",name:"Sample customer",is_archived:false}]}},
  useQuery:()=>({data:{rows:[fx.invoice],count:1},isPending:false,error:null}),
}));
vi.mock("@/components/admin/OwnerLocale",()=>({
  useOwnerLocale:()=>({locale:"it-IT",t:(s:string)=>s}),
}));
import { InvoicesPage } from "@/components/admin/FinancePages";

afterEach(cleanup);
it("shows translated invoice details with the same paid status, stored title, date and GBP",()=>{
  render(<InvoicesPage />);
  expect(screen.getByRole("heading",{name:"Fatturazione"})).toBeTruthy();
  expect(screen.getByText("QA-001")).toBeTruthy();
  expect(screen.getByText("£89.99")).toBeTruthy();
  expect(screen.getByText("2027-01-02")).toBeTruthy();
  expect(screen.getByText("Sample customer")).toBeTruthy();
  const s=screen.getByRole("combobox",{name:"Stato della fattura QA-001"}) as HTMLSelectElement;
  expect(s.value).toBe("paid");
  expect(s.selectedOptions[0].textContent).toBe("Pagata");
});
it("never translates arbitrary provider diagnostics and substitutes only named view tokens",()=>{
  expect(translateFinanceText("it-IT","SERVICE_ACCOUNT_NOT_FOUND")).toBeUndefined();
  expect(translateFinanceText("it-IT","Pay {amount}",{amount:"£7.45"})).toBe("Paga £7.45");
  expect(translateFinanceText("en-GB","Pay {amount}",{amount:"£7.45"})).toBeUndefined();
});
