"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSortedQuestions } from "@/lib/areas";
import {
  addChecklistItem as addChecklistItemPure,
  removeChecklistItem as removeChecklistItemPure,
  seedChecklistFromItems,
  toggleChecklistItem as toggleChecklistItemPure,
  updateChecklistItem as updateChecklistItemPure,
} from "@/lib/checklist";
import { MAX_REQUEST_CHARS, MIN_REQUEST_CHARS, STORAGE_KEYS } from "@/lib/constants";
import { findMatchingSampleByText, getSampleById } from "@/lib/samples";
import { AnalyzeApiResponseSchema } from "@/lib/schemas";
import { readStorage, removeStorage, writeStorage } from "@/lib/storage";
import type {
  AnalysisErrorCode,
  AnalysisMeta,
  BriefEditsMap,
  BriefItem,
  ChecklistItem,
  DecisionArea,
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
  selectSample: (sampleId: string) => void;
  loadSavedSampleResult: (sampleId: string) => void;
  analyzeRequest: (textOverride?: string) => Promise<AnalyzeOutcome>;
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

export function BriefProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [state, setState] = useState<PersistedBriefState>(DEFAULT_STATE);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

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

  const clearWorkspace = useCallback(() => {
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
    setState((prev) => ({ ...prev, replyDraft: value.slice(0, MAX_REQUEST_CHARS) }));
  }, []);

  const appendToReply = useCallback((snippet: string) => {
    setState((prev) => {
      const separator = prev.replyDraft.trim().length === 0 ? "" : "\n";
      const next = `${prev.replyDraft}${separator}- ${snippet}`.slice(0, MAX_REQUEST_CHARS);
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
      selectSample,
      loadSavedSampleResult,
      analyzeRequest,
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
      state.replyDraft,
      isAnalyzing,
      setRequestText,
      selectSample,
      loadSavedSampleResult,
      analyzeRequest,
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
