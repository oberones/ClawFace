# Quickstart: Project Workbench

This quickstart describes how to validate the first Project Workbench slice from
the desktop app.

## Prerequisites

- OpenClaw gateway is running and ClawFace can connect.
- ClawFace is running as the Electron desktop app.
- At least one local project folder is available.
- For Speckit discovery checks, use a project with `.specify/` and one or more
  `specs/*` feature directories.

## Validation Commands

Run before marking implementation complete:

```bash
make test-unit
make typecheck
make build
```

If Electron `.cjs` files are edited:

```bash
node -c electron/ipc/project-workbench.cjs
node -c electron/ipc/register-desktop-ipc.cjs
node -c electron/preload.cjs
```

## Manual Desktop Flow

1. Start ClawFace in desktop mode.
2. Connect to OpenClaw.
3. Select an existing chat session.
4. Open the Project Workbench bind action.
5. Choose a local project folder.
6. Confirm the session shows:
   - project name
   - local path
   - available/missing state
   - git branch and dirty state when the folder is a git repository
7. Quit and relaunch ClawFace.
8. Reopen the same session and confirm the project binding is restored locally.
9. Unbind the project and confirm the session returns to normal chat behavior.

## Bounded Context Flow

1. Bind a project that contains high-signal bootstrap files such as `AGENTS.md`,
   `README.md`, `package.json`, and docs.
2. Refresh Project Workbench.
3. Confirm the context summary mentions only bounded project guidance and
   metadata.
4. Confirm symlinks and nested repositories are shown as references rather than
   scanned content.
5. Bind a large project and confirm refresh does not freeze the chat UI.

## Speckit Discovery Flow

1. Bind a project with `.specify/feature.json` and `specs/*` directories.
2. Open the Speckit area.
3. Confirm the app lists available specs, plans, tasks, checklists, and missing
   artifacts with clear readiness state.
4. Select a spec or task.
5. Confirm the selected work item is visible for the current session.
6. Switch to a different session bound to the same project and confirm its
   active work item can differ.

## Guided Workflow Flow

1. Bind a project with no active spec.
2. Choose the guided Specify action.
3. Confirm the app prepares visible chat/workflow intent that names the bound
   project and the requested action.
4. Select an existing spec and confirm Clarify, Plan, and Tasks actions become
   recommended or enabled based on artifact state.
5. Confirm Implement is visible as a future/disabled action unless the
   implementation slice supports assisted runs.

## Failure And Recovery Flow

1. Bind a project folder.
2. Move, rename, or unmount the folder outside ClawFace.
3. Refresh Project Workbench.
4. Confirm the app presents a recoverable missing/unreadable state.
5. Bind a non-git folder and confirm repository features are unavailable without
   treating the folder as invalid.
6. Bind a project with malformed Speckit artifacts and confirm the app surfaces
   warnings rather than crashing.

## Out Of Scope For First Slice

- Running local validation commands directly from ClawFace.
- Autonomous file editing from Project Workbench controls.
- Pushing branches or creating GitHub issues/pull requests/comments.
- Syncing project bindings to other ClawFace installations.
