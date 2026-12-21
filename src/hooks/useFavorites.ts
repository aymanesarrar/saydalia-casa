import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "saydalia-casa:favorites:v1";

export function useFavorites() {
  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...favorites]));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [favorites]);

  const toggleFavorite = useCallback((id: string): boolean => {
    let added = false;
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        added = false;
      } else {
        next.add(id);
        added = true;
      }
      return next;
    });
    return added;
  }, []);

  return { favorites, toggleFavorite };
}
