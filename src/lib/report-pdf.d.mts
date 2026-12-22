export function reportPdf(report: {
  kind: "portal_monthly" | "branch_weekly";
  brand?: string | null;
  customer?: string | null;
  accent?: string | null;
  start: string;
  end?: string;
  over_limit?: boolean;
  rows: unknown[];
}): Uint8Array<ArrayBuffer>;
