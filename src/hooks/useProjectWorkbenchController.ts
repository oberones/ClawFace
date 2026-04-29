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
  ProjectWorkbenchNotice,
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
type PendingInitRequest = {
  sessionKey: string;
  projectPath: string;
  displayName: string;
  activeWorkItemId: string | null;
};

function hasDesktopWorkbenchBridge(): boolean {
  return Boolean(
    window.desktopInfo?.selectProjectFolder &&
      window.desktopInfo.inspectProjectFolder,
  );
}

function hasDesktopSpeckitInitBridge(): boolean {
  return Boolean(window.desktopInfo?.initSpeckitProject);
}

function createRunId(): string {
  const randomUUID = globalThis.crypto?.randomUUID;
  return typeof randomUUID === "function"
    ? randomUUID.call(globalThis.crypto)
    : `run-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createNotice(params: Omit<ProjectWorkbenchNotice, "id" | "actionLabel"> & {
  actionLabel?: string;
}): ProjectWorkbenchNotice {
  return {
    ...params,
    id: `project-workbench-notice-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    actionLabel: params.actionLabel ?? "OK",
    confirmAction: params.confirmAction ?? null,
  };
}

function errorToMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function summarizeCommandOutput(stdout: string, stderr: string, maxChars = 1200): string | null {
  const combined = [stderr.trim(), stdout.trim()].filter(Boolean).join("\n\n");
  if (!combined) {
    return null;
  }
  return combined.length > maxChars ? `...${combined.slice(combined.length - maxChars)}` : combined;
}

