import {createFileRoute} from '@tanstack/react-router';
import { OwnerLocaleProvider } from "@/components/admin/OwnerLocale";
import {AuthPage} from '@/components/auth/AuthPage';
export const Route=createFileRoute('/admin/login')({component:()=> <OwnerLocaleProvider><AuthPage role="owner"/></OwnerLocaleProvider>});
