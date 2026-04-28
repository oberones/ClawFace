import React from "react";
import type {
  GuidedWorkbenchAction,
  ProjectWorkbenchController,
} from "../../lib/project-workbench-types.ts";

type SpeckitWorkflowActionsProps = {
  actions: GuidedWorkbenchAction[];
  onStartAction: ProjectWorkbenchController["startGuidedAction"];
};

export function SpeckitWorkflowActions({ actions, onStartAction }: SpeckitWorkflowActionsProps) {
  return (
    <div className="speckit-workflow-actions">
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          className={`speckit-workflow-action${action.recommended ? " is-recommended" : ""}`}
          onClick={() => onStartAction(action.id)}
          disabled={!action.enabled}
          title={action.disabledReason ?? action.label}
        >
          <span className="speckit-workflow-action-label">{action.label}</span>
          {action.recommended ? <span className="speckit-workflow-action-badge">Next</span> : null}
        </button>
      ))}
    </div>
  );
}
