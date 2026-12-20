import { describe, expect, it } from "vitest";
import { ownerMarkets, resolveOwnerLocale } from "@/lib/owner-messages";
import { formatOwnerJobTime, ownerJobCustomerMessages, translateOwnerJobCustomer as t } from "@/lib/owner-jobs-customers-messages";

describe("Owner job and customer copy", () => {
  it("has unique keys and all seven translated columns", () => {
    expect(new Set(ownerJobCustomerMessages.map(row => row[0])).size).toBe(ownerJobCustomerMessages.length);
    for (const row of ownerJobCustomerMessages) {
      expect(row).toHaveLength(8);
      for (const translation of row) {
        expect(translation.trim().length).toBeGreaterThan(0);
        const variables = (phrase: string) => [...phrase.matchAll(/\{\w+\}/g)].map(match => match[0]).sort();
        expect(variables(translation)).toEqual(variables(row[0]));
      }
    }
  });
  it("applies the same market resolution to Jobs and Customers", () => {
    const sample = {
      GB: ["Job added", "Add Customer"], US: ["Job added", "Add Customer"],
      ES: ["Servicio añadido", "Añadir cliente"], IT: ["Intervento aggiunto", "Aggiungi cliente"],
      FR: ["Intervention ajoutée", "Ajouter un client"], DE: ["Einsatz hinzugefügt", "Kunden hinzufügen"],
      PL: ["Zlecenie dodane", "Dodaj klienta"], CH: ["Einsatz hinzugefügt", "Kunden hinzufügen"],
      DK: ["Opgave tilføjet", "Tilføj kunde"], NL: ["Opdracht toegevoegd", "Klant toevoegen"],
    } as const;
    for (const { market } of ownerMarkets) {
      const locale = resolveOwnerLocale(market);
      expect([t(locale, "Job added"), t(locale, "Add Customer")]).toEqual(sample[market]);
    }
    expect(t(resolveOwnerLocale("CH", ["fr-CH"]), "Job added")).toBe("Intervention ajoutée");
  });
  it("shares existing copy, interpolates record counts, and preserves unknown data", () => {
    expect(t("fr-FR", "Notifications")).toBe("Notifications");
    expect(t("fr-FR", "Couldn't load jobs:")).toBe("Impossible de charger les interventions\u00a0:");
    expect(t("pl-PL", "{count} sites", { count: 4 })).toBe("Liczba obiektów: 4");
    expect(t("de-DE", "Customer-entered title {untouched}")).toBe("Customer-entered title {untouched}");
  });
  it("formats with the selected language while keeping London DST semantics", () => {
    expect(formatOwnerJobTime("2027-06-15T10:30:00Z", "en-US")).toMatch(/11:30/);
    expect(formatOwnerJobTime("2027-06-15T10:30:00Z", "fr-FR")).toMatch(/juin.*11:30/);
    expect(formatOwnerJobTime("2027-01-15T10:30:00Z", "fr-FR")).toMatch(/janv.*10:30/);
    expect(formatOwnerJobTime(null,"da-DK")).toBe("—");
  });
});
