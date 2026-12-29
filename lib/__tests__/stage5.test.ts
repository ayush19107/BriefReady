import { describe, expect, it } from "vitest";
import { getSettledAreasProgress } from "@/lib/areas";
import { buildBriefRows, buildSafeFilename, formatBriefMarkdown } from "@/lib/brief";
import { EDITED_BY_YOU_LABEL, TBC_TEXT } from "@/lib/constants";
import { SAMPLE_REQUESTS } from "@/lib/samples";
import type { BriefItem } from "@/lib/types";

describe("Stage 5 helpers", () => {
  it("counts settled areas strictly (Confirmed present AND no Unclear items)", () => {
    expect(getSettledAreasProgress([]).settled).toBe(0);
    expect(getSettledAreasProgress([]).total).toBe(9);

    const mixed: BriefItem[] = [
      {
        id: "p1",
        area: "purpose",
        detail: "Book weddings",
        label: "Confirmed",
        quote: "book weddings",
        start: 0,
        end: 13,
        source: "request",
        question: "",
        options: [],
      },
      // pages_and_features has BOTH Confirmed and Unclear -> NOT settled!
      {
        id: "pg1",
        area: "pages_and_features",
        detail: "Home page",
        label: "Confirmed",
        quote: "Home page",
        start: 0,
        end: 9,
        source: "request",
        question: "",
        options: [],
      },
      {
        id: "pg2",
        area: "pages_and_features",
        detail: "Maybe blog",
        label: "Unclear",
        quote: "maybe blog",
        start: 10,
        end: 20,
        source: "request",
        question: "Include blog?",
        options: ["Yes", "No", "Later"],
      },
    ];

    const progress = getSettledAreasProgress(mixed);
    expect(progress.settled).toBe(1);
    expect(progress.areaStatuses.find((a) => a.area === "purpose")?.isSettled).toBe(true);
    expect(progress.areaStatuses.find((a) => a.area === "pages_and_features")?.isSettled).toBe(false);
    expect(progress.areaStatuses.find((a) => a.area === "pages_and_features")?.status).toBe("Unclear");
  });

  it("formats portable Markdown preserving TBC, Edited by you, and Sample label", () => {
    const bakery = SAMPLE_REQUESTS[0]!;
    const rows = buildBriefRows(bakery.items, {
      deadline: {
        value: "Working target: 20 January",
        editedByUser: true,
        updatedAt: "2026-12-29T00:00:00.000Z",
      },
    });

    const md = formatBriefMarkdown(rows, bakery.title, {
      isSample: true,
      checklist: [
        { text: "Purpose: Launch bakery site", checked: true, editedByUser: false },
        { text: "DNS handover", checked: false, editedByUser: true },
      ],
      questionsText: "1. What is the deadline?",
    });

    expect(md).toContain("# Project Brief — Neighborhood Bakery Website (Sample data)");
    expect(md).toContain(TBC_TEXT);
    expect(md).toContain(EDITED_BY_YOU_LABEL);
    expect(md).toContain("- [x] Purpose: Launch bakery site");
    expect(md).toContain(`- [ ] DNS handover [${EDITED_BY_YOU_LABEL}]`);
    expect(md).toContain("1. What is the deadline?");
  });

  it("builds safe filenames for Markdown download", () => {
    expect(buildSafeFilename("Neighborhood Bakery Website!")).toBe(
      "briefready-neighborhood-bakery-website.md",
    );
    expect(buildSafeFilename("   ")).toBe("briefready-project-brief.md");
  });
});
