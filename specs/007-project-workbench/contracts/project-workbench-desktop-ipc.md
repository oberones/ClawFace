# Contract: Project Workbench Desktop IPC

This contract describes renderer-to-Electron interactions for the first Project
Workbench slice. Names are proposed; implementation may adjust names if the same
semantics remain intact.

## `desktop:project-workbench:select-folder`

Purpose: Let the user choose a local project folder with a native desktop folder
picker.

Renderer API:

```ts
window.desktopInfo?.selectProjectFolder?.(): Promise<SelectProjectFolderResult>
```

Result:

```ts
type SelectProjectFolderResult =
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
```

Rules:

- The picker must allow directories only.
- Cancellation is not an error state in UI.
- The selected path is not automatically scanned until the renderer requests an
  inspection.

## `desktop:project-workbench:inspect-folder`

Purpose: Build a bounded, read-only snapshot of a selected project folder.

Renderer API:

```ts
window.desktopInfo?.inspectProjectFolder?.(
  payload: InspectProjectFolderRequest,
): Promise<InspectProjectFolderResult>
```

Request:

```ts
type InspectProjectFolderRequest = {
  path: string;
  includeContent?: boolean;
  maxFileBytes?: number;
  maxArtifacts?: number;
};
```

Successful result:

```ts
type InspectProjectFolderSuccess = {
  ok: true;
  projectPath: string;
  displayName: string;
  capturedAt: number;
  availability: "available";
  git: {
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
  } | null;
  bootstrapFiles: Array<{
    path: string;
    kind: "agents" | "readme" | "package" | "docs" | "speckit" | "other";
    title: string;
    contentPreview: string;
    size: number;
    truncated: boolean;
    mtime: number | null;
  }>;
  speckit: {
    hasSpecifyDirectory: boolean;
    activeFeatureDirectory: string | null;
    constitutionPath: string | null;
    features: Array<{
      featureDirectory: string;
      files: Array<{
        artifactType: string;
        path: string;
        exists: boolean;
        title: string | null;
        mtime: number | null;
      }>;
    }>;
    warnings: string[];
  };
  references: Array<{
    path: string;
    kind: "symlink" | "nested-repository";
    target?: string | null;
  }>;
  limits: {
    maxFileBytes: number;
    maxArtifacts: number;
    truncatedFiles: string[];
    artifactLimitReached: boolean;
  };
  warnings: string[];
};
```

Failure result:

```ts
type InspectProjectFolderFailure = {
  ok: false;
  projectPath: string;
  availability: "missing" | "unreadable" | "unknown";
  error: string;
};
```

Rules:

- The handler must not follow symlinks or nested repositories during default
  inspection.
- The handler must not execute write-capable git commands.
- The handler must not scan outside the selected folder.
- The handler must skip heavy/generated directories such as `node_modules`,
  `.git`, build outputs, and package caches.
- All file content previews must be bounded by `maxFileBytes`.
- Git command failures must produce recoverable warnings or non-git state unless
  the selected folder itself is unavailable.

## Preload Typing

`src/desktop-info.d.ts` must be extended with:

```ts
selectProjectFolder?: () => Promise<SelectProjectFolderResult>;
inspectProjectFolder?: (
  payload: InspectProjectFolderRequest,
) => Promise<InspectProjectFolderResult>;
```

The renderer must feature-detect these methods so web/Vite-only development
surfaces can show a clear desktop-required state instead of throwing.
