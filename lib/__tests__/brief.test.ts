import { describe, expect, it } from "vitest";
import {
  buildBriefRows,
  buildChecklist,
  formatBriefText,
  formatChecklistText,
  formatQuestionsText,
} from "@/lib/brief";
import { EDITED_BY_YOU_LABEL, TBC_TEXT } from "@/lib/constants";
import { SAMPLE_REQUESTS } from "@/lib/samples";

describe("brief helpers", () => {
  it("uses To be confirmed for Unclear and Missing areas", () => {
    const bakery = SAMPLE_REQUESTS[0]!;
    const rows = buildBriefRows(bakery.items);

    const deliverables = rows.find((r) => r.area === "deliverables");
    expect(deliverables?.label).toBe("Missing");
    expect(deliverables?.displayText).toBe(TBC_TEXT);

    const deadline = rows.find((r) => r.area === "deadline");
    expect(deadline?.label).toBe("Unclear");
    expect(deadline?.displayText).toBe(TBC_TEXT);

    const purpose = rows.find((r) => r.area === "purpose");
    expect(purpose?.label).toBe("Confirmed");
    expect(purpose?.displayText).not.toBe(TBC_TEXT);
  });

  it("tags user edits as Edited by you without promoting label to Confirmed", () => {
    const bakery = SAMPLE_REQUESTS[0]!;
    const rows = buildBriefRows(bakery.items, {
      deadline: {
        value: "Aiming for October 12 (waiting for client email).",
        editedByUser: true,
        updatedAt: "2026-12-29T00:00:00.000Z",
      },
      deliverables: {
        value: "Squarespace site handover with editor access.",
        editedByUser: true,
        updatedAt: "2026-12-29T00:00:00.000Z",
      },
    });

    const deadline = rows.find((r) => r.area === "deadline");
    expect(deadline?.label).toBe("Unclear");
    expect(deadline?.editedByUser).toBe(true);
    expect(deadline?.displayText).toContain("October 12");

    const deliverables = rows.find((r) => r.area === "deliverables");
    expect(deliverables?.label).toBe("Missing");
    expect(deliverables?.editedByUser).toBe(true);

    const text = formatBriefText(rows, bakery.title);
    expect(text).toContain(EDITED_BY_YOU_LABEL);
    expect(text).toContain("Deadline [Unclear · Edited by you]");
  });

  it("builds checklist using only Confirmed items and TBC placeholders", () => {
    const bakery = SAMPLE_REQUESTS[0]!;
    const entries = buildChecklist(bakery.items);

    const confirmedEntries = entries.filter((e) => e.isConfirmed);
    const tbcEntries = entries.filter((e) => !e.isConfirmed);

    expect(confirmedEntries.length).toBeGreaterThan(0);
    expect(tbcEntries.every((e) => e.text.includes(TBC_TEXT))).toBe(true);

    const formatted = formatChecklistText(entries, new Set([confirmedEntries[0]!.id]));
    expect(formatted).toContain("- [x]");
    expect(formatted).toContain("- [ ]");
  });

  it("formats only selected and edited open questions for copy", () => {
    const bakery = SAMPLE_REQUESTS[0]!;
    const allFormatted = formatQuestionsText(bakery.items);
    expect(allFormatted).toContain("Questions to confirm");
    expect(allFormatted).toContain("1.");

    const firstOpen = bakery.items.find((i) => i.label !== "Confirmed")!;
    const selective = formatQuestionsText(bakery.items, {
      selectedIds: new Set([firstOpen.id]),
      questionEdits: { [firstOpen.id]: "Custom wording for the client?" },
    });
    expect(selective).toContain(`1. [`);
    expect(selective).toContain(`[${EDITED_BY_YOU_LABEL}]`);
    expect(selective).toContain("Custom wording for the client?");
    expect(selective).not.toContain("2. [");

    expect(formatQuestionsText(bakery.items, { selectedIds: new Set() })).toBe("");
  });
});
