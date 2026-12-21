export type SignupPlan = "starter" | "growth" | "scale";
export type SignupInterval = "month" | "year";
export type SignupChoice = {plan: SignupPlan; interval: SignupInterval};
export const ownerSignupKey = "cleanma_owner_signup";
export const standaloneExtras = ["branded-client-portal", "advanced-multi-branch"] as const;
export type StandaloneExtra = (typeof standaloneExtras)[number];
const isExtra = (value: unknown): value is StandaloneExtra =>
  typeof value === "string" && (standaloneExtras as readonly string[]).includes(value);
const workspacePath = "/admin/standalone-products";
export function standalonePath(extra: StandaloneExtra) {
  return workspacePath + "?" + new URLSearchParams({ extra });
}
export function standaloneIntent(query: URLSearchParams): StandaloneExtra | null {
  if (query.has("invite") || readSignupChoice({plan: query.get("plan"), interval: "month"})) return null;
  const explicit = query.get("extra");
  if (isExtra(explicit)) return explicit;
  const nextWorkspace = safeStandaloneNext(query);
  if (nextWorkspace?.startsWith(workspacePath + "?")) {
    const extra = new URLSearchParams(nextWorkspace.slice(workspacePath.length + 1)).get("extra");
    return isExtra(extra) ? extra : null;
  }
  const next = query.get("next");
  if (!next || !next.startsWith("/planos?") || /[\\\u0000-\u001f]/.test(next)) return null;
  const extra = new URLSearchParams(next.slice("/planos?".length)).get("extra");
  return isExtra(extra) ? extra : null;
}
function safeStandaloneNext(query: URLSearchParams): string | null {
  const next = query.get("next");
  if (next === workspacePath) return next;
  if (!next || !next.startsWith(workspacePath+"?") || /[\\\u0000-\u001f]/.test(next)) return null;
  const extra = new URLSearchParams(next.slice(workspacePath.length+1)).get("extra");
  return isExtra(extra) ? standalonePath(extra) : null;
}
function extraPlanPath(extra: StandaloneExtra) {
  return standalonePath(extra);
}

export function readSignupChoice(value: unknown): SignupChoice | null {
  if (!value || typeof value !== "object") return null;
  const {plan, interval} = value as {plan?: unknown; interval?: unknown};
  if (plan !== "starter" && plan !== "growth" && plan !== "scale") return null;
  if (interval !== "month" && interval !== "year") return null;
  return {plan, interval};
}

export function ownerSignupParameters(query: URLSearchParams) {
  const choice = readSignupChoice({plan: query.get("plan"), interval: query.get("interval") === "year" ? "year" : "month"});
  const callback = new URL("https://cleanmaapp.com/admin/login");
  callback.searchParams.set("confirmed", "1");
  const extra = standaloneIntent(query);
  return {emailRedirectTo: callback.href, data: {[ownerSignupKey]: {version: 1, ...choice, ...(extra ? { extra } : {})}}};
}

export function ownerLanding(destination: "/admin" | "/planos", query: URLSearchParams, signup: unknown) {
  const explicit = readSignupChoice({plan: query.get("plan"), interval: query.get("interval") === "year" ? "year" : "month"});
  if (explicit) return planPath(explicit);
  const requestedWorkspace = safeStandaloneNext(query);
  if (requestedWorkspace) return requestedWorkspace;
  const extra = standaloneIntent(query);
  if (extra) return extraPlanPath(extra);
  const next = query.get("next");
  if (next && /^\/planos(?:\?|$)/.test(next) && !/[\\\u0000-\u001f]/.test(next)) return next;
  const signupExtra = signup && typeof signup === "object" ? (signup as { extra?: unknown }).extra : null;
  if (query.get("confirmed") === "1" && isExtra(signupExtra)) return extraPlanPath(signupExtra);
  const choice = readSignupChoice(signup);
  return choice && (destination === "/planos" || query.get("confirmed") === "1") ? planPath(choice) : destination;
}

function planPath(choice: SignupChoice) {
  return "/planos?" + new URLSearchParams(choice).toString();
}
