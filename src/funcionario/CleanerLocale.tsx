import { createElement, createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CLEANER_MARKETS, cleanerInstallCopy, cleanerLocaleForMarket, readCleanerMarket, translateCleaner, type CleanerMarket } from "../../cleaner/src/i18n.js";

import { recordAppMarketPreference, watchAppMarketPreference } from "../../cleaner/src/market-hint.js";

const English = (text: string) => text;
const CleanerLocaleContext = createContext({ market: "GB" as CleanerMarket, locale: "en-GB", setMarket: (_market: CleanerMarket) => {}, t: English });
export const useCleanerLocale = () => useContext(CleanerLocaleContext);

export function CleanerLocaleProvider({ children }: { children: ReactNode }) {
  const [market, selectMarket] = useState<CleanerMarket>("GB");
  useEffect(() => {
    selectMarket(readCleanerMarket());
    return watchAppMarketPreference(() => selectMarket(readCleanerMarket()));
  }, []);
  const setMarket = (next: CleanerMarket) => {
    if (!CLEANER_MARKETS.some(option => option.id === next)) return;
    selectMarket(next);
    recordAppMarketPreference(next);
  };
  return <CleanerLocaleContext.Provider value={{
    market,
    locale: cleanerLocaleForMarket(market),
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

export function CleanerInstallGuide() {
  const { market } = useCleanerLocale();
  return createElement("cleanma-install", {
    "data-portal": "cleaner",
    "data-install-copy": cleanerInstallCopy(market),
  });
}
