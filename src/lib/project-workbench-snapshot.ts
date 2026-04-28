import { normalizeGitState } from "./project-workbench-git.ts";
import { normalizeSpeckitProjectState } from "./project-workbench-speckit.ts";
import type {
  BootstrapFileSummary,
  InspectProjectFolderResult,
  ProjectSnapshot,
  ProjectWorkbenchContextSummaryItem,
  RawBootstrapFileSummary,
} from "./project-workbench-types.ts";

const HEAVY_PROJECT_ENTRY_NAMES = new Set([
  ".cache",
  ".git",
  ".next",
  ".turbo",
  "build",
  "coverage",
  "desktop-dist",
  "dist",
  "node_modules",
  "out",
  "target",
]);

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function shouldSkipProjectInspectionEntry(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (!normalized) {
    return false;
  }
  const firstSegment = normalized.split("/")[0] ?? normalized;
  if (HEAVY_PROJECT_ENTRY_NAMES.has(firstSegment)) {
    return true;
  }
  return firstSegment.startsWith(".") && firstSegment !== ".specify";
}

function summarizeContentPreview(value: string, maxChars = 220): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "";
  }
  return normalized.length > maxChars ? `${normalized.slice(0, Math.max(0, maxChars - 3))}...` : normalized;
}

function normalizeBootstrapFile(value: RawBootstrapFileSummary): BootstrapFileSummary | null {
  const path = normalizeText(value.path);
  if (!path) {
    return null;
  }
  return {
    path,
    kind: value.kind,
    title: normalizeText(value.title) || path,
    summary: summarizeContentPreview(normalizeText(value.contentPreview)),
    size: typeof value.size === "number" && Number.isFinite(value.size) ? value.size : 0,
    truncated: value.truncated === true,
    mtime: typeof value.mtime === "number" && Number.isFinite(value.mtime) ? value.mtime : null,
  };
}

export function normalizeProjectSnapshot(result: InspectProjectFolderResult): ProjectSnapshot {
  if (!result.ok) {
    return {
      projectPath: normalizeText(result.projectPath),
      displayName: normalizeText(result.projectPath).split(/[\\/]/).filter(Boolean).pop() ?? "Missing project",
      capturedAt: Date.now(),
      availability: result.availability === "unreadable" ? "unreadable" : "missing",
      git: null,
      bootstrapFiles: [],
      speckit: normalizeSpeckitProjectState(null),
      references: [],
      openClawAccess: result.openClawAccess ?? null,
      limits: {
        maxFileBytes: 0,
        maxArtifacts: 0,
        truncatedFiles: [],
        artifactLimitReached: false,
      },
      warnings: [result.error].filter(Boolean),
    };
  }
  return {
    projectPath: result.projectPath,
    displayName: result.displayName,
    capturedAt: result.capturedAt,
    availability: "available",
    git: normalizeGitState(result.git),
    bootstrapFiles: result.bootstrapFiles
      .map((item) => normalizeBootstrapFile(item))
      .filter((item): item is BootstrapFileSummary => Boolean(item)),
    speckit: normalizeSpeckitProjectState(result.speckit),
    references: Array.isArray(result.references) ? result.references : [],
    openClawAccess: result.openClawAccess ?? null,
    limits: result.limits,
    warnings: Array.isArray(result.warnings)
      ? result.warnings.filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
      : [],
  };
}

export function buildProjectContextSummary(snapshot: ProjectSnapshot | null): ProjectWorkbenchContextSummaryItem[] {
  if (!snapshot) {
    return [];
  }
  const items: ProjectWorkbenchContextSummaryItem[] = [];
  if (snapshot.availability !== "available") {
    items.push({
      label: "Availability",
      detail: snapshot.openClawAccess?.error ??
        (snapshot.availability === "unreadable" ? "Project folder is unreadable." : "Project folder is missing."),
      tone: "warning",
    });
    return items;
  }
  if (snapshot.openClawAccess?.warning) {
    items.push({
      label: "OpenClaw access",
      detail: snapshot.openClawAccess.warning,
      tone: "warning",
    });
  }
  if (snapshot.git?.isRepository) {
    items.push({
      label: "Git",
      detail: `${snapshot.git.branch ?? (snapshot.git.isDetached ? "detached HEAD" : "unknown branch")}${snapshot.git.dirty ? `, ${snapshot.git.changedCount + snapshot.git.untrackedCount} changed` : ", clean"}`,
      tone: snapshot.git.dirty ? "warning" : "normal",
    });
  } else {
    items.push({
      label: "Git",
      detail: "Not a git repository.",
      tone: "muted",
    });
  }
  if (snapshot.bootstrapFiles.length > 0) {
    items.push({
      label: "Bootstrap",
      detail: `${snapshot.bootstrapFiles.length} guidance file${snapshot.bootstrapFiles.length === 1 ? "" : "s"} discovered.`,
      tone: "normal",
    });
  } else {
    items.push({
      label: "Bootstrap",
      detail: "No recognized bootstrap files found.",
      tone: "muted",
    });
  }
  if (snapshot.speckit.artifacts.length > 0) {
    items.push({
      label: "Speckit",
      detail: `${snapshot.speckit.artifacts.length} artifact${snapshot.speckit.artifacts.length === 1 ? "" : "s"} available.`,
      tone: "normal",
    });
  } else {
    items.push({
      label: "Speckit",
      detail: snapshot.speckit.hasSpecifyDirectory
        ? "Spec Kit is present, but no feature artifacts were found."
        : "No Spec Kit artifacts found.",
      tone: "muted",
    });
  }
  if (snapshot.references.length > 0) {
    items.push({
      label: "References",
      detail: `${snapshot.references.length} symlink or nested repository reference${snapshot.references.length === 1 ? "" : "s"} not followed.`,
      tone: "warning",
    });
  }
  return items;
}
