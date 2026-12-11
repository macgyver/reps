"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import panelStyles from "./confirm-panel.module.scss";
import styles from "./confirm-dialog.module.scss";

// Modal confirmation for destructive actions, on the native <dialog>: it traps
// focus, makes the page inert, and returns focus to the opener on close.
// Cancel comes first so it gets initial focus; Escape and a backdrop tap cancel.
export function ConfirmDialog({
  open,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  let ref = useRef<HTMLDialogElement>(null);
  let messageId = useId();

  useEffect(() => {
    let dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={messageId}
      className={styles.dialog}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <p id={messageId} className={styles.message}>{children}</p>
      <div className={panelStyles.buttons}>
        <button type="button" className={panelStyles.cancel} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={panelStyles.confirm} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
