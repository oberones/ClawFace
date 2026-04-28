# Feature Specification: Project Workbench

**Feature Branch**: `007-project-workbench`
**Created**: 2026-04-28
**Status**: Draft
**Input**: User description: "Create a feature specification for Project Workbench: a first-class assisted coding experience inside ClawFace."

## Clarifications

### Session 2026-04-28

- Q: Where should project bindings persist? -> A: Local to this ClawFace installation.
- Q: How should symlinks and nested repositories be handled during project context collection? -> A: Do not follow them by default; show them as bounded project references.
- Q: What local write permission is granted when starting an assisted implementation run? -> A: Local edits inside the bound project are authorized; destructive, external, or remote actions require confirmation.
- Q: How many active specs or tasks can a project-bound session track at once? -> A: One active spec or task at a time, with easy switching.
- Q: Where should required validation commands come from before a run is marked complete? -> A: Use validation commands from the active task, spec, or detected project guidance; the user can confirm or override.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bind Project To Session (Priority: P1)

As a ClawFace user, I want to bind a local project folder or repository to a chat
session so that the session has an explicit project identity and does not treat
unrelated files as context.

**Why this priority**: Project binding is the foundation for every other
workbench capability. Without an explicit binding, the app cannot safely decide
which folder, repository, branch, or artifacts belong to the conversation.

**Independent Test**: Starting from an ordinary chat session, bind a local folder,
confirm the session displays the project name, folder path, repository status
when available, and an obvious way to unbind or change the project.

**Acceptance Scenarios**:

1. **Given** an unbound chat session, **When** the user chooses a local project
   folder, **Then** the session becomes project-bound and clearly shows the
   selected project identity.
2. **Given** a project-bound session, **When** the user returns to the session
   later, **Then** the app recalls the project binding and presents the same
   project identity unless the folder is no longer available.
3. **Given** a project-bound session, **When** the user unbinds the project,
   **Then** the session returns to normal chat behavior and no longer presents
   project-specific context.

---

### User Story 2 - Summarize Bounded Project Context (Priority: P2)

As a project-bound ClawFace user, I want the app to summarize relevant project
context so that I can begin a development conversation without manually pasting
the same bootstrap information every time.

**Why this priority**: The workbench only feels first-class when it can orient the
user around the selected project, while remaining bounded enough to preserve
trust and avoid surprise file inspection.

**Independent Test**: Bind a project containing common bootstrap documents and
repository state, then refresh the project snapshot and verify that the app shows
a concise context summary limited to the selected folder.

**Acceptance Scenarios**:

1. **Given** a bound project with bootstrap documents, **When** the user opens
   the project context view, **Then** the app shows a concise summary of relevant
   project guidance, available docs, scripts, branch, and worktree status.
2. **Given** a bound project with no recognized bootstrap documents, **When** the
   app summarizes context, **Then** it explains that limited context is available
   without treating that as an error.
3. **Given** a project with many files, **When** the app builds the context
   summary, **Then** the summary remains bounded to high-signal project files and
   repository state rather than scanning unrelated or excessive content.

---

### User Story 3 - Discover Speckit Artifacts (Priority: P3)

As a project-bound ClawFace user, I want the app to discover existing Speckit
artifacts so that specs, plans, tasks, and checklists become visible working
objects inside the session.

**Why this priority**: Project Workbench is intended to make spec-driven design
the default for meaningful development. Existing artifacts must be visible before
the user can continue or create new work intentionally.

**Independent Test**: Bind a project that contains existing Speckit feature
artifacts and verify that the app lists them, distinguishes their artifact types,
and lets the user select one as the active work item for the session.

**Acceptance Scenarios**:

1. **Given** a bound project with existing feature artifacts, **When** the user
   opens the Speckit area, **Then** the app lists available specs, plans, tasks,
   and checklists with enough labels to identify each feature.
2. **Given** a bound project with incomplete artifacts, **When** the app presents
   Speckit state, **Then** it distinguishes missing artifacts from completed
   artifacts and suggests the next appropriate workflow step.
