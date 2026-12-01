"use client";

import { useState, useCallback } from "react";

const STORAGE_KEY = "pinned_projects";

function readFromStorage(): string[] {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    } catch {
        return [];
    }
}

export function usePinnedProjects() {
    const [pinnedIds, setPinnedIds] = useState<string[]>(readFromStorage);

    const pin = useCallback((id: string) => {
        setPinnedIds(prev => {
            if (prev.includes(id)) return prev;
            const next = [id, ...prev];
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            return next;
        });
    }, []);

    const unpin = useCallback((id: string) => {
        setPinnedIds(prev => {
            const next = prev.filter(pid => pid !== id);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            return next;
        });
    }, []);

    return { pinnedIds, pin, unpin };
}
