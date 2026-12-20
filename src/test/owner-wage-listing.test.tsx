import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WageListing } from "@/components/admin/WageListing";
import { ownerMarkets, resolveOwnerLocale } from "@/lib/owner-messages";
import { ownerWageListingMessages, translateWageListing as t } from "@/lib/owner-wage-listing-messages";

const f=vi.hoisted(()=>({
  queryKeys:[] as unknown[][],
  summary:{
    staff:[{id:"staff-fixture",name:"Fixture Staff Name",is_active:true,hourly_rate:null}],
    jobs:[{job_id:"job-fixture",staff_id:"staff-fixture",client_id:"client-fixture",title:"Fixture Job Title",status:"completed",workplace:"Fixture Workplace",hours:2,work_type:"General cleaning",is_excluded:false,periodic:3,overtime:0,personal:0,special:0}],
    rates:[],base:10,premiums:[{job_id:"job-fixture",premium_hours:.5,overtime_premium_hours:.1}],absences:[],
  },
  detail:{work_type:"General cleaning",is_excluded:false,periodic:3,overtime:0,personal:0,special:0},
}));
vi.mock("@/components/admin/OwnerLocale",()=>({useOwnerLocale:()=>({locale:"fr-FR"})}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{from:()=>{throw Error("Live writes are forbidden in this test");}}}));
vi.mock("@tanstack/react-query",()=>({
  useQueryClient:()=>({invalidateQueries:async()=>undefined}),
  useMutation:()=>({isPending:false,error:null,mutate:vi.fn()}),
  useQuery:({queryKey}:{queryKey:unknown[]})=>{
    f.queryKeys.push(queryKey);
    return {isPending:false,error:null,data:queryKey[0]==="finance"?f.summary:f.detail};
  },
}));
afterEach(()=>{cleanup();vi.useRealTimers();f.queryKeys.length=0;});
describe("Owner Wages & Hours localized preview",()=>{
  it("covers all ten market choices and retains every catalog variable",()=>{
    expect(new Set(ownerWageListingMessages.map(row=>row[0])).size).toBe(ownerWageListingMessages.length);
    const slots=(message:string)=>[...message.matchAll(/\{\w+\}/g)].map(v=>v[0]).sort();
    for(const row of ownerWageListingMessages){expect(row).toHaveLength(8);for(const msg of row){expect(msg.trim()).not.toBe("");expect(slots(msg)).toEqual(slots(row[0]));}}
    expect(ownerMarkets.map(({market})=>t(resolveOwnerLocale(market),"Wages & Hours"))).toEqual(["Wages & Hours","Wages & Hours","Salarios y horas","Retribuzioni e ore","Rémunération et heures","Löhne und Arbeitszeiten","Wynagrodzenia i godziny","Löhne und Arbeitszeiten","Løn og arbejdstimer","Lonen en uren"]);
  });
  it("keeps London DST period keys, original records and the same GBP result",()=>{
    vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date("2027-03-31T23:15:00Z"));
    render(<WageListing companyId="fixture-company"/>);
    expect(screen.getByRole("heading",{name:"Rémunération et heures"})).toBeTruthy();
    expect(screen.getByLabelText("Début de la période")).toHaveProperty("value","2027-04-01");
    expect(screen.getByText("Fixture Workplace")).toBeTruthy();
    expect(screen.getByText("£29.00")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox",{name:"Afficher la première semaine complète"}));
    expect(f.queryKeys.at(-1)).toEqual(["finance","fixture-company","wage-listing","2027-04-01","2027-03-29","2027-04-30",false]);
  });
  it("localizes the edit form without changing stored work-type option values",()=>{
    render(<WageListing companyId="fixture-company"/>);
    fireEvent.click(screen.getByText("Fixture Staff Name",{selector:"summary"}));
    fireEvent.click(screen.getByRole("button",{name:/Fixture Job Title/}));
    const dialog=within(screen.getByRole("dialog",{name:"Fixture Job Title"}));
    expect(dialog.getByRole("combobox",{name:"Type d’intervention"})).toHaveProperty("value","General cleaning");
    expect(dialog.getByRole("option",{name:"Nettoyage des vitres"})).toHaveProperty("value","Window cleaning");
    expect(dialog.getByRole("spinbutton",{name:"Majoration périodique (GBP)"})).toHaveProperty("value","3");
  });
});
