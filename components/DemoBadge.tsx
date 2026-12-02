"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// "დემო" ნიშანი ყველა გვერდზე: ჰედერის ქვემოთ, მარჯვენა კუთხეში.
// გვერდის გახსნისას სრულად ჩანს, რამდენიმე წამში მკრთალდება (არ ქრება).
const FADE_AFTER_MS = 4000;
const GAP_PX = 10;
const NO_HEADER_TOP_PX = 12;

export default function DemoBadge() {
    const pathname = usePathname();
    const [top, setTop] = useState<number | null>(null);
    const [faded, setFaded] = useState(false);

    // ახალ გვერდზე ისევ სრულად ჩანს, მერე მკრთალდება.
    useEffect(() => {
        setFaded(false);
        const timer = window.setTimeout(() => setFaded(true), FADE_AFTER_MS);
        return () => window.clearTimeout(timer);
    }, [pathname]);

    // ჰედერის ქვედა კიდეს ვპოულობთ (ლენდინგი, დაშბორდი, ადმინი - სიმაღლე და safe-area განსხვავდება).
    useEffect(() => {
        let header: HTMLElement | null = null;
        const measure = () => {
            header = document.querySelector<HTMLElement>("header.sticky");
            setTop(header ? Math.round(header.getBoundingClientRect().bottom) + GAP_PX : NO_HEADER_TOP_PX);
        };
        measure();
        const observer = new ResizeObserver(measure);
        if (header) observer.observe(header);
        window.addEventListener("resize", measure);
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", measure);
        };
    }, [pathname]);

    if (pathname?.startsWith("/print")) return null;

    return (
        <div
            aria-label="დემო ვერსია"
            role="status"
            style={{ top: top ?? 74 }}
            className={`demo-badge pointer-events-none fixed right-3 z-30 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-white/85 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-emerald-700 shadow-sm backdrop-blur-sm transition-opacity duration-[1500ms] ease-out sm:right-5 dark:bg-slate-900/80 dark:text-emerald-300 print:hidden ${
                faded ? "opacity-40" : "opacity-100"
            }`}
        >
            <span aria-hidden="true" className="demo-badge-dot h-1.5 w-1.5 rounded-full bg-emerald-500" />
            დემო
        </div>
    );
}
