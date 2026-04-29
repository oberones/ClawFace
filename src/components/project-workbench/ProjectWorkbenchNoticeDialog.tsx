import React, { useEffect, useRef } from "react";
import type { ProjectWorkbenchNotice } from "../../lib/project-workbench-types.ts";

type ProjectWorkbenchNoticeDialogProps = {
  notice: ProjectWorkbenchNotice | null;
  onDismiss: () => void;
  onConfirm: () => void;
};

export function ProjectWorkbenchNoticeDialog(props: ProjectWorkbenchNoticeDialogProps) {
  const primaryButtonRef = useRef<HTMLButtonElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!props.notice) {
      return;
    }
    if (props.notice.confirmAction) {
      cancelButtonRef.current?.focus();
      return;
    }
    primaryButtonRef.current?.focus();
  }, [props.notice]);

  if (!props.notice) {
    return null;
  }

  const titleId = `${props.notice.id}-title`;
  const descriptionId = `${props.notice.id}-description`;
  const confirming = Boolean(props.notice.confirmAction);

  return (
    <div className="modal-backdrop compact">
      <div
        className={`new-session-modal project-workbench-notice-modal is-${props.notice.tone}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={(event) => {
          if (event.key === "Escape" || (!confirming && event.key === "Enter")) {
            event.preventDefault();
            props.onDismiss();
          }
        }}
      >
        <div>
          <h2 id={titleId} className="modal-title">{props.notice.title}</h2>
          <p id={descriptionId} className="modal-subtitle project-workbench-notice-message">
            {props.notice.message}
          </p>
        </div>
        {props.notice.detail ? (
          <div className="project-workbench-notice-detail" title={props.notice.detail}>
            {props.notice.detail}
          </div>
        ) : null}
        <div className="new-session-actions">
          {confirming ? (
            <button
              ref={cancelButtonRef}
              type="button"
              className="ui-btn ui-btn-light"
              onClick={props.onDismiss}
            >
              {props.notice.cancelLabel ?? "Cancel"}
            </button>
          ) : null}
          <button
            ref={primaryButtonRef}
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={confirming ? props.onConfirm : props.onDismiss}
          >
            {props.notice.actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
