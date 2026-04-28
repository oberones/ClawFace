import type { ProjectAvailability, ProjectBinding } from "./project-workbench-types.ts";

export const PROJECT_WORKBENCH_STORAGE_KEY = "clawui.projectWorkbench.bindings.v1";
export const PROJECT_WORKBENCH_STORAGE_VERSION = 1;

export type StoredProjectWorkbenchBindingsV1 = {
  version: typeof PROJECT_WORKBENCH_STORAGE_VERSION;
  bindingsBySessionKey: Record<string, ProjectBinding>;
};

type ProjectWorkbenchStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

function nowMs(): number {
  return Date.now();
}

function getDefaultStorage(): ProjectWorkbenchStorage | null {
  try {
    const storage = globalThis.localStorage;
    return storage ?? null;
  } catch {
    return null;
  }
}

function normalizeString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeTimestamp(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

function normalizeNullableTimestamp(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function normalizeAvailability(value: unknown): ProjectAvailability {
  return value === "available" || value === "missing" || value === "unreadable" || value === "unknown"
    ? value
    : "unknown";
}

export function normalizeProjectBinding(value: unknown): ProjectBinding | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Record<string, unknown>;
  const sessionKey = normalizeString(row.sessionKey);
  const projectPath = normalizeString(row.projectPath);
  if (!sessionKey || !projectPath) {
    return null;
  }
  const timestamp = nowMs();
  const displayName = normalizeString(row.displayName) || projectPath.split(/[\\/]/).filter(Boolean).pop() || projectPath;
  const createdAt = normalizeTimestamp(row.createdAt, timestamp);
  const updatedAt = normalizeTimestamp(row.updatedAt, createdAt);
  const activeWorkItemId = normalizeString(row.activeWorkItemId) || null;
  return {
    sessionKey,
    projectPath,
    displayName,
    createdAt,
    updatedAt,
    lastRefreshAt: normalizeNullableTimestamp(row.lastRefreshAt),
    availability: normalizeAvailability(row.availability),
    activeWorkItemId,
  };
}

export function normalizeProjectWorkbenchBindings(
  value: unknown,
): StoredProjectWorkbenchBindingsV1 {
  const empty: StoredProjectWorkbenchBindingsV1 = {
    version: PROJECT_WORKBENCH_STORAGE_VERSION,
    bindingsBySessionKey: {},
  };
  if (!value || typeof value !== "object") {
    return empty;
  }
  const row = value as Record<string, unknown>;
  const rawBindings = row.bindingsBySessionKey;
  if (!rawBindings || typeof rawBindings !== "object") {
    return empty;
  }
  const bindingsBySessionKey: Record<string, ProjectBinding> = {};
  for (const [key, rawBinding] of Object.entries(rawBindings as Record<string, unknown>)) {
    const binding = normalizeProjectBinding(rawBinding);
    if (!binding || binding.sessionKey !== key) {
      continue;
    }
    bindingsBySessionKey[binding.sessionKey] = binding;
  }
  return {
    version: PROJECT_WORKBENCH_STORAGE_VERSION,
    bindingsBySessionKey,
  };
}

export function loadProjectWorkbenchBindings(
  storage: ProjectWorkbenchStorage | null = getDefaultStorage(),
): StoredProjectWorkbenchBindingsV1 {
  if (!storage) {
    return normalizeProjectWorkbenchBindings(null);
  }
  try {
    return normalizeProjectWorkbenchBindings(
      JSON.parse(storage.getItem(PROJECT_WORKBENCH_STORAGE_KEY) ?? "null"),
    );
  } catch {
    return normalizeProjectWorkbenchBindings(null);
  }
}

export function saveProjectWorkbenchBindings(
  bindings: StoredProjectWorkbenchBindingsV1,
  storage: ProjectWorkbenchStorage | null = getDefaultStorage(),
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(PROJECT_WORKBENCH_STORAGE_KEY, JSON.stringify(normalizeProjectWorkbenchBindings(bindings)));
  } catch {
    // local storage can be unavailable in private or test contexts
  }
}

export function getProjectBindingForSession(
  sessionKey: string | null | undefined,
  bindings: StoredProjectWorkbenchBindingsV1,
): ProjectBinding | null {
  const key = normalizeString(sessionKey);
  return key ? bindings.bindingsBySessionKey[key] ?? null : null;
}

export function upsertProjectBinding(
  bindings: StoredProjectWorkbenchBindingsV1,
  input: {
    sessionKey: string;
    projectPath: string;
    displayName: string;
    availability?: ProjectAvailability;
    activeWorkItemId?: string | null;
    lastRefreshAt?: number | null;
  },
): StoredProjectWorkbenchBindingsV1 {
  const sessionKey = normalizeString(input.sessionKey);
  const projectPath = normalizeString(input.projectPath);
  if (!sessionKey || !projectPath) {
    return normalizeProjectWorkbenchBindings(bindings);
  }
  const current = bindings.bindingsBySessionKey[sessionKey] ?? null;
  const timestamp = nowMs();
  const nextBinding: ProjectBinding = {
    sessionKey,
    projectPath,
    displayName: normalizeString(input.displayName) || projectPath.split(/[\\/]/).filter(Boolean).pop() || projectPath,
    createdAt: current?.createdAt ?? timestamp,
    updatedAt: timestamp,
    lastRefreshAt: input.lastRefreshAt ?? current?.lastRefreshAt ?? null,
    availability: input.availability ?? current?.availability ?? "unknown",
    activeWorkItemId: input.activeWorkItemId ?? current?.activeWorkItemId ?? null,
  };
  return {
    version: PROJECT_WORKBENCH_STORAGE_VERSION,
    bindingsBySessionKey: {
      ...bindings.bindingsBySessionKey,
      [sessionKey]: nextBinding,
    },
  };
}

export function removeProjectBinding(
  bindings: StoredProjectWorkbenchBindingsV1,
  sessionKey: string | null | undefined,
): StoredProjectWorkbenchBindingsV1 {
  const key = normalizeString(sessionKey);
  if (!key || !bindings.bindingsBySessionKey[key]) {
    return normalizeProjectWorkbenchBindings(bindings);
  }
  const next = { ...bindings.bindingsBySessionKey };
  delete next[key];
  return {
    version: PROJECT_WORKBENCH_STORAGE_VERSION,
    bindingsBySessionKey: next,
  };
}

export function setProjectBindingActiveWorkItem(
  bindings: StoredProjectWorkbenchBindingsV1,
  sessionKey: string | null | undefined,
  activeWorkItemId: string | null,
): StoredProjectWorkbenchBindingsV1 {
  const key = normalizeString(sessionKey);
  const binding = key ? bindings.bindingsBySessionKey[key] ?? null : null;
  if (!binding) {
    return normalizeProjectWorkbenchBindings(bindings);
  }
  return {
    version: PROJECT_WORKBENCH_STORAGE_VERSION,
    bindingsBySessionKey: {
      ...bindings.bindingsBySessionKey,
      [key]: {
        ...binding,
        activeWorkItemId: normalizeString(activeWorkItemId) || null,
        updatedAt: nowMs(),
      },
    },
  };
}
