# ClawFace Architecture Inventory and Refactor Plan

This document is a first-pass architecture inventory for ClawFace as it exists today, plus a recommended modernization path for turning it into a strong OpenClaw-native desktop client.

It is not a perfect reverse-engineering of every file. It is a practical map of the current shape, key risks, and the most valuable next moves.

---

# Executive summary

ClawFace is worth continuing, but not as a "just keep shipping features" codebase.

It already contains meaningful product and integration value:
- Electron desktop shell
- React/Vite renderer
- OpenClaw gateway protocol awareness
- a richer-than-basic chat UI
- support for tools, sessions, files, and desktop-specific behavior

However, the current structure is too centralized in a few large UI and runtime surfaces.

## Recommendation

Adopt ClawFace as a **salvageable foundation** and proceed with a **staged architectural reset** before major feature expansion.

That means:
- keep the working shell and protocol knowledge
- refactor boundaries aggressively
- make OpenClaw-native concepts first-class
- stop adding large features directly into central UI files

---

# 1. Current top-level structure

## Renderer / app layer

Primary renderer code lives under:

```text
src/
```

Observed key areas:
- `src/app.tsx` — likely main renderer composition root
- `src/components/ChatView.tsx` — central chat/thread UI surface
- `src/components/SessionSidebar.tsx` — session browsing/search/deletion UI
- `src/components/SettingsModal.tsx` — massive settings/configuration UI
- `src/lib/gateway.ts` — gateway client / transport logic
- `src/lib/types.ts` — app/gateway-related types
- various utility libraries and hooks

## Desktop layer

Electron code lives under:

```text
electron/
```

Observed key files:
- `electron/main.cjs` — app boot, BrowserWindow, IPC, local image protocol, ClawFS protocol, gateway URL coordination
- `electron/preload.cjs` — desktop bridge exposed to renderer

## Build/runtime stack

The repo appears to use:
- React
- TypeScript
- Vite
- Electron

This is a reasonable baseline for a standalone OpenClaw desktop app.

---

# 2. Current responsibility map

## 2.1 Renderer app root

### `src/app.tsx`
Current role likely includes:
- application composition root
- session selection / overall app shell
- top-level connection wiring
- passing many stateful props into child components

## Architectural note
This is a normal place for composition, but it should not become a second giant gravity well.

It should evolve toward:
- shell composition
- provider/store mounting
- route/pane orchestration
- high-level app state boundaries

Recent shell guidance:
- session-adjacent OpenClaw surfaces such as Dreams should mount here as auxiliary panes
- `src/app.tsx` should own only pane visibility/context handoff, not domain parsing or fetch orchestration
- gateway-facing normalization and surface-specific loading state should live in dedicated helper/controller seams
- Dreams is currently a diary-first timeline and reader backed by `doctor.memory.dreamDiary`, with `doctor.memory.status` used only for disabled or availability context
- diary parsing and grouping should stay in renderer-side helper seams such as `src/lib/dream-diary.ts` and `src/lib/dream-diary-timeline.ts`, with `src/hooks/useDreamDiaryTimelineController.ts` owning fetch, refresh, and selected-entry state
- future Imported Insights or Memory Palace support should attach to specific diary entries rather than restoring a candidate-first dashboard as the primary Dreams surface

---

## 2.2 Chat surface

### `src/components/ChatView.tsx`
Current role appears to include:
- thread rendering
- composer behavior
- attachment/image handling
- streaming UI
- tool activity rendering
- scroll handling
- slash commands
- session transition behavior
- lightbox/image expansion
- desktop/web branching logic
- model/thinking controls

## Architectural note
This is the single largest structural concern in the repo.

ChatView is doing too much.
It currently behaves like:
- thread view
- controller
- animation state machine
- platform/media adapter
- command interface
- presentation layer

This should be decomposed first.

---

## 2.3 Session surface

### `src/components/SessionSidebar.tsx`
Current role includes:
- session list rendering
- local search
- async gateway search
- session preview matching/highlighting
- deletion UI
- collapse/hover behavior
- card animation/tilt behavior
- lazy pagination/onReachEnd behavior

