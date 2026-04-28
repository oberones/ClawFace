# Tasks: Project Workbench

**Input**: Design documents from `/specs/007-project-workbench/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Focused helper tests are included because the implementation plan
requires coverage for project binding, snapshot normalization, Speckit artifact
discovery, and git status parsing.

**Organization**: Tasks are grouped by user story to enable independent
implementation and validation of each increment.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, etc.)
- Include exact file paths in descriptions

## Path Conventions

- Renderer source: `src/`
- Electron source: `electron/`
- Focused tests: `tests/`
- Feature docs: `specs/007-project-workbench/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish the Project Workbench source layout and shared type surface.

- [ ] T001 Create Project Workbench component directory at `src/components/project-workbench/`
- [ ] T002 [P] Create empty Electron IPC module scaffold in `electron/ipc/project-workbench.cjs`
- [ ] T003 [P] Create shared Project Workbench type module in `src/lib/project-workbench-types.ts`
- [ ] T004 [P] Create controller hook scaffold in `src/hooks/useProjectWorkbenchController.ts`
- [ ] T005 [P] Create initial test files `tests/project-workbench-bindings.test.mjs`, `tests/project-workbench-git.test.mjs`, `tests/project-workbench-speckit.test.mjs`, and `tests/project-workbench-snapshot.test.mjs`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Define shared contracts that all user stories depend on.

**Critical**: No user story work can begin until this phase is complete.

- [ ] T006 Define ProjectBinding, WorkbenchSession, ProjectSnapshot, GitState, SpeckitArtifact, SpeckitTaskRef, GuidedWorkbenchAction, AssistedRun, ValidationResult, and GitHubLinkage types in `src/lib/project-workbench-types.ts`
- [ ] T007 Define SelectProjectFolderResult, InspectProjectFolderRequest, and InspectProjectFolderResult renderer contract types in `src/lib/project-workbench-types.ts`
- [ ] T008 Extend desktop bridge typing with `selectProjectFolder` and `inspectProjectFolder` in `src/desktop-info.d.ts`
- [ ] T009 Add Project Workbench storage key constant and storage schema version in `src/lib/project-workbench-bindings.ts`
- [ ] T010 Add shared Project Workbench status and empty-state CSS placeholders in `src/styles.css`

**Checkpoint**: Shared domain types and file layout are ready for user-story work.

---

## Phase 3: User Story 1 - Bind Project To Session (Priority: P1)

**Goal**: Let a user bind, recall, replace, and unbind a local project folder for one chat session.

**Independent Test**: From an ordinary chat session, bind a local folder, verify clear project identity, reload the app/session, and unbind the project without affecting chat history.

### Tests for User Story 1

- [ ] T011 [P] [US1] Add normalization tests for valid, malformed, missing, and multi-session binding records in `tests/project-workbench-bindings.test.mjs`
- [ ] T012 [P] [US1] Add active work item persistence tests for single-active-item session bindings in `tests/project-workbench-bindings.test.mjs`

### Implementation for User Story 1

- [ ] T013 [US1] Implement load/save/upsert/remove binding helpers in `src/lib/project-workbench-bindings.ts`
- [ ] T014 [US1] Implement `selectProjectFolder` handler in `electron/ipc/project-workbench.cjs`
- [ ] T015 [US1] Register Project Workbench IPC handlers from `electron/ipc/project-workbench.cjs` through `electron/ipc/register-desktop-ipc.cjs`
- [ ] T016 [US1] Wire Project Workbench IPC registration into `electron/main.cjs`
- [ ] T017 [US1] Expose `selectProjectFolder` through `electron/preload.cjs`
- [ ] T018 [US1] Implement bind/unbind/replace project binding state in `src/hooks/useProjectWorkbenchController.ts`
- [ ] T019 [US1] Create `ProjectWorkbenchBar` for bound/unbound project identity in `src/components/project-workbench/ProjectWorkbenchBar.tsx`
- [ ] T020 [US1] Mount the Project Workbench controller and bar for the selected session in `src/app.tsx`
- [ ] T021 [US1] Style bound, unbound, missing, and action states for the workbench bar in `src/styles.css`

**Checkpoint**: User Story 1 works independently and persists local project binding per session.

---

## Phase 4: User Story 2 - Summarize Bounded Project Context (Priority: P2)

**Goal**: Show bounded project context, git state, and recoverable inspection errors for the bound project.

**Independent Test**: Bind a project with bootstrap docs and git state, refresh the snapshot, and verify the summary is bounded to high-signal project files.

### Tests for User Story 2

