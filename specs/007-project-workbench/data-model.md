# Data Model: Project Workbench

## ProjectBinding

Represents the local association between a ClawFace session and a project
folder.

Fields:

- `sessionKey: string` - ClawFace session key.
- `projectPath: string` - Absolute local folder path selected by the user.
- `displayName: string` - Human-readable project name derived from the folder or
  repository metadata.
- `createdAt: number` - Unix epoch milliseconds.
- `updatedAt: number` - Unix epoch milliseconds.
- `lastRefreshAt: number | null` - Last completed project inspection time.
- `availability: "available" | "missing" | "unreadable" | "unknown"` -
  Current local availability state.
- `activeWorkItemId: string | null` - Selected Speckit artifact or task for this
  session.

Validation rules:

- `sessionKey` and `projectPath` are required.
- Bindings are local to this ClawFace installation and are not written into
  OpenClaw session metadata.
- One session may have at most one project binding.
- Multiple sessions may bind the same project path.

State transitions:

```text
unbound -> binding -> bound
bound -> refreshing -> bound
bound -> missing
bound -> unreadable
bound -> unbound
```

## WorkbenchSession

Session-level view model for Project Workbench.

Fields:

- `sessionKey: string | null`
- `binding: ProjectBinding | null`
- `snapshot: ProjectSnapshot | null`
- `activeWorkItem: SpeckitArtifact | SpeckitTaskRef | null`
- `activeRun: AssistedRun | null`
- `status: "unbound" | "loading" | "ready" | "missing" | "unreadable" | "error"`
- `errorMessage: string | null`

Validation rules:

- A WorkbenchSession can track one active spec or task at a time.
- If `binding` is null, all project-specific actions are disabled.
- If `snapshot` is stale or failed, UI must show refresh/recovery state.

## ProjectSnapshot

Bounded summary of a selected project folder at a point in time.

Fields:

- `projectPath: string`
- `displayName: string`
- `capturedAt: number`
- `availability: "available" | "missing" | "unreadable"`
- `git: GitState | null`
- `bootstrapFiles: BootstrapFileSummary[]`
- `speckit: SpeckitProjectState`
- `references: ProjectReference[]`
- `limits: ProjectSnapshotLimits`
- `warnings: string[]`

Validation rules:

- Snapshot content is restricted to the selected project folder.
- Symlinks and nested repositories are represented as `ProjectReference`
  records and are not followed during default inspection.
- Bootstrap file content must be truncated to configured size limits.

## GitState

Read-only local repository status.

Fields:

- `isRepository: boolean`
- `branch: string | null`
- `head: string | null`
- `isDetached: boolean`
- `dirty: boolean`
- `changedCount: number`
- `untrackedCount: number`
- `remoteName: string | null`
- `remoteUrl: string | null`
- `githubRepository: string | null`
- `warnings: string[]`

Validation rules:

- Git inspection is read-only.
- No fetch, checkout, add, commit, push, or branch mutation is part of first-slice
  inspection.
- Missing git or non-repository folders produce recoverable non-git state.

## BootstrapFileSummary

High-signal project guidance or metadata file.

Fields:

- `path: string` - Project-relative path.
- `kind: "agents" | "readme" | "package" | "docs" | "speckit" | "other"`
- `title: string`
- `summary: string`
- `size: number`
- `truncated: boolean`
- `mtime: number | null`

Validation rules:

- Only allowlisted high-signal files are read in the first slice.
- Summaries should not imply full-project indexing.

## SpeckitProjectState

Detected Spec Kit state for the bound project.

Fields:

- `hasSpecifyDirectory: boolean`
- `activeFeatureDirectory: string | null`
- `constitutionPath: string | null`
- `artifacts: SpeckitArtifact[]`
- `warnings: string[]`

Validation rules:

- Discovery is bounded to `.specify/` and direct children of `specs/`.
- Missing Speckit directories produce an empty actionable state, not an error.

## SpeckitArtifact

Visible workflow artifact for a feature.

Fields:

- `id: string`
- `featureDirectory: string`
- `featureLabel: string`
- `artifactType: "spec" | "plan" | "tasks" | "research" | "data-model" | "quickstart" | "contract" | "checklist"`
- `path: string`
- `exists: boolean`
- `readiness: "missing" | "draft" | "ready" | "blocked" | "unknown"`
- `title: string | null`
- `updatedAt: number | null`
- `taskRefs: SpeckitTaskRef[]`

Validation rules:

- Artifact IDs must be stable across refresh when paths are stable.
- Missing or malformed artifacts remain visible when useful for next-step
  recommendations.

## SpeckitTaskRef

Optional task-level reference extracted from a Speckit task list.

Fields:

- `id: string`
- `artifactId: string`
- `taskLabel: string`
- `status: "todo" | "in-progress" | "done" | "blocked" | "unknown"`
- `priority: string | null`
- `sourceLine: number | null`

Validation rules:

- Task parsing is best-effort and must tolerate ordinary markdown variation.
- A session can select only one task at a time.

## GuidedWorkbenchAction

User-visible action that starts or continues a Speckit workflow.

Fields:

- `id: "specify" | "clarify" | "plan" | "tasks" | "implement" | "validate" | "github"`
- `label: string`
- `enabled: boolean`
- `disabledReason: string | null`
- `recommended: boolean`
- `promptTemplate: string`
- `requiresActiveArtifact: boolean`
- `requiresConfirmation: boolean`

Validation rules:

- First-slice actions prepare visible chat/workflow intent; they do not run
  arbitrary local commands directly.
- Actions that would write remotely require explicit user intent.

## AssistedRun

Future visible unit of implementation work associated with a session and
optionally a selected artifact/task.

Fields:

- `id: string`
- `sessionKey: string`
- `projectPath: string`
- `workItemId: string | null`
- `goal: string`
- `state: "queued" | "running" | "waiting-approval" | "validating" | "succeeded" | "failed" | "cancelled"`
- `writeScope: "bound-project"`
- `touchedFiles: string[]`
- `toolActivityIds: string[]`
- `validationResult: ValidationResult | null`
- `confirmationRequests: ConfirmationRequest[]`
- `createdAt: number`
- `updatedAt: number`

Validation rules:

- Starting a run authorizes local edits inside the bound project only.
- Destructive actions, out-of-project edits, and remote writes require explicit
  confirmation.
- A run is not complete until validation passes or the user records an
  exception.

## ValidationResult

Outcome of required validation for a run or task.

Fields:

- `source: "task" | "spec" | "project-guidance" | "user-override" | "none"`
- `commands: string[]`
- `status: "not-run" | "running" | "passed" | "failed" | "excepted"`
- `summary: string`
- `failureDetails: string | null`
- `confirmedByUser: boolean`
- `createdAt: number`
- `updatedAt: number`

Validation rules:

- Validation commands are discovered from active task/spec/project guidance when
  available.
- Users can confirm or override selected validation before completion is
  recorded.

## GitHubLinkage

Optional future linkage to GitHub repository workflows.

Fields:

- `repository: string | null`
- `remoteUrl: string | null`
- `readOnlyAvailable: boolean`
- `eligibleActions: string[]`
- `requiresAuthentication: boolean`
- `remoteWritePending: boolean`

Validation rules:

- First slice may detect read-only remote identity.
- Creating branches, issues, pull requests, or comments is deferred and requires
  explicit user intent.