## Architectural note
This component is more structured than ChatView, but still mixes:
- search behavior
- async orchestration
- rendering
- animation affordances

It is a candidate for moderate cleanup rather than emergency surgery.

Good future split:
- `SessionSearchBox`
- `SessionList`
- `SessionListItem`
- `useSessionSearch`
- `useSidebarHoverCollapse`

---

## 2.4 Settings surface

### `src/components/SettingsModal.tsx`
Current role includes:
- gateway configuration
- file server URL configuration
- UI settings themes/schemes
- keyboard shortcuts
- model shortcut schemes
- agent session shortcut schemes
- notification sound settings
- typography/layout settings
- color system settings
- markdown readability settings

## Architectural note
This component is huge, but in a somewhat more forgivable way: it is mostly a settings editor.

Still, it should be split into sections/components, because right now it is effectively multiple applications inside one modal.

Suggested split:
- `GatewaySettingsSection`
- `UiSchemesSection`
- `ShortcutSettingsSection`
- `ModelShortcutSection`
- `AgentShortcutSection`
- `TypographySettingsSection`
- `ColorSettingsSection`
- `MarkdownSettingsSection`
- `ReplyDoneSoundSection`

This is less urgent than ChatView, but still high value.

---

## 2.5 Gateway client layer

### `src/lib/gateway.ts`
This appears to be one of the most valuable modules in the repo.

Likely responsibilities:
- gateway connection lifecycle
- handshake/auth/hello
- reconnect handling
- event transport
- request/response framing
- session communication helpers

## Architectural note
This should become the nucleus of a clearer **domain transport layer**.

But it should not remain the raw thing every renderer component reasons about directly.

The next evolution should be:
- raw gateway client stays here
- normalized domain event adapter sits above it
- UI/store consume normalized events, not raw protocol payloads

---

## 2.6 Desktop bridge

### `electron/preload.cjs`
Current role:
- exposes `desktopInfo` into renderer
- desktop-only image/file operations
- gateway URL coordination
- file server URL coordination
- beep / native-ish helpers

## Architectural note
This is a good place for the boundary to exist.

But the renderer should consume a more explicit abstraction than scattered direct bridge usage.

Recommended future shape:
- keep preload minimal
- define typed renderer-side adapter(s) for desktop capabilities
- avoid leaking Electron concerns throughout UI files

### Project Workbench desktop boundary

Project Workbench adds a dedicated desktop IPC slice rather than expanding
`electron/main.cjs` inline:

- `electron/ipc/project-workbench.cjs` owns native folder selection and bounded,
  read-only project inspection.
- `electron/ipc/register-desktop-ipc.cjs` registers narrow workbench channels.
- `electron/preload.cjs` exposes `selectProjectFolder` and
  `inspectProjectFolder` on the existing `window.desktopInfo` bridge.
- Renderer code normalizes raw project, git, GitHub, and Speckit data in
  `src/lib/project-workbench-*.ts` before UI rendering.

This keeps local filesystem access on the Electron side while allowing the
renderer to treat project state as typed domain data.

### Project Workbench renderer boundary

Project Workbench is intentionally mounted as a session-adjacent workbench
surface, not inside `ChatView.tsx`.

- `src/hooks/useProjectWorkbenchController.ts` owns binding persistence, refresh
  state, active Speckit work selection, guided action intent, and visible
  assisted-run state.
- `src/components/project-workbench/` owns the bar, panel, context summary,
  artifact list, guided actions, assisted-run activity, and GitHub linkage
  presentation.
- `src/app.tsx` composes the controller and surfaces beside the existing chat
  shell. It should not parse project files, git state, or Speckit artifacts.

Future autonomous editing or remote GitHub writes should extend this boundary
with explicit confirmation and validation state rather than moving workbench
logic into the chat thread component.

---

## 2.7 Electron main process

### `electron/main.cjs`
Current role includes:
- window lifecycle
- protocol registration
- local image handling
- remote/local image fallback logic
- ClawFS virtual filesystem protocol
- IPC handlers
- gateway URL / fs server URL coordination
- blank-screen recovery/reload behavior

## Architectural note
This file contains a lot of real utility, but it is also carrying too many concerns in one place.

