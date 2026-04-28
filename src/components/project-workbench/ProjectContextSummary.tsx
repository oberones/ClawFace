import React from "react";
import type { ProjectWorkbenchContextSummaryItem } from "../../lib/project-workbench-types.ts";

type ProjectContextSummaryProps = {
  items: ProjectWorkbenchContextSummaryItem[];
};

export function ProjectContextSummary({ items }: ProjectContextSummaryProps) {
  if (items.length === 0) {
    return (
      <div className="project-workbench-empty">
        No project context has been captured yet.
      </div>
    );
  }

  return (
    <div className="project-context-summary">
      {items.map((item) => (
        <div key={`${item.label}:${item.detail}`} className={`project-context-row is-${item.tone}`}>
          <span className="project-context-label">{item.label}</span>
          <span className="project-context-detail">{item.detail}</span>
        </div>
      ))}
    </div>
  );
}