3. **Given** a bound project with no Speckit artifacts, **When** the user opens
   the Speckit area, **Then** the app offers to start a new spec-driven flow
   without implying that the project is invalid.

---

### User Story 4 - Guide Speckit Workflow Actions (Priority: P4)

As a project-bound ClawFace user, I want guided Speckit actions in the UI so that
I can move from idea to specification, clarification, plan, and tasks without
remembering command names.

**Why this priority**: The feature should make spec-driven design natural and
discoverable, not require users to know hidden slash commands or backend
implementation details.

**Independent Test**: From a bound project with no active spec, start a guided
workflow from the UI, create or select a spec, and verify the app shows the next
recommended action based on artifact state.

**Acceptance Scenarios**:

1. **Given** a project-bound session and a feature idea, **When** the user starts
   the guided Speckit flow, **Then** the app helps capture the idea as a spec
   before offering implementation-oriented work.
2. **Given** a spec with unresolved questions, **When** the user views the
   workflow state, **Then** the app presents clarification as the recommended
   next action.
3. **Given** a spec that is ready for planning, **When** the user views the
   workflow state, **Then** the app presents plan generation and then task
   generation as the next steps.

---

### User Story 5 - Start Assisted Implementation Run (Priority: P5)

As a project-bound ClawFace user, I want to select a spec or task and start an
assisted implementation run so that I can see progress, touched files, tool
activity, and validation status while work is underway.

**Why this priority**: Assisted coding becomes first-class only when the app can
turn spec-driven artifacts into visible, trackable work rather than a single
opaque chat response.

**Independent Test**: Select an existing task from a bound project, start an
assisted run, and verify the app tracks progress states, files touched, tool
activity, validation result, and completion status.

**Acceptance Scenarios**:

1. **Given** a selected task in a project-bound session, **When** the user starts
   an assisted implementation run, **Then** the app shows that run as a visible
   project activity associated with the selected task.
2. **Given** an assisted run that changes files, **When** the run reports
   progress, **Then** the app shows touched files and tool activity in a way the
   user can inspect before considering the task complete.
3. **Given** an assisted run that has not passed validation, **When** the user
   views task status, **Then** the app does not present the task as complete.

---

### User Story 6 - Prepare GitHub Workflow Path (Priority: P6)

As a project-bound ClawFace user, I want a clear path from Speckit tasks to
GitHub branches, issues, pull requests, checks, and review comments so that
project work can eventually move from local spec-driven design into normal
repository collaboration points.

**Why this priority**: GitHub integration is valuable but should not dominate the
first version. The spec should preserve an intentional path while requiring
explicit user action for any remote write.

**Independent Test**: Bind a repository with a recognized GitHub remote and
verify that the app can present read-only linkage opportunities and requires
explicit confirmation before any branch, issue, pull request, or comment action.

**Acceptance Scenarios**:

1. **Given** a project-bound repository with a recognized GitHub remote, **When**
   the user opens GitHub linkage, **Then** the app shows available repository
   context and eligible workflow actions without performing remote writes.
2. **Given** a user chooses to create or update a remote GitHub object, **When**
   the app is ready to proceed, **Then** it requires explicit user intent before
   performing the action.
3. **Given** a project without a GitHub remote, **When** the user opens GitHub
   linkage, **Then** the app explains that GitHub workflow actions are
   unavailable for that project.

---

### Edge Cases

- The selected folder is deleted, moved, renamed, unmounted, or becomes
  unreadable after binding.
- The selected folder is not a git repository.
- The selected folder is a git repository with no remote, detached state,
  conflicting branch information, or a dirty worktree.
- The project contains no recognized bootstrap files or no Speckit artifacts.
- Speckit artifacts exist but are incomplete, malformed, duplicated, or refer to
  stale feature directories.
- Multiple sessions bind to the same project, each with its own single active
  spec or task.
- A very large project would make full scanning expensive or invasive.
- Symlinks and nested repositories appear inside the bound project; the app
  should show them as bounded references instead of automatically following them
  during context collection.
- Ignored folders, generated output, and hidden files could expand context
  beyond what the user expects.
- OpenClaw is disconnected while the user views project state or starts a
  guided action.
