import type {
  GuidedActionIntent,
  GuidedWorkbenchAction,
  GuidedWorkbenchActionId,
  ProjectSnapshot,
  SpeckitArtifact,
  SpeckitTaskRef,
  WorkbenchStatus,
} from "./project-workbench-types.ts";

type BuildGuidedActionsParams = {
  connected: boolean;
  status: WorkbenchStatus;
  projectPath: string | null;
  artifacts: SpeckitArtifact[];
  activeWorkItemId: string | null;
  speckitInitialized?: boolean;
  initAvailable?: boolean;
  requestText?: string | null;
  assistedRunsAvailable?: boolean;
};

export function classifyDevelopmentRequest(value: string | null | undefined): "quick-fix" | "non-trivial" {
  const text = value?.trim().toLowerCase() ?? "";
  if (!text) {
    return "non-trivial";
  }
  if (/\b(feature|workflow|integration|architecture|spec|plan|tasks|refactor|migration)\b/.test(text)) {
    return "non-trivial";
  }
  if (/\b(typo|copy|label|small|one-line|quick fix|quickfix)\b/.test(text)) {
    return "quick-fix";
  }
  return text.length < 90 ? "quick-fix" : "non-trivial";
}

function hasArtifact(artifacts: SpeckitArtifact[], type: SpeckitArtifact["artifactType"]): boolean {
  return artifacts.some((artifact) => artifact.artifactType === type && artifact.exists);
}

function disabledAction(
  id: GuidedWorkbenchActionId,
  label: string,
  disabledReason: string,
  options?: Partial<GuidedWorkbenchAction>,
): GuidedWorkbenchAction {
  return {
    id,
    label,
    enabled: false,
    disabledReason,
    recommended: false,
    promptTemplate: "",
    requiresActiveArtifact: false,
    requiresConfirmation: false,
    ...options,
  };
}

export function buildGuidedWorkbenchActions(params: BuildGuidedActionsParams): GuidedWorkbenchAction[] {
  const available = params.status === "ready" && Boolean(params.projectPath);
  const nonTrivial = classifyDevelopmentRequest(params.requestText) === "non-trivial";
  if (!available) {
    return [
      disabledAction("init", "Init", "Bind an available project first."),
      disabledAction("specify", "Specify", "Bind an available project first."),
      disabledAction("clarify", "Clarify", "Bind an available project first."),
      disabledAction("plan", "Plan", "Bind an available project first."),
      disabledAction("tasks", "Tasks", "Bind an available project first."),
      disabledAction("implement", "Implement", "Bind an available project first.", {
        requiresActiveArtifact: true,
      }),
      disabledAction("github", "GitHub", "Bind a git project first."),
    ];
  }
  const disabledForConnection = !params.connected ? "Connect to OpenClaw before preparing chat-driven workflow actions." : null;
  const hasSpec = hasArtifact(params.artifacts, "spec");
  const hasPlan = hasArtifact(params.artifacts, "plan");
  const hasTasks = hasArtifact(params.artifacts, "tasks");
  const activeWorkSelected = Boolean(params.activeWorkItemId);
  const speckitInitialized = params.speckitInitialized === true;
  const initDisabledReason = !params.initAvailable
    ? "Spec Kit init requires the desktop app."
    : speckitInitialized
      ? "Spec Kit already initialized."
      : null;
  const recommendSpecify = nonTrivial && !hasSpec;
  const recommendClarify = hasSpec && !hasPlan;
  const recommendPlan = hasSpec && !hasPlan;
  const recommendTasks = hasPlan && !hasTasks;
  const canPreparePrompt = !disabledForConnection;
  return [
    {
      id: "init",
      label: "Init",
      enabled: !initDisabledReason,
      disabledReason: initDisabledReason,
      recommended: !speckitInitialized,
      promptTemplate: "",
      requiresActiveArtifact: false,
      requiresConfirmation: true,
    },
    {
      id: "specify",
      label: "Specify",
      enabled: canPreparePrompt,
      disabledReason: disabledForConnection,
      recommended: recommendSpecify,
      promptTemplate: "/speckit.specify",
      requiresActiveArtifact: false,
      requiresConfirmation: false,
    },
    {
      id: "clarify",
      label: "Clarify",
      enabled: canPreparePrompt && hasSpec,
      disabledReason: disabledForConnection ?? (hasSpec ? null : "Create or select a spec first."),
      recommended: recommendClarify,
      promptTemplate: "/speckit.clarify",
      requiresActiveArtifact: true,
      requiresConfirmation: false,
    },
    {
      id: "plan",
      label: "Plan",
      enabled: canPreparePrompt && hasSpec,
      disabledReason: disabledForConnection ?? (hasSpec ? null : "Create or select a spec first."),
      recommended: recommendPlan,
      promptTemplate: "/speckit.plan",
      requiresActiveArtifact: true,
      requiresConfirmation: false,
    },
    {
      id: "tasks",
      label: "Tasks",
      enabled: canPreparePrompt && hasPlan,
      disabledReason: disabledForConnection ?? (hasPlan ? null : "Generate a plan first."),
      recommended: recommendTasks,
      promptTemplate: "/speckit.tasks",
      requiresActiveArtifact: true,
      requiresConfirmation: false,
    },
    {
      id: "implement",
      label: "Implement",
      enabled: canPreparePrompt && activeWorkSelected && params.assistedRunsAvailable === true,
      disabledReason: disabledForConnection ?? (activeWorkSelected ? null : "Select a spec or task first."),
      recommended: Boolean(hasTasks && activeWorkSelected),
      promptTemplate: "/speckit.implement",
      requiresActiveArtifact: true,
      requiresConfirmation: true,
    },
    {
      id: "github",
      label: "GitHub",
      enabled: false,
      disabledReason: "Remote write workflows are read-only or confirmation-gated in this slice.",
      recommended: false,
      promptTemplate: "",
      requiresActiveArtifact: false,
      requiresConfirmation: true,
    },
  ];
}

