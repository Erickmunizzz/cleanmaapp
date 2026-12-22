import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const cleanMaPortalOrigin = "https://cleanmaapp.com";
export const portalNamePattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export function isPortalUrlName(value: string): boolean {
  return value.length >= 3 && value.length <= 48 && portalNamePattern.test(value);
}

export function PortalUrlName({ companyId }: { companyId: string }) {
  const queryKey = ["standalone-portal-url-name", companyId];
  const cache = useQueryClient();
  const name = useQuery({
    queryKey,
    retry: false,
    queryFn: async () => {
      const result = await supabase.rpc("cleanma_portal_url_name" as never);
      if (result.error) throw result.error;
      return result.data as string | null;
    },
  });
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const current = name.data ?? null;
  const value = draft ?? current ?? "";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || name.isPending || name.isError) return;
    const normalized = value.trim().toLowerCase();
    if (!isPortalUrlName(normalized)) {
      setError("Start with a letter and use 3–48 letters, numbers or single hyphens.");
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const result = await supabase.rpc("cleanma_set_portal_url_name" as never, { url_name: normalized } as never);
      if (result.error) {
        if (result.error.code === "23505") setError("That URL name is already in use. Choose another.");
        else if (result.error.code === "22023") setError("That name is reserved, invalid, or you’ve reached the limit of 10 saved names.");
        else setError("Your URL name could not be saved. Please try again.");
        return;
      }
      cache.setQueryData(queryKey, result.data as string);
      setDraft(null);
      setStatus("URL name saved. It will appear on new CleanMa links you create.");
    } catch {
      setError("Your URL name could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section aria-labelledby="branded-link-title" className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
    <h3 id="branded-link-title" className="font-semibold">Branded link on cleanmaapp.com</h3>
    <p className="text-sm text-muted-foreground">Add your business name to new private portal links without setting up DNS. The address stays on cleanmaapp.com, not on a domain you own.</p>
    {name.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading URL name…</p>
      : name.isError ? <div className="space-y-2">
          <p role="alert" className="text-sm text-muted-foreground">The URL-name settings could not be loaded.</p>
          <Button type="button" variant="outline" onClick={() => void name.refetch()}>Try again</Button>
        </div>
      : <form className="space-y-3" onSubmit={event => void save(event)}>
        <label className="grid gap-1 text-sm font-medium" htmlFor="portal-url-name">
          URL name
          <Input id="portal-url-name" value={value} required minLength={3} maxLength={48}
            autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="e.g. maple-cleaning"
            aria-describedby="portal-url-name-help" disabled={busy} onChange={event => {
              setDraft(event.target.value);
              setError("");
              setStatus("");
            }} />
        </label>
        <p id="portal-url-name-help" className="text-sm text-muted-foreground">Use your company’s name. Changing it only affects new links. Previously shared links still keep their original URL name and expiry, and can still be revoked.</p>
        {current && <p className="break-all text-sm text-muted-foreground">Your current link prefix: <code>cleanmaapp.com/client-portal?brand={current}</code></p>}
        <Button type="submit" disabled={busy || !value.trim() || value.trim().toLowerCase() === current}>
          {busy ? "Saving…" : "Save URL name"}
        </Button>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        {status && <p className="text-sm text-muted-foreground" role="status">{status}</p>}
      </form>}
  </section>;
}
