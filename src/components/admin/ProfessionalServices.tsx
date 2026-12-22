import { useId, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChartNoAxesCombined, Globe2, LockKeyhole, PanelsTopLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const services = [
  {
    key: "custom-reporting",
    title: "Custom Reporting",
    icon: ChartNoAxesCombined,
    summary: "Request a report designed around the information your business or clients need.",
    label: "What should your report show?",
    prompt: "For example: service completion by site, missed visits, weekly hours, who receives the report and the format you need.",
    button: "Pay for custom reporting",
  },
  {
    key: "new-website",
    title: "New website",
    icon: Globe2,
    summary: "Commission a website for your cleaning business, starting with a brief.",
    label: "What would you like on your new website?",
    prompt: "For example: navy and white colours, my existing logo, a services page, reviews and a quote form.",
    button: "Pay for a new website",
  },
  {
    key: "website-modernisation",
    title: "Website modernisation",
    icon: PanelsTopLeft,
    summary: "Refresh your existing website while keeping the parts that work.",
    label: "What should we update or keep?",
    prompt: "For example: keep my logo and service pages; improve the mobile layout, colours and booking form.",
    button: "Pay for website modernisation",
  },
] as const;

type Service = typeof services[number];
type ServiceKey = Service["key"];
type Prices = Partial<Record<ServiceKey, number>>;
const pound = new Intl.NumberFormat("en-GB", {style:"currency", currency:"GBP"});
const paymentOrigin = "https://checkout.stripe.com";

async function serviceRequest(accessToken: string, data: Record<string, string | number | null>) {
  const response = await fetch("/api/standalone-billing", {
    method:"POST", headers:{"Content-Type":"application/json",Authorization:"Bearer "+accessToken},
    body:JSON.stringify(data),
  });
  const payload = await response.json();
  return {response,payload};
}

export function ProfessionalServices({accessToken,companyId}: {accessToken:string;companyId:string}) {
  const [choice,setChoice] = useState<ServiceKey|null>(null);
  const prices = useQuery({queryKey:["professional-service-prices",companyId], queryFn:async ()=>{
    const {response,payload}=await serviceRequest(accessToken,{action:"professional_service_prices"});
    if(!response.ok||!payload.prices)throw new Error("Service prices are unavailable.");
    return payload.prices as Prices;
  },retry:false,staleTime:60_000});
  const selected=services.find(service=>service.key===choice);
  const returned=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("service_checkout")==="returned";
  return <section id="professional-services" aria-labelledby="professional-services-title" className="scroll-mt-6 space-y-5 rounded-3xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-7">
    <div className="space-y-2">
      <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">Optional paid services</span>
      <h2 id="professional-services-title" className="pt-1 text-2xl font-semibold tracking-tight">Professional services</h2>
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Custom work for your business, billed separately from the Client Portal. Choose a service and tell us what you need before you can pay.</p>
    </div>
    {returned&&<p role="status" className="rounded-xl border border-border bg-muted p-3 text-sm">You’ve returned from Stripe. This page does not confirm payment. Check your Stripe receipt before paying again.</p>}
    <div className="grid gap-3 md:grid-cols-3">
      {services.map(item=><article key={item.key} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border p-4">
        <item.icon className="size-5 text-primary" aria-hidden="true" />
        <h3 className="font-semibold">{item.title}</h3>
        <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{item.summary}</p>
        <Button type="button" variant={item.key===choice?"default":"outline"} aria-pressed={item.key===choice}
          className="min-h-11 justify-between whitespace-normal" onClick={()=>setChoice(item.key)}>
          Open brief <ArrowUpRight className="size-4" aria-hidden="true" />
          <span className="sr-only"> for {item.title}</span>
        </Button>
      </article>)}
    </div>
    {selected&&<ServiceBrief key={selected.key} service={selected} price={prices.data?.[selected.key]}
      pricesLoading={prices.isPending} pricesError={prices.isError} refreshPrice={()=>void prices.refetch()}
      companyId={companyId} accessToken={accessToken}/>}
  </section>;
}

function ServiceBrief({service,price,pricesLoading,pricesError,refreshPrice,companyId,accessToken}:{
 service:Service;price:number|undefined;pricesLoading:boolean;pricesError:boolean;refreshPrice:()=>void;companyId:string;accessToken:string;
}) {
  const id=useId();
  const [brief,setBrief]=useState("");
  const [website,setWebsite]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [canStartNew,setCanStartNew]=useState(false);
  const key="cleanma-service-request:"+companyId+":"+service.key;
  const available=Number.isSafeInteger(price)&&Number(price)>0;
  const showWebsite=service.key==="website-modernisation";
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!available||busy)return;
    const details=brief.trim();
    if(details.length<20||details.length>1150){setMessage("Enter a brief between 20 and 1,150 characters.");return;}
    let url:string|null=null;
    if(showWebsite){
      try{
        const parsed=new URL(website.trim());
        if(!["https:","http:"].includes(parsed.protocol)||!parsed.hostname.includes(".")||parsed.username||
           parsed.password||parsed.search||parsed.hash)throw new Error();
        url=parsed.href;
      }catch{setMessage("Enter your public website URL without passwords or tracking parameters.");return;}
    }
    setBusy(true);setMessage("");setCanStartNew(false);
    try{
      let requestId=window.sessionStorage.getItem(key);
      if(!requestId){requestId=crypto.randomUUID();window.sessionStorage.setItem(key,requestId);}
      const {response,payload}=await serviceRequest(accessToken,{
        action:"professional_service_checkout",service:service.key,brief:details,website:url,amount:Number(price),requestId,
      });
      if(response.ok&&typeof payload.url==="string"){
        const checkout=new URL(payload.url);
        if(checkout.origin!==paymentOrigin)throw new Error();
        window.location.assign(checkout.href);
        return;
      }
      if(payload.blocked==="expired"||payload.blocked==="failed"){
        window.sessionStorage.removeItem(key);
        setMessage("The previous checkout is closed. You can now try again.");
      }else if(payload.blocked==="paid"){
        setMessage("This request was already paid. Check your receipt before placing another order.");
        setCanStartNew(true);
      }else if(payload.error==="SERVICE_PRICE_CHANGED"){
        refreshPrice();setMessage("The price changed. Review the updated total before continuing.");
      }else if(payload.error==="SERVICE_BRIEF_CONFLICT"){
        setMessage("A checkout is already open. Resume it with the original brief or wait for it to expire before changing the request.");
      }else if(response.status===401){
        setMessage("Sign in with your verified owner email to continue.");
      }else{
        setMessage("Checkout isn’t ready. No payment was taken here. Try again later.");
      }
    }catch{setMessage("Couldn’t open Stripe. No payment was taken here.");}
    finally{setBusy(false);}
  }
  return <form onSubmit={submit} aria-labelledby={id+"-title"} className="min-w-0 space-y-4 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 id={id+"-title"} className="font-semibold">{service.title} brief</h3>
      {available&&<span className="font-semibold">{pound.format(Number(price)/100)} <span className="text-sm font-normal text-muted-foreground">one-off</span></span>}
    </div>
    {showWebsite&&<label className="block space-y-1 text-sm font-medium">
      <span>Current website URL (required)</span>
      <Input value={website} type="url" onChange={e=>setWebsite(e.target.value)} required maxLength={254}
        placeholder="https://yourcompany.co.uk" className="bg-background" />
    </label>}
    <label htmlFor={id+"-brief"} className="block text-sm font-medium">{service.label} (required)</label>
    <Textarea id={id+"-brief"} value={brief} onChange={e=>setBrief(e.target.value)} required minLength={20} maxLength={1150}
      rows={5} className="bg-background" placeholder={service.prompt} aria-describedby={id+"-hint"} />
    <p className="text-xs leading-relaxed text-muted-foreground" id={id+"-hint"}>
      20–1,150 characters. Don’t include passwords, payment details or private client information.
    </p>
    {message&&<p className="text-sm text-destructive" role="alert">{message}</p>}
    {canStartNew&&<Button type="button" variant="outline" onClick={()=>{
      window.sessionStorage.removeItem(key);setCanStartNew(false);setBrief("");setWebsite("");setMessage("");
    }}>Start a separate request</Button>}
    {!available&&<p role="status" className="text-sm text-muted-foreground">{pricesLoading?"Checking availability…":
      pricesError?"Service prices could not be checked. Payment is unavailable.":"Payment is not available for this service yet."}</p>}
    <Button type="submit" disabled={busy||!available||canStartNew} className="min-h-11 whitespace-normal">
      <LockKeyhole className="size-4" aria-hidden="true" /> {busy?"Opening Stripe…":service.button}
    </Button>
  </form>;
}
