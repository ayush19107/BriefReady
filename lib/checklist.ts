import { AREA_META } from "./areas";
import { EDITED_BY_YOU_LABEL, TBC_TEXT } from "./constants";
import { DECISION_AREAS, type BriefItem, type ChecklistItem } from "./types";

/**
 * Seeds the editable deliverables checklist from verified brief items.
 * Only Confirmed items appear as concrete entries; every other area reads "To be confirmed".
 */
export function seedChecklistFromItems(items: BriefItem[]): ChecklistItem[] {
  const entries: ChecklistItem[] = [];

  for (const area of DECISION_AREAS) {
    const areaItems = items.filter((item) => item.area === area);
    const confirmedItems = areaItems.filter((item) => item.label === "Confirmed");

    if (confirmedItems.length > 0) {
      for (const item of confirmedItems) {
        entries.push({
          id: `check-${item.id}`,
          area,
          text: `${AREA_META[area].shortTitle}: ${item.detail}`,
          checked: false,
          isConfirmed: true,
          editedByUser: false,
        });
      }
    } else {
      entries.push({
        id: `check-tbc-${area}`,
        area,
        text: `${AREA_META[area].shortTitle}: ${TBC_TEXT}`,
        checked: false,
        isConfirmed: false,
        editedByUser: false,
      });
    }
  }

  return entries;
}

export function addChecklistItem(
  list: ChecklistItem[],
  rawText: string,
  id?: string,
): ChecklistItem[] {
  const text = rawText.trim();
  if (!text) return list;

  const entry: ChecklistItem = {
    id: id ?? `check-user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    area: "custom",
    text,
    checked: false,
    // Rule 5: user-added entries are tagged "Edited by you" and never become Confirmed.
    isConfirmed: false,
    editedByUser: true,
  };

  return [...list, entry];
}

export function updateChecklistItem(
  list: ChecklistItem[],
  id: string,
  rawText: string,
): ChecklistItem[] {
  const text = rawText.trim();
  if (!text) return list;

  return list.map((item) =>
    item.id === id
      ? {
          ...item,
          text,
          // Rule 5: user edits never promote status to Confirmed.
          editedByUser: true,
        }
      : item,
  );
}

export function toggleChecklistItem(list: ChecklistItem[], id: string): ChecklistItem[] {
  return list.map((item) =>
    item.id === id ? { ...item, checked: !item.checked } : item,
  );
}

export function removeChecklistItem(list: ChecklistItem[], id: string): ChecklistItem[] {
  return list.filter((item) => item.id !== id);
}

export function formatChecklistItemsText(
  list: ChecklistItem[],
  options?: { isSample?: boolean },
): string {
  const suffix = options?.isSample ? " (Sample)" : "";
  const lines = [`Project Checklist${suffix}`, ""];
  for (const entry of list) {
    const mark = entry.checked ? "x" : " ";
    const edited = entry.editedByUser ? ` [${EDITED_BY_YOU_LABEL}]` : "";
    lines.push(`- [${mark}] ${entry.text}${edited}`);
  }
  return lines.join("\n");
}
