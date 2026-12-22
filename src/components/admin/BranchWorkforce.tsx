import { AlertTriangle, CalendarClock, Clock3, UsersRound } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Visit = {
  id: string;
  title: string;
  scheduled_at: string;
  assigned_name: string | null;
};
type Upcoming = Visit & {
  assigned_id: string | null;
  team_name: string;
  duration_minutes: number;
  cover_from: string | null;
};
type Workforce = {
  week_start: string;
  overdue: Visit[];
  upcoming: Upcoming[];
  overtime: { staff_id: string; name: string; worked_hours: number; target_hours: number; excess: number }[];
};
type Candidate = {
  staff_id: string;
  name: string;
  source_id: string;
  source_name: string;
  cross_branch: boolean;
  has_cleaner_account: boolean;
};

const london = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" });
const londonDate = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", dateStyle: "medium" });
const hours = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
const card = "grid min-w-0 content-start gap-3 rounded-xl border border-border bg-card p-4";
const subdued = "text-sm text-muted-foreground";
const row = "min-w-0 break-words rounded-lg border border-border p-3 text-sm";

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) throw error;
  return data as T;
}

export function BranchWorkforce({ branchId, onAssignment }: { branchId: string; onAssignment?: (() => void) | undefined }) {
  return <BranchWorkforceForKey key={branchId} branchId={branchId} onAssignment={onAssignment} />;
}

