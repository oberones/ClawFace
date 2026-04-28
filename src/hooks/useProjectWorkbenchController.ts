import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getProjectBindingForSession,
  loadProjectWorkbenchBindings,
  removeProjectBinding,
  saveProjectWorkbenchBindings,
  setProjectBindingActiveWorkItem,
  upsertProjectBinding,
  type StoredProjectWorkbenchBindingsV1,
} from "../lib/project-workbench-bindings.ts";
import {
  buildGuidedActionIntent,
  buildGuidedWorkbenchActions,
  resolveActiveWorkItem,
} from "../lib/project-workbench-actions.ts";
import { buildGitHubLinkage } from "../lib/project-workbench-github.ts";
import { createAssistedRun, selectValidationSource } from "../lib/project-workbench-runs.ts";
import {
  buildProjectContextSummary,
  normalizeProjectSnapshot,
} from "../lib/project-workbench-snapshot.ts";
import type {
  AssistedRun,
  GuidedWorkbenchActionId,
  ProjectBinding,
  ProjectSnapshot,
  ProjectWorkbenchController,
  ProjectWorkbenchViewModel,
} from "../lib/project-workbench-types.ts";

type UseProjectWorkbenchControllerParams = {
  selectedSessionKey: string | null;
  connected: boolean;
  onPreparePrompt: (text: string) => void;
};

type SnapshotBySession = Record<string, ProjectSnapshot>;
type ErrorBySession = Record<string, string | null>;

function hasDesktopWorkbenchBridge(): boolean {
  return Boolean(
    window.desktopInfo?.selectProjectFolder &&
      window.desktopInfo.inspectProjectFolder,
  );
}

