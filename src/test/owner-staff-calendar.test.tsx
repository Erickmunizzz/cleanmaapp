import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmployeeTable } from "@/components/admin/EmployeeTable";
import { SchedulingCalendar } from "@/components/admin/SchedulingCalendar";
import { StaffAbsences } from "@/components/admin/StaffAbsences";
import { ownerMarkets, resolveOwnerLocale } from "@/lib/owner-messages";
import { ownerStaffCalendarMessages, translateStaffCalendar as t } from "@/lib/owner-staff-calendar-messages";
import type { Tables } from "@/integrations/supabase/types";
const safeRows = vi.hoisted(() => {
  const employee={id:"staff-fixture",name:"Fixture Staff Name",employee_no:"123", email:"example@fixture.invalid",role:"Fixture stored role",weekly_hours:32.5,is_active:true,profile_id:"fixture-profile"};
  const client={id:"client-fixture",name:"Fixture Customer Name",city:"Fixture City"};
  const job={id:"job-fixture",title:"Fixture Shift Title",scheduled_date:"2027-06-15T10:30:00Z",status:"scheduled",duration_minutes:90,priority:"medium",check_in_at:null,check_out_at:null,staff_id:employee.id,client_id:client.id,staff:employee,clients:client,site_latitude:null,site_longitude:null};
  return {employee,client,job};
});
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children:ReactNode }) => <a>{children}</a> }));
vi.mock("@/components/admin/OwnerLocale", () => ({ useOwnerLocale: () => ({locale:"fr-FR"}) }));
vi.mock("@/components/admin/SubscriptionProvider", () => ({ useSubscription: () => ({requireCapacity: async () => true}) }));
vi.mock("@/lib/admin-records.query", () => ({adminRecordsOptions:{queryKey:["records"]}}));
vi.mock("@/lib/owner-context", () => ({ownerContextOptions:{queryKey:["owner"]}}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {channel: () => { const channel={on:()=>channel,subscribe:()=>channel}; return channel; }, removeChannel:()=>undefined,
    from:() => { throw new Error("Live reads/writes are forbidden in this fixture"); } },
}));
vi.mock("@/lib/employee-invite", () => ({inviteEmployee: () => { throw new Error("No messages in an offline test"); }}));
vi.mock("@tanstack/react-query", () => ({
  useSuspenseQuery: ({queryKey}:{queryKey:string[]}) => ({data:queryKey[0]==="owner" ? {companyId:"fixture"} : {jobs:[safeRows.job],staff:[safeRows.employee],clients:[safeRows.client]}}),
  useQueryClient: () => ({invalidateQueries: () => Promise.resolve()}),
  useMutation: () => ({isPending:false, mutate:vi.fn(), reset:vi.fn()}),
  useQuery:({queryKey}:{queryKey:string[]}) => ({
    isPending:false, isSuccess:true, data:
      queryKey[0]==="owner" ? {companyId:"fixture"} :
      queryKey[0]==="staff-absences" ? {rows:[],count:0} :
      queryKey[0]==="absence-staff-options" ? [safeRows.employee] : [],
  }),
}));
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("Staff and scheduling locales", () => {
  it("provides seven non-empty, placeholder-complete translations for each unique key", () => {
    const tokens = (input:string) => [...input.matchAll(/\{\w+\}/g)].map(v=>v[0]).sort();
    expect(new Set(ownerStaffCalendarMessages.map(row=>row[0])).size).toBe(ownerStaffCalendarMessages.length);
    for(const row of ownerStaffCalendarMessages) {
      expect(row).toHaveLength(8);
      for(const message of row) { expect(message.trim()).not.toBe(""); expect(tokens(message)).toEqual(tokens(row[0])); }
    }
    const expected = ["New shift","New shift","Nuevo turno","Nuovo turno","Nouveau service","Neue Schicht","Nowa zmiana","Neue Schicht","Ny vagt","Nieuwe dienst"];
    expect(ownerMarkets.map(({market})=>t(resolveOwnerLocale(market),"New shift"))).toEqual(expected);
    expect(t("fr-CH","New shift")).toBe("Nouveau service");
  });
  it("keeps London scheduling, numeric duration and stable priority data in the mock calendar", () => {
    vi.useFakeTimers({toFake:["Date"]}); vi.setSystemTime(new Date("2027-06-15T10:00:00Z"));
    render(<SchedulingCalendar />);
    expect(screen.getByRole("heading",{name:"Planification"})).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Liste"}));
    expect(screen.getByText(/15\/06\/2027.*11:30/)).toBeTruthy();
    expect(screen.getByText(/Fixture Shift Title.*1,5/)).toBeTruthy();
    expect(screen.getByText(/1,5\s*h.*Prévus/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:/Fixture Shift Title/}));
    expect(screen.getByRole("dialog",{name:"Modifier le service"})).toBeTruthy();
    expect(screen.getByLabelText("Heure de début")).toHaveProperty("value","11:30");
    expect(screen.getByRole("option",{name:"Moyenne"})).toHaveProperty("value","medium");
  });
  it("localises staff labels while preserving the stored name and role", () => {
    render(<EmployeeTable companyId="fixture" rows={[safeRows.employee as Tables<"staff">]} jobs={[safeRows.job]} onEdit={() => undefined} onDelete={() => undefined} refresh={async () => undefined} />);
    expect(screen.getByRole("columnheader",{name:"Matricule"})).toBeTruthy();
    expect(screen.getByRole("button",{name:"Modifier Fixture Staff Name"})).toBeTruthy();
    expect(screen.getByText(/Fixture stored role.*32,5/)).toBeTruthy();
  });
  it("localises absence choices without changing stored codes", () => {
    render(<StaffAbsences />);
    fireEvent.click(screen.getByRole("button",{name:"Ajouter une absence"}));
    expect(screen.getByRole("dialog",{name:"Ajouter une absence"})).toBeTruthy();
    expect(screen.getByRole("option",{name:"Congé annuel"})).toHaveProperty("value","ferias");
  });
});
