'use client';

import { useEffect, useState } from "react";

const isBrowser = typeof window !== "undefined";

export function usePersistentState<T>(
  key: string,
  initializer: T | (() => T),
) {
  const [value, setValue] = useState<T>(() => {
    if (!isBrowser) {
      return typeof initializer === "function"
        ? (initializer as () => T)()
        : initializer;
    }
    try {
      const stored = window.localStorage.getItem(key);
      if (stored) {
        return JSON.parse(stored) as T;
      }
    } catch (error) {
      console.error("Failed to parse stored state", error);
    }
    return typeof initializer === "function"
      ? (initializer as () => T)()
      : initializer;
  });

  useEffect(() => {
    if (!isBrowser) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error("Failed to persist state", error);
    }
  }, [key, value]);

  return [value, setValue] as const;
}
