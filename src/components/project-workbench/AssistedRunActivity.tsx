import React from "react";
import type { AssistedRun } from "../../lib/project-workbench-types.ts";

type AssistedRunActivityProps = {
  run: AssistedRun | null;
};

export function AssistedRunActivity({ run }: AssistedRunActivityProps) {
  if (!run) {
    return (
      <div className="project-workbench-empty">
        Select a Speckit task to prepare an assisted implementation run.
      </div>
    );
  }

  const validation = run.validationResult;
  return (
    <article className={`assisted-run-activity is-${run.state}`}>
      <div className="assisted-run-header">
        <span className="assisted-run-state">{run.state}</span>
        <span className="assisted-run-scope">Writes limited to bound project</span>
      </div>
      <div className="assisted-run-goal">{run.goal}</div>
      <div className="assisted-run-grid">
        <div>
          <span className="assisted-run-label">Touched files</span>
          <span>{run.touchedFiles.length || "None yet"}</span>
        </div>
        <div>
          <span className="assisted-run-label">Tool activity</span>
          <span>{run.toolActivityIds.length || "None yet"}</span>
        </div>
        <div>
          <span className="assisted-run-label">Validation</span>
          <span>{validation ? `${validation.source}: ${validation.status}` : "Not selected"}</span>
        </div>
      </div>
      {run.confirmationRequests.length > 0 ? (
        <div className="assisted-run-confirmations">
          {run.confirmationRequests.map((request) => (
            <div key={request.id} className="assisted-run-confirmation">
              {request.actionLabel}: {request.reason}
            </div>
          ))}
        </div>
      ) : (
        <div className="assisted-run-confirmation is-muted">
          Destructive, out-of-project, and remote actions require explicit confirmation.
        </div>
      )}
    </article>
  );
}
