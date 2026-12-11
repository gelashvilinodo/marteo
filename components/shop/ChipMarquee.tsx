"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** ზოლის ნახევარს (ერთ ასლს) ამდენ წამში გადის — იგივე სიჩქარე, რაც ძველ CSS ანიმაციას ჰქონდა. */
const LOOP_SECONDS = 70;
/** ხელით სქროლის / თითის აღების შემდეგ ამდენი ხანი ელოდება, სანამ ისევ თავისით დაიძრება. */
const RESUME_AFTER_MS = 1200;

/**
 * მაღაზიის კატეგორიების მოძრავი ზოლი. ტრეკში ორი ერთნაირი ასლია (children), ზოლი თავად ნელა სქროლავს მარცხნივ
 * და ასლის ბოლოს შეუმჩნევლად თავში ბრუნდება.
 * - მაუსი ზოლზეა → ჩერდება; ბორბლით (ვერტიკალურითაც) და ტრექფედით ჰორიზონტალურად გადაისქროლება.
 * - ტელეფონზე თითით შეხება აჩერებს, თითით გადაისქროლება.
 * - ხელით სქროლის დასრულების შემდეგ (და თუ მაუსი აღარ არის ზოლზე) ისევ თავისით იწყებს მოძრაობას.
 */
export default function ChipMarquee({ className, children }: { className?: string; children: ReactNode }) {
    const scrollerRef = useRef<HTMLElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const scroller = scrollerRef.current;
        const track = trackRef.current;
        if (!scroller || !track) return;

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let hovering = false;
        let touching = false;
        let focused = false;
        let lastUserAt = 0;
        let pos = scroller.scrollLeft;
        let frame = 0;
        let last = 0;

        // ერთი ასლის სიგანე: ამ მანძილზე ზოლი ზუსტად იმავე სურათს აჩვენებს.
        const half = () => (track.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
        const paused = () => hovering || touching || focused || reducedMotion.matches
            || performance.now() - lastUserAt < RESUME_AFTER_MS;

        const setScroll = (value: number) => {
            scroller.scrollLeft = value;
            pos = value;
        };

        const tick = (now: number) => {
            const dt = last ? Math.min(now - last, 100) : 0;
            last = now;
            const width = half();
            if (width > 0 && !paused()) {
                let next = pos + (width / LOOP_SECONDS) * (dt / 1000);
                if (next >= width) next -= width;
                setScroll(next);
            }
            frame = requestAnimationFrame(tick);
        };

        const onScroll = () => {
            // მოძრაობისას scroll ჩვენივე ჩაწერიდან მოდის. ხელით სქროლი (ბორბალი, ტრექფედი, თითი) ყოველთვის პაუზაშია,
            // ინერციის ივენთები კი პაუზას აგრძელებს.
            if (!paused()) return;
            // ხელით სქროლი: ბოლოებთან მეორე ასლზე გადავდივართ, რომ ორივე მიმართულებით უსასრულოდ სქროლავდეს.
            lastUserAt = performance.now();
            const width = half();
            let value = scroller.scrollLeft;
            if (width > 0 && value >= width) { value -= width; setScroll(value); }
            else if (width > 0 && value <= 0) { value += width; setScroll(value); }
            pos = value;
        };

        // მაუსის ბორბალი ვერტიკალურად ტრიალებს → ზოლს ჰორიზონტალურად ვამოძრავებთ, გვერდი არ ისქროლება.
        const onWheel = (event: WheelEvent) => {
            lastUserAt = performance.now();
            if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return; // ტრექფედის ჰორიზონტალური სქროლი თავისით მუშაობს
            event.preventDefault();
            const delta = event.deltaMode === 1 ? event.deltaY * 32 : event.deltaMode === 2 ? event.deltaY * scroller.clientWidth : event.deltaY;
            scroller.scrollLeft += delta;
        };

        const onPointerEnter = (event: PointerEvent) => { if (event.pointerType === "mouse") hovering = true; };
        const onPointerLeave = (event: PointerEvent) => {
            if (event.pointerType !== "mouse") return;
            hovering = false;
            lastUserAt = Math.max(lastUserAt, performance.now() - RESUME_AFTER_MS); // მაუსის გატანისთანავე იძვრება
        };
        const onTouchStart = () => { touching = true; lastUserAt = performance.now(); };
        const onTouchEnd = (event: TouchEvent) => {
            if (event.touches.length) return;
            touching = false;
            lastUserAt = performance.now(); // ინერციით სქროლი scroll ივენთებით აგრძელებს პაუზას
        };
        const onFocusIn = () => { focused = true; };
        const onFocusOut = (event: FocusEvent) => {
            if (!scroller.contains(event.relatedTarget as Node | null)) { focused = false; pos = scroller.scrollLeft; }
        };

        scroller.addEventListener("scroll", onScroll, { passive: true });
        scroller.addEventListener("wheel", onWheel, { passive: false });
        scroller.addEventListener("pointerenter", onPointerEnter);
        scroller.addEventListener("pointerleave", onPointerLeave);
        scroller.addEventListener("touchstart", onTouchStart, { passive: true });
        scroller.addEventListener("touchend", onTouchEnd, { passive: true });
        scroller.addEventListener("touchcancel", onTouchEnd, { passive: true });
        scroller.addEventListener("focusin", onFocusIn);
        scroller.addEventListener("focusout", onFocusOut);
        frame = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(frame);
            scroller.removeEventListener("scroll", onScroll);
            scroller.removeEventListener("wheel", onWheel);
            scroller.removeEventListener("pointerenter", onPointerEnter);
            scroller.removeEventListener("pointerleave", onPointerLeave);
            scroller.removeEventListener("touchstart", onTouchStart);
            scroller.removeEventListener("touchend", onTouchEnd);
            scroller.removeEventListener("touchcancel", onTouchEnd);
            scroller.removeEventListener("focusin", onFocusIn);
            scroller.removeEventListener("focusout", onFocusOut);
        };
    }, []);

    return <nav ref={scrollerRef} aria-label="კატეგორიები" className={`shop-chip-marquee ${className ?? ""}`}>
        <div ref={trackRef} className="flex w-max py-1">{children}</div>
    </nav>;
}
