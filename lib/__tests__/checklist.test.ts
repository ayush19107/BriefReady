import { describe, expect, it } from "vitest";
import {
  addChecklistItem,
  formatChecklistItemsText,
  removeChecklistItem,
  seedChecklistFromItems,
  toggleChecklistItem,
  updateChecklistItem,
} from "@/lib/checklist";
import { EDITED_BY_YOU_LABEL, TBC_TEXT } from "@/lib/constants";
import { SAMPLE_REQUESTS } from "@/lib/samples";

describe("checklist helpers", () => {
  it("seeds checklist using only Confirmed items and TBC placeholders", () => {
    const bakery = SAMPLE_REQUESTS[0]!;
    const list = seedChecklistFromItems(bakery.items);

    const confirmed = list.filter((entry) => entry.isConfirmed);
    const unconfirmed = list.filter((entry) => !entry.isConfirmed);

    expect(confirmed.length).toBeGreaterThan(0);
    expect(unconfirmed.every((entry) => entry.text.includes(TBC_TEXT))).toBe(true);
    expect(list.every((entry) => entry.editedByUser === false)).toBe(true);
  });

  it("supports add, edit, tick, and remove while preserving Edited by you", () => {
    const bakery = SAMPLE_REQUESTS[0]!;
    let list = seedChecklistFromItems(bakery.items);
    const initialCount = list.length;

    // Add
    list = addChecklistItem(list, "Confirm domain DNS transfer", "user-1");
    expect(list).toHaveLength(initialCount + 1);
    const added = list.find((entry) => entry.id === "user-1")!;
    expect(added.editedByUser).toBe(true);
    expect(added.isConfirmed).toBe(false);

    // Edit
    list = updateChecklistItem(list, "user-1", "Confirm DNS transfer with client");
    const edited = list.find((entry) => entry.id === "user-1")!;
    expect(edited.text).toBe("Confirm DNS transfer with client");
    expect(edited.editedByUser).toBe(true);
    expect(edited.isConfirmed).toBe(false);

    // Tick
    list = toggleChecklistItem(list, "user-1");
    expect(list.find((entry) => entry.id === "user-1")?.checked).toBe(true);

    // Format
    const text = formatChecklistItemsText(list, { isSample: true });
    expect(text).toContain(`- [x] Confirm DNS transfer with client [${EDITED_BY_YOU_LABEL}]`);

    // Remove
    list = removeChecklistItem(list, "user-1");
    expect(list).toHaveLength(initialCount);
    expect(list.find((entry) => entry.id === "user-1")).toBeUndefined();
  });

  it("ignores blank additions and blank edits", () => {
    const bakery = SAMPLE_REQUESTS[0]!;
    const list = seedChecklistFromItems(bakery.items);
    expect(addChecklistItem(list, "   ")).toHaveLength(list.length);
    const first = list[0]!;
    expect(updateChecklistItem(list, first.id, "   ")[0]?.text).toBe(first.text);
  });
});
