# Contract: Project Workbench Renderer Domain

This contract defines the renderer-side boundary between app composition,
controller state, pure normalization helpers, and UI components.

## Local Storage Contract

Storage key:

```text
clawui.projectWorkbench.bindings.v1
```

Shape:

```ts
type StoredProjectWorkbenchBindingsV1 = {
  version: 1;
  bindingsBySessionKey: Record<
    string,
    {
      sessionKey: string;
      projectPath: string;
      displayName: string;
      createdAt: number;
      updatedAt: number;
      lastRefreshAt: number | null;
      activeWorkItemId: string | null;
    }
  >;
};
```

Rules:

- Invalid records are ignored during normalization.
- A session can have only one binding.
- Removing a session binding deletes only local Project Workbench state, not
  chat history or OpenClaw session data.
- Storage helpers must tolerate missing localStorage and malformed JSON.

## Controller Contract

Hook:

```ts
function useProjectWorkbenchController(params: {
  selectedSessionKey: string | null;
  connected: boolean;
  onPreparePrompt: (text: string) => void;
}): ProjectWorkbenchController;
```

Controller shape:

```ts
type ProjectWorkbenchController = {
  viewModel: ProjectWorkbenchViewModel;
  bindProject: () => Promise<void>;
  unbindProject: () => void;
  refreshProject: () => Promise<void>;
  selectWorkItem: (workItemId: string | null) => void;
  startGuidedAction: (actionId: GuidedWorkbenchAction["id"]) => void;
};
```

Rules:

- The hook owns binding persistence, active work selection, snapshot refresh
  state, and guided action intent.
- The hook must not parse git status or Speckit artifacts inline; it delegates
  to pure helpers.
- The hook must not run local validation or remote GitHub writes in the first
  slice.

## View Model Contract

```ts
type ProjectWorkbenchViewModel = {
  sessionKey: string | null;
  status: "unavailable" | "unbound" | "binding" | "refreshing" | "ready" | "missing" | "unreadable" | "error";
  projectLabel: string | null;
  projectPath: string | null;
  gitSummary: {
    isRepository: boolean;
    branch: string | null;
    dirty: boolean;
    changedCount: number;
    githubRepository: string | null;
  } | null;
  contextSummary: Array<{
    label: string;
    detail: string;
    tone: "normal" | "warning" | "muted";
  }>;
  speckitArtifacts: SpeckitArtifact[];
  activeWorkItemId: string | null;
  guidedActions: GuidedWorkbenchAction[];
  errorMessage: string | null;
};
```

Rules:

- UI components render only this view model and action callbacks.
- Components must not call Electron IPC directly.
- Components must expose loading, empty, missing, non-git, and no-Speckit states.

## Guided Action Contract

First-slice guided actions produce a composer-ready prompt or chat intent.

```ts
type GuidedActionIntent = {
  actionId: "specify" | "clarify" | "plan" | "tasks" | "implement" | "validate" | "github";
  projectPath: string;
  activeWorkItemId: string | null;
  prompt: string;
  requiresConfirmation: boolean;
};
```

Rules:

- `specify`, `clarify`, `plan`, and `tasks` can be enabled when the selected
  project is available.
- `implement` is visible but disabled until a task/spec is selected and the
  first implementation slice explicitly supports assisted runs.
- `github` is visible as a future path or read-only linkage, but remote writes
  remain disabled in the first slice.
- Prompt text must clearly name the bound project and active artifact so the
  user can verify context before sending.
