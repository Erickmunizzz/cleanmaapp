// Deploy on a dedicated TLS ingress, never on the main app/API router.
const appOrigin = "https://app.cleanmaapp.com";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const hostRx = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}[a-z]{2,63}$/;
const reserved = /(?:^|\.)(?:cleanmaapp\.(?:com|online|store)|vercel\.app|supabase\.co|localhost|internal|local)$/;
export const validCustomHost = host => typeof host === 'string' && host.length <= 253 && hostRx.test(host) && !reserved.test(host);
const assetPath = /^\/assets\/[a-zA-Z0-9][a-zA-Z0-9._-]{1,170}\.(?:m?js|css|woff2?|otf|ttf|svg|png|jpe?g|webp|ico)$/;
const publicIcon = /^\/(?:favicon\.(?:ico|png)|cleanma-logo\.png)$/;
const assetTypes = /^(?:text\/(?:javascript|css)|application\/(?:javascript|font-woff|octet-stream)|font\/(?:woff2?|ttf|otf)|image\/(?:svg\+xml|png|jpeg|webp|x-icon|vnd.microsoft.icon))(?:;|$)/;
const noStore = { "cache-control":"private, no-store", "referrer-policy":"no-referrer", "x-robots-tag":"noindex, nofollow", "x-content-type-options":"nosniff", "x-frame-options":"DENY", "content-security-policy":"frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'" };
const stop = (status=404) => new Response(status===503?"Portal temporarily unavailable.":"Portal link not available.",{status,headers:{...noStore,"content-type":"text/plain; charset=utf-8"}});
function serviceAddress(value) {
  try {
    const url = new URL(value);
    return /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url.origin) && url.href===url.origin+'/' ? url.origin : null;
  } catch { return null; }
}
export function createPortalDomainGateway(env,{fetcher=fetch}={}) {
  const database=serviceAddress(env.CLEANMA_PORTAL_SUPABASE_URL);
  const key=env.CLEANMA_PORTAL_SUPABASE_PUBLISHABLE_KEY;
  return async request=>{
    if(env.CLEANMA_CUSTOM_PORTAL_DOMAINS_ENABLED!=="true" || !database || typeof key!=="string" || !key.startsWith("sb_publishable_")) return stop();
    const url=new URL(request.url);
    // Ingress, not x-forwarded-host or any caller-supplied tenant identifier,
    // supplies the connection's request authority and verifies TLS.
    if(url.protocol!=="https:" || url.port || !validCustomHost(url.hostname) ||
       (request.method!=="GET" && request.method!=="HEAD")) return stop();
    const asset=assetPath.test(url.pathname)||publicIcon.test(url.pathname);
    if(asset && url.search) return stop();
    const target=new URL(url.pathname,appOrigin);
    try {
      if(!asset) {
        if(url.pathname!=="/client-portal") return stop();
        const token=url.searchParams.get("token");
        if(!token || !uuid.test(token) || [...url.searchParams.keys()].join(",")!=="token") return stop();
        const allowed=await fetcher(database+"/rest/v1/rpc/cleanma_portal_domain_allows",{
          method:"POST",headers:{apikey:key,"content-type":"application/json"},
          body:JSON.stringify({p_hostname:url.hostname,p_token:token}),redirect:"error",signal:AbortSignal.timeout(4000),
        });
        if(!allowed.ok) return stop(503);
        if(await allowed.json()!==true) return stop();
        target.searchParams.set("token",token);
      }
      const upstream=await fetcher(target,{method:request.method,redirect:"error",signal:AbortSignal.timeout(8000)});
      if(!upstream.ok) return stop(upstream.status===404?404:503);
      const type=upstream.headers.get("content-type") ?? "";
      if(asset?!assetTypes.test(type):!/^text\/html(?:;|$)/.test(type)) return stop(503);
      // Do not propagate cookies, refresh, credentials, location, upstream CSP
      // relaxations, host, origin, language headers, or referrer.
      const headers=new Headers({...noStore,"content-type":type});
      if(asset && assetPath.test(url.pathname)) headers.set("cache-control","public, max-age=3600");
      return new Response(upstream.body,{status:200,headers});
    } catch {return stop(503);}
  };
}
export default {fetch(request,env){return createPortalDomainGateway(env)(request);}};