function BranchWorkforceForKey({ branchId, onAssignment }: { branchId: string; onAssignment?: (() => void) | undefined }) {
  const [visit, setVisit] = useState("");
  const [staff, setStaff] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const key = ["branch-workforce", branchId];
  const cache = useQueryClient();
  const view = useQuery({
    queryKey: key,
    queryFn: () => rpc<Workforce>("cleanma_branch_workforce", { branch: branchId }),
    refetchInterval: 60_000,
    retry: false,
  });
  const current = view.data?.upcoming.find(item => item.id === visit);
  const candidateKey = ["branch-workforce-candidates", branchId, current?.id, current?.assigned_id];
  const candidates = useQuery({
    queryKey: candidateKey,
    queryFn: () => rpc<Candidate[]>("cleanma_branch_workforce_candidates", { branch: branchId, visit }),
    enabled: Boolean(current),
    retry: false,
  });
  const choice = candidates.data?.find(item => item.staff_id === staff);
  const assign = useMutation({
    mutationFn: async () => {
      if (!current || !choice || !confirm) throw new Error("Confirm a replacement first.");
      return rpc<string>("cleanma_branch_assign_cover", {
        branch: branchId, visit: current.id, expected_staff: current.assigned_id, replacement: choice.staff_id,
      });
    },
    onSuccess: () => {
      setNotice("Replacement assigned to this visit only. No roster memberships were changed.");
      setStaff("");
      setConfirm(false);
      onAssignment?.();
      void cache.invalidateQueries({ queryKey: key });
      void cache.invalidateQueries({ queryKey: candidateKey });
    },
    onError: () => {
      setConfirm(false);
      void cache.invalidateQueries({ queryKey: key });
      void cache.invalidateQueries({ queryKey: candidateKey });
    },
  });
  return <section className="grid min-w-0 gap-4" aria-label="Workforce operations">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-xl font-semibold">Workforce operations</h3>
        <p className={subdued}>Review check-ins, confirmed hours and cover for this branch. Times are shown in London time.</p>
      </div>
      <Button type="button" variant="outline" disabled={view.isFetching || assign.isPending} onClick={() => {
        void view.refetch();
        if (current) void candidates.refetch();
      }}>Refresh workforce</Button>
    </div>
    {view.isPending ? <p role="status" className={subdued}>Checking workforce records…</p> :
      view.isError ? <p role="alert" className={subdued}>Workforce records could not be verified. Refresh to try again.</p> :
      <div className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
        <section className={card}>
          <h4 className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> Missing check-ins</h4>
          <p className={subdued}>Scheduled visits from the last seven days that are at least 15 minutes past their start with no check-in recorded. Verify before treating a visit as missed.</p>
          {view.data.overdue.length ? <ul className="grid gap-2">
            {view.data.overdue.map(item => <li key={item.id} className={row}>
              <p className="font-medium">{item.title}</p>
              <p className={subdued}>{item.assigned_name ?? "Assigned staff"} · {london.format(new Date(item.scheduled_at))}</p>
            </li>)}
          </ul> : <p className={subdued}>No missing check-ins in this period.</p>}
        </section>
        <section className={card}>
          <h4 className="flex items-center gap-2 font-semibold"><Clock3 className="size-4 shrink-0" aria-hidden="true" /> Over weekly hours</h4>
          <p className={subdued}>Week of {londonDate.format(new Date(view.data.week_start))}. Compares completed check-in and check-out time across your company with each active branch staff member’s recorded weekly hours. Staff without those hours set are not assessed. This is not a payroll calculation.</p>
          {view.data.overtime.length ? <ul className="grid gap-2">
            {view.data.overtime.map(item => <li key={item.staff_id} className={row}>
              <p className="font-medium">{item.name}</p>
              <p className={subdued}>{hours.format(item.worked_hours)} h confirmed · {hours.format(item.target_hours)} h weekly target · {hours.format(item.excess)} h over</p>
            </li>)}
          </ul> : <p className={subdued}>No staff with recorded weekly hours are over their target.</p>}
        </section>
        <section className={card + " lg:col-span-2"}>
          <h4 className="flex items-center gap-2 font-semibold"><UsersRound className="size-4 shrink-0" aria-hidden="true" /> Replacement suggestions</h4>
          <p className={subdued}>Choose a future visit in the next 14 days. Suggestions check the active roster, recorded overlaps and approved time off. They do not confirm that the cleaner has accepted.</p>
          <label className="grid gap-1 text-sm font-medium">Visit to cover
            <select className="min-h-11 min-w-0 rounded-md border border-input bg-background px-2" value={visit}
              disabled={assign.isPending} onChange={event => {
                setVisit(event.target.value);
                setStaff("");
                setConfirm(false);
                setNotice("");
                assign.reset();
              }}>
              <option value="">Choose a visit…</option>
              {view.data.upcoming.map(item => <option key={item.id} value={item.id}>{item.title} · {london.format(new Date(item.scheduled_at))}</option>)}
            </select>
          </label>
          {!view.data.upcoming.length && <p className={subdued}>No future visits with a recorded duration to cover.</p>}
          {current && <>
            <p className={subdued}><CalendarClock className="mr-1 inline size-4" aria-hidden="true" /> {current.team_name} · {current.duration_minutes} min · {current.assigned_name ?? "Unassigned"}{current.cover_from && <> · Cover from {current.cover_from}</>}</p>
            {candidates.isPending ? <p role="status" className={subdued}>Checking potential replacements…</p> :
              candidates.isError ? <p role="alert" className={subdued}>Replacement suggestions could not be verified. Refresh to try again.</p> :
              !candidates.data.length ? <p className={subdued}>No eligible replacement found in the team or another active branch.</p> :
              <label className="grid gap-1 text-sm font-medium">Suggested cleaner
                <select className="min-h-11 min-w-0 rounded-md border border-input bg-background px-2" value={staff} disabled={assign.isPending}
                  onChange={event => { setStaff(event.target.value); setConfirm(false); setNotice(""); assign.reset(); }}>
                  <option value="">Choose a suggested cleaner…</option>
                  {candidates.data.map(item => <option key={item.staff_id} value={item.staff_id}>{item.name} · {item.cross_branch ? `Cover from ${item.source_name}` : "Same team"}</option>)}
                </select>
              </label>}
            {choice && <div className={row}>
              <p className="font-medium">{choice.cross_branch ? `One-visit cover from ${choice.source_name}` : "Replacement from the same team"}</p>
              {!choice.has_cleaner_account && <p className={subdued}>This staff member does not have an active Cleaner account.</p>}
              <label className="my-3 flex items-start gap-2">
                <input type="checkbox" checked={confirm} disabled={assign.isPending} onChange={event => setConfirm(event.target.checked)} className="mt-1" />
                Update only this visit. Do not change branch rosters or contact staff.
              </label>
              <Button type="button" disabled={!confirm || assign.isPending} onClick={() => assign.mutate()}>
                {assign.isPending ? "Assigning…" : "Confirm replacement"}
              </Button>
            </div>}
            {assign.isError && <p role="alert" className={subdued}>Could not assign this replacement. The visit or availability may have changed; review the refreshed list.</p>}
          </>}
          {notice && <p role="status" className={subdued}>{notice}</p>}
        </section>
      </div>}
  </section>;
}