function createRunId(): string {
  const randomUUID = globalThis.crypto?.randomUUID;
  return typeof randomUUID === "function"
    ? randomUUID.call(globalThis.crypto)
    : `run-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function collectValidationCommands(snapshot: ProjectSnapshot | null): string[] {
  if (!snapshot) {
    return [];
  }
  const combined = snapshot.bootstrapFiles
    .map((file) => `${file.path}\n${file.summary}`)
    .join("\n")
    .toLowerCase();
  const commands: string[] = [];
  if (combined.includes("make test-unit")) {
    commands.push("make test-unit");
  }
  if (combined.includes("make typecheck")) {
    commands.push("make typecheck");
  }
  if (combined.includes("make build")) {
    commands.push("make build");
  }
  return commands;
}

function updateAndSaveBindings(
  updater: (current: StoredProjectWorkbenchBindingsV1) => StoredProjectWorkbenchBindingsV1,
  setBindings: (updater: (current: StoredProjectWorkbenchBindingsV1) => StoredProjectWorkbenchBindingsV1) => void,
) {
  setBindings((current) => {
    const next = updater(current);
    saveProjectWorkbenchBindings(next);
    return next;
  });
}

export function useProjectWorkbenchController(
  params: UseProjectWorkbenchControllerParams,
): ProjectWorkbenchController {
  const [bindings, setBindings] = useState<StoredProjectWorkbenchBindingsV1>(() =>
    loadProjectWorkbenchBindings()
  );
  const [snapshotsBySession, setSnapshotsBySession] = useState<SnapshotBySession>({});
  const [errorsBySession, setErrorsBySession] = useState<ErrorBySession>({});
  const [loadingSessionKey, setLoadingSessionKey] = useState<string | null>(null);
  const [bindingSessionKey, setBindingSessionKey] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<AssistedRun | null>(null);

  const sessionKey = params.selectedSessionKey?.trim() || null;
  const binding = useMemo(
    () => getProjectBindingForSession(sessionKey, bindings),
    [bindings, sessionKey],
  );
  const snapshot = sessionKey ? snapshotsBySession[sessionKey] ?? null : null;
  const errorMessage = sessionKey ? errorsBySession[sessionKey] ?? null : null;
  const desktopBridgeAvailable = hasDesktopWorkbenchBridge();

  const commitBindings = useCallback((
    updater: (current: StoredProjectWorkbenchBindingsV1) => StoredProjectWorkbenchBindingsV1,
  ) => {
    updateAndSaveBindings(updater, setBindings);
  }, []);

  const refreshBinding = useCallback(async (bindingToRefresh: ProjectBinding) => {
    if (!desktopBridgeAvailable || !window.desktopInfo?.inspectProjectFolder) {
      setErrorsBySession((prev) => ({
        ...prev,
        [bindingToRefresh.sessionKey]: "Project Workbench requires the Electron desktop bridge.",
      }));
      return;
    }
    setLoadingSessionKey(bindingToRefresh.sessionKey);
    setErrorsBySession((prev) => ({ ...prev, [bindingToRefresh.sessionKey]: null }));
    try {
      const result = await window.desktopInfo.inspectProjectFolder({
        path: bindingToRefresh.projectPath,
        includeContent: true,
        maxFileBytes: 12 * 1024,
        maxArtifacts: 200,
      });
      const nextSnapshot = normalizeProjectSnapshot(result);
      setSnapshotsBySession((prev) => ({
        ...prev,
        [bindingToRefresh.sessionKey]: nextSnapshot,
      }));
      commitBindings((current) =>
        upsertProjectBinding(current, {
          sessionKey: bindingToRefresh.sessionKey,
          projectPath: bindingToRefresh.projectPath,
          displayName: bindingToRefresh.displayName,
          availability: nextSnapshot.availability,
          activeWorkItemId: bindingToRefresh.activeWorkItemId,
          lastRefreshAt: nextSnapshot.capturedAt,
        })
      );
      if (!result.ok) {
        setErrorsBySession((prev) => ({
          ...prev,
          [bindingToRefresh.sessionKey]: result.error,
        }));
      }
    } catch (err) {
      setErrorsBySession((prev) => ({
        ...prev,
        [bindingToRefresh.sessionKey]: err instanceof Error ? err.message : String(err),
      }));
    } finally {
      setLoadingSessionKey((current) =>
        current === bindingToRefresh.sessionKey ? null : current
      );
    }
  }, [commitBindings, desktopBridgeAvailable]);

  useEffect(() => {
    if (!sessionKey || !binding || snapshotsBySession[sessionKey]) {
      return;
    }
    void refreshBinding(binding);
  }, [binding, refreshBinding, sessionKey, snapshotsBySession]);

  const bindProject = useCallback(async () => {
    if (!sessionKey) {
      return;
    }
    if (
      !desktopBridgeAvailable ||
      !window.desktopInfo?.selectProjectFolder ||
      !window.desktopInfo.inspectProjectFolder
    ) {
      setErrorsBySession((prev) => ({
        ...prev,
        [sessionKey]: "Project folder binding is available only in the desktop app.",
      }));
      return;
    }
    setBindingSessionKey(sessionKey);
    setErrorsBySession((prev) => ({ ...prev, [sessionKey]: null }));
    try {
      const result = await window.desktopInfo.selectProjectFolder();
      if (!result.ok) {
        if (!result.cancelled) {
          setErrorsBySession((prev) => ({
            ...prev,
            [sessionKey]: result.error ?? "Unable to select project folder.",
          }));
        }
        return;
      }
      const inspection = await window.desktopInfo.inspectProjectFolder({
        path: result.path,
        includeContent: true,
        maxFileBytes: 12 * 1024,
        maxArtifacts: 200,
      });
      if (!inspection.ok) {
        setErrorsBySession((prev) => ({
          ...prev,
          [sessionKey]: `Project not bound: ${inspection.error}`,
        }));
        return;
      }
      const nextSnapshot = normalizeProjectSnapshot(inspection);
      setSnapshotsBySession((prev) => ({
        ...prev,
        [sessionKey]: nextSnapshot,
      }));
      commitBindings((current) => {
        return upsertProjectBinding(current, {
          sessionKey,
          projectPath: nextSnapshot.projectPath,
          displayName: result.displayName || nextSnapshot.displayName,
          availability: nextSnapshot.availability,
          lastRefreshAt: nextSnapshot.capturedAt,
        });
      });
    } finally {
      setBindingSessionKey((current) => current === sessionKey ? null : current);
    }
  }, [commitBindings, desktopBridgeAvailable, sessionKey]);

  const unbindProject = useCallback(() => {
    if (!sessionKey) {
      return;
    }
    commitBindings((current) => removeProjectBinding(current, sessionKey));
    setSnapshotsBySession((prev) => {
      const next = { ...prev };
      delete next[sessionKey];
      return next;
    });
    setErrorsBySession((prev) => {
      const next = { ...prev };
      delete next[sessionKey];
      return next;
    });
    setActiveRun((current) => current?.sessionKey === sessionKey ? null : current);
  }, [commitBindings, sessionKey]);

  const refreshProject = useCallback(async () => {
    if (!binding) {
      return;
    }
    await refreshBinding(binding);
  }, [binding, refreshBinding]);

  const selectWorkItem = useCallback((workItemId: string | null) => {
    if (!sessionKey) {
      return;
    }
    commitBindings((current) =>
      setProjectBindingActiveWorkItem(current, sessionKey, workItemId)
    );
  }, [commitBindings, sessionKey]);

  const activeWorkItem = useMemo(
    () => resolveActiveWorkItem(snapshot?.speckit.artifacts ?? [], binding?.activeWorkItemId ?? null),
    [binding?.activeWorkItemId, snapshot?.speckit.artifacts],
  );

  const guidedActions = useMemo(() =>
    buildGuidedWorkbenchActions({
      connected: params.connected,
      status: !sessionKey
        ? "unavailable"
        : bindingSessionKey === sessionKey
          ? "binding"
          : loadingSessionKey === sessionKey
            ? "refreshing"
            : errorMessage
              ? "error"
              : !binding
                ? "unbound"
                : snapshot?.availability === "missing"
                  ? "missing"
                  : snapshot?.availability === "unreadable"
                    ? "unreadable"
                    : snapshot
                      ? "ready"
                      : "refreshing",
      projectPath: binding?.projectPath ?? null,
      artifacts: snapshot?.speckit.artifacts ?? [],
      activeWorkItemId: binding?.activeWorkItemId ?? null,
      assistedRunsAvailable: true,
    }),
  [
    binding,
    bindingSessionKey,
    errorMessage,
    loadingSessionKey,
    params.connected,
    sessionKey,
    snapshot,
  ]);

  const startGuidedAction = useCallback((actionId: GuidedWorkbenchActionId) => {
    if (!binding) {
      return;
    }
    const action = guidedActions.find((item) => item.id === actionId);
    if (!action || !action.enabled) {
      return;
    }
    const intent = buildGuidedActionIntent({
      actionId,
      projectPath: binding.projectPath,
      snapshot,
      activeWorkItem,
    });
    params.onPreparePrompt(intent.prompt);
    if (actionId === "implement") {
      setActiveRun(createAssistedRun({
        id: createRunId(),
        sessionKey: binding.sessionKey,
        projectPath: binding.projectPath,
        workItemId: binding.activeWorkItemId,
        goal: activeWorkItem && "taskLabel" in activeWorkItem
          ? activeWorkItem.taskLabel
          : "Start assisted implementation from selected work.",
        validationResult: selectValidationSource({
          projectGuidanceCommands: collectValidationCommands(snapshot),
        }),
      }));
    }
  }, [activeWorkItem, binding, guidedActions, params, snapshot]);

  const status = !sessionKey
    ? "unavailable"
    : !desktopBridgeAvailable
      ? "unavailable"
      : bindingSessionKey === sessionKey
        ? "binding"
        : loadingSessionKey === sessionKey
          ? "refreshing"
          : errorMessage
            ? "error"
            : !binding
              ? "unbound"
              : snapshot?.availability === "missing"
                ? "missing"
                : snapshot?.availability === "unreadable"
                  ? "unreadable"
                  : snapshot
                    ? "ready"
                    : "refreshing";

  const activeSessionRun = activeRun?.sessionKey === sessionKey ? activeRun : null;
  const githubLinkage = snapshot?.git?.remoteUrl
    ? buildGitHubLinkage(snapshot.git.remoteUrl)
    : null;

  const viewModel: ProjectWorkbenchViewModel = {
    sessionKey,
    status,
    projectLabel: binding?.displayName ?? snapshot?.displayName ?? null,
    projectPath: binding?.projectPath ?? snapshot?.projectPath ?? null,
    gitSummary: snapshot?.git
      ? {
          isRepository: snapshot.git.isRepository,
          branch: snapshot.git.branch,
          dirty: snapshot.git.dirty,
          changedCount: snapshot.git.changedCount + snapshot.git.untrackedCount,
          githubRepository: snapshot.git.githubRepository,
        }
      : null,
    contextSummary: buildProjectContextSummary(snapshot),
    speckitArtifacts: snapshot?.speckit.artifacts ?? [],
    activeWorkItemId: binding?.activeWorkItemId ?? null,
    activeWorkItem,
    guidedActions,
    activeRun: activeSessionRun,
    githubLinkage,
    errorMessage: errorMessage ?? (!desktopBridgeAvailable ? "Desktop project inspection is unavailable in this runtime." : null),
    warningMessage: snapshot?.availability === "available" ? snapshot.openClawAccess?.warning ?? null : null,
  };

  return {
    viewModel,
    bindProject,
    unbindProject,
    refreshProject,
    selectWorkItem,
    startGuidedAction,
  };
}
