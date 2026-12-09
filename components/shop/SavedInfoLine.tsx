"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "@iconify/react";
import { money } from "@/components/shop/StorefrontCard";

/** ავტომატური სქროლის სიჩქარე (px / წამი) — ნელი, რომ იკითხებოდეს. */
const SPEED = 22;
/** თითის აშვებიდან რამდენ ხანში იწყებს ისევ მოძრაობას. */
const RESUME_MS = 1800;

/**
 * შენახულების ლაიმისფერი ზოლი ჰედერის ქვემოთ (როგორც მთავარ გვერდზე ShopInfoLine).
 * დესკტოპი: მარცხნივ რაოდენობა და ჯამი, მარჯვნივ — რამდენია უკვე კალათაში.
 * ტელეფონი: იგივე + ჟესტების მინიშნება („← წაშლა · კალათაში →“). ზოლი ნამდვილად სქროლავს (თითით გადაიწევა)
 * და თავისითაც ნელა მიდის მარცხნივ, დაუსრულებლად: ორი ერთნაირი ასლია და ნახევარზე უკან ვხტებით, რაც არ ჩანს.
 * შეხებისას ჩერდება, აშვებიდან ცოტა ხანში ისევ იწყებს.
 */
export default function SavedInfoLine({ count, total, ranged, inCart }: { count: number; total: number; ranged: boolean; inCart: number }) {
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = scrollRef.current;
        if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        let frame = 0;
        let last = 0;
        let position = el.scrollLeft;
        let pausedUntil = 0;
        let touching = false;

        const half = () => el.scrollWidth / 2;
        const tick = (time: number) => {
            // ნამდვილი გასული დრო: სხვა ანიმაციისას კადრები იშვიათდება და ზოლი არ უნდა ჩამორჩეს / გაჩერდეს.
            // 500 მს-ზე მეტი მხოლოდ ფონიდან დაბრუნებისას ხდება — მაშინ არ ვხტებით.
            const delta = last ? Math.min(500, time - last) : 0;
            last = time;
            if (!touching && time >= pausedUntil && el.offsetParent !== null) {
                // scrollLeft-ს ზოგი ბრაუზერი მთელ პიქსელამდე ამრგვალებს, ამიტომ ზუსტ პოზიციას ცალკე ვინახავთ.
                position += (SPEED * delta) / 1000;
                if (position >= half()) position -= half();
                el.scrollLeft = position;
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);

        const down = () => { touching = true; };
        // თითის აშვებას მთელ ფანჯარაზე ვუსმენთ (ზოლს გარეთაც შეიძლება აუშვან), მაგრამ პაუზა მხოლოდ მაშინ,
        // თუ შეხება ზოლზე დაიწყო — სხვაგან შეხება (მაგ. ქარდის გასრიალება) ზოლს არ აჩერებს.
        const up = () => {
            if (!touching) return;
            touching = false;
            pausedUntil = performance.now() + RESUME_MS;
        };
        const wheel = () => { pausedUntil = performance.now() + RESUME_MS; };
        const scrolled = () => {
            if (!touching && performance.now() >= pausedUntil) return; // ჩვენი სქროლია
            // თითით გადაწევისას (ინერციის ჩათვლით) კიდეებზე გადავხტეთ, რომ ზოლი არ დასრულდეს.
            if (el.scrollLeft >= half()) el.scrollLeft -= half();
            else if (el.scrollLeft <= 0) el.scrollLeft += half();
            position = el.scrollLeft;
            if (!touching) pausedUntil = performance.now() + RESUME_MS;
        };
        el.addEventListener("pointerdown", down);
        el.addEventListener("touchstart", down, { passive: true });
        window.addEventListener("pointerup", up);
        window.addEventListener("touchend", up);
        window.addEventListener("touchcancel", up);
        el.addEventListener("scroll", scrolled, { passive: true });
        el.addEventListener("wheel", wheel, { passive: true });
        return () => {
            cancelAnimationFrame(frame);
            el.removeEventListener("pointerdown", down);
            el.removeEventListener("touchstart", down);
            window.removeEventListener("pointerup", up);
            window.removeEventListener("touchend", up);
            window.removeEventListener("touchcancel", up);
            el.removeEventListener("scroll", scrolled);
            el.removeEventListener("wheel", wheel);
        };
    }, []);

    const dot = <span aria-hidden="true" className="opacity-50">·</span>;
    const stats = <>
        <Item icon="solar:heart-linear">{count} შენახული</Item>
        {dot}
        <Item icon="solar:wallet-money-linear">ჯამი {money(String(total))}{ranged ? "-დან" : ""}</Item>
    </>;
    const cart = inCart > 0 && <Item icon="solar:cart-check-linear">{inCart} უკვე კალათაშია</Item>;

    return <div className="sticky top-0 z-10 bg-[var(--shop-logo,var(--color-accent))] text-[13px] font-medium text-[var(--shop-on-primary,#fff)]">
        {/* დესკტოპი */}
        <div className="mx-auto hidden h-8 max-w-7xl items-center justify-between px-4 sm:px-6 md:flex">
            <p className="flex items-center gap-3">{stats}</p>
            {cart && <p>{cart}</p>}
        </div>

        {/* ტელეფონი: სქროლადი დაუსრულებელი ზოლი; მეორე ასლი მხოლოდ ვიზუალისთვისაა. */}
        <div ref={scrollRef} className="h-8 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
            <div className="flex h-full w-max">
                {[0, 1].map(copy => <p key={copy} aria-hidden={copy === 1 || undefined}
                    className="flex min-w-[100vw] shrink-0 items-center justify-around gap-5 pr-5">
                    {stats}
                    {cart && <>{dot}{cart}</>}
                    {dot}
                    <Item icon="solar:arrow-left-linear">წაშლა</Item>
                    {dot}
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">კალათაში<Icon icon="solar:arrow-right-linear" className="h-4 w-4 shrink-0" aria-hidden="true" /></span>
                </p>)}
            </div>
        </div>
    </div>;
}

function Item({ icon, children }: { icon: string; children: ReactNode }) {
    return <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon icon={icon} className="h-4 w-4 shrink-0" aria-hidden="true" />{children}
    </span>;
}