- Assisted work pauses, fails, requests approval, or completes with validation
  failures.
- No validation command is discovered from the active task, spec, or project
  guidance.
- An assisted run attempts a destructive action, modifies content outside the
  bound project, or requests a remote write.
- GitHub credentials, permissions, branch protections, check results, or network
  state prevent a requested remote action.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to bind a local folder to an individual chat
  session as that session's project context.
- **FR-002**: Users MUST be able to unbind or replace a session's project
  binding.
- **FR-003**: The system MUST clearly show when a session is project-bound and
  identify the selected project by human-readable name and location.
- **FR-004**: The system MUST persist project binding locally within the current
  ClawFace installation across app restarts or session reloads when the selected
  folder remains available.
- **FR-005**: The system MUST detect when a previously bound project is no
  longer available and present a recoverable state.
- **FR-006**: The system MUST restrict project context collection to the bound
  folder and user-visible project workflow data.
- **FR-006a**: The system MUST NOT follow symlinks or nested repositories during
  default context collection; it MUST present them as bounded project references
  when they are relevant.
- **FR-007**: The system MUST summarize high-signal project context, including
  project guidance documents, documentation entry points, available scripts or
  commands, current branch, and worktree status when those signals exist.
- **FR-008**: The system MUST make non-git projects usable for project binding,
  while clearly indicating that repository-specific capabilities are unavailable.
- **FR-009**: The system MUST refresh project context on user request and reflect
  meaningful external changes such as branch or dirty-state changes.
- **FR-010**: The system MUST discover existing Speckit feature artifacts in the
  bound project and distinguish specs, plans, tasks, checklists, and related
  workflow state.
- **FR-011**: The system MUST present incomplete or missing Speckit artifacts as
  actionable workflow state rather than as generic errors.
- **FR-012**: The system MUST let the user choose one active spec or task at a
  time for the project-bound session, with an obvious way to switch active work.
- **FR-013**: The system MUST guide non-trivial development requests toward a
  spec-first workflow before implementation-oriented actions are presented.
- **FR-014**: The system MUST provide guided actions for creating a spec,
  clarifying unknowns, generating a plan, generating tasks, and starting
  implementation from a selected task.
- **FR-015**: The system MUST distinguish quick fixes from non-trivial
  spec-driven development so users understand when a lighter flow is being used.
- **FR-016**: The system MUST show assisted implementation runs as first-class
  project activities associated with a bound session and, when applicable, a
  selected spec or task.
- **FR-017**: Assisted implementation runs MUST expose progress state, visible
  tool activity, touched files, and validation status.
- **FR-017a**: Starting an assisted implementation run MUST authorize local file
  edits inside the bound project, while destructive actions, edits outside the
  bound project, and remote writes MUST require explicit user confirmation.
- **FR-018**: The system MUST NOT mark a selected task or assisted run complete
  until required validation has passed or the user explicitly records an
  exception.
- **FR-018a**: Required validation MUST be derived from the active task, active
  spec, or detected project guidance when available; the user MUST be able to
  confirm or override the selected validation before completion is recorded.
- **FR-019**: The system MUST provide understandable failure and recovery states
  for project scanning, Speckit workflow actions, assisted runs, validation, and
  GitHub linkage.
- **FR-020**: The system MUST present GitHub branch, issue, pull request, check,
  and review-comment workflows as optional follow-up capabilities rather than
  requirements for the first usable version.
- **FR-021**: The system MUST require explicit user intent before any remote
  write, including pushing branches, creating issues, opening pull requests, or
  posting comments.
- **FR-022**: The system MUST keep Project Workbench framed as a session-bound
  workflow surface and MUST NOT present itself as a full code editor, team
  workspace, generic multi-provider coding shell, or backend admin replacement.
- **FR-023**: The system MUST make the active project, active artifact, and
  active run legible enough that users can tell what context a message or action
  will use before starting work.

### Key Entities *(include if feature involves data)*

- **Project Binding**: The association between a ClawFace chat session and a
  local project folder. Key attributes include session identity, project
  location, display name, availability state, binding time, and last refresh.
  Project bindings are local to the current ClawFace installation and are not
  synced through OpenClaw session metadata.
