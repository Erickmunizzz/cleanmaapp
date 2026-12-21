import {createFileRoute,useLocation} from '@tanstack/react-router';
import { OwnerLocaleProvider } from "@/components/admin/OwnerLocale";
import {AuthPage} from '@/components/auth/AuthPage';

function OwnerLogin() {
  const searchString=useLocation({select:location=>location.searchStr});
  return <OwnerLocaleProvider><AuthPage role="owner" searchString={searchString}/></OwnerLocaleProvider>;
}

export const Route=createFileRoute('/admin/login')({component:OwnerLogin});
