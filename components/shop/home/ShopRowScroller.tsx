"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@iconify/react";

/**
 * მთავარი გვერდის რიგის ჰორიზონტალური ზოლი. სქროლბარი არ ჩანს: ტელეფონზე თითით, დიდ ეკრანზე ისრებით
 * (ისრები ეკრანის კიდეებთანაა — home-rows.css; ღამის რეჟიმში ლაიმისფერი; ზოლის ბოლოში ქრება). ზოლი ეკრანის კიდემდე გადის (shop-row-bleed, home-rows.css). შიგთავსი — <li> ელემენტები.
 */
export default function ShopRowScroller({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
    const rowRef = useRef<HTMLUListElement>(null);
    const [edges, setEdges] = useState({ start: true, end: true });

    function updateEdges() {
        const row = rowRef.current;
        if (row) setEdges({ start: row.scrollLeft <= 4, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 4 });
    }
    useEffect(() => {
        const row = rowRef.current;
        if (!row) return;
        updateEdges();
        const observer = new ResizeObserver(updateEdges);
        observer.observe(row);
        // ქარდები ჩონჩხის ნაცვლად მოგვიანებით ჩნდება (Suspense) — ზოლის სიგრძე იცვლება, ისრებიც თავიდან ითვლება.
        const items = new MutationObserver(updateEdges);
        items.observe(row, { childList: true });
        return () => { observer.disconnect(); items.disconnect(); };
    }, []);

    const scrollBy = (direction: 1 | -1) => {
        const row = rowRef.current;
        if (row) row.scrollBy({ left: direction * row.clientWidth * 0.85, behavior: "smooth" });
    };

    return <div className="relative">
        {([-1, 1] as const).map(direction => {
            const hidden = direction < 0 ? edges.start : edges.end;
            return <button key={direction} type="button" onClick={() => scrollBy(direction)} tabIndex={hidden ? -1 : 0} aria-hidden={hidden}
                aria-label={direction < 0 ? `${label}: წინა` : `${label}: შემდეგი`}
                className={`absolute top-[38%] z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-[#0f1c2e] text-[var(--shop-logo)] shadow-[0_10px_24px_-8px_rgba(15,28,46,0.5)] transition hover:scale-105 active:scale-90 motion-reduce:transition-none dark:bg-[var(--shop-logo)] dark:text-[#0f1c2e] dark:shadow-[0_10px_24px_-8px_rgba(0,0,0,0.6)] lg:flex ${direction < 0 ? "shop-row-arrow-start" : "shop-row-arrow-end"} ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}>
                <Icon icon={direction < 0 ? "solar:alt-arrow-left-linear" : "solar:alt-arrow-right-linear"} className="h-6 w-6" aria-hidden="true" />
            </button>;
        })}
        <ul ref={rowRef} onScroll={updateEdges} aria-label={label}
            className={`shop-row-scroll shop-row-no-bar shop-row-bleed flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain pb-4 pt-1 sm:gap-4 ${className}`}>
            {children}
        </ul>
    </div>;
}
