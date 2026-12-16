"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import type { StorefrontCard as Card } from "@/lib/marteoshop/storefront";
import StorefrontCard from "@/components/shop/StorefrontCard";

// შემდეგი ულუფა მაშინ იტვირთება, როცა ბოლომდე ~2 ეკრანიღა დარჩა — მომხმარებელი ლოდინს ვერ ამჩნევს.
const PRELOAD_MARGIN = "0px 0px 1600px 0px";
// უკან დაბრუნებისას (პროდუქტის გვერდიდან) ჩატვირთული სია და სქროლის ადგილი აღდგება, თუ 30 წუთზე ძველი არ არის.
const RESTORE_KEY = "shop-all-feed";
const RESTORE_MAX_AGE = 30 * 60_000;

type Saved = { key: string; items: Card[]; page: number; hasMore: boolean; scrollTop: number; at: number; restore: boolean };

/**
 * „ყველა პროდუქტის“ უსასრულო ბადე: პირველი ულუფა სერვერიდან მოდის, შემდეგი — /api/shop/feed-დან, მხოლოდ მაშინ,
 * როცა მომხმარებელი ბოლოს მიუახლოვდება. გვერდები არ არის. ერთი პროდუქტი ორჯერ არ ჩნდება (id-ით იფილტრება).
 * query — კატეგორია / ძებნა (URLSearchParams ტექსტად); მისი შეცვლისას ბადე თავიდან იწყება (key-ით, მშობელში).
 */
export default function ShopInfiniteGrid({ initial, hasMore: initialHasMore, query }: {
    initial: Card[]; hasMore: boolean; query: string;
}) {
    // page — ბოლოს ჩატვირთული ულუფის ნომერი.
    const [feed, setFeed] = useState({ items: initial, page: 1, hasMore: initialHasMore });
    const { items, hasMore } = feed;
    const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
    const sentinelRef = useRef<HTMLDivElement>(null);
    const busy = useRef(false);
    // ბოლო მდგომარეობა მოვლენებისთვის (observer / დაჭერა), რომ ყოველ ცვლილებაზე ხელახლა არ მივება.
    const state = useRef(feed);
    useEffect(() => { state.current = feed; }, [feed]);

    // პროდუქტის გვერდიდან უკან: ჩატვირთული სია და ადგილი ბრუნდება (ერთხელ — მარკერი ქარდზე დაჭერისას ჩაიწერება).
    useEffect(() => {
        let saved: Saved | null = null;
        try { saved = JSON.parse(sessionStorage.getItem(RESTORE_KEY) ?? "null"); } catch { /* ცარიელი */ }
        if (!saved?.restore || saved.key !== query || Date.now() - saved.at > RESTORE_MAX_AGE) return;
        sessionStorage.removeItem(RESTORE_KEY);
        // sessionStorage მხოლოდ ბრაუზერშია — სერვერის რენდერის შემდეგ ვაღდგენთ.
        // eslint-disable-next-line react-hooks/set-state-in-effect -- ერთჯერადი აღდგენა უკან დაბრუნებისას
        setFeed({ items: saved.items, page: saved.page, hasMore: saved.hasMore });
        const top = saved.scrollTop;
        requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("shop-scroll")?.scrollTo({ top })));
    }, [query]);

    // ქარდზე დაჭერისას (პროდუქტზე გადასვლა) ვიმახსოვრებთ, სად ვიყავით.
    function rememberPlace(event: MouseEvent) {
        if (!(event.target as HTMLElement).closest("a[href^='/shop/p/']")) return;
        const saved: Saved = {
            key: query, ...state.current, restore: true, at: Date.now(),
            scrollTop: document.getElementById("shop-scroll")?.scrollTop ?? 0,
        };
        try { sessionStorage.setItem(RESTORE_KEY, JSON.stringify(saved)); } catch { /* სავსეა — უბრალოდ არ აღდგება */ }
    }

    const loadMore = useCallback(async () => {
        const { page, hasMore } = state.current;
        if (busy.current || !hasMore) return;
        busy.current = true;
        setStatus("loading");
        try {
            const params = new URLSearchParams(query);
            params.set("page", String(page + 1));
            const response = await fetch(`/api/shop/feed?${params}`);
            if (!response.ok) throw new Error(String(response.status));
            const data = await response.json() as { items: Card[]; hasMore: boolean };
            setFeed(current => {
                const seen = new Set(current.items.map(item => item.id));
                return {
                    items: [...current.items, ...data.items.filter(item => !seen.has(item.id))],
                    page: page + 1, hasMore: data.hasMore && data.items.length > 0,
                };
            });
            setStatus("idle");
        } catch {
            setStatus("error");
        } finally {
            busy.current = false;
        }
    }, [query]);

    // ბოლოს ნიშანი ხილვად ზონასთან ახლოს → შემდეგი ულუფა. ჩატვირთვის შემდეგ ისევ თუ ახლოსაა, კიდევ ერთი (status-ის ცვლილებით ხელახლა ებმება).
    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (!sentinel || !hasMore || status !== "idle") return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) void loadMore();
        }, { root: document.getElementById("shop-scroll"), rootMargin: PRELOAD_MARGIN });
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, status, loadMore]);

    return <>
        <div onClickCapture={rememberPlace} className="-mx-4 grid grid-cols-2 gap-1.5 sm:mx-0 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {items.map(product => <StorefrontCard key={product.id} product={product} />)}
            {status === "loading" && Array.from({ length: 4 }, (_, index) => <div key={`s${index}`} aria-hidden="true"
                className="animate-pulse overflow-hidden rounded-2xl bg-surface motion-reduce:animate-none">
                <div className="aspect-square w-full bg-border/60" />
                <div className="space-y-2 p-3">
                    <div className="h-4 w-full rounded-xl bg-border/60" />
                    <div className="h-5 w-16 rounded-xl bg-border/60" />
                </div>
            </div>)}
        </div>
        <div ref={sentinelRef} aria-hidden="true" />
        <p role="status" className={status === "loading" ? "sr-only" : "mt-8 text-center text-sm text-text-secondary"}>
            {status === "loading" ? "იტვირთება…"
                : status === "error" ? <>ჩატვირთვა ვერ მოხერხდა. <button type="button" onClick={() => void loadMore()} className="font-semibold text-text-primary underline">ხელახლა ცდა</button></>
                : !hasMore && items.length > 0 ? "ეს ყველა პროდუქტია" : ""}
        </p>
    </>;
}