- [ ] T022 [P] [US2] Add git status normalization tests for branch, detached head, dirty, non-git, no-remote, and GitHub remote cases in `tests/project-workbench-git.test.mjs`
- [ ] T023 [P] [US2] Add bounded snapshot normalization tests for bootstrap files, truncation flags, missing folders, symlink references, nested repository references, skipped heavy/generated directories, hidden files, and ignored content in `tests/project-workbench-snapshot.test.mjs`

### Implementation for User Story 2

- [ ] T024 [US2] Implement git state normalization helpers in `src/lib/project-workbench-git.ts`
- [ ] T025 [US2] Implement project snapshot normalization helpers in `src/lib/project-workbench-snapshot.ts`
- [ ] T026 [US2] Implement bounded read-only folder inspection in `electron/ipc/project-workbench.cjs`
- [ ] T027 [US2] Add read-only git inspection to `electron/ipc/project-workbench.cjs`
- [ ] T028 [US2] Expose `inspectProjectFolder` through `electron/preload.cjs`
- [ ] T029 [US2] Add refresh, loading, availability, and inspection error handling to `src/hooks/useProjectWorkbenchController.ts`
- [ ] T030 [US2] Create `ProjectContextSummary` in `src/components/project-workbench/ProjectContextSummary.tsx`
- [ ] T031 [US2] Create `ProjectWorkbenchPanel` shell for context and future artifact sections in `src/components/project-workbench/ProjectWorkbenchPanel.tsx`
- [ ] T032 [US2] Mount the Project Workbench panel beside the chat shell from `src/app.tsx`
- [ ] T033 [US2] Style the Project Workbench panel, context summary, warning states, and refresh affordances in `src/styles.css`

**Checkpoint**: User Story 2 works independently for git, non-git, missing, and bounded-context projects.

---

## Phase 5: User Story 3 - Discover Speckit Artifacts (Priority: P3)

**Goal**: Discover existing Speckit artifacts, show readiness, and allow one active artifact/task per session.

**Independent Test**: Bind a Speckit project, verify specs/plans/tasks/checklists are categorized, select one active work item, and switch active work without changing another session.

### Tests for User Story 3

- [ ] T034 [P] [US3] Add Speckit artifact discovery tests for `.specify/feature.json`, `specs/*`, missing artifacts, malformed artifacts, and artifact limits in `tests/project-workbench-speckit.test.mjs`
- [ ] T035 [P] [US3] Add Speckit task reference parsing tests for todo, in-progress, done, blocked, and malformed task rows in `tests/project-workbench-speckit.test.mjs`

### Implementation for User Story 3

- [ ] T036 [US3] Implement Speckit artifact and task normalization helpers in `src/lib/project-workbench-speckit.ts`
- [ ] T037 [US3] Add bounded Speckit file discovery to `electron/ipc/project-workbench.cjs`
- [ ] T038 [US3] Connect Speckit discovery output to project snapshot normalization in `src/lib/project-workbench-snapshot.ts`
- [ ] T039 [US3] Add active work item selection and persistence to `src/hooks/useProjectWorkbenchController.ts`
- [ ] T040 [US3] Create `SpeckitArtifactList` in `src/components/project-workbench/SpeckitArtifactList.tsx`
- [ ] T041 [US3] Render Speckit artifact list and no-Speckit states inside `src/components/project-workbench/ProjectWorkbenchPanel.tsx`
- [ ] T042 [US3] Style artifact readiness, missing-artifact, active-work, and no-Speckit states in `src/styles.css`

**Checkpoint**: User Story 3 works independently for projects with complete, partial, and missing Speckit artifacts.

---

## Phase 6: User Story 4 - Guide Speckit Workflow Actions (Priority: P4)

**Goal**: Provide guided Specify, Clarify, Plan, Tasks, and future Implement entry points without requiring command memorization.

**Independent Test**: From a bound project, start a guided Speckit action and verify the prepared prompt or workflow intent names the bound project and active artifact.

### Tests for User Story 4

- [ ] T043 [P] [US4] Add guided action recommendation tests for no spec, draft spec, ready spec, existing tasks, quick-fix versus non-trivial request states, disconnected OpenClaw state, and disabled implement states in `tests/project-workbench-actions.test.mjs`
- [ ] T044 [P] [US4] Add guided action prompt generation tests for project path, active artifact, active task, and missing active work in `tests/project-workbench-actions.test.mjs`

### Implementation for User Story 4

- [ ] T045 [US4] Implement guided action recommendation and prompt helpers, including quick-fix versus spec-first classification and disconnected-state behavior, in `src/lib/project-workbench-actions.ts`
- [ ] T046 [US4] Add `startGuidedAction` and composer prompt preparation to `src/hooks/useProjectWorkbenchController.ts`
- [ ] T047 [US4] Create `SpeckitWorkflowActions` in `src/components/project-workbench/SpeckitWorkflowActions.tsx`
- [ ] T048 [US4] Render guided Speckit workflow actions inside `src/components/project-workbench/ProjectWorkbenchPanel.tsx`
- [ ] T049 [US4] Wire guided action prompt preparation into draft state from `src/app.tsx`
- [ ] T050 [US4] Style recommended, disabled, and future guided actions in `src/styles.css`

