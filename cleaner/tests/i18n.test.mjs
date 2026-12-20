import assert from "node:assert/strict";
import test from "node:test";
import {CLEANER_MARKETS, chooseCleanerMarket, translateCleaner, displayCleanerDay} from "../src/i18n.js";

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
