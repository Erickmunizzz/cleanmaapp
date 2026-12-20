import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CLEANER_MARKET_KEY, CLEANER_MARKETS, readCleanerMarket, translateCleaner, type CleanerMarket } from "../../cleaner/src/i18n.js";

const English = (text: string) => text;
const CleanerLocaleContext = createContext({ market: "GB" as CleanerMarket, locale: "en-GB", setMarket: (_market: CleanerMarket) => {}, t: English });
export const useCleanerLocale = () => useContext(CleanerLocaleContext);

export function CleanerLocaleProvider({ children }: { children: ReactNode }) {
  const [market, selectMarket] = useState<CleanerMarket>("GB");
  useEffect(() => {
    selectMarket(readCleanerMarket());
    const storage = (event: StorageEvent) => {
      if (!event.key || event.key === CLEANER_MARKET_KEY) selectMarket(readCleanerMarket());
    };
    window.addEventListener("storage", storage);
    return () => window.removeEventListener("storage", storage);
  }, []);
  const setMarket = (next: CleanerMarket) => {
    if (!CLEANER_MARKETS.some(option => option.id === next)) return;
    selectMarket(next);
    try { window.localStorage.setItem(CLEANER_MARKET_KEY, next); } catch { /* The page still works without storage. */ }
  };
  return <CleanerLocaleContext.Provider value={{
    market,
    locale: CLEANER_MARKETS.find(option => option.id === market)?.locale ?? "en-GB",
    setMarket,
    t: text => translateCleaner(text, {}, market),
  }}>{children}</CleanerLocaleContext.Provider>;
}

export function CleanerLocalePicker() {
  const { locale, market, setMarket, t } = useCleanerLocale();
  return <label className="block text-sm" lang={locale}>
    <span className="mb-1 block font-medium text-muted-foreground">{t("Country and language")}</span>
    <select value={market} onChange={event => {
      const next = CLEANER_MARKETS.find(option => option.id === event.currentTarget.value);
      if (next) setMarket(next.id);
    }} className="min-h-10 w-full rounded-xl border border-border bg-background px-3">
      {CLEANER_MARKETS.map(option => <option key={option.id} value={option.id} lang={option.locale}>{option.name}</option>)}
    </select>
  </label>;
}
