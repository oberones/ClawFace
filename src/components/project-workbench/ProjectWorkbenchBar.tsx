import React from "react";
import type { ProjectWorkbenchController } from "../../lib/project-workbench-types.ts";

type ProjectWorkbenchBarProps = {
  controller: ProjectWorkbenchController;
};

function statusLabel(status: ProjectWorkbenchController["viewModel"]["status"]): string {
  if (status === "unavailable") return "Desktop required";
  if (status === "unbound") return "No project";
  if (status === "binding") return "Binding";
  if (status === "initializing") return "Initializing";
  if (status === "refreshing") return "Refreshing";
  if (status === "missing") return "Missing";
  if (status === "unreadable") return "Unreadable";
  if (status === "error") return "Needs attention";
  return "Project";
}

export function ProjectWorkbenchBar({ controller }: ProjectWorkbenchBarProps) {
  const { viewModel } = controller;
  const bound = Boolean(viewModel.projectPath);
  const git = viewModel.gitSummary;
  const busy =
    viewModel.status === "binding" ||
    viewModel.status === "initializing" ||
    viewModel.status === "refreshing";

  return (
    <section className={`project-workbench-bar is-${viewModel.status}`} aria-label="Project Workbench">
      <div className="project-workbench-identity">
        <span className="project-workbench-status-dot" aria-hidden="true" />
        <div className="project-workbench-copy">
          <div className="project-workbench-title-row">
            <span className="project-workbench-kicker">{statusLabel(viewModel.status)}</span>
            {git?.isRepository ? (
              <span className={`project-workbench-pill${git.dirty ? " is-warning" : ""}`}>
                {git.branch ?? "detached"} {git.dirty ? `${git.changedCount} changed` : "clean"}
              </span>
            ) : null}
          </div>
          <div className="project-workbench-title">
            {viewModel.projectLabel ?? "Project Workbench"}
          </div>
          {viewModel.projectPath ? (
            <div className="project-workbench-path" title={viewModel.projectPath}>
              {viewModel.projectPath}
            </div>
          ) : (
            <div className="project-workbench-path">Bind a local folder to make this session project-aware.</div>
          )}
          {viewModel.errorMessage ? (
            <div className="project-workbench-error">{viewModel.errorMessage}</div>
          ) : null}
          {!viewModel.errorMessage && viewModel.warningMessage ? (
            <div className="project-workbench-warning">{viewModel.warningMessage}</div>
          ) : null}
        </div>
      </div>
      <div className="project-workbench-actions">
        <button
          type="button"
          className="ui-btn ui-btn-light"
          onClick={() => void controller.bindProject()}
          disabled={busy || !viewModel.sessionKey}
        >
          {bound ? "Change" : "Bind"}
        </button>
        {bound ? (
          <>
            <button
              type="button"
              className="ui-btn ui-btn-light"
              onClick={() => void controller.refreshProject()}
              disabled={busy}
            >
              Refresh
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-light"
              onClick={controller.unbindProject}
              disabled={busy}
            >
              Unbind
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
}
