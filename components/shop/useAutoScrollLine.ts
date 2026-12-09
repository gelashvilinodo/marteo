"use client";

import { useEffect, type RefObject } from "react";

/** ავტომატური სქროლის სიჩქარე (px / წამი) — ნელი, რომ იკითხებოდეს. */
const SPEED = 22;
/** თითის აშვებიდან რამდენ ხანში იწყებს ისევ მოძრაობას. */
const RESUME_MS = 1800;

/**
 * ლაიმისფერი ზოლი ტელეფონზე: ნამდვილად სქროლავს (თითით გადაიწევა) და თავისითაც ნელა მიდის მარცხნივ, დაუსრულებლად —
 * შიგნით ორი ერთნაირი ასლი უნდა იყოს, ნახევარზე უკან ვხტებით და ეს არ ჩანს. შეხებისას ჩერდება, აშვებიდან ცოტა ხანში იწყებს.
 */
export function useAutoScrollLine(ref: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const el = ref.current;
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
    }, [ref]);
}
