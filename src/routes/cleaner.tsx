import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { EmployeeWorkspace } from "@/funcionario/Workspace";
import { InstallGuide, pwaHead } from "@/lib/pwa";

export const Route = createFileRoute("/cleaner")({
  head: () => pwaHead("cleaner"),
  component: CleanerLayout,
});

function CleanerLayout() {
  const pathname = useRouterState({ select: state => state.location.pathname });
  if (pathname === "/cleaner/activate") return <Outlet />;
  const login = pathname === "/cleaner/login";
  return <>
    {login ? <Outlet /> : <EmployeeWorkspace />}
    <InstallGuide portal="cleaner" />
  </>;
}
