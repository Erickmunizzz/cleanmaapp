import { useOwnerLocale } from "./OwnerLocale";
import { translateFinanceText } from "@/lib/owner-finance-messages";

export function useFinanceText() {
  const { locale, t } = useOwnerLocale();
  return (message: string, values?: Readonly<Partial<Record<string,string | number>>>) =>
    translateFinanceText(locale, message, values) ?? t(message, values);
}