- **Workbench Session**: A chat session operating with project-bound behavior.
  It includes the project binding, active project snapshot, active Speckit
  artifact or task, active assisted run, and workflow status. A workbench session
  tracks one active spec or task at a time.
- **Project Snapshot**: A bounded summary of the selected project at a point in
  time, including project identity, repository state, branch, dirty status,
  recognized bootstrap context, scripts or commands, and discovered artifacts.
  Symlinks and nested repositories are represented as references unless the user
  later chooses an explicit workflow that expands them.
- **Speckit Artifact**: A spec-driven workflow object discovered or created for
  a project, such as a spec, clarification checklist, plan, task list, or
  requirements checklist. Key attributes include artifact type, feature label,
  readiness state, and path within the project.
- **Assisted Run**: A visible unit of coding work started from a project-bound
  session, optionally tied to a selected spec or task. Key attributes include
  goal, state, progress notes, tool activity, touched files, validation result,
  write authorization scope, confirmation requests, and completion status.
- **Validation Result**: The outcome of required checks for an assisted run or
  task. Key attributes include command or check name, status, summary, failure
  details, source of the validation requirement, timestamp, and whether the user
  confirmed, overrode, or explicitly excepted the result.
- **GitHub Linkage**: Optional repository linkage that connects local project
  work to GitHub objects such as branches, issues, pull requests, checks, and
  review comments. Key attributes include repository identity, read-only status,
  eligible actions, remote-write confirmations, and linked artifacts.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can bind an accessible local project folder to an existing
  session and see clear project identity in under 60 seconds.
- **SC-002**: For a repository with common bootstrap files and repository state,
  the app presents a bounded project summary that identifies project guidance,
  branch, dirty state, and available workflow entry points without requiring
  manual file pasting.
- **SC-003**: For a project with existing Speckit artifacts, the app correctly
  identifies and categorizes available specs, plans, tasks, and checklists in at
  least 90% of representative local projects used during validation.
- **SC-004**: A user can move from a project-bound session to the next
  recommended Speckit workflow action without typing or remembering a command
  name.
- **SC-005**: During an assisted implementation run, the user can identify the
  selected task, current run state, touched files, tool activity, and validation
  source and outcome from the project workbench surface.
- **SC-006**: No remote GitHub write occurs without a user-visible confirmation
  or command that clearly names the remote action.
- **SC-007**: In manual usability review, users can correctly describe which
  project and artifact the current session is using before starting an assisted
  action.
- **SC-008**: The first usable version delivers value with project binding,
  context summary, artifact discovery, and guided Speckit entry points even when
  full autonomous implementation and GitHub automation are not enabled.

## Assumptions

- ClawFace remains a single-user, desktop-first OpenClaw frontend.
- Project Workbench attaches to ClawFace sessions rather than replacing the
  existing session model.
- Each project-bound session tracks one active spec or task at a time; separate
  sessions may bind to the same project with different active work.
- Project bindings are local app state for the current ClawFace installation;
  other ClawFace installs do not see the binding unless the user binds the same
  project there.
- A local folder binding is an explicit user action and is not inferred from
  arbitrary recent files or chat text.
- Project context collection is read-oriented by default and bounded to the
  selected folder.
- Speckit is the preferred workflow for non-trivial development requests, while
  small quick fixes may use a lighter path if clearly labeled.
- The first implementation slice may stop at project binding, context summary,
  Speckit artifact discovery, and guided workflow entry points.
- Assisted implementation runs and GitHub write workflows may be delivered in
  later slices as long as the first slice preserves the domain model and user
  path for them.
- Starting an assisted implementation run is treated as consent for local edits
  inside the bound project, but not for destructive operations, out-of-project
  edits, or remote writes.
- Validation commands vary by project and should be discovered from the active
  task, active spec, or project guidance instead of being globally hardcoded.
- GitHub integration is optional and only available for projects with a
  recognized GitHub repository and appropriate user authorization.
- Remote writes require explicit user intent even when the app can infer the
  likely desired action.
