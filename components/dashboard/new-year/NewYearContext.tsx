"use client";

import { createContext, use, useCallback, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { NewYearSeason } from "@/lib/seasonal/new-year";

const SNOW_KEY = "marteo-ny-snow";
const SNOW_EVENT = "marteo-ny-snow-change";

type NewYearState = {
    season: NewYearSeason | null;
    snowOn: boolean;
    toggleSnow: () => void;
};

const NewYearContext = createContext<NewYearState>({ season: null, snowOn: false, toggleSnow: () => {} });

// მომხმარებლის არჩევანი (თოვლის გამორთვა) ამ ბრაუზერში ინახება.
function readSnow() {
    try {
        return localStorage.getItem(SNOW_KEY) !== "off";
    } catch {
        return true;
    }
}

function subscribeSnow(onChange: () => void) {
    window.addEventListener(SNOW_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
        window.removeEventListener(SNOW_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
}

export function NewYearProvider({ season, children }: { season: NewYearSeason | null; children: ReactNode }) {
    const snowOn = useSyncExternalStore(subscribeSnow, readSnow, () => true);

    const toggleSnow = useCallback(() => {
        try {
            localStorage.setItem(SNOW_KEY, readSnow() ? "off" : "on");
        } catch {}
        window.dispatchEvent(new Event(SNOW_EVENT));
    }, []);

    const value = useMemo(() => ({ season, snowOn, toggleSnow }), [season, snowOn, toggleSnow]);

    return <NewYearContext value={value}>{children}</NewYearContext>;
}

export function useNewYear() {
    return use(NewYearContext);
}
