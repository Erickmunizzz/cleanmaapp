import { MarketplaceBilling } from "@/components/admin/MarketplaceBilling";
import { BranchWorkspace } from "@/components/admin/Branches";
import { StandaloneProducts } from "@/components/admin/StandaloneProducts";
import { useOwnerLocale } from "@/components/admin/OwnerLocale";
import { createFileRoute } from "@tanstack/react-router";
import { findAdminNavItem } from "@/lib/admin-nav";
import { OperationsSection } from "@/components/admin/OperationsSection";
import { AdminRecordsError } from "@/components/admin/AdminRecordsError";

export const Route = createFileRoute("/admin/$section")({
  head: ({ params }) => ({
    meta: [
      ...(["branch-manager","standalone-products","marketplace","usage-billing"].includes(params.section)?[{name:"robots",content:"noindex, nofollow"}]:[]),
      { title: "CleanMa" },
      { name: "description", content: "CleanMa admin workspace for commercial cleaning operations." },
      { property: "og:title", content: `${findAdminNavItem(params.section)?.label ?? "Unavailable"} — CleanMa` },
      { property: "og:description", content: `Cleaning operations: ${findAdminNavItem(params.section)?.label ?? "Unavailable"}.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SectionPage,
  errorComponent: AdminRecordsError,
});

function SectionPage() {
  const { t, locale } = useOwnerLocale();
  const { section } = Route.useParams();
  if(import.meta.env["VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED"]==="true"){
    if(section==="standalone-products")return <StandaloneProducts />;
    if(section==="branch-manager")return <BranchWorkspace />;
  }
  if (section === "marketplace" || section === "usage-billing") return <MarketplaceBilling section={section} />;
  const item = findAdminNavItem(section);
  if (!item) return <h1 lang={locale} className="text-xl font-semibold">{t("Page not found")}</h1>;
  return <OperationsSection section={section} label={t(item.label)} />;
}
