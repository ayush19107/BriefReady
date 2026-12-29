import { describe, expect, it } from "vitest";
import { SAMPLE_REQUESTS, getSampleById } from "@/lib/samples";
import { DECISION_AREAS } from "@/lib/types";
import { buildTextSegments } from "@/lib/segments";

describe("SAMPLE_REQUESTS", () => {
  it("provides exactly three sample requests", () => {
    expect(SAMPLE_REQUESTS).toHaveLength(3);
  });

  it("covers all 9 decision areas in every sample", () => {
    for (const sample of SAMPLE_REQUESTS) {
      const covered = new Set(sample.items.map((item) => item.area));
      for (const area of DECISION_AREAS) {
        expect(covered.has(area), `${sample.id} missing area ${area}`).toBe(true);
      }
    }
  });

  it("uses exact substring quotes for every Confirmed and Unclear item", () => {
    for (const sample of SAMPLE_REQUESTS) {
      for (const item of sample.items) {
        if (item.label === "Missing") {
          expect(item.quote).toBe("");
          expect(item.start).toBe(-1);
          expect(item.end).toBe(-1);
          expect(item.question.length).toBeGreaterThan(0);
        } else {
          expect(item.start).toBeGreaterThanOrEqual(0);
          expect(item.end).toBeGreaterThan(item.start);
          expect(sample.text.slice(item.start, item.end)).toBe(item.quote);
        }
      }
    }
  });

  it("reconstructs original text identically from buildTextSegments", () => {
    for (const sample of SAMPLE_REQUESTS) {
      const segments = buildTextSegments(sample.text, sample.items);
      expect(segments.map((s) => s.text).join("")).toBe(sample.text);
    }
  });

  it("finds samples by id and returns null for unknown ids", () => {
    expect(getSampleById("bakery-site")?.title).toBe("Neighborhood Bakery Website");
    expect(getSampleById("nonexistent")).toBeNull();
    expect(getSampleById(null)).toBeNull();
  });
});
