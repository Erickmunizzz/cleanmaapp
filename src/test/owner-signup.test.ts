import { describe, expect, it } from "vitest";
import { ownerLanding, ownerSignupParameters, readSignupChoice, standaloneIntent } from "@/lib/owner-signup";

describe("owner onboarding", () => {
  it("preserves annual plan intent independently of the fixed canonical Auth return", () => {
    const signup=ownerSignupParameters(new URLSearchParams("plan=scale&interval=year"));
    expect(signup).toEqual({
      emailRedirectTo:"https://cleanmaapp.com/admin/login?confirmed=1",
      data:{cleanma_owner_signup:{version:1,plan:"scale",interval:"year"}},
    });
    expect(ownerLanding("/admin",new URLSearchParams("confirmed=1"),signup.data.cleanma_owner_signup))
      .toBe("/planos?plan=scale&interval=year");
    expect(ownerLanding("/admin",new URLSearchParams(),signup.data.cleanma_owner_signup)).toBe("/admin");
    expect(ownerLanding("/planos",new URLSearchParams(),signup.data.cleanma_owner_signup))
      .toBe("/planos?plan=scale&interval=year");
  });

  it("does not forward unsafe redirects or accept unknown plans or intervals", () => {
    for (const redirect of ["//example.invalid","/planos/other","/planos?x=back\\slash"]) {
      expect(ownerLanding("/admin",new URLSearchParams({next:redirect}),null)).toBe("/admin");
    }
    expect(readSignupChoice({plan:"constructor",interval:"year"})).toBeNull();
    expect(readSignupChoice({plan:"growth",interval:"weekly"})).toBeNull();
    expect(ownerLanding("/admin",new URLSearchParams({next:"/planos?checkout=returned"}),null)).toBe("/planos?checkout=returned");
  });
  it("preserves only selected standalone plans through signup and canonical confirmation", () => {
    const query = new URLSearchParams({ mode: "signup", extra: "advanced-multi-branch" });
    const signup = ownerSignupParameters(query);
    expect(standaloneIntent(query)).toBe("advanced-multi-branch");
    expect(signup.emailRedirectTo).toBe("https://cleanmaapp.com/admin/login?confirmed=1");
    expect(ownerLanding("/planos", new URLSearchParams("confirmed=1"), signup.data.cleanma_owner_signup))
      .toBe("/admin/standalone-products?extra=advanced-multi-branch");
    const signIn = new URLSearchParams({ next: "/admin/standalone-products?extra=branded-client-portal" });
    expect(standaloneIntent(signIn)).toBe("branded-client-portal");
    expect(ownerSignupParameters(signIn).data.cleanma_owner_signup.extra).toBe("branded-client-portal");
  });

  it("does not give standalone intent to staff invites, base plans or unsafe return URLs", () => {
    for (const query of [
      { invite: "draft", extra: "branded-client-portal" },
      { plan: "starter", extra: "advanced-multi-branch" },
      { extra: "open-redirect" },
      { next: "//example.invalid/admin/standalone-products?extra=advanced-multi-branch" },
      { next: "/admin/standalone-products/other?extra=branded-client-portal" },
      { next: "/admin/standalone-products?extra=constructor" },
    ]) expect(standaloneIntent(new URLSearchParams(query as Record<string, string>))).toBeNull();
  });
});
