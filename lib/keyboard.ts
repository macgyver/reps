// Single-key shortcuts must not fire while someone is typing or a modal is up.
export function isTyping(e: KeyboardEvent) {
  return e.target instanceof Element && !!e.target.closest("input, textarea, select, [contenteditable]");
}

export function isModalOpen() {
  return !!document.querySelector("dialog[open]");
}
