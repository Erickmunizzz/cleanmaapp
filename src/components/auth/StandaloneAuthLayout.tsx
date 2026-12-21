import { ArrowLeft, ArrowRight, Building2, Check, ClipboardCheck, MailCheck, ShieldCheck } from "lucide-react";
import type { FormEventHandler } from "react";
import { PasswordRecoveryLink } from "@/components/auth/PasswordRecovery";
import { AuthLegalFooter } from "@/components/legal/LegalDocuments";
import type { StandaloneExtra } from "@/lib/owner-signup";

const plans = {
  "branded-client-portal": {
    name: "Branded Client Portal",
    value: "Give clients a place to see scheduled and completed visits, with your logo and colours.",
    price: "£29/month after the trial",
    Icon: ClipboardCheck,
  },
  "advanced-multi-branch": {
    name: "Advanced Multi-branch",
    value: "Give branch managers their own schedules and keep an overview of every branch.",
    price: "£39/month per additional branch after the trial",
    Icon: Building2,
  },
} as const;
const steps = ["Create your account", "Confirm your email", "Start your free trial"] as const;
const focus = "focus-visible:outline-2 focus-visible:outline-offset-4";
const field = "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 shadow-xs outline-none placeholder:text-slate-500 focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

type Props = {
  plan: StandaloneExtra;
  mode: "signin" | "signup";
  email: string;
  password: string;
  remember: boolean;
  busy: boolean;
  awaitingConfirmation: boolean;
  error: string;
  onEmail: (email: string) => void;
  onPassword: (password: string) => void;
  onRemember: (remember: boolean) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onSwitchMode: () => void;
};

function TrialSteps({ className, dark = false }: { className: string; dark?: boolean }) {
  return <ol aria-label="How to start your trial" className={className}>
    {steps.map((step, index) => (
      <li key={step} className="flex items-start gap-2 text-sm font-medium">
        <span className={"flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold " +
          (dark ? "bg-white/15 text-white" : "bg-blue-100 text-blue-900")} aria-hidden="true">{index + 1}</span>
        <span className="pt-0.5">{step}</span>
      </li>
    ))}
  </ol>;
}

