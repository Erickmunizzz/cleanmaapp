import { PortalVisitAcknowledgments } from "./PortalSignatureDomain";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAdminSession } from "./AdminSession";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { resolvePortalBranding } from "@/lib/client-portal-branding";
import { isPortalUrlName } from "./PortalUrlName";
import { StandaloneClientActions, useStandaloneClientActions } from "./StandaloneClientInteractions";
import { PortalDeliveryVisits } from "./PortalDeliveryVisits";
import { PortalMonthlyReport } from "./PortalMonthlyReport";
import { ExternalPortalInvoiceHistory } from "./PortalInvoiceHistory";
import { ClientPortalDocuments } from "./PortalDocumentCentre";
import { ClientPortalVisitPhotos } from "./PortalVisitPhotos";
const db = supabase as unknown as SupabaseClient;
type Event = { id:string; created_at:string; entity:string; action:string; record_id:string; actor_id:string|null; changed_fields:string[] };
type PortalLink = { id:string; client_id:string; token:string; expires_at:string; revoked_at:string|null };
function useCompany() {
 const session=useAdminSession();
 return useQuery({queryKey:["operational-company",session?.user.id],enabled:!!session,queryFn:async()=>{const r=await supabase.from("profiles").select("company_id,role,is_active").eq("id",session!.user.id).single();if(r.error)throw r.error;if(r.data.role!=="owner"||!r.data.is_active)throw Error("Owner access required");return r.data.company_id;}});
}
function useLive(company:string|undefined,table:string) {
 const client=useQueryClient();
 useEffect(()=>{if(!company)return;const ch=supabase.channel(`${table}-${company}`).on("postgres_changes",{event:"*",schema:"public",table,filter:`company_id=eq.${company}`},()=>{void client.invalidateQueries({queryKey:[table,company]});}).subscribe();return()=>{void supabase.removeChannel(ch);};},[company,table,client]);
}
export function OperationalHistory(){
 const company=useCompany();const [page,setPage]=useState(0);useLive(company.data,"activity_events");
 const rows=useQuery({queryKey:["activity_events",company.data,page],enabled:!!company.data,queryFn:async()=>{const r=await db.from("activity_events").select("*").eq("company_id",company.data).order("created_at",{ascending:false}).order("id").range(page*30,page*30+29);if(r.error)throw r.error;return r.data as Event[];}});
 return <div className="space-y-5"><h1 className="text-[28px] font-bold">Event Log</h1><p className="text-sm text-muted-foreground">Activity recorded since audit logging was enabled. Automated operations have no user ID.</p>{(company.isError||rows.isError)?<p role="alert">History could not be loaded.</p>:rows.isPending?<p role="status">Loading history…</p>:<div className="overflow-x-auto rounded-xl border bg-card"><table className="w-full text-left text-sm"><thead><tr>{["Time","Record","Action","Actor","Changed fields"].map(h=><th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{rows.data.map(r=><tr className="border-t" key={r.id}><td className="p-3">{new Date(r.created_at).toLocaleString("en-GB")}</td><td className="p-3">{r.entity}<span className="block text-xs text-muted-foreground">{r.record_id}</span></td><td className="p-3">{r.action}</td><td className="p-3 break-all">{r.actor_id||"System"}</td><td className="p-3">{r.changed_fields.join(", ")||"—"}</td></tr>)}</tbody></table>{!rows.data.length&&<p className="p-10 text-center text-muted-foreground">No activity recorded yet. New changes will appear here.</p>}</div>}<div className="flex gap-2"><Button variant="outline" disabled={!page} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button variant="outline" disabled={(rows.data?.length||0)<30} onClick={()=>setPage(p=>p+1)}>Next</Button></div></div>;
}
export function ClientPortalAdmin(){
 const company=useCompany();const client=useQueryClient();const [selected,setSelected]=useState("");const [busy,setBusy]=useState(false);const [newUrl,setNewUrl]=useState("");useLive(company.data,"client_portal_links");
 const customers=useQuery({queryKey:["portal-customers",company.data],enabled:!!company.data,queryFn:async()=>{const r=await supabase.from("clients").select("id,name").eq("company_id",company.data!).order("name").limit(1000);if(r.error)throw r.error;return r.data;}});
 const links=useQuery({queryKey:["client_portal_links",company.data],enabled:!!company.data,queryFn:async()=>{const r=await db.from("client_portal_links").select("id,client_id,token,expires_at,revoked_at").eq("company_id",company.data).order("created_at",{ascending:false}).order("id").limit(100);if(r.error)throw r.error;return r.data as PortalLink[];}});
 async function create(){setBusy(true);try{const r=await db.from("client_portal_links").insert({company_id:company.data,client_id:selected}).select("token").single();if(r.error)throw r.error;setNewUrl(`${location.origin}/client-portal?token=${r.data.token}`);await client.invalidateQueries({queryKey:["client_portal_links",company.data]});}catch{toast.error("Portal access could not be created.");}finally{setBusy(false);}}
 async function revoke(id:string){const r=await db.from("client_portal_links").delete().eq("id",id).eq("company_id",company.data);if(r.error)toast.error("Access could not be revoked.");else await client.invalidateQueries({queryKey:["client_portal_links",company.data]});}
 return <div className="space-y-5"><h1 className="text-[28px] font-bold">Client Portal</h1><p className="text-sm text-muted-foreground">Read-only customer access to their own jobs. Links expire after 7 days. Share privately: anyone with the link can view these records.</p>{company.isError||customers.isError||links.isError?<p role="alert">Portal settings could not be loaded.</p>:customers.isPending||links.isPending?<p role="status">Loading customers…</p>:<><div className="flex flex-wrap gap-3"><select aria-label="Customer" className="rounded-xl border bg-card p-2" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select a customer</option>{customers.data.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><Button disabled={!selected||busy} onClick={()=>void create()}>Create access link</Button></div>{!customers.data.length&&<p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">No customers yet. Add a customer before creating portal access.</p>}{newUrl&&<div className="rounded-xl border bg-card p-4"><label className="text-sm">New portal link<input readOnly aria-label="New portal link" className="mt-2 w-full rounded border p-2" value={newUrl}/></label></div>}{links.data.map(l=><div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"><div>{customers.data.find(c=>c.id===l.client_id)?.name||"Customer"}<p className="text-xs text-muted-foreground">Expires {new Date(l.expires_at).toLocaleString("en-GB")}</p></div><Button variant="outline" onClick={()=>void revoke(l.id)}>Revoke access</Button></div>)}</>}</div>;
}
export function ExternalClientPortal({ token, brand: urlName = null }: { token: string; brand?: string | null }) {
  const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)
    && (urlName === null || isPortalUrlName(urlName));
  const result = useQuery({
    queryKey: ["external-client-portal", token, urlName],
    enabled: valid,
    refetchInterval: 30000,
    queryFn: async () => {
      const response = urlName === null
        ? await db.rpc("read_client_portal", { access_token: token })
        : await db.rpc("cleanma_read_named_portal", { access_token: token, url_name: urlName });
      if (response.error) throw response.error;
      return response.data as {
        customer: string;
        jobs: { id: string; title: string; scheduled_date: string; status: string }[];
        branding?: unknown;
      } | null;
    },
  });
  // A wrong or unverified URL name must not activate secondary guest RPCs.
  const workspaceToken = valid && (urlName === null || (!result.isError && result.data)) ? token : "";
  const context = useStandaloneClientActions(workspaceToken);
  const brandedWorkspace = !context.isError && context.data === true;
  const brand = valid && !result.isError ? resolvePortalBranding(result.data?.branding) : null;
  return <main className="mx-auto max-w-3xl space-y-5 p-6">
    {brand ? <header className="relative overflow-hidden rounded-xl border bg-card p-5" style={{ borderTop: `4px solid ${brand.primary_color}` }}>
      <span aria-hidden="true" className="absolute bottom-0 right-0 h-1 w-24" style={{ backgroundColor: brand.accent_color }} />
      {brand.logo_data && <img src={brand.logo_data} alt="Service provider logo" className="mb-3 h-14 max-w-48 object-contain object-left" />}
      <h1 className="text-2xl font-bold">Client Portal</h1>
    </header> : <h1 className="text-2xl font-bold">CleanMa · Client Portal</h1>}
    {!valid ? <p>Invalid access link.</p> : result.isPending ? <p role="status">Loading your jobs…</p>
      : result.isError ? <p role="alert">Portal could not be loaded.</p>
      : !result.data ? <p>This link is invalid, expired or revoked. Contact your service provider.</p>
      : <>
        <h2 className="text-xl">{result.data.customer}</h2>
        {brandedWorkspace ? <>
          <StandaloneClientActions token={token} visits={result.data.jobs} />
          <PortalDeliveryVisits key={token} token={token} jobs={result.data.jobs}
            customer={result.data.customer} brandColour={brand?.primary_color} />
          <ClientPortalVisitPhotos key={token+"-photos"} token={token} visits={result.data.jobs} />
          {import.meta.env["VITE_CLEANMA_PORTAL_ACKNOWLEDGMENTS_ENABLED"] === "true" && <PortalVisitAcknowledgments key={token+"-signatures"} token={token} visits={result.data.jobs} />}
          <PortalMonthlyReport key={token+"-report"} token={token} branding={result.data.branding} />
          <ExternalPortalInvoiceHistory token={token} />
          <ClientPortalDocuments key={token+"-documents"} token={token} />
        </> : <>
        {!result.data.jobs.length && <p className="rounded-xl border p-8 text-center text-muted-foreground">No jobs scheduled yet.</p>}
        {result.data.jobs.map(job => <article key={job.id} className="rounded-xl border bg-card p-4">
          <h3 className="font-semibold">{job.title}</h3>
          <p className="text-sm text-muted-foreground">{new Date(job.scheduled_date).toLocaleString("en-GB")} · {job.status.replaceAll("_", " ")}</p>
        </article>)}
        </>}
      </>}
  </main>;
}