**Checkpoint**: User Story 4 works independently as a guided Speckit workflow entry surface without local command execution.

---

## Phase 7: User Story 5 - Start Assisted Implementation Run (Priority: P5)

**Goal**: Represent assisted implementation work as visible session-bound activity while preserving write-scope and validation rules.

**Independent Test**: Select a task, start an assisted run intent, and verify run state, touched-file placeholders, validation source, and completion gating are visible without performing autonomous edits.

### Tests for User Story 5

- [ ] T051 [P] [US5] Add assisted run state transition tests for queued, running, waiting-approval, validating, succeeded, failed, cancelled, and excepted validation in `tests/project-workbench-runs.test.mjs`
- [ ] T052 [P] [US5] Add validation source selection tests for task, spec, project guidance, user override, and no discovered validation in `tests/project-workbench-runs.test.mjs`

### Implementation for User Story 5

- [ ] T053 [US5] Implement assisted run and validation state helpers in `src/lib/project-workbench-runs.ts`
- [ ] T054 [US5] Add assisted run state and validation source selection to `src/hooks/useProjectWorkbenchController.ts`
- [ ] T055 [US5] Create `AssistedRunActivity` in `src/components/project-workbench/AssistedRunActivity.tsx`
- [ ] T056 [US5] Render assisted run activity and validation status inside `src/components/project-workbench/ProjectWorkbenchPanel.tsx`
- [ ] T057 [US5] Add write-scope and confirmation copy for destructive, out-of-project, and remote actions in `src/components/project-workbench/AssistedRunActivity.tsx`
- [ ] T058 [US5] Style assisted run, validation, touched-file, and confirmation states in `src/styles.css`

**Checkpoint**: User Story 5 works independently as a visible assisted-run shell without autonomous local editing.

---

## Phase 8: User Story 6 - Prepare GitHub Workflow Path (Priority: P6)

**Goal**: Show read-only GitHub linkage and future remote workflow actions while requiring explicit intent for remote writes.

**Independent Test**: Bind a GitHub-backed repository, verify read-only linkage appears, and verify branch/issue/PR/comment actions are disabled or confirmation-gated.

### Tests for User Story 6

- [ ] T059 [P] [US6] Add GitHub remote normalization tests for HTTPS, SSH, no remote, non-GitHub remote, and malformed remote URLs in `tests/project-workbench-github.test.mjs`
- [ ] T060 [P] [US6] Add remote-write action gating tests for branch, issue, pull request, check, and comment actions in `tests/project-workbench-github.test.mjs`

### Implementation for User Story 6

- [ ] T061 [US6] Implement GitHub linkage normalization helpers in `src/lib/project-workbench-github.ts`
- [ ] T062 [US6] Connect GitHub repository derivation to git summary output in `src/lib/project-workbench-git.ts`
- [ ] T063 [US6] Add GitHub linkage state to `src/hooks/useProjectWorkbenchController.ts`
- [ ] T064 [US6] Create `GitHubLinkagePanel` in `src/components/project-workbench/GitHubLinkagePanel.tsx`
- [ ] T065 [US6] Render read-only GitHub linkage and disabled future remote actions in `src/components/project-workbench/ProjectWorkbenchPanel.tsx`
- [ ] T066 [US6] Style GitHub linkage, unavailable, and confirmation-required states in `src/styles.css`

**Checkpoint**: User Story 6 works independently as a read-only GitHub workflow path with remote writes deferred.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Validate, document, and harden the Project Workbench slice.

