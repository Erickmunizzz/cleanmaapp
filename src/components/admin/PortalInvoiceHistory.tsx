import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { type SupabaseClient } from "@supabase/supabase-js";
import { LockKeyhole, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const statusLabel = { sent: "Sent", overdue: "Overdue", paid: "Paid" };
type Invoice = { invoice_number: string; amount: number; status: keyof typeof statusLabel; due_date: string };
type OwnerInvoice = Invoice & { id: string; published: boolean };

function InvoiceDetails({ invoice }: { invoice: Invoice }) {
  return <div className="min-w-0">
    <p className="break-words font-semibold text-slate-950">{invoice.invoice_number}</p>
    <p className="text-sm text-slate-600">{gbp.format(invoice.amount)} · {statusLabel[invoice.status]} · Due {date.format(new Date(invoice.due_date + "T00:00:00Z"))}</p>
  </div>;
}

export function OwnerPortalInvoiceSharing({ companyId, customers }: { companyId: string; customers: { id: string; name: string }[] }) {
  const [customer, setCustomer] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const list = useQuery({
    queryKey: ["standalone-owner-portal-invoices", companyId, customer],
    enabled: !!customer,
    queryFn: async () => {
      const result = await db.rpc("cleanma_standalone_owner_portal_invoices", { customer });
      if (result.error) throw result.error;
      return (result.data ?? []) as OwnerInvoice[];
    },
  });
  async function toggle(invoice: OwnerInvoice) {
    if (busy) return;
    setBusy(invoice.id);
    setNotice("");
    try {
      const result = await db.rpc("cleanma_standalone_share_portal_invoice", {
        invoice: invoice.id, publish: !invoice.published,
      });
      if (result.error || result.data !== true) throw new Error("Invoice unavailable");
      await list.refetch();
      setNotice(invoice.published ? "Invoice hidden from this customer’s portal." : "Invoice shared with this customer’s portal.");
    } catch {
      setNotice("Invoice sharing could not be updated. Please refresh and try again.");
    } finally {
      setBusy(null);
    }
  }
  if (!customers.length) return null;
  return <section aria-label="Portal invoice sharing" className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5">
    <h3 className="font-semibold text-slate-950">Share invoice history</h3>
    <p className="text-sm text-slate-600">Choose which issued invoice summaries appear in a customer’s link. This does not send an invoice or collect payment.</p>
    <label className="block text-sm font-medium text-slate-900">Invoice customer
      <select value={customer} onChange={event => { setCustomer(event.target.value); setNotice(""); }}
        className="mt-1 block w-full rounded-xl border bg-white px-3 py-2" disabled={busy !== null}>
        <option value="">Select a customer</option>
        {customers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
    {customer && list.isPending && <p role="status">Loading invoices…</p>}
    {list.isError && <p role="alert">Invoices could not be loaded.</p>}
    {!!list.data?.length && <ul className="divide-y rounded-xl border px-3">{list.data.map(invoice =>
      <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <InvoiceDetails invoice={invoice} />
        <Button type="button" variant="outline" disabled={busy !== null}
          aria-label={(invoice.published ? "Hide " : "Share ") + invoice.invoice_number}
          onClick={() => void toggle(invoice)}>{invoice.published ? "Hide from portal" : "Share to portal"}</Button>
      </li>
    )}</ul>}
    {list.data?.length === 0 && <p className="text-sm text-slate-600">No issued invoices to share for this customer.</p>}
    {!!list.data?.length && <p className="text-xs text-slate-600">Showing up to 100 recent issued invoices.</p>}
    {notice && <p role="status" className="text-sm text-slate-700">{notice}</p>}
  </section>;
}

export function ExternalPortalInvoiceHistory({ token }: { token: string }) {
  const [paying,setPaying]=useState<string|null>(null);
  const [paymentNotice,setPaymentNotice]=useState("");
  const canonical = typeof window !== "undefined" &&
    (["https://cleanmaapp.com", "https://app.cleanmaapp.com"].includes(window.location.origin) || import.meta.env.DEV);
  const canonicalPortal = "https://app.cleanmaapp.com/client-portal?token=" + encodeURIComponent(token);
  const paymentOptions=useQuery({
    queryKey:["portal-invoice-payment-options",token],
    queryFn:async()=>{
      const res=await fetch("/api/standalone-billing",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"portal_invoice_payment_availability",token})});
      return res.ok&&Boolean((await res.json()).enabled);
    },retry:false, enabled:canonical,
  });
  async function pay(invoice:Invoice){
    if(paying||invoice.status==="paid")return;
    setPaying(invoice.invoice_number);setPaymentNotice("");
    try{
      const res=await fetch("/api/standalone-billing",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"portal_invoice_begin_payment",token,invoice_number:invoice.invoice_number})});
      const result=await res.json();
      if(res.ok&&typeof result.url==="string"){
        const next=new URL(result.url);
        if(next.origin!=="https://checkout.stripe.com")throw new Error("Unexpected Checkout address");
        window.location.assign(next.href);return;
      }
      if(result.blocked==="processing"){
        setPaymentNotice("Payment is being verified. Check the invoice status before trying again.");
      }else if(result.blocked==="expired"){
        setPaymentNotice("The previous checkout expired. Select Pay invoice to try again.");
      }else{
        setPaymentNotice("Online payment is unavailable. Contact your cleaning provider if you need help.");
      }
      void list.refetch();
    }catch{
      setPaymentNotice("Could not open Stripe Checkout. Contact your cleaning provider if the problem continues.");
    }finally{setPaying(null);}
  }
  const list = useQuery({
    queryKey: ["standalone-external-portal-invoices", token],
    refetchInterval: 30_000,
    queryFn: async () => {
      const result = await db.rpc("cleanma_standalone_external_portal_invoices", { access_token: token });
      if (result.error) throw result.error;
      return result.data as Invoice[] | null;
    },
  });
  if (!list.data || list.isError) return null;
  return <section aria-label="Invoice history" className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5">
    <h3 className="flex items-center gap-2 font-semibold text-slate-950"><ReceiptText className="size-5 text-blue-700" aria-hidden="true" /> Invoice history</h3>
    {list.data.length ? <>
      <p className="text-sm text-slate-600">Latest invoice summaries shared by your service provider.</p>
      <ul className="divide-y rounded-xl border px-3">{list.data.map(invoice =>
        <li key={invoice.invoice_number} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <InvoiceDetails invoice={invoice} />
          {paymentOptions.data&&invoice.status!=="paid"&&invoice.amount>=1&&invoice.amount<=999999.99&&
            <Button type="button" variant="outline" disabled={paying!==null}
              aria-label={"Pay invoice "+invoice.invoice_number} onClick={()=>void pay(invoice)}>
              <LockKeyhole className="size-4" aria-hidden="true" /> {paying===invoice.invoice_number?"Opening Stripe…":"Pay invoice"}
            </Button>}
        </li>
      )}</ul>
    </> : <p className="text-sm text-slate-600">No invoices have been shared with this portal.</p>}
    {paymentNotice&&<p role="status" className="text-sm text-slate-700">{paymentNotice}</p>}
  </section>;
}
