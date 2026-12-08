"use client";

import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";

/** ბიზნესის გვერდის ბმული marteoShop-ში: კოპირება (მომხმარებლისთვის გასაზიარებლად) და გახსნა. */
export default function ShopLinkCard({ url }: { url: string }) {
    const [copied, setCopied] = useState<"" | "done" | "failed">("");
    const address = new URL(url);
    // ეკრანზე „https://“-ის გარეშე; გასახსნელად მხოლოდ გზა, რომ ლოკალურადაც იგივე საიტზე გაიხსნას.
    const shown = `${address.host}${address.pathname}`;

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(""), 2500);
        return () => clearTimeout(timer);
    }, [copied]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
            setCopied("done");
        } catch {
            setCopied("failed");
        }
    }

    return <section aria-labelledby="shop-link-title" className="flex flex-col gap-4 rounded-2xl border border-accent/25 bg-accent/5 p-4 sm:flex-row sm:items-center sm:p-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15"><Icon icon="solar:shop-2-bold-duotone" className="h-7 w-7 text-accent" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
            <h2 id="shop-link-title" className="font-semibold text-text-primary">თქვენი გვერდი marteoShop-ში</h2>
            <p className="mt-0.5 text-sm text-text-secondary">გაუზიარეთ ეს ბმული მომხმარებლებს: გაიხსნება მხოლოდ თქვენი პროდუქტები.</p>
            <p className="mt-2 break-all font-mono text-sm font-medium text-accent">{shown}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={copy}
                className={`inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition ${copied === "done" ? "bg-success" : "bg-accent"}`}>
                <Icon icon={copied === "done" ? "solar:check-circle-linear" : "solar:copy-linear"} className="h-5 w-5" aria-hidden="true" />
                {copied === "done" ? "დაკოპირდა" : "ბმულის კოპირება"}
            </button>
            <a href={address.pathname} target="_blank" rel="noopener"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-text-primary hover:border-accent">
                <Icon icon="solar:square-top-down-linear" className="h-5 w-5" aria-hidden="true" />გახსნა
            </a>
        </div>
        <p role="status" aria-live="polite" className="sr-only">{copied === "done" ? "ბმული დაკოპირდა" : ""}</p>
        {copied === "failed" && <p role="alert" className="text-sm text-danger sm:basis-full">ვერ დაკოპირდა. მონიშნეთ ბმული და დააკოპირეთ ხელით.</p>}
    </section>;
}
