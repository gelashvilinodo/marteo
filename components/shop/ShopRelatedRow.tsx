"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { StorefrontCard as Card } from "@/lib/marteoshop/storefront";
import StorefrontCard from "@/components/shop/StorefrontCard";

// ქარდის სიგანე ზოლში: ტელეფონზე ორნახევარი, დიდ ეკრანზე ოთხი ჩანს — ნაწილობრივ ჩანს შემდეგი, რომ ცხადი იყოს, რომ სქროლავს.
const cardWidth = "w-[44%] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-3rem)/4)]";

/**
 * პროდუქტის გვერდის ქვედა ზოლი („ამავე მაღაზიიდან“ / „მსგავსი პროდუქტები“). პროდუქტები და მათი ფოტოები მხოლოდ მაშინ
 * იტვირთება, როცა მომხმარებელი ზოლთან ახლოს ჩამოვა — მანამდე გვერდს არ ანელებს. ზოლი ჰორიზონტალურად სქროლავს;
 * დიდ ეკრანზე ისრებიც აქვს. თუ პროდუქტი არ აღმოჩნდა, ზოლი საერთოდ ქრება.
 */
export default function ShopRelatedRow({ productId, kind, title }: { productId: string; kind: "shop" | "similar"; title: string }) {
    const sectionRef = useRef<HTMLElement>(null);
    const rowRef = useRef<HTMLUListElement>(null);
    const [items, setItems] = useState<Card[] | null>(null);
    const [edges, setEdges] = useState({ start: true, end: true });

    useEffect(() => {
        const section = sectionRef.current;
        if (!section) return;
        let cancelled = false;
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            fetch(`/api/shop/related?product=${encodeURIComponent(productId)}&kind=${kind}`)
                .then(response => response.ok ? response.json() as Promise<{ items: Card[] }> : { items: [] })
                .then(data => { if (!cancelled) setItems(data.items); })
                .catch(() => { if (!cancelled) setItems([]); });
        }, { root: document.getElementById("shop-scroll"), rootMargin: "0px 0px 400px 0px" });
        observer.observe(section);
        return () => { cancelled = true; observer.disconnect(); };
    }, [productId, kind]);

    // ისრები ქრება კიდეზე: მარცხენა თავში, მარჯვენა ბოლოში.
    function updateEdges() {
        const row = rowRef.current;
        if (!row) return;
        setEdges({ start: row.scrollLeft <= 4, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 4 });
    }
    useEffect(() => {
        const row = rowRef.current;
        if (!row) return;
        updateEdges();
        const observer = new ResizeObserver(updateEdges);
        observer.observe(row);
        return () => observer.disconnect();
    }, [items]);

    const scrollBy = (direction: 1 | -1) => {
        const row = rowRef.current;
        if (row) row.scrollBy({ left: direction * row.clientWidth * 0.9, behavior: "smooth" });
    };

    if (items && items.length === 0) return null;
    const headingId = `shop-related-${kind}`;

    return <section ref={sectionRef} aria-labelledby={headingId} className="mt-10 lg:mt-12">
        <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id={headingId} className="text-xl font-semibold">{title}</h2>
            {items && items.length > 1 && <div className="hidden gap-2 lg:flex">
                {([-1, 1] as const).map(direction => <button key={direction} type="button" onClick={() => scrollBy(direction)}
                    disabled={direction < 0 ? edges.start : edges.end} aria-label={direction < 0 ? "წინა პროდუქტები" : "შემდეგი პროდუქტები"}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--shop-logo)] text-[var(--shop-on-primary)] transition hover:brightness-95 active:scale-90 disabled:cursor-default disabled:opacity-35 motion-reduce:transition-none">
                    <Icon icon={direction < 0 ? "solar:alt-arrow-left-linear" : "solar:alt-arrow-right-linear"} className="h-6 w-6" aria-hidden="true" />
                </button>)}
            </div>}
        </div>

        {items
            ? <ul ref={rowRef} onScroll={updateEdges}
                className="shop-row-scroll shop-row-no-bar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto overscroll-x-contain px-4 pb-3 pt-1 sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6">
                {items.map(item => <li key={item.id} className={cardWidth}><StorefrontCard product={item} /></li>)}
            </ul>
            // ჩატვირთვამდე იგივე სიმაღლის ჩონჩხი, რომ გვერდი არ ახტეს.
            : <div aria-hidden="true" className="-mx-4 flex gap-2.5 overflow-hidden px-4 pb-3 pt-1 sm:-mx-6 sm:gap-4 sm:px-6">
                {[0, 1, 2, 3].map(index => <div key={index} className={`${cardWidth} rounded-[20px] bg-surface p-1.5 sm:rounded-[30px] sm:p-2.5`}>
                    <div className="aspect-square animate-pulse rounded-[15px] bg-black/[0.05] dark:bg-white/[0.06] sm:rounded-[24px]" />
                    <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-black/[0.05] dark:bg-white/[0.06]" />
                    <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-black/[0.05] dark:bg-white/[0.06]" />
                    <div className="h-12" />
                </div>)}
            </div>}
    </section>;
}
