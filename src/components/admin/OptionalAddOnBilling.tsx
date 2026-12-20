import { useEffect, useState } from "react";
import { paymentApi } from "@/lib/payment-api";

const titles = {
  branded_client_portal: "Branded Client Portal",
  advanced_multibranch: "Advanced Multi-branch & Team Management",
};
type AddOn = {
  id: keyof typeof titles;
  amount: number;
  maximum: number;
  quantity: number;
  state: "available" | "pending" | "active" | "past_due";
};
type Options = { enabled: boolean; addOns: AddOn[] };
const pounds = (value: number) => new Intl.NumberFormat("en-GB", {
  style: "currency", currency: "GBP", maximumFractionDigits: 2,
}).format(value / 100);

export function OptionalAddOnBilling() {
  const [options, setOptions] = useState<Options | null>(null);
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [returned, setReturned] = useState(false);

  useEffect(() => {
    let current = true;
    setReturned(new URLSearchParams(location.search).get("addon_checkout") === "returned");
    void paymentApi<Options>({ action: "addon-billing-options" })
      .then(value => { if (current) setOptions(value); })
      .catch(() => { if (current) setOptions(null); });
    return () => { current = false; };
  }, [refresh]);

  async function buy(addOn: AddOn) {
    if (busy || addOn.state !== "available") return;
    const quantity = addOn.id === "branded_client_portal" ? 1 : count;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > addOn.maximum) return;
    setBusy(addOn.id);
    setMessage("");
    try {
      const { url } = await paymentApi({ action: "addon-checkout", addon: addOn.id, quantity });
      const checkout = new URL(url);
      if (checkout.origin !== "https://checkout.stripe.com" || checkout.username || checkout.password) {
        throw new Error("Stripe Checkout could not be opened safely.");
      }
      window.location.assign(checkout.href);
    } catch (reason) {
      setBusy("");
      const code = reason instanceof Error ? reason.message : "";
      setMessage(code === "ADDON_CHECKOUT_PENDING" || code === "ADDON_SUBSCRIPTION_EXISTS"
        ? "There is an existing payment or Checkout for this extra. Check the status before trying again."
        : "Checkout is unavailable. Please try again or contact CleanMa.");
      setRefresh(value => value + 1);
    }
  }

  if (!options?.enabled) return null;

  return (
    <section id="optional-extras" aria-labelledby="optional-billing-title" className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <h2 id="optional-billing-title" className="text-xl font-semibold">Optional extras</h2>
      <p className="mt-1 text-sm text-slate-600">Billed monthly in GBP, separately from your CleanMa plan.</p>
      {returned && <p role="status" className="mt-3 text-sm text-slate-700">Back from Stripe. Check the add-on status below before paying again. A return from Checkout is not payment confirmation.</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {options.addOns.filter(a => Object.hasOwn(titles,a.id)).map(addOn => (
          <article key={addOn.id} className="rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold">{titles[addOn.id]}</h3>
            <p className="mt-1 text-sm">{pounds(addOn.amount)} per month{addOn.id === "advanced_multibranch" ? " per additional branch" : ""}</p>
            {addOn.state === "available" && addOn.id === "advanced_multibranch" && (
              <label className="mt-3 block text-sm">Additional branches
                <input type="number" min={1} max={addOn.maximum} step={1} value={count}
                  disabled={!!busy} onChange={event => setCount(event.currentTarget.value === "" ? 0 : Number(event.currentTarget.value))}
                  className="ml-2 w-20 rounded-md border border-slate-300 px-2 py-1" />
              </label>
            )}
            {addOn.state === "available" ? (
              <button type="button" onClick={() => void buy(addOn)} disabled={!!busy || (addOn.id === "advanced_multibranch" && (!Number.isInteger(count) || count < 1 || count > addOn.maximum))}
                className="mt-3 min-h-11 rounded-md bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-50">
                {busy === addOn.id ? "Opening Stripe…" : `Continue to Stripe: ${titles[addOn.id]}`}
              </button>
            ) : (
              <p className="mt-3 text-sm font-medium">{addOn.state === "active" ? `Active · ${addOn.quantity}` :
                addOn.state === "past_due" ? "Payment overdue" : "Payment confirmation pending"}</p>
            )}
          </article>
        ))}
      </div>
      {message && <p role="alert" className="mt-3 text-sm text-red-700">{message}</p>}
      <button type="button" onClick={() => setRefresh(value => value + 1)} className="mt-4 min-h-11 text-sm underline">Check add-on status</button>
    </section>
  );
}
