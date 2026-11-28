import {describe, expect, it} from "vitest";
import { jobSiteCoordinates, londonJobInstant, newJobChecklist } from "@/lib/job-form";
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

describe("London scheduling time", () => {
  it("is independent of the browser timezone in winter and summer", () => {
    expect(londonJobInstant("2026-01-20", "09:00")).toBe("2026-01-20T09:00:00.000Z");
    expect(londonJobInstant("2026-07-14", "09:00")).toBe("2026-07-14T08:00:00.000Z");
    expect(londonJobInstant("2026-07-14", "00:30")).toBe("2026-07-13T23:30:00.000Z");
  });
  it("rejects the skipped spring hour and impossible dates, and keeps the calendar's autumn convention", () => {
    expect(() => londonJobInstant("2026-03-29", "01:30")).toThrow("does not exist");
    expect(() => londonJobInstant("2026-02-30", "12:00")).toThrow("valid");
    expect(londonJobInstant("2026-10-25", "01:30")).toBe("2026-10-25T01:30:00.000Z");
  });
});
