import * as React from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, from, getPosition } = vi.hoisted(() => ({
  rpc: vi.fn(), from: vi.fn(), getPosition: vi.fn(),
}));
const userId = "test-cleaner";
const jobId = "test-job";
const tagCode = "CLEANMA-NFC-TEST";
const coords = { latitude: 51.5074, longitude: -0.1278 };
const scheduledDate = "2026-11-27T10:00:00Z";

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc, from,
    auth: {
      getSession: async () => ({ data: { session: { user: { id: userId } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    channel: () => {const channel = {on: () => channel, subscribe: () => channel}; return channel;},
    removeChannel: async () => {},
  }),
}));

type Result = {
  workspace: null | { jobs: Array<{ status: string; check_out_at: string | null }> };
  busy: boolean;
  error: string;
  notice: string;
  pending: number;
  nfc: (job: string, status: string) => Promise<boolean | undefined>;
  cancelNfc: () => void;
};

class MockReader {
  static last: MockReader | undefined;
  signal?: AbortSignal;
  onreading: ((event: {
    message: { records: Array<{ recordType: string; data: Uint8Array; encoding: string }> };
  }) => void) | null = null;
  onreadingerror: (() => void) | null = null;
  constructor() { MockReader.last = this; }
  async scan({ signal }: { signal: AbortSignal }) { this.signal = signal; }
  tap(code: string) {
    this.onreading?.({ message: { records: [
      { recordType: "text", data: new TextEncoder().encode(code), encoding: "utf-8" },
    ] } });
  }
}
const documentWindow = window;
const initialSecure = Object.getOwnPropertyDescriptor(documentWindow, "isSecureContext");
const initialGeolocation = Object.getOwnPropertyDescriptor(navigator, "geolocation");
const initialNdef = Object.getOwnPropertyDescriptor(documentWindow, "NDEFReader");
let useCleaner: (react: typeof React) => Result;
let readTag: (signal: AbortSignal) => Promise<string>;

function restore(obj: object, key: string, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(obj, key, descriptor);
  else Reflect.deleteProperty(obj, key);
}
function testWorkspace(status: "in_progress" | "completed", checkedOutAt: string | null) {
  return {
    profile: { id: userId, company_id: "test-company", name: "Test Cleaner" },
    staff: { id: "test-staff" }, managers: [],
    jobs: [{
      id: jobId, title: "Test visit", status, scheduled_date: scheduledDate,
      checklist: [{ label: "Test task", done: true }],
      check_in_at: scheduledDate, check_out_at: checkedOutAt,
    }],
  };
}
const attendanceCalls = () => rpc.mock.calls.filter(([name]) => name === "cleaner_nfc_attendance");
const waitForReader = () => waitFor(() => {
  expect(MockReader.last?.onreading).toBeTypeOf("function");
  return MockReader.last!;
});

beforeAll(async () => {
  vi.stubGlobal("CLEANER_SUPABASE_URL", "https://offline-test.invalid");
  vi.stubGlobal("CLEANER_SUPABASE_KEY", "fake-test-key");
  // @ts-expect-error The standalone Cleaner source is JavaScript.
  ({ useCleaner } = await import("../../cleaner/src/use-cleaner.js"));
  // @ts-expect-error The standalone Cleaner source is JavaScript.
  ({ readTag } = await import("../../cleaner/src/mobile.js"));
  vi.unstubAllGlobals();
});
beforeEach(() => {
  localStorage.clear();
  rpc.mockReset(); from.mockReset(); getPosition.mockReset();
  MockReader.last = undefined;
  Object.defineProperty(documentWindow, "isSecureContext", { configurable: true, value: true });
  Object.defineProperty(documentWindow, "NDEFReader", { configurable: true, value: MockReader });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: getPosition } });
  getPosition.mockImplementation((success) => success({ coords }));
  let status: "in_progress" | "completed" = "in_progress";
  let checkout: string | null = null;
  rpc.mockImplementation(async (name, payload) => {
    if (name === "current_subscription_access") return { data: { active: true, role: "cleaner" } };
    if (name === "cleaner_workspace") return { data: testWorkspace(status, checkout) };
    if (name === "cleaner_set_task") return { error: { message: "Pending change could not sync." } };
    if (name === "cleaner_nfc_attendance") {
      if (payload.tag !== tagCode) return { error: { message: "Tag does not match this assigned location" } };
      status = "completed"; checkout = "2026-11-27T11:00:00Z";
      return { data: null };
    }
    throw Error("Unexpected test RPC " + name);
  });
  from.mockImplementation((table) => {
    const result = Promise.resolve({ data: table === "profiles" ? { must_change_password: false } : [] });
    const builder = {
      select: () => builder, eq: () => builder, or: () => builder,
      order: () => builder, limit: () => builder, maybeSingle: () => builder,
      then: result.then.bind(result),
    };
    return builder;
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  restore(documentWindow, "isSecureContext", initialSecure);
  restore(documentWindow, "NDEFReader", initialNdef);
  restore(navigator, "geolocation", initialGeolocation);
  localStorage.clear();
});

