import {RoleGate} from "@/lib/role-access";
import { SubscriptionProvider } from "@/components/admin/SubscriptionProvider";
import { OwnerLocaleProvider, useOwnerLocale } from "@/components/admin/OwnerLocale";
import { useState } from "react";
import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopbar } from "@/components/admin/AdminTopbar";

import { InstallGuide, pwaHead } from "@/lib/pwa";
import { installCopyForLocale } from "../../cleaner/src/i18n.js";

export const Route = createFileRoute("/admin")({
  head: () => pwaHead("owner"),
  component: AdminLayout,
});

function AdminLayout() {
  const path=useRouterState({select:s=>s.location.pathname});
  const login=path==='/admin/login';
  if(import.meta.env["VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED"]==="true" &&
    ["/admin/standalone-products","/admin/branch-manager"].includes(path.replace(/\/$/,"")))return <Outlet/>;
  if(login)return <><Outlet/><OwnerLocaleProvider><OwnerInstallGuide /></OwnerLocaleProvider></>;
  return <OwnerLocaleProvider><OwnerWorkspace /></OwnerLocaleProvider>;
}

function OwnerWorkspace() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { t, locale } = useOwnerLocale();
  return (<>
    <RoleGate role="owner"><div className="flex min-h-screen overflow-x-clip bg-background text-foreground">
      <AdminSidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && (
        <button
          lang={locale}
          aria-label={t("Close menu")}
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
        />
      )}
      <div className="min-w-0 flex-1 lg:pl-[260px]">
        <AdminTopbar onToggleMenu={() => setMenuOpen(!menuOpen)} />
        <main className="mx-auto max-w-[1400px] p-4 lg:p-8">
          <SubscriptionProvider><Outlet /></SubscriptionProvider>
        </main>
      </div>
    </div></RoleGate>
    <OwnerInstallGuide />
  </>);
}

function OwnerInstallGuide() {
  const { locale } = useOwnerLocale();
  return <InstallGuide portal="owner" copy={installCopyForLocale(locale)} />;
}
