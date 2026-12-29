import { describe, expect, it } from "vitest";
import { findQuoteInSource } from "@/lib/matcher";

describe("findQuoteInSource", () => {
  it("matches an exact substring and returns exact indices", () => {
    const source = "5-page portfolio, live by 10 March. I will send photos.";
    const match = findQuoteInSource(source, "live by 10 March");
    expect(match).not.toBeNull();
    expect(source.slice(match!.start, match!.end)).toBe("live by 10 March");
  });

  it("ignores case differences", () => {
    const source = "Build a Modern Website Quickly.";
    const match = findQuoteInSource(source, "modern website");
    expect(match).not.toBeNull();
    expect(match!.matchedText).toBe("Modern Website");
    expect(source.slice(match!.start, match!.end)).toBe("Modern Website");
  });

  it("ignores extra whitespace and newlines", () => {
    const source = "We need a   5-page\n\tportfolio   live by 10 March.";
    const match = findQuoteInSource(source, "5-page portfolio live by 10 March");
    expect(match).not.toBeNull();
    expect(match!.matchedText).toBe("5-page\n\tportfolio   live by 10 March");
  });

  it("ignores straight vs curly quote-mark style", () => {
    const source = "Keep it \u201Cwarm and welcoming\u201D for our client\u2019s bakery.";
    const match = findQuoteInSource(source, `"warm and welcoming" for our client's bakery`);
    expect(match).not.toBeNull();
    expect(source.slice(match!.start, match!.end)).toBe(
      "\u201Cwarm and welcoming\u201D for our client\u2019s bakery",
    );
  });

  it("returns null for invented or non-matching quotes", () => {
    const source = "Build a modern website quickly.";
    expect(findQuoteInSource(source, "launch next Friday with budget $5,000")).toBeNull();
    expect(findQuoteInSource(source, "modern mobile app")).toBeNull();
    expect(findQuoteInSource(source, "   ")).toBeNull();
  });
});
