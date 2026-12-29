import { AREA_META, getSortedQuestions } from "./areas";
import { EDITED_BY_YOU_LABEL, TBC_TEXT } from "./constants";
import { DECISION_AREAS, type BriefEditsMap, type BriefItem, type DecisionArea, type ItemLabel } from "./types";

export interface BriefRow {
  area: DecisionArea;
  title: string;
  label: ItemLabel;
  displayText: string;
  confirmedItems: BriefItem[];
  editedByUser: boolean;
}

export interface ChecklistEntry {
  id: string;
  area: DecisionArea;
  text: string;
  isConfirmed: boolean;
}

export function buildBriefRows(items: BriefItem[], edits: BriefEditsMap = {}): BriefRow[] {
  return DECISION_AREAS.map((area) => {
    const areaItems = items.filter((item) => item.area === area);
    const confirmedItems = areaItems.filter((item) => item.label === "Confirmed");
    const hasUnclear = areaItems.some((item) => item.label === "Unclear");

    const baseLabel: ItemLabel =
      confirmedItems.length > 0 ? "Confirmed" : hasUnclear ? "Unclear" : "Missing";

    const edit = edits[area];
    const hasEdit = Boolean(edit && edit.value.trim().length > 0);

    const confirmedSummary = confirmedItems.map((item) => item.detail).join(" ");
    const displayText = hasEdit
      ? edit!.value.trim()
      : confirmedItems.length > 0
        ? confirmedSummary
        : TBC_TEXT;

    return {
      area,
      title: AREA_META[area].title,
      // Rule 5: user edits never change the label to Confirmed.
      label: baseLabel,
      displayText,
      confirmedItems,
      editedByUser: hasEdit,
    };
  });
}

export function buildChecklist(items: BriefItem[]): ChecklistEntry[] {
  const entries: ChecklistEntry[] = [];

  for (const area of DECISION_AREAS) {
    const areaItems = items.filter((item) => item.area === area);
    const confirmedItems = areaItems.filter((item) => item.label === "Confirmed");

    if (confirmedItems.length > 0) {
      for (const item of confirmedItems) {
        entries.push({
          id: `check-${item.id}`,
          area,
          text: `${AREA_META[area].shortTitle}: ${item.detail}`,
          isConfirmed: true,
        });
      }
    } else {
      entries.push({
        id: `check-tbc-${area}`,
        area,
        text: `${AREA_META[area].shortTitle}: ${TBC_TEXT}`,
        isConfirmed: false,
      });
    }
  }

  return entries;
}

export function formatBriefText(
  rows: BriefRow[],
  title: string,
  options?: { isSample?: boolean },
): string {
  const suffix = options?.isSample ? " (Sample)" : "";
  const lines = [`Project Brief — ${title}${suffix}`, ""];
  for (const row of rows) {
    const tags: string[] = [row.label];
    if (row.editedByUser) tags.push(EDITED_BY_YOU_LABEL);
    lines.push(`${row.title} [${tags.join(" · ")}]`);
    lines.push(row.displayText);
    lines.push("");
  }
  return lines.join("\n").trim();
}

export function formatChecklistText(
  entries: ChecklistEntry[],
  checkedIds: Set<string>,
  options?: { isSample?: boolean },
): string {
  const suffix = options?.isSample ? " (Sample)" : "";
  const lines = [`Project Checklist${suffix}`, ""];
  for (const entry of entries) {
    const mark = checkedIds.has(entry.id) ? "x" : " ";
    lines.push(`- [${mark}] ${entry.text}`);
  }
  return lines.join("\n");
}

export function formatQuestionsText(
  items: BriefItem[],
  options?: { isSample?: boolean },
): string {
  const sorted = getSortedQuestions(items);
  if (sorted.length === 0) return "No open questions.";
  const suffix = options?.isSample ? " (Sample)" : "";
  const lines = [`Questions to confirm${suffix}`, ""];
  sorted.forEach((item, index) => {
    lines.push(`${index + 1}. [${AREA_META[item.area].title} — ${item.label}] ${item.question}`);
  });
  return lines.join("\n");
}
