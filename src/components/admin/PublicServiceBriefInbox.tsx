import {useQuery} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {useAdminSession} from "./AdminSession";

type Brief = {
 id:string; service:"custom-reporting"|"new-website"|"website-modernisation"; email:string;
 brief:string; website:string|null; payment:"not_started"|"pending"|"paid"|"failed"|"expired"; created_at:string; paid_at:string|null;
};
const names={"custom-reporting":"Custom Reporting","new-website":"New website","website-modernisation":"Website modernisation"};
const states={not_started:"Brief received · not paid",pending:"Checkout pending",paid:"Payment confirmed",failed:"Payment failed",expired:"Checkout expired"};
const date=new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/London"});

export function PublicServiceBriefInbox() {
 const session=useAdminSession();
 const query=useQuery({
  queryKey:["cleanma-public-service-operator-inbox",session?.user.id],
  enabled:!!session?.access_token,
  queryFn:async()=>{
   const res=await fetch("/api/standalone-billing",{method:"POST",
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+session?.access_token},
    body:JSON.stringify({action:"public_service_operator_list"})});
   if(res.status===403)return null;
   if(!res.ok)throw new Error("Public service requests unavailable.");
   const data=await res.json();
   if(!Array.isArray(data.briefs))throw new Error("Public service requests unavailable.");
   return data.briefs as Brief[];
  },retry:false,staleTime:30_000,gcTime:0,
 });
 if(!session||!query.data)return null;
 return <section id="professional-service-requests" aria-labelledby="public-service-brief-heading"
   className="space-y-4 rounded-2xl border border-border bg-card p-5 text-card-foreground">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
     <h2 id="public-service-brief-heading" className="text-lg font-semibold">Professional service requests</h2>
     <p className="text-sm text-muted-foreground">Latest 100 private briefs from the public CleanMa site. Only confirmed Stripe payments are marked paid.</p>
    </div>
    <Button type="button" variant="outline" disabled={query.isFetching}
     onClick={()=>void query.refetch()}>Refresh</Button>
   </div>
   {query.isError&&<p role="alert" className="text-sm text-destructive">Could not refresh these requests.</p>}
   {!query.data.length&&<p className="text-sm text-muted-foreground">No requests yet.</p>}
   <ul className="space-y-3">{query.data.map(item=><li key={item.id} className="space-y-2 rounded-xl border border-border p-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
     <h3 className="font-semibold">{names[item.service]}</h3>
     <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{states[item.payment]}</span>
    </div>
    <p className="break-all text-sm text-muted-foreground">{item.email} · <time dateTime={item.created_at}>{date.format(new Date(item.created_at))} UK time</time></p>
    <p className="whitespace-pre-wrap break-words text-sm">{item.brief}</p>
    {item.website&&<p className="break-all text-sm text-muted-foreground">Current website: {item.website}</p>}
    <p className="break-all text-xs text-muted-foreground">Reference: {item.id}</p>
   </li>)}</ul>
 </section>;
}
