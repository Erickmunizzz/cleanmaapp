// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { ProfessionalServices } from "./ProfessionalServices";

afterEach(()=>{cleanup();vi.unstubAllGlobals();window.sessionStorage.clear();});

function open(prices:Record<string,number>){
 const fetch=vi.fn(async (_url:unknown,init:RequestInit)=>{
  const body=JSON.parse(String(init.body));
  if(body.action==="professional_service_prices")return {ok:true,json:async()=>({prices})};
  return {ok:false,status:409,json:async()=>({blocked:"paid"})};
 });
 vi.stubGlobal("fetch",fetch);
 const queryClient=new QueryClient({defaultOptions:{queries:{retry:false}}});
 render(<QueryClientProvider client={queryClient}><ProfessionalServices companyId="company" accessToken="fixture-only" /></QueryClientProvider>);
 return fetch;
}
it("provides three separate briefs; unavailable prices cannot take payment",async ()=>{
 const fetch=open({});
 for(const [title,label] of [
  ["Custom Reporting","What should your report show? (required)"],
  ["New website","What would you like on your new website? (required)"],
  ["Website modernisation","What should we update or keep? (required)"],
 ] as const){
  fireEvent.click(screen.getByRole("button",{name:"Open brief for "+title}));
  expect(screen.getByLabelText(label)).toHaveProperty("required",true);
 }
 expect(screen.getByLabelText("Current website URL (required)")).toHaveProperty("required",true);
 await screen.findByText("Payment is not available for this service yet.");
 expect(screen.getByRole<HTMLButtonElement>("button",{name:"Pay for website modernisation"}).disabled).toBe(true);
 expect(fetch).toHaveBeenCalledTimes(1);
});
it("blocks a whitespace-only brief, then sends the valid brief and service in a POST",async ()=>{
 const fetch=open({"custom-reporting":12345});
 fireEvent.click(screen.getByRole("button",{name:"Open brief for Custom Reporting"}));
 await screen.findByText("£123.45");
 const form=screen.getByRole("form",{name:"Custom Reporting brief"});
 const field=screen.getByLabelText("What should your report show? (required)");
 fireEvent.change(field,{target:{value:"                       "}});
 fireEvent.submit(form);
 expect(await screen.findByRole("alert")).toBeTruthy();
 expect(fetch).toHaveBeenCalledTimes(1);
 fireEvent.change(field,{target:{value:"Weekly cleaning report by site including completed visits"}});
 fireEvent.submit(form);
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));
 const body=JSON.parse(String(fetch.mock.calls[1]?.[1].body));
 expect(body).toMatchObject({action:"professional_service_checkout",service:"custom-reporting",amount:12345,
  brief:"Weekly cleaning report by site including completed visits"});
 expect(await screen.findByText("This request was already paid. Check your receipt before placing another order.")).toBeTruthy();
 expect(screen.getByRole<HTMLButtonElement>("button",{name:"Pay for custom reporting"}).disabled).toBe(true);
});
