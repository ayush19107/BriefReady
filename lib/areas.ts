import { DECISION_AREAS, type BriefItem, type DecisionArea, type ItemLabel } from "./types";
import { TOP_QUESTIONS_LIMIT } from "./constants";

export interface AreaMeta {
  area: DecisionArea;
  title: string;
  shortTitle: string;
  priority: 1 | 2 | 3 | 4;
  missingQuestion: string;
  missingOptions: string[];
}

export const AREA_META: Record<DecisionArea, AreaMeta> = {
  purpose: {
    area: "purpose",
    title: "Purpose",
    shortTitle: "Purpose",
    priority: 1,
    missingQuestion: "What main outcome should this project achieve?",
    missingOptions: ["Generate enquiries", "Sell online", "Share information", "Support a launch"],
  },
  pages_and_features: {
    area: "pages_and_features",
    title: "Pages and features",
    shortTitle: "Scope",
    priority: 1,
    missingQuestion: "Which specific pages and features need to be included?",
    missingOptions: ["Home, About, Contact", "Landing page + form", "Product catalog", "Booking flow"],
  },
  deliverables: {
    area: "deliverables",
    title: "Deliverables",
    shortTitle: "Deliverables",
    priority: 1,
    missingQuestion: "What exact files or finished assets should be handed over?",
    missingOptions: ["Live website", "Figma designs", "Design + code", "Copy + build"],
  },
  deadline: {
    area: "deadline",
    title: "Deadline",
    shortTitle: "Deadline",
    priority: 2,
    missingQuestion: "What is the target launch date or hard deadline?",
    missingOptions: ["Specific date to agree", "Flexible within 4–6 weeks", "Fixed event date"],
  },
  content_provider: {
    area: "content_provider",
    title: "Content provider",
    shortTitle: "Content",
    priority: 2,
    missingQuestion: "Who will supply the final text, images, and logo files?",
    missingOptions: ["Client supplies all copy and images", "Freelancer writes copy", "Shared effort"],
  },
  responsibilities: {
    area: "responsibilities",
    title: "Responsibilities",
    shortTitle: "Roles",
    priority: 2,
    missingQuestion: "Who handles hosting, domain setup, QA, and ongoing edits after launch?",
    missingOptions: ["Client handles hosting & domain", "Freelancer sets up hosting", "To be split at kickoff"],
  },
  constraints: {
    area: "constraints",
    title: "Constraints",
    shortTitle: "Constraints",
    priority: 2,
    missingQuestion: "Are there any budget, platform, accessibility, or technical constraints?",
    missingOptions: ["Existing platform must stay", "Budget cap to share", "No fixed constraints yet"],
  },
  done_criteria: {
    area: "done_criteria",
    title: "Done criteria",
    shortTitle: "Done criteria",
    priority: 3,
    missingQuestion: "How will both sides agree the project is complete and ready for sign-off?",
    missingOptions: ["Live on client domain", "Stakeholder sign-off + mobile check", "All agreed pages approved"],
  },
  style: {
    area: "style",
    title: "Style",
    shortTitle: "Style",
    priority: 4,
    missingQuestion: "Are there brand guidelines, colors, or reference sites to follow?",
    missingOptions: ["Existing brand kit", "Will share 2–3 examples", "Open to direction"],
  },
};

export interface GroupedArea {
  meta: AreaMeta;
  items: BriefItem[];
  dominantLabel: ItemLabel;
}

export function getDominantLabel(items: BriefItem[]): ItemLabel {
  if (items.length === 0) return "Missing";
  if (items.some((item) => item.label === "Confirmed")) return "Confirmed";
  if (items.some((item) => item.label === "Unclear")) return "Unclear";
  return "Missing";
}

export function groupItemsByArea(items: BriefItem[]): GroupedArea[] {
  return DECISION_AREAS.map((area) => {
    const meta = AREA_META[area];
    const areaItems = items.filter((item) => item.area === area);
    return {
      meta,
      items: areaItems,
      dominantLabel: getDominantLabel(areaItems),
    };
  });
}

export function countByLabel(items: BriefItem[]): Record<ItemLabel, number> {
  const counts: Record<ItemLabel, number> = {
    Confirmed: 0,
    Unclear: 0,
    Missing: 0,
  };
  for (const item of items) {
    counts[item.label] += 1;
  }
  return counts;
}

export function getSortedQuestions(items: BriefItem[]): BriefItem[] {
  return items
    .filter((item) => item.label !== "Confirmed" && item.question.trim().length > 0)
    .sort((a, b) => {
      const priorityDiff = AREA_META[a.area].priority - AREA_META[b.area].priority;
      if (priorityDiff !== 0) return priorityDiff;
      if (a.label !== b.label) {
        return a.label === "Missing" ? -1 : 1;
      }
      return DECISION_AREAS.indexOf(a.area) - DECISION_AREAS.indexOf(b.area);
    });
}

export function splitQuestions(
  questions: BriefItem[],
  limit: number = TOP_QUESTIONS_LIMIT,
): { top: BriefItem[]; rest: BriefItem[] } {
  return {
    top: questions.slice(0, limit),
    rest: questions.slice(limit),
  };
}

export interface SettledAreasProgress {
  settled: number;
  total: number;
  areaStatuses: Array<{
    area: DecisionArea;
    title: string;
    status: ItemLabel;
    isSettled: boolean;
  }>;
}

/**
 * Counts how many of the 9 canonical decision areas are strictly settled.
 * An area is settled only when it has at least one Confirmed item and NO Unclear items.
 */
export function getSettledAreasProgress(items: BriefItem[]): SettledAreasProgress {
  const areaStatuses = DECISION_AREAS.map((area) => {
    const areaItems = items.filter((item) => item.area === area);
    const hasConfirmed = areaItems.some((item) => item.label === "Confirmed");
    const hasUnclear = areaItems.some((item) => item.label === "Unclear");

    const status: ItemLabel = hasUnclear
      ? "Unclear"
      : hasConfirmed
        ? "Confirmed"
        : "Missing";

    return {
      area,
      title: AREA_META[area].title,
      status,
      isSettled: hasConfirmed && !hasUnclear,
    };
  });

  return {
    settled: areaStatuses.filter((entry) => entry.isSettled).length,
    total: DECISION_AREAS.length,
    areaStatuses,
  };
}
