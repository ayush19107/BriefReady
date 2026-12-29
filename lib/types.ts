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

export type AnalysisSource = "ai" | "sample";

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
  replyDraft: string;
}
