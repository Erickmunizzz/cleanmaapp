import { useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CalendarClock, Camera, Inbox, MessageSquarePlus, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const db = supabase as unknown as SupabaseClient;
async function interactionRpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const response = await db.rpc("cleanma_standalone_portal_" + name, args);
  if (response.error) throw response.error;
  return response.data as T;
}

const styles = {
  card: "min-w-0 space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-6",
  field: "mt-1 block w-full min-w-0 rounded-lg border bg-background px-3 py-2 text-sm",
  description: "text-sm text-muted-foreground",
  icon: "grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary",
};

const types = {
  service: { title: "Request extra cleaning", icon: MessageSquarePlus, help: "Tell the cleaning team what you need, where and when." },
  issue: { title: "Report a problem", icon: Camera, help: "Describe what needs attention. Add one photo if it helps." },
  feedback: { title: "Rate a visit", icon: Star, help: "Share a star rating and an optional comment for a completed visit." },
  reschedule: { title: "Request a new time", icon: CalendarClock, help: "Include your preferred date and time (UK time). Your current visit stays booked until the team confirms." },
  cancel: { title: "Request a cancellation", icon: CalendarClock, help: "Tell the team why you need to cancel. Your current visit stays booked until the team confirms." },
} as const;
type Action = keyof typeof types;
type Visit = { id: string; title: string; scheduled_date: string; status: string };
const ukDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });
const maxPhotoBytes = 262144;
const maxFileBytes = 10 * 1024 * 1024;

export async function prepareClientIssuePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > maxFileBytes || !file.size) {
    throw new Error("Choose a JPG, PNG or WebP image under 10 MB.");
  }
  // Re-encode to remove metadata and bound both dimensions and transfer size.
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw new Error("This image could not be opened. Choose another photo."); }
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Your browser could not prepare the photo. Try a JPG photo or submit without it.");
    for (const maxEdge of [1280, 960, 720]) {
      const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL("image/jpeg", 0.75);
      const prefix = "data:image/jpeg;base64,";
      if (jpeg.startsWith(prefix) && jpeg.length - prefix.length <= maxPhotoBytes * 4 / 3) return jpeg.slice(prefix.length);
    }
    throw new Error("The prepared photo is too large. Try a smaller image.");
  } finally { bitmap.close(); }
}

export function useStandaloneClientActions(accessToken: string) {
  return useQuery({
    queryKey: ["cleanma-client-actions-enabled", accessToken],
    queryFn: () => interactionRpc<boolean>("interaction_status", { access_token: accessToken }),
    enabled: /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(accessToken),
    refetchInterval: 30000,
    retry: false,
  });
}

export function StandaloneClientActions({ token, visits }: { token: string; visits: Visit[] }) {
  const enabled = useStandaloneClientActions(token);
  return !enabled.isError && enabled.data === true ? <ActionForm key={token} token={token} visits={visits} /> : null;
}

const errors = {
  unavailable: "This link is no longer available. Ask your cleaning provider for a new link.",
  invalid: "Check the visit and details before submitting.",
  invalid_photo: "The attachment could not be read as a small JPG. Try a different photo.",
  already_sent: "The cleaning team already has this request or feedback.",
  rate_limited: "You’ve reached the message limit. Try later or contact your cleaning team directly.",
};

