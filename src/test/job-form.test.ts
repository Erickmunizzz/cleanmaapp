import {describe, expect, it} from "vitest";
import { jobSiteCoordinates, newJobChecklist } from "@/lib/job-form";
describe("shared job fields", () => {
  it("supports both optional coordinates and coordinates at 0", () => {
    expect(jobSiteCoordinates("", "")).toEqual({site_latitude: null, site_longitude: null});
    expect(jobSiteCoordinates("0", "-0.1276")).toEqual({site_latitude: 0, site_longitude: -0.1276});
  });
  it("rejects only one coordinate and invalid or out-of-range values", () => {
    expect(() => jobSiteCoordinates("51.5", "")).toThrow("both");
    expect(() => jobSiteCoordinates("91", "0")).toThrow("valid");
    expect(() => jobSiteCoordinates("0", "181")).toThrow("valid");
    expect(() => jobSiteCoordinates("Infinity", "0")).toThrow("valid");
  });
  it("starts new jobs with independent pending tasks", () => {
    const list = newJobChecklist();
    expect(list).toHaveLength(5);
    list[0]!.done = true;
    expect(newJobChecklist().every(task => !task.done)).toBe(true);
  });
});
