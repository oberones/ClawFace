# Implementation Plan: Project Workbench

**Branch**: `007-project-workbench` | **Date**: 2026-04-28 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/007-project-workbench/spec.md`

**Note**: This plan is generated for the `/speckit.plan` workflow and stops at
Phase 2 planning. Implementation tasks are generated later with `/speckit.tasks`.

## Summary

Project Workbench makes a ClawFace chat session explicitly project-aware by
letting the user bind a local folder to the selected session, showing project
identity and git state, summarizing bounded project context, discovering Speckit
artifacts, and presenting guided Speckit workflow entry points. The first
implementation slice does not add autonomous code-edit automation; it creates
the session-bound domain, desktop inspection contract, and UI surface needed for
later assisted runs and GitHub workflows.

The technical approach is a dedicated Project Workbench boundary:

- Electron owns folder selection and safe local project inspection.
- Renderer helpers normalize project, git, and Speckit data before UI rendering.
- A controller hook owns local session binding state, refresh state, active
  artifact/task selection, and guided action intent.
- Small project-workbench components render a session-level workbench bar/panel
  adjacent to the chat shell without adding new logic to `ChatView.tsx`.

## Technical Context

**Language/Version**: TypeScript 5.6.x, Node.js 22.22.0, npm 10.9.4
**Primary Dependencies**: React 18, Vite 8, Electron 40, existing Node/Electron
APIs for filesystem, dialog, and git command inspection
**Storage**: Local renderer storage for session-to-project bindings; Electron
main-process filesystem reads for bounded project snapshots; no OpenClaw session
metadata storage in the first slice
**Testing**: `node --test tests/*.test.mjs`, `make test-unit`,
`make typecheck`, `make build`, plus `node -c` for edited `.cjs` files
**Target Platform**: Desktop Electron app, with macOS as the authoritative local
development target and packaged Windows/Linux behavior preserved where possible
**Project Type**: Desktop React/Electron frontend for OpenClaw
**Performance Goals**: Binding and initial inspection should complete in under
1 second for typical local repositories; snapshot refresh should avoid broad
tree scans; Speckit discovery should handle at least 200 feature directories
without blocking the chat UI
**Constraints**: Project bindings are local to this ClawFace install; scanning
is bounded to the selected folder; symlinks and nested repositories are shown as
references, not followed; remote writes require explicit user intent; no
required OpenClaw backend changes; no major new responsibility in `ChatView.tsx`
or `src/app.tsx`
**Scale/Scope**: Single-user local/self-hosted workflow; first slice covers
project binding, identity, git status, bounded context summary, Speckit artifact
discovery, and guided workflow entry points

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Maintainable Boundaries Over Gravity Wells**: PASS. Plan creates dedicated
  `project-workbench` lib/hook/component and Electron IPC boundaries. `app.tsx`
  only composes the controller and passes minimal model/actions into the new
  surface. `ChatView.tsx` should not own project scanning, binding, or Speckit
  parsing.
- **Validation Is a Merge Gate**: PASS. Required gates are `make typecheck` and
  `make build`. Helper-level project binding, snapshot normalization, Speckit
  artifact discovery, and git status parsing require focused `make test-unit`
  coverage. Edited Electron `.cjs` files require `node -c`.
- **UX Consistency Beats Novelty**: PASS. The first slice is session-oriented and
  desktop-native. It exposes project/tool/workflow state visibly without turning
  ClawFace into an IDE, generic coding shell, team workspace, or admin surface.
- **Performance And Responsiveness Are Product Features**: PASS. Folder scans
  are bounded, refresh is explicit, and long-running/fallible inspection uses
  loading and error states.
- **Testable Behavior Over Cleverness**: PASS. Normalization and parsing logic
  is planned as pure helpers with narrow tests.
- **Current OpenClaw Surface Is The Integration Boundary**: PASS. First-slice
  work does not require OpenClaw backend changes. Guided Speckit actions create
  UI/prompt/workflow intent using current chat capabilities; direct autonomous
  execution is deferred unless current OpenClaw tools can truthfully perform it.
- **Conventional Commit Format**: PASS. Future commits for this feature must use
  Conventional Commit messages.

## Project Structure

### Documentation (this feature)

```text
specs/007-project-workbench/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── project-workbench-desktop-ipc.md
│   └── project-workbench-domain.md
└── tasks.md
```

### Source Code (repository root)

```text
electron/
├── ipc/
│   ├── project-workbench.cjs
│   └── register-desktop-ipc.cjs
└── preload.cjs

src/
├── components/
│   └── project-workbench/
│       ├── ProjectWorkbenchBar.tsx
│       ├── ProjectWorkbenchPanel.tsx
│       ├── ProjectContextSummary.tsx
│       ├── SpeckitArtifactList.tsx
│       ├── SpeckitWorkflowActions.tsx
│       ├── AssistedRunActivity.tsx
│       └── GitHubLinkagePanel.tsx
├── hooks/
│   └── useProjectWorkbenchController.ts
└── lib/
    ├── project-workbench-bindings.ts
    ├── project-workbench-actions.ts
    ├── project-workbench-runs.ts
    ├── project-workbench-github.ts
    ├── project-workbench-git.ts
    ├── project-workbench-speckit.ts
    ├── project-workbench-snapshot.ts
    └── project-workbench-types.ts

tests/
├── project-workbench-actions.test.mjs
├── project-workbench-bindings.test.mjs
├── project-workbench-github.test.mjs
├── project-workbench-git.test.mjs
├── project-workbench-runs.test.mjs
├── project-workbench-speckit.test.mjs
└── project-workbench-snapshot.test.mjs
```

**Structure Decision**: Use the existing single desktop app structure. Keep
Electron-only filesystem and dialog access in `electron/`, renderer-side domain
types and pure normalization in `src/lib/`, controller state in `src/hooks/`,
and focused UI in `src/components/project-workbench/`. The app root composes the
new controller and surface, while existing chat/thread components stay focused
on conversation rendering.

## Complexity Tracking

No constitution violations are planned.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| N/A | N/A | N/A |

## Phase 0 Research Output

See [research.md](./research.md).

Resolved decisions:

- Project binding state is local renderer app state keyed by session.
- Desktop folder selection and raw inspection go through Electron IPC.
- Project snapshots are bounded, normalized renderer-domain data.
- Speckit discovery uses explicit `.specify/` and `specs/*` conventions.
- First-slice guided actions create visible workflow intent, not autonomous
  editing.
- GitHub remote writes are deferred; read-only detection is allowed in the first
  slice only if it falls out of git snapshot inspection.

## Phase 1 Design Output

See:

- [data-model.md](./data-model.md)
- [contracts/project-workbench-desktop-ipc.md](./contracts/project-workbench-desktop-ipc.md)
- [contracts/project-workbench-domain.md](./contracts/project-workbench-domain.md)
- [quickstart.md](./quickstart.md)

## First Vertical Slice

### Slice Goal

Deliver a usable project-bound session shell without autonomous editing:

- bind/unbind a project folder for the active session
- show project identity and local availability
- show git branch/dirty/remote state when available
- summarize bounded bootstrap context
- discover Speckit artifacts and readiness state
- expose guided Speckit workflow entry points that produce clear chat/workflow
  intent

### In Scope

- Local-only binding persistence keyed by session key.
- Electron folder picker for desktop users.
- Safe project inspection with no symlink/nested-repo traversal.
- Git inspection using local repository commands only.
- Speckit artifact discovery from `.specify/feature.json`,
  `.specify/memory/constitution.md`, and `specs/*` feature directories.
- Workbench bar/panel mounted alongside the chat shell.
- Loading, empty, missing-folder, non-git, no-Speckit, malformed-artifact, and
  refresh-failed states.

### Deferred

- Autonomous code edits from the Workbench UI.
- Running local validation commands directly from ClawFace.
- GitHub issue/PR/check/comment writes.
- Multi-active-task project dashboards.
- Syncing project bindings through OpenClaw session metadata.

## Implementation Sequencing

1. **Domain helpers first**
   - Define `project-workbench-types.ts`.
   - Add local binding normalization/load/save helpers.
   - Add pure git status normalization helpers.
   - Add pure Speckit artifact discovery normalization helpers.
   - Add tests for all pure helpers.

2. **Electron desktop contract**
   - Add project folder picker IPC.
   - Add bounded project inspection IPC.
   - Keep returned raw data small and predictable.
   - Add `node -c` validation for edited `.cjs` files.

3. **Controller boundary**
   - Add `useProjectWorkbenchController`.
   - Own bindings, active work item, refresh state, inspection errors, and guided
     action intent.
   - Expose a compact view model to components.

4. **Workbench UI**
   - Add `ProjectWorkbenchBar` and `ProjectWorkbenchPanel`.
   - Mount the Workbench surface from `app.tsx` beside the current chat shell.
   - Keep `ChatView.tsx` changes limited to optional layout affordance only if
     unavoidable.

5. **Guided Speckit entry points**
   - Convert selected action plus project/artifact context into a composer-ready
     prompt or sendable chat intent.
   - Keep direct local command execution out of the first slice.

6. **Validation and manual pass**
   - `make test-unit`
   - `make typecheck`
   - `make build`
   - manual desktop check for folder selection, binding persistence, refresh,
     missing folder, non-git project, git project, and Speckit project

## Risk Notes

- `src/app.tsx` is already large. The controller must hide Project Workbench
  details behind a small surface model so app-level code remains composition and
  context handoff.
- Electron IPC can become a dumping ground. Keep project inspection in a
  dedicated `project-workbench.cjs` module and register only narrow handlers.
- Git command execution must be read-only in the first slice. No fetch, checkout,
  add, commit, push, issue, or PR command belongs in the initial inspection
  contract.
- Large repositories can hurt responsiveness. Use explicit allowlists,
  per-file/per-list limits, and refresh states.
- Speckit conventions can vary. Treat malformed or missing artifacts as
  recoverable workflow state.

## Post-Design Constitution Check

- **Boundaries**: PASS. The design keeps project scanning, binding, and Speckit
  parsing outside `ChatView.tsx` and outside inline app-root logic.
- **Validation**: PASS. The plan defines helper tests, Electron syntax checks,
  typecheck, build, and manual desktop validation.
- **UX consistency**: PASS. The UI is session-bound and desktop-native, with
  visible workbench state.
- **Performance**: PASS. Bounded scans and refresh status are explicit.
- **Testability**: PASS. Risky parsing is assigned to pure helpers.
- **OpenClaw boundary**: PASS. The first slice does not assume new backend
  gateway features.
- **Commit format**: PASS. Conventional Commit requirement remains active.