export function resolveActiveWorkItem(
  artifacts: SpeckitArtifact[],
  activeWorkItemId: string | null | undefined,
): SpeckitArtifact | SpeckitTaskRef | null {
  const id = activeWorkItemId?.trim();
  if (!id) {
    return null;
  }
  for (const artifact of artifacts) {
    if (artifact.id === id) {
      return artifact;
    }
    const task = artifact.taskRefs.find((item) => item.id === id);
    if (task) {
      return task;
    }
  }
  return null;
}

function describeWorkItem(workItem: SpeckitArtifact | SpeckitTaskRef | null): string {
  if (!workItem) {
    return "No active artifact selected.";
  }
  if ("artifactType" in workItem) {
    return `${workItem.artifactType}: ${workItem.path}`;
  }
  return `task: ${workItem.taskLabel}`;
}

export function buildGuidedActionIntent(params: {
  actionId: GuidedWorkbenchActionId;
  projectPath: string;
  snapshot: ProjectSnapshot | null;
  activeWorkItem: SpeckitArtifact | SpeckitTaskRef | null;
}): GuidedActionIntent {
  const actionPrefix = params.actionId === "github"
    ? "Review GitHub linkage"
    : params.actionId === "init"
      ? "Initialize Spec Kit"
      : `/speckit.${params.actionId}`;
  const activeWork = describeWorkItem(params.activeWorkItem);
  const artifactLines = params.snapshot?.speckit.artifacts.slice(0, 8).map((artifact) =>
    `- ${artifact.artifactType}: ${artifact.path} (${artifact.readiness})`
  ) ?? [];
  const prompt = [
    actionPrefix,
    "",
    `Project: ${params.projectPath}`,
    `Active work: ${activeWork}`,
    artifactLines.length ? "Known Speckit artifacts:" : "Known Speckit artifacts: none discovered.",
    ...artifactLines,
  ].join("\n");
  return {
    actionId: params.actionId,
    projectPath: params.projectPath,
    activeWorkItemId: params.activeWorkItem && "id" in params.activeWorkItem ? params.activeWorkItem.id : null,
    prompt,
    requiresConfirmation: params.actionId === "init" || params.actionId === "implement" || params.actionId === "github",
  };
}
