import React from "react";
import type { ProjectWorkbenchController } from "../../lib/project-workbench-types.ts";
import { AssistedRunActivity } from "./AssistedRunActivity.tsx";
import { GitHubLinkagePanel } from "./GitHubLinkagePanel.tsx";
import { ProjectContextSummary } from "./ProjectContextSummary.tsx";
import { ProjectWorkbenchNoticeDialog } from "./ProjectWorkbenchNoticeDialog.tsx";
import { SpeckitArtifactList } from "./SpeckitArtifactList.tsx";
import { SpeckitWorkflowActions } from "./SpeckitWorkflowActions.tsx";

type ProjectWorkbenchPanelProps = {
  controller: ProjectWorkbenchController;
};

export function ProjectWorkbenchPanel({ controller }: ProjectWorkbenchPanelProps) {
  const { viewModel } = controller;
  const projectBound = Boolean(viewModel.projectPath);

  return (
    <>
      <aside className={`project-workbench-panel is-${viewModel.status}`} aria-label="Project Workbench details">
        <div className="project-workbench-panel-header">
          <div>
            <div className="project-workbench-panel-kicker">Workbench</div>
            <h2 className="project-workbench-panel-title">Project</h2>
          </div>
          {viewModel.status === "refreshing" || viewModel.status === "initializing" ? (
            <span className="project-workbench-panel-status">
              {viewModel.status === "initializing" ? "Initializing" : "Refreshing"}
            </span>
          ) : null}
        </div>

        <section className="project-workbench-section">
          <h3>Context</h3>
          <ProjectContextSummary items={viewModel.contextSummary} />
        </section>

        <section className="project-workbench-section">
          <h3>Speckit</h3>
          {projectBound ? (
            <>
              <SpeckitArtifactList
                artifacts={viewModel.speckitArtifacts}
                activeWorkItemId={viewModel.activeWorkItemId}
                onSelectWorkItem={controller.selectWorkItem}
              />
              <SpeckitWorkflowActions
                actions={viewModel.guidedActions}
                onStartAction={controller.startGuidedAction}
              />
            </>
          ) : (
            <div className="project-workbench-empty">Bind a project to reveal Speckit workflow actions.</div>
          )}
        </section>

        <section className="project-workbench-section">
          <h3>Assisted Run</h3>
          <AssistedRunActivity run={viewModel.activeRun} />
        </section>

        <section className="project-workbench-section">
          <h3>GitHub</h3>
          <GitHubLinkagePanel linkage={viewModel.githubLinkage} />
        </section>
      </aside>
      <ProjectWorkbenchNoticeDialog
        notice={viewModel.notice}
        onDismiss={controller.dismissNotice}
        onConfirm={() => void controller.confirmInitSpeckit()}
      />
    </>
  );
}
