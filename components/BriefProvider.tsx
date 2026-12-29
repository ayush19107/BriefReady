"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { MAX_REQUEST_CHARS, STORAGE_KEYS } from "@/lib/constants";
import { getSampleById } from "@/lib/samples";
import { readStorage, writeStorage } from "@/lib/storage";
import type { BriefEditsMap, DecisionArea, PersistedBriefState, SampleRequest, ThemeMode } from "@/lib/types";

const DEFAULT_STATE: PersistedBriefState = {
  activeSampleId: null,
  requestText: "",
  edits: {},
  checkedIds: [],
  replyDraft: "",
};

interface BriefContextValue {
  hydrated: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
  requestText: string;
  setRequestText: (value: string) => void;
  activeSample: SampleRequest | null;
  activeSampleId: string | null;
  isCustomText: boolean;
  selectSample: (sampleId: string) => void;
  clearWorkspace: () => void;
  edits: BriefEditsMap;
  saveEdit: (area: DecisionArea, value: string) => void;
  clearEdit: (area: DecisionArea) => void;
  checkedIds: Set<string>;
  toggleChecklistItem: (id: string) => void;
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

export function BriefProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [state, setState] = useState<PersistedBriefState>(DEFAULT_STATE);

  useEffect(() => {
    const initialTheme = getInitialTheme();
    setTheme(initialTheme);
    applyThemeClass(initialTheme);

    const saved = readStorage<Partial<PersistedBriefState>>(STORAGE_KEYS.state, {});
    const safeSample = getSampleById(saved.activeSampleId);
    const safeText = typeof saved.requestText === "string" ? saved.requestText.slice(0, MAX_REQUEST_CHARS) : "";

    setState({
      activeSampleId: safeSample ? safeSample.id : null,
      requestText: safeText,
      edits: saved.edits && typeof saved.edits === "object" ? saved.edits : {},
      checkedIds: Array.isArray(saved.checkedIds) ? saved.checkedIds.filter((id) => typeof id === "string") : [],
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
      return {
        ...prev,
        requestText: trimmed,
        activeSampleId: stillMatchesSample ? prev.activeSampleId : null,
      };
    });
  }, []);

  const selectSample = useCallback((sampleId: string) => {
    const sample = getSampleById(sampleId);
    if (!sample) return;
    setState({
      activeSampleId: sample.id,
      requestText: sample.text,
      edits: {},
      checkedIds: [],
      replyDraft: "",
    });
  }, []);

  const clearWorkspace = useCallback(() => {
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

  const toggleChecklistItem = useCallback((id: string) => {
    setState((prev) => {
      const exists = prev.checkedIds.includes(id);
      const checkedIds = exists
        ? prev.checkedIds.filter((entry) => entry !== id)
        : [...prev.checkedIds, id];
      return { ...prev, checkedIds };
    });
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

  const activeSample = useMemo(() => getSampleById(state.activeSampleId), [state.activeSampleId]);
  const isCustomText = useMemo(
    () => state.requestText.trim().length > 0 && activeSample === null,
    [state.requestText, activeSample],
  );
  const checkedIds = useMemo(() => new Set(state.checkedIds), [state.checkedIds]);

  const value = useMemo<BriefContextValue>(
    () => ({
      hydrated,
      theme,
      toggleTheme,
      requestText: state.requestText,
      setRequestText,
      activeSample,
      activeSampleId: state.activeSampleId,
      isCustomText,
      selectSample,
      clearWorkspace,
      edits: state.edits,
      saveEdit,
      clearEdit,
      checkedIds,
      toggleChecklistItem,
      replyDraft: state.replyDraft,
      setReplyDraft,
      appendToReply,
    }),
    [
      hydrated,
      theme,
      toggleTheme,
      state.requestText,
      state.activeSampleId,
      state.edits,
      state.replyDraft,
      setRequestText,
      activeSample,
      isCustomText,
      selectSample,
      clearWorkspace,
      saveEdit,
      clearEdit,
      checkedIds,
      toggleChecklistItem,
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
