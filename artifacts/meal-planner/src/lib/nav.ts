// Back that always lands inside the app: the previous screen when there is one, otherwise the given parent.
// (The iPhone's own swipe-back gesture uses the same browser history, so both agree.)
import { useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";

let depth = 0;
let popping = false;
if (typeof window !== "undefined") window.addEventListener("popstate", () => { depth = Math.max(0, depth - 1); popping = true; });

export function useTrackHistory() {
  const [path] = useLocation();
  const loc = `${path}?${useSearch()}`;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (popping) { popping = false; return; }
    depth++;
  }, [loc]);
}

export function useGoBack(fallback: string) {
  const [, go] = useLocation();
  return () => (depth > 0 ? history.back() : go(fallback, { replace: true }));
}

/** Hands an unsaved recipe (from the assistant or an import) to the editor page. */
export const draftStore = {
  set(d: unknown) { sessionStorage.setItem("mancare-draft", JSON.stringify(d)); },
  get<T>(): T | null { try { return JSON.parse(sessionStorage.getItem("mancare-draft") ?? "null"); } catch { return null; } },
};
