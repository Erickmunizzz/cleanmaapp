import { describe, expect, it } from "vitest";
import { ownerMarkets } from "@/lib/owner-messages";
import { translateOwnerAuth } from "@/lib/owner-auth-messages";

describe("Owner authentication locale copy", () => {
  it("keeps UK and US English and covers all primary auth screens in other supported languages", () => {
    const headings = ["Owner sign in", "Create account", "Reset your password", "Set a new password"];
    for (const { locale } of ownerMarkets) {
      for (const heading of headings) {
        const value = translateOwnerAuth(locale, heading);
        if (locale.startsWith("en-")) expect(value).toBe(heading);
        else expect(value).not.toBe(heading);
      }
    }
  });
  it("localizes known credential errors but preserves provider and unknown-role wording", () => {
    expect(translateOwnerAuth("en-GB", "Email ou senha incorretos")).toBe("Incorrect email or password.");
    expect(translateOwnerAuth("fr-FR", "Email ou senha incorretos")).toBe("Adresse e-mail ou mot de passe incorrect");
    expect(translateOwnerAuth("fr-FR", "Invalid login credentials")).toBe("Adresse e-mail ou mot de passe incorrect");
    expect(translateOwnerAuth("de-CH", "Auth provider response")).toBe("Auth provider response");
    expect(translateOwnerAuth("pl-PL", "__proto__")).toBe("__proto__");
  });
});
