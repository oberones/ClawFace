export type ProjectAvailability = "available" | "missing" | "unreadable" | "unknown";

export type WorkbenchStatus =
  | "unavailable"
  | "unbound"
  | "binding"
  | "initializing"
  | "refreshing"
  | "ready"
  | "missing"
  | "unreadable"
  | "error";

export type ProjectBinding = {
  sessionKey: string;
  projectPath: string;
  displayName: string;
  createdAt: number;
  updatedAt: number;
  lastRefreshAt: number | null;
  availability: ProjectAvailability;
  activeWorkItemId: string | null;
};

export type WorkbenchSession = {
  sessionKey: string | null;
  binding: ProjectBinding | null;
  snapshot: ProjectSnapshot | null;
  activeWorkItem: SpeckitArtifact | SpeckitTaskRef | null;
  activeRun: AssistedRun | null;
  status: WorkbenchStatus;
  errorMessage: string | null;
};

export type GitHubLinkage = {
  repository: string | null;
  remoteUrl: string | null;
  readOnlyAvailable: boolean;
  eligibleActions: string[];
  requiresAuthentication: boolean;
  remoteWritePending: boolean;
};

export type GitState = {
  isRepository: boolean;
  branch: string | null;
  head: string | null;
  isDetached: boolean;
  dirty: boolean;
  changedCount: number;
  untrackedCount: number;
  remoteName: string | null;
  remoteUrl: string | null;
  githubRepository: string | null;
  warnings: string[];
};

export type BootstrapFileSummary = {
  path: string;
  kind: "agents" | "readme" | "package" | "docs" | "speckit" | "other";
  title: string;
  summary: string;
  size: number;
  truncated: boolean;
  mtime: number | null;
};

export type ProjectReference = {
  path: string;
  kind: "symlink" | "nested-repository";
  target?: string | null;
};

export type OpenClawProjectRoot = {
  label: string;
  path: string;
};

export type OpenClawProjectAccess = {
  workspaceDir: string | null;
  roots: OpenClawProjectRoot[];
  accessible: boolean;
  insideWorkspace: boolean;
  outsideWorkspace: boolean;
  matchedRoot: OpenClawProjectRoot | null;
  warning: string | null;
  error: string | null;
};

export type ProjectSnapshotLimits = {
  maxFileBytes: number;
  maxArtifacts: number;
  truncatedFiles: string[];
  artifactLimitReached: boolean;
};

export type SpeckitTaskRef = {
  id: string;
  artifactId: string;
  taskLabel: string;
  status: "todo" | "in-progress" | "done" | "blocked" | "unknown";
  priority: string | null;
  sourceLine: number | null;
};

export type SpeckitArtifact = {
  id: string;
  featureDirectory: string;
  featureLabel: string;
  artifactType:
    | "spec"
    | "plan"
    | "tasks"
    | "research"
    | "data-model"
    | "quickstart"
    | "contract"
    | "checklist";
  path: string;
  exists: boolean;
  readiness: "missing" | "draft" | "ready" | "blocked" | "unknown";
  title: string | null;
  updatedAt: number | null;
  taskRefs: SpeckitTaskRef[];
};

export type SpeckitProjectState = {
  hasSpecifyDirectory: boolean;
  activeFeatureDirectory: string | null;
  constitutionPath: string | null;
  artifacts: SpeckitArtifact[];
  warnings: string[];
};

export type ProjectSnapshot = {
  projectPath: string;
  displayName: string;
  capturedAt: number;
  availability: "available" | "missing" | "unreadable";
  git: GitState | null;
  bootstrapFiles: BootstrapFileSummary[];
  speckit: SpeckitProjectState;
  references: ProjectReference[];
  openClawAccess: OpenClawProjectAccess | null;
  limits: ProjectSnapshotLimits;
  warnings: string[];
};

export type GuidedWorkbenchActionId =
  | "init"
  | "specify"
  | "clarify"
  | "plan"
  | "tasks"
  | "implement"
  | "validate"
  | "github";

export type GuidedWorkbenchAction = {
  id: GuidedWorkbenchActionId;
  label: string;
  enabled: boolean;
  disabledReason: string | null;
  recommended: boolean;
  promptTemplate: string;
  requiresActiveArtifact: boolean;
  requiresConfirmation: boolean;
};

export type GuidedActionIntent = {
  actionId: GuidedWorkbenchActionId;
  projectPath: string;
  activeWorkItemId: string | null;
  prompt: string;
  requiresConfirmation: boolean;
};

export type ValidationResult = {
  source: "task" | "spec" | "project-guidance" | "user-override" | "none";
  commands: string[];
  status: "not-run" | "running" | "passed" | "failed" | "excepted";
  summary: string;
  failureDetails: string | null;
  confirmedByUser: boolean;
  createdAt: number;
  updatedAt: number;
};

