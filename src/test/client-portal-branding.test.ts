import { describe, expect, it } from "vitest";
import { resolvePortalBranding, validPortalColour, validPortalLogo } from "../lib/client-portal-branding";

const valid = {
  logo_data: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+bXH8AAAAASUVORK5CYII=",
  primary_color: "#123abc",
  accent_color: "#A1B2C3",
};

describe("public portal branding", () => {
  it("preserves valid colours and optional PNG without passing through private fields", () => {
    expect(resolvePortalBranding({ ...valid, company_id: "ignored" })).toEqual(valid);
    expect(resolvePortalBranding({ ...valid, logo_data: null })).toEqual({ ...valid, logo_data: null });
  });
  it("falls back to default branding for absent or invalid colours", () => {
    expect(resolvePortalBranding(null)).toBeNull();
    expect(resolvePortalBranding({ ...valid, primary_color: "red" })).toBeNull();
    expect(validPortalColour("#abcdef\n")).toBe(false);
  });
  it("does not embed SVGs or fetch remote images", () => {
    for (const logo of ["https://example.com/logo.png", "data:image/svg+xml;base64,AAAA", valid.logo_data+"\n"]) {
      expect(validPortalLogo(logo)).toBe(false);
      expect(resolvePortalBranding({ ...valid, logo_data: logo })?.logo_data).toBeNull();
    }
  });
});