export function StandaloneAuthLayout(props: Props) {
  const {name, value, price, Icon}=plans[props.plan];
  const signingUp=props.mode==="signup";
  return (
    <div lang="en-GB" className="min-h-svh bg-[#f3f7fc] text-slate-950">
      <header className="border-b border-blue-100/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <a href="https://cleanmaapp.com/" aria-label="CleanMa home" className={"inline-flex min-h-10 min-w-0 items-center gap-2 rounded-md font-bold text-slate-950 " + focus + " outline-blue-700"}>
            <img src="/cleanma-logo.png" alt="" className="h-7 w-10 shrink-0 rounded-sm object-contain" />
            <span>CleanMa</span>
          </a>
          <a href="https://cleanmaapp.com/#standalone-plans" className={"inline-flex min-h-10 items-center gap-1.5 rounded-md text-sm font-semibold text-blue-800 hover:text-slate-950 " + focus + " outline-blue-700"}>
            <ArrowLeft className="size-4 shrink-0" aria-hidden="true" /> Back to plans
          </a>
        </div>
      </header>

      <main aria-labelledby="standalone-auth-product" className="mx-auto grid max-w-6xl items-stretch gap-3 px-3 py-4 sm:px-6 sm:py-8 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[1.06fr_1fr] lg:gap-6 lg:py-10">
        <section className="relative isolate overflow-hidden rounded-2xl bg-[#112956] px-4 py-4 text-white shadow-sm sm:rounded-3xl sm:px-7 lg:flex lg:flex-col lg:justify-center lg:px-10 lg:py-10" aria-label="Selected plan">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 -z-10 size-80 rounded-full border border-white/15 bg-blue-400/15 blur-sm" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -left-28 -z-10 size-96 rounded-full bg-blue-600/25 blur-3xl" />
          <div className="flex items-center gap-2 lg:flex-col lg:items-start lg:gap-5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 lg:size-14 lg:rounded-2xl">
              <Icon className="size-4 lg:size-7" aria-hidden="true" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-blue-100 lg:text-sm">14-day free trial</span>
          </div>
          <h1 id="standalone-auth-product" className="mt-2.5 text-[1.35rem] font-bold leading-tight tracking-tight sm:text-3xl lg:mt-3 lg:text-5xl">{name}</h1>
          <p className="mt-3 hidden max-w-sm text-base leading-relaxed text-blue-50 sm:block lg:text-lg">{value}</p>
          <p className="mt-2 text-sm font-semibold text-blue-100 lg:mt-4">{price}</p>
          <TrialSteps dark className="mt-8 hidden gap-3 border-t border-white/20 pt-6 text-blue-50 lg:grid" />
        </section>

        <section aria-labelledby="standalone-auth-heading" className="flex min-w-0 flex-col justify-center rounded-2xl border border-blue-100 bg-white px-4 py-5 shadow-sm sm:rounded-3xl sm:px-8 sm:py-9 lg:px-10">
          <div className="mx-auto w-full max-w-sm">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-800"><ShieldCheck className="size-4 shrink-0" aria-hidden="true" /> Owner account</p>
            <h2 id="standalone-auth-heading" className="mt-2 text-2xl font-bold leading-tight tracking-tight text-slate-950 sm:text-3xl">
              {signingUp ? "Create your account" : "Sign in to your account"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {signingUp ? "Confirm your email before starting your trial." : "Use your verified CleanMa email and password."}
            </p>

            <form onSubmit={props.onSubmit} className="mt-5 space-y-3.5">
              {props.awaitingConfirmation && (
                <div role="status" className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm leading-relaxed text-blue-950">
                  <MailCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                  <p><strong>Check your inbox.</strong> Follow the confirmation link, then come back to start your trial.</p>
                </div>
              )}
              {props.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-relaxed font-medium text-red-900">{props.error}</p>}
              <div className="grid gap-1">
                <label htmlFor="standalone-owner-email" className="text-sm font-semibold text-slate-900">Email</label>
                <input id="standalone-owner-email" className={field} type="email" name="email" required autoComplete="email" autoCapitalize="none" spellCheck={false}
                  placeholder="you@company.co.uk" value={props.email} onChange={(event)=>props.onEmail(event.target.value)} />
              </div>
              <div className="grid gap-1">
                <label htmlFor="standalone-owner-password" className="text-sm font-semibold text-slate-900">Password</label>
                <input id="standalone-owner-password" className={field} type="password" name="password" required minLength={6}
                  autoComplete={signingUp ? "new-password" : "current-password"} value={props.password} onChange={(event)=>props.onPassword(event.target.value)} />
              </div>
              <label className="flex min-h-7 w-fit items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={props.remember} onChange={(event)=>props.onRemember(event.target.checked)} className="size-4 shrink-0 accent-blue-700" />
                Remember my email
              </label>
              <button disabled={props.busy} type="submit" className={"flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 py-2.5 text-center text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 " + focus + " outline-blue-800"}>
                {props.busy ? "Please wait…" : signingUp ? "Create account" : "Sign in"}
                {!props.busy && <ArrowRight className="size-4 shrink-0" aria-hidden="true" />}
              </button>
            </form>

            <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-700">
              <span className="inline-flex items-center gap-1.5"><Check className="size-4 shrink-0 text-blue-800" aria-hidden="true" /> No card required</span>
              <span className="inline-flex items-center gap-1.5"><Check className="size-4 shrink-0 text-blue-800" aria-hidden="true" /> No automatic charge</span>
            </p>
            {!signingUp && <div className="mt-4"><PasswordRecoveryLink role="owner" /></div>}
            <button type="button" onClick={props.onSwitchMode} className={"mt-3 min-h-10 w-full rounded-md px-1 text-center text-sm font-bold text-blue-800 hover:underline " + focus + " outline-blue-700"}>
              {signingUp ? "Already have an account? Sign in" : "No account yet? Create one"}
            </button>
            <TrialSteps className="mt-3 grid gap-2 border-t border-blue-100 pt-4 text-slate-700 lg:hidden" />
            <div className="mt-4"><AuthLegalFooter /></div>
          </div>
        </section>
      </main>
    </div>
  );
}
