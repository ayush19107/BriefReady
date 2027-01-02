import { AREA_META, getSortedQuestions } from "./areas";
import { EDITED_BY_YOU_LABEL, TBC_TEXT } from "./constants";
import {
  DECISION_AREAS,
  type BriefEditsMap,
  type BriefItem,
  type DecisionArea,
  type ItemLabel,
  type QuestionEditsMap,
} from "./types";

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
  options?: { isSample?: boolean; isBasicMode?: boolean },
): string {
  const suffix = options?.isBasicMode
    ? " (Basic mode: no AI analysis)"
    : options?.isSample
      ? " (Sample)"
      : "";
  const lines = [`Project Brief — ${title}${suffix}`, ""];
  for (const row of rows) {
    const displayLabel =
      options?.isBasicMode && row.label === "Missing" ? "Open question" : row.label;
    const tags: string[] = [displayLabel];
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

export const CHOICE_LETTERS = ["A", "B", "C"] as const;

export function formatQuestionsText(
  items: BriefItem[],
  options?: {
    isSample?: boolean;
    questionEdits?: QuestionEditsMap;
    selectedIds?: Set<string>;
  },
): string {
  const sorted = getSortedQuestions(items);
  const filtered = options?.selectedIds
    ? sorted.filter((item) => options.selectedIds!.has(item.id))
    : sorted;

  if (filtered.length === 0) return "";

  const suffix = options?.isSample ? " (Sample)" : "";
  const lines = [`Questions to confirm${suffix}`, ""];
  filtered.forEach((item, index) => {
    const edited = options?.questionEdits?.[item.id]?.trim();
    const text = edited && edited.length > 0 ? edited : item.question;
    const tag = edited && edited.length > 0 ? ` [${EDITED_BY_YOU_LABEL}]` : "";
    lines.push(`${index + 1}. [${AREA_META[item.area].title} — ${item.label}]${tag} ${text}`);
    const choices = item.options.slice(0, 3);
    if (choices.length > 0) {
      const formatted = choices.map((opt, idx) => `${CHOICE_LETTERS[idx]}) ${opt}`).join("   ");
      lines.push(`   ${formatted}`);
    }
  });
  return lines.join("\n");
}

export function buildSafeFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `briefready-${slug || "project-brief"}.md`;
}

export function formatBriefMarkdown(
  rows: BriefRow[],
  title: string,
  options?: {
    isSample?: boolean;
    isBasicMode?: boolean;
    checklist?: Array<{ text: string; checked: boolean; editedByUser: boolean }>;
    questionsText?: string;
  },
): string {
  const suffix = options?.isBasicMode
    ? " (Basic mode: no AI analysis)"
    : options?.isSample
      ? " (Sample data)"
      : "";
  const lines: string[] = [
    `# Project Brief — ${title}${suffix}`,
    "",
    "> Only Confirmed items appear as facts. Open fields read \"To be confirmed\". User edits remain tagged \"Edited by you\".",
    "",
    "## Brief",
    "",
  ];

  for (const row of rows) {
    const displayLabel =
      options?.isBasicMode && row.label === "Missing" ? "Open question" : row.label;
    const tags: string[] = [displayLabel];
    if (row.editedByUser) tags.push(EDITED_BY_YOU_LABEL);
    lines.push(`### ${row.title} \`${tags.join(" · ")}\``);
    lines.push("");
    lines.push(row.displayText);
    lines.push("");
  }

  if (options?.checklist && options.checklist.length > 0) {
    lines.push("## Deliverables checklist", "");
    for (const item of options.checklist) {
      const mark = item.checked ? "x" : " ";
      const edited = item.editedByUser ? ` [${EDITED_BY_YOU_LABEL}]` : "";
      lines.push(`- [${mark}] ${item.text}${edited}`);
    }
    lines.push("");
  }

  if (options?.questionsText && options.questionsText.trim().length > 0) {
    lines.push("## Questions to confirm", "", options.questionsText.trim(), "");
  }

  return lines.join("\n").trim() + "\n";
}
