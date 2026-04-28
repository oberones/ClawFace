import React from "react";
import type { GitHubLinkage } from "../../lib/project-workbench-types.ts";

type GitHubLinkagePanelProps = {
  linkage: GitHubLinkage | null;
};

export function GitHubLinkagePanel({ linkage }: GitHubLinkagePanelProps) {
  if (!linkage?.repository) {
    return (
      <div className="project-workbench-empty">
        No GitHub remote was detected for this project.
      </div>
    );
  }

  return (
    <div className="github-linkage-panel">
      <div className="github-linkage-repo">{linkage.repository}</div>
      <div className="github-linkage-copy">
        Read-only linkage is available. Branch, issue, pull request, check, and comment writes stay disabled until explicitly confirmed.
      </div>
      <div className="github-linkage-actions">
        {linkage.eligibleActions.map((action) => (
          <span key={action} className="github-linkage-action">
            {action}
          </span>
        ))}
      </div>
    </div>
  );
}
