// All amounts are GBP pence. Values returned by Postgres are decimal strings
// to preserve the integer when a branch total exceeds JS's safe number range.
const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const london = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year:"numeric", month:"2-digit", day:"2-digit" });

export type EntryKind = "revenue" | "labour" | "expense";
export type BranchFinanceMonth = {
  branch_id: string; branch_name: string; entry_count: number; revenue_count: number; labour_count: number; expense_count: number;
  revenue_pence: string; labour_pence: string; expense_pence: string; cost_pence: string;
  cost_budget_pence: string|null; revenue_target_pence: string|null; margin_target_bps: string|null; reviewed_at: string|null;
  net_pence: string|null; margin_bps: string|null;
};
export type BranchFinanceEntry = {
  id: string; entry_date: string; kind: EntryKind; note: string; amount_pence: string;
  labour_minutes: number|null; hourly_rate_pence: string|null;
};

export function londonDate(date = new Date()): string {
  const dateParts = london.formatToParts(date);
  const toPart = (part: string) => dateParts.find(p => p.type === part)?.value;
  return [toPart("year"),toPart("month"),toPart("day")].join("-");
}

function parseFixed(text: string, max: bigint): number|null {
  const v=text.trim();
  if (!v) return null;
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(v)) throw new Error("Enter a number with up to two decimal places.");
  const [main="0", part=""]=v.split(".");
  const n=BigInt(main)*100n+BigInt(part.padEnd(2,"0"));
  if (n>max) throw new Error("The value is above the allowed limit.");
  return Number(n);
}

export function parseGBP(text: string, max = 1000000000n) {
  return parseFixed(text,max);
}
export function parseMarginTarget(text: string) {
  return parseFixed(text, 10000n);
}

function halves(value: string|number|bigint) {
  const n=BigInt(value);
  const abs=n<0n?-n:n;
  return { sign: n<0n?"-":"", pounds: abs/100n, fraction: (abs%100n).toString().padStart(2,"0") };
}

export function moneyInput(value: string|null) {
  if (value===null) return "";
  const {sign,pounds,fraction}=halves(value);
  return sign+pounds.toString()+"."+fraction;
}
export function formatGBP(value: string|null) {
  if (value===null) return "—";
  const {sign,pounds,fraction}=halves(value);
  return sign+"£"+whole.format(pounds)+"."+fraction;
}
export function formatMargin(value: string|null) {
  if (value===null) return "—";
  const {sign,pounds,fraction}=halves(value);
  return sign+whole.format(pounds)+(fraction==="00"?"":"."+fraction.replace(/0$/,""))+"%";
}

export function formatLabour(minutes: number) {
  return [Math.floor(minutes/60)>0 ? Math.floor(minutes/60)+"h" : "", minutes%60 ? minutes%60+"m" : ""].filter(Boolean).join(" ") || "0m";
}
export function progressPercent(actual: string, target: string|null) {
  if (!target || BigInt(target)<=0n) return null;
  const raw=BigInt(actual)*100n/BigInt(target);
  return Number(raw>100n ? 100n : raw<0n ? 0n : raw);
}

export function reviewStatus(row: BranchFinanceMonth) {
  if (row.reviewed_at) return "Reviewed";
  return row.entry_count ? "Incomplete" : "No actuals recorded";
}