- [ ] T067 [P] Update Project Workbench manual validation notes in `specs/007-project-workbench/quickstart.md` with representative Speckit fixture cases, large-project/performance checks, and disconnected OpenClaw checks
- [ ] T068 [P] Document the SC-003 representative validation corpus and expected artifact categorization cases in `specs/007-project-workbench/quickstart.md`
- [ ] T069 [P] Add or update architecture notes for the Project Workbench boundary in `docs/ARCHITECTURE.md`
- [ ] T070 Run `node -c electron/ipc/project-workbench.cjs` after Electron IPC edits
- [ ] T071 Run `node -c electron/ipc/register-desktop-ipc.cjs` after Electron IPC registration edits
- [ ] T072 Run `node -c electron/preload.cjs` after preload edits
- [ ] T073 Run `make test-unit` via `Makefile` for focused helper regression coverage
- [ ] T074 Run `make typecheck` via `Makefile`
- [ ] T075 Run `make build` via `Makefile`
- [ ] T076 Perform manual desktop validation from `specs/007-project-workbench/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies.
- **Foundational (Phase 2)**: Depends on Setup and blocks all user-story implementation.
- **US1 Bind Project To Session (Phase 3)**: Depends on Foundational.
- **US2 Summarize Bounded Project Context (Phase 4)**: Depends on US1 binding and desktop bridge.
- **US3 Discover Speckit Artifacts (Phase 5)**: Depends on US1 binding and US2 snapshot refresh.
- **US4 Guide Speckit Workflow Actions (Phase 6)**: Depends on US3 artifact state.
- **US5 Start Assisted Implementation Run (Phase 7)**: Depends on US3 active work item and US4 guided action intent.
- **US6 Prepare GitHub Workflow Path (Phase 8)**: Depends on US2 git summary and can run after US4 if UI placement is stable.
- **Polish (Phase 9)**: Depends on all implemented user stories.

### User Story Dependencies

- **US1 (P1)**: MVP foundation for all project-bound behavior.
- **US2 (P2)**: Adds bounded context and git state; needed before artifact and GitHub flows feel complete.
- **US3 (P3)**: Adds Speckit artifacts and active work selection; needed for guided workflows and assisted runs.
- **US4 (P4)**: Adds user-facing Speckit workflow entry points.
- **US5 (P5)**: Adds assisted run visibility and validation source modeling; may be deferred after the first usable slice.
- **US6 (P6)**: Adds read-only GitHub workflow path; may be deferred after local Workbench value is stable.

### Within Each User Story

- Write focused tests before implementing the helper behavior they cover.
- Implement pure helpers before controller wiring.
- Implement Electron IPC before controller refresh behavior that depends on it.
- Implement controller view model before UI components consume it.
- Finish each story with a manual independent test before moving to the next priority.

### Parallel Opportunities

- Setup scaffolds T002-T005 can run in parallel after T001.
- Foundational type and style tasks T006-T010 can run in parallel if files remain separate.
- Tests for each story can run in parallel with other tests for that same story.
- UI components within later stories can be developed in parallel with pure helper tests once the shared view model contract is stable.
- US6 GitHub normalization can proceed in parallel with US5 assisted-run state after US2 git summary exists.

---

## Parallel Example: User Story 2

```text
Task: "T022 [P] [US2] Add git status normalization tests in tests/project-workbench-git.test.mjs"
Task: "T023 [P] [US2] Add bounded snapshot normalization tests in tests/project-workbench-snapshot.test.mjs"
```

After those tests are in place, `src/lib/project-workbench-git.ts` and
`src/lib/project-workbench-snapshot.ts` can be implemented by separate workers
if they keep write sets disjoint.

## Parallel Example: User Story 3

```text
Task: "T034 [P] [US3] Add Speckit artifact discovery tests in tests/project-workbench-speckit.test.mjs"
Task: "T040 [US3] Create SpeckitArtifactList in src/components/project-workbench/SpeckitArtifactList.tsx"
```

The component can initially consume mocked typed data while the helper tests and
normalizers are implemented.

## Parallel Example: User Story 6

```text
Task: "T059 [P] [US6] Add GitHub remote normalization tests in tests/project-workbench-github.test.mjs"
Task: "T064 [US6] Create GitHubLinkagePanel in src/components/project-workbench/GitHubLinkagePanel.tsx"
```

The UI can render the planned read-only linkage states while helper parsing is
finished.

---

## Implementation Strategy

### MVP First (US1 Only)

1. Complete Phase 1 and Phase 2.
2. Complete Phase 3.
3. Validate binding, persistence, unbinding, and missing desktop bridge behavior.
4. Stop and demo a session that can become project-bound.

### First Usable Workbench Slice

1. Complete Setup and Foundational tasks.
2. Complete US1 for local binding.
3. Complete US2 for bounded project context and git state.
4. Complete US3 for Speckit artifact discovery and active work selection.
5. Complete US4 for guided Speckit action entry points.
6. Stop and validate the first slice before enabling assisted-run or GitHub flows.

### Later Vertical Slices

1. Complete US5 when assisted-run state and validation source UX are ready.
2. Complete US6 when read-only GitHub linkage is useful and remote write gating can be designed cleanly.
3. Keep autonomous edits, validation command execution, and GitHub writes behind later explicit specs or follow-up tasks.

---

## Format Validation

- All tasks use markdown checkbox format.
- All tasks have sequential IDs from T001 to T076.
- User-story tasks include `[US1]` through `[US6]` labels.
- Parallelizable tasks use `[P]` only when they touch separate files or can be safely split.
- Each task names an exact file path.
- Commits after each task or logical group must use Conventional Commit format.
