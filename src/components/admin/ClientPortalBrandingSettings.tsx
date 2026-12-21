import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { preparePortalLogo, resolvePortalBranding, type PortalBranding } from "@/lib/client-portal-branding";

const db = supabase as unknown as SupabaseClient;
const fields = "logo_data,primary_color,accent_color";
const defaultBrand = { logo_data: null, primary_color: "#2563eb", accent_color: "#0ea5e9" };

export function ClientPortalBrandingSettings({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const key = ["client-portal-branding", companyId];
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const entitlement = await db.rpc("company_has_addon", { target_company: companyId, target_addon: "branded_client_portal" });
      if (entitlement.error) throw entitlement.error;
      if (entitlement.data !== true) return { enabled: false, brand: null };
      const { data, error } = await db.from("client_portal_branding").select(fields).eq("company_id", companyId).maybeSingle();
      if (error) throw error;
      return { enabled: true, brand: resolvePortalBranding(data) };
    },
  });
  if (query.isPending) return <p role="status">Checking branding availability…</p>;
  if (query.isError) return <div className="space-y-2"><p role="alert">Portal branding settings are unavailable.</p><Button variant="outline" onClick={() => void query.refetch()}>Try again</Button></div>;
  if (!query.data.enabled) return null;
  return <BrandingEditor
    companyId={companyId}
    original={query.data.brand}
    onSaved={brand => queryClient.setQueryData(key, { enabled: true, brand })}
  />;
}

function BrandingEditor({ companyId, original, onSaved }: {
  companyId: string;
  original: PortalBranding | null;
  onSaved: (brand: PortalBranding | null) => void;
}) {
  const [draft, setDraft] = useState<PortalBranding | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const value = draft ?? original ?? defaultBrand;
  const edit = (changes: Partial<PortalBranding>) => {
    setDraft(previous => ({ ...(previous ?? value), ...changes }));
    setStatus("");
    setError("");
  };
  async function upload(file: File) {
    setBusy(true);
    setError("");
    setStatus("");
    try { edit({ logo_data: await preparePortalLogo(file) }); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "This image could not be loaded."); }
    finally { setBusy(false); }
  }
  async function persist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const parsed = resolvePortalBranding(value);
      if (!parsed) throw new Error("Enter valid portal colours.");
      const result = await db.from("client_portal_branding")
        .upsert({ company_id: companyId, ...parsed }, { onConflict: "company_id" }).select(fields).single();
      if (result.error) throw result.error;
      onSaved(resolvePortalBranding(result.data));
      setDraft(null);
      setStatus("Portal branding saved.");
    } catch { setError("Branding was not saved. Check that this add-on is still active and try again."); }
    finally { setBusy(false); }
  }
  async function reset() {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const result = await db.from("client_portal_branding").delete().eq("company_id", companyId).select("company_id").maybeSingle();
      if (result.error || !result.data) throw new Error("Branding reset not permitted");
      onSaved(null);
      setDraft(null);
      setStatus("Default portal branding restored.");
    } catch { setError("Branding was not reset. Try again."); }
    finally { setBusy(false); }
  }
  return <form className="space-y-4 rounded-xl border bg-card p-4" onSubmit={event => void persist(event)}>
    <div>
      <h2 className="font-semibold">Branded Client Portal</h2>
      <p className="text-sm text-muted-foreground">Your logo and colours appear on your company’s client portals when someone opens a valid access link. Only upload a logo you want clients to see.</p>
    </div>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <label htmlFor="portal-brand-logo" className="text-sm font-medium">Portal logo (optional)</label>
        <input id="portal-brand-logo" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full min-w-0 max-w-full text-sm" onChange={event => {
          const file = event.target.files?.[0]; event.target.value = "";
          if (file) void upload(file);
        }} />
        {value.logo_data && <div className="flex items-center gap-3">
          <img src={value.logo_data} alt="Portal logo preview" className="h-12 w-32 object-contain object-left" />
          <Button type="button" variant="outline" size="sm" onClick={() => edit({ logo_data: null })}>Remove logo</Button>
        </div>}
      </div>
      <div className="flex flex-wrap gap-4">
        <label className="grid gap-1 text-sm">Primary colour
          <input type="color" value={value.primary_color} onChange={event => edit({ primary_color: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm">Accent colour
          <input type="color" value={value.accent_color} onChange={event => edit({ accent_color: event.target.value })} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!draft}>Save branding</Button>
        {original && <Button type="button" variant="outline" onClick={() => void reset()}>Use default branding</Button>}
      </div>
    </fieldset>
    {status && <p className="text-sm" role="status">{status}</p>}
    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
  </form>;
}
