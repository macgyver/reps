import styles from "./key-hint.module.scss";

// Decorative keyboard-shortcut glyphs; pair with aria-keyshortcuts on the control.
export function KeyHint({ shift = false, className = "" }: { shift?: boolean; className?: string }) {
  return (
    <span className={`${styles.hint} ${className}`} aria-hidden="true">
      {shift ? (
        <svg className={styles.icon} viewBox="0 0 24 24">
          <path d="M12 4 4 12h4.5v8h7v-8H20z" />
        </svg>
      ) : null}
      <svg className={styles.icon} viewBox="0 0 24 24">
        <path d="M20 5v7a3 3 0 0 1-3 3H5M9 11l-4 4 4 4" />
      </svg>
    </span>
  );
}
