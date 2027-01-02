"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSortedQuestions } from "@/lib/areas";
import { runBasicMode } from "@/lib/basic-mode";
import {
  addChecklistItem as addChecklistItemPure,
  removeChecklistItem as removeChecklistItemPure,
  seedChecklistFromItems,
  toggleChecklistItem as toggleChecklistItemPure,
  updateChecklistItem as updateChecklistItemPure,
} from "@/lib/checklist";
import { MAX_REQUEST_CHARS, MIN_REQUEST_CHARS, STORAGE_KEYS } from "@/lib/constants";
import {
  applyConflictResolution,
  applyLetterAnswers,
  approveNewAddition,
  parseLetterAnswers,
} from "@/lib/reply";
import { findMatchingSampleByText, getSampleById } from "@/lib/samples";
import { AnalyzeApiResponseSchema, ReplyApiResponseSchema } from "@/lib/schemas";
import { readStorage, removeStorage, writeStorage } from "@/lib/storage";
import type {
  AnalysisErrorCode,
  AnalysisMeta,
  BriefEditsMap,
  BriefItem,
  ChecklistItem,
  ConflictChange,
  DecisionArea,
  HistoryEntry,
  NewAddition,
  PersistedBriefState,
  QuestionEditsMap,
  ThemeMode,
} from "@/lib/types";

const DEFAULT_META: AnalysisMeta = {
  status: "idle",
  source: null,
  discardedCount: 0,
  nonProjectReason: "",
  errorCode: null,
  errorMessage: "",
  sampleTitle: null,
};

const DEFAULT_STATE: PersistedBriefState = {
  activeSampleId: null,
  requestText: "",
  items: [],
  analysisMeta: DEFAULT_META,
  edits: {},
  checklist: [],
  questionEdits: {},
  selectedQuestionIds: [],
  pendingConflicts: [],
  pendingAdditions: [],
  changeHistory: [],
  replyDraft: "",
};

export type AnalyzeOutcome = "ok" | "not_project_request" | "sample_fallback" | "error";

interface BriefContextValue {
  hydrated: boolean;
  hasWork: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
  requestText: string;
  setRequestText: (value: string) => void;
  activeSampleId: string | null;
  items: BriefItem[];
  analysisMeta: AnalysisMeta;
  isAnalyzing: boolean;
  isProcessingReply: boolean;
  replyNotice: string;
  replyError: string;
  selectSample: (sampleId: string) => void;
  loadSavedSampleResult: (sampleId: string) => void;
  analyzeRequest: (textOverride?: string) => Promise<AnalyzeOutcome>;
  continueInBasicMode: (textOverride?: string) => void;
  retryWithAI: () => Promise<AnalyzeOutcome>;
  processReply: (rawOverride?: string) => Promise<void>;
  resolveConflict: (conflictId: string, decision: "keep_old" | "use_new") => void;
  resolveAddition: (additionId: string, decision: "approve" | "leave_out") => void;
  undoChange: (entryId: string) => void;
  clearWorkspace: () => void;
  edits: BriefEditsMap;
  saveEdit: (area: DecisionArea, value: string) => void;
  clearEdit: (area: DecisionArea) => void;
  checklist: ChecklistItem[];
  addChecklistEntry: (text: string) => void;
  updateChecklistEntry: (id: string, text: string) => void;
  toggleChecklistEntry: (id: string) => void;
  removeChecklistEntry: (id: string) => void;
  questionEdits: QuestionEditsMap;
  saveQuestionEdit: (itemId: string, value: string) => void;
  clearQuestionEdit: (itemId: string) => void;
  selectedQuestionIds: Set<string>;
  toggleQuestionSelected: (itemId: string) => void;
  setAllQuestionsSelected: (ids: string[]) => void;
  pendingConflicts: ConflictChange[];
  pendingAdditions: NewAddition[];
  changeHistory: HistoryEntry[];
  replyDraft: string;
  setReplyDraft: (value: string) => void;
  appendToReply: (snippet: string) => void;
}

const BriefContext = createContext<BriefContextValue | null>(null);