function buildInitResultDetail(params: {
  cwd: string;
  command: string[];
  exitCode: number | null;
  stdout: string;
  stderr: string;
  error: string | null;
}): string {
  const lines = [
    `cwd: ${params.cwd}`,
    `command: ${params.command.join(" ")}`,
    `exit: ${params.exitCode ?? "n/a"}`,
  ];
  if (params.error) {
    lines.push(`error: ${params.error}`);
  }
  const output = summarizeCommandOutput(params.stdout, params.stderr);
  if (output) {
    lines.push("", output);
  }
  return lines.join("\n");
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
  const [initializingSessionKey, setInitializingSessionKey] = useState<string | null>(null);
  const [activeRun, setActiveRun] = useState<AssistedRun | null>(null);
  const [notice, setNotice] = useState<ProjectWorkbenchNotice | null>(null);
  const [pendingInitRequest, setPendingInitRequest] = useState<PendingInitRequest | null>(null);

  const sessionKey = params.selectedSessionKey?.trim() || null;
  const binding = useMemo(
    () => getProjectBindingForSession(sessionKey, bindings),
    [bindings, sessionKey],
  );
  const snapshot = sessionKey ? snapshotsBySession[sessionKey] ?? null : null;
  const errorMessage = sessionKey ? errorsBySession[sessionKey] ?? null : null;
  const desktopBridgeAvailable = hasDesktopWorkbenchBridge();
  const desktopInitAvailable = hasDesktopSpeckitInitBridge();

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
      setNotice(createNotice({
        title: "Project binding unavailable",
        message: "Project folder binding is available only in the desktop app.",
        detail: null,
        tone: "error",
      }));
      return;
    }
    setBindingSessionKey(sessionKey);
    setErrorsBySession((prev) => ({ ...prev, [sessionKey]: null }));
    setNotice(null);
    try {
      const result = await window.desktopInfo.selectProjectFolder();
      if (!result.ok) {
        if (!result.cancelled) {
          setNotice(createNotice({
            title: "Project not bound",
            message: result.error ?? "Unable to select project folder.",
            detail: null,
            tone: "error",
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
        setNotice(createNotice({
          title: "Project not bound",
          message: inspection.error,
          detail: result.path,
          tone: "error",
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
    } catch (err) {
      setNotice(createNotice({
        title: "Project not bound",
        message: errorToMessage(err),
        detail: null,
        tone: "error",
      }));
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
    setPendingInitRequest((current) => current?.sessionKey === sessionKey ? null : current);
    setNotice((current) => current?.confirmAction === "init-speckit" ? null : current);
    setInitializingSessionKey((current) => current === sessionKey ? null : current);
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

  const speckitInitialized = Boolean(
    snapshot?.speckit.hasSpecifyDirectory && snapshot.speckit.constitutionPath,
  );

  const guidedActions = useMemo(() =>
    buildGuidedWorkbenchActions({
      connected: params.connected,
      status: !sessionKey
        ? "unavailable"
        : bindingSessionKey === sessionKey
          ? "binding"
          : initializingSessionKey === sessionKey
            ? "initializing"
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
      speckitInitialized,
      initAvailable: desktopInitAvailable,
      assistedRunsAvailable: true,
    }),
  [
    binding,
    bindingSessionKey,
    desktopInitAvailable,
    errorMessage,
    initializingSessionKey,
    loadingSessionKey,
    params.connected,
    sessionKey,
    snapshot,
    speckitInitialized,
  ]);

  const startGuidedAction = useCallback((actionId: GuidedWorkbenchActionId) => {
    if (!binding) {
      return;
    }
    const action = guidedActions.find((item) => item.id === actionId);
    if (!action || !action.enabled) {
      return;
    }
    if (actionId === "init") {
      setPendingInitRequest({
        sessionKey: binding.sessionKey,
        projectPath: binding.projectPath,
        displayName: binding.displayName,
        activeWorkItemId: binding.activeWorkItemId,
      });
      setNotice(createNotice({
        title: "Initialize Spec Kit?",
        message: "This will merge Spec Kit files into the bound project using the GitHub Copilot integration. Because existing projects are usually not empty, ClawFace will run Spec Kit with --force after you confirm.",
        detail: `specify init --here --force --integration copilot\n${binding.projectPath}`,
        tone: "warning",
        actionLabel: "Initialize",
        cancelLabel: "Cancel",
        confirmAction: "init-speckit",
      }));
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

  const confirmInitSpeckit = useCallback(async () => {
    const request = pendingInitRequest;
    if (!request) {
      setNotice(null);
      return;
    }
    if (!window.desktopInfo?.initSpeckitProject) {
      setNotice(createNotice({
        title: "Spec Kit init unavailable",
        message: "Spec Kit initialization is available only in the desktop app.",
        detail: null,
        tone: "error",
      }));
      return;
    }
    setNotice(null);
    setPendingInitRequest(null);
    setInitializingSessionKey(request.sessionKey);
    try {
      const result = await window.desktopInfo.initSpeckitProject({
        path: request.projectPath,
      });
      if (result.ok) {
        await refreshBinding({
          sessionKey: request.sessionKey,
          projectPath: request.projectPath,
          displayName: request.displayName,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          lastRefreshAt: null,
          availability: "available",
          activeWorkItemId: request.activeWorkItemId,
        });
        setNotice(createNotice({
          title: "Spec Kit initialized",
          message: "Spec Kit was initialized in the bound project and the Workbench snapshot was refreshed.",
          detail: buildInitResultDetail(result),
          tone: "success",
        }));
        return;
      }
      setNotice(createNotice({
        title: "Spec Kit init failed",
        message: result.error ?? "Spec Kit initialization failed.",
        detail: buildInitResultDetail(result),
        tone: "error",
      }));
    } catch (err) {
      setNotice(createNotice({
        title: "Spec Kit init failed",
        message: errorToMessage(err),
        detail: request.projectPath,
        tone: "error",
      }));
    } finally {
      setInitializingSessionKey((current) =>
        current === request.sessionKey ? null : current
      );
    }
  }, [pendingInitRequest, refreshBinding]);

  const cancelInitSpeckit = useCallback(() => {
    setPendingInitRequest(null);
    setNotice(null);
  }, []);

  const dismissNotice = useCallback(() => {
    setPendingInitRequest(null);
    setNotice(null);
  }, []);

  const status = !sessionKey
    ? "unavailable"
    : !desktopBridgeAvailable
      ? "unavailable"
      : bindingSessionKey === sessionKey
        ? "binding"
        : initializingSessionKey === sessionKey
          ? "initializing"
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
    notice,
  };

  return {
    viewModel,
    bindProject,
    unbindProject,
    refreshProject,
    selectWorkItem,
    startGuidedAction,
    confirmInitSpeckit,
    cancelInitSpeckit,
    dismissNotice,
  };
}
