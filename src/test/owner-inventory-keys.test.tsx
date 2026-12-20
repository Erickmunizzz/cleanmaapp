import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InventoryPage } from "@/components/admin/InventoryPage";
import { KeyRegisterPage } from "@/components/admin/KeyRegisterPage";
import { ownerMarkets, resolveOwnerLocale } from "@/lib/owner-messages";
import { ownerInventoryKeysMessages, translateInventoryKeys as t } from "@/lib/owner-inventory-keys-messages";

vi.mock("@/components/admin/OwnerLocale",()=>({useOwnerLocale:()=>({locale:"fr-FR"})}));
vi.mock("@/components/admin/AdminSession",()=>({AdminDataBoundary:({children}:{children:React.ReactNode})=>children}));
vi.mock("@/lib/owner-context",()=>({ownerContextOptions:{queryKey:["owner-context"]}}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
  channel:()=>{const c={on:()=>c,subscribe:()=>c};return c;},removeChannel:()=>undefined,
  from:()=>{throw Error("No live data in this test");}
}}));
vi.mock("@tanstack/react-query",()=>({
  useQueryClient:()=>({invalidateQueries:async()=>undefined}),
  useSuspenseQuery:()=>({data:{companyId:"fixture-company"}}),
  useQuery:({queryKey}:{queryKey:string[]})=>({isLoading:false,isError:false,data:({
    "owner-context":{companyId:"fixture-company"},
    inventory:[{id:"fixture-item",product_no:"001",name:"Fixture product name",category:"Fixture Category",quantity:2.5,minimum_quantity:3,unit:"L",storage_location:"Fixture Storage Name",is_archived:false}],
    "material-requests":[{id:"fixture-request",material_id:"fixture-item",quantity:2.5,notes:"Fixture Request Note",status:"approved",created_at:"2027-06-15T10:30:00Z"}],
    "material-transfers":[],
    "key-registers":{rows:[{id:"fixture-key",key_code:"Fixture Key Code",status:"with_staff",customer_id:"fixture-client",staff_id:"fixture-person",picked_up_at:"2027-06-15T10:30:00Z",returned_at:null,notes:"Fixture Key Note"}],count:1},
    "key-register-customers":[{id:"fixture-client",name:"Fixture Customer Name"}],
    "key-register-staff":[{id:"fixture-person",name:"Fixture Person Name"}],
  } as Record<string, unknown>)[queryKey[0]!]}),
}));
afterEach(cleanup);
describe("Owner Inventory and Keys preview locale",()=>{
  it("covers all seven translated languages for each unique Inventory/Key key and all ten market options",()=>{
    expect(new Set(ownerInventoryKeysMessages.map(row=>row[0])).size).toBe(ownerInventoryKeysMessages.length);
    const slots=(message:string)=>[...message.matchAll(/\{\w+\}/g)].map(match=>match[0]).sort();
    for(const row of ownerInventoryKeysMessages) {
      expect(row).toHaveLength(8);
      for(const message of row){expect(message.trim().length).toBeGreaterThan(0);expect(slots(message)).toEqual(slots(row[0]));}
    }
    const expected=["Add Key","Add Key","Añadir llave","Aggiungi chiave","Ajouter une clé","Schlüssel hinzufügen","Dodaj klucz","Schlüssel hinzufügen","Tilføj nøgle","Sleutel toevoegen"];
    expect(ownerMarkets.map(({market})=>t(resolveOwnerLocale(market),"Add Key"))).toEqual(expected);
  });
  it("localizes inventory request labels while preserving tab IDs, status enums and saved text",()=>{
    const onTab=vi.fn();
    render(<InventoryPage search="" tab="Product requests" onSearch={()=>undefined} onTabChange={onTab}/>);
    expect(screen.getByRole("heading",{name:"Stock et inventaire"})).toBeTruthy();
    expect(screen.getByRole("combobox",{name:"Statut de la demande"})).toHaveProperty("value","approved");
    expect(screen.getByRole("option",{name:"Traitée"})).toHaveProperty("value","fulfilled");
    expect(screen.getByText("Fixture Request Note")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Transferts de produits"}));
    expect(onTab).toHaveBeenCalledWith("Product transfers");
    fireEvent.click(screen.getByRole("button",{name:"Créer une demande"}));
    expect(screen.getByRole("dialog",{name:"Créer une demande de produit"})).toBeTruthy();
    expect(screen.getByRole("option",{name:/Fixture product name.*2,5/})).toHaveProperty("value","fixture-item");
  });
  it("localizes the key edit dialog while preserving staff assignment, key statuses and key notes",()=>{
    render(<KeyRegisterPage/>);
    expect(screen.getByRole("heading",{name:"Clés"})).toBeTruthy();
    expect(screen.getByText("Fixture Key Note")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Modifier Fixture Key Code"}));
    const dialog=within(screen.getByRole("dialog",{name:"Modifier la clé"}));
    expect(dialog.getByRole("combobox",{name:"État"})).toHaveProperty("value","with_staff");
    expect(dialog.getByRole("option",{name:/Au bureau/})).toHaveProperty("value","with_office");
    expect(dialog.getByRole("option",{name:"Fixture Person Name"})).toHaveProperty("value","fixture-person");
    expect(dialog.getByRole("textbox",{name:"Libellé ou code de la clé"})).toHaveProperty("value","Fixture Key Code");
  });
});
