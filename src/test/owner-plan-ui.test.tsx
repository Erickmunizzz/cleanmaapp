import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/lib/payment-api", () => ({paymentApi:api}));
vi.mock("@/integrations/supabase/client", () => ({supabase:{
  auth:{getUser:async()=>({data:{user:{user_metadata:{}}},error:null})},
  rpc:async()=>({data:{role:"owner"},error:null})
}}));
import { Plans } from "@/routes/planos";

afterEach(() => {cleanup();localStorage.clear();vi.clearAllMocks();});

describe("translated Owner plan selector",()=>{
  it("switches plans copy and intervals without changing current GBP amounts or starting checkout",async()=>{
    localStorage.setItem("cleanma-market","DE");
    api.mockResolvedValue({paid:false,manage:false});
    render(<Plans />);
    await screen.findByRole("heading",{name:"Ihr CleanMa-Abonnement"});
    expect(screen.getByText("£89.99")).toBeTruthy();
    expect(screen.getByText("£179.99")).toBeTruthy();
    expect(screen.getByText("£299.99")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:/Jährlich/}));
    expect(screen.getByText("£928.70")).toBeTruthy();
    expect(screen.getByText(/£151\.18 sparen/)).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox"),{target:{value:"FR"}});
    await screen.findByRole("heading",{name:"Votre abonnement CleanMa"});
    expect(screen.getByText("£928.70")).toBeTruthy();
    expect(api.mock.calls).toEqual([[{action:"saas-billing-status"}]]);
  });
});
