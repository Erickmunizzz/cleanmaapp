import assert from "node:assert/strict";
import test from "node:test";
import {CLEANER_MARKETS, chooseCleanerMarket, translateCleaner, displayCleanerDay, cleanerBannerCopy, cleanerInstallCopy} from "../src/i18n.js";

test("country selection is allow-listed and keeps a valid manual choice", () => {
  assert.equal(CLEANER_MARKETS.length, 10);
  assert.equal(new Set(CLEANER_MARKETS.map(m => m.id)).size, 10);
  assert.equal(chooseCleanerMarket("PL", ["en-US"]), "PL");
  assert.equal(chooseCleanerMarket(undefined, ["en-US"]), "US");
  assert.equal(chooseCleanerMarket(undefined, ["de-CH"]), "CH");
  assert.equal(chooseCleanerMarket("__proto__", ["bad tag", "fr-FR"]), "FR");
  assert.equal(chooseCleanerMarket("XX", ["ja-JP"]), "GB");
});

test("different locales supply core interface copy without altering database values", () => {
  const known = {
    GB:"Today", US:"Today", ES:"Hoy", IT:"Oggi", FR:"Aujourd’hui", DE:"Heute",
    PL:"Dzisiaj", CH:"Heute", DK:"I dag", NL:"Vandaag",
  };
  for (const [market, label] of Object.entries(known)) {
    assert.equal(translateCleaner("Today", {}, market), label);
    assert.notEqual(translateCleaner("CHECK-IN — I'm here", {}, market), "");
    assert.match(translateCleaner("{count} visits", {count:3}, market), /3/);
    assert.equal(translateCleaner("in_progress", {}, market), "in_progress");
    assert.equal(translateCleaner("completed", {}, market), "completed");
  }
  assert.equal(translateCleaner("Unknown text", {}, "DE"), "Unknown text");
  assert.equal(translateCleaner("__proto__", {}, "PL"), "__proto__");
  assert.equal(displayCleanerDay("not-a-date"), "not-a-date");
});

test("Cleaner install copy localizes every supported non-English market without changing English", () => {
  for (const {id, locale} of CLEANER_MARKETS) {
    const copy = cleanerInstallCopy(id);
    if (locale.startsWith("en-")) assert.equal(copy, undefined);
    else {
      const parsed = JSON.parse(copy);
      assert.equal(parsed.locale, locale);
      for (const key of ["title", "install", "dismiss", "apple"]) assert.ok(parsed[key]);
      assert.notEqual(parsed.install, "Install app");
    }
  }
});
test("checklist counts and known camera messages translate but provider detail stays intact", () => {
  assert.equal(translateCleaner("Pending checklist changes: {count}", {count: 4}, "FR"), "Modifications de la liste de tâches en attente : 4");
  assert.equal(translateCleaner("{done}/{total} completed", {done: 3, total: 5}, "ES"), "3/5 completadas");
  assert.equal(cleanerBannerCopy("Pending checklist: server detail {count}", "FR"), "Liste de tâches en attente : server detail {count}");
  assert.equal(cleanerBannerCopy("No QR code detected. Please try again.", "DE"), "Kein QR-Code erkannt. Versuche es erneut.");
  assert.equal(cleanerBannerCopy("Unrecognised status", "FR"), "Unrecognised status");
});
