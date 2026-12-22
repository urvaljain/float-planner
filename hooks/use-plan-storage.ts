import { useEffect, useMemo, useSyncExternalStore } from "react";
import { parsePlan, planFromFragment, serializePlan, SHARE_PREFIX, STORAGE_KEY } from "../lib/float/plan-storage";
import type { Plan } from "../lib/float/types";

const subscribe = () => () => {};
const isBrowser = () => true;
const isServer = () => false;

function restorePlan(starter: Plan) {
  const fragment = window.location.hash;
  const importing = fragment.startsWith(SHARE_PREFIX);
  const shared = planFromFragment(fragment);
  let saved: Plan | null = null;

  try {
    const snapshot = window.localStorage.getItem(STORAGE_KEY);
    if (snapshot) saved = parsePlan(snapshot);
  } catch {
    // The planner remains usable when this browser disables storage.
  }
  return { plan: shared ?? saved ?? starter, invalidShare: importing && !shared };
}

export function useRestoredPlan(starter: Plan) {
  const browser = useSyncExternalStore(subscribe, isBrowser, isServer);
  const restored = useMemo(() => browser ? restorePlan(starter) : { plan: starter, invalidShare: false }, [browser, starter]);
  return { ...restored, browser };
}

export function usePersistPlan(plan: Plan, browser: boolean) {
  useEffect(() => {
    if (!browser) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, serializePlan(plan));
      // Import the snapshot once so later edits survive a reload in the same tab.
      if (window.location.hash.startsWith(SHARE_PREFIX)) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
    } catch {
      // Storage may be unavailable or full. The URL import still works in memory.
    }
  }, [browser, plan]);
}
