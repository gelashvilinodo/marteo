"use client";

import { useEffect, useState } from "react";
import { useAiAssistant } from "./AiAssistantProvider";
import type { MarteoAiLogoCue, MarteoAiLogoCueKind } from "./MarteoAiLogo";

// When the animated Marteo AI logo should move, beyond its intro:
//  - while the AI is answering → `thinking` loop;
//  - when the answer arrives → "reply" (a wink);
//  - after a purchase from a file is saved → "cheer" (celebrateAiLogo());
//  - while the panel is collapsed → a small move now and then
//    (every 15 s while an answer is unread, otherwise every 45 s).
// `active` is false for the copy of the logo that is hidden on this screen size.

const CHEER_EVENT = "marteo-ai-logo-cheer";
const IDLE_MS = 45_000;
const UNREAD_MS = 15_000;

export function celebrateAiLogo() {
    window.dispatchEvent(new Event(CHEER_EVENT));
}

export function useAiLogoCues(active: boolean): { cue: MarteoAiLogoCue | null; thinking: boolean } {
    const { open, pending, unread } = useAiAssistant();
    const [cue, setCue] = useState<MarteoAiLogoCue | null>(null);
    const fire = (kind: MarteoAiLogoCueKind) => setCue((current) => ({ id: (current?.id ?? 0) + 1, kind }));

    // Answer arrived: pending went from true to false.
    const [wasPending, setWasPending] = useState(pending);
    if (pending !== wasPending) {
        setWasPending(pending);
        if (!pending && active) fire("reply");
    }

    useEffect(() => {
        if (!active) return;
        const onCheer = () => fire("cheer");
        window.addEventListener(CHEER_EVENT, onCheer);
        return () => window.removeEventListener(CHEER_EVENT, onCheer);
    }, [active]);

    useEffect(() => {
        if (!active || open || pending) return;
        const timer = window.setInterval(() => {
            if (document.hidden) return;
            fire(unread || Math.random() < 0.5 ? "reply" : "glance");
        }, unread ? UNREAD_MS : IDLE_MS);
        return () => window.clearInterval(timer);
    }, [active, open, pending, unread]);

    return { cue, thinking: active && pending };
}
