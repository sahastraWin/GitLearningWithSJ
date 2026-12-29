"use client";
import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** A string kept in localStorage and shared by every component that reads the same key. */
export function useStored(key: string) {
  const value = useSyncExternalStore(subscribe, () => read(key), () => null);
  const set = useCallback((v: string) => {
    try {
      localStorage.setItem(key, v);
    } catch {
      /* private mode: the choice simply does not persist */
    }
    listeners.forEach((fn) => fn());
  }, [key]);
  return [value, set] as const;
}

/** Finished lessons. There is no account: progress lives in this browser only. */
export function useProgress() {
  const [raw, set] = useStored("sj-progress");
  const done = new Set((raw ?? "").split(",").filter(Boolean));
  return {
    done,
    ready: useSyncExternalStore(subscribe, () => true, () => false),
    complete: (slug: string) => set([...new Set([...done, slug])].join(",")),
    reset: () => set(""),
  };
}
