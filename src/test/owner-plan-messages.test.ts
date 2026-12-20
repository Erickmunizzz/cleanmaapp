import {describe, expect, it} from "vitest";
import {translatePlanText} from "@/lib/owner-plan-messages";

describe("Owner plans display locale", ()=>{
  it("preserves GBP and plan names across language choices",()=>{
    for(const locale of ["en-GB","en-US","es-ES","it-IT","fr-FR","de-DE","pl-PL","de-CH","fr-CH","da-DK","nl-NL"]){
      const label=translatePlanText(locale,"Save {amount}",{amount:"£151.18"});
      expect(label).toContain("£151.18");
      expect(label).not.toContain("{amount}");
      expect(translatePlanText(locale,"Choose {name} plan",{name:"Starter"})).toContain("Starter");
      if(!locale.startsWith("en-")) expect(translatePlanText(locale,"Choose plan")).not.toBe("Choose plan");
    }
  });
  it("does not interpret unknown provider diagnostics or stored IDs as messages",()=>{
    expect(translatePlanText("pl-PL","PROVIDER_PERMISSION_DENIED")).toBe("PROVIDER_PERMISSION_DENIED");
    expect(translatePlanText("fr-FR","growth")).toBe("growth");
    expect(translatePlanText("fr-FR","__proto__")).toBe("__proto__");
  });
});
