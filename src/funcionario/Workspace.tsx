import { RoleGate } from '@/lib/role-access';
import { useCleanerLocale } from './CleanerLocale';

export function EmployeeWorkspace() {
  const { t } = useCleanerLocale();
  return <RoleGate role="cleaner"><iframe title={t("CleanMa employee workspace")} src="/cleaner.html" allow="geolocation; camera" style={{border:0,width:'100%',height:'100dvh',display:'block'}} /></RoleGate>;
}