function ActionForm({ token, visits }: { token: string; visits: Visit[] }) {
  const [kind, setKind] = useState<Action | null>(null);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [rating, setRating] = useState(0);
  const key = useRef<{ id: string; payload: string } | null>(null);
  const working = useRef(false);
  const upcoming = visits.filter(v => v.status === "scheduled" && Date.parse(v.scheduled_date) > Date.now());
  const completed = visits.filter(v => v.status === "completed");
  const candidates = kind === "feedback" ? completed : kind === "issue" ? visits : upcoming;
  const mandatoryVisit = kind === "feedback" || kind === "reschedule" || kind === "cancel";

  function select(next: Action) {
    setNotice("");
    setProblem("");
    setRating(0);
    key.current = null;
    setKind(next);
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working.current || !kind) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const detail = String(fields.get("detail") ?? "").trim();
    const attached = fields.get("photo");
    const visit = String(fields.get("visit") ?? "");
    if ((mandatoryVisit && !candidates.some(candidate => candidate.id === visit)) ||
      (kind === "feedback" ? !rating : detail.length < 5)) {
      setProblem(errors.invalid); return;
    }
    setPending(true); working.current = true; setProblem(""); setNotice("");
    try {
      let image: string | null;
      try { image = attached instanceof File && attached.size ? await prepareClientIssuePhoto(attached) : null; }
      catch (error) { setProblem(error instanceof Error ? error.message : errors.invalid_photo); return; }
      const payload = { kind, visit: visit || null, detail, stars: kind === "feedback" ? rating : null, photo_base64: image };
      const serialized = JSON.stringify(payload);
      if (key.current?.payload !== serialized) key.current = { id: crypto.randomUUID(), payload: serialized };
      const result = await interactionRpc<string>("submit_interaction", { access_token: token, request_key: key.current.id, ...payload });
      if (result !== "submitted") { setProblem(Object.hasOwn(errors, result) ? errors[result as keyof typeof errors] : "This message could not be sent."); return; }
      form.reset(); key.current = null; setRating(0); setKind(null);
      setNotice(kind === "feedback" ? "Thanks. Your feedback was sent." : "Sent to your cleaning team. No booking was changed.");
    } catch { setProblem("We couldn't confirm delivery. Try again to safely retry the same message."); }
    finally { setPending(false); working.current = false; }
  }
  return <section aria-labelledby="cleanma-client-actions-title" className={styles.card}>
    <div className="flex items-center gap-3">
      <span className={styles.icon}><MessageSquarePlus className="size-5" aria-hidden="true" /></span>
      <div><h2 id="cleanma-client-actions-title" className="font-semibold">How can we help?</h2>
        <p className={styles.description}>Send a message about your cleaning service.</p></div>
    </div>
    <div className="flex flex-wrap gap-2">
      {(Object.keys(types) as Action[]).filter(action =>
        action === "service" || action === "issue" || (action === "feedback" ? completed.length : upcoming.length)
      ).map(action => {
        const Icon = types[action].icon;
        return <Button key={action} type="button" variant={kind === action ? "default" : "outline"}
          aria-pressed={kind === action} disabled={pending} onClick={() => select(action)}>
          <Icon aria-hidden="true" />{types[action].title}
        </Button>;
      })}
    </div>
    {notice && <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm">{notice}</p>}
    {kind && <form key={kind} className="space-y-3 rounded-xl border bg-background p-3 sm:p-4" onSubmit={event => void send(event)}>
      <p className={styles.description}>{types[kind].help}</p>
      {kind !== "service" && (mandatoryVisit || candidates.length > 0) && <label className="block text-sm font-medium">
        {mandatoryVisit ? "Visit" : "Visit (optional)"}
        <select name="visit" className={styles.field} defaultValue="" required={mandatoryVisit} disabled={pending}>
          <option value="">{mandatoryVisit ? "Choose a visit" : "Not about a particular visit"}</option>
          {candidates.map(item => <option key={item.id} value={item.id}>
            {item.title} · {ukDate.format(new Date(item.scheduled_date))} UK time
          </option>)}
        </select>
      </label>}
      {kind === "feedback" && <fieldset disabled={pending}>
        <legend className="text-sm font-medium">Rating</legend>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map(star => <label key={star}
            className="cursor-pointer rounded-lg border p-2 text-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
            <input className="sr-only" type="radio" name="rating" value={star} checked={rating === star} onChange={() => setRating(star)} required />
            <Star aria-hidden="true" className="size-5" fill={star <= rating ? "currentColor" : "none"} />
            <span className="sr-only">{star} {star === 1 ? "star" : "stars"}</span>
          </label>)}
        </div>
      </fieldset>}
      <label className="block text-sm font-medium">{kind === "feedback" ? "Comment (optional)" : "Details"}
        <textarea name="detail" className={styles.field} rows={3} maxLength={2000}
          minLength={kind === "feedback" ? undefined : 5} required={kind !== "feedback"} disabled={pending} />
      </label>
      {kind === "issue" && <label className="block text-sm font-medium">Photo (optional)
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className={styles.field} disabled={pending} />
        <span className={styles.description}>One JPG, PNG or WebP up to 10 MB. Shared with your cleaning provider only. Avoid people and private documents.</span>
      </label>}
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Sending…" : kind === "feedback" ? "Send feedback" : "Send to cleaning team"}</Button>
    </form>}
  </section>;
}

