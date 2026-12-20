import { describe, expect, it } from "vitest";
import { hasOwnerMessage, normalizeOwnerMarket, ownerMarkets, resolveOwnerLocale, resolveOwnerMarket, translateOwner } from "@/lib/owner-messages";

describe("owner UI market", () => {
  it("supports ten markets and keeps explicit country selection ahead of browser hints", () => {
    expect(ownerMarkets.map(({ market }) => market)).toEqual(["GB", "US", "ES", "IT", "FR", "DE", "PL", "CH", "DK", "NL"]);
    for (const { market } of ownerMarkets) {
      expect(resolveOwnerMarket(market, ["en-GB"])).toBe(market);
      expect(normalizeOwnerMarket(market.toLowerCase())).toBe(market);
    }
    expect(resolveOwnerMarket("XX", ["en-CA", "da-DK"])).toBe("DK");
    expect(resolveOwnerMarket(null, ["pt-BR"])).toBe("GB");
  });

  it("supports French, Italian and German for Switzerland with no currency conversion", () => {
    expect(resolveOwnerLocale("CH", ["fr-CH"])).toBe("fr-CH");
    expect(resolveOwnerLocale("CH", ["it-IT"])).toBe("it-CH");
    expect(resolveOwnerLocale("CH", ["en-GB"])).toBe("de-CH");
    expect(translateOwner("de-CH", "Close menu")).toBe("Menü schliessen");
  });

  it("localizes UI labels while retaining numbers, user data and unsupported source labels", () => {
    expect(translateOwner("nl-NL", "Customers:")).toBe("Klanten:");
    expect(translateOwner("fr-FR", "Customers:")).toBe("Clients\u00a0:");
    expect(translateOwner("es-ES", "Notifications, unread: {n}", { n: 0 })).toBe("Notificaciones sin leer: 0");
    expect(translateOwner("pl-PL", "No jobs need attention.")).toContain("wymaga");
    expect(translateOwner("it-IT", "Custom client records £99")).toBe("Custom client records £99");
    expect(hasOwnerMessage("Materials & Replenishment")).toBe(true);
  });
});
