export const DECISION_AREAS = [
  "purpose",
  "pages_and_features",
  "deliverables",
  "constraints",
  "deadline",
  "content_provider",
  "responsibilities",
  "done_criteria",
  "style",
] as const;

export type DecisionArea = (typeof DECISION_AREAS)[number];

export type ItemLabel = "Confirmed" | "Unclear" | "Missing";

export type ItemSource = "request" | "reply" | "user";

export interface BriefItem {
  id: string;
  area: DecisionArea;
  detail: string;
  label: ItemLabel;
  quote: string;
  start: number;
  end: number;
  source: ItemSource;
  question: string;
  options: string[];
}

export interface SampleRequest {
  id: string;
  title: string;
  clientType: string;
  summary: string;
  text: string;
  items: BriefItem[];
}

export interface BriefEdit {
  value: string;
  editedByUser: true;
  updatedAt: string;
}

export type BriefEditsMap = Partial<Record<DecisionArea, BriefEdit>>;

export type ThemeMode = "light" | "dark";

export interface PersistedBriefState {
  activeSampleId: string | null;
  requestText: string;
  edits: BriefEditsMap;
  checkedIds: string[];
  replyDraft: string;
}
