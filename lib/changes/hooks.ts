import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { getRefs } from "./dependencies";
import { getServerSnapshot, getSnapshot, subscribe } from "./store";
import type { Change, ChangePayload, ChangeStatus } from "./types";

export function useChanges(): Change[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// Client time each server render was first shown, keyed by an id the server
// generates per render. Back/forward navigation reuses a page's cached
// render, so this tells us whether a change saved since then is missing.
let firstShown = new Map<string, string>();

// For server data the change overlay can't patch: refresh once a change of
// one of these kinds is saved after the render was first shown.
export function useRefreshAfterSaved(renderId: string, kinds: ChangePayload["kind"][]) {
  let router = useRouter();
  let changes = useChanges();
  useEffect(() => {
    let shown = firstShown.get(renderId) ?? new Date().toISOString();
    firstShown.set(renderId, shown);
    if (changes.some((c) => c.status === "saved" && (c.savedAt ?? "") > shown && kinds.includes(c.payload.kind))) {
      router.refresh();
    }
  }, [renderId, kinds, changes, router]);
}

export function useChangeStatus(entityId: string): ChangeStatus | null {
  let changes = useChanges();
  let worst: ChangeStatus | null = null;
  for (let change of changes) {
    if (change.status === "saved") continue;
    let { creates, writes } = getRefs(change.payload);
    if (!creates.includes(entityId) && !writes.includes(entityId)) continue;
    if (change.status === "failed" || change.status === "blocked") return change.status;
    worst = change.status;
  }
  return worst;
}
