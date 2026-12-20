// Public country hint changes presentation only. No location permission or personal data.
const allowed = new Set(['GB','US','ES','IT','FR','DE','PL','CH','DK','NL']);
const key = 'cleanma-market';
const eventName = 'cleanma:market-preference';
let request;
let manual;
let detected;

export function readAppMarketPreference() {
  try {
    const persisted = globalThis.localStorage?.getItem(key);
    if (allowed.has(persisted)) return persisted;
  } catch { /* Manual override still works in this window. */ }
  return manual || detected;
}

export function recordAppMarketPreference(market) {
  if (!allowed.has(market)) return;
  manual = market;
  try { globalThis.localStorage?.setItem(key, market); } catch { /* Keep this session usable. */ }
  globalThis.document?.dispatchEvent(new Event(eventName));
}

export function watchAppMarketPreference(update) {
  function storage(event) {
    if (event.key === null || event.key === key) {
      manual = undefined;
      update();
    }
  }
  globalThis.window?.addEventListener('storage', storage);
  globalThis.document?.addEventListener(eventName, update);
  let listening = true;
  if (!readAppMarketPreference()) {
    request ??= fetch('/api/market-context', {
      cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(2000)
    }).then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      if (allowed.has(data?.country)) detected = data.country;
    }).catch(() => { /* Offline: keep existing browser-language fallback. */ });
    void request.then(() => {
      if (listening && detected) update();
    });
  }
  return () => {
    listening = false;
    globalThis.window?.removeEventListener('storage', storage);
    globalThis.document?.removeEventListener(eventName, update);
  };
}
