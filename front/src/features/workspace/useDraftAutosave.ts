import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { create } from "zustand";
import { ApiProblemError, apiRequest } from "@/api/client";
import type {
  ActiveDraftDto,
  SaveDraftRequest,
  WorkspaceDraftPayload,
} from "@/api/generated/schema";

export type SaveStatus = "idle" | "dirty" | "saving" | "saved" | "conflict";

interface WorkspaceDraftState {
  draftId: string | null;
  draftName: string;
  version: number;
  payload: WorkspaceDraftPayload | null;
  excludedGroupKeys: string[];
  saveStatus: SaveStatus;
  conflictMessage: string | null;
  hydrateFromServer: (draft: ActiveDraftDto) => void;
  updatePayload: (
    updater: (prev: WorkspaceDraftPayload) => WorkspaceDraftPayload
  ) => void;
  toggleExcludedGroupKey: (key: string) => void;
  clearExcludedGroupKeys: () => void;
  setSaveStatus: (status: SaveStatus, message?: string | null) => void;
  markSaved: (draft: ActiveDraftDto) => void;
}

export const useWorkspaceStore = create<WorkspaceDraftState>((set) => ({
  draftId: null,
  draftName: "当前工作草稿",
  version: 1,
  payload: null,
  excludedGroupKeys: [],
  saveStatus: "idle",
  conflictMessage: null,

  hydrateFromServer: (draft) =>
    set({
      draftId: draft.id,
      draftName: draft.name,
      version: draft.version,
      payload: draft.payload,
      saveStatus: "saved",
      conflictMessage: null,
    }),

  updatePayload: (updater) =>
    set((state) => {
      if (!state.payload) {
        return state;
      }
      return {
        payload: updater(state.payload),
        saveStatus: state.saveStatus === "conflict" ? "conflict" : "dirty",
      };
    }),

  toggleExcludedGroupKey: (key) =>
    set((state) => ({
      excludedGroupKeys: state.excludedGroupKeys.includes(key)
        ? state.excludedGroupKeys.filter((k) => k !== key)
        : [...state.excludedGroupKeys, key],
    })),

  clearExcludedGroupKeys: () => set({ excludedGroupKeys: [] }),

  setSaveStatus: (saveStatus, message = null) =>
    set({ saveStatus, conflictMessage: message }),

  markSaved: (draft) =>
    set({
      draftId: draft.id,
      draftName: draft.name,
      version: draft.version,
      saveStatus: "saved",
      conflictMessage: null,
    }),
}));

export function useDraftAutosave() {
  const queryClient = useQueryClient();
  const inFlightRef = useRef(false);
  const {
    payload,
    version,
    draftName,
    saveStatus,
    setSaveStatus,
    markSaved,
    hydrateFromServer,
  } = useWorkspaceStore();

  const saveMutation = useMutation({
    mutationFn: (req: SaveDraftRequest) =>
      apiRequest<ActiveDraftDto>("/drafts/active", {
        method: "PUT",
        body: JSON.stringify(req),
      }),
    onSuccess: (updated) => {
      inFlightRef.current = false;
      markSaved(updated);
    },
    onError: (err) => {
      inFlightRef.current = false;
      if (err instanceof ApiProblemError && err.status === 409) {
        setSaveStatus("conflict", err.message);
        return;
      }
      setSaveStatus("dirty");
    },
  });

  useEffect(() => {
    if (saveStatus !== "dirty" || !payload || inFlightRef.current) {
      return;
    }
    const timer = setTimeout(() => {
      if (inFlightRef.current) {
        return;
      }
      inFlightRef.current = true;
      setSaveStatus("saving");
      saveMutation.mutate({ name: draftName, version, payload });
    }, 600);
    return () => clearTimeout(timer);
  }, [saveStatus, payload, version, draftName, saveMutation, setSaveStatus]);

  async function reloadLatestFromServer() {
    const latest = await apiRequest<ActiveDraftDto>("/drafts/active");
    hydrateFromServer(latest);
    await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
  }

  async function forceOverwriteLatest() {
    if (!payload) {
      return;
    }
    const latest = await apiRequest<ActiveDraftDto>("/drafts/active");
    inFlightRef.current = true;
    setSaveStatus("saving");
    saveMutation.mutate({
      name: draftName,
      version: latest.version,
      payload,
    });
  }

  function saveNow() {
    if (!payload || inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    setSaveStatus("saving");
    saveMutation.mutate({ name: draftName, version, payload });
  }

  return {
    saveNow,
    reloadLatestFromServer,
    forceOverwriteLatest,
    isSaving: saveMutation.isPending,
  };
}
