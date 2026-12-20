type AppMarket = "GB" | "US" | "ES" | "IT" | "FR" | "DE" | "PL" | "CH" | "DK" | "NL";
export function readAppMarketPreference(): AppMarket | undefined;
export function recordAppMarketPreference(market: AppMarket): void;
export function watchAppMarketPreference(update: () => void): () => void;
