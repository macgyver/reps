"use client";

import { useEffect, useId, useRef } from "react";
import { isModalOpen, isTyping } from "@/lib/keyboard";
import styles from "./hotkeys.module.scss";

const HOTKEYS = [
  { keys: ["J"], action: "Next exercise" },
  { keys: ["K"], action: "Previous exercise" },
  { keys: ["Enter"], action: "Log set" },
  { keys: ["Shift", "Enter"], action: "Log set and go to the next exercise" },
  { keys: ["↑", "↓"], action: "Move the selected exercise while designing a session" },
  { keys: ["Esc"], action: "Deselect the exercise" },
  { keys: ["?"], action: "Show these hotkeys" },
];

// Footer link and "?" open a modal listing the keyboard shortcuts.
export function Hotkeys() {
  let ref = useRef<HTMLDialogElement>(null);
  let titleId = useId();

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "?" || e.metaKey || e.ctrlKey || e.altKey || isTyping(e) || isModalOpen()) return;
      e.preventDefault();
      ref.current?.showModal();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <footer className={styles.footer}>
      <button type="button" className={styles.link} onClick={() => ref.current?.showModal()}>
        Hotkeys
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className={styles.dialog}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <h2 id={titleId} className={styles.title}>Hotkeys</h2>
        <dl className={styles.list}>
          {HOTKEYS.map(({ keys, action }) => (
            <div key={action} className={styles.row}>
              <dt className={styles.keys}>
                {keys.map((key) => <kbd key={key} className={styles.key}>{key}</kbd>)}
              </dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.note}>
          Single keys work outside text fields. In a text field, J and K also work with{" "}
          <kbd className={styles.key}>Alt</kbd> (<kbd className={styles.key}>⌥ Option</kbd> on a Mac). Enter shortcuts work
          in the set form.
        </p>
        <form method="dialog" className={styles.buttons}>
          <button className={styles.close}>Close</button>
        </form>
      </dialog>
    </footer>
  );
}
