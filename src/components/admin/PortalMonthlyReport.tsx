import { useState, type FormEvent } from "react";
import { CalendarDays } from "lucide-react";
import { type SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { makePrintableVisits } from "@/lib/standalone-visit-summaries";
import { reportPdf } from "@/lib/report-pdf.mjs";
import { resolvePortalBranding } from "@/lib/client-portal-branding";

type Report = {
  customer: string;
  brand?: string;
  month: string;
  over_limit: boolean;
  visits: { title: string; scheduled_date: string; status: "scheduled" | "completed" }[];
};

const db = supabase as unknown as SupabaseClient;
export function londonReportMonth(now: Date, offset = 0) {
  const pieces = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", year: "numeric", month: "2-digit",
  }).formatToParts(now);
  const value = (key: string) => Number(pieces.find(piece => piece.type === key)?.value);
  return new Date(Date.UTC(value("year"), value("month") - 1 + offset, 1)).toISOString().slice(0, 7);
}

export function PortalMonthlyReport({ token, branding }: { token: string; branding: unknown }) {
  const now = new Date();
  const [month, setMonth] = useState(() => londonReportMonth(now, -1));
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !/^\d{4}-\d{2}$/.test(month)) return;
    const download = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "pdf";
    const printView = download ? null : window.open("about:blank", "_blank");
    if (!download && !printView) {
      setNotice("Allow pop-ups to open the report.");
      return;
    }
    if (printView) {
      printView.opener = null;
      printView.document.title = "Preparing your visit report";
      printView.document.body.textContent = "Preparing your visit report…";
    }
    setBusy(true);
    setNotice("");
    try {
      const result = await db.rpc("cleanma_standalone_portal_monthly_report", {
        access_token: token, report_month: month + "-01",
      });
      if (result.error) throw result.error;
      const report = result.data as Report | null;
      if (!report || report.over_limit || !report.visits.length) {
        printView?.close();
        setNotice(!report ? "This link can no longer open reports." : report.over_limit
          ? "Too many visits for a single report. Ask your service provider for a breakdown."
          : "No portal visits were recorded for this month.");
        return;
      }
      const reportMonth = new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC", month: "long", year: "numeric",
      }).format(new Date(report.month + "-01T00:00:00Z"));
      const brand = resolvePortalBranding(branding);
      if (download) {
        const bytes = reportPdf({kind:"portal_monthly",brand:report.brand??null,
          customer:report.customer,start:report.month,accent:brand?.primary_color??null,rows:report.visits});
        const url = URL.createObjectURL(new Blob([bytes], {type:"application/pdf"}));
        const link = document.createElement("a");
        link.href = url; link.download = "visit-report-"+report.month+".pdf";
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
      if (!printView) return;
      printView.document.body.textContent = "";
      makePrintableVisits(printView.document, report.customer, "selected",
        report.visits.map(visit => ({ ...visit, customer_id: "selected" })), {
          title: "Monthly visit report", caption: reportMonth + " · Portal visit records · UK time",
          ...(brand ? { accent: brand.primary_color } : {}),
          ...(brand?.logo_data ? { logo: brand.logo_data } : {}),
        });
    } catch {
      printView?.close();
      setNotice("The report could not be opened. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={event => void open(event)} className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5">
    <div className="flex items-center gap-2"><CalendarDays className="size-5 text-blue-700" aria-hidden="true" />
      <h3 className="font-semibold text-slate-950">Monthly visit report</h3></div>
    <p className="mt-1 text-sm text-slate-600">Open a printable report or download a PDF from your published visits. Times are shown in UK time.</p>
    <div className="mt-3 flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1 text-sm font-medium text-slate-900 sm:flex-none">Report month
        <Input type="month" required value={month} min={londonReportMonth(now, -24)} max={londonReportMonth(now)}
          onChange={event => setMonth(event.target.value)} />
      </label>
      <Button type="submit" disabled={busy}>{busy ? "Preparing…" : "Open report"}</Button>
      <Button type="submit" value="pdf" variant="outline" disabled={busy}>Download PDF</Button>
    </div>
    {notice && <p role="status" className="mt-2 text-sm text-slate-700">{notice}</p>}
  </form>;
}