It currently behaves like:
- app bootstrapper
- image proxy/cache layer
- filesystem API server
- runtime config coordinator
- resilience manager

That is workable for now, but it should be decomposed over time.

Suggested future split:
- `electron/main.cjs` → startup/bootstrap only
- `electron/ipc/images.cjs`
- `electron/ipc/fs.cjs`
- `electron/ipc/runtime-config.cjs`
- `electron/window/create-window.cjs`
- `electron/protocols/local-image.cjs`
- `electron/protocols/claw-fs.cjs`

This would make the desktop layer much easier to reason about.

---

# 3. Current architecture problems

## 3.1 Over-centralization
The codebase has several large "gravity well" files:
- `ChatView.tsx`
- `SettingsModal.tsx`
- `electron/main.cjs`

These are where complexity goes to hide.

## 3.2 Mixed concerns
Several layers currently bleed into each other:
- protocol concerns leaking into UI
- platform/media concerns leaking into rendering
- animation/UI concerns mixed with core behavior
- desktop runtime behavior mixed with app behavior

## 3.3 Weak domain modeling
OpenClaw-native concepts are not yet strongly modeled as first-class application entities.

The app still appears too close to being:
- a sophisticated chat renderer

instead of:
- an OpenClaw operator/client shell

## 3.4 Manual state sprawl
The renderer appears to rely heavily on:
- `useState`
- refs
- timers
- effect choreography
- local imperative UI state

This is survivable for prototypes, but risky as a long-term product base.

---

# 4. Recommended target architecture

The app should evolve toward four explicit layers.

## 4.1 Transport / Gateway layer
### Owns
- websocket/gateway transport
- reconnect/auth
- raw event subscription
- request/response helpers

### Should expose
- typed client methods
- raw event stream or normalized event handoff

### Should not own
- React state
- UI behavior
- animation state

---

## 4.2 Domain / application layer
### Owns
- sessions
- messages
- tool activity
- approvals
- task state
- selected session
- connection state
- model/thinking preferences
- session search/filter state

### Recommended form
A dedicated app store or coordinated set of stores.

This could be:
- Zustand
- Redux Toolkit
- Jotai
- another disciplined state system

The exact library matters less than having clear ownership.

---

## 4.3 Platform layer
### Owns
- Electron bridge usage
- local file reads
- image resolution/fallbacks
- desktop-only helpers
- filesystem protocol access

### Goal
UI should talk to platform services/hooks, not directly juggle file-scheme weirdness.

---

## 4.4 Presentation layer
### Owns
- rendering
- local interaction state
- layout/panes
- menus and controls
- message display
- tool inspectors
- settings UI

### Goal
Smaller components with less knowledge of transport/platform details.

---

# 5. Product architecture direction

ClawFace should become:

> an OpenClaw-native operator/client interface

not merely:

> a chat app with extra controls

## First-class product surfaces should likely become
- chat thread
- session list
- tool inspector / tool timeline
- approvals
- tasks/background activity
- node/device surfaces
- model/runtime controls
- file/artifact/media surfaces

This is important because OpenClaw is not just an LLM conversation backend.

---

# 6. Refactor priority list

## Priority 1 — Decompose `ChatView.tsx`
### Goal
Reduce the single largest concentration of renderer complexity.

### Suggested extraction targets
- `ChatThread`
- `MessageList`
- `MessageRow`
- `Composer`
- `AttachmentTray`
- `ToolTimeline`
- `LightboxViewer`
- `SessionHeader`
- `ModelControls`
- `ThinkingControls`

### Suggested hooks
- `useAutoScroll`
- `useSessionTransitions`
- `useSlashCommands`
- `useAttachmentHandling`
- `useDesktopImageResolution`

---

## Priority 2 — Extract desktop/media handling from the renderer
### Goal
Stop file/image/runtime complexity from polluting chat rendering.

### Suggested renderer-side modules
- `src/platform/desktop.ts`
- `src/platform/images.ts`
- `src/platform/files.ts`

### Suggested responsibility
- one entrypoint for desktop capabilities
- one media resolver abstraction
- one file operation abstraction

### Current Phase 2 browser/media note
The renderer now also has a shared browser-shell presentation seam in:

