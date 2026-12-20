import { useOwnerLocale } from "@/components/admin/OwnerLocale";
import { translateStaffCalendar } from "@/lib/owner-staff-calendar-messages";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";
import { inviteEmployee } from "@/lib/employee-invite";

export function InviteEmployee({ employees, refresh }: {
  employees: Tables<"staff">[];
  refresh: () => Promise<unknown>;
}) {
  const { locale } = useOwnerLocale();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ sent:number; issues:{name:string; detail?:string; fallback:string}[] } | null>(null);
  const pending = employees.filter(row => row.is_active && row.email && !row.invitation_sent_at);

  async function sendAll() {
    setBusy(true);
    setResult(null);
    let sent = 0;
    const issues: {name:string; detail?:string; fallback:string}[] = [];
    try {
      for (const employee of pending) {
        try {
          const invitation = await inviteEmployee(employee.id);
          if (invitation.status === "sent") sent++;
          if (invitation.status === "email_unconfigured") issues.push({name:employee.name,detail:invitation.detail ?? undefined,fallback:"Zoho email delivery needs setup"});
        } catch (error) {
          issues.push({name:employee.name,detail:error instanceof Error ? error.message : undefined,fallback:"Delivery failed"});
        }
      }
      setResult({sent,issues});
      await refresh();
    } finally { setBusy(false); }
  }

  return <section className="space-y-2">
    <Button type="button" variant="outline" disabled={busy || !pending.length} onClick={sendAll}>
      {translateStaffCalendar(locale,busy ? "Sending…" : "Invite All")}
    </Button>
    {result && <p role="status" className="text-sm">{translateStaffCalendar(locale,"{count} invitation(s) emailed.",{count:new Intl.NumberFormat(locale).format(result.sent)})}{result.issues.length > 0 && " "+translateStaffCalendar(locale,"Pending: {items}",{items:result.issues.map(issue => issue.name+" ("+(issue.detail ?? translateStaffCalendar(locale,issue.fallback))+")").join(", ")})}</p>}
  </section>;
}
