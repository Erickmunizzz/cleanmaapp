import { createFileRoute } from "@tanstack/react-router";
import { GuestPortalEmailAcknowledgment } from "@/components/admin/PortalEmailAcknowledgment";

export const Route = createFileRoute("/portal-acknowledgment")({
  head: () => ({
    meta: [
      { title: "Service acknowledgment | CleanMa" },
      { name: "robots", content: "noindex,nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: Page,
});

function Page() {
  if (import.meta.env["VITE_CLEANMA_PORTAL_ACK_INVITES_ENABLED"] !== "true") {
    return <main className="mx-auto max-w-xl p-5 sm:p-8">
      <h1 className="text-xl font-semibold">Service acknowledgment unavailable</h1>
      <p className="mt-2 text-sm text-muted-foreground">Contact your cleaning provider.</p>
    </main>;
  }
  return <GuestPortalEmailAcknowledgment />;
}
