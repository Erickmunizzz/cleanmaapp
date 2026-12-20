export type CleanerMarket = "GB" | "US" | "ES" | "IT" | "FR" | "DE" | "PL" | "CH" | "DK" | "NL";
export const CLEANER_MARKET_KEY: string;
export const CLEANER_MARKETS: ReadonlyArray<{ id: CleanerMarket; locale: string; name: string }>;
export function chooseCleanerMarket(preference: unknown, languages?: readonly string[]): CleanerMarket;
export function readCleanerMarket(): CleanerMarket;
export function translateCleaner(source: string, values?: Readonly<Partial<Record<string, string | number>>>, market?: CleanerMarket): string;
export function cleanerLocaleForMarket(market: CleanerMarket, languages?: readonly string[]): string;
export function cleanerInstallCopy(market?: CleanerMarket): string | undefined;
export function installCopyForLocale(locale: string): string | undefined;