async function mountedWorkspace() {
  const hook = renderHook(() => useCleaner(React));
  await waitFor(() => expect(hook.result.current.workspace?.jobs[0]?.status).toBe("in_progress"));
  return hook;
}

describe("hardware-free Cleaner NFC checkout", () => {
  it("decodes an NDEF tag, reads GPS, calls the real hook RPC and shows the refreshed completion", async () => {
    const { result } = await mountedWorkspace();
    let pending!: ReturnType<Result["nfc"]>;
    act(() => { pending = result.current.nfc(jobId, "completed"); });
    const reader = await waitForReader();
    expect(getPosition).not.toHaveBeenCalled();
    expect(attendanceCalls()).toHaveLength(0);
    await act(async () => {
      reader.tap("  " + tagCode + "  ");
      expect(await pending).toBe(true);
    });
    expect(getPosition).toHaveBeenCalledTimes(1);
    expect(attendanceCalls()).toEqual([["cleaner_nfc_attendance", {
      target_job: jobId, tag: tagCode, action: "completed", ...coords,
    }]]);
    expect(result.current.workspace?.jobs[0]).toMatchObject({
      status: "completed", check_out_at: "2026-11-27T11:00:00Z",
    });
    expect(result.current.notice).toBe("Verified attendance saved.");
    expect(reader.signal?.aborted).toBe(true);
    expect(reader.onreading).toBeNull();
  });

  it("keeps the job open when the server rejects an unregistered tag", async () => {
    const { result } = await mountedWorkspace();
    let pending!: ReturnType<Result["nfc"]>;
    act(() => { pending = result.current.nfc(jobId, "completed"); });
    const reader = await waitForReader();
    await act(async () => { reader.tap("WRONG-TAG"); expect(await pending).toBe(false); });
    expect(attendanceCalls()).toHaveLength(1);
    expect(result.current.error).toBe("Tag does not match this assigned location");
    expect(result.current.notice).toBe("");
    expect(result.current.workspace?.jobs[0]?.status).toBe("in_progress");
  });

  it("does not write when Android denies the location permission", async () => {
    getPosition.mockImplementation((_success, failure) => failure({ code: 1 }));
    const { result } = await mountedWorkspace();
    let pending!: ReturnType<Result["nfc"]>;
    act(() => { pending = result.current.nfc(jobId, "completed"); });
    const reader = await waitForReader();
    await act(async () => { reader.tap(tagCode); expect(await pending).toBe(false); });
    expect(result.current.error).toContain("Location permission denied");
    expect(attendanceCalls()).toHaveLength(0);
  });

  it("does not write if the user leaves after reading the tag but before receiving GPS", async () => {
    let getGpsResult!: (location: { coords: typeof coords }) => void;
    getPosition.mockImplementation(success => { getGpsResult = success; });
    const { result } = await mountedWorkspace();
    let pending!: ReturnType<Result["nfc"]>;
    act(() => { pending = result.current.nfc(jobId, "completed"); });
    const reader = await waitForReader();
    act(() => reader.tap(tagCode));
    await waitFor(() => expect(getPosition).toHaveBeenCalledTimes(1));
    await act(async () => {
      result.current.cancelNfc();
      getGpsResult({ coords });
      expect(await pending).toBe(false);
    });
    expect(result.current.error).toBe("Attendance scan cancelled.");
    expect(attendanceCalls()).toHaveLength(0);
    expect(result.current.workspace?.jobs[0]?.status).toBe("in_progress");
  });

  it("does not start scanning while a pending checklist entry cannot sync", async () => {
    localStorage.setItem("cleanma-cleaner-v1:" + userId, JSON.stringify({
      savedAt: Date.now(), workspace: testWorkspace("in_progress", null),
      queue: [{ job: jobId, index: 0, expected: { label: "Test task" }, done: true }],
    }));
    const { result } = await mountedWorkspace();
    await waitFor(() => expect(result.current.pending).toBe(1));
    await act(async () => { expect(await result.current.nfc(jobId, "completed")).toBe(false); });
    expect(result.current.error).toBe("Sync pending checklist changes first.");
    expect(MockReader.last).toBeUndefined();
    expect(getPosition).not.toHaveBeenCalled();
    expect(attendanceCalls()).toHaveLength(0);
  });

  it("instructs the iframe user to open the standalone HTTPS page without starting a scan", async () => {
    const FrameReader = vi.fn();
    vi.stubGlobal("window", { isSecureContext: true, NDEFReader: FrameReader, top: {} });
    try {
      await expect(readTag(new AbortController().signal)).rejects.toThrow("https://cleanmaapp.com/cleaner.html");
      expect(FrameReader).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
});