function getInitialTheme(): ThemeMode {
  const stored = readStorage<ThemeMode | null>(STORAGE_KEYS.theme, null);
  if (stored === "dark" || stored === "light") return stored;
  if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function applyThemeClass(theme: ThemeMode) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function makeErrorMeta(code: AnalysisErrorCode, message: string): AnalysisMeta {
  return {
    status: "error",
    source: null,
    discardedCount: 0,
    nonProjectReason: "",
    errorCode: code,
    errorMessage: message,
    sampleTitle: null,
  };
}

function defaultSelectedQuestionIds(items: BriefItem[]): string[] {
  return getSortedQuestions(items).map((item) => item.id);
}

function makeHistoryEntry(
  summary: string,
  prev: PersistedBriefState,
): HistoryEntry {
  return {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    summary,
    snapshotItems: prev.items,
    snapshotChecklist: prev.checklist,
    snapshotConflicts: prev.pendingConflicts,
    snapshotAdditions: prev.pendingAdditions,
  };
}

export function BriefProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [state, setState] = useState<PersistedBriefState>(DEFAULT_STATE);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isProcessingReply, setIsProcessingReply] = useState(false);
  const [replyNotice, setReplyNotice] = useState("");
  const [replyError, setReplyError] = useState("");

  useEffect(() => {
    const initialTheme = getInitialTheme();
    setTheme(initialTheme);
    applyThemeClass(initialTheme);

    const saved = readStorage<Partial<PersistedBriefState>>(STORAGE_KEYS.state, {});
    const safeSample = getSampleById(saved.activeSampleId);
    const safeText = typeof saved.requestText === "string" ? saved.requestText.slice(0, MAX_REQUEST_CHARS) : "";
    const safeItems = Array.isArray(saved.items) ? saved.items : [];
    const safeChecklist = Array.isArray(saved.checklist)
      ? saved.checklist
      : safeItems.length > 0
        ? seedChecklistFromItems(safeItems)
        : [];
    const safeSelectedQuestions = Array.isArray(saved.selectedQuestionIds)
      ? saved.selectedQuestionIds.filter((id) => typeof id === "string")
      : defaultSelectedQuestionIds(safeItems);

    setState({
      activeSampleId: safeSample ? safeSample.id : null,
      requestText: safeText,
      items: safeItems,
      analysisMeta:
        saved.analysisMeta && typeof saved.analysisMeta === "object"
          ? { ...DEFAULT_META, ...saved.analysisMeta }
          : DEFAULT_META,
      edits: saved.edits && typeof saved.edits === "object" ? saved.edits : {},
      checklist: safeChecklist,
      questionEdits:
        saved.questionEdits && typeof saved.questionEdits === "object"
          ? saved.questionEdits
          : {},
      selectedQuestionIds: safeSelectedQuestions,
      pendingConflicts: Array.isArray(saved.pendingConflicts) ? saved.pendingConflicts : [],
      pendingAdditions: Array.isArray(saved.pendingAdditions) ? saved.pendingAdditions : [],
      changeHistory: Array.isArray(saved.changeHistory) ? saved.changeHistory : [],
      replyDraft: typeof saved.replyDraft === "string" ? saved.replyDraft : "",
    });
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeStorage(STORAGE_KEYS.state, state);
  }, [hydrated, state]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      applyThemeClass(next);
      writeStorage(STORAGE_KEYS.theme, next);
      return next;
    });
  }, []);

  const setRequestText = useCallback((value: string) => {
    const trimmed = value.slice(0, MAX_REQUEST_CHARS);
    setState((prev) => {
      const currentSample = getSampleById(prev.activeSampleId);
      const stillMatchesSample = currentSample !== null && currentSample.text === trimmed;
      const textChanged = prev.requestText !== trimmed;
      return {
        ...prev,
        requestText: trimmed,
        activeSampleId: stillMatchesSample ? prev.activeSampleId : null,
        analysisMeta:
          textChanged && prev.analysisMeta.status === "error"
            ? DEFAULT_META
            : prev.analysisMeta,
      };
    });
  }, []);

  const selectSample = useCallback((sampleId: string) => {
    const sample = getSampleById(sampleId);
    if (!sample) return;
    setState((prev) => ({
      ...prev,
      activeSampleId: sample.id,
      requestText: sample.text,
      analysisMeta:
        prev.analysisMeta.status === "error" ? DEFAULT_META : prev.analysisMeta,
    }));
  }, []);

  const loadSavedSampleResult = useCallback((sampleId: string) => {
    const sample = getSampleById(sampleId);
    if (!sample) return;
    setReplyNotice("");
    setReplyError("");
    setState({
      activeSampleId: sample.id,
      requestText: sample.text,
      items: sample.items,
      analysisMeta: {
        status: "ready",
        source: "sample",
        discardedCount: 0,
        nonProjectReason: "",
        errorCode: null,
        errorMessage: "",
        sampleTitle: sample.title,
      },
      edits: {},
      checklist: seedChecklistFromItems(sample.items),
      questionEdits: {},
      selectedQuestionIds: defaultSelectedQuestionIds(sample.items),
      pendingConflicts: [],
      pendingAdditions: [],
      changeHistory: [],
      replyDraft: "",
    });
  }, []);

  const analyzeRequest = useCallback(
    async (textOverride?: string): Promise<AnalyzeOutcome> => {
      const raw = (textOverride ?? state.requestText).slice(0, MAX_REQUEST_CHARS);
      const trimmed = raw.trim();

      if (trimmed.length < MIN_REQUEST_CHARS) {
        setState((prev) => ({
          ...prev,
          requestText: raw,
          analysisMeta: makeErrorMeta(
            "EMPTY_OR_SHORT",
            `Please enter at least ${MIN_REQUEST_CHARS} characters before analyzing.`,
          ),
        }));
        return "error";
      }

      setIsAnalyzing(true);
      setReplyNotice("");
      setReplyError("");
      setState((prev) => ({
        ...prev,
        requestText: raw,
        analysisMeta: {
          ...prev.analysisMeta,
          errorCode: null,
          errorMessage: "",
        },
      }));

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: trimmed }),
        });

        const json: unknown = await response.json();
        const parsed = AnalyzeApiResponseSchema.safeParse(json);

        if (!parsed.success) {
          setState((prev) => ({
            ...prev,
            analysisMeta: makeErrorMeta(
              "AI_FAILURE",
              "Received an unexpected response from the server. Your text is saved — please retry.",
            ),
          }));
          return "error";
        }

        const data = parsed.data;
        if (data.status === "ok") {
          setState((prev) => ({
            ...prev,
            requestText: raw,
            activeSampleId: findMatchingSampleByText(trimmed)?.id ?? null,
            items: data.items,
            analysisMeta: {
              status: "ready",
              source: "ai",
              discardedCount: data.discardedCount,
              nonProjectReason: "",
              errorCode: null,
              errorMessage: "",
              sampleTitle: null,
            },
            edits: {},
            checklist: seedChecklistFromItems(data.items),
            questionEdits: {},
            selectedQuestionIds: defaultSelectedQuestionIds(data.items),
            pendingConflicts: [],
            pendingAdditions: [],
            changeHistory: [],
          }));
          return "ok";
        }

        if (data.status === "not_project_request") {
          setState((prev) => ({
            ...prev,
            requestText: raw,
            activeSampleId: null,
            items: [],
            analysisMeta: {
              status: "not_project_request",
              source: "ai",
              discardedCount: 0,
              nonProjectReason: data.nonProjectReason,
              errorCode: null,
              errorMessage: "",
              sampleTitle: null,
            },
            edits: {},
            checklist: [],
            questionEdits: {},
            selectedQuestionIds: [],
            pendingConflicts: [],
            pendingAdditions: [],
            changeHistory: [],
          }));
          return "not_project_request";
        }

        if (data.code === "NO_API_KEY") {
          const matchedSample = findMatchingSampleByText(trimmed);
          if (matchedSample) {
            setState({
              activeSampleId: matchedSample.id,
              requestText: matchedSample.text,
              items: matchedSample.items,
              analysisMeta: {
                status: "ready",
                source: "sample",
                discardedCount: 0,
                nonProjectReason: "",
                errorCode: null,
                errorMessage: "",
                sampleTitle: matchedSample.title,
              },
              edits: {},
              checklist: seedChecklistFromItems(matchedSample.items),
              questionEdits: {},
              selectedQuestionIds: defaultSelectedQuestionIds(matchedSample.items),
              pendingConflicts: [],
              pendingAdditions: [],
              changeHistory: [],
              replyDraft: "",
            });
            return "sample_fallback";
          }

          setState((prev) => ({
            ...prev,
            analysisMeta: makeErrorMeta(
              "NO_API_KEY",
              "No Gemini API key is configured on this server. Saved sample results are available only for the three matching sample requests.",
            ),
          }));
          return "error";
        }

        setState((prev) => ({
          ...prev,
          analysisMeta: makeErrorMeta(data.code, data.message),
        }));
        return "error";
      } catch {
        setState((prev) => ({
          ...prev,
          analysisMeta: makeErrorMeta(
            "AI_FAILURE",
            "Network error while analyzing your request. Your text is saved — please retry.",
          ),
        }));
        return "error";
      } finally {
        setIsAnalyzing(false);
      }
    },
    [state.requestText],
  );

  const continueInBasicMode = useCallback(
    (textOverride?: string) => {
      const raw = (textOverride ?? state.requestText).slice(0, MAX_REQUEST_CHARS);
      const basicItems = runBasicMode(raw.trim());
      setReplyNotice("");
      setReplyError("");
      setState((prev) => ({
        ...prev,
        requestText: raw,
        activeSampleId: null,
        items: basicItems,
        analysisMeta: {
          status: "ready",
          source: "basic",
          discardedCount: 0,
          nonProjectReason: "",
          errorCode: null,
          errorMessage: "",
          sampleTitle: null,
        },
        checklist: [
          ...seedChecklistFromItems(basicItems),
          ...prev.checklist.filter((entry) => entry.editedByUser),
        ],
        selectedQuestionIds: defaultSelectedQuestionIds(basicItems),
      }));
    },
    [state.requestText],
  );

  const retryWithAI = useCallback(async (): Promise<AnalyzeOutcome> => {
    const raw = state.requestText.slice(0, MAX_REQUEST_CHARS);
    const trimmed = raw.trim();
    if (trimmed.length < MIN_REQUEST_CHARS) return "error";

    setIsAnalyzing(true);
    setReplyError("");
    setReplyNotice("");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      const json: unknown = await response.json();
      const parsed = AnalyzeApiResponseSchema.safeParse(json);

      if (!parsed.success || parsed.data.status === "error") {
        const message = parsed.success && parsed.data.status === "error"
          ? parsed.data.message
          : "AI is still unavailable. Staying in basic mode with your edits preserved.";
        setReplyError(message);
        return "error";
      }

      if (parsed.data.status === "not_project_request") {
        const nonProjectReason = parsed.data.nonProjectReason;
        setState((prev) => ({
          ...prev,
          items: [],
          analysisMeta: {
            status: "not_project_request",
            source: "ai",
            discardedCount: 0,
            nonProjectReason,
            errorCode: null,
            errorMessage: "",
            sampleTitle: null,
          },
        }));
        return "not_project_request";
      }

      const aiItems = parsed.data.items;
      const discardedCount = parsed.data.discardedCount;
      setState((prev) => ({
        ...prev,
        items: aiItems,
        analysisMeta: {
          status: "ready",
          source: "ai",
          discardedCount,
          nonProjectReason: "",
          errorCode: null,
          errorMessage: "",
          sampleTitle: null,
        },
        // Keep ALL user edits intact when upgrading from Basic mode to AI!
        edits: prev.edits,
        checklist: [
          ...seedChecklistFromItems(aiItems),
          ...prev.checklist.filter((entry) => entry.editedByUser),
        ],
        questionEdits: prev.questionEdits,
        selectedQuestionIds: defaultSelectedQuestionIds(aiItems),
        replyDraft: prev.replyDraft,
      }));
      setReplyNotice("AI analysis complete. Your edits were preserved.");
      return "ok";
    } catch {
      setReplyError("Network error while retrying AI. Staying in basic mode with your edits saved.");
      return "error";
    } finally {
      setIsAnalyzing(false);
    }
  }, [state.requestText]);

  const processReply = useCallback(
    async (rawOverride?: string): Promise<void> => {
      const replyText = (rawOverride ?? state.replyDraft).trim();
      if (!replyText) {
        setReplyError("Paste the client's reply (or a code like 2B) first.");
        return;
      }

      setReplyError("");
      setReplyNotice("");
      setIsProcessingReply(true);

      try {
        const orderedQuestions = getSortedQuestions(state.items);
        const { answers, remainingText } = parseLetterAnswers(replyText, orderedQuestions);
        const codeApplied = applyLetterAnswers(state.items, answers);

        let nextItems = codeApplied.updatedItems;
        let newConflicts: ConflictChange[] = [];
        let newAdditions: NewAddition[] = [];
        const summaries = [...codeApplied.appliedSummaries];
        let discardedCount = 0;

        if (remainingText.length >= 4) {
          const response = await fetch("/api/reply", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              replyText,
              remainingText,
              currentItems: nextItems,
            }),
          });

          const json: unknown = await response.json();
          const parsed = ReplyApiResponseSchema.safeParse(json);

          if (!parsed.success) {
            setReplyError("Unexpected response while checking the reply. Your text is saved — please retry.");
            return;
          }

          if (parsed.data.status === "error") {
            // If letter answers were already parsed in code, still keep them cleanly!
            if (answers.length > 0) {
              setState((prev) => ({
                ...prev,
                items: nextItems,
                checklist: seedChecklistFromItems(nextItems),
                selectedQuestionIds: defaultSelectedQuestionIds(nextItems),
                changeHistory: [
                  makeHistoryEntry(summaries.join(" · "), prev),
                  ...prev.changeHistory,
                ],
              }));
              setReplyNotice(
                `Applied ${answers.length} letter choice${answers.length === 1 ? "" : "s"} in code, but free-text reply check failed: ${parsed.data.message}`,
              );
              return;
            }
            setReplyError(parsed.data.message);
            return;
          }

          nextItems = parsed.data.updatedItems;
          newConflicts = parsed.data.conflicts;
          newAdditions = parsed.data.additions;
          summaries.push(...parsed.data.appliedSummaries);
          discardedCount = parsed.data.discardedCount;
        }

        if (
          answers.length === 0 &&
          summaries.length === 0 &&
          newConflicts.length === 0 &&
          newAdditions.length === 0
        ) {
          setReplyNotice(
            discardedCount > 0
              ? `No verified updates found (${discardedCount} unverified quote${discardedCount === 1 ? "" : "s"} discarded).`
              : "No new answers, conflicts, or additions found in that reply.",
          );
          return;
        }

        const historyLabel =
          summaries.length > 0
            ? summaries.join(" · ")
            : `Reviewed reply (${newConflicts.length} change${newConflicts.length === 1 ? "" : "s"}, ${newAdditions.length} new addition${newAdditions.length === 1 ? "" : "s"})`;

        setState((prev) => ({
          ...prev,
          items: nextItems,
          // Preserve custom user-added/edited checklist entries while refreshing seeded entries.
          checklist: [
            ...seedChecklistFromItems(nextItems),
            ...prev.checklist.filter((entry) => entry.editedByUser),
          ],
          selectedQuestionIds: defaultSelectedQuestionIds(nextItems),
          pendingConflicts: [...prev.pendingConflicts, ...newConflicts],
          pendingAdditions: [...prev.pendingAdditions, ...newAdditions],
          changeHistory: [makeHistoryEntry(historyLabel, prev), ...prev.changeHistory],
        }));

        const parts: string[] = [];
        if (summaries.length > 0) parts.push(`${summaries.length} updated`);
        if (newConflicts.length > 0) parts.push(`${newConflicts.length} to compare`);
        if (newAdditions.length > 0) parts.push(`${newAdditions.length} awaiting approval`);
        if (discardedCount > 0) parts.push(`${discardedCount} unverified discarded`);
        setReplyNotice(`Reply checked: ${parts.join(", ")}.`);
      } catch {
        setReplyError("Network error while checking the reply. Your reply is saved — please retry.");
      } finally {
        setIsProcessingReply(false);
      }
    },
    [state.items, state.replyDraft],
  );

  const resolveConflict = useCallback(
    (conflictId: string, decision: "keep_old" | "use_new") => {
      setState((prev) => {
        const conflict = prev.pendingConflicts.find((c) => c.id === conflictId);
        if (!conflict) return prev;
        const nextItems = applyConflictResolution(prev.items, conflict, decision);
        const remainingConflicts = prev.pendingConflicts.filter((c) => c.id !== conflictId);
        const summary =
          decision === "use_new"
            ? `Updated confirmed item from reply ("${conflict.newQuote}")`
            : `Kept original confirmed quote ("${conflict.oldItem.quote}")`;

        return {
          ...prev,
          items: nextItems,
          checklist:
            decision === "use_new"
              ? [
                  ...seedChecklistFromItems(nextItems),
                  ...prev.checklist.filter((entry) => entry.editedByUser),
                ]
              : prev.checklist,
          pendingConflicts: remainingConflicts,
          changeHistory: [makeHistoryEntry(summary, prev), ...prev.changeHistory],
        };
      });
    },
    [],
  );

  const resolveAddition = useCallback(
    (additionId: string, decision: "approve" | "leave_out") => {
      setState((prev) => {
        const addition = prev.pendingAdditions.find((a) => a.id === additionId);
        if (!addition) return prev;
        const nextItems =
          decision === "approve" ? approveNewAddition(prev.items, addition) : prev.items;
        const remainingAdditions = prev.pendingAdditions.filter((a) => a.id !== additionId);
        const summary =
          decision === "approve"
            ? `Approved new addition: "${addition.detail}"`
            : `Left out new addition: "${addition.detail}"`;

        return {
          ...prev,
          items: nextItems,
          checklist:
            decision === "approve"
              ? [
                  ...seedChecklistFromItems(nextItems),
                  ...prev.checklist.filter((entry) => entry.editedByUser),
                ]
              : prev.checklist,
          pendingAdditions: remainingAdditions,
          changeHistory: [makeHistoryEntry(summary, prev), ...prev.changeHistory],
        };
      });
    },
    [],
  );

  const undoChange = useCallback((entryId: string) => {
    setState((prev) => {
      const targetIndex = prev.changeHistory.findIndex((entry) => entry.id === entryId);
      if (targetIndex === -1) return prev;
      const entry = prev.changeHistory[targetIndex]!;
      return {
        ...prev,
        items: entry.snapshotItems,
        checklist: entry.snapshotChecklist,
        pendingConflicts: entry.snapshotConflicts,
        pendingAdditions: entry.snapshotAdditions,
        selectedQuestionIds: defaultSelectedQuestionIds(entry.snapshotItems),
        changeHistory: prev.changeHistory.slice(targetIndex + 1),
      };
    });
    setReplyNotice("Change undone.");
  }, []);

  const clearWorkspace = useCallback(() => {
    setReplyNotice("");
    setReplyError("");
    removeStorage(STORAGE_KEYS.state);
    setState(DEFAULT_STATE);
  }, []);

  const saveEdit = useCallback((area: DecisionArea, value: string) => {
    const cleaned = value.trim();
    setState((prev) => {
      const nextEdits: BriefEditsMap = { ...prev.edits };
      if (cleaned.length === 0) {
        delete nextEdits[area];
      } else {
        nextEdits[area] = {
          value: cleaned,
          editedByUser: true,
          updatedAt: new Date().toISOString(),
        };
      }
      return { ...prev, edits: nextEdits };
    });
  }, []);

  const clearEdit = useCallback((area: DecisionArea) => {
    setState((prev) => {
      const nextEdits: BriefEditsMap = { ...prev.edits };
      delete nextEdits[area];
      return { ...prev, edits: nextEdits };
    });
  }, []);

  const addChecklistEntry = useCallback((text: string) => {
    setState((prev) => ({
      ...prev,
      checklist: addChecklistItemPure(prev.checklist, text),
    }));
  }, []);

  const updateChecklistEntry = useCallback((id: string, text: string) => {
    setState((prev) => ({
      ...prev,
      checklist: updateChecklistItemPure(prev.checklist, id, text),
    }));
  }, []);

  const toggleChecklistEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      checklist: toggleChecklistItemPure(prev.checklist, id),
    }));
  }, []);

  const removeChecklistEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      checklist: removeChecklistItemPure(prev.checklist, id),
    }));
  }, []);

  const saveQuestionEdit = useCallback((itemId: string, value: string) => {
    const cleaned = value.trim();
    setState((prev) => {
      const next: QuestionEditsMap = { ...prev.questionEdits };
      if (cleaned.length === 0) {
        delete next[itemId];
      } else {
        next[itemId] = cleaned;
      }
      return { ...prev, questionEdits: next };
    });
  }, []);

  const clearQuestionEdit = useCallback((itemId: string) => {
    setState((prev) => {
      const next: QuestionEditsMap = { ...prev.questionEdits };
      delete next[itemId];
      return { ...prev, questionEdits: next };
    });
  }, []);

  const toggleQuestionSelected = useCallback((itemId: string) => {
    setState((prev) => {
      const exists = prev.selectedQuestionIds.includes(itemId);
      const selectedQuestionIds = exists
        ? prev.selectedQuestionIds.filter((id) => id !== itemId)
        : [...prev.selectedQuestionIds, itemId];
      return { ...prev, selectedQuestionIds };
    });
  }, []);

  const setAllQuestionsSelected = useCallback((ids: string[]) => {
    setState((prev) => ({ ...prev, selectedQuestionIds: ids }));
  }, []);

  const setReplyDraft = useCallback((value: string) => {
    setReplyError("");
    setState((prev) => ({ ...prev, replyDraft: value.slice(0, MAX_REQUEST_CHARS) }));
  }, []);

  const appendToReply = useCallback((snippet: string) => {
    setReplyError("");
    setState((prev) => {
      const separator = prev.replyDraft.trim().length === 0 ? "" : " ";
      const next = `${prev.replyDraft}${separator}${snippet}`.slice(0, MAX_REQUEST_CHARS);
      return { ...prev, replyDraft: next };
    });
  }, []);

  const selectedQuestionIds = useMemo(
    () => new Set(state.selectedQuestionIds),
    [state.selectedQuestionIds],
  );

  const hasWork = useMemo(
    () =>
      state.requestText.trim().length > 0 ||
      state.items.length > 0 ||
      state.analysisMeta.status !== "idle" ||
      Object.keys(state.edits).length > 0,
    [state.requestText, state.items.length, state.analysisMeta.status, state.edits],
  );

  const value = useMemo<BriefContextValue>(
    () => ({
      hydrated,
      hasWork,
      theme,
      toggleTheme,
      requestText: state.requestText,
      setRequestText,
      activeSampleId: state.activeSampleId,
      items: state.items,
      analysisMeta: state.analysisMeta,
      isAnalyzing,
      isProcessingReply,
      replyNotice,
      replyError,
      selectSample,
      loadSavedSampleResult,
      analyzeRequest,
      continueInBasicMode,
      retryWithAI,
      processReply,
      resolveConflict,
      resolveAddition,
      undoChange,
      clearWorkspace,
      edits: state.edits,
      saveEdit,
      clearEdit,
      checklist: state.checklist,
      addChecklistEntry,
      updateChecklistEntry,
      toggleChecklistEntry,
      removeChecklistEntry,
      questionEdits: state.questionEdits,
      saveQuestionEdit,
      clearQuestionEdit,
      selectedQuestionIds,
      toggleQuestionSelected,
      setAllQuestionsSelected,
      pendingConflicts: state.pendingConflicts,
      pendingAdditions: state.pendingAdditions,
      changeHistory: state.changeHistory,
      replyDraft: state.replyDraft,
      setReplyDraft,
      appendToReply,
    }),
    [
      hydrated,
      hasWork,
      theme,
      toggleTheme,
      state.requestText,
      state.activeSampleId,
      state.items,
      state.analysisMeta,
      state.edits,
      state.checklist,
      state.questionEdits,
      state.pendingConflicts,
      state.pendingAdditions,
      state.changeHistory,
      state.replyDraft,
      isAnalyzing,
      isProcessingReply,
      replyNotice,
      replyError,
      setRequestText,
      selectSample,
      loadSavedSampleResult,
      analyzeRequest,
      continueInBasicMode,
      retryWithAI,
      processReply,
      resolveConflict,
      resolveAddition,
      undoChange,
      clearWorkspace,
      saveEdit,
      clearEdit,
      addChecklistEntry,
      updateChecklistEntry,
      toggleChecklistEntry,
      removeChecklistEntry,
      saveQuestionEdit,
      clearQuestionEdit,
      selectedQuestionIds,
      toggleQuestionSelected,
      setAllQuestionsSelected,
      setReplyDraft,
      appendToReply,
    ],
  );

  return <BriefContext.Provider value={value}>{children}</BriefContext.Provider>;
}

export function useBrief(): BriefContextValue {
  const ctx = useContext(BriefContext);
  if (!ctx) {
    throw new Error("useBrief must be used within a BriefProvider");
  }
  return ctx;
}
