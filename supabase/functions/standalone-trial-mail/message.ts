const plans = {
  branded_client_portal: { label: "Branded Client Portal", slug: "branded-client-portal" },
  advanced_multibranch: { label: "Advanced Multi-branch", slug: "advanced-multi-branch" },
} as const;
type Sku = keyof typeof plans;
const mailbox = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const formatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long", timeStyle: "short", timeZone: "Europe/London",
});

export function welcomeMail(value: unknown, fromAddress: string, now = Date.now()) {
  if (!value || typeof value !== "object" || !mailbox.test(fromAddress)) return null;
  const { id, to, sku, endsAt } = value as { id?: unknown; to?: unknown; sku?: unknown; endsAt?: unknown };
  if (typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id) ||
      typeof to !== "string" || to.length > 254 || !mailbox.test(to) ||
      typeof sku !== "string" || !Object.hasOwn(plans, sku) ||
      typeof endsAt !== "string") return null;
  const end = Date.parse(endsAt);
  if (!Number.isFinite(end) || end <= now || end > now + 337 * 3600_000) return null;
  const { label, slug } = plans[sku as Sku];
  const url = "https://cleanmaapp.com/admin/standalone-products?extra=" + slug;
  const until = formatter.format(end) + " (UK time)";
  const subject = "Welcome to CleanMa: your " + label + " trial is active";
  const text = "Welcome to CleanMa.\n\nYour " + label + " trial runs until " + until +
    ". No card was required, and you won’t be charged when the trial ends.\n\nOpen your workspace: " + url +
    "\n\nNeed help? contact@cleanmaapp.com";
  const html = '<!doctype html><html lang="en-GB"><body style="font-family:Arial,sans-serif;color:#172033;line-height:1.55">' +
    '<p style="font-weight:bold;color:#1d4ed8">CleanMa</p><h1>Your free trial is active</h1><p>Welcome to CleanMa. Your <strong>' +
    label + '</strong> trial runs until ' + until + '.</p><p>No card was required, and you won’t be charged when the trial ends.</p><p>' +
    '<a style="color:#1d4ed8;font-weight:bold" href="' + url + '">Open your workspace</a></p>' +
    '<p>Need help? <a href="mailto:contact@cleanmaapp.com">Contact support</a>.</p></body></html>';
  return { from: { name: "CleanMa", address: fromAddress }, to: { name: "", address: to }, subject, text, html,
    messageId: "<standalone-trial-" + id + "@cleanmaapp.com>" };
}
