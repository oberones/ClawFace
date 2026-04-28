import type { GitHubLinkage } from "./project-workbench-types.ts";

const GITHUB_ACTIONS = ["branch", "issue", "pull-request", "check", "review-comment"] as const;

function stripGitSuffix(value: string): string {
  return value.replace(/\.git$/i, "");
}

function normalizeOwnerRepo(owner: string | undefined, repo: string | undefined): string | null {
  const normalizedOwner = owner?.trim();
  const normalizedRepo = stripGitSuffix(repo?.trim() ?? "");
  if (!normalizedOwner || !normalizedRepo) {
    return null;
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(normalizedOwner) || !/^[A-Za-z0-9_.-]+$/.test(normalizedRepo)) {
    return null;
  }
  return `${normalizedOwner}/${normalizedRepo}`;
}

export function normalizeGitHubRepositoryFromRemote(remoteUrl: string | null | undefined): string | null {
  const raw = remoteUrl?.trim();
  if (!raw) {
    return null;
  }
  const scpLike = /^git@github\.com:([^/]+)\/(.+)$/i.exec(raw);
  if (scpLike) {
    return normalizeOwnerRepo(scpLike[1], scpLike[2]);
  }
  const sshLike = /^ssh:\/\/git@github\.com\/([^/]+)\/(.+)$/i.exec(raw);
  if (sshLike) {
    return normalizeOwnerRepo(sshLike[1], sshLike[2]);
  }
  try {
    const parsed = new URL(raw);
    if (parsed.hostname.toLowerCase() !== "github.com") {
      return null;
    }
    const [owner, repo] = parsed.pathname.split("/").filter(Boolean);
    return normalizeOwnerRepo(owner, repo);
  } catch {
    return null;
  }
}

export function buildGitHubLinkage(remoteUrl: string | null | undefined): GitHubLinkage {
  const repository = normalizeGitHubRepositoryFromRemote(remoteUrl);
  return {
    repository,
    remoteUrl: remoteUrl?.trim() || null,
    readOnlyAvailable: Boolean(repository),
    eligibleActions: repository ? [...GITHUB_ACTIONS] : [],
    requiresAuthentication: Boolean(repository),
    remoteWritePending: false,
  };
}

export function requiresRemoteWriteConfirmation(action: string, explicitIntent: boolean): boolean {
  if (!GITHUB_ACTIONS.includes(action as (typeof GITHUB_ACTIONS)[number])) {
    return false;
  }
  return explicitIntent !== true;
}
