import { afterEach, describe, expect, it, vi } from "vitest";
import { readStorage, removeStorage, writeStorage } from "@/lib/storage";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("storage helpers", () => {
  it("returns fallback cleanly when window is undefined", () => {
    expect(readStorage("k", "fallback")).toBe("fallback");
    expect(writeStorage("k", { a: 1 })).toBe(false);
    expect(removeStorage("k")).toBe(false);
  });

  it("catches localStorage errors safely", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("denied");
        },
        setItem: () => {
          throw new Error("quota");
        },
        removeItem: () => {
          throw new Error("denied");
        },
      },
    });

    expect(readStorage("k", { ok: true })).toEqual({ ok: true });
    expect(writeStorage("k", { ok: false })).toBe(false);
    expect(removeStorage("k")).toBe(false);
  });

  it("reads and writes JSON values when localStorage works", () => {
    const map = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => map.get(key) ?? null,
        setItem: (key: string, value: string) => {
          map.set(key, value);
        },
        removeItem: (key: string) => {
          map.delete(key);
        },
      },
    });

    expect(writeStorage("sample", { count: 3 })).toBe(true);
    expect(readStorage("sample", { count: 0 })).toEqual({ count: 3 });
    expect(removeStorage("sample")).toBe(true);
    expect(readStorage("sample", { count: 0 })).toEqual({ count: 0 });
  });
});