- `src/components/browser-shell/`

Use that as the current boundary for browse/preview-oriented shell chrome before duplicating FileManager-style layouts in more surfaces.

The first dedicated Media Browser surface now lives in:

- `src/components/media-browser/`

That surface should continue to reuse the existing media/runtime seams (`message-image-source`, remote image resolution, and lightbox behavior) instead of growing a parallel media transport stack.

---

## Priority 3 — Normalize gateway events
### Goal
Introduce a stable application-facing event model.

### Example target event types
- `connectionChanged`
- `sessionListUpdated`
- `sessionSelected`
- `messageStarted`
- `messageDelta`
- `messageCompleted`
- `toolStarted`
- `toolUpdated`
- `toolCompleted`
- `approvalRequested`
- `taskUpdated`

The UI should consume these, not raw gateway payloads.

---

## Priority 4 — Introduce clear app state ownership
### Goal
Reduce uncontrolled state sprawl.

### Suggested state domains
- `connectionStore`
- `sessionStore`
- `threadStore`
- `toolStore`
- `uiStore`
- `settingsStore`

Even if implemented as one store at first, the domains should be explicit.

### Current Phase 1 ownership note
The first concrete ownership map now lives in:

- `docs/APP-STATE-DOMAINS.md`

Use that note as the current answer to “where does this state live?” before proposing further store/controller extractions.

The first concrete Track C controller seam now also exists:

- `src/hooks/useThreadToolController.ts`

Use that as the current boundary for active thread/tool runtime state before reopening `src/app.tsx` for more low-level sync logic.

The next concrete Track C seam now also exists:

- `src/lib/thread-tool-event-routing.ts`

Use that as the current boundary for deciding whether chat/agent events should target the active thread or a cached background session before duplicating more event-routing logic in `src/app.tsx`.

The next Track C seam now also exists:

- `src/hooks/useThreadToolEventController.ts`

Use that as the current boundary for cached-vs-active thread/tool branch orchestration before adding more chat/tool finalization or lifecycle behavior directly to `src/app.tsx`.

The first Track D seam now also exists:

- `src/lib/thread-tool-domain-events.ts`

Use that as the current boundary for raw thread/tool chat/agent payload shaping before adding more gateway-specific parsing logic directly to `src/app.tsx`.

The next Track D seam now also exists:

- `src/lib/shell-gateway-events.ts`

Use that as the current boundary for approval and device-pairing gateway event shaping before adding more shell-facing event parsing directly to `src/app.tsx` or the device pairing controller.

The next Track D shell-state seam now also exists:

- `src/lib/shell-gateway-state.ts`

Use that as the current boundary for gateway hello/close/status payload shaping before adding more shell-facing connection or status parsing directly to `src/app.tsx`.

The next Track D response seam now also exists:

- `src/lib/shell-gateway-responses.ts`

Use that as the current boundary for shell-facing catalog/session response normalization before adding more optimistic gateway result casting directly to `src/app.tsx`.

The next Track D config seam now also exists:

- `src/lib/shell-gateway-config.ts`

Use that as the current boundary for shell-facing `config.get` normalization before adding more ad hoc config-root scans directly to `src/app.tsx`.

The next Track D history seam now also exists:

- `src/lib/shell-gateway-history.ts`

Use that as the current boundary for shell-facing `chat.history` payload shaping before adding more raw history-row parsing directly to `src/app.tsx`.

The next Track D mutation seam now also exists:

- `src/lib/shell-gateway-mutations.ts`

Use that as the current boundary for shell-facing acknowledgement parsing before adding more inline `chat.send` / `sessions.reset` result casts directly to `src/app.tsx`.

---

## Priority 5 — Decompose settings UI
### Goal
Make settings maintainable and easier to extend.

### Suggested structure
```text
src/components/settings/
  SettingsModal.tsx
  GatewaySettingsSection.tsx
  UiSchemesSection.tsx
  ShortcutSettingsSection.tsx
  TypographySection.tsx
  ColorSystemSection.tsx
  MarkdownSection.tsx
  SoundSection.tsx
```

This is not the first refactor to do, but it is a high-value cleanup.

---

