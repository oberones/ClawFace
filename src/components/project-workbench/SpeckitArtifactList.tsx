import React from "react";
import type { ProjectWorkbenchController, SpeckitArtifact } from "../../lib/project-workbench-types.ts";

type SpeckitArtifactListProps = {
  artifacts: SpeckitArtifact[];
  activeWorkItemId: string | null;
  onSelectWorkItem: ProjectWorkbenchController["selectWorkItem"];
};

function artifactLabel(artifact: SpeckitArtifact): string {
  return `${artifact.featureLabel} - ${artifact.artifactType}`;
}

export function SpeckitArtifactList({
  artifacts,
  activeWorkItemId,
  onSelectWorkItem,
}: SpeckitArtifactListProps) {
  if (artifacts.length === 0) {
    return (
      <div className="project-workbench-empty">
        No Speckit artifacts were found for this project.
      </div>
    );
  }

  return (
    <div className="speckit-artifact-list">
      {artifacts.map((artifact) => {
        const selected = activeWorkItemId === artifact.id;
        return (
          <article
            key={artifact.id}
            className={`speckit-artifact-item is-${artifact.readiness}${selected ? " is-selected" : ""}`}
          >
            <button
              type="button"
              className="speckit-artifact-main"
              onClick={() => onSelectWorkItem(selected ? null : artifact.id)}
            >
              <span className="speckit-artifact-name">{artifactLabel(artifact)}</span>
              <span className="speckit-artifact-path">{artifact.path}</span>
            </button>
            <span className="speckit-artifact-state">{artifact.readiness}</span>
            {artifact.taskRefs.length > 0 ? (
              <div className="speckit-task-list">
                {artifact.taskRefs.slice(0, 6).map((task) => {
                  const taskSelected = activeWorkItemId === task.id;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      className={`speckit-task-ref is-${task.status}${taskSelected ? " is-selected" : ""}`}
                      onClick={() => onSelectWorkItem(taskSelected ? null : task.id)}
                    >
                      <span>{task.taskLabel}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
