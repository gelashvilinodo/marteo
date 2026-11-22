"use client";

import { useSyncExternalStore } from "react";
import { useAiAssistant, useAiAssistantHidden } from "./AiAssistantProvider";
import { usePlan } from "@/components/dashboard/plan/PlanContext";
import PlanCrown from "@/components/dashboard/plan/PlanCrown";
import MarteoAiLogo from "./MarteoAiLogo";
import { useAiLogoCues } from "./useAiLogoCues";

const PHONE_QUERY = "(max-width: 1023.98px)";

function subscribePhone(onChange: () => void) {
    const query = window.matchMedia(PHONE_QUERY);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
}

// ტელეფონზე მართეო AI ჰედერიდან იხსნება, რომ გვერდის ღილაკებს არ ეფარებოდეს.
// დესკტოპზე პანელს საკუთარი ზოლი აქვს ეკრანის ქვემოთ.
export default function AiHeaderButton() {
    const { open, unread, pending, openPanel, collapse } = useAiAssistant();
    const { allows } = usePlan();
    const blocked = !allows("ai");
    const hidden = useAiAssistantHidden();
    // The button only shows on phones (lg:hidden); on desktop the panel's own logo moves instead.
    const phone = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_QUERY).matches, () => false);
    const logoCues = useAiLogoCues(phone);

    if (hidden) return null;

    return (
        <button
            type="button"
            onClick={open ? collapse : openPanel}
            aria-expanded={open}
            aria-controls="marteo-ai-panel"
            aria-label={open ? "მართეო AI — დახურვა" : unread ? "მართეო AI (ახალი პასუხი)" : "მართეო AI"}
            className={[
                "relative inline-flex h-10 w-10 items-center justify-center rounded-xl transition lg:hidden",
                open ? "bg-white/10 text-white" : "text-accent hover:bg-white/10",
            ].join(" ")}
        >
            <MarteoAiLogo cue={logoCues.cue} thinking={logoCues.thinking} className="h-6 w-6 rounded-md" />
            {unread && <span aria-hidden="true" className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-[#0A244B]" />}
            {blocked && <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0A244B]"><PlanCrown feature="ai" onDark className="h-3 w-3" /></span>}
            {pending && !open && (
                <span aria-hidden="true" className="absolute inset-1 animate-spin rounded-lg border-2 border-accent/60 border-t-transparent motion-reduce:animate-none" />
            )}
        </button>
    );
}
