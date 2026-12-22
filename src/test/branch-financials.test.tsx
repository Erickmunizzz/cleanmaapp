import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { BranchFinancials } from "@/components/admin/BranchFinancials";
import { formatGBP, formatMargin, parseGBP, parseMarginTarget, reviewStatus, type BranchFinanceMonth } from "@/lib/branch-financials";

const {rpc}=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc}}));
const empty:BranchFinanceMonth={
  branch_id:"branch-fixture",branch_name:"North branch",entry_count:0,revenue_count:0,labour_count:0,expense_count:0,
  revenue_pence:"0",labour_pence:"0",expense_pence:"0",cost_pence:"0",cost_budget_pence:null,revenue_target_pence:null,margin_target_bps:null,
  reviewed_at:null,net_pence:null,margin_bps:null,
};
const ok=(data:unknown)=>Promise.resolve({data,error:null});
function display(row: BranchFinanceMonth) {
  rpc.mockImplementation((name:string)=>ok(name==="cleanma_branch_financial_overview"?[row]:[]));
  const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
  return render(<QueryClientProvider client={client}><BranchFinancials companyId="company-fixture"/></QueryClientProvider>);
}
afterEach(()=>{cleanup();vi.clearAllMocks();});

it("parses money exactly in pence and retains decimals for large totals",()=>{
  expect(parseGBP("0.10")).toBe(10);
  expect(parseGBP("9999999.99")).toBe(999999999);
  expect(parseGBP("")).toBeNull();
  expect(()=>parseGBP("0.001")).toThrow();
  expect(()=>parseGBP("1e2")).toThrow();
  expect(()=>parseGBP("-2")).toThrow();
  expect(formatGBP("123456789123456789")).toBe("£1,234,567,891,234,567.89");
  expect(formatGBP("-125708")).toBe("-£1,257.08");
  expect(formatGBP("0")).toBe("£0.00");
  expect(formatGBP(null)).toBe("—");
  expect(parseMarginTarget("24.35")).toBe(2435);
  expect(()=>parseMarginTarget("100.01")).toThrow();
  expect(formatMargin("-1234")).toBe("-12.34%");
  expect(formatMargin(null)).toBe("—");
});

it("keeps a planned amount and an empty actual month distinct from reviewed zero",async()=>{
  const first=display({...empty,cost_budget_pence:"25000"});
  const region=await screen.findByRole("region",{name:"Financial overview for North branch"});
  expect(within(region).getByText("£250.00")).toBeTruthy();
  expect(within(region).getByText("Review actuals to calculate net.")).toBeTruthy();
  expect(within(region).queryByText("£0.00")).toBeNull();
  expect(reviewStatus(empty)).toBe("No actuals recorded");
  first.unmount();
  display({...empty,reviewed_at:"2026-01-01T00:00:00Z",net_pence:"0"});
  const reviewed=await screen.findByRole("region",{name:"Financial overview for North branch"});
  expect(within(reviewed).getAllByText("£0.00").length).toBeGreaterThan(0);
  expect(within(reviewed).getByText("Not applicable with no revenue.")).toBeTruthy();
});

it("requires an explicit owner confirmation before calculating an incomplete month",async()=>{
  display({...empty, entry_count:1,revenue_count:1,revenue_pence:"5000"});
  await screen.findByText("Recorded net");
  const button=screen.getByRole("button",{name:"Mark actuals reviewed"}) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox",{name:/checked that all actual revenue and costs/}));
  expect(button.disabled).toBe(false);
  fireEvent.click(button);
  await waitFor(()=>expect(rpc).toHaveBeenCalledWith("cleanma_branch_financial_review",expect.objectContaining({p_branch:empty.branch_id,p_complete:true})));
});
