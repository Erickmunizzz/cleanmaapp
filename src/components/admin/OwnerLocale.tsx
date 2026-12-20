import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  normalizeOwnerMarket, OWNER_MARKET_EVENT, OWNER_MARKET_KEY, ownerMarkets,
  resolveOwnerLocale, resolveOwnerMarket, translateOwner, type OwnerMarket,
} from "@/lib/owner-messages";

type OwnerLocaleState = {
  market: OwnerMarket;
  locale: string;
  setMarket: (value: OwnerMarket) => void;
  t: (message: string, values?: Readonly<Partial<Record<string, string | number>>>) => string;
};
const OwnerLocaleContext = createContext<OwnerLocaleState>({
  market: "GB",
  locale: "en-GB",
  setMarket: () => undefined,
  t: (message, values) => translateOwner("en-GB", message, values),
});

export const useOwnerLocale = () => useContext(OwnerLocaleContext);

function readPreference(): OwnerMarket {
  let preference: string | null = null;
  try { preference = window.localStorage.getItem(OWNER_MARKET_KEY); } catch { /* explicit selection still works in memory */ }
  return resolveOwnerMarket(preference, navigator.languages);
}

export function OwnerLocaleProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState({ market: "GB" as OwnerMarket, locale: "en-GB" });
  const update = useCallback((market: OwnerMarket) => {
    setState({ market, locale: resolveOwnerLocale(market, navigator.languages) });
  }, []);

  useEffect(() => {
    update(readPreference());
    function onStorage(event: StorageEvent) {
      if (event.key === OWNER_MARKET_KEY || event.key === null) update(readPreference());
    }
    function onMarket(event: Event) {
      const market = normalizeOwnerMarket((event as CustomEvent<{ market?: unknown }>).detail?.market);
      if (market) update(market);
    }
    window.addEventListener("storage", onStorage);
    document.addEventListener(OWNER_MARKET_EVENT, onMarket);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener(OWNER_MARKET_EVENT, onMarket);
    };
  }, [update]);

  const setMarket = useCallback((market: OwnerMarket) => {
    update(market);
    try { window.localStorage.setItem(OWNER_MARKET_KEY, market); } catch { /* client storage can be disabled */ }
    document.dispatchEvent(new CustomEvent(OWNER_MARKET_EVENT, { detail: { market } }));
  }, [update]);

  const value = useMemo<OwnerLocaleState>(() => ({
    ...state, setMarket, t: (message, values) => translateOwner(state.locale, message, values),
  }), [state, setMarket]);
  return <OwnerLocaleContext.Provider value={value}>{children}</OwnerLocaleContext.Provider>;
}

export function OwnerLocalePicker() {
  const { market, locale, setMarket, t } = useOwnerLocale();
  return (
    <label className="block" lang={locale}>
      <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{t("Language and region")}</span>
      <select
        value={market}
        onChange={(event) => {
          const nextMarket = normalizeOwnerMarket(event.currentTarget.value);
          if (nextMarket) setMarket(nextMarket);
        }}
        className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
      >
        {ownerMarkets.map(({ market: id, title, locale: language }) =>
          <option key={id} value={id} lang={language}>{title}</option>
        )}
      </select>
    </label>
  );
}
