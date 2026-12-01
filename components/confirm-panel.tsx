"use client";

import { useId, type ReactNode } from "react";
import styles from "./confirm-panel.module.scss";

// Inline confirmation for destructive actions. Cancel takes focus so a stray
// Enter is harmless; Escape also cancels.
export function ConfirmPanel({
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  className = "",
}: {
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  className?: string;
}) {
  let messageId = useId();
  return (
    <div
      role="group"
      aria-labelledby={messageId}
      className={`${styles.panel} ${className}`}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
    >
      <p id={messageId} className={styles.message}>{children}</p>
      <div className={styles.buttons}>
        <button type="button" className={styles.cancel} onClick={onCancel} autoFocus>
          Cancel
        </button>
        <button type="button" className={styles.confirm} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