export type ConfirmationRequest = {
  id: string;
  reason: string;
  actionLabel: string;
  requiredFor: "destructive" | "external-edit" | "remote-write";
};

export type AssistedRun = {
  id: string;
  sessionKey: string;
  projectPath: string;
  workItemId: string | null;
  goal: string;
  state:
    | "queued"
    | "running"
    | "waiting-approval"
    | "validating"
    | "succeeded"
    | "failed"
    | "cancelled";
  writeScope: "bound-project";
  touchedFiles: string[];
  toolActivityIds: string[];
  validationResult: ValidationResult | null;
  confirmationRequests: ConfirmationRequest[];
  createdAt: number;
  updatedAt: number;
};

export type ProjectWorkbenchContextSummaryItem = {
  label: string;
  detail: string;
  tone: "normal" | "warning" | "muted";
};

export type ProjectWorkbenchNotice = {
  id: string;
  title: string;
  message: string;
  detail: string | null;
  tone: "error" | "warning" | "success";
  actionLabel: string;
  cancelLabel?: string;
  confirmAction?: "init-speckit" | null;
};

export type ProjectWorkbenchViewModel = {
  sessionKey: string | null;
  status: WorkbenchStatus;
  projectLabel: string | null;
  projectPath: string | null;
  gitSummary: {
    isRepository: boolean;
    branch: string | null;
    dirty: boolean;
    changedCount: number;
    githubRepository: string | null;
  } | null;
  contextSummary: ProjectWorkbenchContextSummaryItem[];
  speckitArtifacts: SpeckitArtifact[];
  activeWorkItemId: string | null;
  activeWorkItem: SpeckitArtifact | SpeckitTaskRef | null;
  guidedActions: GuidedWorkbenchAction[];
  activeRun: AssistedRun | null;
  githubLinkage: GitHubLinkage | null;
  errorMessage: string | null;
  warningMessage: string | null;
  notice: ProjectWorkbenchNotice | null;
};

export type ProjectWorkbenchController = {
  viewModel: ProjectWorkbenchViewModel;
  bindProject: () => Promise<void>;
  unbindProject: () => void;
  refreshProject: () => Promise<void>;
  selectWorkItem: (workItemId: string | null) => void;
  startGuidedAction: (actionId: GuidedWorkbenchActionId) => void;
  confirmInitSpeckit: () => Promise<void>;
  cancelInitSpeckit: () => void;
  dismissNotice: () => void;
};

export type SelectProjectFolderResult =
  | {
      ok: true;
      path: string;
      displayName: string;
    }
  | {
      ok: false;
      cancelled?: boolean;
      error?: string;
    };

export type InspectProjectFolderRequest = {
  path: string;
  includeContent?: boolean;
  maxFileBytes?: number;
  maxArtifacts?: number;
};

export type InitSpeckitProjectRequest = {
  path: string;
};

export type InitSpeckitProjectResult = {
  ok: boolean;
  projectPath: string;
  cwd: string;
  command: string[];
  exitCode: number | null;
  stdout: string;
  stderr: string;
  startedAt: number;
  completedAt: number;
  error: string | null;
};

export type RawGitInspection = {
  isRepository: boolean;
  branch: string | null;
  head: string | null;
  isDetached: boolean;
  dirty: boolean;
  changedCount: number;
  untrackedCount: number;
  remoteName: string | null;
  remoteUrl: string | null;
  warnings: string[];
};

export type RawBootstrapFileSummary = {
  path: string;
  kind: BootstrapFileSummary["kind"];
  title: string;
  contentPreview: string;
  size: number;
  truncated: boolean;
  mtime: number | null;
};

export type RawSpeckitFeature = {
  featureDirectory: string;
  files: Array<{
    artifactType: string;
    path: string;
    exists: boolean;
    title: string | null;
    mtime: number | null;
    contentPreview?: string;
  }>;
};

export type RawSpeckitProjectState = {
  hasSpecifyDirectory: boolean;
  activeFeatureDirectory: string | null;
  constitutionPath: string | null;
  features: RawSpeckitFeature[];
  warnings: string[];
};

export type InspectProjectFolderSuccess = {
  ok: true;
  projectPath: string;
  displayName: string;
  capturedAt: number;
  availability: "available";
  git: RawGitInspection | null;
  bootstrapFiles: RawBootstrapFileSummary[];
  speckit: RawSpeckitProjectState;
  references: ProjectReference[];
  openClawAccess?: OpenClawProjectAccess | null;
  limits: ProjectSnapshotLimits;
  warnings: string[];
};

export type InspectProjectFolderFailure = {
  ok: false;
  projectPath: string;
  availability: "missing" | "unreadable" | "unknown";
  error: string;
  openClawAccess?: OpenClawProjectAccess | null;
};

export type InspectProjectFolderResult =
  | InspectProjectFolderSuccess
  | InspectProjectFolderFailure;