type Item = {
  id: string; action: Action; message: string; rating: number | null; created_at: string;
  reviewed_at: string | null; has_photo: boolean; customer_name: string; visit_title: string | null;
};
export function StandaloneClientInbox({ companyId }: { companyId: string }) {
  const cache = useQueryClient();
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState<{ id: string; source: string } | null>(null);
  const key = ["cleanma-client-actions-owner", companyId];
  const result = useQuery({
    queryKey: [...key, page], retry: false, refetchInterval: 30000,
    queryFn: () => interactionRpc<Item[]>("interaction_inbox", { page_offset: page * 20 }),
  });
  async function review(id: string) {
    setBusy(id); setError("");
    try {
      if (!(await interactionRpc<boolean>("review_interaction", { item: id }))) throw new Error();
      await cache.invalidateQueries({ queryKey: key });
    } catch { setError("This item could not be marked reviewed. Try again."); }
    finally { setBusy(""); }
  }
  async function displayPhoto(id: string) {
    if (photo?.id === id) { setPhoto(null); return; }
    setPhoto(null); setBusy(id); setError("");
    try {
      const base64 = await interactionRpc<string | null>("interaction_photo", { item: id });
      if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new Error();
      setPhoto({ id, source: "data:image/jpeg;base64," + base64 });
    } catch { setError("This private photo could not be loaded."); }
    finally { setBusy(""); }
  }
  const items = Array.isArray(result.data) ? result.data : [];
  const rows = items.slice(0, 20);
  return <section id="portal-customer-inbox" aria-labelledby="cleanma-owner-inbox-title" className={styles.card + " scroll-mt-6"}>
    <div className="flex items-center gap-3">
      <span className={styles.icon}><Inbox className="size-5" aria-hidden="true" /></span>
      <div><h2 id="cleanma-owner-inbox-title" className="text-xl font-semibold">Client inbox</h2>
        <p className={styles.description}>Review requests, visit feedback and issues. Reply to customers separately; reviewing does not change a booking.</p></div>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {result.isError ? <p role="alert" className={styles.description}>The client inbox could not be loaded.</p>
      : result.isPending ? <p role="status" className={styles.description}>Loading client messages…</p>
      : !rows.length ? <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No client messages on this page.</p>
      : <ul className="grid gap-3">
        {rows.map(item => <li key={item.id} className="min-w-0 space-y-2 rounded-xl border bg-background p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <h3 className="break-words font-semibold">{types[item.action].title} · {item.customer_name}</h3>
            <span className={styles.description}>{ukDate.format(new Date(item.created_at))} UK time</span>
          </div>
          {item.visit_title && <p className={styles.description}>Visit: {item.visit_title}</p>}
          {item.rating && <p className="flex items-center gap-1 text-sm font-medium"><Star className="size-4 text-primary" aria-hidden="true" />{item.rating} out of 5 stars</p>}
          {item.message && <p className="whitespace-pre-wrap break-words text-sm">{item.message}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {item.has_photo && <Button type="button" size="sm" variant="outline" disabled={Boolean(busy)}
              onClick={() => void displayPhoto(item.id)}>{photo?.id === item.id ? "Hide photo" : "View private photo"}</Button>}
            {!item.reviewed_at ? <Button type="button" size="sm" variant="outline" disabled={Boolean(busy)}
              onClick={() => void review(item.id)}>Mark reviewed</Button> : <span className={styles.description}>Reviewed</span>}
          </div>
          {photo?.id === item.id && <img src={photo.source} alt="Photo attached to the issue" className="max-h-80 max-w-full rounded-lg object-contain" />}
        </li>)}
      </ul>}
    {(page > 0 || items.length > 20) && <div className="flex items-center gap-2">
      <Button type="button" size="sm" variant="outline" disabled={!page || Boolean(busy)} onClick={() => { setPhoto(null); setPage(page - 1); }}>Previous</Button>
      <span className={styles.description}>Page {page + 1}</span>
      <Button type="button" size="sm" variant="outline" disabled={items.length <= 20 || Boolean(busy)} onClick={() => { setPhoto(null); setPage(page + 1); }}>Next</Button>
    </div>}
  </section>;
}
