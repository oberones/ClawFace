# Research: Project Workbench

## Decision: Store project bindings as local renderer app state keyed by session

**Rationale**: The spec clarifies that project bindings are local to the current
ClawFace installation. Existing ClawFace settings already use renderer local
storage for app-local preferences and session-adjacent metadata. A typed
`project-workbench-bindings.ts` helper can normalize and validate stored binding
records while keeping `app.tsx` from owning persistence details.

**Alternatives considered**:

- Store binding metadata in OpenClaw sessions: rejected because the constitution
  forbids assuming new backend/session surfaces, and local filesystem paths are
  machine-specific.
- Store binding metadata only in React state: rejected because the spec requires
  bindings to survive app restart.
- Use a new Electron-side settings file in v1: deferred because localStorage is
  already the established local app-state pattern for similar renderer settings.

## Decision: Use Electron IPC for folder selection and bounded project inspection

**Rationale**: The renderer cannot safely access arbitrary local folders on its
own. Electron main can use native folder selection, filesystem APIs, and
read-only git commands while returning a narrow result shape through preload.
Keeping this in `electron/ipc/project-workbench.cjs` avoids expanding
`electron/main.cjs` with another concern.

**Alternatives considered**:

- Use the existing Files surface or `claw-fs` protocol: rejected because those
  surfaces are for OpenClaw workspace browsing, not arbitrary user-selected
  local project roots.
- Let the assistant infer project context from pasted paths: rejected because
  the spec requires explicit binding and visible project identity.
- Run broad filesystem scans from renderer code: rejected for platform and
  security reasons.

## Decision: Generate bounded project snapshots from allowlisted signals

**Rationale**: The spec requires useful context without surprise inspection.
The first slice should inspect high-signal files and metadata only:

- root-level `AGENTS.md`, `README*`, `package.json`, common docs entry points
- `.specify/feature.json`, `.specify/memory/constitution.md`
- direct `specs/*` feature artifacts
- local git branch, dirty state, and remote identity
- symlinks and nested repositories as references only

Returned data should include limits/truncation flags so the UI can be honest
when content is partial.

**Alternatives considered**:

- Full recursive project indexing: rejected because it is slow, invasive, and
  unnecessary for first-slice value.
- No content reads, metadata only: rejected because bootstrap docs are core to
  making the session feel project-aware.
- Following symlinks/nested repositories: rejected by clarification; they are
  represented as bounded references.

## Decision: Normalize git state in renderer-side pure helpers

**Rationale**: Electron should collect raw read-only git facts, but the renderer
domain should decide how to present git state. This keeps UI components from
parsing command output and makes dirty/branch/remote status testable.

**Alternatives considered**:

- Parse git state inside React components: rejected because it would make the
  workbench UI brittle and harder to test.
- Add a git dependency: rejected because the first slice can use existing local
  git commands and should avoid dependency churn.

## Decision: Discover Speckit artifacts through project conventions

**Rationale**: The repository already uses `.specify/feature.json` and
`specs/<feature>/` directories with `spec.md`, `plan.md`, `tasks.md`,
`research.md`, `data-model.md`, `quickstart.md`, `contracts/`, and checklists.
Discovery can be bounded to those conventions and still satisfy the first
slice.

**Alternatives considered**:

- Search all markdown files for Speckit-like content: rejected as too broad and
  likely to produce false positives.
- Require a currently active `.specify/feature.json`: rejected because a useful
  project may contain historical feature directories without an active pointer.
- Create missing artifacts directly in v1: deferred; guided actions can create
  workflow intent first, while file creation belongs to later Speckit action
  execution.

## Decision: Guided Speckit actions create visible workflow intent in v1

**Rationale**: The first implementation slice should expose actions such as
Specify, Clarify, Plan, Tasks, and Implement, but not run arbitrary local
commands from the UI. Each action can prepare a structured prompt/chat intent
using the active project, snapshot, and selected artifact. Full local command
execution and autonomous editing can follow after the project boundary is
stable.

**Alternatives considered**:

- Run Speckit commands locally from Electron immediately: rejected for v1
  because command execution, approvals, and validation UX need more design.
- Hide workflow actions until autonomous implementation exists: rejected because
  artifact discovery and guided entry points are the main first-slice value.

## Decision: Keep GitHub remote writes deferred

**Rationale**: The spec requires explicit user intent for remote writes and
frames GitHub as a later workflow path. The first slice can detect read-only
remote identity from local git config/status if available, but should not create
branches, issues, pull requests, or comments.

**Alternatives considered**:

- Implement full GitHub workflow in first slice: rejected because it expands
  scope into auth, branch protection, network failures, and remote writes before
  the local project model is stable.
- Omit GitHub entirely from the model: rejected because the spec wants a clear
  later path and entity model.

## Decision: Mount Project Workbench as a session-adjacent surface

**Rationale**: The app already uses the chat area plus auxiliary panes for
session-adjacent surfaces such as Dreams. Project Workbench should follow that
pattern: a compact bar for project identity and a panel for context/artifacts
and workflow actions. This preserves the conversational core without forcing
project logic into `ChatView.tsx`.

**Alternatives considered**:

- Add all workbench controls to `ChatView.tsx`: rejected by architecture docs
  and user constraints.
- Make Workbench a full replacement view like Files/Media: rejected because the
  session-bound chat context is the feature center.
- Put Workbench under Settings: rejected because it is active work state, not
  configuration.