## Priority 6 — Decompose Electron main process concerns
### Goal
Reduce main-process risk and make the desktop shell easier to extend.

The first Track E seam now also exists:

- `electron/window/create-window.cjs`

Use that as the current boundary for BrowserWindow construction and window-specific resilience behavior before adding more window lifecycle logic back into `electron/main.cjs`.

The next Track E seam now also exists:

- `electron/ipc/register-desktop-ipc.cjs`

Use that as the current boundary for desktop IPC registration before adding more `.handle(...)` bindings back into `electron/main.cjs`.

The next Track E protocol seam now also exists:

- `electron/protocols/register-desktop-protocols.cjs`

Use that as the current boundary for privileged desktop scheme registration and `protocol.handle(...)` binding before adding more protocol bootstrap directly back into `electron/main.cjs`.

The next Track E protocol-helper seam now also exists:

- `electron/protocols/claw-fs.cjs`

Use that as the current boundary for the `claw-fs` route/config/proxy subsystem before adding more file-protocol implementation directly back into `electron/main.cjs`.

The next Track E local-image seam now also exists:

- `electron/protocols/local-image.cjs`

Use that as the current boundary for desktop local-image path resolution, remote image probing, and local-image transport helpers before adding more image-protocol implementation directly back into `electron/main.cjs`.

### Suggested structure
```text
electron/
  main.cjs
  window/
    create-window.cjs
  protocols/
    local-image.cjs
    claw-fs.cjs
  ipc/
    desktop-info.cjs
    image-ipc.cjs
    fs-ipc.cjs
    runtime-config.cjs
```

---

# 7. Proposed target directory evolution

This is not a required exact structure, but it is a useful direction.

```text
src/
  app/
    AppShell.tsx
    providers/
    layout/
  components/
    chat/
    sessions/
    settings/
    tools/
    media/
    common/
  domain/
    sessions/
    messages/
    tools/
    approvals/
    tasks/
  gateway/
    client.ts
    events.ts
    adapters.ts
  platform/
    desktop.ts
    files.ts
    images.ts
  stores/
    connection-store.ts
    session-store.ts
    thread-store.ts
    tool-store.ts
    ui-store.ts
  lib/
    format.ts
    utils.ts
```

And for Electron:

```text
electron/
  main.cjs
  preload.cjs
  window/
  protocols/
  ipc/
```

---

# 8. Suggested phased implementation plan

## Phase 0 — Inventory and boundaries (now)
### Deliverables
- this document
- identify top refactor files
- define target layers and naming

## Phase 1 — Chat decomposition
### Deliverables
- split `ChatView`
- extract media/platform hooks
- reduce giant-prop passing where possible

## Phase 2 — App state + domain normalization
### Deliverables
- define store boundaries
- normalize gateway events
- centralize session/thread/tool state

## Phase 3 — Desktop/runtime cleanup
### Deliverables
- split Electron main-process concerns
- clarify preload/renderer contracts
- consolidate desktop/platform adapters

## Phase 4 — Product expansion
### Deliverables
- approvals UX
- richer tool inspector
- task/subagent surface
- node/device integration surfaces

This order matters. Do not jump straight to large new feature work while the central UI remains overloaded.

---

# 9. Most useful immediate next moves

If we were acting on this review right away, the highest-leverage next tasks would be:

## 1. Create a dedicated refactor branch
Do not blend this cleanup with feature work.

## 2. Split `ChatView.tsx`
This is the single best leverage point.

## 3. Add an explicit renderer-side platform adapter
Start moving file/image/desktop logic out of UI rendering.

## 4. Introduce a small app-state boundary
Even a first pass for sessions + selected thread + connection state would help.

## 5. Write a product brief for "OpenClaw-native client"
This will stop the app from drifting into generic chatbot-clone behavior.

---

# 10. Final recommendation

ClawFace should be treated as:
- **valuable prototype code**
- **useful protocol/UI groundwork**
- **not yet the right long-term architecture**

The best path is:

> salvage, refactor, then expand

not:
- rewrite from scratch
- nor pile features on top of the current shape indefinitely

That keeps momentum while avoiding a slow drift into an unmaintainable desktop monolith.
