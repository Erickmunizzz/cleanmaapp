import { createFileRoute } from "@tanstack/react-router";
import { ExternalClientPortal } from "@/components/admin/PortalAndHistory";
export const Route=createFileRoute("/client-portal")({validateSearch:(s:Record<string,unknown>)=>({token:typeof s['token']==="string"?s['token']:"",brand:Object.hasOwn(s,"brand")?(typeof s["brand"]==="string"?s["brand"]:""):null}),head:()=>({meta:[{title:"Client Portal — CleanMa"},{name:"robots",content:"noindex,nofollow"},{name:"referrer",content:"no-referrer"}]}),component:Page});
function Page(){const {token,brand}=Route.useSearch();return <ExternalClientPortal token={token} brand={brand}/>;}
