const ukCalendar = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const ukDateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  dateStyle: "medium",
  timeStyle: "short",
});

type ScheduledVisit = {
  scheduled_date: string;
  status: string;
  duration_minutes: number;
  team_id: string;
  staff_id: string;
};

export function nextBranchWeek(visits: readonly ScheduledVisit[], now: Date) {
  const parts = Object.fromEntries(ukCalendar.formatToParts(now).map(part => [part.type, part.value]));
  // Use a calendar date in London, not a fixed UTC interval: a DST weekend can have 23/25 hours.
  const cutoff = new Date(Date.UTC(Number(parts["year"]), Number(parts["month"]) - 1, Number(parts["day"]) + 7))
    .toISOString().slice(0, 10);
  let count = 0;
  let minutes = 0;
  for (const visit of visits) {
    const date = new Date(visit.scheduled_date);
    if (visit.status !== "scheduled" || !visit.team_id || !visit.staff_id ||
      !Number.isFinite(date.getTime()) || date < now ||
      !Number.isInteger(visit.duration_minutes) || visit.duration_minutes < 1) continue;
    const dateParts = Object.fromEntries(ukCalendar.formatToParts(date).map(part => [part.type, part.value]));
    if (`${dateParts["year"]}-${dateParts["month"]}-${dateParts["day"]}` >= cutoff) continue;
    count += 1;
    minutes += visit.duration_minutes;
  }
  return { count, minutes };
}

type PortalVisit = { customer_id: string; title: string; scheduled_date: string; status: "scheduled" | "completed" };

export function makePrintableVisits(doc: Document, customerName: string, customerId: string,
  visits: readonly PortalVisit[], presentation?: { title: string; caption: string; accent?: string; logo?: string }) {
  const applicable = visits.filter(visit => visit.customer_id === customerId && Number.isFinite(Date.parse(visit.scheduled_date)));
  if (!applicable.length) return false;

  doc.title = presentation?.title ?? "Client visit summary";
  doc.documentElement.lang = "en-GB";
  function add(parent: HTMLElement, tag: string, value?: string) {
    const element = doc.createElement(tag);
    if (value !== undefined) element.textContent = value;
    parent.appendChild(element);
    return element;
  }
  const style = add(doc.head, "style");
  style.textContent = `@page { margin: 18mm; }
    body { margin: 32px auto; max-width: 780px; padding: 0 20px; color: #0f172a; font: 15px/1.5 system-ui,sans-serif; }
    header { border-top: 5px solid #2563eb; border-bottom: 1px solid #cbd5e1; padding: 12px 0; margin-bottom: 18px; }
    h1, h2, p { margin: 0 0 6px; } h2 { font-size: 1.25rem; } table { width: 100%; border-collapse: collapse; }
    th, td { padding: 9px 6px; border-bottom: 1px solid #cbd5e1; text-align: left; overflow-wrap: anywhere; }
    tr { break-inside: avoid; } button { cursor: pointer; color: #1e3a8a; font: inherit; padding: 6px 12px; margin-top: 16px; }
    @media print { body { margin: 0; padding: 0; } button { display: none; } }`;
  const main = add(doc.body, "main");
  const header = add(main, "header");
  if (presentation?.accent && /^#[0-9a-f]{6}$/i.test(presentation.accent)) header.style.borderTopColor = presentation.accent;
  if (presentation?.logo) {
    const logo = add(header, "img") as HTMLImageElement;
    logo.src = presentation.logo;
    logo.alt = "Service provider logo";
    logo.style.cssText = "display:block;max-width:180px;max-height:68px;margin-bottom:8px";
  }
  add(header, "h1", doc.title);
  add(header, "h2", customerName);
  add(header, "p", presentation?.caption ?? "Latest available portal visits · UK time");
  const table = add(main, "table");
  const headerRow = add(add(table, "thead"), "tr");
  for (const label of ["Visit", "Date & time", "Status"]) {
    add(headerRow, "th", label).setAttribute("scope", "col");
  }
  const body = add(table, "tbody");
  for (const visit of applicable) {
    const row = add(body, "tr");
    add(row, "td", visit.title);
    add(row, "td", ukDateTime.format(new Date(visit.scheduled_date)));
    add(row, "td", visit.status === "completed" ? "Completed" : "Scheduled");
  }
  const button = add(main, "button", "Print / Save as PDF") as HTMLButtonElement;
  button.type = "button";
  button.addEventListener("click", () => doc.defaultView?.print());
  return true;
}
