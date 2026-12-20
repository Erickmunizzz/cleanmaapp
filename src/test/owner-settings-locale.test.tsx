import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsPage } from "@/components/admin/SettingsPage";
import { ownerMarkets, resolveOwnerLocale } from "@/lib/owner-messages";
import { ownerSettingsMessages, translateOwnerSettings as t } from "@/lib/owner-settings-messages";
const f = vi.hoisted(() => ({
  company:{id:"fixture",name:"Fixture Company"},
  settings:{ company_name:"Fixture Company", timezone:"Europe/London", language:"en-GB",
    welcome_email_template:"Existing welcome email stays in English", welcome_sms_template:"Existing SMS stays in English",
    settings_data:{company:{email:"company@fixture.invalid"},welcome:{emailSubject:"Existing subject"}},
    updated_at:"2027-06-15T10:30:00Z" },
  money:{section:"wage-rates",row:{company_id:"fixture",base_hourly_rate:10,night_multiplier:1.5,weekend_multiplier:1.5,
    holiday_multiplier:2,overtime_40_multiplier:1.5,overtime_48_multiplier:2,holiday_region:"england-and-wales"}},
  user:{user:{id:"fixture-user"}},
}));
vi.mock("@/components/admin/OwnerLocale",()=>({useOwnerLocale:()=>({locale:"fr-FR"})}));
vi.mock("@/components/admin/AdminSession",()=>({useAdminSession:()=>f.user}));
vi.mock("@/components/admin/SubscriptionProvider",()=>({useSubscription:()=>({requireFeature:()=>true})}));
vi.mock("@/components/legal/LegalDocuments",()=>({LegalSettingsCard:()=> <p data-testid="legal-fixture">English legal document unchanged</p>}));
vi.mock("@/components/admin/PaymentConnections",()=>({PaymentConnections:()=>null}));
vi.mock("@/lib/settings-external.functions",()=>({getSettingsBankHolidays:()=>[], testSettingsSlack:()=>{throw Error("No messages in an offline test");},slackWebhookPattern:/never/}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
  channel:()=>{const c={on:()=>c,subscribe:()=>c};return c;}, removeChannel:()=>undefined,
  from:()=>{throw Error("No production data access in an offline test");},
}}));
vi.mock("@tanstack/react-query",()=>({useQueryClient:()=>({invalidateQueries:async()=>undefined}),
  useQuery:({queryKey}:{queryKey:string[]})=>({isPending:false,isLoading:false,isError:false,data:
    queryKey[0]==="settings-company"?f.company:queryKey[0]==="company-settings"?f.settings:queryKey[0]==="scoped-settings"?f.money:[]}),
  useMutation:()=>({isPending:false,mutate:vi.fn(),reset:vi.fn(),error:null}),
}));
afterEach(cleanup);
describe("Owner Settings preview copy",()=>{
  it("has complete translations and preserves variable interpolation in every locale",()=>{
    expect(new Set(ownerSettingsMessages.map(row=>row[0])).size).toBe(ownerSettingsMessages.length);
    const placeholders=(message:string)=>[...message.matchAll(/\{\w+\}/g)].map(item=>item[0]).sort();
    for(const row of ownerSettingsMessages) {
      expect(row).toHaveLength(8);
      for(const message of row){expect(message.trim()).not.toBe("");expect(placeholders(message)).toEqual(placeholders(row[0]));}
    }
    const expected=["System Settings","System Settings","Configuración del sistema","Impostazioni di sistema","Paramètres système","Systemeinstellungen","Ustawienia systemu","Systemeinstellungen","Systemindstillinger","Systeeminstellingen"];
    expect(ownerMarkets.map(({market})=>t(resolveOwnerLocale(market),"System Settings"))).toEqual(expected);
  });
  it("localizes settings cards without rewriting the company's email, English language or London timezone",()=>{
    render(<SettingsPage />);
    expect(screen.getByRole("heading",{name:"Paramètres système"})).toBeTruthy();
    expect(screen.getByRole("status")).toHaveTextContent(/Enregistré.*11:30/);
    expect(screen.getByTestId("legal-fixture")).toHaveTextContent("English legal document unchanged");
    expect(screen.getByTestId("legal-fixture").closest("[lang]")).toHaveAttribute("lang","en-GB");
    fireEvent.click(screen.getByRole("button",{name:/Configurer.*Paramètres généraux/}));
    expect(screen.getByRole("dialog",{name:"Paramètres généraux"})).toBeTruthy();
    expect(screen.getByRole("textbox",{name:"E-mail de l’entreprise"})).toHaveProperty("value","company@fixture.invalid");
    expect(screen.getByRole("combobox",{name:"Fuseau horaire"})).toHaveTextContent("Europe/London");
    expect(screen.getByRole("combobox",{name:"Langue"})).toHaveTextContent("Anglais (Royaume-Uni)");
    fireEvent.click(screen.getByRole("button",{name:"Annuler"}));
    fireEvent.click(screen.getByRole("button",{name:/Configurer.*Messages de bienvenue/}));
    expect(screen.getByRole("textbox",{name:"E-mail de bienvenue"})).toHaveProperty("value","Existing welcome email stays in English");
  });
  it("localizes wage controls without changing GBP figures or the stored UK region",()=>{
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole("button",{name:/Configurer.*Rémunération et majorations/}));
    expect(screen.getByRole("dialog",{name:"Rémunération et majorations"})).toBeTruthy();
    expect(screen.getByRole("combobox",{name:"Région des jours fériés britanniques"})).toHaveProperty("value","england-and-wales");
    expect(screen.getByText(/2 heures de nuit.*£30\.00/)).toBeTruthy();
  });
});
