"use client";

import { Icon } from "@iconify/react";
import { useEffect, useState } from "react";

export default function GuideLink({ url }: { url: string }) {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 2000);
        return () => clearTimeout(timer);
    }, [copied]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
        } catch {
            // ბუფერზე წვდომა თუ არ არის, ბმული გვერდზე მაინც ჩანს და ხელით მოინიშნება.
        }
    }

    return <div>
        <p className="text-sm text-text-secondary">საიტზე ეს გვერდი არსად ჩანს. გახსნა მხოლოდ ამ ბმულით შეიძლება — გაუგზავნეთ მომხმარებელს.</p>
        <p className="mt-3 select-all break-all rounded-xl bg-background px-3 py-2 font-mono text-xs text-text-primary">{url}</p>
        <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copy}
                className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-text-primary transition hover:border-accent/40">
                <Icon icon={copied ? "solar:check-circle-linear" : "solar:copy-linear"} className="h-5 w-5 text-accent" aria-hidden="true" />
                <span aria-live="polite">{copied ? "დაკოპირდა" : "ბმულის კოპირება"}</span>
            </button>
            <a href={url} target="_blank" rel="noopener noreferrer"
                className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-text-primary transition hover:border-accent/40">
                <Icon icon="solar:square-arrow-right-up-linear" className="h-5 w-5 text-accent" aria-hidden="true" /> გახსნა
            </a>
        </div>
    </div>;
}
