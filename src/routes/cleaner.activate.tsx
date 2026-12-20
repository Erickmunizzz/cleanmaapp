import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CleanerLocalePicker, useCleanerLocale } from "@/funcionario/CleanerLocale";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/cleaner/activate")({
  head: () => ({ meta: [
    { title: "Set your Cleaner password | CleanMa" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ] }),
  component: CleanerActivation,
});

function CleanerActivation() {
  const { locale, t } = useCleanerLocale();
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (value && /^[A-Za-z0-9_-]{43}$/.test(value)) setToken(value);
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
    setReady(true);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy || done) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmation = String(form.get("confirmation") ?? "");
    if (password !== confirmation) return setMessage("The passwords must match.");
    setMessage("");
    setBusy(true);
    let activated = false;
    try {
      const response = await fetch("/api/cleaner-activate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer",
        body: JSON.stringify({ token, password, confirmation }),
      });
      const result = await response.json() as { status?: string; email?: string; profile?: string; error?: string };
      if (!response.ok || result.status !== "activated" || !result.email) {
        setMessage(result.error ?? "Unable to confirm activation. Try signing in, or contact your manager.");
        return;
      }
      setToken(null);
      setDone(true);
      activated = true;
      const { data, error } = await supabase.auth.signInWithPassword({ email: result.email, password });
      if (error || data.user?.id !== result.profile) {
        setMessage("Your password was saved. Sign in to CleanMa with your email and new password.");
        return;
      }
      window.location.replace("/cleaner.html");
    } catch {
      setMessage(activated ? "Your password was saved. Please sign in below." : "Unable to confirm activation. Try signing in, or reopen your invitation and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main lang={locale} className="grid min-h-screen place-items-center bg-background px-4">
    <section className="w-full max-w-md space-y-4 rounded-xl border bg-card p-6 text-card-foreground">
      <img src="/pwa/icon-192.png" width={48} height={48} alt="CleanMa" />
      <h1 className="text-2xl font-bold">{t("Set your Cleaner password")}</h1>
      <CleanerLocalePicker />
      {!ready && <p>{t("Opening your invitation…")}</p>}
      {ready && !token && !done && <p>{t("Open the original invitation email, or ask your manager for a new link.")}</p>}
      {token && !done && <form method="post" onSubmit={submit} className="space-y-4">
        <label className="block space-y-1">
          <span>{t("New password (at least 10 characters)")}</span>
          <input className="block w-full rounded-md border bg-background p-2" type="password" name="password" autoComplete="new-password" minLength={10} maxLength={72} required />
        </label>
        <label className="block space-y-1">
          <span>{t("Confirm password")}</span>
          <input className="block w-full rounded-md border bg-background p-2" type="password" name="confirmation" autoComplete="new-password" minLength={10} maxLength={72} required />
        </label>
        <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60">
          {busy ? t("Saving…") : t("Set my password")}
        </button>
      </form>}
      {message && <p role="status">{t(message)}</p>}
      <a href="/cleaner/login" className="text-sm underline">{t("Go to Cleaner sign-in")}</a>
    </section>
  </main>;
}
