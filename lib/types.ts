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

export type AnalysisSource = "ai" | "sample" | "basic";

export type AnalysisErrorCode =
  | "EMPTY_OR_SHORT"
  | "TOO_LONG"
  | "NO_API_KEY"
  | "RATE_LIMIT"
  | "AI_FAILURE";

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

export type QuestionEditsMap = Record<string, string>;

export interface ChecklistItem {
  id: string;
  area: DecisionArea | "custom";
  text: string;
  checked: boolean;
  isConfirmed: boolean;
  editedByUser: boolean;
}

export interface ConflictChange {
  id: string;
  area: DecisionArea;
  targetItemId: string;
  oldItem: BriefItem;
  newDetail: string;
  newLabel: Exclude<ItemLabel, "Missing">;
  newQuote: string;
  newStart: number;
  newEnd: number;
  newQuestion: string;
  newOptions: string[];
}

export interface NewAddition {
  id: string;
  area: DecisionArea;
  detail: string;
  label: Exclude<ItemLabel, "Missing">;
  quote: string;
  start: number;
  end: number;
  question: string;
  options: string[];
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  summary: string;
  snapshotItems: BriefItem[];
  snapshotChecklist: ChecklistItem[];
  snapshotConflicts: ConflictChange[];
  snapshotAdditions: NewAddition[];
}

export type ThemeMode = "light" | "dark";

export interface AnalysisMeta {
  status: "idle" | "ready" | "not_project_request" | "error";
  source: AnalysisSource | null;
  discardedCount: number;
  nonProjectReason: string;
  errorCode: AnalysisErrorCode | null;
  errorMessage: string;
  sampleTitle: string | null;
}

export interface PersistedBriefState {
  activeSampleId: string | null;
  requestText: string;
  items: BriefItem[];
  analysisMeta: AnalysisMeta;
  edits: BriefEditsMap;
  checklist: ChecklistItem[];
  questionEdits: QuestionEditsMap;
  selectedQuestionIds: string[];
  pendingConflicts: ConflictChange[];
  pendingAdditions: NewAddition[];
  changeHistory: HistoryEntry[];
  replyDraft: string;
}
