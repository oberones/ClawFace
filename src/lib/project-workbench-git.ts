import { normalizeGitHubRepositoryFromRemote } from "./project-workbench-github.ts";
import type { GitState, RawGitInspection } from "./project-workbench-types.ts";

function normalizeText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeCount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function normalizeGitState(raw: RawGitInspection | null | undefined): GitState | null {
  if (!raw) {
    return null;
  }
  const remoteUrl = normalizeText(raw.remoteUrl);
  const changedCount = normalizeCount(raw.changedCount);
  const untrackedCount = normalizeCount(raw.untrackedCount);
  const dirty = raw.dirty === true || changedCount > 0 || untrackedCount > 0;
  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
    : [];
  if (raw.isRepository !== true) {
    return {
      isRepository: false,
      branch: null,
      head: null,
      isDetached: false,
      dirty: false,
      changedCount: 0,
      untrackedCount: 0,
      remoteName: null,
      remoteUrl: null,
      githubRepository: null,
      warnings,
    };
  }
  return {
    isRepository: true,
    branch: normalizeText(raw.branch),
    head: normalizeText(raw.head),
    isDetached: raw.isDetached === true,
    dirty,
    changedCount,
    untrackedCount,
    remoteName: normalizeText(raw.remoteName),
    remoteUrl,
    githubRepository: normalizeGitHubRepositoryFromRemote(remoteUrl),
    warnings,
  };
}
